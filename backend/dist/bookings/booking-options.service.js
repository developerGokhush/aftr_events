"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getBookingOptions = getBookingOptions;
const organizer_session_service_1 = require("../auth/organizer-session.service");
const database_1 = require("../database/database");
const aftr_model_1 = require("../shared/aftr-model");
async function getBookingOptions(request) {
    const headers = { "Cache-Control": "private, no-store" };
    if (!await (0, organizer_session_service_1.isAdmin)())
        return Response.json({ error: "Organizer sign-in required." }, { status: 401, headers });
    const id = new URL(request.url).searchParams.get("event");
    if (id && !aftr_model_1.uuidPattern.test(id))
        return Response.json({ error: "Choose a valid event." }, { status: 400, headers });
    try {
        const db = (0, database_1.aftrDb)();
        const { data, error } = id
            ? await db.from("ticket_types").select("id,name,price").eq("event_id", id).not("is_listed", "is", false).order("created_at").order("id")
            : await db.from("events").select("id,name,date").order("created_at", { ascending: false });
        if (error)
            throw error;
        return Response.json(data ?? [], { headers });
    }
    catch (error) {
        console.error("AFTR organizer booking options:", error);
        return Response.json({ error: "Booking options couldn’t load." }, { status: 503, headers });
    }
}
//# sourceMappingURL=booking-options.service.js.map