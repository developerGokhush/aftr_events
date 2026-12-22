"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.databaseConfig = databaseConfig;
const node_fs_1 = require("node:fs");
function positiveInteger(value, name, max) {
    const number = Number(value);
    if (!/^\d+$/.test(value) || number < 1 || number > max) {
        throw new Error(`Set ${name} to an integer from 1 to ${max}.`);
    }
    return number;
}
function databaseConfig() {
    const { DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, DB_POOL_MAX, DB_SSL, DB_SSL_CA_FILE } = process.env;
    if (!DB_HOST || !DB_NAME || !DB_USER || !DB_PASSWORD) {
        throw new Error("Set DB_HOST, DB_NAME, DB_USER and DB_PASSWORD for AFTR PostgreSQL.");
    }
    if (DB_SSL != null && DB_SSL !== "true" && DB_SSL !== "false") {
        throw new Error("Set DB_SSL to true or false.");
    }
    if (DB_SSL_CA_FILE && DB_SSL !== "true") {
        throw new Error("Set DB_SSL=true when configuring DB_SSL_CA_FILE.");
    }
    return {
        host: DB_HOST,
        port: positiveInteger(DB_PORT ?? "5432", "DB_PORT", 65535),
        database: DB_NAME,
        user: DB_USER,
        password: DB_PASSWORD,
        ssl: DB_SSL === "true" ? {
            rejectUnauthorized: true,
            ca: DB_SSL_CA_FILE ? (0, node_fs_1.readFileSync)(DB_SSL_CA_FILE, "utf8") : undefined,
        } : DB_SSL === "false" ? false : undefined,
        max: positiveInteger(DB_POOL_MAX ?? "8", "DB_POOL_MAX", 100),
        application_name: "aftr-web",
        options: "-c timezone=UTC",
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 5_000,
        statement_timeout: 12_000,
    };
}
//# sourceMappingURL=database.config.js.map