import "server-only";
import {randomUUID} from "node:crypto";
import {NextResponse,type NextRequest} from "next/server";
import {z} from "zod";
import {GuideError,turnBody,contextSchema} from "@/domain/assistant";
import {summarize} from "@/services/assistant/tools";
import {active,latest,redeem,reset} from "@/services/assistant/access";
import {guideTurn} from "@/services/assistant/guide";
import {decide,lookupAddition} from "@/services/assistant/actions";
import {decisionBody} from "@/domain/guide-actions";
import {bootstrapLimit,clock} from "@/services/assistant/meter";
import {unavailable} from "@/services/assistant/provider";
import {CartError} from "@/services/cart";
import {cookieName,trustedOrigin,validToken,verifyCsrf} from "./security/guest";
import {readJson} from "./cart-http";
import {browserGuide} from "./guide-browser";
import {hostedRuntime,simulationEnabled} from "./config";
import {hostedStatus} from "./hosted-guide";
import {database} from "./db/connection";

const secure=process.env.NODE_ENV==="production";
const cookie=secure?"__Host-nova-guide":"nova-guide";
const headers={"Cache-Control":"private, no-store","Vary":"Cookie"};
const network="local"; // Single loopback bucket. No forwarded header is trusted.
const ok=(value:unknown)=>NextResponse.json(value,{headers});
function setCookie(response:NextResponse,token:string,expires:Date) {
  response.cookies.set(cookie,token,{httpOnly:true,secure,path:"/",sameSite:"strict",expires});
  return response;
}
type Action="status"|"redeem"|"end"|"reset"|"turn"|"decision"|"recovery";
export async function assistantRequest(req:NextRequest,action:Action,id?:string) {
  // No fallback to the loopback operator, fixture, guest DB or action handlers.
  // Termination and receipt reads require verifiable hosted ownership first.
  if (hostedRuntime(process.env)) {
    if (action==="status" && !req.nextUrl.search) return ok(hostedStatus(req.headers.get("host")));
    const {code,message,status}=unavailable();
    return NextResponse.json({code,message},{status,headers});
  }
  const requestId=randomUUID();
  try {
    if (req.nextUrl.search) throw new GuideError("QUERY",400,"Use the Guide panel.");
    const browser=await browserGuide(req.headers);
    if (!browser && !simulationEnabled()) {
      if (action==="status") return ok({enabled:false,state:"disabled"});
      throw unavailable();
    }
    const db=database();
    const guest=req.cookies.get(cookieName)?.value??"";
    const mode=browser?.mode??"simulation";
    const auth={guest,browser:browser?.grant,session:req.cookies.get(cookie)?.value??""};
    if (action!=="status" && (!trustedOrigin(req.headers) || !validToken(guest) ||
        !verifyCsrf(guest,req.headers.get("x-cart-csrf")??""))) {
      throw new GuideError("ORIGIN",403,"Reopen the Guide in the original tab.");
    }
    if (action==="status" || action==="redeem") {
      await db.transaction(async tx=>bootstrapLimit(tx,await clock(tx),network));
      try {
        const status=await db.transaction(async tx=>{
          const access=await active(tx,auth);
          const prior=await latest(tx,access.id,access.now);
          return {enabled:true,mode,expiresAt:access.expiresAt,priorTurnId:prior?.id??null,contextUntil:prior?.expiresAt,
            summary:prior?summarize(contextSchema.parse(prior.context)):undefined};
        });
        return ok(status);
      } catch(error) {
        if (!(error instanceof GuideError && error.status===401)) throw error;
      }
      if (action==="status") return ok({enabled:true,mode});
      const {code}=z.strictObject({code:z.string().max(128),
        ...(browser?{consent:z.literal(true)}:{})}).parse(await readJson(req));
      const access=await redeem(db,guest,code,network,browser?.grant);
      return setCookie(ok({enabled:true,mode,expiresAt:access.expiresAt,priorTurnId:null}),access.session,access.expiresAt);
    }
    const body=await readJson(req);
    browser?.phase?.check(action,body);
    if (action==="recovery") {
      const {operationKey}=z.strictObject({operationKey:z.uuid()}).parse(body);
      return ok(await lookupAddition(db,auth,operationKey));
    }
    if (action==="turn" || action==="decision") {
      const key=z.uuid().parse(req.headers.get("idempotency-key"));
      const result=action==="turn"?await guideTurn(db,auth,key,turnBody.parse(body),browser?.provider,network,
        {external:req.signal,applicationRequestId:mode==="live"?requestId:undefined,
          operationsV2:!!browser?.phase,observe:browser?.observe}):
        await decide(db,auth,z.uuid().parse(id),key,decisionBody.parse(body));
      const response=ok({...result,simulated:mode!=="live",semanticDigest:browser?.diagnostic(),evidence:browser?.evidence()});
      response.headers.set("x-guide-request-id",requestId);
      if (result.mutation) response.cookies.set(cookieName,guest,{path:"/",httpOnly:true,secure,sameSite:"lax",
        expires:new Date(result.mutation.cart.expiresAt)});
      return response;
    }
    z.strictObject({}).parse(body);
    try {await reset(db,auth,action==="end");}
    catch(error) {
      if (!(action==="end" && error instanceof GuideError && error.status===401)) throw error;
    }
    const response=new NextResponse(null,{status:204,headers});
    return action==="end"?setCookie(response,"",new Date(0)):response;
  } catch(error) {
    const problem=error instanceof GuideError ? error :
      error instanceof CartError?new GuideError(error.code,error.status,error.message):
      error instanceof z.ZodError ?new GuideError("INVALID",422,"Check your invitation or message and try again."):unavailable();
    if (action==="status" && problem.code==="DISABLED") return ok({enabled:false});
    if (problem.status>=500) console.warn("guide",requestId,problem.code);
    return NextResponse.json({requestId,code:problem.code,message:problem.message},{status:problem.status,headers});
  }
}
