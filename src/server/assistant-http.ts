import "server-only";
import {randomUUID} from "node:crypto";
import {NextResponse,type NextRequest} from "next/server";
import {z} from "zod";
import {GuideError,turnBody} from "@/domain/assistant";
import {active,latest,redeem,reset} from "@/services/assistant/access";
import {guideTurn} from "@/services/assistant/guide";
import {bootstrapLimit,clock} from "@/services/assistant/meter";
import {unavailable} from "@/services/assistant/provider";
import {CartError} from "@/services/cart";
import {cookieName,trustedOrigin,validToken,verifyCsrf} from "./security/guest";
import {readJson} from "./cart-http";
import {simulationEnabled} from "./config";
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
type Action="status"|"redeem"|"end"|"reset"|"turn";
export async function assistantRequest(req:NextRequest,action:Action) {
  try {
    if (req.nextUrl.search) throw new GuideError("QUERY",400,"Use the Guide panel.");
    if (!simulationEnabled()) {
      if (action==="status") return ok({enabled:false});
      throw unavailable();
    }
    const db=database();
    const guest=req.cookies.get(cookieName)?.value??"";
    const auth={guest,session:req.cookies.get(cookie)?.value??""};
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
          return {enabled:true,expiresAt:access.expiresAt,priorTurnId:prior?.id??null,contextUntil:prior?.expiresAt};
        });
        return ok(status);
      } catch(error) {
        if (!(error instanceof GuideError && error.status===401)) throw error;
      }
      if (action==="status") return ok({enabled:true});
      const {code}=z.strictObject({code:z.string().max(128)}).parse(await readJson(req));
      const access=await redeem(db,guest,code,network);
      return setCookie(ok({enabled:true,expiresAt:access.expiresAt,priorTurnId:null}),access.session,access.expiresAt);
    }
    const body=await readJson(req);
    if (action==="turn") return ok(await guideTurn(db,auth,z.uuid().parse(req.headers.get("idempotency-key")),turnBody.parse(body)));
    z.strictObject({}).parse(body);
    try {await reset(db,auth,action==="end");}
    catch(error) {
      if (!(action==="end" && error instanceof GuideError && error.status===401)) throw error;
    }
    const response=new NextResponse(null,{status:204,headers});
    return action==="end"?setCookie(response,"",new Date(0)):response;
  } catch(error) {
    const problem=error instanceof GuideError ? error :
      error instanceof z.ZodError || error instanceof CartError ?
        new GuideError("INVALID",error instanceof CartError?error.status:422,"Check your invitation or message and try again."):unavailable();
    const requestId=randomUUID();
    if (problem.status>=500) console.warn("guide",requestId,problem.code);
    return NextResponse.json({requestId,code:problem.code,message:problem.message},{status:problem.status,headers});
  }
}
