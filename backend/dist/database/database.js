"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.aftrDb = aftrDb;
exports.postgresPool = postgresPool;
exports.closeDatabase = closeDatabase;
const pg_1 = require("pg");
const database_config_1 = require("../config/database.config");
const postgres_query_1 = require("./postgres.query");
let pool;
let database;
function connect() {
    const connection = new pg_1.Pool((0, database_config_1.databaseConfig)());
    connection.on("error", (error) => {
        console.error("AFTR PostgreSQL idle connection:", error.code ?? "connection failed");
    });
    return connection;
}
function aftrDb() {
    return database ??= (0, postgres_query_1.createAftrPostgres)(postgresPool());
}
function postgresPool() {
    return pool ??= connect();
}
async function closeDatabase() {
    const connection = pool;
    pool = undefined;
    database = undefined;
    await connection?.end();
}
//# sourceMappingURL=database.js.map