"use client";
export default function ErrorState({retry}:{retry:()=>void}) {
  return <main id="content" className="wrap discovery"><h1>Catalog unavailable</h1><p>Product information could not be loaded.</p><button className="control" onClick={retry}>Try again</button></main>;
}
