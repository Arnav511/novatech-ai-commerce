"use client";

import { useEffect, useRef } from "react";
import { SlidersHorizontal, X } from "lucide-react";

export function FilterPanel({children,count}:{children:React.ReactNode;count:number}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const sheet=dialog.current!;
    const viewport=window.visualViewport;
    const fit=()=>{
      if(!sheet.open) return;
      sheet.style.height=(viewport?.height??innerHeight)+"px";
      sheet.style.top=(viewport?.offsetTop??0)+"px";
      const focused=document.activeElement;
      if(focused instanceof HTMLInputElement && sheet.contains(focused))
        focused.scrollIntoView({block:"nearest"});
    };
    const desktop=matchMedia("(min-width: 1160px)");
    const dismiss=()=>{if(desktop.matches && sheet.open) sheet.close();};
    desktop.addEventListener("change",dismiss);
    viewport?.addEventListener("resize",fit);
    viewport?.addEventListener("scroll",fit);
    return ()=>{
      desktop.removeEventListener("change",dismiss);
      viewport?.removeEventListener("resize",fit);
      viewport?.removeEventListener("scroll",fit);
    };
  },[]);
  const badge=count>0 && <span className="filter-count" aria-hidden="true">{count}</span>;
  return <>
    <details open className="desktop-filters glass prism"><summary><SlidersHorizontal size={17}/> Filters{badge}</summary>{children}</details>
    <button className="mobile-filter-trigger control" onClick={()=>dialog.current?.showModal()}>
      <SlidersHorizontal size={17}/> Filters{badge}
    </button>
    <dialog ref={dialog} className="filter-drawer glass prism" aria-label="Product filters" onClose={e=>{e.currentTarget.style.removeProperty("height");e.currentTarget.style.removeProperty("top");}}>
      <div className="section-line"><h2>Filters</h2><button className="control" aria-label="Close filters" onClick={()=>dialog.current?.close()}><X/></button></div>
      {children}
    </dialog>
  </>;
}
