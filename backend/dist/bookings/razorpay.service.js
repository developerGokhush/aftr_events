"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.paymentCredentials = paymentCredentials;
exports.razorpayRequest = razorpayRequest;
function paymentCredentials() {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    return keyId && keySecret ? { keyId, keySecret } : null;
}
async function razorpayRequest(path, credentials, body) {
    const authorization = Buffer.from(`${credentials.keyId}:${credentials.keySecret}`).toString("base64");
    const response = await fetch(`https://api.razorpay.com/v1/${path}`, {
        method: body ? "POST" : "GET",
        headers: { Authorization: `Basic ${authorization}`, ...(body && { "Content-Type": "application/json" }) },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(7_000),
    });
    if (!response.ok)
        throw new Error(`Razorpay responded with HTTP ${response.status}.`);
    return await response.json();
}
//# sourceMappingURL=razorpay.service.js.map