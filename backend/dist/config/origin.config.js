"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseOrigin = parseOrigin;
exports.allowedOriginsConfig = allowedOriginsConfig;
exports.isAllowedOrigin = isAllowedOrigin;
exports.createOriginMiddleware = createOriginMiddleware;
function isLocalOrigin(url) {
    return url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
}
function parseOrigin(value, name) {
    const trimmed = value.trim();
    let url;
    try {
        url = new URL(trimmed);
    }
    catch {
        throw new Error(`Configure ${name} with valid HTTP(S) origin(s).`);
    }
    if (!trimmed ||
        trimmed.includes("*") ||
        url.origin !== trimmed ||
        url.username ||
        url.password ||
        (url.protocol !== "https:" && !isLocalOrigin(url))) {
        throw new Error(`Configure ${name} with exact origin(s) (https://, or http://localhost / http://127.0.0.1).`);
    }
    return url.origin;
}
function allowedOriginsConfig(env = process.env) {
    const origins = new Set([parseOrigin(env.AFTR_PUBLIC_ORIGIN ?? "", "AFTR_PUBLIC_ORIGIN")]);
    const extra = env.AFTR_ALLOWED_ORIGINS?.trim();
    if (extra) {
        for (const entry of extra.split(",")) {
            const value = entry.trim();
            if (value)
                origins.add(parseOrigin(value, "AFTR_ALLOWED_ORIGINS"));
        }
    }
    return origins;
}
function isAllowedOrigin(origin, allowedOrigins) {
    if (!origin || origin === "null")
        return false;
    try {
        const parsed = new URL(origin);
        return parsed.origin === origin && allowedOrigins.has(parsed.origin);
    }
    catch {
        return false;
    }
}
function createOriginMiddleware(allowedOrigins) {
    return (req, res, next) => {
        const origin = req.get("origin");
        const fetchSite = req.get("sec-fetch-site")?.toLowerCase();
        if (origin !== undefined) {
            res.vary("Origin");
            if (fetchSite === "cross-site" || !isAllowedOrigin(origin, allowedOrigins)) {
                res.status(403).json({ error: "Cross-origin requests are not allowed." });
                return;
            }
            res.setHeader("Access-Control-Allow-Origin", origin);
            res.setHeader("Access-Control-Allow-Credentials", "true");
            if (req.method === "OPTIONS") {
                res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
                res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Aftr-Time, X-Aftr-Nonce, X-Aftr-Signature, X-Aftr-Client-Ip, X-Razorpay-Signature");
                res.setHeader("Access-Control-Max-Age", "600");
                res.status(204).end();
                return;
            }
            next();
            return;
        }
        if (fetchSite === "cross-site") {
            res.status(403).json({ error: "Cross-origin requests are not allowed." });
            return;
        }
        next();
    };
}
//# sourceMappingURL=origin.config.js.map