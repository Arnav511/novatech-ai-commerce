import "./globals.css";
import "./discovery.css";
import "./cart.css";
import "./environment.css";
import "./hero.css";
import "./compare.css";
import "./motion.css";
import "./search.css";
import "./storefront.css";
import "./showroom.css";
import "./bag.css";
import { getImageProps } from "next/image";
import { cookies } from "next/headers";
import { cookieName } from "@/server/security/guest";
import { CartProvider } from "@/features/cart/cart";
import { catalog } from "@/server/db/catalog";
import { database } from "@/server/db/connection";
import { Frame } from "@/features/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "NovaTech · AI-First Electronics Store" };

// Q4. Reuse the image optimiser for the small-screen CSS layers.
function layer(src:string,width:number) {
  const {props}=getImageProps({src:"/novatech/"+src+".webp",width,height:width,alt:""});
  return `url("${props.src}")`;
}
const layers={
  "--planet":layer("world/planet-rise",375),
  "--tide":layer("world/cyan-tide",320),
  "--deck":layer("platform/product-deck",192),
} as React.CSSProperties;

export default async function Layout({ children,inspection }: { children: React.ReactNode;inspection:React.ReactNode }) {
  const [categories,jar] = await Promise.all([catalog(database()).categories(),cookies()]);
  const links = categories.filter(c => c.parentId).map(c => ({ name:c.name, slug:c.slug }));
  return <html lang="en-IN"><body style={layers}>
    <CartProvider hasGuest={jar.has(cookieName)}>
      <Frame categories={links}>{children}{inspection}</Frame>
    </CartProvider>
    <div id="assistant-overlay" />
  </body></html>;
}
