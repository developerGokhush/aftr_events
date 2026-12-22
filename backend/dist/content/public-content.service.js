"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.invalidateSite = invalidateSite;
exports.invalidatePublicContent = invalidatePublicContent;
exports.getSite = getSite;
exports.getContent = getContent;
const database_1 = require("../database/database");
const aftr_model_1 = require("../shared/aftr-model");
const public_read_cache_1 = require("../common/http/public-read-cache");
const siteCache = new public_read_cache_1.PublicReadCache(60_000);
const contentCaches = new Map();
function invalidateSite() { siteCache.invalidate(); }
function invalidatePublicContent() {
    for (const cache of contentCaches.values())
        cache.invalidate();
}
async function readSite() {
    try {
        const { data, error } = await (0, database_1.aftrDb)().from("aftr_site_settings").select("content").eq("id", true).maybeSingle();
        if (error)
            console.error("AFTR site settings:", error.code);
        return { settings: { ...aftr_model_1.defaultSite, ...data?.content }, unavailable: Boolean(error) };
    }
    catch (error) {
        console.error("AFTR site settings:", error);
        return { settings: aftr_model_1.defaultSite, unavailable: true };
    }
}
function getSite() {
    return siteCache.get(readSite, result => !result.unavailable);
}
async function readContent(kinds, tiles) {
    const fields = "id,kind,slug,title,description,image_url,label,locality,link_url,cafe_id,published,sort_order";
    const { data, error } = await (0, database_1.aftrDb)().from("aftr_content").select(tiles ? fields : fields + ",details").in("kind", kinds)
        .eq("published", true).order("sort_order").order("title").overrideTypes();
    if (error)
        console.error("AFTR public content:", error.code);
    const rows = data ?? [];
    return { items: tiles ? rows.map(item => ({ ...item, details: "" })) : rows, unavailable: Boolean(error) };
}
function getContent(kinds, tiles = false) {
    const key = kinds.join(",") + (tiles ? ":tiles" : "");
    let cache = contentCaches.get(key);
    if (!cache) {
        cache = new public_read_cache_1.PublicReadCache(20_000);
        contentCaches.set(key, cache);
    }
    return cache.get(() => readContent(kinds, tiles), result => !result.unavailable);
}
//# sourceMappingURL=public-content.service.js.map