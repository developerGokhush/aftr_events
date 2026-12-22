"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.serverConfig = serverConfig;
const internal_request_guard_1 = require("../common/guards/internal-request.guard");
function serverConfig() {
    (0, internal_request_guard_1.requireSecret)("AFTR_INTERNAL_SECRET");
    const origin = new URL(process.env.AFTR_PUBLIC_ORIGIN ?? "");
    const local = origin.protocol === "http:" && ["localhost", "127.0.0.1"].includes(origin.hostname);
    if (origin.origin !== origin.href.slice(0, -1) || (origin.protocol !== "https:" && !local)) {
        throw new Error("Configure AFTR_PUBLIC_ORIGIN with the public website origin.");
    }
    const defaultPort = process.env.NODE_ENV === "production" ? 3200 : 5010;
    const port = Number(process.env.AFTR_BACKEND_PORT ?? defaultPort);
    if (!Number.isInteger(port) || port < 1 || port > 65535)
        throw new Error("Set a valid AFTR_BACKEND_PORT.");
    const prefix = process.env.AFTR_API_PREFIX;
    if (prefix && prefix !== "dev" && prefix !== "prod")
        throw new Error("Set AFTR_API_PREFIX to dev or prod.");
    return { port, prefix };
}
//# sourceMappingURL=server.config.js.map