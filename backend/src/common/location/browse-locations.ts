import type { EventRecord } from "@/shared/aftr-public-model";

export const hyderabadNeighborhoods = [
  "Abids", "Banjara Hills", "Begumpet", "Bowenpally", "Dilsukhnagar", "Film Nagar",
  "Financial District", "Gachibowli", "Gandipet", "Himayatnagar", "HITEC City", "Jubilee Hills",
  "Kompally", "Kondapur", "Kukatpally", "Madhapur", "Malkajgiri", "Manikonda", "Nanakramguda",
  "Narsingi", "Sainikpuri", "Secunderabad", "Somajiguda", "Tolichowki",
];

export function locationKey(value?: string | null) {
  return (value ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()
    .replace(/\b(?:hi tech|hitech) city\b/g, "hitec city");
}

const known = new Map(hyderabadNeighborhoods.map(name => [locationKey(name), name]));
const citywide = new Set(["", "all", "all hyderabad", "hyderabad"]);

export function listingLocation(locality?: string | null, ...legacyLocations: (string | undefined)[]) {
  const label = locality?.trim().replace(/,\s*Hyderabad$/iu, "").trim().replace(/\s+/gu, " ") ?? "";
  const key = locationKey(label);
  if (!citywide.has(key) && label.length <= 120 && !/[\p{Cc}\p{Cf}]/u.test(label)) return known.get(key) ?? label;
  for (const location of legacyLocations) {
    const text = ` ${locationKey(location)} `;
    for (const [area, name] of known) {
      if (text.includes(` ${area} `)) return name;
    }
  }
  return "";
}

export function eventLocation(event: EventRecord) {
  return listingLocation(event.locality, event.venue, event.name);
}

export function isPublicEvent(event: EventRecord) {
  return event.publication_status !== "draft" && Boolean(event.publication_status || event.is_active != null);
}
