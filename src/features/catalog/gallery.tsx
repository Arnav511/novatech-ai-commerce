"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, ZoomIn, ZoomOut } from "lucide-react";
import { type Detail, type Variant, variantMedia } from "@/features/catalog/choices";
import { ProductMedia } from "@/features/catalog/product-media";
import { useDepth } from "@/features/home/use-depth";
import { fitGallery } from "@/features/catalog/gallery-fit";
import { Overlay } from "@/features/overlay";

function views(product:Detail,variant:Variant) {
  const primary=variantMedia(product,variant);
  const scene=product.useCases.includes("gaming")?"gaming":product.useCases.includes("study")?"studying":"productivity";
  const photos=product.gallery.filter(m=>(m.variantId===variant.id || !m.variantId) && m.src!=="/products/placeholder.svg")
    .sort((a,b)=>Number(!!b.variantId)-Number(!!a.variantId));
  const extra=photos.slice(1).map((m,i)=>({label:"Photo "+(i+2),media:{...primary,src:m.src,alt:m.alt,shared:!m.variantId}}));
  return [{label:"Photo",media:primary},...extra,{label:"Close-up",media:primary},
    {label:"Setup",media:primary,scene:"/novatech/purpose/scene-"+scene+".webp"}];
}
type View=ReturnType<typeof views>[number];

function Render({view,size}:{view:View;size:"thumb"|"stage"|"full"}) {
  const [missing,setMissing]=useState(false);
  if (view.scene) return missing ? <span>Setup image unavailable</span> :
    <Image fill alt="" src={view.scene} sizes={size==="thumb"?"72px":size==="full"?"92vw":"50vw"} onError={()=>setMissing(true)}/>;
  return <ProductMedia {...view.media} eager={size!=="thumb"} presentation={size}/>;
}

function Showroom({items,index,select,expand}:{items:View[];index:number;select:(index:number)=>void;expand?:()=>void}) {
  const full=!expand;
  const ref=useDepth<HTMLDivElement>();
  const [zoom,setZoom]=useState(1);
  const [limit,setLimit]=useState(1);
  const start=useRef<{x:number;y:number;dx:number;dy:number}|null>(null);
  const offset=useRef({x:0,y:0});
  const item=items[index];
  const fit=useRef({width:0,height:0});
  useEffect(()=>{
    const stage=ref.current!;
    const measure=()=>{
      const img=stage.querySelector("img");
      if(!img?.naturalWidth || !stage.clientWidth || !stage.clientHeight) return;
      const frame=fitGallery(stage,img,full);
      fit.current=frame;
      setLimit(frame.limit);
      setZoom(1);
      offset.current={x:0,y:0};
      stage.style.removeProperty("--pan-x");
      stage.style.removeProperty("--pan-y");
    };
    const observer=new ResizeObserver(measure);
    observer.observe(stage);
    stage.addEventListener("load",measure,true);
    measure();
    return ()=>{observer.disconnect();stage.removeEventListener("load",measure,true);};
  },[full,index,ref]);
  function pan(x:number,y:number) {
    const stage=ref.current!;
    const clamp=(v:number,size:number)=>Math.max(-size,Math.min(size,v));
    offset.current={x:clamp(x,Math.max(0,(fit.current.width*zoom-stage.clientWidth)/2)),y:clamp(y,Math.max(0,(fit.current.height*zoom-stage.clientHeight)/2))};
    stage.style.setProperty("--pan-x",offset.current.x+"px");
    stage.style.setProperty("--pan-y",offset.current.y+"px");
  }
  function change(i:number) {
    if(i===index) return;
    pan(0,0);setZoom(1);setLimit(1);
    select((i+items.length)%items.length);
  }
  function magnify() {
    pan(0,0);
    setZoom(zoom>1?1:limit);
  }
  return <div className="viewer" onKeyDown={event=>{
    if(!event.key.startsWith("Arrow")) return;
    const x=event.key==="ArrowLeft"?-1:event.key==="ArrowRight"?1:0;
    const y=event.key==="ArrowUp"?-1:event.key==="ArrowDown"?1:0;
    if(zoom>1 || item.label==="Close-up") pan(offset.current.x-48*x,offset.current.y-48*y);
    else if(x) change(index+x);
    else return;
    event.preventDefault();
  }}>
    <div className="stage-wrap">
      <div className={"gallery-stage "+(full?"":"depth")} ref={ref}
        data-view={item.label} data-zoomed={zoom>1}
        style={{"--zoom":zoom} as React.CSSProperties}
        onPointerDown={e=>{
          if(!e.isPrimary) return;
          start.current={x:e.clientX,y:e.clientY,dx:offset.current.x,dy:offset.current.y};
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={e=>{
          const s=start.current;
          if(!s || !e.isPrimary || (zoom===1 && item.label!=="Close-up")) return;
          pan(s.dx+e.clientX-s.x,s.dy+e.clientY-s.y);
        }}
        onPointerCancel={()=>{start.current=null;}}
        onPointerUp={e=>{
          const s=start.current;
          if(!s || !e.isPrimary) return;
          start.current=null;
          const dx=e.clientX-s.x;
          if(zoom===1 && item.label!=="Close-up" && Math.abs(dx)>45 && Math.abs(dx)>Math.abs(e.clientY-s.y)) change(index+(dx<0?1:-1));
        }}>
        <div className="gallery-art" key={item.label}><Render view={item} size={full?"full":"stage"}/></div>
        {item.scene && <span>Illustrative setup · Products may differ</span>}
      </div>
      <span className="position-count" aria-live="polite">{index+1} / {items.length}</span>
      {expand ? <button className="icon-control expand" aria-label="Expand gallery" onClick={expand}><Expand size={18}/></button>:
        limit>1.05 && <button className="icon-control expand" aria-label={zoom>1?"Reset zoom":"Zoom in"} onClick={magnify}>
          {zoom>1?<ZoomOut/>:<ZoomIn/>}</button>}
      <button className="icon-control previous" aria-label="Previous image" onClick={()=>change(index-1)}><ChevronLeft/></button>
      <button data-initial-focus={full || undefined} className="icon-control next" aria-label="Next image" onClick={()=>change(index+1)}><ChevronRight/></button>
    </div>
    <div className="gallery-controls thumbs">{items.map((view,i)=>
      <button type="button" key={view.label} aria-label={view.label} aria-pressed={index===i} onClick={()=>change(i)}>
        <span aria-hidden="true"><Render view={view} size="thumb"/></span>{view.label}
      </button>)}</div>
    {(zoom>1 || item.label==="Close-up") && <p className="muted">Drag or use the arrow keys to pan.</p>}
  </div>;
}

export function Gallery({product,variant}:{product:Detail;variant:Variant}) {
  const [index,select]=useState(0);
  const [expanded,expand]=useState(false);
  const props={items:views(product,variant),index,select};
  return <div className="detail-gallery">
    <Showroom {...props} expand={()=>expand(true)}/>
    {expanded && <Overlay title={product.name+" · "+variant.label} close={()=>expand(false)} className="gallery-overlay">
      <Showroom {...props}/>
    </Overlay>}
  </div>;
}
