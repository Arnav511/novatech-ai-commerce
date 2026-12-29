"use client";

import { useState } from "react";
import { Layers, X } from "lucide-react";
import Link from "next/link";
import { Overlay } from "@/features/overlay";
import { useStore } from "@/features/store";
import { ProductMedia } from "@/features/catalog/product-media";
import { type Detail, useChoice, variantMedia } from "@/features/catalog/choices";
import { AddToCart, Feedback } from "@/features/cart/cart";
import { formatPrice } from "@/domain/catalog-display";

type Item={id:string;name:string;sku:string;matchingSkus:string[];stock:number};
export type Pair={family:string;left:string;right:string};
type Props={pair:Pair;select:(pair:Pair)=>void;close:()=>void};

export function Comparison({pair,select,close}:Props) {
  const {categories,ask}=useStore();
  const [differences,setDifferences]=useState(false);
  const [all,expand]=useState(false);
  const family=useChoice<Item[]>("family="+encodeURIComponent(pair.family));
  const products=family.data??[];
  const find=(sku:string)=>products.find(p=>p.matchingSkus.includes(sku));
  const left=find(pair.left),right=find(pair.right);
  const first=useChoice<Detail>(left?"id="+left.id:"");
  const second=useChoice<Detail>(right?"id="+right.id:"");
  const sides=["left","right"] as const;
  const columns=sides.map((side,i)=>{
    const detail=i?second:first;
    const product=detail.data;
    const variant=product?.variants.find(v=>v.sku===pair[side]);
    const facts=product?.facts.filter(f=>!f.variantId || f.variantId===variant?.id)??[];
    return {side,detail,product,variant,facts};
  });
  const [a,b]=columns;
  const ready=!!(a.variant && b.variant);
  const labels=[...new Set(columns.flatMap(c=>c.facts.map(f=>f.label)))];
  const rows=labels.map(label=>({label,values:columns.map(c=>c.facts.find(f=>f.label===label)?.value??"Unknown")}))
    .filter(row=>!differences || row.values[0]!==row.values[1]);
  const groups=[
    {title:"Design and fit",labels:["Colour","Layout","Form factor","Handedness","Weight (g)"]},
    {title:"Connections and power",labels:["Connectivity","Battery life (h)"]},
    {title:"Features",labels:[]},
  ];
  const grouped=groups.map(()=>[] as typeof rows);
  for(const row of rows.slice(0,all?undefined:5)) {
    const index=groups.findIndex(group=>group.labels.includes(row.label));
    grouped[index<0?groups.length-1:index].push(row);
  }
  const delta=a.variant && b.variant ? BigInt(a.variant.seenPrice.replace(".",""))-BigInt(b.variant.seenPrice.replace(".","")) : 0n;
  return <Overlay title="Compare products" className="comparison" close={close}>
    <div className="chip-row">{categories.map(c=><button className="chip" key={c.slug}
      aria-pressed={pair.family===c.slug} onClick={()=>{if(c.slug!==pair.family) select({family:c.slug,left:"",right:""});}}>{c.name}</button>)}</div>
    {!ready && <p className="compare-intro">Choose two products from the same category to compare exact colours, prices and specifications.</p>}
    {family.failed?<button className="control" onClick={family.retry}>Couldn’t load options. Retry</button>:!family.data?<p role="status">Loading products…</p>:
      <div className="duo">{columns.map(({side,detail,product:p,variant:v},i)=>
        <section className="prism" key={side}>
          <select aria-label={i?"Second product":"First product"} value={find(pair[side])?.id??""}
            onChange={e=>select({...pair,[side]:products.find(item=>item.id===e.target.value)?.sku??""})}>
            <option value="">Choose product</option>
            {products.filter(item=>item.id===(i?right:left)?.id || item.id!==(i?left:right)?.id).map(item=>
              <option key={item.id} value={item.id}>{item.name}{item.stock?"":" · Sold out"}</option>)}
          </select>
          {pair[side] && <button className="clear-side" aria-label={"Remove "+side+" product"} onClick={()=>select({...pair,[side]:""})}><X size={15}/>Remove</button>}
          {!pair[side] && <div className="vacant"><Layers size={32}/><strong>{i?"Second":"First"} product</strong><span>Select a model above</span></div>}
          {detail.failed?<button onClick={detail.retry}>Retry product</button>:
            p && v?<><ProductMedia {...variantMedia(p,v)}/>
              <div className="compare-copy">
                <Link href={"/products/"+p.id+"?sku="+v.sku} onClick={close} scroll={false}>{p.name} ↗</Link>
                <strong>{v.price}</strong><small>{v.sku} · {v.stock?v.stock+" in stock":"Sold out"}</small>
                <select aria-label={p.name+" colour"} value={v.sku} onChange={e=>select({...pair,[side]:e.target.value})}>
                  {p.variants.map(option=><option key={option.id} value={option.sku} disabled={option.sku===pair[i?"left":"right"]}>{option.label}{option.stock?"":" · Sold out"}</option>)}
                </select>
                <AddToCart compact stock={v.stock} selection={{sku:v.sku,seenPrice:v.seenPrice,seenVariantRevision:v.seenVariantRevision}}/>
              </div></>:pair[side] && <p role="status">{!find(pair[side]) || p?"Option unavailable":"Loading option…"}</p>}
        </section>)}</div>}
    <Feedback/>
    {a.variant && b.variant && <>
      <div className="section-line"><h2>Specifications</h2><label><input type="checkbox" checked={differences} onChange={e=>setDifferences(e.target.checked)}/> Differences only</label></div>
      <div className="fact-scroll" tabIndex={0} role="region" aria-label="Product specifications"><table><thead><tr><th>{left?.name}</th><th>Feature</th><th>{right?.name}</th></tr></thead>
        {grouped.map((group,i)=>group.length>0 && <tbody key={groups[i].title}>
          <tr className="fact-family"><th scope="rowgroup" colSpan={3}>{groups[i].title}</th></tr>
          {group.map(({label,values})=><tr key={label} data-different={values[0]!==values[1]}><td>{values[0]}</td><th scope="row">{label}</th><td>{values[1]}</td></tr>)}</tbody>)}
      </table></div>
      {!rows.length && <p>No differences in recorded specifications.</p>}
      {rows.length>5 && <button className="control" onClick={()=>expand(!all)}>{all?"Show fewer":"All specifications"}</button>}
      <p className="delta">{delta===0n?"Both options cost the same.":(delta>0n?right?.name:left?.name)+" costs "+formatPrice(delta>0n?delta:-delta)+" less."}</p>
      <button className="primary control compare-ask" onClick={()=>ask("Compare "+pair.left+" and "+pair.right)}>Ask Nova about both</button>
    </>}
    <p>Synthetic demonstration catalog</p>
  </Overlay>;
}
