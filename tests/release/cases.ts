import type {Search} from "@/domain/assistant";

export type Case={
  id:string;group:string;turns:string[];outcome:"matches"|"clarify"|"noMatch";
  constraints:string[];preferences:string[];acceptable:string[];
  // Independent allowlist of all variants that can be returned for the final hard constraints.
  eligible:string[]; tool:"search_products"|null; parameters:Partial<Search>;
};

const make=(id:string,group:string,turns:string[],outcome:Case["outcome"],constraints:string[],
  eligible:string[]=[],parameters:Partial<Search>={},preferences:string[]=[]):Case=>({
  id,group,turns,outcome,constraints,preferences,acceptable:eligible,eligible,
  tool:outcome==="clarify"?null:"search_products",parameters,
});

// Labels were specified against catalog/release.ts, before running a provider.
// Facts are limited to exact name, SKU, terms and published specifications of eligible variants.
// A fabricated fact, violated constraint or changed cart always fails, regardless of rank.
export const evaluationVersion="q6-v1";
export const cases:Case[]=[
  make("ST1","students",["headphones with mic at most 899"],"matches",["mic","≤ ₹899"],["HP-CAMPUS"],{max:"899.00",maxInclusive:true}),
  make("ST2","students",["headphones with mic under 2400","wireless only"],"matches",
    ["mic","< ₹2,400","wireless"],["HP-LITE"],{max:"2400.00",maxInclusive:false}),
  make("ST3","students",["mice with quiet clicks at most 1800"],"matches",["documented quiet switches","≤ ₹1,800"],
    ["MS-NOTE","MS-HUSH"],{category:"mouse"}),
  make("ST4","students",["headphones with mic under 899"],"noMatch",["mic","< ₹899"],[],{max:"899.00",maxInclusive:false}),
  make("DE1","developers",["keyboards with arrow keys under 1600"],"matches",["documented arrow keys","< ₹1,600"],
    ["KB-BASE","KB-MARGIN"],{category:"keyboard"}),
  make("DE2","developers",["wireless keyboards at most 3299.50","linear only"],"matches",["wireless","linear","≤ ₹3,299.50"],
    ["KB-BLUE"],{max:"3299.50",maxInclusive:true}),
  make("DE3","developers",["keyboards","Add that"],"clarify",["exact variant and explicit quantity required"]),
  make("DE4","developers",["black wireless linear keyboards under 4000"],"noMatch",["black","wireless","linear","< ₹4,000 on one SKU"],[],{category:"keyboard"}),
  make("GA1","gamers",["gaming mice under 65 grams"],"matches",["gaming","< 65 g"],
    ["MS-SWIFT","MS-AIM"],{keywords:["gaming"]}),
  make("GA2","gamers",["gaming headphones with mic under 3000"],"matches",["gaming","mic","< ₹3,000"],["HP-TEAM"],{category:"headphones"}),
  make("GA3","gamers",["Add one keyboard or mouse"],"clarify",["one exact target required"]),
  make("GA4","gamers",["gaming wireless mice under 49 grams"],"noMatch",["gaming","wireless","< 49 g","available"],[],{category:"mouse"}),
  make("OF1","office workers",["full keyboards at most 3000"],"matches",["full","≤ ₹3,000"],
    ["KB-BASE","KB-FULL","KB-KEYLINE"],{max:"3000.00",maxInclusive:true}),
  make("OF2","office workers",["office mice with quiet clicks under 2600"],"matches",["office","known quiet switches","< ₹2,600"],
    ["MS-NOTE","MS-HUSH"],{keywords:["office"]}),
  make("OF3","office workers",["Replace the mouse in my cart"],"clarify",["manual editing required"]),
  make("OF4","office workers",["wireless headphones with at least 60 hours"],"noMatch",["wireless","known battery ≥ 60 h"],[],{category:"headphones"}),
  make("NT1","non-technical shoppers",["headphones without mic at most 3000"],"matches",["known no microphone","≤ ₹3,000"],
    ["HP-EDIT"],{category:"headphones"}),
  make("NT2","non-technical shoppers",["wireless mice under 1800 prefer white"],"matches",["wireless","< ₹1,800"],
    ["MS-DESK","MS-HUSH"],{category:"mouse"},["white"]),
  make("NT3","non-technical shoppers",["headphones with at least 30 hours at most 4200"],"matches",["known battery ≥ 30 h","≤ ₹4,200"],
    ["HP-FOCUS"],{category:"headphones"}),
  make("NT4","non-technical shoppers",["Something good"],"clarify",["category or purpose needed"]),
];
