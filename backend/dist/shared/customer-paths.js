"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.customerReturnPath = customerReturnPath;
exports.customerLoginPath = customerLoginPath;
const aftr_model_1 = require("./aftr-model");
function customerReturnPath(value) {
    if (typeof value !== "string")
        return "/passes";
    if (["/", "/account", "/offers", "/dine-in", "/events", "/marketing", "/about", "/passes?view=dining", "/passes?view=offers", "/passes?view=cart"].includes(value))
        return value;
    if (/^\/dine-in\/[a-z0-9-]{1,160}$/.test(value))
        return value;
    if (value.startsWith("/events/") && aftr_model_1.uuidPattern.test(value.slice("/events/".length)))
        return value;
    const checkoutPath = value.endsWith("/checkout?resume=1") ? value.slice(0, -"?resume=1".length) : value;
    if (checkoutPath.startsWith("/events/") && checkoutPath.endsWith("/checkout") &&
        aftr_model_1.uuidPattern.test(checkoutPath.slice("/events/".length, -"/checkout".length)))
        return value;
    if (value.startsWith("/bookings/") && aftr_model_1.uuidPattern.test(value.slice("/bookings/".length)))
        return value;
    if (value.startsWith("/offers/") && aftr_model_1.uuidPattern.test(value.slice("/offers/".length)))
        return value;
    return "/passes";
}
function customerLoginPath(next) {
    return `/passes?next=${encodeURIComponent(customerReturnPath(next))}`;
}
//# sourceMappingURL=customer-paths.js.map