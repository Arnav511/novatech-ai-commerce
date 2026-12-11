import { expect,test } from "vitest";
import { formatPrice, parseDiscovery, queryParams } from "../../src/domain/discovery";

const parse=(raw:Parameters<typeof queryParams>[0])=>parseDiscovery(queryParams(raw),["keyboards","mice","headphones"]);
test("S3 S4 validate scoped, typed URL constraints and exact paise",()=>{
  expect(parse({q:"  USB  ",category:"keyboards","f.color":["blue","black"],"f.backlight":"false",maxPrice:"3299.5"}))
    .toMatchObject({q:"USB",sort:"relevance",maxPaise:329950n,facets:{color:["blue","black"],backlight:[false]}});
  expect(parse({category:"mice","f.weight":"60",stock:"sold-out"})).toMatchObject({facets:{weight:[60]},inStock:false});
  expect(formatPrice(1234567890123456n)).toBe("₹1,23,45,67,89,01,234.56");
});
test("S4 invalid URL state is actionable",()=>{
  for(const raw of [{category:"toString"},{"f.color":"blue"},{category:"keyboards","f.color":"green"},
    {minPrice:"20",maxPrice:"10"},{minPrice:"-1"},{maxPrice:"1.005"},{sort:"relevance"},{stock:"yes"},
    {q:["one","two"]},{q:"x".repeat(161)}]) expect(()=>parse(raw)).toThrow();
});
