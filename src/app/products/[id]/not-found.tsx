import Link from "next/link";
export default function Missing() {
  return <main className="wrap discovery" id="content"><h1>Product unavailable</h1><p>This product is no longer available at this address.</p><Link href="/products">Browse all products →</Link></main>;
}
