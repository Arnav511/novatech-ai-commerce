"use client";

import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CartLine } from "@/domain/cart";
import { formatPrice } from "@/domain/discovery";
import { ProductMedia } from "@/features/catalog/product-media";
import { useCart, Feedback } from "./cart";

function money(value:string) {
  return formatPrice(BigInt(value.replace(".","")));
}

function Line({line,close}:{line:CartLine;close:()=>void}) {
  const {busy,unresolved,edit}=useCart();
  const blocked=busy || unresolved;
  const {sku,quantity,stock}=line;
  const canEdit=line.available && stock>0 && !blocked;
  function set(quantity:number) {
    edit({kind:"set",sku,quantity,seenPrice:line.unitPrice,seenVariantRevision:line.variantRevision});
  }
  return <li className="cart-line">
    <ProductMedia src={line.image} alt={line.alt} category={line.category}/>
    <div>
      <div className="cart-row">
        {line.available ? <Link href={`/products/${line.productId}?sku=${sku}`} scroll={false} onNavigate={close}>{line.name}</Link>
          : <strong>{line.name}</strong>}
        <button className="remove-line" aria-label={"Remove "+sku} disabled={blocked}
          onClick={()=>edit({kind:"remove",sku})}><Trash2 size={17}/></button>
      </div>
      <p className="cart-option">{line.option} · {sku}</p>
      <p className="cart-unit">{line.previousPrice && <del>{money(line.previousPrice)} </del>}{money(line.unitPrice)} each</p>
      <div className="cart-row line-controls">
        <div className="stepper">
          <button aria-label={"Decrease "+sku} disabled={!canEdit || quantity<=1} onClick={()=>set(quantity-1)}><Minus size={15}/></button>
          <span>{quantity}</span>
          <button aria-label={"Increase "+sku} disabled={!canEdit || quantity>=stock} onClick={()=>set(quantity+1)}><Plus size={15}/></button>
        </div>
        <strong>{money(line.lineTotal)}</strong>
      </div>
    </div>
    {line.warnings.length>0 && <div className="line-warning">
      {line.warnings.map(text=><p key={text}>{text}</p>)}
      {!line.included && <p>Excluded from subtotal.</p>}
      {canEdit && quantity>stock && <button onClick={()=>set(stock)}>Set quantity to {stock}</button>}
    </div>}
  </li>;
}

export function CartDrawer({close}:{close:()=>void}) {
  const {cart,busy,edit,unresolved}=useCart();
  const [confirm,setConfirm]=useState(false);
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=ref.current!;
    const opener=document.activeElement;
    dialog.showModal();
    return ()=>{
      dialog.close();
      if (opener instanceof HTMLElement) opener.focus({preventScroll:true});
    };
  },[]);
  return <dialog className="cart-drawer glass" ref={ref} aria-label="Shopping cart"
    onCancel={e=>{e.preventDefault(); if (confirm) setConfirm(false); else close();}}>
    <div className="cart-shell">
      <div className="cart-top cart-row">
        <h2>Shopping cart</h2>
        {cart && <span>{cart.count} {cart.count===1?"item":"items"}</span>}
        <button className="control" aria-label="Close cart" onClick={close}><X size={20}/></button>
      </div>
      <div className="cart-scroll">
        {busy && <p role="status">{cart?"Updating cart…":"Loading cart…"}</p>}
        <Feedback/>
        {cart && !!cart.lines.length && <ul>{cart.lines.map(line=><Line key={line.sku} line={line} close={close}/>)}</ul>}
        {cart && !cart.lines.length && !busy && <div className="empty-cart">
          <ShoppingBag size={54} strokeWidth={1.25} aria-hidden="true"/>
          <h3>Your cart is empty</h3>
          <p>Choose a product to get started.</p>
        </div>}
        {!cart && !busy && !unresolved && <button className="control" onClick={()=>edit({kind:"touch"})}>Reconnect cart</button>}
      </div>
      <div className="cart-bottom">
        {!!cart?.lines.length && (confirm ? <div className="clear-check">
          <p>Remove every item?</p>
          <button className="control" onClick={()=>setConfirm(false)}>Cancel</button>
          <button className="control" disabled={busy || unresolved} onClick={()=>{setConfirm(false);edit({kind:"clear"});}}>Confirm clear</button>
        </div> : <button className="clear-cart" disabled={busy || unresolved} onClick={()=>setConfirm(true)}>Clear cart</button>)}
        {cart && <div className="cart-row subtotal"><span>Merchandise subtotal</span><strong>{money(cart.subtotal)}</strong></div>}
        <button className="cart-action" onClick={close}>Continue shopping</button>
        <p>This browser keeps a cart cookie for 30 days after opening or editing. Clear your cart on shared devices. Stock is not reserved.</p>
      </div>
    </div>
  </dialog>;
}
