import { uuidPattern } from "@/shared/aftr-model";
import { signOrder } from "./order-signature.service";
import { quoteCheckout } from "./checkout-pricing.service";
import { checkoutAttendee } from "@/shared/checkout-values";
import { getCustomerSession } from "../auth/customer-session.service";
import { abandonUnopenedCheckout, attachProviderOrder, reserveCheckout } from "./checkout-orders.repository";
import { paymentCredentials, razorpayRequest } from "./razorpay.service";
import { limitRequests } from "../common/guards/internal-request.guard";
import { HttpException } from "@nestjs/common";

export async function createOrder(request: Request) {
  try {
    const { customer, unavailable } = await getCustomerSession();
    if (unavailable) return Response.json({ error: "We couldn’t check your sign-in right now. Try again shortly." }, { status: 503 });
    if (!customer) return Response.json({ error: "Verify your email before continuing to payment." }, { status: 401 });
    limitRequests(`checkout-order:${customer.id}`, 12, 60_000);
    const body = await request.json();
    const details = checkoutAttendee(body?.name, body?.phone);
    if (!details) return Response.json({ error: "Enter your full name and a valid Indian mobile number." }, { status: 400 });
    const result = await quoteCheckout(body ?? {});
    if (!result.quote) return Response.json({ error: result.error }, { status: result.status });
    const { event, tickets, coupon, totals } = result.quote;
    if (event.termsVersion && body.acceptedEventTerms !== event.termsVersion) {
      return Response.json({ error: "Review and accept the current event booking terms.", quote: result.quote }, { status: 409 });
    }
    if (body.expectedTotal !== totals.total) {
      return Response.json({ error: "The total changed. Review it before continuing.", quote: result.quote }, { status: 409 });
    }

    const attendee = { ...details, email: customer.email };
    const snapshot = { eventId: event.id, couponCode: coupon?.name ?? null, tickets, attendee, amount: totals.total,
      ...(event.termsVersion && { eventTerms: { version: event.termsVersion, text: event.terms ?? [] } }) };
    if (typeof body.attempt !== "string" || !uuidPattern.test(body.attempt)) return Response.json({ error: "Refresh checkout and try again." }, { status: 400 });
    const credentials = totals.total ? paymentCredentials() : null;
    if (totals.total && !credentials) {
      return Response.json({ error: "Online payment is currently unavailable. Contact AFTR if the issue continues." }, { status: 503 });
    }
    if (totals.total > 0 && totals.total < 100) return Response.json({ error: "The payable total must be at least ₹1." }, { status: 400 });

    const reservation = await reserveCheckout(customer.id, body.attempt, snapshot);
    if (reservation.bookingId) return Response.json({ bookingId: reservation.bookingId });
    if (!reservation.order) return Response.json({ error: reservation.error, expired: reservation.expired }, { status: 409 });
    const order = reservation.order;
    let orderId = order.provider_order_id;
    if (!orderId && credentials) {
      try {
        const result = await razorpayRequest<{ id: string; amount: number; currency: string }>("orders", credentials, {
          amount: totals.total, currency: "INR", receipt: `af_${order.id}`,
        });
        if (!/^order_[a-zA-Z0-9]+$/.test(result.id) || Number(result.amount) !== totals.total || result.currency !== "INR") {
          throw new Error("Razorpay returned an unexpected order.");
        }
        orderId = result.id;
        await attachProviderOrder(order.id, orderId);
      } catch (error) {
        await abandonUnopenedCheckout(order.id);
        console.error("AFTR could not open Razorpay order:", order.id, error instanceof Error ? error.message : "payment gateway error");
        return Response.json({ error: "Razorpay couldn’t start this payment. Try again shortly." }, { status: 502 });
      }
    }
    if (!orderId) throw new Error("The checkout order has no payment reference.");
    const confirmation = signOrder({ ...order.snapshot, orderId, expiresAt: order.hold_until.getTime() });
    if (!credentials) return Response.json({ free: true, confirmation });
    return Response.json({ order_id: orderId, amount: totals.total / 100, keyId: credentials.keyId, confirmation,
      timeout: Math.max(1, Math.floor((order.pay_until.getTime() - Date.now()) / 1000)) });
  } catch (error) {
    if (error instanceof HttpException && error.getStatus() === 429) return Response.json({ error: "Too many checkout attempts. Try again shortly." }, { status: 429 });
    console.error("AFTR create order:", error);
    return Response.json({ error: "Unable to create the payment order." }, { status: 500 });
  }
}
