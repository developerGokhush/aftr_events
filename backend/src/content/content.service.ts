import { Injectable } from "@nestjs/common";
import { contentKinds, enquirySources, enquiryStatuses } from "@/shared/aftr-model";
import type { AftrReadResponses } from "@/shared/contracts/aftr-api";
import { listingLocation, locationKey } from "../common/location/browse-locations";
import { getContent } from "./public-content.service";
import { getCustomerSession } from "../auth/customer-session.service";
import { passQr } from "../bookings/pass-qr.service";
import { aftrDb, postgresPool } from "../database/database";
import { idOf, pageOf, invalidInput } from "../common/http/query-params";

@Injectable()
export class ContentService {
  async getPublicContent(params: URLSearchParams) {
    const requested = params.getAll("kind");
    const kinds = contentKinds.filter(kind => requested.includes(kind));
    if (!kinds.length || kinds.length !== requested.length) throw invalidInput();
    const includeOffers = params.get("includeOffers") === "1" && kinds.length === 1 && kinds[0] === "cafe";
    const { items, unavailable } = await getContent(includeOffers ? ["cafe", "offer"] : kinds, params.get("view") === "tiles");
    const listings = includeOffers ? items.filter(item => item.kind === "cafe") : items;
    const localities = new Map<string, string>();
    const vibes = new Map<string, string>();
    for (const cafe of listings.filter(item => item.kind === "cafe")) {
      const name = listingLocation(cafe.locality);
      if (name) localities.set(locationKey(name), name);
      const label = cafe.label?.trim();
      if (label) vibes.set(label.toLowerCase(), label);
    }
    const locality = params.get("locality");
    const saved = params.get("area") ?? "";
    const area = locality === "all" ? "" : localities.get(locationKey(locality)) ?? saved;
    const key = locationKey(area);
    const vibe = vibes.get(params.get("vibe")?.trim().toLowerCase() ?? "") ?? "";
    const matching = listings.filter(item => item.kind !== "cafe" ||
      ((!key || locationKey(listingLocation(item.locality)) === key) && (!vibe || item.label?.trim().toLowerCase() === vibe.toLowerCase())));
    const rawLimit = params.get("limit");
    const limit = rawLimit && /^\d{1,2}$/.test(rawLimit) ? Math.max(1, Number(rawLimit)) : undefined;
    const offset = limit ? (pageOf(params) - 1) * limit : 0;
    const visible = limit ? matching.slice(offset, offset + limit) : matching;
    const visibleIds = new Set(visible.map(item => item.id));
    return {
      items: visible, total: matching.length,
      unavailable, area, localities: [...localities.values()].sort((a, b) => a.localeCompare(b)),
      vibe, vibes: [...vibes.values()].sort((a, b) => a.localeCompare(b)),
      offers: includeOffers ? items.filter(item => item.kind === "offer" && item.cafe_id && visibleIds.has(item.cafe_id)) : [],
    };
  }

  async getOfferPass(params: URLSearchParams) {
    const id = idOf(params);
    const { customer, unavailable } = await getCustomerSession();
    if (unavailable) return { status: "unavailable" } as const;
    if (!customer) return { status: "sign-in" } as const;
    const { data, error } = await aftrDb().from("aftr_offer_claims")
      .select("offer_title,cafe_title,redeemed_at,customer_id").eq("id", id).maybeSingle();
    if (error) return { status: "unavailable" } as const;
    if (!data || (data.customer_id && customer.id !== data.customer_id)) return { status: "missing" } as const;
    return { status: "ok", offer: data.offer_title as string, cafe: data.cafe_title as string,
      redeemed: Boolean(data.redeemed_at), saved: Boolean(data.customer_id),
      qr: data.redeemed_at ? null : await passQr(`AFTR-OFFER:${id}`) } as const;
  }

  async listOrganizerContent(params: URLSearchParams) {
    const kind = contentKinds.find(value => value === params.get("kind"));
    if (!kind) throw invalidInput();
    const db = aftrDb();
    const entries = db.from("aftr_content").select("*").eq("kind", kind).order("sort_order").order("title").order("id");
    if (kind === "offer" && params.has("cafe")) entries.eq("cafe_id", idOf(params, "cafe"));
    return Promise.all([
      entries,
      db.from("aftr_content").select("*").eq("kind", "cafe").order("title"),
    ] as const);
  }

  async getOfferClaims() {
    const db = aftrDb();
    return Promise.all([
      db.from("aftr_offer_claims").select("id", { count: "exact", head: true }),
      db.from("aftr_offer_claims").select("id", { count: "exact", head: true }).not("redeemed_at", "is", null),
    ] as const);
  }

  async listEnquiries(params: URLSearchParams): Promise<AftrReadResponses["organizer-enquiries"]> {
    const page = pageOf(params);
    const newsletter = params.get("kind") === "newsletter";
    const query = (params.get("q") ?? "").trim().slice(0, 120);
    const status = !newsletter && Object.keys(enquiryStatuses).find(item => item === params.get("status"));
    const source = [...enquirySources, "unrecorded"].find(item => item === params.get("source"));
    try {
      const { rows } = await postgresPool().query<AftrReadResponses["organizer-enquiries"]>(`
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
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? "AFTR_DB";
      console.error("AFTR organizer inbox:", code);
      return { data: null, count: null, error: { code } };
    }
  }
}
