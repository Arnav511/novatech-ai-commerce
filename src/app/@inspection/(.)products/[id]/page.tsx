import { InspectionDialog } from "@/features/catalog/inspection-dialog";
import { InspectProduct, type DetailRoute } from "@/features/catalog/inspect-product";
export default function Page(props:DetailRoute) {
  return <InspectionDialog><InspectProduct {...props}/></InspectionDialog>;
}
