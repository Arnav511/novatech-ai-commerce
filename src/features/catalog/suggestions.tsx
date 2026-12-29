"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, Box, Headphones, Keyboard, Mouse, Search, Sparkles, X } from "lucide-react";
import { useStore } from "@/features/store";
import { Overlay } from "@/features/overlay";
import { ProductMedia } from "@/features/catalog/product-media";
import { useSearchPlacement } from "@/features/catalog/search-placement";
import { exactFamily, startingPoints, useSearchPreview, type Suggestion } from "@/features/catalog/search-preview";

function Highlight({label,term}:{label:string;term:string}) {
  const start = label.toLowerCase().indexOf(term.toLowerCase());
  if (start<0) {
    const words=term.trim().split(/\s+/);
    if(words.length<2) return label;
    return label.split(/(\s+)/).map((part,i)=>{
      const match=words.find(word=>part.toLowerCase().includes(word.toLowerCase()));
      return match?<Highlight key={i} term={match} label={part}/>:part;
    });
  }
  const end = start+term.length;
  return <>{label.slice(0,start)}<mark>{label.slice(start,end)}</mark>{label.slice(end)}</>;
}

function ProductOption({item,term}:{item:Extract<Suggestion,{kind:"product"}>;term:string}) {
  const p=item.product;
  return <>
    <span className="match-photo" aria-hidden="true">
      {p.photo ? <ProductMedia {...p.photo} presentation="thumb"/> : <Box size={23}/>}
    </span>
    <span className="match-description">
      <strong><Highlight label={p.name} term={term}/></strong>
      <small>{p.sku} <span data-stock={p.stock>0}>{p.stock?"In stock":"Sold out"}</span></small>
    </span>
    <b>{p.price}</b><ArrowUpRight size={17}/>
  </>;
}

function Option({item,term}:{item:Suggestion;term:string}) {
  if (item.kind==="browse") return <><Search size={17}/>{item.label}<ArrowUpRight size={15}/></>;
  if (item.kind==="product") return <ProductOption item={item} term={term}/>;
  if (item.kind==="ask") return <><Sparkles size={18}/>Ask Nova<ArrowUpRight size={16}/></>;
  if (item.kind==="all") return <>View all results <span>for “{term}”</span><ArrowRight size={17}/></>;
  const Icon=item.kind==="term"?Search:item.category==="keyboards"?Keyboard:item.category==="mice"?Mouse:Headphones;
  return <><Icon size={18}/><span><Highlight label={item.label} term={term}/></span><ArrowUpRight size={16}/></>;
}

function identity(item:Suggestion) {
  return item.kind==="product"?"product-"+item.product.id:item.kind+"-"+item.label;
}

export function SearchEntry({dock=false,expanded=false}:{dock?:boolean;expanded?:boolean}) {
  const {query,change,categories,ask,hidden,show}=useStore();
  const params=useSearchParams();
  const router=useRouter();
  const browsing=usePathname()==="/products";
  const form=useRef<HTMLFormElement>(null);
  const input=useRef<HTMLInputElement>(null);
  const [editing,setEditing]=useState(false);
  const [selected,select]=useState("");
  const id=dock?"dock-input":expanded?"search-input":"hero-input";
  const listId=id+"-list";
  const term=query.trim();
  const starters=!term && !expanded && !dock;
  const open=editing && (!!term || starters);
  const {terms,families,hits,actions,options:matches,status,pendingRows}=useSearchPreview(term,categories,open);
  const options:Suggestion[]=starters?[...startingPoints]:matches;
  const active=options.findIndex(item=>identity(item)===selected);
  const match=exactFamily(term,categories);
  useSearchPlacement(form,editing,expanded);

  function dismiss() {
    setEditing(false);
    select("");
  }
  useEffect(()=>{
    if (!open) return;
    function outside(e:PointerEvent) {
      if (!form.current?.contains(e.target as Node)) dismiss();
    }
    document.addEventListener("pointerdown",outside,true);
    return ()=>document.removeEventListener("pointerdown",outside,true);
  },[open]);
  useEffect(()=>{
    if (open && active>=0) document.getElementById(listId+active)?.scrollIntoView({block:"nearest"});
  },[active,listId,open]);
  useEffect(()=>{
    if (open) form.current?.querySelector(".match-scroll")?.scrollTo(0,0);
  },[open,term]);

  function navigate(href:string) {
    if (expanded) show(null);
    router.push(href);
  }
  function search(text:string,category?:string) {
    const next=new URLSearchParams(browsing?params.toString():"");
    next.delete("q");
    if (category) {
      for (const key of [...next.keys()]) if (key.startsWith("f.")) next.delete(key);
      next.set("category",category);
    } else if (text) next.set("q",text);
    if (!next.has("q") && next.get("sort")==="relevance") next.delete("sort");
    navigate(next.size?"/products?"+next:"/products");
  }
  function choose(item:Suggestion) {
    dismiss();
    if (item.kind==="browse") return navigate(item.url);
    if (item.kind==="ask") return ask(query);
    if (item.kind==="product") {
      const {id,sku}=item.product;
      return navigate("/products/"+encodeURIComponent(id)+"?sku="+encodeURIComponent(sku));
    }
    if (item.kind==="term" || item.kind==="category") {
      change(item.label);
      return search(item.label,item.category);
    }
    search(term,match?.slug);
  }
  function option(item:Suggestion) {
    const index=options.indexOf(item);
    return <div role="option" key={identity(item)} id={listId+index} data-kind={item.kind}
      aria-selected={active===index} onClick={()=>choose(item)}>
      <Option item={item} term={term}/>
    </div>;
  }
  function group(name:string,items:Suggestion[]) {
    if (!items.length) return null;
    return <div role="group" aria-label={name}>
      <div className="match-heading" aria-hidden="true">{name}</div>
      {items.map(option)}
    </div>;
  }

  return <form ref={form} className={"entry "+(dock?"dock":expanded?"expanded-entry":"inline-entry")}
    action="/products" role="search" autoComplete="off" onSubmit={event=>{
      event.preventDefault();
      dismiss();
      search(term,match?.slug);
    }}>
    {browsing && [...params.entries()].filter(([key])=>key!=="q" &&
      !(match && (key==="category" || key.startsWith("f."))) &&
      !(key==="sort" && params.get("sort")==="relevance" && (match || !term)))
      .map(([k,v],i)=><input key={i} type="hidden" name={k} value={v}/>)}
    <Sparkles className="spark"/>
    <label className="search-field">
      <input ref={input} id={id} name={match?undefined:"q"} value={query} role="combobox" autoComplete="off"
        enterKeyHint="search" spellCheck={false} aria-autocomplete="list" aria-expanded={open} aria-controls={listId}
        aria-activedescendant={open && active>=0?listId+active:undefined}
        onChange={e=>{change(e.target.value);select("");setEditing(true);}}
        onClick={()=>setEditing(true)} onFocus={()=>setEditing(true)} onBlur={dismiss}
        onKeyDown={event=>{
          if (event.nativeEvent.isComposing) return;
          if (event.key==="Escape" && open) {
            event.preventDefault();
            event.stopPropagation();
            dismiss();
          } else if ((term || starters) && (event.key==="ArrowDown" || event.key==="ArrowUp")) {
            event.preventDefault();
            setEditing(true);
            const direction=event.key==="ArrowDown"?1:-1;
            const index=active<0 ? direction===1?0:options.length-1 : (active+direction+options.length)%options.length;
            select(identity(options[index]));
          } else if (event.key==="Enter" && open && active>=0) {
            event.preventDefault();
            choose(options[active]);
          }
        }}
        maxLength={160} aria-label={dock?"Search by name":"Find products by name"}
        placeholder={dock?"Explore products by name…":"Find your gear"}/>
      {!dock && !query && <span aria-hidden="true">What are you looking for today?</span>}
    </label>
    {match && <input type="hidden" name="category" value={match.slug}/>}
    {query && <button type="button" aria-label="Clear search" onClick={()=>{change("");input.current?.focus();dismiss();}}><X size={16}/></button>}
    <button className="submit" aria-label="Search catalog"><Search size={17}/><span>Search</span></button>
    {!expanded && <button type="button" className="ai" aria-haspopup="dialog" onClick={()=>ask(query)}>
      {dock && !hidden?<span className="avatar"><Image alt="" width={80} height={80} src="/novatech/guide/nova.webp"/></span>:<Sparkles size={20}/>}
      {dock?"Guide":"AI Guide"}
    </button>}
    <span role="status" className="sr-only">{open && (starters?"Three suggested catalog searches":status || (options.length-2)+" suggestions for "+term)}</span>
    <div className="match-panel" id={listId} role="listbox" aria-label="Search suggestions"
      aria-hidden={!open} inert={!open} onMouseDown={e=>e.preventDefault()}>
      {starters && <div className="match-scroll" role="presentation">{group("Try a catalog search",options)}</div>}
      {term && <><div className="match-scroll" role="presentation">
        {(terms.length>0 || families.length>0) && <div role="presentation" className="match-terms">
          {group("Suggestions",terms)}{group("Categories",families)}
        </div>}
        {group("Products",hits)}
        {pendingRows>0 ? <div aria-hidden="true">
          <div className="match-heading">Products</div>
          {Array.from({length:pendingRows},(_,i)=>
            <div key={i} className="match-skeleton"><i/><span><i/><i/></span><i/></div>)}
        </div> : status && <div className="match-status" aria-hidden="true">{status}</div>}
      </div>
      <div className="match-actions" role="group" aria-label="Search actions">{actions.map(option)}</div></>}
    </div>
  </form>;
}

export function SearchDialog({close}:{close:()=>void}) {
  const {categories}=useStore();
  useEffect(()=>{document.getElementById("search-input")?.focus();},[]);
  return <Overlay title="Search products" close={close} className="search-dialog">
    <SearchEntry expanded/>
    <div className="search-links">
      {categories.map(c=><Link key={c.slug} href={"/products?category="+c.slug} onClick={close}>{c.name}</Link>)}
    </div>
  </Overlay>;
}
