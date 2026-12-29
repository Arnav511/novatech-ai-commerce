import Link from "next/link";
import {ArrowUpRight,BookOpen,CheckCircle2,Layers,ShoppingBag} from "lucide-react";
import {formatPrice} from "@/domain/catalog-display";
import type {Proposal} from "@/domain/guide-actions";
import {ProductMedia} from "@/features/catalog/product-media";
import {CompareButton} from "@/features/catalog/progressive";
import {useCart} from "@/features/cart/cart";
import {useStore} from "@/features/store";
import type {GuideResult} from "@/domain/assistant";

const money=(value:string)=>formatPrice(BigInt(value.replace(".","")));
type Advice=NonNullable<GuideResult["advice"]>;

// C6. A discovery candidate carries the catalog's JSON option key, whereas
// the summary and review already contain display text. Never show raw tuples.
function optionLabel({option,colour}:GuideResult["products"][number]) {
  if(!option.startsWith("[")) return option || colour;
  try {
    const pairs:unknown=JSON.parse(option);
    if(Array.isArray(pairs) && pairs.length && pairs.every(pair=>Array.isArray(pair) &&
        pair.length===2 && typeof pair[0]==="string" && typeof pair[1]==="string"))
      return pairs.map(pair=>pair[1]).join(" / ");
  } catch { /* Fall back to the explicit variant colour or just the SKU. */ }
  return colour;
}

// Keep the backend RecommendationNote boundary. A different SKU or turn
// cannot supply a reason, including in the screen-reader announcement.
export function matchedAdvice(answer?:GuideResult) {
  const note=answer?.advice;
  return note?.reason && answer?.products.some(p=>p.sku===note.sku)?note:undefined;
}
function RecommendationNote({advice}:{advice:Advice}) {
  return <p className="nova-advice">
    <strong>Why this pick</strong> {advice.reason}
    {advice.tradeoff && <span><strong>Trade-off</strong> {advice.tradeoff}</span>}
  </p>;
}

type Props={answer:GuideResult;active:boolean;suggest:(text:string)=>void;inspect:(sku:string)=>void};
export function Answer({answer,active,suggest,inspect}:Props) {
  const {open}=useCart();
  const {show,comparePair}=useStore();
  const {kind,products,missingQuantity,summary}=answer;
  const [first,second]=products;
  const note=matchedAdvice(answer);
  const added=kind==="added" && !!answer.mutation;
  const explanation=kind==="matches" && !products.length;
  return <div className="nova-answer" data-kind={kind}>
    <strong className="nova-speaker">{added?<CheckCircle2/>:explanation?<BookOpen/>:null}
      {added?"Added to your cart":kind==="canceled"?"Review canceled":kind==="noMatch"?"No matches":
        missingQuantity?"Quantity needed":kind==="clarify"?"One more detail":kind==="cart"?"Your cart":
        explanation?"Nova explains":"Nova"}</strong>
    <p>{answer.text}</p>
    {missingQuantity && <div className="nova-quantity">{missingQuantity.name} · {missingQuantity.option} · {missingQuantity.sku}</div>}
    {products.length>0 && !active && <small>Earlier results · check current price and stock</small>}
    {products.map((p,i)=>{
      const option=optionLabel(p);
      const number=answer.resultPosition??i+1;
      const selected=summary?.results[number-1]?.selected;
      return <article key={p.sku} className="nova-choice" data-selected={selected || undefined}>
        <div className="nova-product">
          <ProductMedia identity={p} shared presentation="thumb" category={p.category} src={p.image} alt={p.alt}/>
          <div>
            <div className="nova-meta"><span className="result-number">Result {number}</span>{selected && <b>Selected</b>}</div>
            <h3><Link href={"/products/"+p.id+"?sku="+encodeURIComponent(p.sku)} scroll={false}
              onNavigate={()=>inspect(p.sku)}><span className="sr-only">Inspect </span>{p.name}<ArrowUpRight aria-hidden="true" size={17}/></Link></h3>
            <div className="nova-variant">{option && <span>{option} · </span>}{p.sku}</div>
            <div className="nova-price"><b>{money(p.price)}</b><span className={p.stock?"available":""}>{p.stock?p.stock+" in stock":"Sold out"}</span></div>
          </div>
        </div>
        {note?.sku===p.sku && <RecommendationNote advice={note}/>}
        {!!p.facts.length && <details><summary>Specifications</summary>
          <ul>{p.facts.map((fact,index)=><li key={index}>{fact}</li>)}</ul>
        </details>}
        {!!p.unmet.length && <p>Preference unmet or unknown · {p.unmet.join(", ")}</p>}
        {active && <div className="nova-options">
          {!selected && <button onClick={()=>suggest("I choose option "+number)}>Select</button>}
          <button onClick={()=>suggest("Tell me about "+p.sku)}>Explain</button>
          <CompareButton sku={p.sku} name={p.name} family={p.category}/>
          <button onClick={()=>suggest("Cheaper alternatives to "+p.sku)}>Cheaper options</button>
          {p.stock>0 && <button onClick={()=>suggest("Review one "+p.sku)}>Review item</button>}
        </div>}
      </article>;
    })}
    {active && second && first.category===second.category && first.sku!==second.sku &&
      <button className="control nova-pair" onClick={()=>comparePair({family:first.category,left:first.sku,right:second.sku})}>
        <Layers size={16}/> Compare first two
      </button>}
    {active && (added || kind==="cart") && <button className="control nova-pair" onClick={()=>{show(null);open();}}>
      <ShoppingBag size={17}/> View cart
    </button>}
    {active && kind==="noMatch" && <button className="control nova-pair" onClick={()=>show("search")}>Explore products</button>}
  </div>;
}

export function Review({proposal:p,blocked,decide}:{proposal:Proposal;blocked:boolean;decide:(choice:"confirm"|"cancel")=>void}) {
  return <section className="guide-review" aria-label="Review addition">
    <h3>{p.name} <span>{p.option}</span></h3>
    <div>{p.sku} · {p.stock} in stock</div>
    <div>Add {p.quantity} × {money(p.unitPrice)}</div>
    <strong>Line total ({p.resultingQuantity}) <span>{money(p.lineTotal)}</span></strong>
    <small>Another message replaces this review. Expires at {new Date(p.expiresAt).toLocaleTimeString("en-IN")}.</small>
    <div className="guide-choices">
      <button disabled={blocked} onClick={()=>decide("cancel")}>Cancel</button>
      <button disabled={blocked} onClick={()=>decide("confirm")}>Confirm addition</button>
    </div>
  </section>;
}
