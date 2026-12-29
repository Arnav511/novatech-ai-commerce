"use client";

import Link from "next/link";
import Image from "next/image";
import { Minus, Plus, Sparkles, Trash2, X } from "lucide-react";
import { useRef, useState } from "react";
import type { CartLine } from "@/domain/cart";
import { formatPrice } from "@/domain/catalog-display";
import { ProductMedia } from "@/features/catalog/product-media";
import { useModal } from "@/features/overlay";
import { RecentlyViewed, SaveProduct } from "@/features/catalog/library";
import { useStore } from "@/features/store";
import { useChoice, type Detail } from "@/features/catalog/choices";
import { useCart, Feedback } from "./cart";

function money(value:string) {
  return formatPrice(BigInt(value.replace(".","")));
}

function ChangeColour({line}:{line:CartLine}) {
  const {edit,cart,busy,unresolved}=useCart();
  const [active,show]=useState(false);
  const [sku,select]=useState("");
  const {data,failed,retry}=useChoice<Detail>(active?"id="+line.productId:"");
  const variant=data?.variants.find(v=>v.sku===sku);
  const count=(cart?.lines.find(item=>item.sku===sku)?.quantity??0)+line.quantity;
  if(!active) return <button className="edit-colour" onClick={()=>show(true)}>Change colour</button>;
  return <div className="colour-edit">
    {failed?<button onClick={retry}>Couldn’t load options. Retry</button>:!data?<p role="status">Loading colours…</p>:
      data.variants.length<2?<p>No other colours available.</p>:<>
        <select aria-label={"New colour for "+line.sku} value={sku} onChange={e=>select(e.target.value)}>
          <option value="">Choose colour</option>
          {data.variants.filter(v=>v.sku!==line.sku).map(v=><option key={v.sku} value={v.sku} disabled={!v.stock}>
            {v.label} · {v.price}{!v.stock?" · Sold out":""}</option>)}
        </select>
        {variant && <><p>{variant.sku} · {count} total · {formatPrice(BigInt(variant.seenPrice.replace(".",""))*BigInt(count))}</p>
          {count>variant.stock && <p>Only {variant.stock} available.</p>}
          <button className="control" disabled={busy || unresolved || count>variant.stock} onClick={()=>
            edit({kind:"set",sku:line.sku,replaceWith:sku,quantity:line.quantity,seenPrice:variant.seenPrice,seenVariantRevision:variant.seenVariantRevision})
          }>Confirm colour</button></>}
      </>}
    <button className="control" onClick={()=>{show(false);select("");}}>Cancel</button>
  </div>;
}

function Line({line,close}:{line:CartLine;close:()=>void}) {
  const {busy,unresolved,edit,removing}=useCart();
  const blocked=busy || unresolved;
  const {sku,quantity,stock}=line;
  const canEdit=line.available && stock>0 && !blocked;
  function set(quantity:number) {
    edit({kind:"set",sku,quantity,seenPrice:line.unitPrice,seenVariantRevision:line.variantRevision});
  }
  return <li className="cart-line prism" data-removing={sku===removing || undefined}>
    <div className="line-art">
    <ProductMedia src={line.image} alt={line.alt} category={line.category} shared identity={{...line,colour:line.option}}/>
      {line.available && <SaveProduct id={line.productId} sku={sku}/>}
    </div>
    <div>
      <div className="cart-row">
        {line.available ? <Link href={`/products/${line.productId}?sku=${sku}`} scroll={false} onNavigate={close}>{line.name}</Link>
          : <strong>{line.name}</strong>}
        <button className="remove-line" aria-label={"Remove "+sku} disabled={blocked}
          onClick={()=>edit({kind:"remove",sku})}><Trash2 size={17}/></button>
      </div>
      <p className="cart-option">{line.option} · {sku}</p>
      <p className="stock-note">{!line.available?"Unavailable":!stock?"Sold out":quantity===stock?"Stock limit reached · "+stock:stock+" in stock"}</p>
      {line.available && <ChangeColour line={line}/>}
      <p className="cart-unit">{line.previousPrice && <del>{money(line.previousPrice)} </del>}{money(line.unitPrice)} each</p>
      <div className="cart-row line-controls">
        <div className="stepper">
          <button aria-label={"Decrease "+sku} disabled={!canEdit || quantity<=1} onClick={()=>set(quantity-1)}><Minus size={15}/></button>
          <span>{quantity}</span>
          <button aria-label={"Increase "+sku} disabled={!canEdit || quantity>=stock} onClick={()=>set(quantity+1)}><Plus size={15}/></button>
        </div>
        <strong key={line.lineTotal}>{money(line.lineTotal)}</strong>
      </div>
    </div>
    {line.warnings.length>0 && <div className="line-warning">
      {line.warnings.map(text=><p key={text}>{text}</p>)}
      <Link href={"/products?category="+line.category} onClick={close}>Browse alternatives →</Link>
      {!line.included && <p>Excluded from subtotal.</p>}
      {canEdit && quantity>stock && <button onClick={()=>set(stock)}>Set quantity to {stock}</button>}
    </div>}
  </li>;
}

export function CartDrawer({close}:{close:()=>void}) {
  const ref=useModal();
  const closing=useRef(false);
  function dismiss() {
    const drawer=ref.current;
    if (!drawer || closing.current) return;
    closing.current=true;
    drawer.dataset.leaving="true";
    const exit=drawer.getAnimations().find(animation=>
      animation instanceof CSSAnimation && animation.animationName==="bag-exit");
    if(!exit) close();
    else void exit.finished.then(close,close);
  }
  return <dialog className="cart-drawer glass prism" ref={ref} aria-label="Shopping cart"
    onClick={e=>{if(e.target===ref.current) dismiss();}}
    onCancel={e=>{e.preventDefault();dismiss();}}>
    <CartContents close={close} dismiss={dismiss}/>
  </dialog>;
}

export function CartContents({close,dismiss}:{close?:()=>void;dismiss?:()=>void}) {
  const {cart,busy,edit,unresolved,loaded,notice}=useCart();
  const {ask}=useStore();
  const [confirm,setConfirm]=useState(false);
  const empty=loaded && !busy && !cart?.lines.length && !unresolved && (cart || !notice?.error);
  return <div className="cart-shell" onKeyDown={e=>{if(confirm && e.key==="Escape"){e.preventDefault();setConfirm(false);}}}>
      <div className="cart-top cart-row">
        {close?<h2>Shopping cart</h2>:<h1>Your cart</h1>}
        {cart && <span>{cart.count} {cart.count===1?"item":"items"}</span>}
        {close && <button className="control" aria-label="Close cart" onClick={dismiss}><X size={20}/></button>}
      </div>
      <div className="bag-status">
        {(busy || !loaded) && <p role="status">{cart?"Updating cart…":"Loading cart…"}</p>}
        <Feedback/>
      </div>
      <div className="cart-scroll">
        {cart && !!cart.lines.length && <ul>{cart.lines.map(line=><Line key={line.sku} line={line} close={close??(()=>{})}/>)}</ul>}
        {empty && <><div className="empty-cart">
          <Image alt="" src="/novatech/category/category-all-products.webp" width={220} height={115}/>
          <h3>Your cart is empty</h3>
          <p>Choose a product to get started.</p>
          <Link className="control" onClick={close} href="/products">Browse products</Link>
          <Link className="control" onClick={close} href="/#purpose">Shop by purpose</Link>
          <button className="control" onClick={()=>{close?.();ask();}}><Sparkles size={16}/>Ask Nova</button>
        </div><RecentlyViewed close={close}/></>}
        {!empty && loaded && !cart && !busy && !unresolved && <button className="control" onClick={()=>edit({kind:"touch"})}>Reconnect cart</button>}
      </div>
      <div className="cart-bottom prism">
        {!close && <h2>Order summary</h2>}
        {!!cart?.lines.length && (confirm ? <div className="clear-check">
          <p>Remove every item?</p>
          <button className="control" onClick={()=>setConfirm(false)}>Cancel</button>
          <button className="control" disabled={busy || unresolved} onClick={()=>{setConfirm(false);edit({kind:"clear"});}}>Confirm clear</button>
        </div> : <button className="clear-cart" disabled={busy || unresolved} onClick={()=>setConfirm(true)}>Clear cart</button>)}
        {cart && <div className="cart-row subtotal" aria-live="polite"><span>Merchandise subtotal</span><strong key={cart.subtotal}>{money(cart.subtotal)}</strong></div>}
        {close ? <><Link className="control" href="/cart" onClick={close}>View full cart</Link>
          <button className="cart-action" onClick={dismiss}>Continue shopping</button></> :
          <>{!!cart?.count && <button className="cart-action" onClick={()=>ask("Show my cart")}><Sparkles size={17}/> Review with Nova</button>}
          <Link className="control" href="/products">Continue shopping</Link></>}
        <p>This browser keeps a cart cookie for 30 days after opening or editing. Clear your cart on shared devices. Stock is not reserved.</p>
      </div>
    </div>;
}
