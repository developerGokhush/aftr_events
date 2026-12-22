import { Injectable } from "@nestjs/common";
import { lines, publicUrl } from "@/shared/aftr-model";
import { isUpcoming } from "@/shared/aftr-public-model";
import { loadTicketAvailability } from "./ticket-inventory.service";
import { aftrDb } from "../database/database";
import { idOf, pageOf, newestFirst } from "../common/http/query-params";

@Injectable()
export class EventsService {
  async getEventDetails(params: URLSearchParams, preview = false) {
    const id = idOf(params);
    const { data: event, error } = await aftrDb().from("events")
      .select("*")
      .eq("id", id).maybeSingle();
    if (error || !event || (!preview && event.publication_status === "draft")) {
      return { event: null, tickets: [], inventoryError: false, unavailable: Boolean(error) };
    }
    const upcoming = isUpcoming(event);
    let tickets: Awaited<ReturnType<typeof loadTicketAvailability>> = [];
    let inventoryError = false;
    if (upcoming && !preview) {
      try { tickets = await loadTicketAvailability([id]); }
      catch { inventoryError = true; }
    }
    let contact = event.contact_host ?? {};
    if (typeof contact === "string") {
      try { contact = JSON.parse(contact) ?? {}; } catch { contact = {}; }
    }
    const images = lines(event.image_urls).map(publicUrl).filter(Boolean);
    return { unavailable: false, inventoryError, tickets, event: {
      id: event.id, name: event.name, date: event.date, time: event.time, venue: event.venue, description: event.description,
      host: event.event_host, profile: publicUrl(event.host_user ?? event.hostUser), location: publicUrl(event.location),
      images: images.length ? images : ["/aftr/city-nights.jpg"], highlights: lines(event.expectations), terms: lines(event.terms_conditions),
      category: event.category, upcoming, email: typeof contact.email === "string" ? contact.email : "",
      phone: typeof (contact.phone ?? contact.mobile) === "string" ? contact.phone ?? contact.mobile : "",
    } };
  }

  async listOrganizerEvents(params: URLSearchParams) {
    const page = pageOf(params);
    const search = (params.get("q") ?? "").trim().slice(0, 120);
    const query = aftrDb().from("events").select("id,name,date,time,starts_on,created_at,venue,category,is_active,publication_status,edited_at", { count: "exact" })
      .order("created_at", newestFirst).order("id").range((page - 1) * 40, page * 40 - 1);
    if (search) query.ilike("name", `%${search.replace(/[\\%_]/g, "\\$&")}%`);
    return query;
  }

  async getOrganizerEvent(params: URLSearchParams) {
    const id = idOf(params);
    const db = aftrDb();
    return Promise.all([
      db.from("events").select("*").eq("id", id).maybeSingle(),
      db.from("ticket_types").select("*").eq("event_id", id).order("created_at"),
      loadTicketAvailability([id], { includeUnlisted: true }).catch(() => null),
      db.from("coupons").select("id,name,offer_type,off_value,is_active").eq("event_id", id).order("created_at")
        .returns<{ id: string; name: string; offer_type: "amount" | "percent"; off_value: number; is_active: boolean }[]>(),
    ] as const);
  }
}
