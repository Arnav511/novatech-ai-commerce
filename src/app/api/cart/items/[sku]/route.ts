import type { NextRequest } from "next/server";
import { cartRequest } from "@/server/cart-http";

export async function PATCH(request:NextRequest, context:RouteContext<"/api/cart/items/[sku]">) {
  return cartRequest(request,"set", (await context.params).sku);
}

export async function DELETE(request:NextRequest, context:RouteContext<"/api/cart/items/[sku]">) {
  return cartRequest(request,"remove", (await context.params).sku);
}
