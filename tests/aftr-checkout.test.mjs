import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const input = readFileSync(new URL("../lib/checkout-values.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(input, { compilerOptions: { module: ts.ModuleKind.ESNext } });
const { checkoutTotals, checkoutAttendee, validCouponValue, normalizeCouponCode, couponCodePattern } =
  await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

test("a percentage discount changes the taxable subtotal and processing fee in paise", () => {
  const fees = { has_gst: true, gst_percent: 18, has_platform_fee: true, platform_fee: 7.5, has_payment_charge: true, payment_charges: 2.36 };
  const coupon = { name: "AFTR", offer_type: "percent", off_value: 12.5 };
  assert.deepEqual(checkoutTotals([{ price: 149.99, quantity: 3 }], fees, coupon), {
    subtotal: 44997, discount: 5625, gst: 7087, platformFee: 750, paymentFee: 1114, total: 48323,
  });
});

test("fixed discounts cap at the ticket subtotal and leave any independent fees payable", () => {
  const coupon = { name: "AFTR", offer_type: "amount", off_value: 200 };
  const tickets = [{ price: 125.01, quantity: 1 }];
  assert.equal(checkoutTotals(tickets, {}, coupon).total, 0);
  assert.equal(checkoutTotals(tickets, { has_platform_fee: true, platform_fee: 10 }, coupon).total, 1000);
});

test("coupon codes normalize and only supported discount values are accepted", () => {
  assert.equal(normalizeCouponCode(" Aftr-20 "), "AFTR-20");
  assert.equal(couponCodePattern.test("AFTR-20"), true);
  assert.equal(couponCodePattern.test("AFTR 20"), false);
  assert.equal(validCouponValue("percent", 100), true);
  assert.equal(validCouponValue("percent", 100.01), false);
  assert.equal(validCouponValue("amount", 0), false);
  assert.equal(validCouponValue("example", 10), false);
});

test("checkout accepts a complete name and normalizes Indian mobile numbers", () => {
  for (const phone of ["9876543210", "+91 98765 43210", "91-9876543210"]) {
    assert.deepEqual(checkoutAttendee("  Kavya Rao ", phone), { name: "Kavya Rao", phone: "+919876543210" });
  }
  assert.equal(checkoutAttendee("Kavya Rao", "+44 9876543210"), null);
  assert.equal(checkoutAttendee("Kavya Rao", "98765432"), null);
  assert.equal(checkoutAttendee(" ", "9876543210"), null);
});
