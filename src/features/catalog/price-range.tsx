"use client";

import { useState, type CSSProperties } from "react";

// The slider is a shortcut. Only the exact text fields are sent to S4,
// including empty (unbounded) values and two-decimal INR amounts.
export function PriceRange({from,to}:{from:string;to:string}) {
  const [low,setLow]=useState(from);
  const [high,setHigh]=useState(to);
  const number=(value:string,fallback:number)=>/^\d+(\.\d{1,2})?$/.test(value)?Number(value):fallback;
  const start=number(low,0);
  const [scale,setScale]=useState(()=>Math.max(10000,number(from,0),number(to,0)));
  const end=number(high,scale);
  const max=Math.max(scale,start,end);
  const conflict=start>end;
  const style={"--lo":100*start/max+"%","--hi":100*end/max+"%"} as CSSProperties;
  function extend(value:string) {
    setScale(current=>Math.max(current,Math.ceil(number(value,0)/1000)*1000));
  }
  return <fieldset className="price-range"><legend>Price in INR</legend>
    <div className="bounds">
      <label>Minimum<input name="minPrice" inputMode="decimal" placeholder="₹0" value={low}
        onChange={e=>{setLow(e.target.value);extend(e.target.value);}}/></label>
      <label>Maximum<input name="maxPrice" inputMode="decimal" placeholder="Any" value={high}
        onChange={e=>{setHigh(e.target.value);extend(e.target.value);}}/></label>
    </div>
    <div className="price-track" style={style}>
      <input type="range" aria-label="Lower price handle" style={{zIndex:start===max?2:undefined}} aria-valuetext={low?"₹"+low:"No minimum"}
        min={0} max={max} step="1" value={start} onChange={e=>setLow(String(Math.min(end,e.target.valueAsNumber)))}/>
      <input type="range" aria-label="Upper price handle" aria-valuetext={high?"₹"+high:"No maximum"}
        min={0} max={max} step="1" value={end} onChange={e=>setHigh(String(Math.max(start,e.target.valueAsNumber)))}/>
    </div>
    {conflict && <p role="alert">Minimum exceeds maximum.</p>}
  </fieldset>;
}
