import type { Bootstrap, CartProblem, CartView, Command, Mutation } from "@/domain/cart";

export class RequestFailure extends Error {
  constructor(public problem:CartProblem, public status:number) { super(problem.message); }
}
async function request<T>(path:string,init:RequestInit={}):Promise<T> {
  const response=await fetch("/api/"+path,{
    credentials:"same-origin",cache:"no-store",signal:AbortSignal.timeout(8000),...init,
  });
  const data=await response.json();
  if (!response.ok) throw new RequestFailure(data,response.status);
  return data;
}

export function bootstrap() {
  const start=()=>request<Bootstrap>("guest",{
    method:"POST",headers:{"Content-Type":"application/json","X-Cart-Bootstrap":"1"},body:"{}",
  });
  // Prevent two first-use tabs from creating competing guest cookies.
  return navigator.locks ? navigator.locks.request("novatech-cart",start) : start();
}
export const readCart=()=>request<CartView>("cart");

type EditFields<T> = T extends Command ? Omit<T,"key"|"expected"> : never;
export type Edit = EditFields<Command>;

export type Pending = {command:Command;csrf:string};
export function prepare(edit:Edit,session:Bootstrap):Pending {
  const key=crypto.randomUUID();
  const command:Command=edit.kind==="touch" ? {kind:"touch",key} :
    {...edit,key,expected:session.cart.revision};
  return {command,csrf:session.csrf};
}

function submit({command,csrf}:Pending) {
  const headers:Record<string,string>={
    "Content-Type":"application/json","X-Cart-CSRF":csrf,"Idempotency-Key":command.key,
  };
  if (command.kind!=="touch") headers["If-Match"]='"'+command.expected+'"';
  let path="cart";
  let method="DELETE";
  let body:Record<string,string|number>={};
  if (command.kind==="touch") {
    path="cart/activity";
    method="POST";
  } else if (command.kind==="remove") {
    path="cart/items/"+command.sku;
  } else if (command.kind==="add" || command.kind==="set") {
    path="cart/items";
    method=command.kind==="add" ? "POST" : "PATCH";
    body={quantity:command.quantity,seenPrice:command.seenPrice,seenVariantRevision:command.seenVariantRevision};
    if (command.kind==="add") body.sku=command.sku;
    else {
      path+="/"+command.sku;
      if(command.replaceWith) body.replaceWith=command.replaceWith;
    }
  }
  return request<Mutation>(path,{method,headers,body:JSON.stringify(body)});
}

export function uncertain(error:unknown) {
  return !(error instanceof RequestFailure) || error.status>=500;
}
export async function commit(change:Pending,recover=false):Promise<Mutation> {
  if (!recover) {
    try { return await submit(change); }
    catch(error) { if (!uncertain(error)) throw error; }
  }
  // A 404 may mean the first transaction is still in flight. Reuse its exact key and terms.
  try { return await request<Mutation>("cart/operations/"+change.command.key); }
  catch(error) {
    if (error instanceof RequestFailure && error.status===404) return submit(change);
    throw error;
  }
}
