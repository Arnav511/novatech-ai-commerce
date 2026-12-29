export function CatalogSkeleton() {
  return <div className="result-set" aria-busy="true">
    <p role="status" className="result-toolbar">Loading products…</p>
    <div className="product-grid" aria-hidden="true">
      {Array.from({length:6},(_,index)=><div className="prism catalog-skeleton" key={index}>
        <div className="product-media"/><div className="card-copy"><i/><i/><i/></div>
      </div>)}
    </div>
  </div>;
}
