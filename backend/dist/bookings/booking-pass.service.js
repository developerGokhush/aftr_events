"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getBookingPass = getBookingPass;
const organizer_session_service_1 = require("../auth/organizer-session.service");
const database_1 = require("../database/database");
const customer_session_service_1 = require("../auth/customer-session.service");
const pass_qr_service_1 = require("./pass-qr.service");
const aftr_model_1 = require("../shared/aftr-model");
async function getBookingPass(id) {
    const missing = () => Response.json({ error: "Booking not found." }, { status: 404 });
    if (!aftr_model_1.uuidPattern.test(id))
        return missing();
    try {
        const organizer = await (0, organizer_session_service_1.isAdmin)();
        const { customer, unavailable } = organizer ? { customer: null, unavailable: false } : await (0, customer_session_service_1.getCustomerSession)();
        if (unavailable)
            return Response.json({ error: "Unable to check your sign-in." }, { status: 503 });
        if (!organizer && !customer)
            return Response.json({ error: "Sign in with your booking email." }, { status: 401 });
        const { data, error } = await (0, database_1.aftrDb)().from("bookings")
            .select("id,payment_id,user_name,user_email,tickets,events(name,date,time,venue,location,image_urls,terms_conditions)").eq("id", id).maybeSingle();
        if (error)
            throw error;
        if (!data || (!organizer && data.user_email?.trim().toLowerCase() !== customer.email))
            return missing();
        return Response.json({
            id: data.id, payment_id: data.payment_id, user_name: data.user_name,
            tickets: data.tickets, events: data.events, qr: await (0, pass_qr_service_1.passQr)(data.id),
        });
    }
    catch {
        return Response.json({ error: "Unable to load the booking." }, { status: 503 });
    }
}
//# sourceMappingURL=booking-pass.service.js.map