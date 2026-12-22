"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.quoteCheckout = quoteCheckout;
const node_crypto_1 = require("node:crypto");
const database_1 = require("../database/database");
const aftr_model_1 = require("../shared/aftr-model");
const aftr_public_model_1 = require("../shared/aftr-public-model");
const order_signature_service_1 = require("./order-signature.service");
const checkout_values_1 = require("../shared/checkout-values");
async function quoteCheckout(input) {
    const { eventId } = input;
    const selection = (0, order_signature_service_1.requestedTickets)(input.tickets);
    if (!selection || typeof eventId !== "string" || !aftr_model_1.uuidPattern.test(eventId)) {
        return { error: "Select valid tickets.", status: 400 };
    }
    const db = (0, database_1.aftrDb)();
    const { data: event, error } = await db.from("events").select("id,name,date,time,venue,image_urls,terms_conditions,publication_status,is_active,starts_on,created_at,has_gst,gst_percent,has_platform_fee,platform_fee,has_payment_charge,payment_charges")
        .eq("id", eventId).maybeSingle();
    if (error)
        throw error;
    if (!event || event.publication_status === "draft" || !(0, aftr_public_model_1.isUpcoming)(event))
        return { error: "Ticket sales have closed for this event.", status: 409 };
    const { tickets, error: availabilityError } = await (0, order_signature_service_1.priceTickets)(eventId, selection);
    if (!tickets)
        return { error: availabilityError, status: 409 };
    let coupon = null;
    const code = typeof input.coupon === "string" ? (0, checkout_values_1.normalizeCouponCode)(input.coupon) : "";
    if (code) {
        if (code.length > 150)
            return { error: "Enter a valid coupon code.", status: 400 };
        const { data, error: lookupError } = await db.from("coupons").select("name,offer_type,off_value").eq("event_id", eventId)
            .eq("code_key", code).eq("is_active", true).maybeSingle();
        if (lookupError)
            throw lookupError;
        if (!data || !(0, checkout_values_1.validCouponValue)(data.offer_type, Number(data.off_value)))
            return { error: "This code isn’t available for this event.", status: 400 };
        coupon = { ...data, off_value: Number(data.off_value) };
    }
    const totals = (0, checkout_values_1.checkoutTotals)(tickets, event, coupon);
    if (!Number.isSafeInteger(totals.total) || totals.total < 0)
        return { error: "The total couldn’t be calculated.", status: 400 };
    if (coupon && totals.total > 0 && totals.total < 100)
        return { error: "This code leaves less than ₹1 to pay. Remove it or use another code.", status: 400 };
    const terms = (0, aftr_model_1.lines)(event.terms_conditions);
    const termsVersion = terms.length ? (0, node_crypto_1.createHash)("sha256").update(JSON.stringify(terms)).digest("hex") : undefined;
    return { quote: {
            event: { id: event.id, name: event.name, date: event.date,
                time: event.time, venue: event.venue, image: (0, aftr_model_1.publicUrl)((0, aftr_model_1.lines)(event.image_urls)[0]) || "/aftr/city-nights.jpg",
                terms, termsVersion },
            tickets, coupon, totals,
        } };
}
//# sourceMappingURL=checkout-pricing.service.js.map