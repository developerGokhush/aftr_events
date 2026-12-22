"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const core_1 = require("@nestjs/core");
const express_1 = require("express");
const helmet_1 = __importDefault(require("helmet"));
const app_module_1 = require("./app.module");
const origin_config_1 = require("./config/origin.config");
const server_config_1 = require("./config/server.config");
async function bootstrap() {
    const app = await core_1.NestFactory.create(app_module_1.AppModule, { bodyParser: false, logger: ["error", "warn", "log"] });
    const { port, prefix, allowedOrigins } = (0, server_config_1.serverConfig)();
    if (prefix)
        app.setGlobalPrefix(prefix);
    app.getHttpAdapter().getInstance().disable("x-powered-by");
    app.use((0, helmet_1.default)());
    app.use((_req, res, next) => {
        res.setHeader("Cache-Control", "private, no-store");
        res.setHeader("X-Robots-Tag", "noindex, nofollow");
        next();
    });
    app.use((0, origin_config_1.createOriginMiddleware)(allowedOrigins));
    app.use((0, express_1.raw)({ type: () => true, limit: "4mb", inflate: false }));
    app.enableShutdownHooks();
    await app.listen(port, "127.0.0.1");
    const server = app.getHttpServer();
    server.headersTimeout = 10_000;
    server.requestTimeout = 60_000;
}
bootstrap().catch((error) => {
    console.error(error instanceof Error ? error.message : "AFTR backend startup failed.");
    process.exitCode = 1;
});
//# sourceMappingURL=main.js.map