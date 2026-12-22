"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ContentService = void 0;
const common_1 = require("@nestjs/common");
const aftr_model_1 = require("../shared/aftr-model");
const browse_locations_1 = require("../common/location/browse-locations");
const public_content_service_1 = require("./public-content.service");
const customer_session_service_1 = require("../auth/customer-session.service");
const pass_qr_service_1 = require("../bookings/pass-qr.service");
const database_1 = require("../database/database");
const query_params_1 = require("../common/http/query-params");
let ContentService = class ContentService {
    async getPublicContent(params) {
        const requested = params.getAll("kind");
        const kinds = aftr_model_1.contentKinds.filter(kind => requested.includes(kind));
        if (!kinds.length || kinds.length !== requested.length)
            throw (0, query_params_1.invalidInput)();
        const includeOffers = params.get("includeOffers") === "1" && kinds.length === 1 && kinds[0] === "cafe";
        const { items, unavailable } = await (0, public_content_service_1.getContent)(includeOffers ? ["cafe", "offer"] : kinds, params.get("view") === "tiles");
        const listings = includeOffers ? items.filter(item => item.kind === "cafe") : items;
        const localities = new Map();
        const vibes = new Map();
        for (const cafe of listings.filter(item => item.kind === "cafe")) {
            const name = (0, browse_locations_1.listingLocation)(cafe.locality);
            if (name)
                localities.set((0, browse_locations_1.locationKey)(name), name);
            const label = cafe.label?.trim();
            if (label)
                vibes.set(label.toLowerCase(), label);
        }
        const locality = params.get("locality");
        const saved = params.get("area") ?? "";
        const area = locality === "all" ? "" : localities.get((0, browse_locations_1.locationKey)(locality)) ?? saved;
        const key = (0, browse_locations_1.locationKey)(area);
        const vibe = vibes.get(params.get("vibe")?.trim().toLowerCase() ?? "") ?? "";
        const matching = listings.filter(item => item.kind !== "cafe" ||
            ((!key || (0, browse_locations_1.locationKey)((0, browse_locations_1.listingLocation)(item.locality)) === key) && (!vibe || item.label?.trim().toLowerCase() === vibe.toLowerCase())));
        const rawLimit = params.get("limit");
        const limit = rawLimit && /^\d{1,2}$/.test(rawLimit) ? Math.max(1, Number(rawLimit)) : undefined;
        const offset = limit ? ((0, query_params_1.pageOf)(params) - 1) * limit : 0;
        const visible = limit ? matching.slice(offset, offset + limit) : matching;
        const visibleIds = new Set(visible.map(item => item.id));
        return {
            items: visible, total: matching.length,
            unavailable, area, localities: [...localities.values()].sort((a, b) => a.localeCompare(b)),
            vibe, vibes: [...vibes.values()].sort((a, b) => a.localeCompare(b)),
            offers: includeOffers ? items.filter(item => item.kind === "offer" && item.cafe_id && visibleIds.has(item.cafe_id)) : [],
        };
    }
    async getOfferPass(params) {
        const id = (0, query_params_1.idOf)(params);
        const { customer, unavailable } = await (0, customer_session_service_1.getCustomerSession)();
        if (unavailable)
            return { status: "unavailable" };
        if (!customer)
            return { status: "sign-in" };
        const { data, error } = await (0, database_1.aftrDb)().from("aftr_offer_claims")
            .select("offer_title,cafe_title,redeemed_at,customer_id").eq("id", id).maybeSingle();
        if (error)
            return { status: "unavailable" };
        if (!data || (data.customer_id && customer.id !== data.customer_id))
            return { status: "missing" };
        return { status: "ok", offer: data.offer_title, cafe: data.cafe_title,
            redeemed: Boolean(data.redeemed_at), saved: Boolean(data.customer_id),
            qr: data.redeemed_at ? null : await (0, pass_qr_service_1.passQr)(`AFTR-OFFER:${id}`) };
    }
    async listOrganizerContent(params) {
        const kind = aftr_model_1.contentKinds.find(value => value === params.get("kind"));
        if (!kind)
            throw (0, query_params_1.invalidInput)();
        const db = (0, database_1.aftrDb)();
        const entries = db.from("aftr_content").select("*").eq("kind", kind).order("sort_order").order("title").order("id");
        if (kind === "offer" && params.has("cafe"))
            entries.eq("cafe_id", (0, query_params_1.idOf)(params, "cafe"));
        return Promise.all([
            entries,
            db.from("aftr_content").select("*").eq("kind", "cafe").order("title"),
        ]);
    }
    async getOfferClaims() {
        const db = (0, database_1.aftrDb)();
        return Promise.all([
            db.from("aftr_offer_claims").select("id", { count: "exact", head: true }),
            db.from("aftr_offer_claims").select("id", { count: "exact", head: true }).not("redeemed_at", "is", null),
        ]);
    }
    async listEnquiries(params) {
        const page = (0, query_params_1.pageOf)(params);
        const newsletter = params.get("kind") === "newsletter";
        const query = (params.get("q") ?? "").trim().slice(0, 120);
        const status = !newsletter && Object.keys(aftr_model_1.enquiryStatuses).find(item => item === params.get("status"));
        const source = [...aftr_model_1.enquirySources, "unrecorded"].find(item => item === params.get("source"));
        try {
            const { rows } = await (0, database_1.postgresPool)().query(`
        WITH enquiries AS (
          SELECT id, kind, created_at, name, email, message, status,
                 to_jsonb(entry)->>'source' AS source,
                 to_jsonb(entry)->>'newsletter_consent_at' AS newsletter_consent_at,
                 to_jsonb(entry)->>'newsletter_withdrawn_at' AS newsletter_withdrawn_at
          FROM public.aftr_enquiries AS entry
          WHERE (kind = 'Newsletter') = $1::boolean
            AND ($2 = '' OR strpos(lower(concat_ws(' ', name, email, message)), lower($2)) > 0)
        ), matching AS (
          SELECT * FROM enquiries WHERE $3::text IS NULL OR coalesce(source, 'unrecorded') = $3
        ), visible AS (
          SELECT * FROM matching WHERE $4::text IS NULL OR status = $4
          ORDER BY created_at DESC, id LIMIT 40 OFFSET $5
        )
        SELECT
          (SELECT coalesce(jsonb_agg(visible ORDER BY created_at DESC, id), '[]') FROM visible) AS data,
          count(*) FILTER (WHERE $4::text IS NULL OR status = $4)::integer AS count,
          jsonb_build_object(
            'new', count(*) FILTER (WHERE status = 'new'),
            'in_progress', count(*) FILTER (WHERE status = 'in_progress'),
            'closed', count(*) FILTER (WHERE status = 'closed')
          ) AS totals,
          NULL AS error
        FROM matching
      `, [newsletter, query, source ?? null, status || null, (page - 1) * 40]);
            return rows[0];
        }
        catch (error) {
            const code = error.code ?? "AFTR_DB";
            console.error("AFTR organizer inbox:", code);
            return { data: null, count: null, error: { code } };
        }
    }
};
exports.ContentService = ContentService;
exports.ContentService = ContentService = __decorate([
    (0, common_1.Injectable)()
], ContentService);
//# sourceMappingURL=content.service.js.map