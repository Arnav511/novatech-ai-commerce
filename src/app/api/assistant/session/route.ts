import type {NextRequest} from "next/server";
import {assistantRequest} from "@/server/assistant-http";

export const GET=(request:NextRequest)=>assistantRequest(request,"status");
export const POST=(request:NextRequest)=>assistantRequest(request,"redeem");
export const DELETE=(request:NextRequest)=>assistantRequest(request,"end");
