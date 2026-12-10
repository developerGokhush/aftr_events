// Build first, then run: node tests/smoke-reminders.mjs
// All database, storage, and SMTP traffic goes to disposable local fixtures.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createServer as createTLSServer } from "node:tls";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const temp = mkdtempSync(join(tmpdir(), "aftr-reminder-smoke-"));
const key = "local-test-admin-key-not-for-production";
const cronKey = "local-test-cron-key-not-for-production";
const eventId = "11111111-1111-4111-8111-111111111111";
const bookings = [
  { id: "22222222-2222-4222-8222-222222222222", user_name: "Asha", user_email: "guest@example.test", tickets: [{ name: "Entry", quantity: 1 }] },
  { id: "33333333-3333-4333-8333-333333333333", user_name: "Dev", user_email: "guest@example.test", tickets: [{ name: "Entry", quantity: 2 }] },
];
const event = { id: eventId, name: "AFTR Morning Run", date: "6 Dec, Sunday", time: "07:00 AM", venue: "True Black", location: "https://maps.example.test/venue" };
const assets = [], campaigns = [], deliveries = [], mail = [];
const files = new Map();
let lastRun = new Date().toISOString();
const listen = server => new Promise(resolve => server.listen(0, "127.0.0.1", () => resolve(server.address().port)));
const close = server => new Promise(resolve => { server.closeAllConnections?.(); server.close(resolve); });
let child, dbServer, smtpServer, browser;

try {
  const cert = join(temp, "cert.pem"), privateKey = join(temp, "key.pem");
  const generated = spawnSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", privateKey, "-out", cert, "-days", "1", "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost,IP:127.0.0.1"], { encoding: "utf8" });
  assert.equal(generated.status, 0, generated.stderr);
  smtpServer = createTLSServer({ key: readFileSync(privateKey), cert: readFileSync(cert) }, socket => {
    socket.setEncoding("utf8"); socket.write("220 localhost test SMTP\r\n");
    let buffer = "", receiving = false;
    socket.on("data", data => {
      buffer += data;
      while (buffer.includes("\r\n")) {
        if (receiving) {
          const end = buffer.indexOf("\r\n.\r\n");
          if (end === -1) return;
          mail.push(buffer.slice(0, end)); buffer = buffer.slice(end + 5); receiving = false;
          socket.write("250 Message accepted locally\r\n"); continue;
        }
        const end = buffer.indexOf("\r\n"), line = buffer.slice(0, end); buffer = buffer.slice(end + 2);
        if (line.startsWith("EHLO")) socket.write("250-localhost\r\n250 AUTH PLAIN\r\n");
        else if (line.startsWith("AUTH")) socket.write("235 Authentication successful\r\n");
        else if (line.startsWith("DATA")) { receiving = true; socket.write("354 End with a dot\r\n"); }
        else if (line.startsWith("QUIT")) { socket.end("221 Bye\r\n"); return; }
        else socket.write("250 OK\r\n");
      }
    });
    socket.on("error", () => {});
  });
  const smtpPort = await listen(smtpServer);
  dbServer = createServer(async (request, response) => {
    const url = new URL(request.url, "http://localhost");
    const chunks = []; for await (const chunk of request) chunks.push(chunk);
    const raw = Buffer.concat(chunks);
    const body = request.headers["content-type"]?.includes("application/json") && raw.length ? JSON.parse(raw) : null;
    let result = [], status = 200;
    const table = url.pathname.split("/").at(-1);
    const campaignFilter = url.searchParams.get("campaign_id")?.replace(/^eq\./, "");
    if (url.pathname.includes("/rpc/")) {
      if (table === "queue_email_reminder") {
        let campaign = campaigns.find(row => row.id === body.campaign_id);
        if (!campaign) {
          campaign = { id: body.campaign_id, event_id: body.selected_event, fingerprint: body.content_fingerprint, subject_template: body.subject_template, scheduled_at: body.send_at, status: "queued", total_count: body.messages.length };
          campaigns.unshift(campaign);
          deliveries.push(...body.messages.map(message => ({ ...message, id: randomUUID(), campaign_id: campaign.id, status: "pending", text_body: message.text })));
        }
        result = campaign.id;
      } else if (table === "claim_email_reminder") {
        lastRun = new Date().toISOString();
        const job = deliveries.find(row => row.status === "pending" && campaigns.some(c => c.id === row.campaign_id && c.status === "queued" && new Date(c.scheduled_at) <= new Date()));
        if (job) { job.status = "sending"; job.lease_token = randomUUID(); result = [job]; }
      } else if (table === "finish_email_reminder") {
        const job = deliveries.find(row => row.id === body.delivery_id); job.status = body.delivery_status; job.error = body.delivery_error;
        if (job.status === "sent") job.sent_at = new Date().toISOString();
        const campaign = campaigns.find(row => row.id === job.campaign_id);
        if (!deliveries.some(row => row.campaign_id === campaign.id && ["pending", "sending"].includes(row.status))) campaign.status = deliveries.some(row => row.campaign_id === campaign.id && ["failed", "uncertain"].includes(row.status)) ? "completed_with_errors" : "completed";
        result = null;
      } else if (table === "cancel_email_reminder") {
        campaigns.find(row => row.id === body.selected_campaign).status = "cancelled";
        deliveries.filter(row => row.campaign_id === body.selected_campaign && row.status === "pending").forEach(row => { row.status = "cancelled"; });
        result = null;
      }
    } else if (url.pathname.includes("/rest/v1/")) {
      if (table === "events") result = request.headers.accept?.includes("vnd.pgrst.object") ? event : [event];
      else if (table === "bookings") result = bookings;
      else if (table === "email_reminder_worker_state") result = [{ last_run: lastRun }];
      else if (table === "email_reminder_campaigns") result = url.searchParams.has("id") ? campaigns.filter(row => row.id === url.searchParams.get("id").replace(/^eq\./, "")) : campaigns;
      else if (table === "email_reminder_deliveries") result = deliveries.filter(row => !campaignFilter || row.campaign_id === campaignFilter);
      else if (table === "email_reminder_assets") {
        if (request.method === "POST") { assets.push(body); result = null; status = 201; }
        else result = assets.filter(asset => url.searchParams.get("id")?.includes(asset.id));
      }
    } else if (url.pathname.includes("/object/sign/")) result = { signedURL: `/object/reminder-assets/${url.pathname.split("/reminder-assets/")[1]}` };
    else if (url.pathname.includes("/object/reminder-assets/")) {
      const path = decodeURIComponent(url.pathname.split("/object/reminder-assets/")[1]);
      if (request.method === "POST") { files.set(path, raw); result = { Key: `reminder-assets/${path}` }; }
      else { response.writeHead(200, { "Content-Type": assets.find(asset => asset.path === path)?.mime || "application/octet-stream" }); response.end(files.get(path)); return; }
    }
    response.writeHead(status, { "Content-Type": "application/json" }); response.end(JSON.stringify(result));
  });
  const dbPort = await listen(dbServer);
  const appPort = Number(process.env.REMINDER_TEST_PORT || 3013), origin = `http://localhost:${appPort}`;
  let output = "";
  child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--port", String(appPort)], { cwd: process.cwd(), env: { ...process.env, SUPABASE_URL: `http://127.0.0.1:${dbPort}`, SUPABASE_SERVICE_ROLE_KEY: "test-service-role", REMINDER_ADMIN_KEY: key, REMINDER_CRON_SECRET: cronKey, REMINDER_APP_URL: origin, SMTP_HOST: "127.0.0.1", SMTP_PORT: String(smtpPort), SMTP_SECURE: "true", SMTP_EMAIL: "reminders@example.test", SMTP_PASSWORD: "local-only", NODE_EXTRA_CA_CERTS: cert }, stdio: ["ignore", "pipe", "pipe"] });
  child.stdout.on("data", chunk => { output += chunk; }); child.stderr.on("data", chunk => { output += chunk; });
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) throw new Error(output);
    try { const response = await fetch(`${origin}/api/reminders`); if (response.status === 401) break; } catch {}
    await new Promise(resolve => setTimeout(resolve, 250));
    if (i === 119) throw new Error(`Next.js failed to start: ${output}`);
  }
  const call = async (body, path = "/api/reminders", secret = key, extraHeaders = {}) => {
    const response = await fetch(origin + path, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${secret}`, ...(body && !(body instanceof FormData) ? { "Content-Type": "application/json" } : {}), ...extraHeaders }, ...(body ? { body: body instanceof FormData ? body : JSON.stringify(body) } : {}) });
    const data = await response.json(); return { status: response.status, data };
  };
  assert.equal((await call(null, "/api/reminders", "wrong")).status, 401);
  assert.equal((await call(null, "/api/reminders/process", key)).status, 401);
  assert.equal((await call({ action: "process" }, "/api/reminders", key, { Origin: "https://evil.example" })).status, 403);
  assert.equal((await call()).data.events.length, 1);
  const pageResponse = await fetch(origin + "/send-reminders"); assert.match(pageResponse.headers.get("x-robots-tag"), /noindex/); assert.match(await pageResponse.text(), /noindex/);
  assert.match(await (await fetch(origin + "/robots.txt")).text(), /Disallow: \/send-reminders/);
  const draft = { eventId, includeBookings: true, manualRecipients: "New Guest <new@example.test>", subject: "{{name}}: {{event_name}}", body: "Hi {{name}}, **{{event_name}}** at {{time}} in {{venue}}.", assetIds: [] };
  const preview = await call({ action: "preview", draft });
  assert.equal(preview.data.count, 3); assert.equal(preview.data.sample.subject, "Asha: AFTR Morning Run"); assert.equal(mail.length, 0);
  const missing = await call({ action: "preview", draft: { ...draft, body: "Booking {{booking_id}}" } }); assert.equal(missing.data.issues.length, 1);
  const upload = new FormData(); upload.set("file", new File([Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6WWQAAAAASUVORK5CYII=", "base64")], "venue.png", { type: "image/png" }));
  const uploaded = await call(upload, "/api/reminders/assets"); assert.equal(uploaded.status, 200, JSON.stringify(uploaded.data));
  draft.assetIds = [uploaded.data.id]; draft.body += `\n![Venue](attachment:${uploaded.data.id})`;
  assert.match((await call({ action: "preview", draft })).data.sample.html, /object\/reminder-assets/);
  const tested = await call({ action: "test", draft, testEmail: "test-only@example.test" }); assert.equal(tested.status, 200, JSON.stringify(tested.data));
  assert.equal(mail.length, 1); assert.match(mail[0], /To: test-only@example.test/); assert.match(mail[0], /Content-ID:/);
  const id = randomUUID();
  assert.equal((await call({ action: "queue", draft, requestId: id })).status, 200);
  assert.equal((await call({ action: "queue", draft, requestId: id })).status, 200);
  assert.equal(deliveries.length, 3);
  assert.equal((await call({ action: "queue", draft: { ...draft, subject: "Different content" }, requestId: id })).status, 400);
  const processed = await call(null, "/api/reminders/process", cronKey); assert.equal(processed.data.processed, 3, JSON.stringify(processed));
  assert.equal(mail.length, 4); assert.equal(campaigns[0].status, "completed");
  for (const name of ["Asha", "Dev", "New Guest"]) assert.ok(mail.slice(1).some(message => message.includes(`Subject: ${name}: AFTR Morning Run`)));
  assert.equal((await call(null, "/api/reminders/process", cronKey)).data.processed, 0);
  const scheduledId = randomUUID();
  assert.equal((await call({ action: "queue", draft, requestId: scheduledId, scheduledAt: new Date(Date.now() + 3600000).toISOString() })).status, 200);
  assert.equal((await call(null, "/api/reminders/process", cronKey)).data.processed, 0);
  await call({ action: "cancel", campaignId: scheduledId }); assert.equal(campaigns.find(c => c.id === scheduledId).status, "cancelled");
  const dueId = randomUUID();
  assert.equal((await call({ action: "queue", draft, requestId: dueId, scheduledAt: new Date(Date.now() + 3600000).toISOString() })).status, 200);
  campaigns.find(c => c.id === dueId).scheduled_at = new Date(Date.now() - 60000).toISOString();
  assert.equal((await call(null, "/api/reminders/process", cronKey)).data.processed, 3);
  assert.equal(mail.length, 7, "Due scheduled mail must send without a browser");
  lastRun = new Date(Date.now() - 3600000).toISOString(); assert.equal((await call({ action: "queue", draft, requestId: randomUUID() })).status, 400); lastRun = new Date().toISOString();
  const invalidUpload = new FormData(); invalidUpload.set("file", new File(["alert(1)"], "script.html", { type: "text/html" })); assert.equal((await call(invalidUpload, "/api/reminders/assets")).status, 400);
  if (process.env.PLAYWRIGHT_MODULE) {
    const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const page = await browser.newPage(); const errors = []; page.on("pageerror", error => errors.push(error.message));
    await page.goto(origin + "/send-reminders"); await page.getByLabel("Admin key", { exact: true }).fill(key); await page.getByRole("button", { name: "Unlock", exact: true }).click();
    await page.getByLabel("Event", { exact: true }).selectOption(eventId);
    await page.getByLabel("Additional recipients", { exact: true }).fill("New Guest <new@example.test>");
    await page.getByRole("tab", { name: "Preview", exact: true }).click(); await page.getByText("Reminder: AFTR Morning Run", { exact: true }).waitFor();
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 900 }); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      await page.screenshot({ path: `/tmp/aftr-reminders-${width}.png`, fullPage: true });
    }
    await page.getByRole("tab", { name: "Compose", exact: true }).click();
    await page.locator('input[type="file"]').setInputFiles({ name: "inline-map.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6WWQAAAAASUVORK5CYII=", "base64") });
    await page.getByRole("button", { name: "Insert inline-map.png into body", exact: true }).click();
    assert.match(await page.getByLabel("Body", { exact: true }).inputValue(), /attachment:/);
    await page.getByLabel("Subject", { exact: true }).fill("Reminder for ");
    await page.getByLabel("Subject", { exact: true }).focus(); await page.getByLabel("Subject", { exact: true }).press("End");
    await page.getByLabel("Personalization field", { exact: true }).selectOption("name");
    await page.getByRole("button", { name: "Insert field", exact: true }).click(); assert.equal(await page.getByLabel("Subject", { exact: true }).inputValue(), "Reminder for {{name}}");
    await page.getByRole("button", { name: "Schedule", exact: true }).click(); await page.getByLabel(/Send at/).fill("2030-12-05T09:30");
    await page.getByRole("button", { name: "Review & Schedule", exact: true }).click(); await page.getByRole("dialog", { name: "Confirm reminder" }).waitFor();
    assert.equal(mail.length, 7, "Review must not send email");
    assert.deepEqual(errors, []); await browser.close(); browser = null;
  }
  console.log("Reminder smoke checks passed: authorization, noindex, previews, missing fields, inline attachments, local-only SMTP, duplicate requests, scheduling, cancellation, worker health, and optional desktop/mobile UI.");
} finally {
  if (browser) await browser.close();
  if (child && child.exitCode === null) { child.kill("SIGTERM"); await new Promise(resolve => child.once("exit", resolve)); }
  if (dbServer) await close(dbServer);
  if (smtpServer) await close(smtpServer);
  rmSync(temp, { recursive: true, force: true });
}
