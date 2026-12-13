import type {NextRequest} from "next/server";
import {assistantRequest} from "@/server/assistant-http";

export const POST=(request:NextRequest)=>assistantRequest(request,"recovery");
