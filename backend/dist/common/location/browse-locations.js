"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hyderabadNeighborhoods = void 0;
exports.locationKey = locationKey;
exports.listingLocation = listingLocation;
exports.eventLocation = eventLocation;
exports.isPublicEvent = isPublicEvent;
exports.hyderabadNeighborhoods = [
    "Abids", "Banjara Hills", "Begumpet", "Bowenpally", "Dilsukhnagar", "Film Nagar",
    "Financial District", "Gachibowli", "Gandipet", "Himayatnagar", "HITEC City", "Jubilee Hills",
    "Kompally", "Kondapur", "Kukatpally", "Madhapur", "Malkajgiri", "Manikonda", "Nanakramguda",
    "Narsingi", "Sainikpuri", "Secunderabad", "Somajiguda", "Tolichowki",
];
function locationKey(value) {
    return (value ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()
        .replace(/\b(?:hi tech|hitech) city\b/g, "hitec city");
}
const known = new Map(exports.hyderabadNeighborhoods.map(name => [locationKey(name), name]));
const citywide = new Set(["", "all", "all hyderabad", "hyderabad"]);
function listingLocation(locality, ...legacyLocations) {
    const label = locality?.trim().replace(/,\s*Hyderabad$/iu, "").trim().replace(/\s+/gu, " ") ?? "";
    const key = locationKey(label);
    if (!citywide.has(key) && label.length <= 120 && !/[\p{Cc}\p{Cf}]/u.test(label))
        return known.get(key) ?? label;
    for (const location of legacyLocations) {
        const text = ` ${locationKey(location)} `;
        for (const [area, name] of known) {
            if (text.includes(` ${area} `))
                return name;
        }
    }
    return "";
}
function eventLocation(event) {
    return listingLocation(event.locality, event.venue, event.name);
}
function isPublicEvent(event) {
    return event.publication_status !== "draft" && Boolean(event.publication_status || event.is_active != null);
}
//# sourceMappingURL=browse-locations.js.map