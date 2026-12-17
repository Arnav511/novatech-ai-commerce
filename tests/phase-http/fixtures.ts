import {createHash} from "node:crypto";

export const key=(index:number,kind:string)=>createHash("sha256").update(process.env.PW_HTTP_INVITE+kind+index)
  .digest(kind==="token"?"hex":"base64url");
