export const locationCookie = "aftr-neighborhood";

export const neighborhoods = [
  "Abids", "Banjara Hills", "Begumpet", "Bowenpally", "Dilsukhnagar", "Film Nagar",
  "Financial District", "Gachibowli", "Himayatnagar", "HITEC City", "Jubilee Hills",
  "Kompally", "Kondapur", "Kukatpally", "Madhapur", "Manikonda", "Nanakramguda",
  "Narsingi", "Sainikpuri", "Secunderabad", "Somajiguda", "Tolichowki",
] as const;

export function browseArea(value: unknown) {
  return neighborhoods.find(area => area === value) ?? "";
}

export function matchesArea(area: string, ...locations: (string | undefined)[]) {
  if (!area) return true;
  return locations.some(location => {
    const words = location?.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    return words ? ` ${words} `.includes(` ${area.toLowerCase()} `) : false;
  });
}
