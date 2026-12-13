import { dictionary, optionRules } from "./catalog";

export type RawQuery = Record<string,string | string[] | undefined>;
export const purposeNames: Record<string,string> = {
  gaming:"Gaming", programming:"Coding", study:"Studying", office:"Productivity",
  "content creation":"Content creation", "data entry":"Data entry", meetings:"Meetings",
  commuting:"Commuting", music:"Music",
};
export const sortNames = {
  priceAsc:"Price: low to high", priceDesc:"Price: high to low", nameAsc:"Name: A–Z",
  nameDesc:"Name: Z–A", relevance:"Relevance",
};
export const labels: Record<string,string> = {
  arrowKeys:"Dedicated arrow keys", quietClicks:"Quiet switches",
  anc:"Noise cancellation", battery:"Battery life (h)", backlight:"Backlighting", buttons:"Programmable buttons",
  color:"Colour", connections:"Connectivity", dpi:"DPI", form:"Form factor", handedness:"Handedness",
  layout:"Layout", microphone:"Microphone", switches:"Switch type", weight:"Weight (g)",
};
export function facetRules(category:string): (typeof dictionary)[string] {
  return Object.hasOwn(dictionary,category) ? {...dictionary[category], ...optionRules} : {};
}

export function queryParams(raw:RawQuery) {
  const params = new URLSearchParams();
  for (const [key,value] of Object.entries(raw)) {
    for (const v of Array.isArray(value) ? value : [value]) if (v) params.append(key,v);
  }
  return params;
}
export function browseHref(params:URLSearchParams) {
  return params.size ? "/products?"+params : "/products";
}
function price(value:string|null) {
  if (!value) return undefined;
  if (!/^\d{1,16}(\.\d{1,2})?$/.test(value)) throw new Error("Enter a non-negative INR price with up to two decimal places.");
  const [whole, fraction=""] = value.split(".");
  return BigInt(whole)*100n + BigInt(fraction.padEnd(2,"0"));
}
export function formatPrice(paise:bigint) {
  return "₹"+(paise/100n).toLocaleString("en-IN")+"."+(paise%100n).toString().padStart(2,"0");
}
export function parseDiscovery(params:URLSearchParams,categories:readonly string[]) {
  const category = params.get("category") ?? "";
  const purpose = params.get("purpose") ?? "";
  const q = (params.get("q") ?? "").trim();
  const sort = params.get("sort") || (q ? "relevance" : "priceAsc");
  const stock = params.get("stock");
  if (category && !categories.includes(category)) throw new Error("Choose a current catalog category.");
  if (purpose && !Object.hasOwn(purposeNames,purpose)) throw new Error("Choose a listed shopping purpose.");
  if (q.length>160) throw new Error("Shorten your search to 160 characters.");
  if (!Object.hasOwn(sortNames,sort) || (sort==="relevance" && !q)) throw new Error("Choose an available sort order.");
  if (stock && stock!=="available" && stock!=="sold-out") throw new Error("Choose a listed availability.");
  const minPaise = price(params.get("minPrice"));
  const maxPaise = price(params.get("maxPrice"));
  if (minPaise!==undefined && maxPaise!==undefined && minPaise>maxPaise) throw new Error("Minimum price must be at or below maximum price.");
  const facets:Record<string,(number|string|boolean)[]> = {};
  const rules = facetRules(category);
  for (const key of new Set(params.keys())) {
    const values = params.getAll(key);
    if (!key.startsWith("f.")) {
      if (!["q","category","purpose","stock","sort","minPrice","maxPrice"].includes(key) || values.length!==1)
        throw new Error("Remove the unrecognized or repeated search parameter.");
      continue;
    }
    const code = key.slice(2);
    if (!Object.hasOwn(rules,code) || values.length>20) throw new Error("Choose filters available for this category.");
    const rule = rules[code];
    facets[code] = values.map(value=>{
      if (rule.kind==="number" && /^\d{1,9}$/.test(value) && Number(value)>=(rule.min??0)) return Number(value);
      if (rule.kind==="boolean" && ["true","false"].includes(value)) return value==="true";
      if (rule.values?.includes(value)) return value;
      throw new Error("Choose a valid value for "+(labels[code]??code)+".");
    });
  }
  return {q,category,purpose,minPaise,maxPaise,facets,sort:sort as keyof typeof sortNames,
    inStock:stock ? stock==="available" : undefined};
}
