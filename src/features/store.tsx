"use client";

import Link from "next/link";
import { useSearchParams, useSelectedLayoutSegments } from "next/navigation";
import { useState, useRef, useEffect, createContext, useContext } from "react";
import { Header } from "@/features/navigation";
import { Wishlist } from "@/features/catalog/library";
import { HomeEnvironment } from "@/features/home/home-environment";
import { Footer } from "@/features/display";
import { CartLayer } from "@/features/cart/cart";
import { SearchDialog, SearchEntry } from "@/features/catalog/suggestions";
import dynamic from "next/dynamic";
import type { Pair } from "@/features/catalog/comparison";
import type { Memory } from "@/features/nova/conversation";
import { Overlay } from "@/features/overlay";

const Nova=dynamic(()=>import("@/features/nova/character").then(m=>m.Nova));
const Tour=dynamic(()=>import("@/features/tour").then(m=>m.Tour));
const Guide=dynamic(()=>import("@/features/guide").then(m=>m.Guide));
const Comparison=dynamic(()=>import("@/features/catalog/comparison").then(m=>m.Comparison));

type Category={name:string;slug:string};
type Panel="wishlist"|"accessories"|"guest"|"guide"|"search"|"tour"|"compare"|null;
type StoreState={
  categories:Category[]; query:string; change:(q:string)=>void;
  ask:(draft?:string)=>void; compare:(sku?:string,family?:string)=>void; show:(panel:Panel)=>void;
  comparePair:(value:Pair)=>void; minimize:(which:"tour"|"guide")=>void;
  pair:Pair; hidden:boolean; hide:(value:boolean)=>void;
};
const Store=createContext<StoreState|null>(null);
export function useStore() {
  const value=useContext(Store);
  if(!value) throw new Error("Missing storefront");
  return value;
}

export function Frame({categories,children}:{categories:Category[];children:React.ReactNode}) {
  const segments=useSelectedLayoutSegments();
  const home=segments.length===0;
  const listing=segments.length===1 && segments[0]==="products";
  const urlQuery=useSearchParams().get("q")??"";
  const [lastUrl,setLastUrl]=useState(urlQuery);
  const [query,change]=useState(urlQuery);
  const [panel,setPanel]=useState<Panel>(null);
  const [paused,pause]=useState<"tour"|"guide"|null>(null);
  const [tourStep,saveStep]=useState({page:"",index:0});
  const [hidden,hide]=useState(false);
  const [inspection,onInspect]=useState<{turn:string;sku:string}|null>(null);
  if(urlQuery!==lastUrl){setLastUrl(urlQuery);change(urlQuery);}
  const close=()=>show(null);
  const [draft,setDraft]=useState("");
  const memory=useRef<Memory>({history:[],draft:""});
  // The bounded transcript lives in this layout only, never browser storage.
  useEffect(()=>{
    if(panel==="guide") return;
    const data=memory.current;
    if(!data.until) return;
    const timer=setTimeout(()=>{
      data.history=[];
      data.draft="";
      data.until=undefined;
    },Math.max(0,data.until-Date.now()));
    return ()=>clearTimeout(timer);
  },[panel]);
  function show(value:Panel) {
    if(panel==="guide") {
      setDraft("");
      if(value) pause("guide");
    }
    if(value==="tour" || value==="guide") pause(null);
    setPanel(value);
  }
  function minimize(which:"guide"|"tour") {
    pause(which);
    close();
  }
  const launcher=useRef<HTMLElement|null>(null);
  const ask=(text?:string)=>{
    const target=document.activeElement;
    if(target instanceof HTMLElement && !target.closest(".nova-resume")) launcher.current=target;
    setDraft(text??(memory.current.draft?"":query));
    show("guide");
  };
  const [pair,select]=useState<Pair>({family:"keyboards",left:"",right:""});
  function comparePair(value:Pair) {
    select(value);
    show("compare");
  }
  const compare=(sku?:string,family?:string)=>{
    if(sku && family) {
      if(pair.family!==family || !pair.left) select({family,left:sku,right:""});
      else if(pair.left!==sku) select({...pair,right:sku});
    }
    show("compare");
  };
  return <Store.Provider value={{categories,query,change,ask,pair,compare,comparePair,minimize,show,hidden,hide}}>
    {home && <HomeEnvironment/>}
    <a className="skip-link" href="#content">Skip to content</a>
    <Header/>{children}
    {!home && !listing && <SearchEntry dock/>}
    <Footer/><CartLayer/>
    {panel==="wishlist" && <Wishlist close={close}/>}
    {panel==="tour" && <Tour close={close} progress={tourStep} save={saveStep}/>}
    {panel==="guide" && <Guide launcherRef={launcher} initialDraft={draft} memoryRef={memory} inspection={inspection} onInspect={onInspect} close={close}/>}
    {!panel && paused && <button className="nova-resume" aria-label={paused==="tour"?"Resume tour":"Restore Guide"}
      onClick={()=>paused==="tour"?show("tour"):ask("")}>
      <Nova pose="portrait"/><span>{paused==="tour"?"Resume tour":"Resume"}</span>
    </button>}
    {panel==="compare" && <Comparison pair={pair} select={select} close={close}/>}
    {panel==="search" && <SearchDialog close={close}/>}
    {panel==="guest" && <Overlay title="Guest shopping" close={close}>
      <p>You’re browsing a synthetic catalog for India. All prices are in INR. Adding an item does not reserve stock.</p>
      <p>A cookie connects this browser to your cart for 30 days after cart activity. Clear the cart and end your Guide session on shared devices.</p>
      <Link href="/cart" onClick={close}>View guest cart →</Link>
    </Overlay>}
    {panel==="accessories" && <Overlay title="Desk accessories" close={close}>
      <p>Explore keyboards, mice and headphones for your setup.</p>
      {categories.map(c=><Link className="control" key={c.slug} onClick={close} href={"/products?category="+c.slug}>{c.name}</Link>)}
    </Overlay>}
  </Store.Provider>;
}
