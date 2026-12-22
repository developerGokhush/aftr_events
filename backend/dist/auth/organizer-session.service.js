"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminConfigured = adminConfigured;
exports.isAdmin = isAdmin;
exports.requireAdmin = requireAdmin;
exports.startAdminSession = startAdminSession;
exports.endAdminSession = endAdminSession;
const node_crypto_1 = require("node:crypto");
const request_context_1 = require("../common/http/request-context");
const request_context_2 = require("../common/http/request-context");
const cookieName = "aftr-admin";
const sessionSeconds = 60 * 60 * 8;
function adminConfigured() {
    return (process.env.AFTR_ADMIN_PASSWORD?.length ?? 0) >= 16 && (process.env.AFTR_ADMIN_SESSION_SECRET?.length ?? 0) >= 32;
}
function digest(value) {
    return (0, node_crypto_1.createHash)("sha256").update(value).digest();
}
function sign(expires) {
    return (0, node_crypto_1.createHmac)("sha256", process.env.AFTR_ADMIN_SESSION_SECRET).update(`aftr-admin.v2.${expires}`).digest("hex");
}
async function isAdmin() {
    const token = (await (0, request_context_1.cookies)()).get(cookieName)?.value;
    if (!adminConfigured() || !token)
        return false;
    const [expires, signature, ...rest] = token?.split(".") ?? [];
    return Boolean(expires && signature && !rest.length && /^\d+$/.test(expires) &&
        Number(expires) > Date.now() && (0, node_crypto_1.timingSafeEqual)(digest(signature), digest(sign(expires))));
}
async function requireAdmin() {
    if (!await isAdmin())
        (0, request_context_2.redirect)("/admin");
}
async function startAdminSession(password) {
    if (!adminConfigured() || !(0, node_crypto_1.timingSafeEqual)(digest(password), digest(process.env.AFTR_ADMIN_PASSWORD)))
        return false;
    const expires = String(Date.now() + sessionSeconds * 1000);
    (await (0, request_context_1.cookies)()).set(cookieName, `${expires}.${sign(expires)}`, {
        httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: sessionSeconds,
    });
    return true;
}
async function endAdminSession() {
    (await (0, request_context_1.cookies)()).delete(cookieName);
}
//# sourceMappingURL=organizer-session.service.js.map