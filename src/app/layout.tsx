import "./globals.css";
import "./discovery.css";
import "./cart.css";
import "./guide.css";
import { cookies } from "next/headers";
import { cookieName } from "@/server/security/guest";
import { CartProvider } from "@/features/cart/cart";
import { catalog } from "@/server/db/catalog";
import { database } from "@/server/db/connection";
import { Frame } from "@/features/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "NovaTech · AI-First Electronics Store" };

export default async function Layout({ children,inspection }: { children: React.ReactNode;inspection:React.ReactNode }) {
  const [categories,jar] = await Promise.all([catalog(database()).categories(),cookies()]);
  const links = categories.filter(c => c.parentId).map(c => ({ name:c.name, slug:c.slug }));
  return <html lang="en-IN"><body>
    <CartProvider hasGuest={jar.has(cookieName)}>
      <Frame categories={links}>{children}</Frame>
      {inspection}
    </CartProvider>
    <div id="assistant-overlay" />
  </body></html>;
}
