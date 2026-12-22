"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EventsService = void 0;
const common_1 = require("@nestjs/common");
const aftr_model_1 = require("../shared/aftr-model");
const aftr_public_model_1 = require("../shared/aftr-public-model");
const ticket_inventory_service_1 = require("./ticket-inventory.service");
const database_1 = require("../database/database");
const query_params_1 = require("../common/http/query-params");
let EventsService = class EventsService {
    async getEventDetails(params, preview = false) {
        const id = (0, query_params_1.idOf)(params);
        const { data: event, error } = await (0, database_1.aftrDb)().from("events")
            .select("*")
            .eq("id", id).maybeSingle();
        if (error || !event || (!preview && event.publication_status === "draft")) {
            return { event: null, tickets: [], inventoryError: false, unavailable: Boolean(error) };
        }
        const upcoming = (0, aftr_public_model_1.isUpcoming)(event);
        let tickets = [];
        let inventoryError = false;
        if (upcoming && !preview) {
            try {
                tickets = await (0, ticket_inventory_service_1.loadTicketAvailability)([id]);
            }
            catch {
                inventoryError = true;
            }
        }
        let contact = event.contact_host ?? {};
        if (typeof contact === "string") {
            try {
                contact = JSON.parse(contact) ?? {};
            }
            catch {
                contact = {};
            }
        }
        const images = (0, aftr_model_1.lines)(event.image_urls).map(aftr_model_1.publicUrl).filter(Boolean);
        return { unavailable: false, inventoryError, tickets, event: {
                id: event.id, name: event.name, date: event.date, time: event.time, venue: event.venue, description: event.description,
                host: event.event_host, profile: (0, aftr_model_1.publicUrl)(event.host_user ?? event.hostUser), location: (0, aftr_model_1.publicUrl)(event.location),
                images: images.length ? images : ["/aftr/city-nights.jpg"], highlights: (0, aftr_model_1.lines)(event.expectations), terms: (0, aftr_model_1.lines)(event.terms_conditions),
                category: event.category, upcoming, email: typeof contact.email === "string" ? contact.email : "",
                phone: typeof (contact.phone ?? contact.mobile) === "string" ? contact.phone ?? contact.mobile : "",
            } };
    }
    async listOrganizerEvents(params) {
        const page = (0, query_params_1.pageOf)(params);
        const search = (params.get("q") ?? "").trim().slice(0, 120);
        const query = (0, database_1.aftrDb)().from("events").select("id,name,date,time,starts_on,created_at,venue,category,is_active,publication_status,edited_at", { count: "exact" })
            .order("created_at", query_params_1.newestFirst).order("id").range((page - 1) * 40, page * 40 - 1);
        if (search)
            query.ilike("name", `%${search.replace(/[\\%_]/g, "\\$&")}%`);
        return query;
    }
    async getOrganizerEvent(params) {
        const id = (0, query_params_1.idOf)(params);
        const db = (0, database_1.aftrDb)();
        return Promise.all([
            db.from("events").select("*").eq("id", id).maybeSingle(),
            db.from("ticket_types").select("*").eq("event_id", id).order("created_at"),
            (0, ticket_inventory_service_1.loadTicketAvailability)([id], { includeUnlisted: true }).catch(() => null),
            db.from("coupons").select("id,name,offer_type,off_value,is_active").eq("event_id", id).order("created_at")
                .returns(),
        ]);
    }
};
exports.EventsService = EventsService;
exports.EventsService = EventsService = __decorate([
    (0, common_1.Injectable)()
], EventsService);
//# sourceMappingURL=events.service.js.map