import { useLayoutEffect, type RefObject } from "react";

// Position relative to the bar so scrolling never detaches the panel. Measure
// the visible viewport too, since a software keyboard can leave CSS vh unchanged.
export function useSearchPlacement(ref:RefObject<HTMLFormElement|null>, open:boolean, expanded:boolean) {
  useLayoutEffect(()=>{
    const bar = ref.current;
    if (!bar || (!open && !expanded)) return;
    const dialog = expanded ? bar.closest("dialog") : null;
    const viewport = window.visualViewport;
    let frame = 0;
    function measure() {
      frame = 0;
      if (!bar) return;
      const top = viewport?.offsetTop ?? 0;
      const bottom = top + (viewport?.height ?? innerHeight);
      const keyboard = Math.max(0,innerHeight-bottom);
      dialog?.style.setProperty("--viewport-top",top+"px");
      if (getComputedStyle(bar).position==="fixed") bar.style.setProperty("--keyboard",keyboard+"px");
      if (!open) return;
      const rect = bar.getBoundingClientRect();
      const header = dialog ? top : Math.max(top,document.querySelector("header")?.getBoundingClientRect().bottom??0);
      const above = rect.top-header-22;
      const below = bottom-rect.bottom-22;
      const up = !dialog && below<300 && above>below;
      bar.dataset.side = up ? "above" : "below";
      bar.style.setProperty("--room",Math.max(0,Math.floor(up?above:below))+"px");
    }
    function schedule() {
      if (!frame) frame=requestAnimationFrame(measure);
    }
    measure();
    const observer = new ResizeObserver(schedule);
    observer.observe(bar);
    const cleanup = new AbortController();
    const options = {passive:true,signal:cleanup.signal};
    for (const target of [window,viewport]) {
      target?.addEventListener("scroll",schedule,options);
      target?.addEventListener("resize",schedule,options);
    }
    return ()=>{
      cleanup.abort();
      observer.disconnect();
      cancelAnimationFrame(frame);
      bar.style.removeProperty("--keyboard");
    };
  },[ref,open,expanded]);
}
