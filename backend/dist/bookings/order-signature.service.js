"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sameSignature = sameSignature;
exports.signOrder = signOrder;
exports.verifyOrder = verifyOrder;
exports.requestedTickets = requestedTickets;
exports.priceTickets = priceTickets;
const node_crypto_1 = require("node:crypto");
const aftr_model_1 = require("../shared/aftr-model");
const ticket_inventory_service_1 = require("../events/ticket-inventory.service");
const ticket_availability_1 = require("../shared/ticket-availability");
function checkoutSecret() {
    return process.env.RAZORPAY_KEY_SECRET || process.env.AFTR_CUSTOMER_AUTH_SECRET;
}
function sign(value) {
    return (0, node_crypto_1.createHmac)("sha256", checkoutSecret()).update(value).digest("hex");
}
function sameSignature(expected, actual) {
    return typeof actual === "string" && /^[a-f0-9]{64}$/i.test(actual) &&
        (0, node_crypto_1.timingSafeEqual)(Buffer.from(expected, "hex"), Buffer.from(actual, "hex"));
}
function signOrder(snapshot) {
    const encoded = Buffer.from(JSON.stringify(snapshot)).toString("base64url");
    return `${encoded}.${sign(`aftr-order:${encoded}`)}`;
}
function verifyOrder(value, data) {
    if (typeof value !== "string" || value.length > 48000 || !checkoutSecret())
        return null;
    const [encoded, signature, ...rest] = value.split(".");
    if (!encoded || rest.length || !sameSignature(sign(`aftr-order:${encoded}`), signature))
        return null;
    const snapshot = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (snapshot.amount === 0)
        return snapshot.orderId.startsWith("free_") && snapshot.attendee &&
            typeof snapshot.expiresAt === "number" && snapshot.expiresAt > Date.now() ? snapshot : null;
    if (!process.env.RAZORPAY_KEY_SECRET)
        return null;
    if (snapshot.orderId !== data.razorpay_order_id || typeof data.razorpay_payment_id !== "string" ||
        !sameSignature(sign(`${snapshot.orderId}|${data.razorpay_payment_id}`), data.razorpay_signature))
        return null;
    return snapshot;
}
function requestedTickets(value) {
    if (!Array.isArray(value) || !value.length || value.length > 100)
        return null;
    const valid = value.every(item => item && typeof item.id === "string" && aftr_model_1.uuidPattern.test(item.id) &&
        Number.isInteger(item.quantity) && item.quantity > 0 && item.quantity <= 1000);
    if (!valid || new Set(value.map(item => item.id)).size !== value.length)
        return null;
    return value;
}
async function priceTickets(eventId, selection, transaction) {
    const inventory = await (0, ticket_inventory_service_1.loadTicketAvailability)([eventId], { transaction });
    const error = (0, ticket_availability_1.validateTicketSelection)(selection, inventory);
    if (error)
        return { error, tickets: null };
    const tickets = selection.map(item => {
        const ticket = inventory.find(tier => tier.id === item.id);
        return { id: ticket.id, name: ticket.name, quantity: item.quantity, price: Number(ticket.price), ticket_value: Number(ticket.ticket_value ?? 1) };
    });
    return { error: null, tickets };
}
//# sourceMappingURL=order-signature.service.js.map