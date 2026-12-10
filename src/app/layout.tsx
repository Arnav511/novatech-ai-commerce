import "./globals.css";
import { catalog } from "@/server/db/catalog";
import { database } from "@/server/db/connection";
import { Frame } from "@/features/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "NovaTech · AI-First Electronics Store" };

export default async function Layout({ children }: { children: React.ReactNode }) {
  const categories = await catalog(database()).categories();
  const links = categories.filter(c => c.parentId).map(c => ({ name:c.name, slug:c.slug }));
  return <html lang="en-IN"><body>
    <Frame categories={links}>{children}</Frame>
    <div id="assistant-overlay" />
  </body></html>;
}
