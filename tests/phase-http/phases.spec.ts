import {test,expect} from "@playwright/test";
import {execFileSync} from "node:child_process";
import {phaseId} from "@/services/assistant/phase-policy";
import {runPhase} from "../conversations/phase-browser";
import {scripts} from "../conversations/phases";
import {key} from "./fixtures";

test("A1–A4 Q2 Q5 restricted public phase in isolated contexts",async({browser})=>{
  test.setTimeout(180000);
  const phase=phaseId.parse(process.env.PW_GUIDE_HTTP);
  const rows=scripts(phase);
  const control=(cmd:string,id="")=>execFileSync(process.execPath,["--env-file-if-exists=.env.local",
    "--conditions=react-server","--import","tsx","tests/guide-http/control.ts",cmd],
    {encoding:"utf8",env:{...process.env,PW_ACTION:id}});
  const generations:number[]=[];
  try {
    const results=await runPhase(browser,{phase,mode:"mock",independent:true,
      decision:async(id,state)=>{control(state,id);},
      tokens:rows.map((_,i)=>key(i,"token")),codes:rows.map((_,i)=>key(i,"code")),
      pause:async()=>{},meter:async()=>{
        const m=JSON.parse(control("audit"));
        return {cost:+m.cost,attempts:+m.attempts,generations:+m.generations,unresolved:+m.unresolved};
      },record(i,j,log,status) {
        if (status!=="passed") console.info(i,j,status,log);
        if (log.usage) generations.push(log.usage.gen);
      }});
    console.info(phase,results,generations);
    expect(results).toEqual(rows.map(row=>row.map(()=>"passed")));
    expect(generations.filter((_,i)=>!rows.flat()[i].message).every(n=>n===0)).toBe(true);
  } finally {control("stop");}
});
