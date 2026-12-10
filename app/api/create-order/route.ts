import { createHash, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { uuidPattern } from "@/lib/aftr-model";
import { signOrder } from "@/lib/aftr-orders";
import { quoteCheckout } from "@/lib/checkout-quote";
import { checkoutAttendee } from "@/lib/checkout-values";
import { getVerifiedCustomer } from "@/lib/customer-auth";

export async function POST(request: Request) {
  try {
    const customer = await getVerifiedCustomer();
    if (!customer) return NextResponse.json({ error: "Verify your email before continuing to payment." }, { status: 401 });
    const body = await request.json();
    const details = checkoutAttendee(body?.name, body?.phone);
    if (!details) return NextResponse.json({ error: "Enter your full name and a valid Indian mobile number." }, { status: 400 });
    const result = await quoteCheckout(body ?? {});
    if (!result.quote) return NextResponse.json({ error: result.error }, { status: result.status });
    const { event, tickets, coupon, totals } = result.quote;
    if (body.expectedTotal !== totals.total) {
      return NextResponse.json({ error: "The total changed. Review it before continuing.", quote: result.quote }, { status: 409 });
    }

    const attendee = { ...details, email: customer.email };
    const snapshot = { eventId: event.id, couponCode: coupon?.name ?? null, tickets, attendee, amount: totals.total };
    if (totals.total === 0) {
      if (typeof body.attempt !== "string" || !uuidPattern.test(body.attempt)) return NextResponse.json({ error: "Refresh checkout and try again." }, { status: 400 });
      const reference = createHash("sha256").update(`${event.id}:${customer.id}:${body.attempt}`).digest("hex");
      const confirmation = signOrder({ ...snapshot, orderId: `free_${reference}`, expiresAt: Date.now() + 10 * 60 * 1000 });
      return NextResponse.json({ free: true, confirmation });
    }
    if (totals.total < 100) return NextResponse.json({ error: "The payable total must be at least ₹1." }, { status: 400 });
    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) return NextResponse.json({ error: "Online payment is unavailable." }, { status: 503 });
    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const order = await razorpay.orders.create({ amount: totals.total, currency: "INR", receipt: `aftr_${randomUUID()}` });
    return NextResponse.json({ order_id: order.id, amount: totals.total / 100, confirmation: signOrder({ ...snapshot, orderId: order.id }) });
  } catch (error) {
    console.error("AFTR create order:", error);
    return NextResponse.json({ error: "Unable to create the payment order." }, { status: 500 });
  }
}
