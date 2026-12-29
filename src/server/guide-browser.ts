import "server-only";
import {z} from "zod";
import {browserConfiguration,closed,guard,mini,offlineFixture,schedule} from "@/services/assistant/campaign";
import {privacyVersion} from "@/domain/guide-semantics";
import {diagnosticApproval,type Evidence} from "@/domain/guide-diagnostic";
import {responsesAdapter} from "@/services/assistant/responses";
import {phaseSession} from "@/services/assistant/phase-policy";
import {clock} from "@/services/assistant/meter";
import {database} from "./db/connection";

// Test transport is supplied by the offline Playwright server process only.
// Never substitute global fetch when the test preload is absent.
export async function browserGuide(headers:Headers) {
  const env=process.env;
  const mock=env.ASSISTANT_MODE==="mock-http";
  if (!mock && env.ASSISTANT_MODE!=="browser") return;
  if (!mock && env.GUIDE_MESSAGE_APPROVAL!==privacyVersion) throw closed();
  if (env.VERCEL || !env.CART_ORIGIN || headers.get("host")!==new URL(env.CART_ORIGIN).host) throw closed();
  const activation=z.uuid().parse(env.GUIDE_ACTIVATION);
  const phase=phaseSession(env,headers);
  const inviteId=phase?.invite??z.uuid().parse(env.GUIDE_INVITE_ID);
  if (mock && (env.PW_CART_TEST!=="1" || env.PW_RELEASE!=="1" || env.AI_ENABLED!=="false" ||
      env.CART_ORIGIN!=="http://127.0.0.1:3210" || env.OPENAI_API_KEY)) throw closed();
  const transport=mock?(globalThis as {guideFixture?:typeof fetch}).guideFixture:fetch;
  if (!transport || (mock && transport===fetch)) throw closed();
  const {key,policy}=mock?{key:"offline-only",policy:{
    [offlineFixture]:true,ledger:z.uuid().parse(env.GUIDE_TEST_LEDGER),fx:12000,funded:50000,model:mini,version:schedule.version,
  } as const}:browserConfiguration(env);
  const permit={...policy,activation,phaseLimit:phase?.limit};
  await database().transaction(async tx=>guard(tx,permit,await clock(tx)));
  let digest:string|undefined;
  let evidence:Evidence|undefined;
  const record=mock || !!phase || env.GUIDE_DIAGNOSTIC_APPROVAL===diagnosticApproval && env.APPROVED_DIAGNOSTIC_MICRO_INR==="7560000";
  const provider=responsesAdapter(permit,key,transport,record?value=>{digest=value;}:undefined);
  return {phase,grant:{permit,inviteId},provider,diagnostic:()=>digest,mode:mock?"mock" as const:"live" as const,
    observe:record?(value?:Evidence)=>{evidence=value;}:undefined,evidence:()=>evidence};
}
