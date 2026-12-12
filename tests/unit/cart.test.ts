import { expect, test } from "vitest";
import { randomUUID } from "node:crypto";
import { assessLine, commandSchema, decimal } from "../../src/domain/cart";

test("G1 G3 exact INR and changed conditions",()=>{
  expect(assessLine(3,3,true,10n,10n).lineTotal).toBe("0.30");
  expect(decimal(129950n*2n)).toBe("2599.00");
  expect(decimal(123456789012345678n)).toBe("1234567890123456.78");
  const updated=assessLine(2,1,true,9000n,8000n);
  expect(updated.warnings).toHaveLength(2);
  expect(updated).toMatchObject({included:false,previousPrice:"80.00",lineTotal:"180.00"});
  expect(assessLine(1,1,true,9000n,8000n).included).toBe(true);
  expect(assessLine(1,1,false,9000n,8000n).included).toBe(false);
});

test("G1 Q1 typed commands reject unsafe quantities, prices and ownership",()=>{
  const add={key:randomUUID(),expected:"0",kind:"add",quantity:1,sku:"KB-BLUE",seenPrice:"80.00",seenVariantRevision:"1"};
  expect(commandSchema.parse(add)).toEqual(add);
  for (const quantity of [0,-1,1.5,2147483648,"1",NaN]) expect(commandSchema.safeParse({...add,quantity}).success).toBe(false);
  for (const extra of [{guestId:"other"},{stock:10},{subtotal:0},{approved:true},{seenPrice:"80.001"},{sku:"<script>"}]) {
    expect(commandSchema.safeParse({...add,...extra}).success).toBe(false);
  }
});
