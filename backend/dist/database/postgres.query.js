"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAftrPostgres = createAftrPostgres;
const setReturningFunctions = new Set([
    "aftr_account_bookings",
    "aftr_admin_customers",
    "aftr_record_booking",
    "claim_email_reminder",
]);
function identifier(name) {
    if (!/^[a-z_][a-z_0-9]*$/i.test(name))
        throw new Error("Invalid PostgreSQL identifier.");
    return `"${name}"`;
}
// The two nested reads use the same foreign keys as their PostgREST equivalents.
const relations = {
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
function column(name) {
    const parts = name.includes(".") ? name.split(".") : ["row", name];
    if (parts.length !== 2)
        throw new Error("Invalid PostgreSQL column.");
    return parts.map(identifier).join(".");
}
class Query {
    pool;
    name;
    args;
    operation = "read";
    selected;
    values = {};
    params = [];
    filters = [];
    orders = [];
    exact = false;
    head = false;
    offset = 0;
    pageSize;
    cardinality = "many";
    constructor(pool, name, args) {
        this.pool = pool;
        this.name = name;
        this.args = args;
    }
    select(columns = "*", options) {
        this.selected = columns;
        this.exact = options?.count === "exact";
        this.head = options?.head ?? false;
        return this;
    }
    bind(value) {
        this.params.push(value);
        return `$${this.params.length}`;
    }
    compare(key, operator, value) {
        this.filters.push(`${column(key)} ${operator} ${this.bind(value)}`);
        return this;
    }
    eq(key, value) { return this.compare(key, "=", value); }
    neq(key, value) { return this.compare(key, "<>", value); }
    gt(key, value) { return this.compare(key, ">", value); }
    ilike(key, value) { return this.compare(key, "ILIKE", value); }
    in(key, values) {
        this.filters.push(`${column(key)} = ANY(${this.bind(values)})`);
        return this;
    }
    is(key, value) { return this.nullableFilter(key, value); }
    not(key, operator, value) {
        if (operator !== "is")
            throw new Error("Unsupported AFTR PostgreSQL filter.");
        return this.nullableFilter(key, value, true);
    }
    nullableFilter(key, value, negate = false) {
        const operand = value === null ? "NULL" : value ? "TRUE" : "FALSE";
        this.filters.push(`${column(key)} IS ${negate ? "NOT " : ""}${operand}`);
        return this;
    }
    order(key, { ascending = true, nullsFirst = !ascending } = {}) {
        this.orders.push(`${column(key)} ${ascending ? "ASC" : "DESC"} NULLS ${nullsFirst ? "FIRST" : "LAST"}`);
        return this;
    }
    limit(size) { this.pageSize = size; return this; }
    range(first, last) {
        this.offset = first;
        return this.limit(last - first + 1);
    }
    single() { this.cardinality = "one"; return this; }
    maybeSingle() { this.cardinality = "optional"; return this; }
    returns() { return this; }
    overrideTypes() { return this; }
    insert(values) { this.operation = "insert"; this.values = values; return this; }
    update(values) { this.operation = "update"; this.values = values; return this; }
    upsert(values) { this.operation = "upsert"; this.values = values; return this; }
    delete() { this.operation = "delete"; return this; }
    async execute() {
        const source = `public.${identifier(this.name)}`;
        const where = this.filters.length ? ` WHERE ${this.filters.join(" AND ")}` : "";
        const columns = (this.selected ?? "*").split(/,(?![^()]*\))/).map(item => item.trim());
        let joins = "";
        const projection = columns.map(item => {
            if (item === "*")
                return '"row".*';
            const relation = relations[`${this.name}:${item}`];
            if (!relation)
                return column(item);
            joins += relation.joins;
            return relation.sql;
        }).join(", ");
        let data;
        let count = null;
        if (this.operation !== "read") {
            const entries = Object.entries(this.values);
            const output = this.selected ? ` RETURNING ${projection}` : "";
            let statement;
            if (this.operation === "delete") {
                statement = `DELETE FROM ${source} AS "row"${where}`;
            }
            else if (this.operation === "update") {
                const assignments = entries.map(([key, value]) => `${identifier(key)} = ${this.bind(value)}`);
                statement = `UPDATE ${source} AS "row" SET ${assignments.join(", ")}${where}`;
            }
            else {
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
        }
        else {
            const fnArgs = this.args && Object.entries(this.args).map(([key, value]) => `${identifier(key)} => ${this.bind(Array.isArray(value) ? JSON.stringify(value) : value)}`).join(", ");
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
                const { rows } = await this.pool.query(`WITH page AS (SELECT ${projection}${from}${order}${limit}${offset})
          SELECT (SELECT count(*)${from}) AS total, (SELECT jsonb_agg(page) FROM page) AS data`, this.params);
                data = rows[0].data ?? [];
                count = Number(rows[0].total);
            }
            else {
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
    result;
    then(fulfilled, rejected) {
        this.result ??= this.execute().catch((error) => ({
            data: null, count: null, error: { code: error.code ?? "AFTR_DB", message: error.message ?? "PostgreSQL query failed." },
        }));
        return this.result.then(fulfilled, rejected);
    }
}
function createAftrPostgres(pool) {
    return {
        from: (name) => new Query(pool, name),
        rpc: (name, args = {}) => new Query(pool, name, args),
    };
}
//# sourceMappingURL=postgres.query.js.map