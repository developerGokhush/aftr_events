"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.diningColumns = exports.formatDiningDate = exports.diningStatusLabel = void 0;
exports.parseDiningTime = parseDiningTime;
exports.parseDiningAmount = parseDiningAmount;
exports.diningStatusLabel = {
    requested: "Awaiting confirmation",
    payment_due: "Payment due",
    confirmed: "Confirmed",
    declined: "Declined",
};
const diningDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
const formatDiningDate = (value) => diningDate.format(new Date(value));
exports.formatDiningDate = formatDiningDate;
function parseDiningTime(date, time, now = Date.now()) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time))
        return null;
    const local = `${date}T${time}:00`;
    const timestamp = Date.parse(`${local}+05:30`);
    if (!Number.isFinite(timestamp) || timestamp <= now || timestamp > now + 90 * 86_400_000)
        return null;
    if (new Date(timestamp + 330 * 60_000).toISOString().slice(0, 19) !== local)
        return null;
    return new Date(timestamp).toISOString();
}
function parseDiningAmount(value) {
    if (!value)
        return 0;
    const match = /^(\d{1,6})(?:\.(\d{1,2}))?$/.exec(value);
    if (!match)
        return null;
    const paise = Number(match[1]) * 100 + Number(match[2]?.padEnd(2, "0") ?? 0);
    return paise === 0 || (paise >= 100 && paise <= 10000000) ? paise : null;
}
exports.diningColumns = "id,cafe_title,starts_at,guests,status,amount_due,payment_link_id,paid_at";
//# sourceMappingURL=aftr-dining.js.map