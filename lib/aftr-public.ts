import { aftrDb } from "./aftr-db";
import { cache } from "react";
import { loadTicketAvailability } from "./load-ticket-availability";
import { getEventAvailability, getStartingTicketPrice } from "./ticket-availability";
import { categories, defaultSite, lines, publicUrl, type ContentKind } from "./aftr-model";

export type EventRecord = {
  id: string;
  name: string;
  description?: string;
  date?: string;
  starts_on?: string;
  created_at?: string;
  time?: string;
  venue?: string;
  locality?: string;
  category?: string;
  image_urls?: unknown;
  is_active?: boolean;
  is_featured?: boolean;
  publication_status?: "draft" | "published" | "archived";
};

export type PublicEvent = EventRecord & {
  category: string;
  image: string;
  upcoming: boolean;
  availability: ReturnType<typeof getEventAvailability>;
  startingPrice: number | null;
};

export type SiteItem = {
  id: string;
  kind: ContentKind;
  slug: string;
  title: string;
  description: string;
  image_url: string;
  label: string;
  locality: string;
  details: string;
  link_url: string;
  cafe_id: string | null;
  published: boolean;
  sort_order: number;
};

const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const hyderabadDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" });

export function eventDay(event: EventRecord) {
  if (event.starts_on) return event.starts_on;
  const label = event.date?.trim() ?? "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(label)) return label;
  const match = label.match(/\b(\d{1,2})\s+([a-z]{3})[a-z]*\b/i) ?? label.match(/\b([a-z]{3})[a-z]*\s+(\d{1,2})\b/i)?.map((value, index, parts) => index === 1 ? parts[2] : index === 2 ? parts[1] : value);
  if (!match) return "";
  const month = months.indexOf(match[2].toLowerCase()) + 1;
  if (!month || Number(match[1]) > 31 || Number(match[1]) < 1) return "";
  const year = label.match(/\b20\d{2}\b/)?.[0];
  const created = event.created_at ? hyderabadDay.format(new Date(event.created_at)) : hyderabadDay.format(new Date());
  const monthDay = [String(month).padStart(2, "0"), match[1].padStart(2, "0")].join("-");
  const creationYear = Number(created.slice(0, 4));
  const crossesNewYear = Number(created.slice(5, 7)) >= 10 && month <= 3;
  return `${year ?? creationYear + Number(crossesNewYear)}-${monthDay}`;
}

export function isUpcoming(event: EventRecord) {
  const day = eventDay(event);
  return event.is_active === true && event.publication_status !== "archived" && (!day || day >= hyderabadDay.format(new Date()));
}

function getCategory(event: EventRecord) {
  if (event.category) return event.category;
  const name = event.name.toLowerCase();
  const signals = [/music|band|jamm|concert/, /art|paint|canvas|pottery/, /workshop|vision board/, /badminton|padel|pickleball/, /run|fitness|wellness|yoga/];
  const position = signals.findIndex(signal => signal.test(name));
  return position === -1 ? "Lifestyle" : categories[position];
}

export async function getPublicEvents() {
  const { data, error } = await aftrDb().from("events").select("*").order("created_at", { ascending: false });
  if (error) {
    console.error("AFTR event listing:", error.message);
    return { events: [] as PublicEvent[], unavailable: true, inventoryUnavailable: false };
  }

  const rows = (data as EventRecord[]).filter(event => event.publication_status !== "draft" && (event.publication_status || event.is_active != null));
  let inventory: Awaited<ReturnType<typeof loadTicketAvailability>> = [];
  let inventoryUnavailable = false;
  try {
    inventory = await loadTicketAvailability(rows.filter(isUpcoming).map(event => event.id));
  } catch (error) {
    console.error("AFTR ticket inventory:", error);
    inventoryUnavailable = true;
  }

  const events = rows.map((event): PublicEvent => {
    const tiers = inventory.filter(ticket => ticket.event_id === event.id);
    return {
      ...event,
      category: getCategory(event),
      image: lines(event.image_urls).map(publicUrl).find(Boolean) || "/aftr/city-nights.jpg",
      upcoming: isUpcoming(event),
      availability: getEventAvailability(tiers),
      startingPrice: getStartingTicketPrice(tiers),
    };
  }).sort((a, b) => {
    if (a.upcoming !== b.upcoming) return a.upcoming ? -1 : 1;
    if (a.upcoming) {
      if (Boolean(a.is_featured) !== Boolean(b.is_featured)) return a.is_featured ? -1 : 1;
      return (eventDay(a) || "9999").localeCompare(eventDay(b) || "9999");
    }
    return (eventDay(b) || b.created_at || "").localeCompare(eventDay(a) || a.created_at || "");
  });
  return { events, unavailable: false, inventoryUnavailable };
}

export const getSite = cache(async () => {
  try {
    const { data, error } = await aftrDb().from("aftr_site_settings").select("content").eq("id", true).maybeSingle();
    if (error) console.error("AFTR site settings:", error.code);
    return { settings: { ...defaultSite, ...data?.content } as typeof defaultSite, unavailable: Boolean(error) };
  } catch (error) {
    console.error("AFTR site settings:", error);
    return { settings: defaultSite, unavailable: true };
  }
});

export async function getContent(kinds: ContentKind[]) {
  const { data, error } = await aftrDb().from("aftr_content").select("*").in("kind", kinds)
    .eq("published", true).order("sort_order").order("title");
  if (error) console.error("AFTR public content:", error.code);
  return { items: (data ?? []) as SiteItem[], unavailable: Boolean(error) };
}
