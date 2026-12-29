"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";

export function InspectionDialog({children}:{children:React.ReactNode}) {
  const router=useRouter();
  const ref=useRef<HTMLDialogElement>(null);
  const leaving=useRef(false);
  useEffect(()=>{
    const dialog=ref.current!;
    const opener=document.activeElement;
    const previous=document.body.style.overflow;
    document.body.style.overflow="hidden";
    dialog.showModal();
    return ()=>{
      dialog.close();
      document.body.style.overflow=previous;
      if(opener instanceof HTMLElement && opener.isConnected) opener.focus({preventScroll:true});
    };
  },[]);
  function dismiss() {
    if(leaving.current) return;
    leaving.current=true;
    const dialog=ref.current!;
    if(document.documentElement.hasAttribute("data-no-motion") || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {router.back();return;}
    const animation=dialog.animate([{opacity:1, transform:"scale(1)"},{opacity:0, transform:"scale(.985)"}],
      {duration:130,easing:"ease-in",fill:"forwards"});
    animation.onfinish=()=>router.back();
  }
  return <dialog ref={ref} className="inspection glass" aria-label="Product inspection"
    onCancel={e=>{e.preventDefault();dismiss();}}>
    <div className="inspection-tools"><span>Product inspection</span><button className="control" aria-label="Close product inspection" onClick={dismiss}>Close <X size={18}/></button></div>
    {children}
  </dialog>;
}
