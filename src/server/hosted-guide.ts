import "server-only";
import type {GuideAccessState,Role} from "@/domain/assistant";
import {mini,schedule} from "@/services/assistant/campaign";
import {releaseSettings} from "./db/connection";

type Scope="shopping"|"education";
type RequestContext={env:NodeJS.ProcessEnv;host:string|null;now:number;scope:Scope};
// Verified server records only. No client JSON, headers or launch flags supply these facts.
export type HostedEvidence={
  stopped:boolean;
  release?:{deployment:string;commit:string;origin:string;until:number;shopping:string;education?:string};
  campaign?:{active:boolean;deployment:string;until:number};
  financialAuthority:boolean;
  provider:Record<Scope,boolean>;
  invitation?:{id:string;deployment:string;role:Role;validUntil:number;revoked:boolean};
  guest?:string;
  session?:{guest:string;invite:string;validUntil:number;revoked:boolean;consent:Partial<Record<Scope,string>>};
};

type Unavailable="configuration"|"rates"|"release"|"campaign"|"finance"|"provider";
type Assessment={state:GuideAccessState;reason:Unavailable|"off"|"stopped"|"invitation"|"session"|"expiry"|"consent"|"ready"};
const unavailable=(reason:Unavailable):Assessment=>({state:"temporarily-unavailable",reason});

// P4, Q1/Q2/Q5. A policy assessment carries no grant, key or dispatch capability.
export function assessHosted({env,host,now,scope}:RequestContext,evidence:HostedEvidence):Assessment {
  if ((env.ASSISTANT_MODE??"disabled")==="disabled" && (env.AI_ENABLED??"false")==="false")
    return {state:"disabled",reason:"off"};
  const deployment=env.VERCEL_DEPLOYMENT_ID,commit=env.VERCEL_GIT_COMMIT_SHA;
  if (env.ASSISTANT_MODE!=="hosted_demo" || env.AI_ENABLED!=="true" || env.CI ||
      !releaseSettings("application",env) || !host || env.CART_ORIGIN!=="https://"+host ||
      !deployment || !/^dpl_[A-Za-z0-9]{1,100}$/.test(deployment) || !commit || !/^[a-f0-9]{40}$/.test(commit) ||
      env.AI_MODEL!==mini || env.AI_RATE_VERSION!==schedule.version) return unavailable("configuration");
  if (evidence.stopped!==false) return {state:"disabled",reason:"stopped"};
  if (!Number.isSafeInteger(now) || now<schedule.from || now>=schedule.until) return unavailable("rates");

  const {release,campaign,invitation,guest,session}=evidence;
  const current=(until:number)=>Number.isSafeInteger(until) && now<until;
  if (!release || release.deployment!==deployment || release.commit!==commit || release.origin!==env.CART_ORIGIN ||
      !current(release.until) || !release.shopping || !release[scope]) return unavailable("release");
  if (!campaign || campaign.active!==true || campaign.deployment!==deployment || !current(campaign.until))
    return unavailable("campaign");
  if (evidence.financialAuthority!==true) return unavailable("finance");
  if (evidence.provider[scope]!==true) return unavailable("provider");
  if (!invitation?.id || invitation.role!=="judge" || invitation.revoked!==false || invitation.deployment!==deployment)
    return {state:"invitation-required",reason:"invitation"};
  if (!guest || !session || session.revoked!==false || session.guest!==guest || session.invite!==invitation.id)
    return {state:"invitation-required",reason:"session"};
  if (!current(invitation.validUntil) || !current(session.validUntil)) return {state:"expired",reason:"expiry"};
  if (session.consent.shopping!==release.shopping || session.consent[scope]!==release[scope])
    return {state:"consent-required",reason:"consent"};
  return {state:"active",reason:"ready"};
}

// M10A.2 has no hosted accounting authority, release approval, session issuer
// or transport. Keep this projection closed even if the assessment evolves.
export function hostedStatus(host:string|null) {
  const result=assessHosted({env:process.env,host,now:Date.now(),scope:"shopping"},{
    stopped:false,financialAuthority:false,provider:{shopping:false,education:false},
  });
  return {enabled:false,state:result.state==="disabled"?"disabled":"temporarily-unavailable"} as const;
}
