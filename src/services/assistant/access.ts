import "server-only";
import {and,desc,eq,sql} from "drizzle-orm";
import {z} from "zod";
import {GuideError,roles,type Role} from "@/domain/assistant";
import {mac,issueToken,validToken} from "@/server/security/guest";
import type {Database} from "@/server/db/connection";
import {guests,invites,sessions,turns,authorizations} from "@/server/db/schema";
import {clock,redemption,type Tx} from "./meter";
import {guard,type Permit} from "./campaign";

export type BrowserGrant={permit:Permit;inviteId:string};
export type Auth={guest:string;session:string;browser?:BrowserGrant};
const denied=()=>new GuideError("ACCESS",401,"A valid invitation and the original browser are required.");
const hour=3600000;

export async function createInvite(db:Database,role:Role,hours=24,code=issueToken(),cutoff=Infinity) {
  if (!validToken(code)) throw denied();
  return db.transaction(async tx=>{
    const now=await clock(tx);
    if (cutoff<=now) throw denied();
    const expiresAt=new Date(Math.min(cutoff,now+hour*z.int().min(1).max(168).parse(hours)));
    const [row]=await tx.insert(invites).values({role:roles.parse(role),expiresAt,codeDigest:mac("invite",code)})
      .returning({id:invites.id});
    return {...row,expiresAt,code};
  });
}

export async function revoke(db:Database,id:string) {
  await db.transaction(async tx=>{
    await tx.update(invites).set({revokedAt:new Date()}).where(eq(invites.id,z.uuid().parse(id)));
    await tx.delete(sessions).where(eq(sessions.inviteId,id));
  });
}

async function guestRow(tx:Tx,token:string) {
  if (!validToken(token)) throw denied();
  const [guest]=await tx.select().from(guests).where(eq(guests.tokenDigest,mac("identity",token))).for("update");
  if (!guest || guest.expiresAt.getTime()<=await clock(tx)) throw denied();
  return guest;
}

export async function active(tx:Tx,auth:Auth) {
  if (!validToken(auth.session)) throw denied();
  const guest=await guestRow(tx,auth.guest);
  const [record]=await tx.select({session:sessions,invite:invites}).from(sessions)
    .innerJoin(invites,eq(sessions.inviteId,invites.id))
    .where(and(eq(sessions.guestId,guest.id),eq(sessions.secretDigest,mac("session",auth.session))))
    .for("update",{of:invites});
  const now=await clock(tx);
  if (!record || record.session.revokedAt || record.invite.revokedAt || !record.invite.redeemedAt ||
    Math.min(+guest.expiresAt,+record.session.expiresAt,+record.invite.expiresAt)<=now) throw denied();
  if (auth.browser) {
    if (record.invite.role!=="tester" || auth.browser.inviteId!==record.invite.id) throw denied();
    await guard(tx,auth.browser.permit,now);
  }
  return {id:record.session.id,inviteId:record.invite.id,role:roles.parse(record.invite.role),
    expiresAt:record.session.expiresAt,now};
}

export async function redeem(db:Database,guestToken:string,code:string,network:string,browser?:BrowserGrant) {
  // Failed attempts must count even when redemption rolls back.
  await db.transaction(async tx=>redemption(tx,await clock(tx),network));
  if (!validToken(code)) throw denied();
  return db.transaction(async tx=>{
    const guest=await guestRow(tx,guestToken);
    const [invite]=await tx.select().from(invites).where(eq(invites.codeDigest,mac("invite",code))).for("update");
    const now=await clock(tx);
    if (!invite || invite.revokedAt || invite.redeemedAt || +invite.expiresAt<=now || +guest.expiresAt<=now) throw denied();
    if (browser) {
      if (invite.role!=="tester" || invite.id!==browser.inviteId) throw denied();
      await guard(tx,browser.permit,now);
    }
    await tx.update(invites).set({redeemedAt:new Date(now)}).where(eq(invites.id,invite.id));
    const expiresAt=new Date(Math.min(now+8*hour,+invite.expiresAt,+guest.expiresAt));
    const session=issueToken();
    await tx.insert(sessions).values({guestId:guest.id,inviteId:invite.id,secretDigest:mac("session",session),expiresAt});
    return {session,expiresAt};
  });
}

export async function latest(tx:Tx,id:string,now:number) {
  const [row]=await tx.select().from(turns).where(and(eq(turns.sessionId,id),eq(turns.state,"done")))
    .orderBy(desc(turns.createdAt)).limit(1);
  if (!row || +row.expiresAt<=now) return;
  // A failed or interrupted interpretation cannot revive the last completed
  // snapshot. Keep its revision ID for reconnect, never its actionable choices.
  const [barrier]=await tx.select({context:turns.context}).from(turns).where(and(
    eq(turns.sessionId,id),sql`${turns.createdAt} > ${row.createdAt.toISOString()}::timestamptz`,
    sql`${turns.state} in ('pending','failed') and ${turns.context}->>'unresolved'='true'`
  )).orderBy(desc(turns.createdAt)).limit(1);
  return barrier?{...row,context:barrier.context}:row;
}

export async function reset(db:Database,auth:Auth,end=false) {
  await db.transaction(async tx=>{
    const {id}=await active(tx,auth);
    if (end) await tx.delete(sessions).where(eq(sessions.id,id));
    else {
      await tx.update(authorizations).set({state:"canceled"}).where(and(eq(authorizations.state,"pending"),
        sql`${authorizations.turnId} in (select id from turn where session_id=${id})`));
      await tx.update(turns).set({state:"reset",context:null,result:null}).where(eq(turns.sessionId,id));
    }
  });
}

export async function cleanup(db:Database) {
  await db.transaction(async tx=>{
    await tx.execute(sql`update "authorization" set state='expired' where state='pending' and expires_at<=now()`);
    await tx.execute(sql`delete from "authorization" where expires_at<now()-interval '30 minutes'`);
    await tx.execute(sql`delete from invite where expires_at<=now() or revoked_at is not null`);
    await tx.execute(sql`delete from session where expires_at<=now() or revoked_at is not null`);
    await tx.execute(sql`update turn set state='reset',context=null,result=null where expires_at<=now() and state!='reset'`);
    await tx.execute(sql`update usage set status='uncertain' where status='held' and created_at<now()-interval '1 minute'`);
    await tx.execute(sql`delete from bucket where window_end<=now() and scope not like 'sim-%' and scope not like 'paid-%'`);
  });
}
