"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.saveEventCoupon = saveEventCoupon;
const request_context_1 = require("../common/http/request-context");
const organizer_session_service_1 = require("../auth/organizer-session.service");
const database_1 = require("../database/database");
const aftr_model_1 = require("../shared/aftr-model");
const checkout_values_1 = require("../shared/checkout-values");
async function saveEventCoupon(eventId, couponId, form) {
    await (0, organizer_session_service_1.requireAdmin)();
    if (!aftr_model_1.uuidPattern.test(eventId) || (couponId !== null && !aftr_model_1.uuidPattern.test(couponId))) {
        return { error: "Choose a valid event and coupon." };
    }
    const rawName = (0, aftr_model_1.textField)(form, "name", 150);
    const name = (0, checkout_values_1.normalizeCouponCode)(rawName);
    const offerType = (0, aftr_model_1.textField)(form, "offer_type");
    const rawValue = (0, aftr_model_1.textField)(form, "off_value", 30);
    const value = Number(rawValue);
    if (!/^\d+(?:\.\d{1,2})?$/.test(rawValue) || !(0, checkout_values_1.validCouponValue)(offerType, value)) {
        return { error: offerType === "percent" ? "Enter a percentage above 0 and up to 100." : "Enter a rupee amount greater than zero." };
    }
    try {
        const db = (0, database_1.aftrDb)();
        let savedName = name;
        if (!checkout_values_1.couponCodePattern.test(name)) {
            const existing = couponId && (await db.from("coupons").select("name").eq("event_id", eventId).eq("id", couponId).maybeSingle()).data;
            if (!existing || existing.name !== rawName)
                return { error: "Use up to 40 letters, numbers, hyphens or underscores, starting with a letter or number." };
            savedName = existing.name;
        }
        const fields = { name: savedName, offer_type: offerType, off_value: value, is_active: form.has("is_active") };
        const result = await (couponId
            ? db.from("coupons").update(fields).eq("event_id", eventId).eq("id", couponId)
            : db.from("coupons").insert({ ...fields, event_id: eventId })).select("id").maybeSingle();
        if (result.error?.code === "23505")
            return { error: "This event already has a coupon with that code." };
        if (result.error)
            throw result.error;
        if (!result.data)
            return { error: "This coupon is no longer available on this event." };
    }
    catch (error) {
        console.error("AFTR coupon save:", error);
        return { error: "We couldn’t save this coupon. Try again." };
    }
    (0, request_context_1.revalidatePath)(`/admin/events/${eventId}`);
    return { message: couponId ? "Coupon updated." : "Coupon created." };
}
//# sourceMappingURL=coupons.service.js.map