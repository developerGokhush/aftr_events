"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadEventRows = loadEventRows;
exports.bookedUnits = bookedUnits;
exports.summarizeEventBookings = summarizeEventBookings;
exports.getCollectedTotal = getCollectedTotal;
exports.loadCollectedTotal = loadCollectedTotal;
async function loadEventRows(loadPage) {
    const rows = [];
    let after;
    for (;;) {
        const { data, error } = await loadPage(after, 500);
        if (error || !data)
            return null;
        if (!data.length)
            return rows;
        rows.push(...data);
        after = data[data.length - 1].id;
    }
}
function ticketNumber(value) {
    return typeof value === "number" || (typeof value === "string" && value.trim()) ? Number(value) : NaN;
}
function bookedUnits(value) {
    const units = ticketNumber(value);
    return Number.isSafeInteger(units) && units > 0 ? units : 0;
}
function countTickets(tickets) {
    if (!Array.isArray(tickets) || !tickets.length)
        return { quantity: 0, subtotal: null };
    let quantity = 0;
    let subtotal = 0;
    for (const ticket of tickets) {
        const units = bookedUnits(ticket?.quantity);
        if (!units) {
            subtotal = null;
            continue;
        }
        quantity += units;
        const price = ticketNumber(ticket?.price);
        const lineAmount = Math.round(price * units * 100);
        if (price < 0 || !Number.isSafeInteger(lineAmount))
            subtotal = null;
        else if (subtotal !== null)
            subtotal += lineAmount;
    }
    return { quantity, subtotal };
}
function summarizeEventBookings(bookings, scanned) {
    let sold = 0;
    let scannedTickets = 0;
    const payments = bookings.map(booking => {
        const { quantity, subtotal } = countTickets(booking.tickets);
        sold += quantity;
        if (scanned?.has(booking.id))
            scannedTickets += quantity;
        return { reference: booking.payment_id, subtotal };
    });
    return { sold, scannedTickets: scanned ? scannedTickets : null, payments };
}
async function fetchCapturedAmount(reference, authorization, signal) {
    try {
        const response = await fetch(`https://api.razorpay.com/v1/payments/${reference}`, {
            cache: "no-store", headers: { Authorization: authorization }, signal,
        });
        if (!response.ok)
            return null;
        const payment = await response.json();
        if (payment?.id !== reference || payment.currency !== "INR")
            return null;
        if (payment.captured === true || payment.status === "captured" || payment.status === "refunded") {
            return Number.isSafeInteger(payment.amount) && payment.amount >= 0 ? Number(payment.amount) : null;
        }
        return ["created", "authorized", "failed"].includes(payment.status) ? 0 : null;
    }
    catch {
        return null;
    }
}
async function getCollectedTotal(payments, readPayment) {
    const seen = new Set();
    const entries = [];
    for (const payment of payments) {
        if (payment.reference && /^free_[a-f0-9]{64}$/.test(payment.reference))
            continue;
        const reference = payment.reference && /^pay_[a-zA-Z0-9]+$/.test(payment.reference) ? payment.reference : null;
        if (reference && seen.has(reference))
            continue;
        if (reference)
            seen.add(reference);
        entries.push({ reference, subtotal: payment.subtotal });
    }
    let amount = 0;
    let estimated = false;
    let missing = 0;
    for (let offset = 0; offset < entries.length; offset += 8) {
        await Promise.all(entries.slice(offset, offset + 8).map(async ({ reference, subtotal }) => {
            const captured = reference && readPayment ? await readPayment(reference) : null;
            if (captured !== null)
                amount += captured;
            else if (subtotal !== null) {
                amount += subtotal;
                estimated = true;
            }
            else
                missing++;
        }));
    }
    return { amount: missing && missing === entries.length ? null : amount, estimated, incomplete: missing > 0 };
}
function loadCollectedTotal(payments, verifiedAmounts = new Map()) {
    const key = process.env.RAZORPAY_KEY_ID;
    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!key || !secret)
        return getCollectedTotal(payments, async (reference) => verifiedAmounts.get(reference) ?? null);
    const authorization = `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}`;
    const signal = AbortSignal.timeout(5000);
    return getCollectedTotal(payments, async (reference) => verifiedAmounts.get(reference) ??
        (signal.aborted ? null : await fetchCapturedAmount(reference, authorization, signal)));
}
//# sourceMappingURL=booking-totals.service.js.map