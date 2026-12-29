"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useSelectedLayoutSegment } from "next/navigation";
import { Check, ShoppingCart } from "lucide-react";
import type { Bootstrap, CartView, Selection } from "@/domain/cart";
import { bootstrap, commit, prepare, readCart, RequestFailure, uncertain, type Edit, type Pending } from "./client";
import { CartDrawer } from "./drawer";

type Notice={text:string;error:boolean;sku?:string;undo?:Edit};
type State={
  cart?:CartView; loaded:boolean; busy:boolean; busySku?:string; removing?:string; notice?:Notice; unresolved:boolean;
  visible:boolean;close:()=>void;open:()=>void; edit:(change:Edit)=>void; reconcile:()=>void;
  syncGuide:(confirmed:Bootstrap)=>void;
};
const CartContext=createContext<State|null>(null);
export function useCart() {
  const value=useContext(CartContext);
  if (!value) throw new Error("Missing cart provider");
  return value;
}

export function CartProvider({children,hasGuest}:{children:React.ReactNode;hasGuest:boolean}) {
  const [cart,setCart]=useState<CartView>();
  const [visible,show]=useState(false);
  const [loaded,setLoaded]=useState(!hasGuest);
  const [busy,setBusy]=useState(false);
  const [busySku,setBusySku]=useState<string>();
  const [removing,markRemoval]=useState<string>();
  const [notice,notify]=useState<Notice>();
  const [unresolved,setUnresolved]=useState(false);
  const session=useRef<Bootstrap|null>(null);
  const pending=useRef<Pending|null>(null);
  const locked=useRef(false);
  const generation=useRef(0);

  useEffect(()=>{
    const dismissOnHistory=()=>show(false);
    window.addEventListener("popstate",dismissOnHistory);
    return ()=>window.removeEventListener("popstate",dismissOnHistory);
  },[]);

  useEffect(()=>{
    let active=true;
    async function refresh() {
      if (locked.current || pending.current || (!hasGuest && !session.current)) return;
      const visit=++generation.current;
      try {
        const current=await readCart();
        if (!active || generation.current!==visit) return;
        setCart(current);
        if (session.current) session.current.cart=current;
      } catch (error) {
        if (!active || generation.current!==visit) return;
        if (error instanceof RequestFailure && error.status===401) {
          session.current=null;
          setCart(undefined);
          if(!pending.current) notify({error:true,text:"This cart session is no longer available. Reconnect to start a guest cart."});
        } else notify({error:true,text:"Could not refresh your cart. Reconnect to check its status."});
      } finally {if(active) setLoaded(true);}
    }
    void refresh();
    window.addEventListener("focus",refresh);
    window.addEventListener("pageshow",refresh);
    return ()=>{ active=false; window.removeEventListener("focus",refresh); window.removeEventListener("pageshow",refresh); };
  },[hasGuest]);

  useEffect(()=>{
    if (!notice || notice.error || notice.undo) return;
    const timer=setTimeout(()=>notify(undefined),4000);
    return ()=>clearTimeout(timer);
  },[notice]);

  async function edit(change?:Edit) {
    if (locked.current || (change && pending.current)) return;
    locked.current=true;
    generation.current++;
    setBusy(true);
    setBusySku(change?.kind==="add" ? change.sku : undefined);
    markRemoval(change?.kind==="remove"?change.sku:undefined);
    notify(undefined);
    let attempt=pending.current;
    try {
      if (change) {
        if (!session.current || change.kind==="touch") {
          const connection=await bootstrap();
          session.current=connection;
          setCart(connection.cart);
          if (change.kind!=="touch" && cart && cart.revision!==connection.cart.revision) {
            notify({error:true,sku:"sku" in change?change.sku:undefined,text:"Your cart changed. Review it before trying again."});
            return;
          }
        }
        attempt=prepare(change,session.current);
      }
      if (!attempt) return;
      pending.current=attempt;
      const result=await commit(attempt,!change);
      setCart(result.cart);
      session.current={csrf:attempt.csrf,cart:result.cart};
      const command=attempt.command;
      if (command.kind!=="touch") {
        const removed=command.kind==="remove" && result.committedRevision===result.cart.revision
          ? cart?.lines.find(line=>line.sku===command.sku && line.included) : undefined;
        const text=command.kind==="add" ? `Added ${command.quantity} × ${command.sku} to cart` :
          command.kind==="clear" ? "Cart cleared" : command.kind==="remove" ? "Item removed" : command.replaceWith ? "Colour updated" : "Quantity updated";
        notify({text:result.committedRevision===result.cart.revision ? text : "Change confirmed. Your cart has since been updated.",
          error:false,undo:removed?{kind:"add",sku:removed.sku,quantity:removed.quantity,seenPrice:removed.unitPrice,seenVariantRevision:removed.variantRevision}:undefined,sku:"sku" in command ? command.sku : undefined});
      }
      pending.current=null;
    } catch(error) {
      const sku=change && "sku" in change ? change.sku : undefined;
      if (attempt && uncertain(error)) {
        notify({error:true,sku,text:"Change unconfirmed. Check its status before trying again."});
      } else {
        pending.current=null;
        if (error instanceof RequestFailure) {
          if (error.status===401 || error.status===403) {
            session.current=null;
            setCart(undefined);
          } else if (error.problem.cart) {
            setCart(error.problem.cart);
            if (session.current) session.current.cart=error.problem.cart;
          }
          notify({error:true,sku,text:error.message});
        } else notify({error:true,sku,text:"Cart unavailable. Check your connection and try again."});
      }
    } finally {
      setUnresolved(!!pending.current);
      locked.current=false;
      setBusy(false);
      setBusySku(undefined);
      markRemoval(undefined);
    }
  }
  function open() {
    show(true);
    if (!pending.current) void edit({kind:"touch"});
  }
  const syncGuide=useCallback((confirmed:Bootstrap)=>{
    if (session.current?.csrf===confirmed.csrf && BigInt(session.current.cart.revision)>BigInt(confirmed.cart.revision)) return;
    generation.current++;
    session.current=confirmed;
    setCart(confirmed.cart);
  },[]);
  return <CartContext.Provider value={{cart,visible,close:()=>show(false),loaded,busy,busySku,removing,notice,open,edit,unresolved,syncGuide,reconcile:()=>void edit()}}>
    {children}
  </CartContext.Provider>;
}

export function CartLayer() {
  const {visible,close}=useCart();
  const full=useSelectedLayoutSegment()==="cart";
  return visible ? <CartDrawer close={close}/> : full ? null : <div className="cart-toast" aria-live="polite"><Feedback/></div>;
}

export function Feedback() {
  const {notice,reconcile,unresolved,busy,edit}=useCart();
  if (!notice) return null;
  return <div className={notice.error?"cart-message problem":"cart-message"} role={notice.error?"alert":"status"}>
    {notice.text} {notice.undo && <button disabled={busy || unresolved} onClick={()=>{if(notice.undo) edit(notice.undo);}}>Undo removal</button>} {unresolved && <button disabled={busy} onClick={reconcile}>Check status</button>}
  </div>;
}

export function CartButton() {
  const {cart,open}=useCart();
  const count=cart?.count??0;
  return <button className="cart-button" aria-label={`Open cart, ${count} ${count===1?"item":"items"}`} aria-haspopup="dialog"
    title="Your cart is saved by a browser cookie for 30 days after cart activity" onClick={open}>
    <ShoppingCart aria-hidden="true"/>{count>0 && <span key={count}>{count}</span>}
  </button>;
}

export function AddToCart({selection,stock,compact=false}:{selection:Selection;stock:number;compact?:boolean}) {
  const [quantity,setQuantity]=useState(1);
  const {busy,busySku,edit,unresolved,notice}=useCart();
  const waiting=busySku===selection.sku;
  const confirmed=notice?.sku===selection.sku && !notice.error && notice.text.startsWith("Added ");
  const valid=Number.isInteger(quantity) && quantity>=1 && quantity<=stock;
  function add() {
    edit({kind:"add",quantity,...selection});
  }
  return <div className={compact?"quick-cart":"add-area"}>
    {!compact && stock>0 && <label>Quantity<input type="number" inputMode="numeric" min="1" max={stock} step="1"
      value={quantity||""} disabled={busy} onChange={event=>setQuantity(Number(event.target.value))}/></label>}
    <button className="cart-action" aria-busy={waiting} data-confirmed={confirmed || undefined} disabled={!valid || busy || unresolved} onClick={add}
      aria-label={compact ? (stock?"Add "+selection.sku+" to cart":"Sold out · "+selection.sku) : undefined}>
      {confirmed?<Check size={17} aria-hidden="true"/>:<ShoppingCart size={17} aria-hidden="true"/>}{!stock?"Sold out":waiting?"Adding…":compact?"Add":"Add to cart"}
    </button>
    {!compact && <div className="add-info">
      {stock>0 && !valid && <p role="alert">Choose 1 to {stock} units.</p>}
      <small>Saved in this browser for 30 days after cart activity using a cookie.</small>
      {(notice?.sku===selection.sku || unresolved) && <Feedback/>}
    </div>}
  </div>;
}
