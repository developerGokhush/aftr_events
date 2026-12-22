"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.scanTicket = scanTicket;
const organizer_session_service_1 = require("../auth/organizer-session.service");
const database_1 = require("../database/database");
const aftr_model_1 = require("../shared/aftr-model");
async function scanTicket(req) {
    if (!await (0, organizer_session_service_1.isAdmin)())
        return Response.json({ error: "Organizer sign-in required." }, { status: 401 });
    try {
        const { qr_code } = await req.json();
        if (typeof qr_code !== "string" || !aftr_model_1.uuidPattern.test(qr_code))
            return Response.json({ error: "Invalid ticket code." }, { status: 400 });
        const db = (0, database_1.aftrDb)();
        const { data: booking, error } = await db.from("bookings").select("id,event_id,user_name,tickets").eq("id", qr_code).maybeSingle();
        if (error)
            throw error;
        if (!booking)
            return Response.json({ error: "Ticket was not found." }, { status: 404 });
        const { error: scanError } = await db.from("scanned_tickets").insert({ booking_id: booking.id, event_id: booking.event_id });
        if (scanError?.code === "23505")
            return Response.json({ error: "This ticket has already been checked in." }, { status: 409 });
        if (scanError)
            throw scanError;
        return Response.json({ success: true, message: "Entry granted", details: { user_name: booking.user_name, tickets: booking.tickets } });
    }
    catch (error) {
        console.error("AFTR ticket scan:", error);
        return Response.json({ error: "Unable to check in this ticket." }, { status: 500 });
    }
}
//# sourceMappingURL=ticket-scanner.service.js.map