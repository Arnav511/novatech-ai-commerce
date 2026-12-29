import { CatalogSkeleton } from "@/features/catalog/skeleton";

export function ListingLoading() {
  return <main id="content" className="wrap discovery" aria-busy="true">
    <div className="browse-layout"><div className="desktop-filters prism" aria-hidden="true"/><CatalogSkeleton/></div>
  </main>;
}
