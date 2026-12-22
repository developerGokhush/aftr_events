"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.receiveRazorpayWebhook = receiveRazorpayWebhook;
const node_crypto_1 = require("node:crypto");
const checkout_orders_repository_1 = require("./checkout-orders.repository");
const confirm_booking_service_1 = require("./confirm-booking.service");
const order_signature_service_1 = require("./order-signature.service");
async function receiveRazorpayWebhook(request) {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret)
        return Response.json({ error: "Payment webhooks are unavailable." }, { status: 503 });
    const body = Buffer.from(await request.arrayBuffer());
    const signature = (0, node_crypto_1.createHmac)("sha256", secret).update(body).digest("hex");
    if (!(0, order_signature_service_1.sameSignature)(signature, request.headers.get("authorization")))
        return Response.json({ error: "Invalid webhook signature." }, { status: 401 });
    try {
        const event = JSON.parse(body.toString("utf8"));
        if (event?.event !== "payment.captured")
            return Response.json({ received: true });
        const payment = event.payload?.payment?.entity;
        if (!payment || !/^order_[a-zA-Z0-9]+$/.test(payment.order_id) || !/^pay_[a-zA-Z0-9]+$/.test(payment.id)) {
            return Response.json({ error: "Invalid payment event." }, { status: 400 });
        }
        const order = await (0, checkout_orders_repository_1.checkoutByProviderOrder)(payment.order_id);
        if (!order || order.booking_id)
            return Response.json({ received: true });
        const { snapshot } = order;
        if (!(0, confirm_booking_service_1.matchesPayment)({ orderId: payment.order_id, amount: snapshot.amount }, payment, payment.id)) {
            await (0, checkout_orders_repository_1.flagPaymentForReview)(payment.order_id, payment.id);
            console.error("AFTR captured payment did not match order:", payment.order_id);
            return Response.json({ received: true });
        }
        const { name, email, phone } = snapshot.attendee;
        const booking = await (0, checkout_orders_repository_1.recordCheckoutBooking)({
            event_id: snapshot.eventId, payment_id: payment.id, user_name: name, user_email: email, user_phone: phone,
            tickets: snapshot.tickets, coupon_code: snapshot.couponCode,
        }, payment.order_id);
        if ("error" in booking) {
            console.error("AFTR captured payment requires reconciliation:", payment.order_id, payment.id);
            if (booking.review)
                return Response.json({ received: true });
            return Response.json({ error: "Payment requires reconciliation." }, { status: 409 });
        }
        if (booking.inserted)
            await (0, confirm_booking_service_1.sendBookingReceipt)({ name, email, event_id: snapshot.eventId, tickets: snapshot.tickets, bookingId: booking.id });
        return Response.json({ received: true });
    }
    catch (error) {
        console.error("AFTR payment webhook:", error instanceof Error ? error.name : "processing error");
        return Response.json({ error: "Payment webhook could not be processed." }, { status: 500 });
    }
}
//# sourceMappingURL=razorpay-webhook.service.js.map