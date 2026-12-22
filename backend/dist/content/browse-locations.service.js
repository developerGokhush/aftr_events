"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.invalidateBrowseLocations = invalidateBrowseLocations;
exports.getBrowseLocations = getBrowseLocations;
const database_1 = require("../database/database");
const browse_locations_1 = require("../common/location/browse-locations");
const aftr_public_model_1 = require("../shared/aftr-public-model");
const public_read_cache_1 = require("../common/http/public-read-cache");
const locations = new public_read_cache_1.PublicReadCache(20_000);
function invalidateBrowseLocations() { locations.invalidate(); }
function getBrowseLocations() {
    return locations.get(readBrowseLocations, result => !result.unavailable);
}
async function readBrowseLocations() {
    const db = (0, database_1.aftrDb)();
    const [events, cafes] = await Promise.all([
        db.from("events").select("name,locality,venue,date,starts_on,created_at,is_active,publication_status"),
        db.from("aftr_content").select("locality").eq("kind", "cafe").eq("published", true),
    ]);
    if (events.error || cafes.error) {
        console.error("AFTR browsing locations:", events.error?.code ?? cafes.error?.code);
        return { areas: [], unavailable: true };
    }
    const areas = new Map();
    function areaFor(name) {
        const key = (0, browse_locations_1.locationKey)(name);
        const existing = areas.get(key);
        if (existing)
            return existing;
        const area = { name, upcomingEvents: 0, pastEvents: 0, cafes: 0 };
        areas.set(key, area);
        return area;
    }
    for (const name of browse_locations_1.hyderabadNeighborhoods)
        areaFor(name);
    for (const event of (events.data ?? [])) {
        if (!(0, browse_locations_1.isPublicEvent)(event))
            continue;
        const name = (0, browse_locations_1.eventLocation)(event);
        if (name)
            areaFor(name)[(0, aftr_public_model_1.isUpcoming)(event) ? "upcomingEvents" : "pastEvents"] += 1;
    }
    for (const cafe of cafes.data ?? []) {
        const name = (0, browse_locations_1.listingLocation)(cafe.locality);
        if (name)
            areaFor(name).cafes += 1;
    }
    return { areas: [...areas.values()].sort((a, b) => a.name.localeCompare(b.name)), unavailable: false };
}
//# sourceMappingURL=browse-locations.service.js.map