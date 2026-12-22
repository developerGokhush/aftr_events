"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requestDining = requestDining;
exports.manageDiningPayment = manageDiningPayment;
const request_context_1 = require("../common/http/request-context");
const request_context_2 = require("../common/http/request-context");
const database_1 = require("../database/database");
const aftr_dining_1 = require("../shared/aftr-dining");
const aftr_model_1 = require("../shared/aftr-model");
const customer_session_service_1 = require("../auth/customer-session.service");
const dining_payments_service_1 = require("./dining-payments.service");
async function requestDining(form) {
    const customer = await (0, customer_session_service_1.getVerifiedCustomer)();
    if (!customer)
        return { error: "Sign in to request a table." };
    const cafeId = (0, aftr_model_1.textField)(form, "cafe");
    const startsAt = (0, aftr_dining_1.parseDiningTime)((0, aftr_model_1.textField)(form, "date"), (0, aftr_model_1.textField)(form, "time"));
    const guests = Number((0, aftr_model_1.textField)(form, "guests"));
    if (!aftr_model_1.uuidPattern.test(cafeId) || !startsAt || !Number.isInteger(guests) || guests < 1 || guests > 20) {
        return { error: "Choose a date and time in the next 90 days and a party of 1 to 20." };
    }
    try {
        const { rows: [cafe] } = await (0, database_1.postgresPool)().query(`
      WITH venue AS (
        SELECT id, title FROM public.aftr_content WHERE id = $1 AND kind = 'cafe' AND published FOR SHARE
      ), requested AS (
        INSERT INTO public.aftr_dining_reservations (customer_id, customer_email, cafe_id, cafe_title, starts_at, guests)
        SELECT $2, $3, id, title, $4, $5 FROM venue
        ON CONFLICT (customer_id, cafe_id, starts_at) WHERE status <> 'declined' DO NOTHING
      )
      SELECT id FROM venue
    `, [cafeId, customer.id, customer.email, startsAt, guests]);
        if (!cafe)
            return { error: "This venue is unavailable for dining requests." };
    }
    catch (error) {
        console.error("AFTR dining request:", error.code ?? "database error");
        return { error: "We couldn’t save your request. Try again shortly." };
    }
    (0, request_context_1.revalidatePath)("/passes");
    (0, request_context_1.revalidatePath)("/admin/dining");
    (0, request_context_2.redirect)("/passes?view=dining");
}
async function manageDiningPayment(form) {
    const customer = await (0, customer_session_service_1.getVerifiedCustomer)();
    if (!customer)
        return { error: "Sign in to manage your payment." };
    const id = (0, aftr_model_1.textField)(form, "reservation");
    const intent = (0, aftr_model_1.textField)(form, "intent");
    if (!aftr_model_1.uuidPattern.test(id) || (intent !== "pay" && intent !== "check"))
        return { error: "This reservation is unavailable." };
    const db = (0, database_1.aftrDb)();
    const { data: booking, error } = await db.from("aftr_dining_reservations").select(aftr_dining_1.diningColumns)
        .eq("id", id).eq("customer_id", customer.id).maybeSingle();
    if (error || !booking)
        return { error: "We couldn’t find this reservation." };
    if (booking.paid_at)
        return { message: "Payment received. Your table is confirmed." };
    if (booking.status !== "payment_due")
        return { error: "There is no payment due for this reservation." };
    let checkout;
    try {
        const link = await (0, dining_payments_service_1.getDiningPayment)(booking, intent === "pay");
        if (!link)
            return Date.parse(booking.starts_at) <= Date.now() ? { error: "The payment window has closed." } : { message: "No completed payment yet." };
        const payment = (0, dining_payments_service_1.validateDiningPayment)(booking, link);
        if (!payment)
            return { error: "We couldn’t verify the payment link. Contact AFTR for help." };
        const update = payment.paid ? { status: "confirmed", paid_at: new Date().toISOString(), payment_link_id: payment.id } : { payment_link_id: payment.id };
        const { data: updated, error: updateError } = await db.from("aftr_dining_reservations").update(update)
            .eq("id", id).eq("customer_id", customer.id).eq("status", "payment_due").select("id").maybeSingle();
        if (updateError)
            throw updateError;
        (0, request_context_1.revalidatePath)("/passes");
        (0, request_context_1.revalidatePath)("/admin/dining");
        if (payment.paid)
            return { message: "Payment verified. Your table is confirmed." };
        if (!updated)
            return { message: "This reservation has already been updated." };
        if (intent === "check")
            return { message: "No completed payment yet." };
        if (!payment.payable || Date.parse(booking.starts_at) <= Date.now())
            return { error: "The payment window has closed." };
        checkout = payment.href;
    }
    catch (error) {
        console.error("AFTR dining payment:", error instanceof Error ? error.message : "Payment persistence failed");
        return { error: "Payment is temporarily unavailable. If you already paid, use Check payment before trying again." };
    }
    (0, request_context_2.redirect)(checkout);
}
//# sourceMappingURL=reservations.service.js.map