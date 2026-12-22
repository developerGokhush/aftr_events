import { aftrDb } from "../database/database";
import { eventLocation, hyderabadNeighborhoods, isPublicEvent, listingLocation, locationKey } from "../common/location/browse-locations";
import type { BrowseLocation } from "@/shared/contracts/aftr-api";
import { isUpcoming, type EventRecord } from "@/shared/aftr-public-model";
import { PublicReadCache } from "../common/http/public-read-cache";

const locations = new PublicReadCache<Awaited<ReturnType<typeof readBrowseLocations>>>(20_000);
export function invalidateBrowseLocations() { locations.invalidate(); }

export function getBrowseLocations() {
  return locations.get(readBrowseLocations, result => !result.unavailable);
}

async function readBrowseLocations() {
  const db = aftrDb();
  const [events, cafes] = await Promise.all([
    db.from("events").select("name,locality,venue,date,starts_on,created_at,is_active,publication_status"),
    db.from("aftr_content").select("locality").eq("kind", "cafe").eq("published", true),
  ]);
  if (events.error || cafes.error) {
    console.error("AFTR browsing locations:", events.error?.code ?? cafes.error?.code);
    return { areas: [], unavailable: true };
  }

  const areas = new Map<string, BrowseLocation>();
  function areaFor(name: string) {
    const key = locationKey(name);
    const existing = areas.get(key);
    if (existing) return existing;
    const area = { name, upcomingEvents: 0, pastEvents: 0, cafes: 0 };
    areas.set(key, area);
    return area;
  }

  for (const name of hyderabadNeighborhoods) areaFor(name);
  for (const event of (events.data ?? []) as EventRecord[]) {
    if (!isPublicEvent(event)) continue;
    const name = eventLocation(event);
    if (name) areaFor(name)[isUpcoming(event) ? "upcomingEvents" : "pastEvents"] += 1;
  }
  for (const cafe of cafes.data ?? []) {
    const name = listingLocation(cafe.locality);
    if (name) areaFor(name).cafes += 1;
  }
  return { areas: [...areas.values()].sort((a, b) => a.name.localeCompare(b.name)), unavailable: false };
}
