"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.decideDining = decideDining;
const request_context_1 = require("../common/http/request-context");
const organizer_session_service_1 = require("../auth/organizer-session.service");
const database_1 = require("../database/database");
const aftr_dining_1 = require("../shared/aftr-dining");
const aftr_model_1 = require("../shared/aftr-model");
async function decideDining(form) {
    if (!await (0, organizer_session_service_1.isAdmin)())
        return { error: "Organizer sign-in required." };
    const id = (0, aftr_model_1.textField)(form, "reservation");
    const intent = (0, aftr_model_1.textField)(form, "intent");
    const amount = intent === "approve" ? (0, aftr_dining_1.parseDiningAmount)((0, aftr_model_1.textField)(form, "amount")) : 0;
    if (!aftr_model_1.uuidPattern.test(id) || (intent !== "approve" && intent !== "decline") || amount === null) {
        return { error: "Enter a valid amount in rupees, or leave it blank for no payment." };
    }
    const status = intent === "decline" ? "declined" : amount > 0 ? "payment_due" : "confirmed";
    const query = (0, database_1.aftrDb)().from("aftr_dining_reservations").update({ status, amount_due: amount }).eq("id", id).eq("status", "requested");
    const { data, error } = await (intent === "approve" ? query.gt("starts_at", new Date().toISOString()) : query).select("id").maybeSingle();
    if (error || !data)
        return { error: "This request has already been handled or the requested time has passed." };
    (0, request_context_1.revalidatePath)("/admin/dining");
    (0, request_context_1.revalidatePath)("/passes");
    return { message: "Reservation updated." };
}
//# sourceMappingURL=organizer-dining.service.js.map