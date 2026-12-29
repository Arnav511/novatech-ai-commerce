"use client";

import {Nova} from "@/features/nova/character";
import {ChevronLeft,Minus} from "lucide-react";
import {useEffect,useState} from "react";
import {Overlay} from "@/features/overlay";
import {useStore} from "@/features/store";

const homeSteps=[
  [".switches","Change the scene","Switch between four setups. Your search stays in the field."],
  [".inline-entry","Search or ask Nova","Search by product name, or open AI Guide to describe what matters to you."],
  [".tiles","Explore a category","Choose a family, then narrow it by price, colour or specifications."],
  ["#purpose","Start with a purpose","Find products for gaming, coding, studying, productivity or content creation."],
  [".product-rail","Check the exact option","Open a product to compare colours, prices and stock before adding it."],
];
const detailSteps=[
  [".detail-gallery","Explore the gallery","Check the photo, expand the view or look at an illustrative setup."],
  [".variant-picker","Choose your colour","Check the selected SKU, price and stock before adding it."],
  [".detail-copy .compare-button","Compare options","Put two products from this category side by side."],
  [".detail-copy .add-area","Add to your cart","Choose an available quantity. Your cart does not reserve stock."],
];
const browseSteps=[
  [".shop","Browse the catalog","Open Shop to choose a family. Narrow your results with filters."],
  [".actions [aria-label='Compare products']","Compare products","Choose two products from the same family to see their differences."],
  [".cart-button","Check your cart","Adjust quantities and colours, or remove an item at any time."],
  [".dock, .inline-entry","Ask Nova","Review a suggestion before confirming. A clear instruction to add one exact SKU and quantity can add it directly."],
];

type Progress={page:string;index:number};
export function Tour({close,progress,save}:{close:()=>void;progress:Progress;save:(step:Progress)=>void}) {
  const {minimize}=useStore();
  const [page]=useState(()=>location.pathname);
  const [steps]=useState(()=>{
    const source=document.querySelector(".detail-copy")?detailSteps:document.querySelector(".home")?homeSteps:browseSteps;
    return source.filter(([selector])=>document.querySelector<HTMLElement>(selector)?.getClientRects().length);
  });
  const [index,set]=useState(()=>progress.page===page && progress.index<steps.length?progress.index:0);
  const [selector,title,text]=steps[index]??["#content","Explore NovaTech","Choose a category to begin."];
  const [above,setAbove]=useState(false);
  useEffect(()=>{
    const element=document.querySelector<HTMLElement>(selector);
    if(!element) return;
    const target=element;
    function place() {
      target.scrollIntoView({block:"center",behavior:"instant"});
      const box=target.getBoundingClientRect();
      setAbove(box.top+Math.min(box.height,160)/2>innerHeight*.5);
    }
    element.classList.add("tour-target");
    const frame=requestAnimationFrame(place);
    window.addEventListener("resize",place);
    return ()=>{
      cancelAnimationFrame(frame);
      window.removeEventListener("resize",place);
      element.classList.remove("tour-target");
    };
  },[selector]);
  function finish() {
    save({page:"",index:0});
    close();
  }
  const last=index>=steps.length-1;
  return <Overlay title="Take a tour" className={above?"tour top-tour":"tour"} close={finish}>
    <button className="skip" onClick={finish}>Skip</button>
    <button className="tour-min" aria-label="Minimize tour" onClick={()=>{
      save({page,index});
      minimize("tour");
    }}><Minus/></button>
    <div className="tour-story" aria-live="polite">
      <Nova pose={index===0?"welcome":"pointing"}/>
      <div><small>Nova · {index+1} / {steps.length || 1}</small><h3>{title}</h3><p>{text}</p></div>
    </div>
    <div className="tour-actions">
      <button className="control" disabled={!index} onClick={()=>set(index-1)}><ChevronLeft size={17}/>Previous</button>
      <button className="primary control" onClick={()=>last?finish():set(index+1)}>{last?"Finish":"Next"}</button>
    </div>
  </Overlay>;
}
