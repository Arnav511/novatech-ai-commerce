"use client";

export default function StoreUnavailable({retry}:{retry:()=>void}) {
  return <html lang="en-IN"><body><main><h1>Storefront unavailable</h1>
    <p>The catalog could not be loaded.</p><button onClick={retry}>Try again</button>
  </main></body></html>;
}
