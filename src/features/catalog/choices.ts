"use client";

import {useEffect, useState} from "react";
import type {presentDetail} from "@/services/storefront";

export type Detail=ReturnType<typeof presentDetail>;
export type Variant=Detail["variants"][number];

export function useChoice<T>(params:string) {
  const [state,set]=useState<{key:string;data?:T}>();
  const [version,refresh]=useState(0);
  const key=params+"-"+version;
  useEffect(()=>{
    if(!params) return;
    const controller=new AbortController();
    async function load() {
      try {
        const response=await fetch("/api/catalog?"+params,{signal:controller.signal});
        if(!response.ok) throw new Error();
        const data=await response.json();
        if(!controller.signal.aborted) set({key,data});
      } catch {if(!controller.signal.aborted) set({key});}
    }
    void load();
    return ()=>controller.abort();
  },[params,key]);
  return {data:state?.key===key?state.data:undefined,failed:state?.key===key && !state.data,retry:()=>refresh(v=>v+1)};
}

export function variantMedia(p:Detail,v:Variant) {
  const photo=p.gallery.find(m=>m.variantId===v.id)??p.gallery.find(m=>!m.variantId);
  return {category:p.category,src:photo?.src,alt:photo?.alt,shared:!photo?.variantId,
    identity:{sku:v.sku,name:p.name,model:p.model,colour:v.label}};
}
