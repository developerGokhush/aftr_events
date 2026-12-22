import "server-only";
import { cache } from "react";
import { defaultSite, type ContentKind } from "@/shared/aftr-model";
import { backendRead } from "@/utils/api";

export { eventDay, isUpcoming } from "@/shared/aftr-public-model";
export type { EventRecord, PublicEvent, SiteItem } from "@/shared/aftr-public-model";

export const getSite = cache(() => backendRead("site").catch(() => ({ settings: defaultSite, unavailable: true })));

export function getPublicEvents(params: { area?: string; limit?: number; page?: number; view?: "upcoming" | "past"; q?: string; category?: string }) {
  return backendRead("events", params).catch(() => ({ events: [], total: 0, unavailable: true, inventoryUnavailable: false }));
}

export function getContent(kind: ContentKind[], params: { area?: string; locality?: string; limit?: number; page?: number; view?: "tiles"; vibe?: string; includeOffers?: "1" } = {}) {
  return backendRead("content", { kind, ...params }).catch(() => ({
    items: [], total: 0, unavailable: true, area: "", localities: [], vibe: "", vibes: [], offers: [],
  }));
}
