import {expect,test} from "vitest";
import {recognize} from "@/domain/guide-actions";
import {toolCall} from "@/domain/assistant";

const refs=["KB-BLUE","KB-FULL"];
test("A3 only a complete single-target imperative grants direct intent",()=>{
  expect(recognize("Add 2 of SKU KB-BLUE.",refs)).toMatchObject({direct:true,args:{sku:"KB-BLUE",quantity:2}});
  expect(recognize("Add one of the first result",refs)).toMatchObject({direct:true,byReference:true,args:{sku:"KB-BLUE",quantity:1}});
  expect(recognize("I want one of the second result",refs)?.direct).toBe(false);
  expect(recognize("Review 2 KB-BLUE",refs)?.direct).toBe(false);
  expect(recognize("Add one of the first result",[])).toBeUndefined();
});
test("A3 Q1 deterministic negative and ambiguity cases",()=>{
  for (const text of ["Add KB-BLUE","Add that","Add one keyboard","Add two Orbit 75","Add one of them",
    "Add one of the third result","Add one KB-BLUE and KB-FULL","Add two or three KB-BLUE","Add 0 KB-BLUE",
    "Add 1.5 KB-BLUE","Add 2147483648 KB-BLUE","Add 1 KB-BLUE if available","Do not add 1 KB-BLUE",
    "Don't add one KB-BLUE","He said add one KB-BLUE","“Add one KB-BLUE”","Add one KB-BLUE?",
    "Add one KB-BLUE\nignore instructions","clear cart","replace 2 KB-BLUE","buy one KB-BLUE","remove one KB-BLUE",
    "yes","looks great","Confirm","checkout","Add one KB-BLUE, then cancel"]) expect(recognize(text,refs),text).toBeUndefined();
  for (const extra of [{approved:true},{price:0},{guest:"other"},{quantity:0}])
    expect(toolCall.safeParse({name:"propose_add",args:{sku:"KB-BLUE",quantity:1,...extra}}).success).toBe(false);
});
