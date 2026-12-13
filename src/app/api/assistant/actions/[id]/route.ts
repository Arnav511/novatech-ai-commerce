import type {NextRequest} from "next/server";
import {assistantRequest} from "@/server/assistant-http";

export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  return assistantRequest(request,"decision",(await params).id);
}
