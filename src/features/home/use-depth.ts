import { useEffect, useRef } from "react";

// Q3, Q4. One frame loop per homepage, only while a surface is moving.
// Exact critically damped spring step, independent of the display refresh rate.
const spring={follow:27, settle:21, precision:0.001};
type Axis={position:number; speed:number; target:number};
const axis=():Axis=>({position:0,speed:0,target:0});

function step(value:Axis, rate:number, dt:number) {
  const distance=value.position-value.target;
  const slope=value.speed+distance*rate;
  const decay=Math.exp(-rate*dt);
  value.position=value.target+(distance+slope*dt)*decay;
  value.speed=(value.speed-slope*rate*dt)*decay;
  return Math.abs(value.position-value.target)>spring.precision || Math.abs(value.speed)>.02;
}

function surface() {
  return {x:axis(),y:axis(),lift:axis()};
}

export function useDepth<T extends HTMLElement=HTMLElement>() {
  const ref=useRef<T>(null);
  useEffect(()=>{
    const root=ref.current!;
    const media=matchMedia("(hover:hover) and (pointer:fine) and (min-width:761px) and (prefers-reduced-motion:no-preference)");
    const moving=new Map<HTMLElement,ReturnType<typeof surface>>();
    let current:HTMLElement|null=null;
    let rect:DOMRect;
    let frame=0, last=0;

    function clear(node:HTMLElement) {
      node.style.removeProperty("--depth-x");
      node.style.removeProperty("--depth-y");
      node.style.removeProperty("--lift");
      node.removeAttribute("data-depth");
      moving.delete(node);
    }
    function reset() {
      cancelAnimationFrame(frame);
      frame=0;
      current=null;
      moving.forEach((_,node)=>clear(node));
    }
    function tick(now:number) {
      frame=0;
      const dt=Math.min(.06,Math.max(0,now-last)/1000);
      last=now;
      let running=false;
      for(const [node,{x,y,lift}] of moving) {
        const rate=node===current?spring.follow:spring.settle;
        const dx=step(x,rate,dt), dy=step(y,rate,dt), dz=step(lift,rate,dt);
        if(!dx && !dy && !dz && node!==current) {
          clear(node);
          continue;
        }
        if(!node.hasAttribute("data-depth")) node.dataset.depth="";
        node.style.setProperty("--depth-x",x.position.toFixed(4));
        node.style.setProperty("--depth-y",y.position.toFixed(4));
        node.style.setProperty("--lift",lift.position.toFixed(4));
        running ||= dx || dy || dz;
      }
      if(running) frame=requestAnimationFrame(tick);
    }
    function schedule() {
      if(frame) return;
      last=performance.now();
      frame=requestAnimationFrame(tick);
    }
    function release() {
      if(!current) return;
      const {x,y,lift}=moving.get(current)!;
      x.target=y.target=lift.target=0;
      current=null;
      schedule();
    }
    function move(event:PointerEvent) {
      if(event.pointerType!=="mouse" || !media.matches || document.hidden ||
          document.documentElement.hasAttribute("data-no-motion")) return;
      const target=event.target instanceof Element
        ? event.target.closest<HTMLElement>(".hero,.tile,.purpose,.product-rail article,.depth") : null;
      if(target!==current) {
        release();
        if(!target) return;
        current=target;
        rect=target.getBoundingClientRect();
        if(!moving.has(target)) moving.set(target,surface());
      }
      if(!target) return;
      const {x,y,lift}=moving.get(target)!;
      const clamp=(v:number)=>Math.min(1,Math.max(-1,v*2-1));
      x.target=clamp((event.clientX-rect.left)/rect.width);
      y.target=clamp((event.clientY-rect.top)/rect.height);
      lift.target=1;
      schedule();
    }

    const cleanup=new AbortController();
    const options={signal:cleanup.signal,passive:true};
    root.addEventListener("pointermove",move,options);
    root.addEventListener("pointerleave",release,options);
    root.addEventListener("pointercancel",reset,options);
    window.addEventListener("scroll",reset,options);
    window.addEventListener("resize",reset,options);
    window.addEventListener("blur",reset,options);
    window.addEventListener("keydown",release,options);
    document.addEventListener("visibilitychange",reset,options);
    media.addEventListener("change",reset,options);
    const preferences=new MutationObserver(reset);
    preferences.observe(document.documentElement,{attributes:true,attributeFilter:["data-no-motion"]});
    return ()=>{cleanup.abort();preferences.disconnect();reset();};
  },[]);
  return ref;
}
