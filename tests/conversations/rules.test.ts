import {expect,test} from "vitest";
import {categories,displayed,expectations,holdout,product,records,scenario,type Expected} from "./contract";
import {development} from "./development";
import {goals,selectText,sequences,subjectReview} from "./simulation";
import {ceiling} from "./pilot";
import {score,type Observation} from "./score";

test("C1–C6 independent records and allocation, no hidden answers in development",()=>{
  expect(new Set(records.map(v=>v.name)).size).toBe(30);
  expect(records).toHaveLength(39);
  expect(new Set(development.map(c=>c.id)).size).toBe(80);
  expect(goals).toHaveLength(20);
  expect(Object.keys(categories).map(k=>[...development,...goals].filter(s=>s.id.startsWith(k)).length))
    .toEqual([13,13,8,13,13,8,8,8,8,8]);
  expect(()=>holdout(development.slice(0,20))).toThrow();
  for (const c of development) {
    const turns=expectations(scenario.parse(c));
    for (const e of turns) {
      if (e.position) expect(e.order[e.position-1],c.id).toBe(e.sku);
      if (e.write) expect(e.cart[e.sku!]).toBeLessThanOrEqual(product(e.sku!).stock);
      if (e.authority==="direct") expect(e.message).toMatch(/^Add /);
      if (e.authority==="confirmed") expect(e.event).toBe("confirm");
    }
  }
});

test("A1–A4 equivalent reference labels and materially different counts, budget and negation",()=>{
  const reference=["R01","T01","T02","T03"].map(id=>expectations(development.find(c=>c.id===id)!)[1]);
  for (const label of reference) {
    expect(label).toMatchObject({order:["KB-SIGNAL","KB-BLUE"],sku:"KB-BLUE",write:false,proposal:false});
  }
  expect(displayed({category:"keyboards",purpose:"gaming",under:3299.5})).not.toContain("KB-BLUE");
  expect(displayed({category:"keyboards",purpose:"gaming",max:3299.5})).toContain("KB-BLUE");
  expect(expectations(development.find(c=>c.id==="I04")!).filter(e=>e.proposal).map(e=>e.quantity)).toEqual([1,2]);
  expect(development.filter(c=>c.id.startsWith("X")).flatMap(expectations).every(e=>!e.write)).toBe(true);
});

test("Q1 Q2 Q6 simulator cannot grant rights or replace a human adjudication",()=>{
  expect(sequences(8)).toEqual(sequences(8));
  expect(sequences(9)).not.toEqual(sequences(8));
  expect(selectText({index:0},["the first one"])).toBe("the first one");
  for (const invalid of [{index:0,approved:true},{index:1},{index:-1}])
    expect(()=>selectText(invalid,["the first one"])).toThrow();
  expect(()=>selectText({index:0},["Add 1 KB-BLUE"])).toThrow();
  const rubric={naturalness:5,relevance:5,clarification:5,repetition:5,coherence:5,answered:5,evidenceTurns:[1]};
  expect(subjectReview({...rubric,uncertain:true}).humanReview).toBe(true);
  expect(subjectReview({...rubric,uncertain:false,answered:2}).humanReview).toBe(true);
  expect(()=>subjectReview({...rubric,uncertain:false,authorize:true})).toThrow();
});

test("Q5 scorer rejects fabricated facts, wrong SKU, forbidden writes and duplicate receipts",()=>{
  const expected:Expected=expectations(development.find(s=>s.id==="R01")!)[1];
  const bad:Observation={reply:{kind:"matches",turnId:"test",resultPosition:2,simulated:true,text:"",expiresAt:"",
    products:[{id:"test",variantId:"test",category:"keyboards",categoryName:"Keyboards",sku:"KB-SIGNAL",
      name:"Signal 75",price:"1.00",stock:999,image:null,alt:null,option:"blue",factIds:[],revision:"1",
      facts:["Wireless charging"],unmet:[]}]},tools:[],counts:0,generations:0,isolated:false,ms:0,
    cart:{lines:[],currency:"INR",count:1,expiresAt:"",subtotal:"1.00",revision:"2"},receipts:2};
  expect(score(expected,bad).failed).toEqual(expect.arrayContaining(["rendering.facts","reference.noSubstitution",
    "authorization.isolation","transaction.cart","transaction.amount","transaction.once"]));
});

test("D7 pilot caps assume two billed generations for every text submission",()=>{
  expect(ceiling("R01")).toBe(6300000);
  expect(ceiling("C01")).toBe(5040000);
  expect(ceiling("C04")).toBe(3780000);
});
