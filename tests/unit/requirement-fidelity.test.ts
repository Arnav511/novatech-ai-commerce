import {expect,test} from "vitest";
import {emptySearch,type Search} from "@/domain/assistant";
import {diagnostic,evidenceSchema} from "@/domain/guide-diagnostic";
import {reviewSearch} from "@/domain/requirement-fidelity";
import {semanticDigest} from "@/services/assistant/semantic-digest";
import {empty,examples,edit} from "../conversations/diagnostics";
import {assessMeaning,catalogAssessment,contextual} from "../conversations/pilot-assessment";
import {plan} from "../conversations/pilot";

const base={...empty,intent:"discover" as const};
const keyboard=edit("category","keyboard","keyboard");
const prior:Search={...emptySearch,category:"keyboard",keywords:["gaming"],max:"4500.00",maxInclusive:false};
const run=(text:string,changes:typeof empty.changes,search=emptySearch)=>
  reviewSearch({search,refs:[]},{...base,changes},text);

test.each([
  ["Could you find study headphones under ₹2,750?","headphones","study","2750.00",false],
  ["any office mice up to 2k please","mouse","office","2000.00",true],
  ["keyboards for programming, no more than 3400","keyboard","programming","3400.00",true],
  ["music headphones less than Rs. 3999.50","headphones","music","3999.50",false],
  ["a gaming mouse at most 1250","mouse","gaming","1250.00",true],
] as const)("A1 repair supported omissions and wrong limits: %s",(text,category,purpose,max,maxInclusive)=>{
  const r=run(text,[edit("max","90",text,"lte")]);
  expect(r.search).toMatchObject({category,keywords:[purpose],max,maxInclusive});
  expect(r.corrected).toEqual(expect.arrayContaining(["category","purpose","max"]));
});

test("A1 distinguish typed constraints from prices, soft preferences and exclusions",()=>{
  const s=run("Office mice under 80 g, ideally wireless",[edit("weight","80","under 80 g","lt"),
    edit("connections","wireless","wireless")]).search;
  expect(s?.max).toBeNull();
  expect(run("mice under 80 g",[]).search?.conditions[0]).toMatchObject({code:"weight",operator:"lt",values:["80"]});
  expect(s?.conditions).toContainEqual({code:"connections",operator:"in",values:["Bluetooth","receiver"],strength:"preferred"});
  expect(run("headphones without microphone",[]).search?.conditions[0]).toMatchObject({operator:"exclude",code:"microphone"});
  expect(run("study keyboards, not gaming",[keyboard]).search?.keywords).toEqual(["study"]);
  expect(run("keyboards, preferably gaming",[keyboard]).search).toBeUndefined();
});

test("A1 missing local vocabulary is not a veto",()=>{
  const r=run("Seeking cans for the daily train ride",[edit("category","headphones","cans"),
    edit("purpose","commuting","daily train ride")]);
  expect(r.search).toMatchObject({category:"headphones",keywords:["commuting"]});
  expect(r.corrected).toEqual([]);
});

test("A1 inherited constraints, withdrawal, replacement and stale changes",()=>{
  expect(run("blue, please",[edit("category","mouse","blue")],prior).search).toBeUndefined();
  expect(run("blue only",[edit("max","","blue","drop")],prior).search).toBeUndefined();
  expect(run("Drop my budget",[edit("max","","Drop my budget","drop")],prior).search)
    .toMatchObject({max:null,keywords:["gaming"]});
  expect(run("study instead of gaming",[edit("purpose","study","study")],prior).search)
    .toMatchObject({keywords:["study"],max:"4500.00"});
  expect(run("Actually under 2700",[edit("max","3400","2700","lte")],prior).search)
    .toMatchObject({keywords:["gaming"],max:"2700.00",maxInclusive:false});
  expect(run("office keyboards instead of mice",[edit("category","mouse","mice")]).search?.category).toBe("keyboard");
});

test("A1 reject conflicts, unsupported extras and false precision",()=>{
  expect(run("keyboards above 5000 but below 3000",[keyboard]).search).toBeUndefined();
  expect(run("keyboards around 3500",[keyboard,edit("max","3500","3500","lte")]).search).toBeUndefined();
  expect(run("keyboards, below 1500 or under 3000",[keyboard]).search).toBeUndefined();
  expect(run("keyboard",[keyboard,edit("color","red","keyboard")]).search).toBeUndefined();
  expect(run("keyboard",[keyboard,keyboard]).search).toBeUndefined();
  const restart=reviewSearch({search:prior,refs:[],unresolved:true},{...base,changes:[keyboard]},"keyboard");
  expect(restart.search).toMatchObject({keywords:[],max:null});
});

test("Q2 Q6 closed diagnostics distinguish representation, model meaning and correction",()=>{
  const [text,label]=examples[0],step=plan("N01")[0];
  const equivalent={...label,intent:"refine" as const};
  const assess=(m:typeof label)=>assessMeaning(label,diagnostic(m,emptySearch,reviewSearch({search:emptySearch,refs:[]},m,text)),step);
  expect(semanticDigest(label)).not.toBe(semanticDigest(equivalent));
  expect(assess(equivalent)).toMatchObject({model:"passed",effective:"passed"});
  const bad={...label,changes:[keyboard,edit("max","4000","4,000","lte")]};
  const report=assess(bad);
  expect(report).toMatchObject({model:"failed",effective:"passed",fields:{purpose:"failed",maxOperator:"failed"}});
  expect(assessMeaning(label,undefined,step)).toEqual({model:"untested",effective:"untested"});
  const safe=diagnostic({...bad,mention:"sensitive",changes:[edit("purpose","sensitive","sensitive")]},emptySearch);
  expect(JSON.stringify(safe)).not.toContain("sensitive");
  expect(evidenceSchema.safeParse({...safe,proof:"secret"}).success).toBe(false);
  expect(JSON.stringify(report)).not.toContain("source");
});

test("Q6 strict ranking is separate from eligible order and observed references",()=>{
  const [list,pick,question]=plan("N01"),order=[...list.order].reverse();
  expect(catalogAssessment(list,order)).toMatchObject({eligibility:"passed",coverage:"passed",exactOrder:"failed"});
  expect(catalogAssessment(list,["KB-BASE"])).toMatchObject({eligibility:"failed"});
  expect(catalogAssessment(list,[])).toMatchObject({eligibility:"blocked"});
  const selected=contextual(pick,order,2);
  expect(selected.sku).toBe("KB-SIGNAL");
  expect(contextual(question,order,"focus",selected.sku).sku).toBe("KB-SIGNAL");
  expect(()=>contextual(pick,[],2)).toThrow();
});
