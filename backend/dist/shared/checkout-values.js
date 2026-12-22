"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeCouponCode = exports.couponCodePattern = void 0;
exports.validCouponValue = validCouponValue;
exports.checkoutTotals = checkoutTotals;
exports.checkoutAttendee = checkoutAttendee;
exports.couponCodePattern = /^[A-Z0-9][A-Z0-9_-]{0,39}$/;
const normalizeCouponCode = (code) => code.trim().toUpperCase();
exports.normalizeCouponCode = normalizeCouponCode;
function validCouponValue(type, value) {
    return (type === "percent" || type === "amount") && Number.isFinite(value) && value > 0 &&
        value <= (type === "percent" ? 100 : 9_999_999);
}
function checkoutTotals(tickets, fees, coupon) {
    const subtotal = tickets.reduce((sum, ticket) => sum + Math.round(ticket.price * 100) * ticket.quantity, 0);
    const saving = coupon ? Math.round(coupon.offer_type === "percent" ? subtotal * coupon.off_value / 100 : coupon.off_value * 100) : 0;
    const discount = Math.min(subtotal, Math.max(0, saving));
    const discounted = subtotal - discount;
    const gst = fees.has_gst ? Math.round(discounted * Number(fees.gst_percent ?? 0) / 100) : 0;
    const platformFee = fees.has_platform_fee ? Math.round(Number(fees.platform_fee ?? 0) * 100) : 0;
    const paymentFee = fees.has_payment_charge ? Math.round((discounted + gst + platformFee) * Number(fees.payment_charges ?? 0) / 100) : 0;
    return { subtotal, discount, gst, platformFee, paymentFee, total: discounted + gst + platformFee + paymentFee };
}
function checkoutAttendee(name, phone) {
    if (typeof name !== "string" || typeof phone !== "string" || name.length > 200 || phone.length > 32)
        return null;
    const fullName = name.trim();
    const contact = phone.trim().replace(/[\s().-]/g, "");
    if (fullName.length < 2 || /\p{Cc}/u.test(fullName) || !/^(?:\+91|91)?[6-9]\d{9}$/.test(contact))
        return null;
    return { name: fullName, phone: `+91${contact.slice(-10)}` };
}
//# sourceMappingURL=checkout-values.js.map