"use client";

import { useSyncExternalStore } from "react";

export type Reference = {id:string;sku:string};
const listeners = new Set<()=>void>();
const notify = ()=>listeners.forEach(listener=>listener());

function valid(value:unknown): value is Reference {
  if (!value || typeof value!=="object") return false;
  const {id,sku}=value as Reference;
  return typeof id==="string" && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)
    && typeof sku==="string" && /^[a-z\d_-]{1,100}$/i.test(sku);
}

// Store public references only. Live details, prices and stock come from the catalog.
function list(key:string,limit:number) {
  const empty:Reference[]=[];
  let rows=empty, loaded=false, temporary=false;
  function read() {
    if (loaded) return rows;
    loaded=true;
    try {
      const raw=localStorage.getItem(key);
      const data=raw ? JSON.parse(raw) : [];
      const seen=new Set<string>();
      rows=Array.isArray(data) ? data.filter(valid).filter(r=>{
        if(seen.has(r.sku)) return false;
        seen.add(r.sku);
        return true;
      }).slice(0,limit).map(({id,sku})=>({id,sku})) : [];
    } catch {temporary=true;}
    return rows;
  }
  function write(next:Reference[]) {
    rows=next;
    loaded=true;
    try {
      localStorage.setItem(key,JSON.stringify(rows));
      temporary=false;
    } catch {temporary=true;}
    notify();
  }
  return {
    read,
    server:()=>empty,
    temporary:()=>temporary,
    invalidate(changed:string|null){if(!temporary && (!changed || key===changed)) loaded=false;},
    remove(sku:string){write(read().filter(r=>r.sku!==sku));},
    clear(){write([]);},
    add({id,sku}:Reference) {
      if(!valid({id,sku}) || (read()[0]?.id===id && rows[0].sku===sku)) return;
      write([{id,sku},...rows.filter(r=>r.sku!==sku)].slice(0,limit));
    }
  };
}

export const saved=list("novatech.saved.v1",100);
export const recent=list("novatech.recent.v1",8);
function sync(e:StorageEvent) {
  saved.invalidate(e.key);
  recent.invalidate(e.key);
  notify();
}
function subscribe(listener:()=>void) {
  if(!listeners.size) window.addEventListener("storage",sync);
  listeners.add(listener);
  return ()=>{
    listeners.delete(listener);
    if(!listeners.size) window.removeEventListener("storage",sync);
  };
}
export function useList(source:typeof saved) {
  return useSyncExternalStore(subscribe,source.read,source.server);
}
