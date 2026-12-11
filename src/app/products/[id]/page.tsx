import { CatalogBreadcrumb, InspectProduct, type DetailRoute } from "@/features/catalog/inspect-product";
export default function Page(props:DetailRoute) {
  return <main className="wrap standalone" id="content"><CatalogBreadcrumb/><InspectProduct {...props}/></main>;
}
