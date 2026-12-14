"use client";

import Link from "next/link";
import { CartButton } from "@/features/cart/cart";
import { Guide } from "@/features/guide";
import Image, {getImageProps} from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import { useState, useEffect, useRef, createContext, useContext } from "react";
import { ArrowUpRight, ChevronDown, Compass, Menu, Mic, Search, Sparkles, X, CircleUserRound, Layers } from "lucide-react";

type Category = {name:string; slug:string};
const previews: Record<string,number> = {keyboards:5,mice:4,headphones:2};
const scenes = [
  ["Gaming","Future","Your Setup","Shop smarter with AI — discover, compare and build your perfect tech ecosystem."],
  ["Productivity","Find","Your Flow","Build a workspace for focused days, from the first keystroke to the last call."],
  ["Audio","Feel","Every Beat","Explore headphones for your music, meetings and daily commute."],
  ["Accessories","Fine-tune","Your Desk","Discover keyboards and mice that fit the way you work and play."],
];
const purposes = [
  ["Gaming","gaming",0],["Coding","programming",5],["Studying","study",2],
  ["Productivity","office",1],["Content creation","content creation",3],
] as const;
const Store = createContext<{categories:Category[]; query:string; change:(s:string)=>void}>({
  categories:[], query:"", change:()=>{},
});

function Art({index}:{index:number}) {
  return <span className="art"><Image fetchPriority="low" unoptimized alt="" fill src={`/show-${index}.webp`} /></span>;
}

function Categories({close}:{close?:()=>void}) {
  const {categories} = useContext(Store);
  return <div className="tiles">
    {[{slug:"",name:"All Products"},...categories].map(c =>
      <Link key={c.slug} className="glass tile" href={c.slug ? "/products?category="+c.slug : "/products"}
        onClick={close} onPointerMove={tilt} onPointerLeave={reset}>
        {c.slug ? <Art index={previews[c.slug] ?? 0}/> : <Layers size={40}/>}
        {c.name}
      </Link>)}
  </div>;
}

function tilt(e:React.PointerEvent<HTMLElement>) {
  const el=e.currentTarget;
  const box=el.getBoundingClientRect();
  el.style.setProperty("--turn", ((e.clientX-box.left)/box.width-.5)*12+"deg");
}
function reset(e:React.PointerEvent<HTMLElement>) { e.currentTarget.style.removeProperty("--turn"); }

function Header() {
  const [open,setOpen]=useState(false);
  const header=useRef<HTMLElement>(null);
  const button=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    const scroll=()=>header.current?.classList.toggle("scrolled",scrollY>10);
    const outside=(e:PointerEvent)=>{if(!header.current?.contains(e.target as Node)) setOpen(false);};
    scroll();
    window.addEventListener("scroll",scroll);
    document.addEventListener("pointerdown",outside);
    return ()=>{window.removeEventListener("scroll",scroll);document.removeEventListener("pointerdown",outside);};
  },[]);
  return <header ref={header} onKeyDown={e=>{if(e.key==="Escape"){setOpen(false);button.current?.focus();}}}
    onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)) setOpen(false);}}>
    <nav className="wrap flex items-center justify-between" aria-label="Main">
      <Link className="brand" href="/" onClick={()=>setOpen(false)}><i>N</i> NovaTech <small>AI-First Electronics Store</small></Link>
      <button className="shop" aria-label="Shop" ref={button} aria-expanded={open} aria-controls="shop-menu" onClick={()=>setOpen(!open)}>
        <span>Shop</span><ChevronDown size={16}/>{open?<X/>:<Menu/>}
      </button>
      <div id="shop-menu" hidden={!open} className="glass dropdown">
        <Categories close={()=>setOpen(false)}/>
        <Link href="/#purpose" onClick={()=>setOpen(false)}>Shop by Purpose</Link>
      </div>
      <Link className="navlink" href="/#purpose" onClick={()=>setOpen(false)}>Shop by Purpose</Link>
      <Link className="navlink" href="/products" onClick={()=>setOpen(false)}>All Products</Link>
      <div className="actions flex gap-5">
        <button aria-label="Search products" onClick={()=>{setOpen(false);document.getElementById("dock-input")?.focus();}}><Search/></button>
        <Link aria-label="Browse catalog" href="/products" onClick={()=>setOpen(false)}><Layers/></Link>
        <CartButton/>
      </div>
    </nav>
  </header>;
}

function Entry({dock=false}:{dock?:boolean}) {
  const [guide,setGuide]=useState(false);
  const [inspection,setInspection]=useState<{turn:string;sku:string}|null>(null);
  const {query,change,categories}=useContext(Store);
  const params=useSearchParams();
  const browsing=usePathname()==="/products";
  const match=categories.find(c=>c.name.toLowerCase()===query.trim().toLowerCase());
  return <><form className={dock?"entry dock":"entry inline-entry"} action="/products">
    {browsing && [...params.entries()].filter(([key])=>key!=="q" &&
      !(match && (key==="category" || key.startsWith("f."))) &&
      !(key==="sort" && params.get("sort")==="relevance" && (match || !query.trim())))
      .map(([k,v],i)=><input key={i} type="hidden" name={k} value={v}/>)}
    <Sparkles className="spark"/>
    {dock && <div className="modes">
      <button type="button" aria-haspopup="dialog" onClick={()=>setGuide(true)}><CircleUserRound/>Guide</button>
      <button type="button" aria-pressed="true" onClick={()=>document.getElementById("dock-input")?.focus()}><Compass/>Explore</button>
    </div>}
    <input id={dock?"dock-input":"hero-input"} name={match?undefined:"q"} value={query}
      onChange={e=>change(e.target.value)} maxLength={160} aria-label={dock?"Search by name":"Find products by name"}
      placeholder={dock?"Explore products by name…":"Search the catalog…"} />
    {match && <input type="hidden" name="category" value={match.slug}/>}
    <button type="button" aria-label="Microphone unavailable" disabled><Mic size={20}/></button>
    <button className="submit" aria-label="Search catalog"><Search size={17}/><span>Search</span></button>
    <button type="button" disabled className="ai">AI {dock?"Action":"Search"} <Sparkles size={15}/></button>
  </form>{guide && <Guide inspection={inspection} onInspect={setInspection} close={()=>setGuide(false)}/>}</>;
}

export function Frame({categories,children}:{categories:Category[];children:React.ReactNode}) {
  const urlQuery=useSearchParams().get("q")??"";
  const [lastUrl,setLastUrl]=useState(urlQuery);
  const [query,change]=useState(urlQuery);
  if (urlQuery!==lastUrl) {setLastUrl(urlQuery);change(urlQuery);}
  return <Store.Provider value={{categories,query,change}}>
    <a className="skip-link" href="#content">Skip to content</a>
    <Header/>{children}<footer className="wrap site-footer"><strong>NovaTech</strong>
      <Link href="/">Home</Link><Link href="/products">All products</Link><Link href="/#purpose">Shop by Purpose</Link>
    </footer><Entry dock/>
    {process.env.NODE_ENV==="development" && <button className="dev" onClick={e=>{
      const off=document.documentElement.toggleAttribute("data-no-glow");
      e.currentTarget.textContent=off?"Glow off":"Glow on";
    }}>Glow on</button>}
  </Store.Provider>;
}

// Reuse the same Next image derivative for both mobile background layers.
const mobileOrbit=getImageProps({src:"/orbit.webp",alt:"",width:480,height:160}).props.src;
export function Home({children}:{children:React.ReactNode}) {
  const {categories}=useContext(Store);
  const [index,select]=useState(0);
  const [,first,second,copy]=scenes[index];
  return <main id="content" className="wrap home" style={{"--mobile-orbit":`url("${mobileOrbit}")`} as React.CSSProperties}>
    <link rel="preload" as="image" href={mobileOrbit} media="(max-width:650px)" fetchPriority="high"/>
    <section className="hero" aria-label="Featured showcases">
      <div className="intro" aria-live="polite">
        <p className="eyebrow">The AI-first electronics destination</p>
        <h1>{first}<br/>{second}</h1>
        <p className="lede">{copy}</p>
      </div>
      <div className="scene" key={index} onPointerMove={tilt} onPointerLeave={reset}>
        <Image preload unoptimized fill alt={scenes[index][0]+" showcase illustration"} src={`/show-${index}.webp`}/>
      </div>
      <div className="switches">{scenes.map(([label],i)=>
        <button key={label} aria-pressed={i===index} onClick={()=>select(i)}>{label}</button>)}</div>
    </section>
    <Entry/>
    <div className="suggestions"><span>Explore</span>
      {categories.map(c=><Link key={c.slug} href={"/products?category="+c.slug}>{c.name}</Link>)}
    </div>
    <Categories/>
    <section id="purpose">
      <h2><Sparkles/> Shop by Purpose</h2>
      <div className="bento">{purposes.map(([title,value,art])=>
        <Link key={title} className="glass purpose" href={"/products?purpose="+encodeURIComponent(value)}>
          <Art index={art}/><strong>{title}</strong><ArrowUpRight/>
        </Link>)}</div>
    </section>
    {children}
  </main>;
}
