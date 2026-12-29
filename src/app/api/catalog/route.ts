import { z } from "zod";
import { catalogChoices } from "@/services/storefront";

const query=z.union([
  z.strictObject({q:z.string().trim().min(1).max(160)}),
  z.strictObject({family:z.enum(["keyboards","mice","headphones"])}),
  z.strictObject({id:z.uuid()}),
]);

export async function GET(request:Request) {
  const params=new URL(request.url).searchParams;
  const input=query.safeParse(Object.fromEntries(params));
  if(params.size!==1 || !input.success) return new Response(null,{status:400});
  try {
    const data=await catalogChoices(input.data);
    return Response.json(data,{status:data?200:404,headers:{"Cache-Control":"no-store"}});
  } catch {
    return new Response(null,{status:503});
  }
}
