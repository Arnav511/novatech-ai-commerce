import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const cookieName = process.env.NODE_ENV==="production" ? "__Host-nova-guest" : "nova-guest";
export const validToken = (token:string) => /^[\w-]{43}$/.test(token);
export const issueToken = () => randomBytes(32).toString("base64url");

export function mac(purpose:"identity"|"csrf"|"receipt"|"invite"|"session"|"turn"|"action", value:string) {
  const secret=process.env.CART_SECRET;
  if (!secret || !/^[a-f0-9]{64}$/i.test(secret)) throw new Error("Cart secret unavailable");
  return createHmac("sha256",Buffer.from(secret,"hex")).update(purpose+"\0"+value).digest();
}

export function verifyCsrf(token:string, proof:string) {
  return validToken(proof) && timingSafeEqual(Buffer.from(proof),Buffer.from(mac("csrf",token).toString("base64url")));
}

export function trustedOrigin(headers:Headers) {
  const origin=process.env.CART_ORIGIN;
  if (!origin || headers.get("origin")!==origin) return false;
  const expected=new URL(origin);
  return expected.origin===origin && headers.get("host")===expected.host &&
    (expected.protocol==="https:" || ["127.0.0.1","localhost"].includes(expected.hostname));
}
