export const categories = ["Music", "Art", "Workshops", "Sports", "Fitness", "Meetups", "Lifestyle"] as const;

export const defaultSite = {
  heroFirst: "LIFE HAPPENS.",
  heroAccent: "BE THERE.",
  heroDescription: "The best of Hyderabad, after hours. Find your next experience, discover a new café, and meet the people making the city move.",
  about: "AFTR.HYD connects Hyderabad with the people, places and ideas that make it worth going out for. We bring together curated experiences, independent cafés and creative collaborations under one roof.",
  contactEmail: "info@gokhush.com",
  instagram: "https://www.instagram.com/aftr.hyd/",
};

export const contentKinds = ["cafe", "offer", "service", "case", "package"] as const;
export type ContentKind = typeof contentKinds[number];
export const contentLabels: Record<ContentKind, string> = {
  cafe: "Cafés", offer: "Offers", service: "Services", case: "Portfolio", package: "Packages",
};
export const contentEntryLabels: Record<ContentKind, string> = {
  cafe: "café", offer: "offer", service: "service", case: "case study", package: "package",
};

export const enquiryKinds = ["General", "Host an event", "Café partnership", "Marketing project", "Newsletter"] as const;
export const enquirySources = ["contact", "host", "cafe", "marketing", "about"] as const;
export const enquiryStatuses = { new: "New", in_progress: "In progress", closed: "Closed" } as const;
export type EnquirySource = typeof enquirySources[number];
export type EnquiryStatus = keyof typeof enquiryStatuses;

export function lines(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string");
  if (typeof value !== "string" || !value.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) return lines(parsed);
  } catch {}
  return value.split("\n").map(line => line.trim()).filter(Boolean);
}

export function publicUrl(value: unknown) {
  if (typeof value !== "string") return "";
  if (value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")) return value;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

export function textField(form: FormData, name: string, max = 500) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const money = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(value);
