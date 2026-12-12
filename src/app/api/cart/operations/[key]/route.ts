import type { NextRequest } from "next/server";
import { cartRequest } from "@/server/cart-http";

export async function GET(request:NextRequest, context:RouteContext<"/api/cart/operations/[key]">) {
  return cartRequest(request,"operation", (await context.params).key);
}
