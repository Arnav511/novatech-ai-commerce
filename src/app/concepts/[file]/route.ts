import { readFile } from "node:fs/promises";
import path from "node:path";
import media from "@/features/catalog/media-map.json";

// C6. Concepts are kept out of public/ and can only be inspected in local dev.
const previews = new Set([
  ...Object.values(media).map(m => m.src).filter(src => src.startsWith("/concepts/")),
  ...["audio", "productivity", "accessories"].map(scene => "/concepts/hero-" + scene + ".webp"),
]);

export async function GET(request: Request, {params}: RouteContext<"/concepts/[file]">) {
  const { file } = await params;
  if (process.env.NODE_ENV !== "development" ||
      !["localhost", "127.0.0.1", "[::1]"].includes(new URL(request.url).hostname) ||
      !previews.has("/concepts/" + file)) return new Response(null, { status: 404 });
  const buffer = await readFile(path.join(process.cwd(), "docs/design/nova-concepts", file));
  return new Response(new Uint8Array(buffer), { headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=3600" } });
}
