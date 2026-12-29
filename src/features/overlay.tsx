"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

export function useModal() {
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const element=ref.current!;
    const opener=document.activeElement;
    element.showModal();
    element.querySelector<HTMLElement>("[data-initial-focus]")?.focus({preventScroll:true});
    return ()=>{
      element.close();
      if(opener instanceof HTMLElement && opener.isConnected) opener.focus({preventScroll:true});
    };
  },[]);
  return ref;
}

export function Overlay({title, close, className="", children}: {
  title:string; close:()=>void; className?:string; children:React.ReactNode;
}) {
  const ref=useModal();
  return <dialog ref={ref} aria-label={title} className={"glass overlay "+className}
    onCancel={e=>{
      // Q3. Escape belongs to the top dialog, including a gallery inside inspection.
      e.stopPropagation();
      e.preventDefault();
      close();
    }}>
    <div className="overlay-head"><h2>{title}</h2>
      <button className="control" aria-label={"Close "+title} onClick={close}><X size={19}/></button>
    </div>
    {children}
  </dialog>;
}
