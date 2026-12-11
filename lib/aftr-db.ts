import "server-only";
import { PostgrestClient } from "@supabase/postgrest-js";
import { createAftrPostgres } from "./aftr-postgres";

let client: Pick<PostgrestClient, "from" | "rpc"> | undefined;

export function aftrDb() {
  if (client) return client;

  if (process.env.DB_HOST || process.env.DB_PORT || process.env.DB_NAME || process.env.DB_USER ||
      process.env.DB_PASSWORD || process.env.DB_POOL_MAX) {
    client = createAftrPostgres();
    return client;
  }

  const privateUrl = process.env.AFTR_DATABASE_API_URL;
  const token = process.env.AFTR_DATABASE_API_TOKEN;
  if (privateUrl || token) {
    if (!privateUrl || !token) throw new Error("Both AFTR database gateway settings are required.");
    client = new PostgrestClient(privateUrl, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: 14_000,
    });
    return client;
  }

  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("AFTR database credentials are missing.");
  client = new PostgrestClient(new URL("/rest/v1", url).href, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
    timeout: 14_000,
  });
  return client;
}
