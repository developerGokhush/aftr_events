"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.confirmBooking = confirmBooking;
exports.matchesPayment = matchesPayment;
exports.sendBookingReceipt = sendBookingReceipt;
const nodemailer_1 = __importDefault(require("nodemailer"));
const database_1 = require("../database/database");
const organizer_session_service_1 = require("../auth/organizer-session.service");
const customer_session_service_1 = require("../auth/customer-session.service");
const aftr_model_1 = require("../shared/aftr-model");
const order_signature_service_1 = require("./order-signature.service");
const checkout_orders_repository_1 = require("./checkout-orders.repository");
const razorpay_service_1 = require("./razorpay.service");
const internal_request_guard_1 = require("../common/guards/internal-request.guard");
const common_1 = require("@nestjs/common");
const escapeHtml = (value) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
async function confirmBooking(req) {
    try {
        const { razorpayData, userDetails, tickets: submittedTickets, confirmation, manual } = await req.json();
        const order = manual === true ? null : (0, order_signature_service_1.verifyOrder)(confirmation, razorpayData ?? {});
        const { name, email, phone } = order?.attendee ?? userDetails ?? {};
        const event_id = order?.attendee ? order.eventId : userDetails?.event_id;
        if (manual !== true && (!order || order.eventId !== event_id))
            return Response.json({ error: "Payment confirmation is invalid." }, { status: 400 });
        if (typeof name !== "string" || !name.trim() || name.length > 200 || typeof email !== "string" ||
            email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || typeof phone !== "string" ||
            !phone.trim() || phone.length > 60 || typeof event_id !== "string" || !aftr_model_1.uuidPattern.test(event_id)) {
            return Response.json({ error: "Enter valid attendee and event details." }, { status: 400 });
        }
        let tickets;
        let paymentId;
        let couponCode = null;
        if (manual === true) {
            if (!await (0, organizer_session_service_1.isAdmin)())
                return Response.json({ error: "Organizer sign-in required." }, { status: 401 });
            const selection = (0, order_signature_service_1.requestedTickets)(submittedTickets);
            if (!selection || typeof razorpayData?.id !== "string" || !razorpayData.id.trim() || razorpayData.id.length > 200) {
                return Response.json({ error: "Enter tickets and a payment reference." }, { status: 400 });
            }
            const priced = await (0, order_signature_service_1.priceTickets)(event_id, selection);
            if (!priced.tickets)
                return Response.json({ error: priced.error }, { status: 409 });
            tickets = priced.tickets;
            paymentId = razorpayData.id.trim();
        }
        else if (order) {
            const { customer, unavailable } = await (0, customer_session_service_1.getCustomerSession)();
            if (unavailable)
                return Response.json({ error: "We couldn’t check your sign-in. Retry confirmation before paying again." }, { status: 503 });
            if (customer?.email !== email) {
                return Response.json({ error: "Sign in with the verified booking email to claim your tickets." }, { status: 401 });
            }
            (0, internal_request_guard_1.limitRequests)(`checkout-confirm:${customer.id}`, 20, 60_000);
            tickets = order.tickets;
            couponCode = order.couponCode;
            paymentId = order.amount === 0 ? order.orderId : razorpayData.razorpay_payment_id;
        }
        else
            return Response.json({ error: "Payment confirmation is invalid." }, { status: 400 });
        if (order && order.amount !== 0) {
            if (!/^pay_[a-zA-Z0-9]+$/.test(paymentId))
                return Response.json({ error: "Payment confirmation is invalid." }, { status: 400 });
            const saved = await (0, checkout_orders_repository_1.checkoutByProviderOrder)(order.orderId);
            if (saved?.booking_id)
                return confirmed(saved.booking_id);
            const credentials = (0, razorpay_service_1.paymentCredentials)();
            if (!credentials)
                return Response.json({ error: "Payment verification is temporarily unavailable. Retry confirmation." }, { status: 503 });
            const payment = await (0, razorpay_service_1.razorpayRequest)(`payments/${paymentId}`, credentials);
            if (!matchesPayment(order, payment, paymentId))
                return Response.json({ error: "Payment hasn’t been captured yet. Retry confirmation before paying again." }, { status: 409 });
        }
        const booking = await (0, checkout_orders_repository_1.recordCheckoutBooking)({
            event_id, payment_id: paymentId, user_name: name.trim(), user_email: email, user_phone: phone, tickets, coupon_code: couponCode,
        }, order?.orderId);
        if ("error" in booking)
            return Response.json({ error: booking.error }, { status: 409 });
        if (!booking.inserted && manual === true)
            return Response.json({ error: "That payment reference already has a booking." }, { status: 409 });
        if (booking.inserted)
            await sendBookingReceipt({ name, email, event_id, tickets, bookingId: booking.id });
        return confirmed(booking.id);
    }
    catch (error) {
        if (error instanceof common_1.HttpException && error.getStatus() === 429)
            return Response.json({ error: "Too many attempts. Wait a minute, then retry confirmation." }, { status: 429 });
        console.error("AFTR booking confirmation:", error.code ?? "processing error");
        return Response.json({ error: "We couldn’t check your booking. Retry confirmation before paying again." }, { status: 500 });
    }
}
function confirmed(id) {
    return Response.json({ success: true, bookings: [{ id }] });
}
function matchesPayment(order, payment, paymentId) {
    return payment.id === paymentId && payment.order_id === order.orderId && payment.amount === order.amount &&
        payment.currency === "INR" && payment.status === "captured";
}
async function sendBookingReceipt({ name, email, event_id, tickets, bookingId }) {
    const { SMTP_EMAIL, SMTP_PASSWORD } = process.env;
    if (!SMTP_EMAIL || !SMTP_PASSWORD)
        return;
    try {
        const { data: eventData } = await (0, database_1.aftrDb)().from("events").select("name,date,time,venue,location").eq("id", event_id).single();
        const eventDetails = eventData ?? { name: "An Event", venue: "TBD", date: "TBD", time: "TBD", location: "" };
        const appUrl = process.env.REMINDER_APP_URL || process.env.AFTR_PUBLIC_ORIGIN;
        const ticketsDescription = tickets.map(t => `${t.quantity}x ${escapeHtml(t.name)}`).join(', ');
        const ticketsHTML = `
        <div style="border: 2px solid #e7e5e4; border-radius: 12px; padding: 24px; text-align: center; margin-bottom: 25px;">
            <p style="font-size: 18px; font-weight: bold; margin-bottom: 10px; color: #1c1917;">You're In!</p>
            <p style="font-size: 15px; color: #78716c; margin-bottom: 25px;">${ticketsDescription}</p>

            <a href="${appUrl}/bookings/${bookingId}" style="display: inline-block; background-color: #0057FF; color: #ffffff; text-decoration: none; padding: 14px 28px; font-size: 16px; font-weight: bold; border-radius: 10px; margin-bottom: 20px;">
               View Digital Ticket & QR Code
            </a>
        </div>
      `;
        const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1c1917;">
        <h1 style="color: #0057FF; text-align: center;">${tickets.length > 1 ? "Tickets" : "Ticket"} Confirmed!</h1>
        <p style="font-size: 16px;">Hi ${escapeHtml(name)},</p>
        <p style="font-size: 16px; line-height: 1.5;">Your booking for ${escapeHtml(eventDetails.name)} has been successfully secured. Tap the button below to load your personalized event dashboard containing your check-in QR code, cancellation policies, and event details.</p>

        <div style="margin-top: 30px;">
          ${ticketsHTML}
        </div>

        <div style="background-color: #f8fafc; padding: 24px; border-radius: 16px; margin-top: 20px; border: 1px solid #f1f5f9;">
           <h2 style="margin: 0 0 12px 0; font-size: 18px; color: #0f172a;">${escapeHtml(eventDetails.name)}</h2>
           <p style="margin: 0 0 6px 0; font-size: 15px; color: #334155;">📍 <strong>${escapeHtml(eventDetails.venue)}</strong></p>
           <p style="margin: 0 0 5px 0; font-size: 15px; color: #334155;">📅 ${escapeHtml(eventDetails.date)} at ${escapeHtml(eventDetails.time)}</p>
           ${(0, aftr_model_1.publicUrl)(eventDetails.location) ? `<p style="margin: 15px 0 0 0;"><a href="${escapeHtml((0, aftr_model_1.publicUrl)(eventDetails.location))}" style="color: #0057FF; text-decoration: none; font-weight: 500;">Open in Maps →</a></p>` : ''}
        </div>

        <p style="font-size: 12px; color: #a8a29e; text-align: center; margin-top: 40px; border-top: 1px solid #f1f5f9; padding-top: 20px;">Powered by Aftr Events System</p>
      </div>
    `;
        const port = Number(process.env.SMTP_PORT);
        const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465;
        const transporter = nodemailer_1.default.createTransport({
            host: process.env.SMTP_HOST,
            port, secure, requireTLS: !secure,
            connectionTimeout: 4_000, greetingTimeout: 4_000, socketTimeout: 6_000,
            disableFileAccess: true, disableUrlAccess: true,
            auth: { user: SMTP_EMAIL, pass: SMTP_PASSWORD }
        });
        await transporter.sendMail({
            from: `"Aftr Events" <${SMTP_EMAIL}>`,
            to: email,
            subject: `Your ${eventDetails.name} ${tickets.length > 1 ? "Tickets" : "Ticket"}`,
            html: htmlContent,
        });
    }
    catch (error) {
        console.error("AFTR could not send booking receipt:", bookingId, error instanceof Error ? error.name : "SMTP error");
    }
}
//# sourceMappingURL=confirm-booking.service.js.map