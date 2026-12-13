import http from "k6/http";
import { check, fail } from "k6";
import { Trend, Counter } from "k6/metrics";

const base="http://127.0.0.1:3212";
const search=new Trend("search_ms",true),cart=new Trend("cart_ms",true);
const searches=new Counter("search_samples"),writes=new Counter("cart_samples");
const gate=__ENV.Q4_PRODUCTS==="60"?{search_ms:["p(95)<=1000"],cart_ms:["p(95)<=1000"]}:{};
export const options={
  scenarios:{shopping:{executor:"per-vu-iterations",vus:10,iterations:10,maxDuration:"5m"}},
  noCookiesReset:true,maxRedirects:0,
  thresholds:{...gate,checks:["rate==1"],search_samples:["count==100"],cart_samples:["count==100"]},
};
let csrf,token;
const common={"Content-Type":"application/json",Origin:base};
export default function shopping() {
  if (!csrf) {
    const boot=http.post(base+"/api/guest","{}",{headers:{...common,"x-cart-bootstrap":"1"}});
    if (boot.status!==200) fail("bootstrap");
    csrf=boot.json("csrf");
    token=boot.cookies["__Host-nova-guest"][0].value;
  }
  // Production Secure cookies are passed explicitly on this loopback-only HTTP harness.
  const cookie="__Host-nova-guest="+token;
  const result=http.get(base+"/products?q=Orbit",{headers:{Cookie:cookie}});
  search.add(result.timings.duration);
  searches.add(1);
  check(result,{matches:r=>r.status===200 && r.body.includes("Orbit 75")});
  const write=http.post(base+"/api/cart/items",JSON.stringify({
    sku:"KB-FULL-0",seenPrice:"1199.00",quantity:1,seenVariantRevision:"1",
  }),{headers:{...common,Cookie:cookie,"x-cart-csrf":csrf,"If-Match":'"'+__ITER+'"',"Idempotency-Key":crypto.randomUUID()}});
  cart.add(write.timings.duration);
  writes.add(1);
  check(write,{committed:r=>r.status===200 && r.json("cart.count")===__ITER+1});
}
