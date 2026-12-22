"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.money = exports.uuidPattern = exports.enquiryStatuses = exports.enquirySources = exports.enquiryKinds = exports.contentEntryLabels = exports.contentLabels = exports.contentKinds = exports.defaultSite = exports.categories = void 0;
exports.lines = lines;
exports.publicUrl = publicUrl;
exports.textField = textField;
exports.categories = ["Music", "Art", "Workshops", "Sports", "Fitness", "Meetups", "Lifestyle"];
exports.defaultSite = {
    heroFirst: "LIFE HAPPENS.",
    heroAccent: "BE THERE.",
    heroDescription: "The best of Hyderabad, after hours. Find your next experience, discover a new café, and meet the people making the city move.",
    about: "AFTR.HYD connects Hyderabad with the people, places and ideas that make it worth going out for. We bring together curated experiences, independent cafés and creative collaborations under one roof.",
    contactEmail: "info@gokhush.com",
    instagram: "https://www.instagram.com/aftr.hyd/",
};
exports.contentKinds = ["cafe", "offer", "service", "case", "package"];
exports.contentLabels = {
    cafe: "Cafés", offer: "Offers", service: "Services", case: "Portfolio", package: "Packages",
};
exports.contentEntryLabels = {
    cafe: "café", offer: "offer", service: "service", case: "case study", package: "package",
};
exports.enquiryKinds = ["General", "Host an event", "Café partnership", "Marketing project", "Newsletter"];
exports.enquirySources = ["contact", "host", "cafe", "marketing", "about"];
exports.enquiryStatuses = { new: "New", in_progress: "In progress", closed: "Closed" };
function lines(value) {
    if (Array.isArray(value))
        return value.filter((item) => typeof item === "string");
    if (typeof value !== "string" || !value.trim())
        return [];
    try {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed))
            return lines(parsed);
    }
    catch { }
    return value.split("\n").map(line => line.trim()).filter(Boolean);
}
function publicUrl(value) {
    if (typeof value !== "string")
        return "";
    if (value.startsWith("/") && !value.startsWith("//") && !value.includes("\\"))
        return value;
    try {
        const url = new URL(value);
        return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    }
    catch {
        return "";
    }
}
function textField(form, name, max = 500) {
    const value = form.get(name);
    return typeof value === "string" ? value.trim().slice(0, max) : "";
}
exports.uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const money = (value) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(value);
exports.money = money;
//# sourceMappingURL=aftr-model.js.map