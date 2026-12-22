"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.eventDay = eventDay;
exports.isUpcoming = isUpcoming;
const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const hyderabadDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" });
function eventDay(event) {
    if (event.starts_on)
        return event.starts_on;
    const label = event.date?.trim() ?? "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(label))
        return label;
    const match = label.match(/\b(\d{1,2})\s+([a-z]{3})[a-z]*\b/i) ?? label.match(/\b([a-z]{3})[a-z]*\s+(\d{1,2})\b/i)?.map((value, index, parts) => index === 1 ? parts[2] : index === 2 ? parts[1] : value);
    if (!match)
        return "";
    const month = months.indexOf(match[2].toLowerCase()) + 1;
    if (!month || Number(match[1]) > 31 || Number(match[1]) < 1)
        return "";
    const year = label.match(/\b20\d{2}\b/)?.[0];
    const created = event.created_at ? hyderabadDay.format(new Date(event.created_at)) : hyderabadDay.format(new Date());
    const monthDay = [String(month).padStart(2, "0"), match[1].padStart(2, "0")].join("-");
    const creationYear = Number(created.slice(0, 4));
    const crossesNewYear = Number(created.slice(5, 7)) >= 10 && month <= 3;
    return `${year ?? creationYear + Number(crossesNewYear)}-${monthDay}`;
}
function isUpcoming(event) {
    const day = eventDay(event);
    return event.is_active === true && event.publication_status !== "archived" && (!day || day >= hyderabadDay.format(new Date()));
}
//# sourceMappingURL=aftr-public-model.js.map