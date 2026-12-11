"use client";

import { useRef } from "react";
import { SlidersHorizontal, X } from "lucide-react";

export function FilterPanel({children}:{children:React.ReactNode}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return <>
    <details open className="desktop-filters glass"><summary><SlidersHorizontal size={17}/> Filters</summary>{children}</details>
    <button className="mobile-filter-trigger control" onClick={()=>dialog.current?.showModal()}>
      <SlidersHorizontal size={17}/> Filters
    </button>
    <dialog ref={dialog} className="filter-drawer glass" aria-label="Product filters">
      <div className="section-line"><h2>Filters</h2><button className="control" aria-label="Close filters" onClick={()=>dialog.current?.close()}><X/></button></div>
      {children}
    </dialog>
  </>;
}
