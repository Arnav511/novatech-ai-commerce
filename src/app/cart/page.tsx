import Link from "next/link";
import { CartContents } from "@/features/cart/drawer";

export default function CartPage() {
  return <main id="content" className="wrap full-cart">
    <div className="crumb"><Link href="/">Home</Link> / Guest cart</div>
    <CartContents/>
  </main>;
}
