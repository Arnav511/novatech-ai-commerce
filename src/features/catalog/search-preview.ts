import { useEffect, useRef, useState } from "react";
import { purposeNames } from "@/domain/catalog-display";
import { variantMedia, type Detail } from "@/features/catalog/choices";

type Category = { slug: string; name: string };
type Photo = ReturnType<typeof variantMedia>;
type Hit = { id: string; sku: string; name: string; stock: number; price: string; photo?: Photo };
export const startingPoints = [
  {kind:"browse",label:"Gaming mice under ₹2,500",url:"/products?category=mice&purpose=gaming&maxPrice=2500"},
  {kind:"browse",label:"Headphones for studying",url:"/products?category=headphones&purpose=study"},
  {kind:"browse",label:"Keyboards for coding",url:"/products?category=keyboards&purpose=programming"},
] as const;
export type Suggestion =
  | typeof startingPoints[number]
  | { kind: "term"; label: string; category?: string }
  | { kind: "category"; label: string; category: string }
  | { kind: "product"; label: string; product: Hit }
  | { kind: "all"; label: string }
  | { kind: "ask"; label: string };

const singular: Record<string,string> = { keyboards:"keyboard", headphones:"headphone", mice:"mouse" };
const rank = (name:string, q:string) => {
  const i = name.toLowerCase().indexOf(q);
  return i === 0 ? 0 : i > 0 ? 1 : 2;
};

export function exactFamily(term:string,categories:Category[]) {
  const word=term.trim().toLowerCase();
  return categories.find(c=>c.name.toLowerCase()===word || singular[c.slug]===word);
}

// S3. Keep term completion independent from the catalog's keyword contract.
export function completions(q:string, categories:Category[]) {
  const terms:Suggestion[] = [];
  const families:Suggestion[] = [];
  if (!q) return {terms,families};
  const sorted = (a:Suggestion,b:Suggestion) => rank(a.label,q)-rank(b.label,q);
  for (const {name,slug} of categories) {
    const words = [singular[slug],name.toLowerCase()].filter(word=>word?.includes(q));
    if (words.length) families.push({kind:"category",label:name,category:slug});
    for (const label of words) terms.push({kind:"term",label,category:slug});
  }
  for (const word of Object.keys(purposeNames)) {
    if (word.includes(q)) terms.push({kind:"term",label:word});
  }
  return { terms:terms.sort(sorted).slice(0,2), families:families.sort(sorted).slice(0,2) };
}

async function products(params:string, signal:AbortSignal):Promise<Hit[]> {
  const response = await fetch("/api/catalog?"+params,{signal});
  if (!response.ok) throw new Error("Catalog unavailable");
  const rows:unknown = await response.json();
  if (!Array.isArray(rows) || !rows.every(row=>row && typeof row.id==="string" &&
    typeof row.sku==="string" && typeof row.name==="string" &&
    typeof row.price==="string" && Number.isInteger(row.stock))) throw new Error("Invalid catalog");
  return rows.map(({id,name,sku,stock,price})=>({id,name,sku,stock,price}));
}

// C6. Only the detail response identifies the variant photo. Cache public
// media for the current interaction, never the price or availability.
async function photoFor(hit:Hit,signal:AbortSignal) {
  const response=await fetch("/api/catalog?id="+encodeURIComponent(hit.id),{signal});
  if (!response.ok) return;
  const data:Detail=await response.json();
  const variant=data.variants.find(v=>v.sku===hit.sku);
  if (variant && data.id===hit.id && data.name===hit.name) return variantMedia(data,variant);
}

// One provider for every entry. Family names aren't necessarily indexed keywords.
export function useSearchPreview(input:string, categories:Category[], enabled:boolean) {
  const q = input.trim().toLowerCase();
  const {terms,families} = completions(q,categories);
  const family = families.length===1 && families[0].kind==="category" ? families[0].category : "";
  const [response,setResponse] = useState<{key:string; hits?:Hit[]}>();
  const photos = useRef(new Map<string,Photo>());
  const key = enabled && q ? q+"|"+family : "";
  // A reopened query must wait for fresh terms, even after A → B → A.
  // Retain geometry only. Product identity, stock and prices never cross searches.
  const [pending,setPending]=useState(3);
  if(response && response.key!==key) {
    setPending(key ? response.hits?.length || 1 : 3);
    setResponse(undefined);
  }
  useEffect(()=>{
    if (!enabled || !q) {
      photos.current.clear();
      return;
    }
    const controller = new AbortController();
    const {signal} = controller;
    async function search() {
      try {
        let rows = await products("q="+encodeURIComponent(q),signal);
        if (family && rows.length<3 && !signal.aborted) {
          const more = await products("family="+encodeURIComponent(family),signal)
            .catch(error=>{if (!rows.length) throw error; return [];});
          rows = rows.concat(more.filter(p=>!rows.some(r=>r.id===p.id)));
        }
        if (signal.aborted) return;
        const hits = rows.sort((a,b)=>rank(a.name,q)-rank(b.name,q)).slice(0,3)
          .map(hit=>({...hit,photo:photos.current.get(hit.id+":"+hit.sku)}));
        setResponse({key,hits});
        await Promise.all(hits.map(async hit=>{
          if (hit.photo) return;
          const photo=await photoFor(hit,signal).catch(()=>undefined);
          if (!photo || signal.aborted) return;
          photos.current.set(hit.id+":"+hit.sku,photo);
          setResponse(previous=>previous?.key===key ? {key,hits:previous.hits?.map(
            row=>row.id===hit.id ? {...row,photo} : row
          )} : previous);
        }));
      } catch {
        if (!signal.aborted) setResponse({key});
      }
    }
    void search();
    return ()=>controller.abort();
  },[q,family,key,enabled]);
  const current = response?.key===key ? response : undefined;
  const hits:Suggestion[] = (current?.hits??[]).map(product=>({kind:"product",label:product.name,product}));
  const actions:Suggestion[] = [{kind:"all",label:"View all results"},{kind:"ask",label:"Ask Nova"}];
  const options = [...terms,...families,...hits,...actions];
  const status = !current ? "Searching products…" : !current.hits ? "Product suggestions unavailable. You can still search." :
    !hits.length ? "No matching products" : "";
  // Reserve the previous footprint during a lookup, never its stale options.
  const pendingRows = current ? 0 : pending;
  return {terms,families,hits,actions,options,status,pendingRows};
}
