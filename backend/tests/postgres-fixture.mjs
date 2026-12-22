import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { createServer } from "node:net";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { Client } = createRequire(new URL("../package.json", import.meta.url))("pg");

export async function unusedPort() {
  const socket = createServer();
  await new Promise(resolve => socket.listen(0, "127.0.0.1", resolve));
  const { port } = socket.address();
  await new Promise(resolve => socket.close(resolve));
  return port;
}

export async function postgresFixture(directory) {
  const bindir = process.env.AFTR_TEST_PG_BIN || spawnSync("pg_config", ["--bindir"], { encoding: "utf8" }).stdout?.trim();
  if (!bindir) throw new Error("Set AFTR_TEST_PG_BIN to a PostgreSQL installation containing initdb and pg_ctl.");
  const data = join(directory, "postgres");
  const port = await unusedPort();
  const password = randomBytes(24).toString("hex");
  function run(name, args, input) {
    const result = spawnSync(join(bindir, name), args, { encoding: "utf8", input });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`${name} failed:\n${result.stderr}\n${result.stdout}`);
    return result.stdout;
  }
  run("initdb", ["-D", data, "-U", "postgres", "--auth-local=trust", "--auth-host=scram-sha-256"]);
  run("pg_ctl", ["-D", data, "-l", join(directory, "postgres.log"), "-o", `-h 127.0.0.1 -p ${port} -k ${directory}`, "-w", "start"]);
  const stop = () => run("pg_ctl", ["-D", data, "-m", "fast", "-w", "stop"]);
  try {
    const owner = ["-X", "-h", directory, "-p", String(port), "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1"];
    run("psql", owner, `
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE service_role LOGIN BYPASSRLS PASSWORD '${password}';
      CREATE SCHEMA auth;
      CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, email_confirmed_at timestamptz, created_at timestamptz, last_sign_in_at timestamptz);
      CREATE SCHEMA storage;
      CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean, file_size_limit bigint);
    `);
    for (const migration of ["schema.sql", ...[
      "aftr-event-editor", "aftr-platform", "aftr-enquiry-source", "aftr-checkout-coupons",
      "aftr-dining-reservations", "aftr-first-party-auth", "aftr-customer-profile", "reminder-emails", "aftr-read-performance",
      "aftr-checkout-orders", "aftr-checkout-cart", "aftr-newsletter-consent", "aftr-event-terms-acceptance",
    ].map(name => `migrations/${name}.sql`)]) {
      const file = fileURLToPath(new URL(`../database/${migration}`, import.meta.url));
      run("psql", [...owner, "-f", file]);
    }
    return {
      env: { DB_HOST: "127.0.0.1", DB_PORT: String(port), DB_NAME: "postgres", DB_USER: "service_role", DB_PASSWORD: password },
      runAsOwner(sql) { run("psql", owner, sql); },
      async connect() {
        const client = new Client({ host: "127.0.0.1", port, database: "postgres", user: "service_role", password });
        await client.connect();
        return client;
      },
      stop,
    };
  } catch (error) {
    stop();
    throw error;
  }
}
