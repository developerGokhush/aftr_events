"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isUpcoming = void 0;
exports.invalidatePublicEvents = invalidatePublicEvents;
exports.getPublicEvents = getPublicEvents;
const public_read_cache_1 = require("../common/http/public-read-cache");
const database_1 = require("../database/database");
const ticket_inventory_service_1 = require("./ticket-inventory.service");
const ticket_availability_1 = require("../shared/ticket-availability");
const aftr_model_1 = require("../shared/aftr-model");
const browse_locations_1 = require("../common/location/browse-locations");
const aftr_public_model_1 = require("../shared/aftr-public-model");
var aftr_public_model_2 = require("../shared/aftr-public-model");
Object.defineProperty(exports, "isUpcoming", { enumerable: true, get: function () { return aftr_public_model_2.isUpcoming; } });
function getCategory(event) {
    if (event.category)
        return event.category;
    const name = event.name.toLowerCase();
    const signals = [/music|band|jamm|concert/, /art|paint|canvas|pottery/, /workshop|vision board/, /badminton|padel|pickleball/, /run|fitness|wellness|yoga/];
    const position = signals.findIndex(signal => signal.test(name));
    return position === -1 ? "Lifestyle" : aftr_model_1.categories[position];
}
async function readCatalog() {
    const { data, error } = await (0, database_1.aftrDb)().from("events")
        .select("id,name,date,starts_on,created_at,time,venue,locality,category,image_urls,is_active,is_featured,publication_status")
        .order("created_at", { ascending: false });
    if (error)
        console.error("AFTR event listing:", error.code);
    return { rows: (data ?? []).filter(browse_locations_1.isPublicEvent), unavailable: Boolean(error) };
}
const catalog = new public_read_cache_1.PublicReadCache(15_000);
function invalidatePublicEvents() { catalog.invalidate(); }
async function getPublicEvents(params) {
    const { rows, unavailable } = await catalog.get(readCatalog, data => !data.unavailable);
    if (unavailable)
        return { events: [], total: 0, unavailable: true, inventoryUnavailable: false };
    const area = (0, browse_locations_1.locationKey)(params.get("area") ?? "");
    const query = (params.get("q") ?? "").trim().slice(0, 100).toLowerCase();
    const category = aftr_model_1.categories.find(item => item === params.get("category"));
    const view = params.get("view");
    const rawLimit = params.get("limit");
    const limit = rawLimit && /^\d{1,2}$/.test(rawLimit) ? Math.max(1, Number(rawLimit)) : view ? 18 : undefined;
    const page = Math.max(1, Math.min(100_000, Number.parseInt(params.get("page") ?? "", 10) || 1));
    const selected = rows.filter(event => !area || (0, browse_locations_1.locationKey)((0, browse_locations_1.eventLocation)(event)) === area)
        .map(event => ({ event, upcoming: (0, aftr_public_model_1.isUpcoming)(event), category: getCategory(event), date: (0, aftr_public_model_1.eventDay)(event) }))
        .filter(row => (view === "upcoming" ? row.upcoming : view === "past" ? !row.upcoming : true) &&
        (!category || row.category === category) &&
        (!query || [row.event.name, row.event.venue, row.event.locality, row.category].join(" ").toLowerCase().includes(query)))
        .sort((a, b) => {
        if (a.upcoming !== b.upcoming)
            return a.upcoming ? -1 : 1;
        if (a.upcoming) {
            if (Boolean(a.event.is_featured) !== Boolean(b.event.is_featured))
                return a.event.is_featured ? -1 : 1;
            return (a.date || "9999").localeCompare(b.date || "9999");
        }
        return (b.date || b.event.created_at || "").localeCompare(a.date || a.event.created_at || "");
    });
    const offset = limit ? (page - 1) * limit : 0;
    const visible = limit ? selected.slice(offset, offset + limit) : selected;
    let inventoryUnavailable = false;
    const tiers = new Map();
    try {
        for (const ticket of await (0, ticket_inventory_service_1.loadTicketAvailability)(visible.filter(event => event.upcoming).map(row => row.event.id))) {
            const current = tiers.get(ticket.event_id);
            if (current)
                current.push(ticket);
            else
                tiers.set(ticket.event_id, [ticket]);
        }
    }
    catch (error) {
        console.error("AFTR ticket inventory:", error);
        inventoryUnavailable = true;
    }
    const events = visible.map(({ event, category, upcoming }) => {
        const tickets = tiers.get(event.id) ?? [];
        const { image_urls, ...card } = event;
        return {
            ...card, category, upcoming,
            image: (0, aftr_model_1.lines)(image_urls).map(aftr_model_1.publicUrl).find(Boolean) || "/aftr/city-nights.jpg",
            availability: (0, ticket_availability_1.getEventAvailability)(tickets),
            startingPrice: (0, ticket_availability_1.getStartingTicketPrice)(tickets),
        };
    });
    return { events, total: selected.length, unavailable: false, inventoryUnavailable };
}
//# sourceMappingURL=public-events.service.js.map