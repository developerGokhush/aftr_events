import type { getEventAvailability } from "@/shared/ticket-availability";
import type { ContentKind } from "@/shared/aftr-model";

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

