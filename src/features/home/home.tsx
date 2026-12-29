"use client";

import Link from "next/link";
import Image from "next/image";
import { RecentlyViewed } from "@/features/catalog/library";
import { SearchEntry } from "@/features/catalog/suggestions";
import { useDepth } from "@/features/home/use-depth";
import { ChartNoAxesColumn, CircleArrowRight, CodeXml, Gamepad2, GraduationCap, Sparkles, Video, Layers, Compass } from "lucide-react";
import { HeroShowcase } from "@/features/hero-showcase";
import { useStore } from "@/features/store";

export const purposes = [
  ["Gaming","gaming","gaming",Gamepad2,"High performance gear for immersive play"],
  ["Coding","programming","coding",CodeXml,"Reliable, comfortable gear for long sessions"],
  ["Studying","study","studying",GraduationCap,"Focus, learn and stay productive"],
  ["Productivity","office","productivity",ChartNoAxesColumn,"Get more done with the right tools"],
  ["Content Creation","content creation","content-creation",Video,"Create, edit and stream with confidence"],
] as const;

export function CategoryLinks({className,current}:{className:string;current?:string}) {
  const {categories,show}=useStore();
  return <>
    {[{slug:"",name:"All Products"},...categories].map(c=>
      <Link className={className} key={c.slug} aria-current={c.slug===current?"true":undefined} href={c.slug?"/products?category="+c.slug:"/products"}>
        <Image alt="" width={142} height={100} sizes="(max-width:760px) 24vw, 9vw"
          src={"/novatech/category/category-"+(c.slug||"all-products")+".webp"}/>
        <span>{c.name}</span>
      </Link>)}
    <button className={className} onClick={()=>show("accessories")}>
      {process.env.NODE_ENV==="development" ? <span className="hub" aria-hidden="true"/>
        : <Image alt="" width={94} height={64} src="/novatech/icons/peripherals.svg"/>}
      <span>Accessories</span>
    </button>
  </>;
}

export function Home({children}:{children:React.ReactNode}) {
  const surface=useDepth();
  const {ask,hidden,show,compare}=useStore();
  return <main ref={surface} id="content" className="home">
    <section className="hero" aria-label="Featured showcases">
      <HeroShowcase/>
      {!hidden && <button className="nova"  onClick={()=>ask()}>
        <Image alt="" width={332} height={332} sizes="(max-width:760px) 34vw, 17vw" src="/novatech/guide/nova.webp"/>
        <b className="sr-only">Ask Nova</b><span><strong>Your AI Shopping Guide</strong>Get personalized recommendations, comparisons and expert explanations.</span>
      </button>}
    </section>
    <SearchEntry/>
    <nav className="tiles" aria-label="Product categories"><CategoryLinks className="tile"/></nav>
    <section id="purpose">
      <h2><Sparkles/> Shop by Purpose</h2>
      <div className="bento">{purposes.map(([title,value,image,Icon,copy])=>
        <Link key={value} className="purpose" href={"/products?purpose="+encodeURIComponent(value)}>
          <Image alt="" width={400} height={240} sizes="(max-width:760px) 60vw, 22vw" src={"/novatech/purpose/scene-"+image+".webp"}/>
          <div><Icon/><span><strong>{title}</strong>{copy}</span><CircleArrowRight/></div>
        </Link>)}</div>
    </section>
    {children}
    <section className="shopping-tools">
      <h2><Sparkles/>Shopping tools</h2>
      <div className="tool-scenes">
        <button className="prism depth finder" onClick={()=>ask()}>
          <Sparkles/><strong>Find My Perfect Gear</strong><span>Tell Nova what you need and your budget.</span>
          <b>Ask Nova <CircleArrowRight size={20}/></b>
          <Image width={470} height={365} src="/novatech/hero/hero-gaming.webp" alt=""/>
        </button>
        <button className="prism depth twins" onClick={()=>compare()}>
          <Layers/><strong>Compare Products</strong><span>Check prices and specs side by side.</span>
          <Image width={234} height={120} src="/novatech/category/category-keyboards.webp" alt=""/>
        </button>
        <button className="prism depth meet" onClick={()=>show("tour")}>
          <Compass/><strong>Meet Nova</strong><span>Take a guided tour of the store.</span>
          {!hidden && <Image width={198} height={198} src="/novatech/guide/nova.webp" alt=""/>}
        </button>
      </div>
    </section>
    <RecentlyViewed/>
  </main>;
}
