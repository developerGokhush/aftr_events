"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getDiningPayment = getDiningPayment;
exports.validateDiningPayment = validateDiningPayment;
async function razorpay(path, body) {
    const { RAZORPAY_KEY_ID: id, RAZORPAY_KEY_SECRET: secret } = process.env;
    if (!id || !secret)
        throw new Error("Dining payments are not configured.");
    const response = await fetch(`https://api.razorpay.com/v1/payment_links${path}`, {
        method: body ? "POST" : "GET",
        headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, "Content-Type": "application/json" },
        ...(body && { body: JSON.stringify(body) }),
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
    });
    if (!response.ok)
        throw new Error(`Razorpay Payment Links returned ${response.status}.`);
    return response.json();
}
async function getDiningPayment(booking, create) {
    if (booking.payment_link_id)
        return razorpay(`/${encodeURIComponent(booking.payment_link_id)}`);
    const find = async () => {
        const result = await razorpay(`?reference_id=${encodeURIComponent(booking.id)}`);
        return result.payment_links?.find(link => link.reference_id === booking.id);
    };
    const existing = await find();
    if (existing || !create || Date.parse(booking.starts_at) <= Date.now())
        return existing;
    try {
        return await razorpay("", {
            amount: booking.amount_due,
            currency: "INR",
            accept_partial: false,
            reference_id: booking.id,
            description: "AFTR dining reservation",
            expire_by: Math.floor(Date.parse(booking.starts_at) / 1000),
            notify: { sms: false, email: false },
            reminder_enable: false,
        });
    }
    catch (error) {
        // A retry or another tab may have already created the link under this reference.
        const recovered = await find();
        if (recovered)
            return recovered;
        throw error;
    }
}
function validateDiningPayment(booking, link) {
    if (!/^plink_[a-zA-Z0-9]+$/.test(link.id) || link.reference_id !== booking.id ||
        (booking.payment_link_id && booking.payment_link_id !== link.id) || link.currency !== "INR" ||
        Number(link.amount) !== booking.amount_due || !URL.canParse(link.short_url))
        return null;
    const url = new URL(link.short_url);
    if (url.protocol !== "https:" || url.hostname !== "rzp.io" || url.port || url.username || url.password)
        return null;
    const paid = link.status === "paid" && Number(link.amount_paid) === booking.amount_due;
    return { id: link.id, href: url.href, paid, payable: link.status === "created" && Number(link.amount_paid) === 0 };
}
//# sourceMappingURL=dining-payments.service.js.map