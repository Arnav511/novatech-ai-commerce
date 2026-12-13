import type {NextRequest} from "next/server";
import {assistantRequest} from "@/server/assistant-http";

export const DELETE=(request:NextRequest)=>assistantRequest(request,"reset");
