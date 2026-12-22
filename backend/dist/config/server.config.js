"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.serverConfig = serverConfig;
const internal_request_guard_1 = require("../common/guards/internal-request.guard");
const origin_config_1 = require("./origin.config");
function serverConfig() {
    (0, internal_request_guard_1.requireSecret)("AFTR_INTERNAL_SECRET");
    const allowedOrigins = (0, origin_config_1.allowedOriginsConfig)();
    const defaultPort = process.env.NODE_ENV === "production" ? 3200 : 5010;
    const port = Number(process.env.AFTR_BACKEND_PORT ?? defaultPort);
    if (!Number.isInteger(port) || port < 1 || port > 65535)
        throw new Error("Set a valid AFTR_BACKEND_PORT.");
    const prefix = process.env.AFTR_API_PREFIX;
    if (prefix && prefix !== "dev" && prefix !== "prod")
        throw new Error("Set AFTR_API_PREFIX to dev or prod.");
    return { port, prefix, allowedOrigins };
}
//# sourceMappingURL=server.config.js.map