"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createOrder = createOrder;
const aftr_model_1 = require("../shared/aftr-model");
const order_signature_service_1 = require("./order-signature.service");
const checkout_pricing_service_1 = require("./checkout-pricing.service");
const checkout_values_1 = require("../shared/checkout-values");
const customer_session_service_1 = require("../auth/customer-session.service");
const checkout_orders_repository_1 = require("./checkout-orders.repository");
const razorpay_service_1 = require("./razorpay.service");
const internal_request_guard_1 = require("../common/guards/internal-request.guard");
const common_1 = require("@nestjs/common");
async function createOrder(request) {
    try {
        const { customer, unavailable } = await (0, customer_session_service_1.getCustomerSession)();
        if (unavailable)
            return Response.json({ error: "We couldn’t check your sign-in right now. Try again shortly." }, { status: 503 });
        if (!customer)
            return Response.json({ error: "Verify your email before continuing to payment." }, { status: 401 });
        (0, internal_request_guard_1.limitRequests)(`checkout-order:${customer.id}`, 12, 60_000);
        const body = await request.json();
        const details = (0, checkout_values_1.checkoutAttendee)(body?.name, body?.phone);
        if (!details)
            return Response.json({ error: "Enter your full name and a valid Indian mobile number." }, { status: 400 });
        const result = await (0, checkout_pricing_service_1.quoteCheckout)(body ?? {});
        if (!result.quote)
            return Response.json({ error: result.error }, { status: result.status });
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
        if (typeof body.attempt !== "string" || !aftr_model_1.uuidPattern.test(body.attempt))
            return Response.json({ error: "Refresh checkout and try again." }, { status: 400 });
        const credentials = totals.total ? (0, razorpay_service_1.paymentCredentials)() : null;
        if (totals.total && !credentials) {
            return Response.json({ error: "Online payment is currently unavailable. Contact AFTR if the issue continues." }, { status: 503 });
        }
        if (totals.total > 0 && totals.total < 100)
            return Response.json({ error: "The payable total must be at least ₹1." }, { status: 400 });
        const reservation = await (0, checkout_orders_repository_1.reserveCheckout)(customer.id, body.attempt, snapshot);
        if (reservation.bookingId)
            return Response.json({ bookingId: reservation.bookingId });
        if (!reservation.order)
            return Response.json({ error: reservation.error, expired: reservation.expired }, { status: 409 });
        const order = reservation.order;
        let orderId = order.provider_order_id;
        if (!orderId && credentials) {
            try {
                const result = await (0, razorpay_service_1.razorpayRequest)("orders", credentials, {
                    amount: totals.total, currency: "INR", receipt: `af_${order.id}`,
                });
                if (!/^order_[a-zA-Z0-9]+$/.test(result.id) || Number(result.amount) !== totals.total || result.currency !== "INR") {
                    throw new Error("Razorpay returned an unexpected order.");
                }
                orderId = result.id;
                await (0, checkout_orders_repository_1.attachProviderOrder)(order.id, orderId);
            }
            catch (error) {
                await (0, checkout_orders_repository_1.abandonUnopenedCheckout)(order.id);
                console.error("AFTR could not open Razorpay order:", order.id, error instanceof Error ? error.message : "payment gateway error");
                return Response.json({ error: "Razorpay couldn’t start this payment. Try again shortly." }, { status: 502 });
            }
        }
        if (!orderId)
            throw new Error("The checkout order has no payment reference.");
        const confirmation = (0, order_signature_service_1.signOrder)({ ...order.snapshot, orderId, expiresAt: order.hold_until.getTime() });
        if (!credentials)
            return Response.json({ free: true, confirmation });
        return Response.json({ order_id: orderId, amount: totals.total / 100, keyId: credentials.keyId, confirmation,
            timeout: Math.max(1, Math.floor((order.pay_until.getTime() - Date.now()) / 1000)) });
    }
    catch (error) {
        if (error instanceof common_1.HttpException && error.getStatus() === 429)
            return Response.json({ error: "Too many checkout attempts. Try again shortly." }, { status: 429 });
        console.error("AFTR create order:", error);
        return Response.json({ error: "Unable to create the payment order." }, { status: 500 });
    }
}
//# sourceMappingURL=create-order.service.js.map