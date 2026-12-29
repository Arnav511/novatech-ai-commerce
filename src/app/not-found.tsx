import Link from "next/link";

export default function NotFound() {
  return <main id="content" className="wrap discovery">
    <section className="glass empty"><p>404</p><h1>Page not found</h1>
      <p>That address doesn’t lead to a current page.</p>
      <Link href="/products">Browse all products →</Link>
    </section>
  </main>;
}
