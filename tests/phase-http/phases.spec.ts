import {test,expect} from "@playwright/test";
import {execFileSync} from "node:child_process";
import {phaseId} from "@/services/assistant/phase-policy";
import {runPhase,delta,type Meter} from "../conversations/phase-browser";
import {classification,incident,scripts} from "../conversations/phases";
import {key} from "./fixtures";

test("A1–A4 Q2 Q5 restricted public phase in isolated contexts",async({browser})=>{
  test.setTimeout(180000);
  const phase=phaseId.parse(process.env.PW_GUIDE_HTTP);
  const rows=scripts(phase);
  const control=(cmd:string,id="")=>execFileSync(process.execPath,["--env-file-if-exists=.env.local",
    "--conditions=react-server","--import","tsx","tests/guide-http/control.ts",cmd],
    {encoding:"utf8",env:{...process.env,PW_ACTION:id}});
  const generations:number[]=[];
  const fault=process.env.PW_PHASE_FAULT;
  const failures=incident();
  const meter=async():Promise<Meter>=>{
    const m=JSON.parse(control("audit"));
    expect(+m.held).toBe(0);
    return {cost:+m.cost,attempts:+m.attempts,generations:+m.generations,unresolved:+m.unresolved,undispatched:+m.undispatched};
  };
  let last=await meter();
  const statuses:number[]=[];
  const durations:number[]=[];
  try {
    const results=await runPhase(browser,{phase,mode:"mock",independent:true,
      decision:async(id,state)=>{control(state,id);},
      tokens:rows.map((_,i)=>key(i,"token")),codes:rows.map((_,i)=>key(i,"code")),
      pause:async()=>{},meter:async()=>{
        const m=await meter();
        // Corrupt only a returned copy. The isolated SQL ledger must still reconcile.
        return fault==="accounting" && m.undispatched?{...m,cost:m.cost+1}:m;
      },record(i,j,log,status) {
        failures.note(status);
        if (phase==="A" && i===0 && j===2 && status==="passed") {
          expect(log.usage).toEqual({attempts:0,gen:0,undispatched:0,cost:0});
          expect(log.raw).toBe("untested");
          expect(log.effective).toBe("untested");
          expect(log.evidence).toBeUndefined();
        }
        failures.note(log.secondary);
        if (status!=="passed") console.info(i,j,status,log.stage,log.http,log.usage);
        if (log.http) statuses.push(log.http);
        if (log.ms!==undefined && log.pauseMs!==undefined && log.preflightMs!==undefined) durations.push(log.ms);
        if (log.usage) {
          generations.push(log.usage.gen);
          last={...last,cost:last.cost+log.usage.cost,attempts:last.attempts+log.usage.attempts,
            undispatched:last.undispatched+log.usage.undispatched,
            generations:last.generations+log.usage.gen};
        }
      }});
    const final=await meter();
    let secondary;
    try {delta(last,final,false);} catch(error) {secondary=classification(error);}
    console.info(phase,results,generations,{last,final,secondary});
    expect(durations).toHaveLength(statuses.length);
    if (fault==="accounting") {
      expect(failures.report()).toEqual({reason:"infrastructure.http",secondary:["accounting.delta"]});
      expect(secondary).toBe("accounting.delta");
      expect(results[0]).toEqual(["passed","infrastructure.http","blocked","blocked"]);
      expect(results[1]).toEqual(["untested","untested","untested"]);
      expect(final).toMatchObject({generations:1,attempts:2,cost:19800,unresolved:0,undispatched:1});
      return;
    }
    expect(secondary).toBeUndefined();
    if (fault==="conflict") {
      expect(results).toEqual([["passed","state.unexpectedClarification","blocked","blocked"],
        ["state.quantity","blocked","blocked"]]);
      expect(final).toMatchObject({attempts:3,generations:3,unresolved:0,undispatched:0});
      return;
    }
    if (fault==="permanent" || fault==="repeated") {
      const first=phase==="A"?1:0;
      expect(statuses).toEqual(first?[200,503]:[503]);
      expect(results[0][first]).toBe("infrastructure.http");
      expect(results[0].slice(first+1).every(s=>s==="blocked")).toBe(true);
      expect(results.slice(1).flat().every(s=>s==="untested")).toBe(true);
      expect(final).toMatchObject({generations:first,cost:19800*first,unresolved:0,attempts:first+(fault==="repeated"?2:1)});
      return;
    }
    expect(results).toEqual(rows.map(row=>row.map(()=>"passed")));
    if (phase==="A") expect(generations).toEqual([1,1,0,1,1,2,0]);
    expect(final.generations).toBe({A:6,B:9,C:3}[phase]);
    expect(final.attempts).toBe(final.generations+(fault==="once"?1:0));
    expect(generations.filter((_,i)=>!rows.flat()[i].message).every(n=>n===0)).toBe(true);
  } finally {control("stop");}
});
