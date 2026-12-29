import Image from "next/image";
import { Gamepad2, Headphones, Laptop, Settings } from "lucide-react";
import { useLayoutEffect, useReducer, useRef } from "react";

const scenes = [
  ["Gaming", Gamepad2, "Future", "Your Setup", "Shop smarter with AI — discover, compare and build your perfect tech ecosystem."],
  ["Productivity", Laptop, "Find", "Your Flow", "Build a workspace for focused days, from the first keystroke to the last call."],
  ["Audio", Headphones, "Feel", "Every Beat", "Explore headphones for your music, meetings and daily commute."],
  ["Accessories", Settings, "Fine-tune", "Your Desk", "Discover keyboards and mice that fit the way you work and play."],
] as const;

type Layer = {src:string; ready:boolean};
type State = {
  active:number;
  requested:number;
  layers:Partial<Record<number,Layer>>;
  error?:number;
  keyboard:boolean;
  changed?:boolean;
};
type Action =
  | {type:"select"; index:number; keyboard:boolean}
  | {type:"loaded"|"failed"; index:number; src:string};

function source(index:number) {
  if (!index) return "/novatech/hero/hero-gaming.webp";
  return process.env.NODE_ENV==="development"
    ? "/concepts/hero-"+scenes[index][0].toLowerCase()+".webp"
    : "/show-"+index+".webp";
}

const initial:State = {
  active:0, requested:0, keyboard:false,
  layers:{0:{src:source(0),ready:false}},
};

// S1, C6. A load can fill the cache, but only the last selection can change
// the whole scene. Mounted, decoded layers never need a second load event.
function sceneReducer(state:State, action:Action):State {
  const {index}=action;
  const layer=state.layers[index];
  if(action.type==="select") {
    if(index===state.requested && layer) return state;
    return {
      requested:index, keyboard:action.keyboard, changed:state.changed || !!layer?.ready,
      active:layer?.ready ? index : state.active,
      layers:layer ? state.layers : {...state.layers,[index]:{src:source(index),ready:false}},
    };
  }
  if(!layer || layer.src!==action.src || layer.ready) return state;
  const layers={...state.layers};
  if(action.type==="loaded") {
    layers[index]={...layer,ready:true};
    if(state.requested!==index || index===state.active) return {...state,layers};
    return {...state,layers,active:index,changed:true};
  }
  const fallback="/show-"+index+".webp";
  if(layer.src!==fallback) {
    layers[index]={src:fallback,ready:false};
    return {...state,layers};
  }
  delete layers[index];
  return state.requested===index
    ? {...state,layers,requested:state.active,error:index}
    : {...state,layers};
}

function Switches({state,select}:{state:State;select:(action:Action)=>void}) {
  const row=useRef<HTMLDivElement>(null);
  const {active,requested}=state;
  // The light travels independently of the four stationary focus targets.
  useLayoutEffect(()=>{
    const group=row.current!;
    const button=group.querySelector<HTMLElement>('[aria-pressed="true"]')!;
    const indicator=group.querySelector<HTMLElement>(".scene-light")!;
    function align(){
      const x=button.offsetLeft, width=button.offsetWidth;
      indicator.style.transform="translateX("+x+"px) scaleX("+width/100+")";
      group.dataset.measured="";
    }
    align();
    const observer=new ResizeObserver(align);
    observer.observe(group);
    for(const child of group.querySelectorAll("button")) observer.observe(child);
    return ()=>observer.disconnect();
  },[active]);
  return <div className="switches" ref={row}>
    {scenes.map(([label,Icon],index)=>
      <button key={label} onClick={event=>select({type:"select",index,keyboard:event.detail===0})}
        aria-pressed={index===active} aria-busy={index===requested && requested!==active}>
        <Icon/>{label}
      </button>)}
    <span className="scene-light" aria-hidden="true"/>
  </div>;
}

export function HeroShowcase() {
  const [state,dispatch]=useReducer(sceneReducer,initial);
  const {active,layers,keyboard,error}=state;
  const integrated=layers[active]?.src.startsWith("/show-");
  return <>
    <div className="intro" data-instant={keyboard}>
      <p className="eyebrow">The AI-first electronics destination</p>
      <div className="scene-copy" aria-live="polite" aria-atomic="true">
        {scenes.map(([name,,first,second,copy],i)=>{
          const Title=i===active?"h1":"div";
          return <div className="scene-lines" key={name} aria-hidden={i!==active}>
            <Title className="hero-title">{first}<br/>{second}</Title>
            <p className="lede">{copy}</p>
          </div>;
        })}
      </div>
      <Switches state={state} select={dispatch}/>
    </div>
    <div className="nt-showcase scene" data-instant={keyboard}>
      <div className="nt-showcase-deck" aria-hidden={integrated}>
        <Image fill src="/novatech/platform/hero-deck.webp" alt="" sizes="(max-width:760px) 70vw, 45vw" loading="eager"/>
      </div>
      <div className="nt-showcase-shadow" aria-hidden={integrated}/>
      {scenes.map(([name],index)=>{
        const layer=layers[index];
        if(!layer) return null;
        const {src}=layer;
        return <div key={src} className="nt-showcase-products" aria-hidden={active!==index}
          data-scene={name} data-integrated={src.startsWith("/show-")} data-side={index<active?"left":"right"}>
          <Image fill src={src} unoptimized={index!==0 || src.startsWith("/show-")}
            alt={name+" showcase illustration"} sizes="(max-width:760px) 64vw, 38vw"
            loading="eager" fetchPriority="high"
            onLoad={event=>dispatch({type:event.currentTarget.naturalWidth?"loaded":"failed",index,src})}
            onError={()=>dispatch({type:"failed",index,src})}/>
        </div>;
      })}
      {state.changed && <div className="platform-flare" key={active} aria-hidden="true"/>}
      {error!==undefined && <span className="scene-error" role="status">{scenes[error][0]} unavailable. Select again to retry.</span>}
    </div>
  </>;
}
