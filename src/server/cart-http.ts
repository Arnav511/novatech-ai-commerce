import "server-only";
import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { addBody, commandSchema, setBody, skuSchema, type Command, type CartProblem } from "@/domain/cart";
import { cartService, CartError } from "@/services/cart";
import { database } from "./db/connection";
import { cookieName, mac, trustedOrigin, validToken, verifyCsrf } from "./security/guest";

const limit=16*1024;
const headers={"Cache-Control":"private, no-store","Vary":"Cookie"};
type Action="guest"|"read"|"operation"|Command["kind"];

export async function readJson(request:Request) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json") {
    throw new CartError(400,"JSON","Send a JSON request.");
  }
  const reader=request.body?.getReader();
  const chunks:Uint8Array[]=[];
  let size=0;
  if (reader) {
    while (true) {
      const {done,value}=await reader.read();
      if (done) break;
      size+=value.length;
      if (size>limit) {
        await reader.cancel();
        throw new CartError(413,"LARGE","Cart request is too large.");
      }
      chunks.push(value);
    }
  }
  if (!size) return {};
  try {
    return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(chunks))) as unknown;
  } catch {
    throw new CartError(400,"JSON","Invalid JSON request.");
  }
}

function respond(value:unknown,token?:string,expiresAt?:string) {
  const response=NextResponse.json(value,{headers});
  if (token && expiresAt) response.cookies.set(cookieName,token,{
    path:"/",httpOnly:true,sameSite:"lax",secure:process.env.NODE_ENV==="production" || process.env.CART_ORIGIN?.startsWith("https:"),
    expires:new Date(expiresAt),
  });
  return response;
}

export async function cartRequest(request:NextRequest,action:Action,identifier?:string) {
  try {
    if (request.nextUrl.search) throw new CartError(400,"QUERY","Cart requests do not accept query parameters.");
    const token=request.cookies.get(cookieName)?.value??"";
    const service=cartService(database());
    if (action==="read") return respond(await service.read(token));
    if (action==="operation") {
      const result=await service.operation(token,z.uuid().parse(identifier));
      // The original response (including Set-Cookie) may have been lost. Restore its fixed deadline.
      return respond(result,token,result.cart.expiresAt);
    }
    if (!trustedOrigin(request.headers)) throw new CartError(403,"ORIGIN","Open the storefront in its original tab and try again.");
    if (action==="guest") {
      if (request.headers.get("x-cart-bootstrap")!=="1") throw new CartError(403,"BOOTSTRAP","Reload the storefront.");
      z.strictObject({}).parse(await readJson(request));
      const guest=await service.bootstrap(token);
      return respond({csrf:mac("csrf",guest.token).toString("base64url"),cart:guest.cart},
        guest.created ? guest.token : undefined,guest.cart.expiresAt);
    }
    if (!validToken(token)) throw new CartError(401,"SESSION","Enable cookies and reopen the cart.");
    if (!verifyCsrf(token,request.headers.get("x-cart-csrf")??"")) {
      throw new CartError(403,"CSRF","Your session changed. Reopen the cart before editing.");
    }
    const key=z.uuid().parse(request.headers.get("idempotency-key"));
    const body=await readJson(request);
    const fields=action==="add" ? addBody.parse(body) : action==="set" ? setBody.parse(body) : z.strictObject({}).parse(body);
    const command:Record<string,unknown>={kind:action,key,...fields};
    if (action==="remove" || action==="set") command.sku=skuSchema.parse(identifier);
    if (action!=="touch") {
      const match=request.headers.get("if-match");
      if (!match) throw new CartError(428,"REVISION","Refresh the cart before editing.");
      command.expected=/^"(\d+)"$/.exec(match)?.[1];
    }
    const result=await service.mutate(token,commandSchema.parse(command));
    return respond(result,token,result.cart.expiresAt);
  } catch (error) {
    const failure=error instanceof CartError ? error : error instanceof z.ZodError
      ? new CartError(422,"INVALID","Check the SKU, whole quantity and displayed price.")
      : new CartError(503,"UNAVAILABLE","Cart temporarily unavailable. Check the cart before trying again.");
    const problem:CartProblem={code:failure.code,message:failure.message,requestId:randomUUID(),cart:failure.cart};
    const response=NextResponse.json(problem,{status:failure.status,headers});
    if (failure.status===429) response.headers.set("Retry-After","60");
    return response;
  }
}
