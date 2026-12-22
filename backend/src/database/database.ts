import { Pool } from "pg";
import { databaseConfig } from "../config/database.config";
import { createAftrPostgres } from "./postgres.query";

let pool: Pool | undefined;
let database: ReturnType<typeof createAftrPostgres> | undefined;

function connect() {
  const connection = new Pool(databaseConfig());
  connection.on("error", (error: NodeJS.ErrnoException) => {
    console.error("AFTR PostgreSQL idle connection:", error.code ?? "connection failed");
  });
  return connection;
}

export function aftrDb() {
  return database ??= createAftrPostgres(postgresPool());
}

export function postgresPool() {
  return pool ??= connect();
}

export async function closeDatabase() {
  const connection = pool;
  pool = undefined;
  database = undefined;
  await connection?.end();
}
