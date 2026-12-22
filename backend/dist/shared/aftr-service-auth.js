"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.serviceHeaders = void 0;
exports.serviceSignature = serviceSignature;
exports.aftrSessionCookie = aftrSessionCookie;
const node_crypto_1 = require("node:crypto");
exports.serviceHeaders = {
    timestamp: "x-aftr-time",
    nonce: "x-aftr-nonce",
    signature: "x-aftr-signature",
    ip: "x-aftr-client-ip",
};
function serviceSignature(secret, request) {
    const digest = (0, node_crypto_1.createHash)("sha256").update(request.body).digest("hex");
    const envelope = JSON.stringify([
        "aftr-v1", request.method, request.path, request.timestamp, request.nonce, request.ip,
        request.cookie, request.authorization, request.contentType, digest,
    ]);
    return (0, node_crypto_1.createHmac)("sha256", secret).update(envelope).digest("hex");
}
function aftrSessionCookie(name) {
    return name === "aftr-admin" || name === "aftr-customer-session" ||
        name === "aftr-customer" || name === "aftr-customer-code-verifier" || name.startsWith("aftr-customer.");
}
//# sourceMappingURL=aftr-service-auth.js.map