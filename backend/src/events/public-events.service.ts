import { PublicReadCache } from "../common/http/public-read-cache";
import type { EventTicket } from "@/shared/contracts/aftr-api";
import { aftrDb } from "../database/database";
import { loadTicketAvailability } from "./ticket-inventory.service";
import { getEventAvailability, getStartingTicketPrice } from "@/shared/ticket-availability";
import { categories, lines, publicUrl } from "@/shared/aftr-model";
import { eventLocation, isPublicEvent, locationKey } from "../common/location/browse-locations";

import { eventDay, isUpcoming, type EventRecord, type PublicEvent } from "@/shared/aftr-public-model";

export { isUpcoming } from "@/shared/aftr-public-model";

function getCategory(event: EventRecord) {
  if (event.category) return event.category;
  const name = event.name.toLowerCase();
  const signals = [/music|band|jamm|concert/, /art|paint|canvas|pottery/, /workshop|vision board/, /badminton|padel|pickleball/, /run|fitness|wellness|yoga/];
  const position = signals.findIndex(signal => signal.test(name));
  return position === -1 ? "Lifestyle" : categories[position];
}

async function readCatalog() {
  const { data, error } = await aftrDb().from("events")
    .select("id,name,date,starts_on,created_at,time,venue,locality,category,image_urls,is_active,is_featured,publication_status")
    .order("created_at", { ascending: false });
  if (error) console.error("AFTR event listing:", error.code);
  return { rows: ((data ?? []) as EventRecord[]).filter(isPublicEvent), unavailable: Boolean(error) };
}

const catalog = new PublicReadCache<Awaited<ReturnType<typeof readCatalog>>>(15_000);
export function invalidatePublicEvents() { catalog.invalidate(); }

export async function getPublicEvents(params: URLSearchParams) {
  const { rows, unavailable } = await catalog.get(readCatalog, data => !data.unavailable);
  if (unavailable) return { events: [], total: 0, unavailable: true, inventoryUnavailable: false };

  const area = locationKey(params.get("area") ?? "");
  const query = (params.get("q") ?? "").trim().slice(0, 100).toLowerCase();
  const category = categories.find(item => item === params.get("category"));
  const view = params.get("view");
  const rawLimit = params.get("limit");
  const limit = rawLimit && /^\d{1,2}$/.test(rawLimit) ? Math.max(1, Number(rawLimit)) : view ? 18 : undefined;
  const page = Math.max(1, Math.min(100_000, Number.parseInt(params.get("page") ?? "", 10) || 1));
  const selected = rows.filter(event => !area || locationKey(eventLocation(event)) === area)
    .map(event => ({ event, upcoming: isUpcoming(event), category: getCategory(event), date: eventDay(event) }))
    .filter(row => (view === "upcoming" ? row.upcoming : view === "past" ? !row.upcoming : true) &&
      (!category || row.category === category) &&
      (!query || [row.event.name, row.event.venue, row.event.locality, row.category].join(" ").toLowerCase().includes(query)))
    .sort((a, b) => {
      if (a.upcoming !== b.upcoming) return a.upcoming ? -1 : 1;
      if (a.upcoming) {
        if (Boolean(a.event.is_featured) !== Boolean(b.event.is_featured)) return a.event.is_featured ? -1 : 1;
        return (a.date || "9999").localeCompare(b.date || "9999");
      }
      return (b.date || b.event.created_at || "").localeCompare(a.date || a.event.created_at || "");
    });
  const offset = limit ? (page - 1) * limit : 0;
  const visible = limit ? selected.slice(offset, offset + limit) : selected;
  let inventoryUnavailable = false;
  const tiers = new Map<string, EventTicket[]>();
  try {
    for (const ticket of await loadTicketAvailability(visible.filter(event => event.upcoming).map(row => row.event.id))) {
      const current = tiers.get(ticket.event_id);
      if (current) current.push(ticket);
      else tiers.set(ticket.event_id, [ticket]);
    }
  } catch (error) {
    console.error("AFTR ticket inventory:", error);
    inventoryUnavailable = true;
  }

  const events = visible.map(({ event, category, upcoming }): PublicEvent => {
    const tickets = tiers.get(event.id) ?? [];
    const { image_urls, ...card } = event;
    return {
      ...card, category, upcoming,
      image: lines(image_urls).map(publicUrl).find(Boolean) || "/aftr/city-nights.jpg",
      availability: getEventAvailability(tickets),
      startingPrice: getStartingTicketPrice(tickets),
    };
  });
  return { events, total: selected.length, unavailable: false, inventoryUnavailable };
}
