"use client";

import { startTransition } from "react";
import Link from "next/link";

export default function CatalogError({retry}:{retry:()=>void}) {
  return <main id="content" className="wrap empty prism">
    <h1>Products unavailable</h1>
    <p role="alert">The catalog couldn’t load. Try this view again or return home.</p>
    <button className="control primary" onClick={()=>startTransition(retry)}>Retry</button> <Link href="/">Return home</Link>
  </main>;
}
