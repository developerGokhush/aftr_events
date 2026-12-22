import { aftrDb } from "../database/database";
import { defaultSite, type ContentKind } from "@/shared/aftr-model";
import type { SiteItem } from "@/shared/aftr-public-model";
import { PublicReadCache } from "../common/http/public-read-cache";

const siteCache = new PublicReadCache<Awaited<ReturnType<typeof readSite>>>(60_000);
const contentCaches = new Map<string, PublicReadCache<Awaited<ReturnType<typeof readContent>>>>();

export function invalidateSite() { siteCache.invalidate(); }

export function invalidatePublicContent() {
  for (const cache of contentCaches.values()) cache.invalidate();
}

async function readSite() {
  try {
    const { data, error } = await aftrDb().from("aftr_site_settings").select("content").eq("id", true).maybeSingle();
    if (error) console.error("AFTR site settings:", error.code);
    return { settings: { ...defaultSite, ...data?.content } as typeof defaultSite, unavailable: Boolean(error) };
  } catch (error) {
    console.error("AFTR site settings:", error);
    return { settings: defaultSite, unavailable: true };
  }
}

export function getSite() {
  return siteCache.get(readSite, result => !result.unavailable);
}

async function readContent(kinds: ContentKind[], tiles: boolean) {
  const fields = "id,kind,slug,title,description,image_url,label,locality,link_url,cafe_id,published,sort_order";
  const { data, error } = await aftrDb().from("aftr_content").select(tiles ? fields : fields + ",details").in("kind", kinds)
    .eq("published", true).order("sort_order").order("title").overrideTypes<SiteItem[], { merge: false }>();
  if (error) console.error("AFTR public content:", error.code);
  const rows = data ?? [];
  return { items: tiles ? rows.map(item => ({ ...item, details: "" })) : rows, unavailable: Boolean(error) };
}

export function getContent(kinds: ContentKind[], tiles = false) {
  const key = kinds.join(",") + (tiles ? ":tiles" : "");
  let cache = contentCaches.get(key);
  if (!cache) {
    cache = new PublicReadCache(20_000);
    contentCaches.set(key, cache);
  }
  return cache.get(() => readContent(kinds, tiles), result => !result.unavailable);
}
