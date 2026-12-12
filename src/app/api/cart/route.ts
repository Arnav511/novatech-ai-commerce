import type { NextRequest } from "next/server";
import { cartRequest } from "@/server/cart-http";

export async function GET(request:NextRequest) {
  return cartRequest(request,"read");
}

export async function DELETE(request:NextRequest) {
  return cartRequest(request,"clear");
}
