import Image, { getImageProps } from "next/image";

const sky=getImageProps({src:"/novatech/world/home-tall.webp",width:375,height:682,alt:"",loading:"eager"}).props.src;

export function HomeEnvironment() {
  return <div className="nt-world" aria-hidden="true">
    <link rel="preload" as="image" href={sky} media="(max-width:760px)" fetchPriority="high"/>
    <div className="nt-world-sky" style={{"--mobile-sky":`url("${sky}")`} as React.CSSProperties}/>
    {["west","east"].map(side=><Image key={side} className={"nt-world-"+side} alt=""
      src={"/novatech/edge/crystal-"+side+".webp"} width={460} height={690} sizes="(max-width:760px) 32vw, 20vw"/>)}
  </div>;
}
