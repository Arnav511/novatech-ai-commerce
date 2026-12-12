import type { NextRequest } from "next/server";
import { cartRequest } from "@/server/cart-http";

export async function POST(request:NextRequest) {
  return cartRequest(request,"touch");
}
