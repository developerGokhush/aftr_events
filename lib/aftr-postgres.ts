import "server-only";
import { Pool } from "pg";
import type { PostgrestClient } from "@supabase/postgrest-js";

type Values = Record<string, unknown>;
type Operation = "read" | "insert" | "update" | "upsert" | "delete";
type AftrQueries = Pick<PostgrestClient, "from" | "rpc">;

const setReturningFunctions = new Set([
  "aftr_account_bookings",
  "aftr_admin_customers",
  "aftr_record_booking",
  "claim_email_reminder",
]);

function identifier(name: string) {
  if (!/^[a-z_][a-z_0-9]*$/i.test(name)) throw new Error("Invalid PostgreSQL identifier.");
  return `"${name}"`;
}

function positiveInteger(value: string, name: string, max: number) {
  const number = Number(value);
  if (!/^\d+$/.test(value) || number < 1 || number > max) {
    throw new Error(`Set ${name} to an integer from 1 to ${max}.`);
  }
  return number;
}

// The two nested reads use the same foreign keys as their PostgREST equivalents.
const relations: Record<string, { sql: string; joins: string }> = {
  "aftr_customer_sessions:customer:aftr_customers!inner(id,email)": {
    sql: 'jsonb_build_object(\'id\', "customer"."id", \'email\', "customer"."email") AS "customer"',
    joins: ' JOIN public."aftr_customers" AS "customer" ON "customer"."id" = "row"."customer_id"',
  },
  "bookings:events(name,date,time,venue,location,image_urls,terms_conditions)": {
    sql: `CASE WHEN "events"."id" IS NOT NULL THEN jsonb_build_object(
      'name', "events"."name", 'date', "events"."date", 'time', "events"."time",
      'venue', "events"."venue", 'location', "events"."location", 'image_urls', "events"."image_urls",
      'terms_conditions', "events"."terms_conditions") END AS "events"`,
    joins: ' LEFT JOIN public."events" AS "events" ON "events"."id" = "row"."event_id"',
  },
};

function column(name: string) {
  const parts = name.includes(".") ? name.split(".") : ["row", name];
  if (parts.length !== 2) throw new Error("Invalid PostgreSQL column.");
  return parts.map(identifier).join(".");
}

class Query {
  private operation: Operation = "read";
  private selected?: string;
  private values: Values = {};
  private readonly params: unknown[] = [];
  private readonly filters: string[] = [];
  private readonly orders: string[] = [];
  private exact = false;
  private head = false;
  private offset = 0;
  private pageSize?: number;
  private cardinality: "many" | "optional" | "one" = "many";

  constructor(private readonly pool: Pool, private readonly name: string, private readonly args?: Values) {}

  select(columns = "*", options?: { count?: "exact"; head?: boolean }) {
    this.selected = columns;
    this.exact = options?.count === "exact";
    this.head = options?.head ?? false;
    return this;
  }

  private bind(value: unknown) {
    this.params.push(value);
    return `$${this.params.length}`;
  }

  private compare(key: string, operator: string, value: unknown) {
    this.filters.push(`${column(key)} ${operator} ${this.bind(value)}`);
    return this;
  }

  eq(key: string, value: unknown) { return this.compare(key, "=", value); }
  neq(key: string, value: unknown) { return this.compare(key, "<>", value); }
  gt(key: string, value: unknown) { return this.compare(key, ">", value); }
  in(key: string, values: unknown[]) {
    this.filters.push(`${column(key)} = ANY(${this.bind(values)})`);
    return this;
  }

  is(key: string, value: boolean | null) { return this.nullableFilter(key, value); }
  not(key: string, operator: string, value: boolean | null) {
    if (operator !== "is") throw new Error("Unsupported AFTR PostgreSQL filter.");
    return this.nullableFilter(key, value, true);
  }

  private nullableFilter(key: string, value: boolean | null, negate = false) {
    const operand = value === null ? "NULL" : value ? "TRUE" : "FALSE";
    this.filters.push(`${column(key)} IS ${negate ? "NOT " : ""}${operand}`);
    return this;
  }

  order(key: string, { ascending = true, nullsFirst = !ascending }: { ascending?: boolean; nullsFirst?: boolean } = {}) {
    this.orders.push(`${column(key)} ${ascending ? "ASC" : "DESC"} NULLS ${nullsFirst ? "FIRST" : "LAST"}`);
    return this;
  }

  limit(size: number) { this.pageSize = size; return this; }
  range(first: number, last: number) {
    this.offset = first;
    return this.limit(last - first + 1);
  }

  single() { this.cardinality = "one"; return this; }
  maybeSingle() { this.cardinality = "optional"; return this; }
  returns() { return this; }
  overrideTypes() { return this; }

  insert(values: Values) { this.operation = "insert"; this.values = values; return this; }
  update(values: Values) { this.operation = "update"; this.values = values; return this; }
  upsert(values: Values) { this.operation = "upsert"; this.values = values; return this; }
  delete() { this.operation = "delete"; return this; }

  private async execute() {
    const source = `public.${identifier(this.name)}`;
    const where = this.filters.length ? ` WHERE ${this.filters.join(" AND ")}` : "";
    const columns = (this.selected ?? "*").split(/,(?![^()]*\))/).map(item => item.trim());
    let joins = "";
    const projection = columns.map(item => {
      if (item === "*") return '"row".*';
      const relation = relations[`${this.name}:${item}`];
      if (!relation) return column(item);
      joins += relation.joins;
      return relation.sql;
    }).join(", ");

    let data: unknown;
    let count: number | null = null;
    if (this.operation !== "read") {
      const entries = Object.entries(this.values);
      const output = this.selected ? ` RETURNING ${projection}` : "";
      let statement: string;
      if (this.operation === "delete") {
        statement = `DELETE FROM ${source} AS "row"${where}`;
      } else if (this.operation === "update") {
        const assignments = entries.map(([key, value]) => `${identifier(key)} = ${this.bind(value)}`);
        statement = `UPDATE ${source} AS "row" SET ${assignments.join(", ")}${where}`;
      } else {
        const keys = entries.map(([key]) => identifier(key));
        const placeholders = entries.map(([, value]) => this.bind(value));
        statement = `INSERT INTO ${source} AS "row" (${keys.join(", ")}) VALUES (${placeholders.join(", ")})`;
        if (this.operation === "upsert") {
          const assignments = keys.filter(key => key !== '"id"').map(key => `${key} = EXCLUDED.${key}`);
          statement += ` ON CONFLICT ("id") DO UPDATE SET ${assignments.join(", ")}`;
        }
      }
      const query = this.selected ? `WITH changed AS (${statement}${output}) SELECT to_jsonb(changed) AS value FROM changed` : statement;
      const result = await this.pool.query(query, this.params);
      data = this.selected ? result.rows.map(row => row.value) : null;
    } else {
      const fnArgs = this.args && Object.entries(this.args).map(([key, value]) =>
        `${identifier(key)} => ${this.bind(Array.isArray(value) ? JSON.stringify(value) : value)}`).join(", ");
      const fnCall = this.args ? `${source}(${fnArgs})` : null;
      if (fnCall && !setReturningFunctions.has(this.name)) {
        const { rows } = await this.pool.query(`SELECT to_jsonb(${fnCall}) AS value`, this.params);
        return { data: rows[0].value, count, error: null };
      }

      const from = ` FROM ${fnCall ?? source} AS "row"${joins}${where}`;
      if (this.head) {
        const { rows } = await this.pool.query(`SELECT count(*) AS total${from}`, this.params);
        return { data: null, count: Number(rows[0].total), error: null };
      }

      const order = this.orders.length ? ` ORDER BY ${this.orders.join(", ")}` : "";
      const limit = this.pageSize === undefined ? "" : ` LIMIT ${this.bind(this.pageSize)}`;
      const offset = this.offset ? ` OFFSET ${this.bind(this.offset)}` : "";
      if (this.exact) {
        const { rows } = await this.pool.query(`WITH matched AS (SELECT "row".*${from}),
          page AS (SELECT ${projection} FROM matched AS "row"${order}${limit}${offset})
          SELECT (SELECT count(*) FROM matched) AS total, (SELECT jsonb_agg(page) FROM page) AS data`, this.params);
        data = rows[0].data ?? [];
        count = Number(rows[0].total);
      } else {
        const { rows } = await this.pool.query(`SELECT to_jsonb(result) AS value FROM
          (SELECT ${projection}${from}${order}${limit}${offset}) AS result`, this.params);
        data = rows.map(row => row.value);
      }
    }

    if (this.cardinality !== "many" && Array.isArray(data)) {
      if (data.length > 1 || (data.length === 0 && this.cardinality === "one")) {
        return { data: null, count: null, error: { code: "PGRST116", message: "Expected a single database row." } };
      }
      data = data[0] ?? null;
    }
    return { data, count, error: null };
  }

  private result?: ReturnType<Query["execute"]>;

  then<T, U>(
    fulfilled: (value: Awaited<ReturnType<Query["execute"]>>) => T,
    rejected?: (error: unknown) => U,
  ) {
    this.result ??= this.execute().catch((error: { code?: string; message?: string }) => ({
      data: null, count: null, error: { code: error.code ?? "AFTR_DB", message: error.message ?? "PostgreSQL query failed." },
    }));
    return this.result.then(fulfilled, rejected);
  }
}

function createPool() {
  const { DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, DB_POOL_MAX } = process.env;
  if (!DB_HOST || !DB_NAME || !DB_USER || !DB_PASSWORD) {
    throw new Error("Set DB_HOST, DB_NAME, DB_USER and DB_PASSWORD for AFTR PostgreSQL.");
  }
  const pool = new Pool({
    host: DB_HOST,
    port: positiveInteger(DB_PORT ?? "5432", "DB_PORT", 65535),
    database: DB_NAME,
    user: DB_USER,
    password: DB_PASSWORD,
    max: positiveInteger(DB_POOL_MAX ?? "8", "DB_POOL_MAX", 100),
    application_name: "aftr-web",
    options: "-c timezone=UTC",
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    statement_timeout: 12_000,
  });
  pool.on("error", (error: NodeJS.ErrnoException) => {
    console.error("AFTR PostgreSQL idle connection:", error.code ?? "connection failed");
  });
  return pool;
}

export function createAftrPostgres() {
  const processCache = globalThis as typeof globalThis & { aftrPostgresPool?: Pool };
  const pool = processCache.aftrPostgresPool ??= createPool();
  // Share the existing AFTR query contract with the hosted fallback.
  return {
    from: (name: string) => new Query(pool, name),
    rpc: (name: string, args: Values = {}) => new Query(pool, name, args),
  } as unknown as AftrQueries;
}
