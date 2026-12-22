// Build both applications first, then run pnpm test:integration in backend/.
// All database, storage, and SMTP traffic goes to disposable local fixtures.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createServer as createTLSServer } from "node:tls";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { postgresFixture, unusedPort } from "./postgres-fixture.mjs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const backendDir = fileURLToPath(new URL("../", import.meta.url));
const frontendDir = process.env.AFTR_FRONTEND_DIR
  ? resolve(process.env.AFTR_FRONTEND_DIR)
  : fileURLToPath(new URL("../../frontend/", import.meta.url));
const backendContracts = join(backendDir, "src/shared");
const frontendContracts = join(frontendDir, "src/shared");
for (const file of readdirSync(backendContracts, { recursive: true }).filter(file => file.endsWith(".ts"))) {
  assert.equal(readFileSync(join(frontendContracts, file), "utf8"), readFileSync(join(backendContracts, file), "utf8"), `Contract differs between apps: ${file}`);
}
const temp = mkdtempSync(join(tmpdir(), "aftr-reminder-smoke-"));
const key = "local-test-admin-key-not-for-production";
const cronKey = "local-test-cron-key-not-for-production";
const eventId = "11111111-1111-1111-1111-111111111111";
const bookings = [
  { id: "22222222-2222-4222-8222-222222222222", user_name: "Asha", user_email: "guest@example.test", tickets: [{ name: "Entry", quantity: 1 }] },
  { id: "33333333-3333-4333-8333-333333333333", user_name: "Dev", user_email: "guest@example.test", tickets: [{ name: "Entry", quantity: 2 }] },
];
const event = { id: eventId, name: "AFTR Morning Run", date: "6 Dec, Sunday", time: "07:00 AM", venue: "True Black", location: "https://maps.example.test/venue" };
const mail = [];
const files = new Map();
const listen = server => new Promise(resolve => server.listen(0, "127.0.0.1", () => resolve(server.address().port)));
const close = server => new Promise(resolve => { server.closeAllConnections?.(); server.close(resolve); });
let child, backend, fixture, database, storageServer, smtpServer, browser;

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
  fixture = await postgresFixture(temp);
  database = await fixture.connect();
  await database.query("UPDATE events SET name=$1, date=$2, time=$3, venue=$4, location=$5, starts_on=current_date+10, publication_status='published' WHERE id=$6", [event.name, event.date, event.time, event.venue, event.location, event.id]);
  for (const booking of bookings) {
    await database.query("INSERT INTO bookings (id,event_id,payment_id,user_name,user_email,user_phone,tickets) VALUES ($1,$2,$3,$4,$5,'', $6::jsonb)", [booking.id,event.id,`test-${booking.id}`,booking.user_name,booking.user_email,JSON.stringify(booking.tickets)]);
  }
  storageServer = createServer(async (request, response) => {
    const url = new URL(request.url, "http://localhost");
    const path = decodeURIComponent(url.pathname.split("/reminder-assets/")[1] ?? "");
    let result;
    if (url.pathname.includes("/object/sign/")) result = { signedURL: `/object/reminder-assets/${path}` };
    else if (request.method === "POST") {
      const chunks = []; for await (const chunk of request) chunks.push(chunk);
      files.set(path, Buffer.concat(chunks));
      result = { Key: `reminder-assets/${path}` };
    } else {
      response.writeHead(200, { "Content-Type": "image/png" });
      response.end(files.get(path));
      return;
    }
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify(result));
  });
  const storagePort = await listen(storageServer);
  const internalPort = await unusedPort();
  const appPort = await unusedPort();
  const origin = `http://127.0.0.1:${appPort}`;
  const internalOrigin = `http://127.0.0.1:${internalPort}/dev`;
  const internalSecret = "test-service-secret-with-over-32-characters";
  const adminPassword = "test-organizer-password-for-smoke";
  const gatewaySecret = "razorpay-test-fixture-key";
  const webhookSecret = "razorpay-test-fixture-webhook";
  const adminSecret = "test-session-secret-with-over-32-characters";
  const commonEnv = { PATH: process.env.PATH, NODE_ENV: "production", AFTR_PUBLIC_ORIGIN: origin, AFTR_INTERNAL_SECRET: internalSecret };
  let output = "";
  const launch = (cwd, args, settings) => {
    const processChild = spawn(process.execPath, args, { cwd, env: { ...commonEnv, ...settings }, stdio: ["ignore", "pipe", "pipe"] });
    processChild.stdout.on("data", chunk => { output += chunk; });
    processChild.stderr.on("data", chunk => { output += chunk; });
    return processChild;
  };
  backend = launch(backendDir, ["--import", "./tests/razorpay-fixture.mjs", "dist/main.js"], {
    ...fixture.env, AFTR_BACKEND_PORT: String(internalPort), AFTR_API_PREFIX: "dev",
    AFTR_OTP_PER_MINUTE: "120",
    RAZORPAY_KEY_ID: "rzp_test_fixture", RAZORPAY_KEY_SECRET: gatewaySecret, RAZORPAY_WEBHOOK_SECRET: webhookSecret,
    AFTR_ADMIN_PASSWORD: adminPassword, AFTR_ADMIN_SESSION_SECRET: adminSecret, AFTR_CUSTOMER_AUTH_SECRET: internalSecret,
    SUPABASE_URL: `http://127.0.0.1:${storagePort}`, SUPABASE_SERVICE_ROLE_KEY: "test-storage-service-key",
    REMINDER_ADMIN_KEY: key, REMINDER_CRON_SECRET: cronKey, REMINDER_APP_URL: origin,
    SMTP_HOST: "localhost", SMTP_PORT: String(smtpPort), SMTP_SECURE: "true", SMTP_EMAIL: "reminders@example.test",
    SMTP_PASSWORD: "local-only", NODE_EXTRA_CA_CERTS: cert,
  });
  child = launch(frontendDir, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(appPort)], {
    AFTR_BACKEND_URL: internalOrigin, AFTR_TRUST_LOCAL_PROXY: "1",
  });

  const signedHeaders = (path, method, body, cookie = "") => {
    const now = String(Date.now()), nonce = randomUUID(), contentType = body ? "application/json" : "";
    const hash = createHash("sha256").update(body ?? "").digest("hex");
    const ip = "127.0.0.1";
    const signature = createHmac("sha256",internalSecret)
      .update(JSON.stringify(["aftr-v1",method,`/dev${path}`,now,nonce,ip,cookie,"",contentType,hash])).digest("hex");
    return { "x-aftr-time": now, "x-aftr-nonce": nonce, "x-aftr-signature": signature, "x-aftr-client-ip": ip,
      ...(cookie && { Cookie: cookie }), ...(contentType && { "Content-Type": contentType }) };
  };
  const internalAction = async (name, entries, { cookie = "", args = [] } = {}) => {
    const path = `/internal/actions/${name}`;
    const body = JSON.stringify({ entries, args, previous: {} });
    const response = await fetch(internalOrigin + path, { method: "POST", headers: signedHeaders(path,"POST",body,cookie), body });
    assert.equal(response.status, 201, `Internal action ${name}: ${response.status}, ${output}`);
    return response.json();
  };
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null || backend.exitCode !== null) throw new Error(output);
    try { if ((await fetch(`${origin}/api/reminders`)).status === 401) break; } catch {}
    await new Promise(resolve => setTimeout(resolve, 250));
    if (i === 119) throw new Error(`AFTR services failed to start: ${output}`);
  }

  const healthPath = "/internal/health";
  assert.equal((await fetch(internalOrigin + healthPath)).status, 403);
  const healthHeader = signedHeaders(healthPath, "GET");
  assert.equal((await fetch(internalOrigin + healthPath, { headers: healthHeader })).status, 200);
  assert.equal((await fetch(internalOrigin + healthPath, { headers: healthHeader })).status, 403, "Signed request replay denied");
  const internalRead = (name, cookie = "") => {
    const path = `/internal/read/${name}`;
    return fetch(internalOrigin + path, { headers: signedHeaders(path, "GET", undefined, cookie) });
  };
  const actionPath = "/internal/actions/submit-enquiry";
  const signedPayload = JSON.stringify({ entries: [], args: [], previous: {} });
  assert.equal((await fetch(internalOrigin + actionPath, {
    method: "POST", headers: signedHeaders(actionPath, "POST", signedPayload), body: signedPayload + " ",
  })).status, 403, "Changes to signed request bodies are denied");
  const customersPath = "/internal/read/organizer-customers";
  assert.equal((await fetch(internalOrigin + customersPath, { headers: signedHeaders(customersPath, "GET") })).status, 403);
  const sent = await internalAction("organizer-sign-in", [["password", adminPassword]]);
  const adminCookie = `aftr-admin=${sent.cookies.find(cookie => cookie.name === "aftr-admin").value}`;
  assert.equal(sent.cookies.find(cookie => cookie.name === "aftr-admin").options.httpOnly, true);
  assert.equal((await fetch(internalOrigin + customersPath, { headers: signedHeaders(customersPath, "GET", undefined, adminCookie) })).status, 200);
  for (const name of ["organizer-overview", "organizer-events", `organizer-bookings?event=${eventId}`, "organizer-dining", "organizer-content?kind=cafe", "organizer-enquiries"]) {
    assert.equal((await internalRead(name)).status, 403, name);
    assert.equal((await internalRead(name, adminCookie)).status, 200, name);
  }
  assert.equal((await internalRead("site")).status, 200);
  assert.equal((await internalRead("site")).headers.get("x-aftr-cache"), "hit");
  const publicEvents = await internalRead("events?view=upcoming&limit=1");
  assert.equal((await publicEvents.json()).events.length, 1);
  assert.equal((await internalRead("events?view=upcoming&limit=1")).headers.get("x-aftr-cache"), "hit");
  const bookingMetrics = await (await internalRead(`organizer-bookings?event=${eventId}`, adminCookie)).json();
  assert.equal(bookingMetrics.total, 2);
  assert.deepEqual(bookingMetrics.metrics, { sold: 3, scannedTickets: 0 });
  const savedEvent = await internalAction("save-event", [["name", "Draft through the organizer API"], ["status", "draft"]], { cookie: adminCookie });
  assert.equal((await internalRead("events?view=upcoming&limit=1")).headers.get("x-aftr-cache"), "miss");
  const savedEventId = savedEvent.redirect?.match(/^\/admin\/events\/([a-f\d-]+)\?saved=1$/)?.[1];
  assert.ok(savedEventId, JSON.stringify(savedEvent));
  const savedDetails = await (await internalRead(`organizer-event?id=${savedEventId}`, adminCookie)).json();
  assert.equal(savedDetails[0].data.name, "Draft through the organizer API");
  const eventSearch = await (await internalRead("organizer-events?q=organizer+API", adminCookie)).json();
  assert.deepEqual(eventSearch.data.map(event => event.id), [savedEventId]);
  assert.equal((await (await internalRead(`event?id=${savedEventId}`)).json()).event, null);
  assert.equal((await internalRead(`organizer-event-preview?id=${savedEventId}`)).status, 403);
  assert.equal((await (await internalRead(`organizer-event-preview?id=${savedEventId}`, adminCookie)).json()).event.name, "Draft through the organizer API");
  const manageEvent = (id, edited, intent) => internalAction("manage-event-listing", [["id", id], ["edited_at", edited ?? ""], ["intent", intent]], { cookie: adminCookie });
  const readOrganizerEvent = async id => (await (await internalRead(`organizer-event?id=${id}`, adminCookie)).json())[0].data;
  assert.match((await manageEvent(savedEventId, savedDetails[0].data.edited_at, "publish")).data.error, /date, time and venue/);
  await database.query("UPDATE events SET starts_on=current_date+10, venue='Fixture venue', time='7 PM' WHERE id=$1", [savedEventId]);
  assert.match((await manageEvent(savedEventId, savedDetails[0].data.edited_at, "publish")).data.error, /listed ticket/);
  await database.query("INSERT INTO ticket_types(event_id,name,price) VALUES ($1,'Fixture tier',100)", [savedEventId]);
  assert.equal((await manageEvent(savedEventId, savedDetails[0].data.edited_at, "publish")).data.message, "Event published.");
  assert.equal((await (await internalRead(`event?id=${savedEventId}`)).json()).event.upcoming, true);
  assert.match((await manageEvent(savedEventId, savedDetails[0].data.edited_at, "archive")).data.error, /event changed/);
  assert.match((await manageEvent(savedEventId, (await readOrganizerEvent(savedEventId)).edited_at, "delete")).data.error, /Archive/);
  assert.equal((await manageEvent(savedEventId, (await readOrganizerEvent(savedEventId)).edited_at, "archive")).data.message, "Event archived.");
  assert.equal((await (await internalRead(`event?id=${savedEventId}`)).json()).event.upcoming, false);
  assert.equal((await manageEvent(savedEventId, (await readOrganizerEvent(savedEventId)).edited_at, "delete")).redirect, "/admin?tab=events&notice=deleted");
  assert.equal((await readOrganizerEvent(savedEventId)), null);
  assert.equal((await manageEvent(eventId, null, "archive")).data.message, "Event archived.");
  assert.match((await manageEvent(eventId, (await readOrganizerEvent(eventId)).edited_at, "delete")).data.error, /linked records/);
  assert.equal((await manageEvent(eventId, (await readOrganizerEvent(eventId)).edited_at, "publish")).data.message, "Event published.");

  const enquiry = [["kind", "General"], ["name", "Inbox Fixture"], ["email", "inbox@example.test"], ["message", "A question about a booking"]];
  assert.ok((await internalAction("submit-enquiry", [...enquiry, ["source", "contact"]])).data.message);
  assert.ok((await internalAction("submit-enquiry", enquiry)).data.message);
  const newsletter = [["kind", "Newsletter"], ["email", "guest@example.test"], ["source", "about"]];
  assert.match((await internalAction("submit-enquiry", newsletter)).data.error, /Choose whether/);
  newsletter.push(["newsletterConsent", "yes"]);
  assert.ok((await internalAction("submit-enquiry", newsletter)).data.message);
  const inbox = async (filter = "") => {
    const response = await internalRead(filter ? `organizer-enquiries?${filter}` : "organizer-enquiries", adminCookie);
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.error, null, JSON.stringify(result));
    return result;
  };
  assert.deepEqual((await inbox()).totals, { new: 2, in_progress: 0, closed: 0 });
  assert.equal((await inbox("source=unrecorded")).data[0].source, null);
  assert.equal((await inbox("kind=newsletter")).data[0].source, "about");
  const contact = await inbox("source=contact&q=question&status=new");
  assert.equal(contact.count, 1);
  assert.equal(contact.data[0].source, "contact");
  const statusChange = [["id", contact.data[0].id], ["status", "in_progress"], ["previous", "new"]];
  assert.ok((await internalAction("update-enquiry", statusChange, { cookie: adminCookie })).data.message);
  assert.match((await internalAction("update-enquiry", statusChange, { cookie: adminCookie })).data.error, /enquiry changed/);
  assert.equal((await inbox("status=in_progress")).count, 1);
  assert.equal((await inbox("status=closed")).count, 0);

  const contentIds = [randomUUID(), randomUUID(), randomUUID()];
  await database.query(`
    INSERT INTO aftr_content (id, kind, slug, title, published, sort_order) VALUES
      ($1, 'cafe', 'order-alpha', 'Alpha', true, 0),
      ($2, 'cafe', 'order-beta', 'Beta', true, 0),
      ($3, 'cafe', 'order-draft', 'Draft café', false, 5)
  `, contentIds);
  const reorder = (next) => [["kind", "cafe"], ...next.map((id, i) => ["position", `${contentIds[i]}:${id}`])];
  const firstOrder = [contentIds[1], contentIds[2], contentIds[0]];
  const secondOrder = [contentIds[2], contentIds[0], contentIds[1]];
  const orderPath = "/internal/actions/reorder-content";
  const orderPayload = JSON.stringify({ entries: reorder(firstOrder), args: [], previous: {} });
  assert.equal((await fetch(internalOrigin + orderPath, {
    method: "POST", headers: signedHeaders(orderPath, "POST", orderPayload), body: orderPayload,
  })).status, 403, "Only organizers can reorder site content");
  const [first, second] = await Promise.all([firstOrder, secondOrder].map(next =>
    internalAction("reorder-content", reorder(next), { cookie: adminCookie }),
  ));
  assert.equal([first, second].filter(result => result.data.message === "Content order saved.").length, 1);
  assert.equal([first, second].filter(result => result.data.error?.includes("content list changed")).length, 1);
  const expectedOrder = first.data.message ? firstOrder : secondOrder;
  const [ordered] = await (await internalRead("organizer-content?kind=cafe", adminCookie)).json();
  assert.deepEqual(ordered.data.map(item => item.id), expectedOrder);
  const publicContent = await (await internalRead("content?kind=cafe")).json();
  assert.deepEqual(publicContent.items.map(item => item.id), expectedOrder.filter(id => id !== contentIds[2]));

  const cafeOfferIds = [randomUUID(), randomUUID(), randomUUID()];
  await database.query("UPDATE aftr_content SET locality='Jubilee Hills', label='Roastery' WHERE id=$1", [contentIds[0]]);
  await database.query("UPDATE aftr_content SET locality='Madhapur', label='Bistro' WHERE id=$1", [contentIds[1]]);
  await database.query(`
    INSERT INTO aftr_content (id, kind, slug, title, cafe_id, published, label, description) VALUES
      ($1, 'offer', 'roastery-offer', 'Cold brew offer', $4, true, 'Buy 1 Get 1', 'Buy a cold brew and get another.'),
      ($2, 'offer', 'draft-offer', 'Unpublished offer', $4, false, '', ''),
      ($3, 'offer', 'hidden-cafe-offer', 'Unlisted café offer', $5, true, '', '')
  `, [...cafeOfferIds, contentIds[0], contentIds[2]]);
  const manageCafe = (id, intent) => internalAction("manage-cafe-listing", [["id", id], ["intent", intent]], { cookie: adminCookie });
  const manageListing = (kind, id, intent) => internalAction("manage-content-listing", [["kind", kind], ["id", id], ["intent", intent]], { cookie: adminCookie });
  assert.match((await manageListing("service", cafeOfferIds[1], "publish")).data.error, /service changed/);
  assert.match((await manageCafe(contentIds[2], "delete")).data.error, /linked offers/);
  assert.match((await manageCafe(contentIds[0], "delete")).data.error, /café changed/);
  assert.equal((await manageCafe(contentIds[0], "unpublish")).data.message, "Café unpublished.");
  assert.equal((await (await internalRead("content?kind=cafe&includeOffers=1")).json()).items.some(item => item.id === contentIds[0]), false);
  assert.equal((await manageCafe(contentIds[0], "publish")).data.message, "Café published.");
  const [cafeOffers] = await (await internalRead(`organizer-content?kind=offer&cafe=${contentIds[0]}`, adminCookie)).json();
  assert.deepEqual(new Set(cafeOffers.data.map(item => item.id)), new Set(cafeOfferIds.slice(0, 2)));
  const cafeDirectory = await (await internalRead("content?kind=cafe&includeOffers=1&vibe=roastery&limit=1")).json();
  assert.deepEqual(cafeDirectory.items.map(item => item.id), [contentIds[0]]);
  assert.deepEqual(cafeDirectory.offers.map(item => item.id), [cafeOfferIds[0]]);
  assert.deepEqual(cafeDirectory.vibes, ["Bistro", "Roastery"]);
  const secondCafePage = await (await internalRead("content?kind=cafe&includeOffers=1&locality=Madhapur&limit=1")).json();
  assert.deepEqual(secondCafePage.items.map(item => item.id), [contentIds[1]]);
  assert.deepEqual(secondCafePage.offers, []);

  async function login(email) {
    const issued = await internalAction("customer-sign-in", [["intent", "send"], ["email", email]]);
    assert.ok(issued.data.challenge, JSON.stringify(issued.data));
    const code = mail.at(-1).match(/sign-in code is (\d{6})/i)?.[1];
    assert.ok(code, "OTP was received by the isolated SMTP fixture");
    const verified = await internalAction("customer-sign-in", [["intent", "verify"], ["email", email], ["challenge", issued.data.challenge], ["code", code], ["inline", "true"]]);
    assert.equal(verified.data.signedIn, true);
    return `aftr-customer-session=${verified.cookies.find(cookie => cookie.name === "aftr-customer-session").value}`;
  }
  const bookedCustomer = await login("guest@example.test");
  const otherCustomer = await login("other@example.test");
  assert.ok((await inbox("kind=newsletter")).data[0].newsletter_consent_at);
  assert.ok((await internalAction("unsubscribe-newsletter", [], { cookie: bookedCustomer })).data.message);
  assert.ok((await inbox("kind=newsletter")).data[0].newsletter_withdrawn_at);
  await internalAction("submit-enquiry", newsletter);
  assert.ok((await inbox("kind=newsletter")).data[0].newsletter_withdrawn_at);
  const savedProfile = await internalAction("save-profile", [["name", "AFTR Test Guest"], ["phone", "9876543210"]], { cookie: bookedCustomer });
  assert.equal(savedProfile.data.message, "Profile saved.");
  const account = await (await internalRead("account", bookedCustomer)).json();
  assert.equal(account[0].data.display_name, "AFTR Test Guest");
  const pass = origin+`/api/booking-pass/${bookings[0].id}`;
  assert.equal((await fetch(pass)).status, 401);
  assert.equal((await fetch(pass, { headers: { Cookie: otherCustomer } })).status, 404);
  const ownerPass = await fetch(pass, { headers: { Cookie: bookedCustomer } });
  assert.equal(ownerPass.status, 200);
  const protectedPass = await ownerPass.json();
  assert.ok(protectedPass.qr);
  assert.equal(protectedPass.user_email, undefined);
  assert.match(ownerPass.headers.get("cache-control"), /no-store/);
  assert.equal((await fetch(pass, { headers: { Cookie: adminCookie } })).status, 200);
  const exportResponse = await fetch(origin + "/account/data", { headers: { Cookie: otherCustomer } });
  assert.equal(exportResponse.status, 200);
  assert.deepEqual((await exportResponse.json()).eventBookings, []);
  const { rows: [owner] } = await database.query("SELECT id FROM public.aftr_customers WHERE email=$1", ["other@example.test"]);
  const attendeeFields = [["name", "Scoped Attendee"], ["phone", "9876543210"]];
  assert.equal((await internalAction("save-checkout-profile", attendeeFields, { args: [owner.id] })).data.sessionChanged, true);
  assert.equal((await internalAction("save-checkout-profile", attendeeFields, { args: [owner.id], cookie: bookedCustomer })).data.sessionChanged, true);
  assert.equal((await internalAction("save-checkout-profile", attendeeFields, { args: [owner.id], cookie: otherCustomer })).data.message, "Profile saved.");
  const savedAttendee = (await (await internalRead("profile", otherCustomer)).json()).data;
  assert.equal(savedAttendee.display_name, "Scoped Attendee");
  assert.equal(savedAttendee.contact_phone, "+919876543210");
  const { rows: [tier] } = await database.query("SELECT id FROM ticket_types WHERE event_id=$1 ORDER BY price", [eventId]);
  const tickets = [{ id: tier.id, quantity: 1 }];
  const coupon = await internalAction("save-coupon", [["name", "TEST-FREE"], ["offer_type", "percent"], ["off_value", "100"], ["is_active", "on"]], { cookie: adminCookie, args: [eventId] });
  assert.equal(coupon.data.message, "Coupon created.");
  const checkout = async (path, body, cookie = "", headers = {}) => {
    const response = await fetch(origin + path, {
      method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie, ...headers }, body: JSON.stringify(body),
    });
    return { status: response.status, data: await response.json() };
  };
  const selection = { eventId, tickets, coupon: "TEST-FREE" };
  const cartDraft = { action: "save", ...selection, attempt: randomUUID(), attendee: { name: "Saved Guest", phone: "9876543210" } };
  assert.equal((await checkout("/api/checkout-cart", cartDraft)).status, 401);
  assert.equal((await checkout("/api/checkout-cart", cartDraft, bookedCustomer)).status, 200);
  const readCart = async cookie => (await (await internalRead("checkout-cart", cookie)).json()).items;
  assert.equal((await readCart(bookedCustomer))[0].attendee.name, "Saved Guest");
  assert.deepEqual(await readCart(otherCustomer), []);
  assert.equal((await checkout("/api/checkout-cart", { ...cartDraft, action: "remove" }, otherCustomer)).status, 200);
  assert.equal((await readCart(bookedCustomer)).length, 1);
  assert.equal((await checkout("/api/checkout-cart", { ...cartDraft, action: "remove" }, bookedCustomer)).status, 200);
  assert.deepEqual(await readCart(bookedCustomer), []);
  assert.equal((await checkout("/api/checkout-quote", selection)).status, 401);
  const quote = await checkout("/api/checkout-quote", selection, otherCustomer);
  assert.equal(quote.status, 200, JSON.stringify(quote));
  assert.equal(quote.data.totals.total, 0);
  const order = await checkout("/api/create-order", {
    ...selection, name: "AFTR Smoke Test", phone: "9876543210", expectedTotal: 0, attempt: randomUUID(),
  }, otherCustomer);
  assert.equal(order.status, 200, JSON.stringify(order));
  assert.ok(order.data.free);
  assert.equal((await readCart(otherCustomer)).length, 1);
  const confirmation = { confirmation: order.data.confirmation };
  assert.equal((await checkout("/api/confirm-booking", confirmation, bookedCustomer)).status, 401);
  const booking = await checkout("/api/confirm-booking", confirmation, otherCustomer);
  assert.equal(booking.status, 200, JSON.stringify(booking));
  assert.deepEqual(await readCart(otherCustomer), []);
  const { rows: [freeRecord] } = await database.query("SELECT payment_id FROM bookings WHERE id=$1", [booking.data.bookings[0].id]);
  assert.match(freeRecord.payment_id, /^free_[a-f0-9]{64}$/);
  const newPass = origin + `/api/booking-pass/${booking.data.bookings[0].id}`;
  assert.equal((await fetch(newPass, { headers: { Cookie: otherCustomer } })).status, 200);
  assert.equal((await fetch(newPass, { headers: { Cookie: bookedCustomer } })).status, 404);
  await database.query("DELETE FROM aftr_checkout_orders WHERE booking_id=$1", [booking.data.bookings[0].id]);
  await database.query("DELETE FROM bookings WHERE id=$1", [booking.data.bookings[0].id]);

  await database.query("UPDATE events SET terms_conditions=ARRAY['Bring your ticket to the venue.'] WHERE id=$1", [eventId]);
  const paidQuote = await checkout("/api/checkout-quote", { eventId, tickets }, otherCustomer);
  assert.ok(paidQuote.data.totals.total >= 100);
  const paidCart = { eventId, tickets, name: "AFTR Smoke Test", phone: "9876543210", expectedTotal: paidQuote.data.totals.total, attempt: randomUUID() };
  assert.equal((await checkout("/api/create-order", paidCart, otherCustomer)).status, 409);
  assert.equal((await checkout("/api/create-order", { ...paidCart, acceptedEventTerms: "old-version" }, otherCustomer)).status, 409);
  paidCart.acceptedEventTerms = paidQuote.data.event.termsVersion;
  const paid = await checkout("/api/create-order", paidCart, otherCustomer);
  assert.equal(paid.status, 200, JSON.stringify(paid));
  assert.equal(paid.data.keyId, "rzp_test_fixture");
  const acceptance = (await database.query(`SELECT event_terms_accepted_at, snapshot->'eventTerms' AS terms
    FROM aftr_checkout_orders WHERE provider_order_id=$1`, [paid.data.order_id])).rows[0];
  assert.ok(acceptance.event_terms_accepted_at);
  assert.deepEqual(acceptance.terms, { version: paidCart.acceptedEventTerms, text: ["Bring your ticket to the venue."] });
  const pendingCart = (await readCart(otherCustomer))[0];
  assert.equal(pendingCart.status, "payment_started");
  assert.equal((await checkout("/api/checkout-cart", { action: "remove", eventId, attempt: paidCart.attempt }, otherCustomer)).status, 409);
  assert.equal((await checkout("/api/create-order", { ...paidCart, attempt: randomUUID() }, otherCustomer)).status, 409);
  const retry = await checkout("/api/create-order", paidCart, otherCustomer);
  assert.equal(retry.data.order_id, paid.data.order_id);
  const paymentId = paid.data.order_id.replace("order_", "pay_");
  const proof = {
    razorpay_order_id: paid.data.order_id, razorpay_payment_id: paymentId,
    razorpay_signature: createHmac("sha256", gatewaySecret).update(`${paid.data.order_id}|${paymentId}`).digest("hex"),
  };
  const callback = { confirmation: paid.data.confirmation, razorpayData: proof };
  const hookBody = { event: "payment.captured", payload: { payment: { entity: {
    id: paymentId, order_id: paid.data.order_id, amount: paidCart.expectedTotal, currency: "INR", status: "captured",
  } } } };
  const hookSignature = createHmac("sha256", webhookSecret).update(JSON.stringify(hookBody)).digest("hex");
  const hookHeaders = { "X-Razorpay-Signature": hookSignature };
  assert.equal((await checkout("/api/webhooks/razorpay", { ...hookBody, event: "altered" }, "", hookHeaders)).status, 401);
  assert.equal((await checkout("/api/confirm-booking", callback, bookedCustomer)).status, 401);
  const [webhook, browserConfirmation] = await Promise.all([
    checkout("/api/webhooks/razorpay", hookBody, "", hookHeaders),
    checkout("/api/confirm-booking", callback, otherCustomer),
  ]);
  assert.equal(webhook.status, 200, JSON.stringify(webhook));
  assert.equal(browserConfirmation.status, 200, JSON.stringify(browserConfirmation));
  assert.deepEqual(await readCart(otherCustomer), []);
  const paidId = browserConfirmation.data.bookings[0].id;
  assert.equal((await checkout("/api/webhooks/razorpay", hookBody, "", hookHeaders)).status, 200);
  assert.equal((await database.query("SELECT id FROM bookings WHERE payment_id=$1", [paymentId])).rowCount, 1);
  const collected = await (await internalRead(`organizer-collected?id=${eventId}`, adminCookie)).json();
  assert.equal(collected.amount, paidCart.expectedTotal);
  assert.equal((await checkout("/api/scan-ticket", { qr_code: paidId }, otherCustomer)).status, 401);
  const scans = await Promise.all([1, 2].map(() => checkout("/api/scan-ticket", { qr_code: paidId }, adminCookie)));
  assert.deepEqual(scans.map(scan => scan.status).sort(), [200, 409]);
  await database.query("DELETE FROM scanned_tickets WHERE booking_id=$1", [paidId]);
  await database.query("DELETE FROM aftr_checkout_orders WHERE booking_id=$1", [paidId]);
  await database.query("DELETE FROM bookings WHERE id=$1", [paidId]);
  const lateOrder = await checkout("/api/create-order", { ...paidCart, attempt: randomUUID() }, otherCustomer);
  assert.equal(lateOrder.status, 200);
  await database.query("UPDATE aftr_checkout_orders SET hold_until=now()-interval '1 minute' WHERE provider_order_id=$1", [lateOrder.data.order_id]);
  await database.query("UPDATE events SET selling_limit=0 WHERE id=$1", [eventId]);
  const latePaymentId = lateOrder.data.order_id.replace("order_", "pay_");
  const lateHook = { event: "payment.captured", payload: { payment: { entity: {
    ...hookBody.payload.payment.entity, id: latePaymentId, order_id: lateOrder.data.order_id,
  } } } };
  const lateSignature = createHmac("sha256", webhookSecret).update(JSON.stringify(lateHook)).digest("hex");
  assert.equal((await checkout("/api/webhooks/razorpay", lateHook, "", { "X-Razorpay-Signature": lateSignature })).status, 200);
  assert.equal((await database.query("SELECT id FROM bookings WHERE payment_id=$1", [latePaymentId])).rowCount, 0);
  const lateMetrics = await (await internalRead(`organizer-bookings?event=${eventId}`, adminCookie)).json();
  assert.equal(lateMetrics.paymentReview[0].paymentId, latePaymentId);
  assert.equal((await readCart(otherCustomer))[0].status, "payment_review");
  await database.query("DELETE FROM aftr_checkout_orders WHERE provider_order_id=$1", [lateOrder.data.order_id]);
  await database.query("UPDATE events SET selling_limit=NULL WHERE id=$1", [eventId]);
  mail.length = 0;

  const call = async (body, path = "/api/reminders", secret = key, extraHeaders = {}) => {
    const response = await fetch(origin + path, { method: body ? "POST" : "GET", headers: { Cookie: adminCookie, Authorization: `Bearer ${secret}`, ...(body && !(body instanceof FormData) ? { "Content-Type": "application/json" } : {}), ...extraHeaders }, ...(body ? { body: body instanceof FormData ? body : JSON.stringify(body) } : {}) });
    return { status: response.status, data: await response.json() };
  };
  const processQueue = async (secret = cronKey) => {
    const response = await fetch(internalOrigin + "/internal/worker/reminders", { headers: { Authorization: `Bearer ${secret}` } });
    return { status: response.status, data: await response.json() };
  };
  assert.equal((await call(null, "/api/reminders", "wrong")).status, 401);
  assert.equal((await call(null, "/api/reminders", key, { Cookie: "" })).status, 401);
  assert.equal((await processQueue(key)).status, 401);
  assert.equal((await fetch(origin + "/api/reminders/process")).status, 404);
  assert.equal((await call({ action: "process" }, "/api/reminders", key, { Origin: "https://evil.example" })).status, 403);
  assert.equal((await call()).data.events.length, 1);
  assert.equal((await processQueue()).data.processed, 0);
  const pageResponse = await fetch(origin + "/send-reminders", { headers: { Cookie: adminCookie } });
  assert.match(pageResponse.headers.get("x-robots-tag"), /noindex/); assert.match(await pageResponse.text(), /noindex/);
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
  assert.equal((await database.query("SELECT count(*)::int AS total FROM email_reminder_deliveries")).rows[0].total, 3);
  assert.equal((await call({ action: "queue", draft: { ...draft, subject: "Different content" }, requestId: id })).status, 400);
  const processed = await processQueue(); assert.equal(processed.data.processed, 3, JSON.stringify(processed));
  assert.equal(mail.length, 4); assert.equal((await database.query("SELECT status FROM email_reminder_campaigns WHERE id=$1",[id])).rows[0].status, "completed");
  for (const name of ["Asha", "Dev", "New Guest"]) assert.ok(mail.slice(1).some(message => message.includes(`Subject: ${name}: AFTR Morning Run`)));
  assert.equal((await processQueue()).data.processed, 0);
  const scheduledId = randomUUID();
  assert.equal((await call({ action: "queue", draft, requestId: scheduledId, scheduledAt: new Date(Date.now() + 3600000).toISOString() })).status, 200);
  assert.equal((await processQueue()).data.processed, 0);
  await call({ action: "cancel", campaignId: scheduledId }); assert.equal((await database.query("SELECT status FROM email_reminder_campaigns WHERE id=$1",[scheduledId])).rows[0].status, "cancelled");
  const dueId = randomUUID();
  assert.equal((await call({ action: "queue", draft, requestId: dueId, scheduledAt: new Date(Date.now() + 3600000).toISOString() })).status, 200);
  await database.query("UPDATE email_reminder_campaigns SET scheduled_at=now()-interval '1 minute' WHERE id=$1",[dueId]);
  assert.equal((await processQueue()).data.processed, 3);
  assert.equal(mail.length, 7, "Due scheduled mail must send without a browser");
  await database.query("UPDATE email_reminder_worker_state SET last_run=now()-interval '1 hour'");
  assert.equal((await call({ action: "queue", draft, requestId: randomUUID() })).status, 400);
  const invalidUpload = new FormData(); invalidUpload.set("file", new File(["alert(1)"], "script.html", { type: "text/html" })); assert.equal((await call(invalidUpload, "/api/reminders/assets")).status, 400);
  const wrongType = new FormData(); wrongType.set("file", new File(["plain text"], "mislabeled.png", { type: "image/png" }));
  assert.equal((await call(wrongType, "/api/reminders/assets")).status, 400);
  if (process.env.PLAYWRIGHT_MODULE) {
    const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
    browser = await chromium.launch({ channel: "chrome", headless: true });
    for (const width of [390, 1440]) {
      const navigation = await browser.newPage({ viewport: { width, height: 685 }, hasTouch: width === 390 });
      const waitForReply = Promise.withResolvers();
      await navigation.route(`**/events?**`, async route => {
        if (new URL(route.request().url()).searchParams.get("view") === "past") await waitForReply.promise;
        await route.continue();
      });
      await navigation.goto(`${origin}/events?area=all`);
      const upcoming = navigation.getByRole("heading", { name: /^Upcoming experiences/ });
      await upcoming.waitFor();
      await navigation.evaluate(() => document.fonts.ready);
      await navigation.evaluate(() => scrollTo(0, 185));
      const results = navigation.locator(".af-directory .af-content-swap");
      await results.evaluate(node => {
        const watcher = new MutationObserver(() => {
          if (node.hasAttribute("data-resizing")) {
            node.setAttribute("data-test-resized", "");
            watcher.disconnect();
          }
        });
        watcher.observe(node, { attributes: true, attributeFilter: ["data-resizing"] });
      });
      const pastTab = navigation.getByRole("link", { name: "Past events", exact: true });
      await pastTab.scrollIntoViewIfNeeded();
      const offset = await navigation.evaluate(() => scrollY);
      assert.ok(offset > 0);
      await pastTab.click();
      assert.equal(await upcoming.isVisible(), true);
      assert.equal(await navigation.evaluate(() => scrollY), offset);
      waitForReply.resolve();
      await navigation.getByRole("heading", { name: /^Past experiences/ }).waitFor();
      await navigation.locator(".af-directory .af-content-swap[data-test-resized]").waitFor();
      assert.equal(await navigation.evaluate(() => scrollY), offset);
      await navigation.getByRole("link", { name: "Music", exact: true }).click();
      await navigation.waitForURL(/category=Music/);
      assert.equal(await navigation.evaluate(() => scrollY), offset);
      if (width === 1440) {
        const mainNav = navigation.getByRole("navigation", { name: "Main navigation" });
        const about = mainNav.getByRole("link", { name: "About" });
        await navigation.evaluate(() => {
          const observer = new MutationObserver(() => {
            const rail = document.querySelector(".af-primary-nav[data-af-traveling]");
            if (!rail || rail.querySelector('[aria-current="page"]')?.textContent !== "About") return;
            requestAnimationFrame(() => {
              const activeRail = document.querySelector(".af-primary-nav[data-af-traveling]");
              const marker = activeRail?.querySelector(".af-tab-indicator");
              const target = activeRail?.querySelector('[aria-current="page"]');
              if (!marker || !target || Math.abs(marker.getBoundingClientRect().left - target.getBoundingClientRect().left) < 2) return;
              document.documentElement.dataset.testNavGlided = "true";
              observer.disconnect();
            });
          });
          observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-af-traveling"] });
        });
        await about.click();
        await navigation.waitForURL("**/about");
        await navigation.locator("html[data-test-nav-glided]").waitFor();
        await navigation.waitForFunction(() => !document.querySelector(".af-primary-nav[data-af-traveling]"));
        assert.equal(await about.getAttribute("aria-current"), "page");
      }
      await navigation.goto(origin);
      await navigation.getByRole("heading", { name: "On the city calendar." }).waitFor();
      await navigation.evaluate(() => scrollTo(0, 390));
      const floatingHeader = navigation.locator(".af-header[data-scrolled]");
      await floatingHeader.waitFor();
      for (const distance of [90, -40]) {
        await navigation.evaluate(async delta => {
          scrollBy(0, delta);
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        }, distance);
        const position = await floatingHeader.evaluate(node => node.getBoundingClientRect().top);
        assert.ok(Math.abs(position) < 1, `Floating header at ${width}px after scrolling ${distance}px: ${position}`);
      }
      await navigation.waitForFunction(() => getComputedStyle(document.querySelector(".af-header[data-scrolled]")).backgroundColor === "rgba(0, 0, 0, 0)");
      await navigation.close();
    }
    const scroll = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await scroll.goto(origin, { waitUntil: "domcontentloaded" });
    const cafeHeading = scroll.getByRole("heading", { name: "Independent cafés in Hyderabad" });
    await cafeHeading.waitFor();
    await scroll.evaluate(() => document.fonts.ready);
    const scrub = fraction => cafeHeading.evaluate(async (heading, progress) => {
      let top = 0;
      for (let node = heading; node; node = node.offsetParent) top += node.offsetTop;
      window.scrollTo({ top: top - innerHeight + heading.offsetHeight * progress, behavior: "instant" });
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return {
        clip: getComputedStyle(heading).clipPath,
        progress: heading.getAnimations().find(effect => effect.animationName === "af-scroll-type")?.effect.getComputedTiming().progress,
        width: heading.offsetWidth,
        height: heading.offsetHeight,
      };
    }, fraction);
    const first = await scrub(0.12);
    const middle = await scrub(0.36);
    const rewound = await scrub(0.12);
    assert.ok(first.progress > 0 && middle.progress > first.progress && middle.progress < 1, JSON.stringify({ first, middle }));
    assert.deepEqual(rewound, first);
    assert.deepEqual([first.width, first.height], [middle.width, middle.height]);
    assert.equal((await scrub(0.85)).clip, "none");
    await scroll.setViewportSize({ width: 390, height: 844 });
    await scroll.emulateMedia({ reducedMotion: "reduce" });
    assert.equal((await scrub(0.12)).clip, "none");
    assert.equal(await scroll.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await scroll.close();
    const staticBrowse = await browser.newPage({ javaScriptEnabled: false });
    await staticBrowse.goto(origin, { waitUntil: "domcontentloaded" });
    await staticBrowse.getByRole("heading", { name: /life happens.*be there/i }).waitFor();
    await staticBrowse.getByRole("link", { name: "Find cafés", exact: true }).waitFor();
    await staticBrowse.close();
    const audit = async (page, label) => {
      if (!process.env.AFTR_AXE_SOURCE) return;
      await page.addScriptTag({ path: process.env.AFTR_AXE_SOURCE });
      const violations = await page.evaluate(async () => (await window.axe.run({
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] },
      })).violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })));
      console.log("Accessibility", label, JSON.stringify(violations));
    };
    if (process.env.AFTR_AXE_SOURCE) {
      const publicPage = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
      for (const path of ["/", "/events", "/dine-in", "/marketing", "/about", "/contact", "/host", "/passes", "/terms", "/admin"]) {
        await publicPage.goto(origin + path);
        await publicPage.locator("h1:visible").first().waitFor();
        await audit(publicPage, path);
      }
      await publicPage.goto(origin);
      await publicPage.keyboard.press("Tab");
      assert.equal(await publicPage.getByRole("link", { name: "Skip to main content" }).evaluate(link => document.activeElement === link), true);
      await publicPage.keyboard.press("Enter");
      assert.equal(await publicPage.evaluate(() => document.activeElement?.id), "af-main-content");
      await publicPage.close();
    }
    const page = await browser.newPage();
    await page.context().addCookies([{ name: "aftr-admin", value: adminCookie.split("=")[1], url: origin, httpOnly: true }]);
    const errors = []; page.on("pageerror", error => errors.push(error.message));
    const listings = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: "reduce" });
    await listings.context().addCookies([{ name: "aftr-admin", value: adminCookie.split("=")[1], url: origin, httpOnly: true }]);
    listings.on("pageerror", error => errors.push(error.message));
    const menuFor = title => listings.getByRole("group", { name: `Actions for ${title}`, exact: true });
    const triggerFor = title => listings.getByRole("button", { name: `Actions for ${title}`, exact: true });
    const openActions = async title => {
      const menu = menuFor(title);
      await triggerFor(title).click();
      await menu.waitFor();
      return menu;
    };
    await listings.goto(`${origin}/admin?tab=events`);
    await triggerFor(event.name).focus();
    await listings.keyboard.press("Enter");
    await menuFor(event.name).waitFor();
    await listings.waitForFunction(() => document.activeElement?.textContent?.trim() === "View");
    await listings.keyboard.press("ArrowDown");
    assert.equal(await menuFor(event.name).getByRole("link", { name: "Edit", exact: true }).evaluate(link => link === document.activeElement), true);
    await listings.keyboard.press("Escape");
    await menuFor(event.name).waitFor({ state: "hidden" });
    assert.equal(await triggerFor(event.name).evaluate(button => button === document.activeElement), true);
    await (await openActions(event.name)).getByRole("link", { name: "View", exact: true }).click();
    await listings.getByText("Organizer preview", { exact: true }).waitFor();
    assert.equal(await listings.getByRole("button", { name: "Get tickets" }).count(), 0);
    await listings.goto(`${origin}/admin?tab=events`);
    await (await openActions(event.name)).getByRole("link", { name: "Duplicate as draft" }).click();
    await listings.getByRole("heading", { name: "Duplicate event", exact: true }).waitFor();
    assert.equal(await listings.getByLabel("Event title").inputValue(), `${event.name} (copy)`);
    assert.equal(await listings.getByLabel("Calendar date").inputValue(), "");
    assert.equal(await listings.getByLabel("Publication status").inputValue(), "draft");
    await listings.getByLabel("Calendar date").fill((await readOrganizerEvent(eventId)).starts_on);
    await listings.getByLabel("Time", { exact: true }).fill("7 PM");
    await listings.getByRole("button", { name: "Save event" }).click();
    await listings.getByRole("status").filter({ hasText: "Event saved." }).waitFor();
    await listings.getByRole("link", { name: "Back to events" }).click();
    const eventCopy = `${event.name} (copy)`;
    const eventMenu = await openActions(eventCopy);
    await eventMenu.getByRole("button", { name: "Publish", exact: true }).click();
    await eventMenu.getByRole("status").filter({ hasText: "Event published." }).waitFor();
    await eventMenu.getByRole("button", { name: "Archive", exact: true }).click();
    await eventMenu.getByRole("status").filter({ hasText: "Event archived." }).waitFor();
    await eventMenu.getByRole("button", { name: "Delete", exact: true }).click();
    await listings.getByRole("dialog", { name: `Delete ${eventCopy}?` }).getByRole("button", { name: "Cancel", exact: true }).click();
    assert.equal(await triggerFor(eventCopy).evaluate(button => button === document.activeElement), true);
    await (await openActions(eventCopy)).getByRole("button", { name: "Delete", exact: true }).click();
    await listings.getByRole("button", { name: "Permanently delete event" }).click();
    await listings.getByRole("status").filter({ hasText: "Event deleted." }).waitFor();

    await listings.goto(`${origin}/admin?tab=content&kind=cafe`);
    await listings.setViewportSize({ width: 320, height: 640 });
    await triggerFor("Alpha").tap();
    await menuFor("Alpha").waitFor();
    await listings.getByRole("heading", { name: "Cafés & marketing" }).tap();
    await menuFor("Alpha").waitFor({ state: "hidden" });
    const alphaMenu = await openActions("Alpha");
    assert.equal(await alphaMenu.evaluate(menu => {
      const bounds = menu.getBoundingClientRect();
      return bounds.left >= 0 && bounds.right <= innerWidth && bounds.top >= 0 && bounds.bottom <= innerHeight;
    }), true);
    await alphaMenu.getByRole("link", { name: "View", exact: true }).click();
    await listings.getByText("Organizer preview", { exact: true }).waitFor();
    await listings.getByRole("heading", { name: "Plan your visit" }).waitFor();
    await listings.getByRole("link", { name: "Back to café editor" }).click();
    await listings.getByRole("link", { name: "Manage offers" }).click();
    await listings.getByRole("heading", { name: "Offers at Alpha" }).waitFor();
    await listings.getByRole("link", { name: "Back to café editor" }).click();
    await listings.getByRole("link", { name: "View reservations" }).click();
    await listings.getByText("Showing reservations for the selected café.").waitFor();
    await listings.goto(`${origin}/admin?tab=content&kind=cafe`);
    await (await openActions("Alpha")).getByRole("link", { name: "Duplicate as draft" }).click();
    await listings.getByRole("heading", { name: "Duplicate café", exact: true }).waitFor();
    assert.equal(await listings.getByLabel("Title", { exact: true }).inputValue(), "Alpha (copy)");
    await listings.getByRole("button", { name: "Create entry" }).click();
    const cafeMenu = await openActions("Alpha (copy)");
    await cafeMenu.getByRole("button", { name: "Publish", exact: true }).click();
    await cafeMenu.getByRole("button", { name: "Unpublish", exact: true }).click();
    await cafeMenu.getByRole("button", { name: "Publish", exact: true }).waitFor();
    await cafeMenu.getByRole("button", { name: "Delete", exact: true }).click();
    await listings.getByRole("button", { name: "Permanently delete café" }).click();
    await listings.getByRole("status").filter({ hasText: "Café deleted." }).waitFor();
    assert.equal(await listings.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);

    for (const [kind, label, title] of [
      ["offer", "offer", "Menu-only offer"], ["service", "service", "Menu-only service"],
      ["case", "case study", "Menu-only campaign"], ["package", "package", "Menu-only package"],
    ]) {
      const cafe = kind === "offer" ? contentIds[0] : undefined;
      const entries = [["kind", kind], ["title", title], ["description", "Preview content for organizers"]];
      if (cafe) entries.push(["cafe_id", cafe]);
      await internalAction("save-content", entries, { cookie: adminCookie });
      const listUrl = `${origin}/admin?tab=content&kind=${kind}${cafe ? `&cafe=${cafe}` : ""}`;
      await listings.goto(listUrl);
      await (await openActions(title)).getByRole("link", { name: "View", exact: true }).click();
      await listings.getByRole("heading", { name: title, exact: true }).waitFor();
      await listings.getByText("Preview content for organizers", { exact: true }).waitFor();
      if (cafe) assert.equal(await listings.getByRole("button", { name: /claim/i }).count(), 0);
      await listings.goto(listUrl);
      await (await openActions(title)).getByRole("link", { name: "Edit", exact: true }).click();
      await listings.getByRole("heading", { name: `Edit ${label}`, exact: true }).waitFor();
      const summary = listings.locator('textarea[name="description"]');
      await summary.fill("Edited from the listing menu");
      await listings.getByRole("button", { name: "Save changes", exact: true }).click();
      await listings.waitForURL(listUrl);
      await (await openActions(title)).getByRole("link", { name: "Duplicate as draft" }).click();
      await listings.getByRole("heading", { name: `Duplicate ${label}`, exact: true }).waitFor();
      assert.equal(await summary.inputValue(), "Edited from the listing menu");
      if (cafe) assert.equal(await listings.getByLabel("Partner café").inputValue(), cafe);
      await listings.getByRole("button", { name: "Create entry", exact: true }).click();
      await listings.waitForURL(listUrl);
      const copy = `${title} (copy)`;
      const copyMenu = await openActions(copy);
      await copyMenu.getByRole("button", { name: "Publish", exact: true }).click();
      await copyMenu.getByRole("button", { name: "Unpublish", exact: true }).click();
      await copyMenu.getByRole("button", { name: "Publish", exact: true }).waitFor();
      await copyMenu.getByRole("button", { name: "Delete", exact: true }).click();
      await listings.getByRole("button", { name: `Permanently delete ${label}`, exact: true }).click();
      await listings.waitForURL(`${listUrl}&notice=deleted`);
      assert.equal(await triggerFor(copy).count(), 0);
      const [originals] = await (await internalRead(`organizer-content?kind=${kind}`, adminCookie)).json();
      const original = originals.data.find(item => item.title === title);
      assert.ok((await manageListing(kind, original.id, "delete")).redirect);
    }
    await listings.close();
    const marketing = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    marketing.on("pageerror", error => errors.push(error.message));
    await marketing.goto(`${origin}/marketing`);
    for (const title of ["Service listings are coming soon", "Campaigns are coming soon", "Growth plans are coming soon"]) {
      await marketing.getByRole("heading", { name: title, exact: true }).waitFor();
    }
    const fixtures = [
      ["service", "Studio production", "On-location video", "Shoot planning\nEditing"],
      ["case", "Launch campaign", "Brand campaign", "Result: 50 sign-ups\nProduced a short-form series."],
      ["package", "Studio retainer", "₹50,000 / month", "Monthly production\nCampaign reporting"],
    ];
    for (const [kind, title, label, details] of fixtures) {
      const save = await internalAction("save-content", [["kind", kind], ["title", title], ["label", label], ["details", details], ["published", "on"]], { cookie: adminCookie });
      assert.equal(save.redirect, `/admin?tab=content&kind=${kind}`);
    }
    await marketing.reload();
    await marketing.getByRole("heading", { name: "Studio production" }).waitFor();
    await marketing.getByText("50 sign-ups", { exact: true }).waitFor();
    await marketing.getByRole("link", { name: "Select Studio retainer" }).click();
    await marketing.waitForURL("**/marketing?package=studio-retainer#brief");
    assert.equal(await marketing.getByRole("combobox", { name: "Growth plan" }).inputValue(), "studio-retainer");
    await marketing.setViewportSize({ width: 320, height: 820 });
    assert.equal(await marketing.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await marketing.getByLabel("Your name", { exact: true }).fill("AFTR Brief Fixture");
    await marketing.getByLabel("Brand, café or event name").fill("Fixture café");
    await marketing.getByLabel("Work email").fill("marketing-fixture@example.test");
    await marketing.getByLabel("Phone or WhatsApp").fill("+91 98765 43210");
    await marketing.getByLabel("Estimated budget").fill("₹60,000 / month");
    await marketing.getByLabel("Project brief", { exact: true }).fill("We’re planning a summer launch.");
    const submitBrief = marketing.getByRole("button", { name: "Submit project brief" });
    const submitSize = await submitBrief.boundingBox();
    await submitBrief.click();
    await marketing.getByRole("status").filter({ hasText: "Your message is with the AFTR team." }).waitFor();
    const sentBrief = marketing.getByRole("button", { name: "Sent", exact: true });
    assert.equal(await sentBrief.isDisabled(), true);
    const sentSize = await sentBrief.boundingBox();
    assert.deepEqual([sentSize.width, sentSize.height], [submitSize.width, submitSize.height]);
    await marketing.getByLabel("Your name", { exact: true }).fill("Another brief");
    assert.equal(await submitBrief.isEnabled(), true);
    const brief = (await inbox("source=marketing&q=Fixture+caf%C3%A9")).data[0];
    assert.equal(brief.kind, "Marketing project");
    assert.match(brief.message, /Growth plan: Studio retainer\nEstimated budget: ₹60,000/);
    // Clear the content cache through the organizer action before simulating a fixture database error.
    await internalAction("save-content", [["kind", "service"], ["title", "Campaign photography"], ["published", "on"]], { cookie: adminCookie });
    fixture.runAsOwner("REVOKE SELECT ON public.aftr_content FROM service_role");
    try {
      await marketing.goto(`${origin}/marketing`);
      await marketing.getByRole("heading", { name: "Marketing content couldn’t load" }).waitFor();
      assert.equal(await marketing.getByRole("button", { name: "Submit project brief" }).isEnabled(), true);
    } finally {
      fixture.runAsOwner("GRANT SELECT ON public.aftr_content TO service_role");
    }
    await marketing.getByRole("button", { name: "Try again" }).click();
    await marketing.getByRole("heading", { name: "Studio production" }).waitFor();
    await marketing.close();
    const diner = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    diner.on("pageerror", error => errors.push(error.message));
    await diner.goto(`${origin}/dine-in`);
    await diner.getByRole("heading", { name: "Curated Cafés Around Hyderabad" }).waitFor();
    const visibleOffer = diner.getByRole("list", { name: "Offers at Alpha" });
    await visibleOffer.getByRole("heading", { name: "Cold brew offer" }).waitFor();
    assert.equal(await diner.getByText("Unpublished offer", { exact: true }).count(), 0);
    assert.equal(await diner.getByText("Unlisted café offer", { exact: true }).count(), 0);
    await diner.evaluate(() => window.scrollTo(0, 350));
    await diner.locator(".af-header[data-scrolled]").waitFor();
    assert.equal(await diner.locator(".af-header").evaluate(node => node.getBoundingClientRect().top), 0);
    assert.equal(await diner.locator(".af-header-announcement").evaluate(node => node.getBoundingClientRect().bottom <= 0), true);
    await diner.evaluate(() => window.scrollTo(0, 0));
    await diner.locator(".af-header:not([data-scrolled])").waitFor();
    await diner.getByRole("combobox", { name: "Café vibe" }).selectOption("Bistro");
    await diner.waitForURL("**/dine-in?vibe=Bistro");
    await diner.getByRole("heading", { name: "Beta", exact: true }).waitFor();
    assert.equal(await diner.getByRole("heading", { name: "Alpha", exact: true }).count(), 0);
    await diner.goto(`${origin}/dine-in?area=Jubilee+Hills`);
    await visibleOffer.getByRole("link", { name: "Sign in to claim" }).click();
    await diner.getByRole("dialog").waitFor();
    await diner.getByRole("button", { name: "Close sign-in" }).click();
    await diner.setViewportSize({ width: 320, height: 820 });
    assert.equal(await diner.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await diner.getByLabel("Site menu").click();
    await diner.getByRole("navigation", { name: "Mobile navigation" }).getByRole("link", { name: "Dine-In" }).waitFor();
    await diner.keyboard.press("Escape");
    await diner.context().addCookies([{ name: "aftr-customer-session", value: otherCustomer.split("=")[1], url: origin, httpOnly: true }]);
    await diner.reload();
    const header = diner.locator(".af-header");
    await header.getByRole("link", { name: "My Passes" }).waitFor();
    for (const width of [320, 375, 390, 430, 768, 1024, 1041, 1440]) {
      await diner.setViewportSize({ width, height: 820 });
      await diner.evaluate(() => window.scrollTo(0, 200));
      await diner.locator(".af-header[data-scrolled]").waitFor();
      await diner.evaluate(() => document.fonts.ready);
      assert.equal(await diner.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Header overflow at ${width}px`);
      const layout = await header.evaluate(element => {
        const visible = [...element.querySelectorAll(".af-brand, .af-primary-nav, .af-location-toggle, .af-header-link, .af-account-toggle, .af-mobile-nav summary")]
          .filter(node => node.getClientRects().length > 0);
        const boxes = visible.map(node => node.getBoundingClientRect());
        return {
          separate: boxes.every((box, index) => !index || box.left > boxes[index - 1].right),
          controlsFit: boxes.every(box => box.left >= 0 && box.right <= innerWidth),
          sharedPill: getComputedStyle(element.querySelector(".af-header-actions")).backgroundColor,
          controls: visible.map((node, index) => [node.className, boxes[index].left, boxes[index].right]),
        };
      });
      const { controls, ...checks } = layout;
      assert.deepEqual(checks, { separate: true, controlsFit: true, sharedPill: "rgba(0, 0, 0, 0)" }, `Header controls at ${width}px ${JSON.stringify(controls)}`);
    }
    await header.evaluate(node => {
      window.browseHeader = node;
      window.browseControls = node.querySelector(".af-header-controls");
      window.headerFlashed = false;
      new MutationObserver(() => {
        if (!node.isConnected || node.querySelector(".af-sk-header") || node.querySelector(".af-header-controls") !== window.browseControls) {
          window.headerFlashed = true;
        }
      }).observe(node.parentElement, { childList: true, subtree: true });
    });
    const browseNav = header.getByRole("navigation", { name: "Main navigation" });
    for (const [label, path] of [["Experiences", "/events"], ["Marketing", "/marketing"], ["About", "/about"], ["Dine-In", "/dine-in"]]) {
      await browseNav.getByRole("link", { name: label, exact: true }).click();
      await diner.waitForURL(origin + path);
      await diner.locator("#af-main-content > main:visible:not([data-af-route-loading])").waitFor();
      assert.equal(await header.evaluate(node => node === window.browseHeader && window.headerFlashed === false), true, `Header persisted on ${path}`);
      assert.equal(await header.getByRole("link", { name: "My Passes" }).isVisible(), true);
      assert.equal(await header.getByRole("button", { name: "Account details" }).isVisible(), true);
    }
    await diner.setViewportSize({ width: 320, height: 568 });
    await header.getByRole("button", { name: "Account details" }).click();
    await diner.getByRole("navigation", { name: "Account navigation" }).getByRole("link", { name: "Dining bookings" }).waitFor();
    await diner.keyboard.press("Escape");
    await header.getByRole("button", { name: /^Choose location,/ }).click();
    await diner.getByRole("dialog", { name: "Choose your location" }).waitFor();
    await diner.getByRole("button", { name: "Close location picker" }).click();
    await visibleOffer.getByRole("button", { name: "Claim QR pass for Cold brew offer" }).click();
    await diner.waitForURL(/\/offers\/[a-f0-9-]+$/);
    await diner.getByRole("heading", { name: "Cold brew offer" }).waitFor();
    assert.equal((await manageListing("offer", cafeOfferIds[0], "unpublish")).data.message, "Offer unpublished.");
    assert.match((await manageListing("offer", cafeOfferIds[0], "delete")).data.error, /claimed passes/);
    await diner.reload();
    await diner.getByRole("heading", { name: "Cold brew offer" }).waitFor();
    assert.equal((await manageListing("offer", cafeOfferIds[0], "publish")).data.message, "Offer published.");
    await diner.close();
    if (process.env.AFTR_AXE_SOURCE) {
      await page.goto(origin + "/admin?tab=bookings");
      await page.getByRole("heading", { name: "Bookings", level: 1, exact: true }).waitFor();
      await audit(page, "authenticated admin booking list");
    }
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
    const firstDevice = await browser.newPage({ viewport: { width: 390, height: 844 } });
    firstDevice.on("pageerror", error => errors.push(error.message));
    const buyerCookie = { name: "aftr-customer-session", value: otherCustomer.split("=")[1], url: origin, httpOnly: true };
    await firstDevice.context().addCookies([buyerCookie]);
    await firstDevice.addInitScript(({ id, event_id }) => {
      if (location.pathname.endsWith("/checkout")) sessionStorage.setItem("checkout_tickets", JSON.stringify([{ id, event_id, quantity: 1 }]));
    }, { id: tier.id, event_id: eventId });
    let checkoutScripts = 0;
    await firstDevice.route("https://checkout.razorpay.com/v1/checkout.js", route => { checkoutScripts++; return route.abort(); });
    await firstDevice.goto(`${origin}/events/${eventId}/checkout`);
    await firstDevice.getByLabel("Full name").fill("Mobile Checkout Fixture");
    await firstDevice.getByLabel("Mobile number").fill("9876543210");
    await firstDevice.getByRole("button", { name: "Continue to payment" }).click();
    await firstDevice.getByRole("button", { name: "Save and finish later" }).click();
    await firstDevice.waitForURL("**/passes?view=cart");
    await firstDevice.getByRole("link", { name: "Continue booking" }).waitFor();
    assert.equal(checkoutScripts, 0, "Opening or abandoning the payment step should not contact Razorpay");
    await firstDevice.close();

    const buyerPage = await browser.newPage({ viewport: { width: 320, height: 844 } });
    buyerPage.on("pageerror", error => errors.push(error.message));
    await buyerPage.context().addCookies([buyerCookie]);
    await buyerPage.exposeFunction("fixturePaymentProof", orderId => {
      const paymentId = orderId.replace("order_", "pay_");
      return { razorpay_order_id: orderId, razorpay_payment_id: paymentId,
        razorpay_signature: createHmac("sha256", gatewaySecret).update(`${orderId}|${paymentId}`).digest("hex") };
    });
    let allowPaymentScript = false;
    await buyerPage.route("https://checkout.razorpay.com/v1/checkout.js", route => allowPaymentScript ? route.fulfill({
      contentType: "application/javascript", body: `window.Razorpay = class {
        constructor(options) { this.options = options; }
        async open() { this.options.handler(await window.fixturePaymentProof(this.options.order_id)); }
      };`,
    }) : route.abort());
    await buyerPage.goto(`${origin}/passes?view=cart`);
    assert.equal(await buyerPage.evaluate(() => sessionStorage.getItem("checkout_tickets")), null);
    await buyerPage.getByRole("link", { name: "Continue booking" }).click();
    await buyerPage.getByText("Mobile Checkout Fixture", { exact: false }).waitFor();
    await audit(buyerPage, "authenticated mobile checkout payment step");
    const eventTerms = buyerPage.getByRole("checkbox", { name: "I accept this event’s booking terms." });
    assert.equal(await eventTerms.isChecked(), false);
    assert.equal(await buyerPage.getByRole("button", { name: /^Pay ₹/ }).isEnabled(), false);
    await eventTerms.check();
    const firstOrderResponse = buyerPage.waitForResponse(response => response.url().endsWith("/api/create-order"));
    await buyerPage.getByRole("button", { name: /^Pay ₹/ }).click();
    const initialOrder = await (await firstOrderResponse).json();
    await buyerPage.getByRole("alert").filter({ hasText: "Razorpay couldn’t load" }).waitFor();
    allowPaymentScript = true;
    const retriedOrderResponse = buyerPage.waitForResponse(response => response.url().endsWith("/api/create-order"));
    const confirmedResponse = buyerPage.waitForResponse(response => response.url().endsWith("/api/confirm-booking"));
    await buyerPage.getByRole("button", { name: /^Pay ₹/ }).click();
    assert.equal((await (await retriedOrderResponse).json()).order_id, initialOrder.order_id);
    assert.equal((await confirmedResponse).status(), 200);
    await buyerPage.waitForURL(/\/bookings\/[a-f0-9-]+$/);
    await buyerPage.goto(`${origin}/passes?view=cart`);
    await buyerPage.getByRole("heading", { name: "Your cart is empty" }).waitFor();
    const nextCheckout = await browser.newPage({ viewport: { width: 390, height: 844 } });
    nextCheckout.on("pageerror", error => errors.push(error.message));
    await nextCheckout.context().addCookies([buyerCookie]);
    await nextCheckout.addInitScript(({ id, event_id }) => {
      sessionStorage.setItem("checkout_tickets", JSON.stringify([{ id, event_id, quantity: 1 }]));
    }, { id: tier.id, event_id: eventId });
    await nextCheckout.goto(`${origin}/events/${eventId}/checkout`);
    assert.equal(await nextCheckout.getByLabel("Full name").inputValue(), "Mobile Checkout Fixture");
    assert.equal(await nextCheckout.getByLabel("Mobile number").inputValue(), "+919876543210");
    assert.deepEqual(errors, []); await browser.close(); browser = null;
  }
  if (process.env.AFTR_LOAD_CHECKOUT === "1") {
    const buyerCount = 1000;
    const capacity = 120;
    const loadEvent = randomUUID();
    const loadTier = randomUUID();
    await database.query(`INSERT INTO events (id,name,starts_on,publication_status,is_active,selling_limit)
      VALUES ($1,'Launch fixture',current_date+10,'published',true,$2)`, [loadEvent, capacity]);
    await database.query(`INSERT INTO ticket_types (id,event_id,name,price,ticket_value,ticket_limit)
      VALUES ($1,$2,'Launch pass',499,1,$3)`, [loadTier, loadEvent, capacity]);
    const buyers = Array.from({ length: buyerCount }, (_, index) => ({
      id: randomUUID(), token: randomBytes(32).toString("base64url"), email: `launch-${index}@example.test`,
      ip: `198.18.${Math.floor(index / 250)}.${index % 250 + 1}`,
    }));
    await database.query(`INSERT INTO aftr_customers (id,email,verified_at)
      SELECT id,email,now() FROM unnest($1::uuid[],$2::text[]) AS buyer(id,email)`, [buyers.map(buyer => buyer.id), buyers.map(buyer => buyer.email)]);
    await database.query(`INSERT INTO aftr_customer_sessions (customer_id,token_hash,expires_at)
      SELECT id,token_hash,now()+interval '1 hour' FROM unnest($1::uuid[],$2::text[]) AS buyer(id,token_hash)`,
    [buyers.map(buyer => buyer.id), buyers.map(buyer => createHash("sha256").update(buyer.token).digest("hex"))]);

    let nextBuyer = 0;
    const outcomes = [];
    const started = performance.now();
    await Promise.all(Array.from({ length: 32 }, async () => {
      while (nextBuyer < buyerCount) {
        const buyer = buyers[nextBuyer++];
        const started = performance.now();
        const order = await checkout("/api/create-order", {
          eventId: loadEvent, tickets: [{ id: loadTier, quantity: 1 }], name: "Launch Fixture", phone: "9876543210",
          expectedTotal: 49900, attempt: randomUUID(),
        }, `aftr-customer-session=${buyer.token}`, { "X-Real-IP": buyer.ip });
        outcomes.push({ order, time: performance.now() - started });
      }
    }));
    const elapsed = performance.now() - started;
    const accepted = outcomes.filter(({ order }) => order.status === 200);
    assert.equal(accepted.length, capacity, JSON.stringify(outcomes.find(({ order }) => ![200, 409].includes(order.status))?.order));
    assert.equal(outcomes.filter(({ order }) => order.status === 409).length, buyerCount - capacity);
    assert.equal((await database.query("SELECT id FROM aftr_checkout_orders WHERE event_id=$1", [loadEvent])).rowCount, capacity);
    for (const { order } of accepted.slice(0, 10)) {
      const orderId = order.data.order_id;
      const payment = { id: orderId.replace("order_", "pay_"), order_id: orderId, amount: 49900, currency: "INR", status: "captured" };
      const body = { event: "payment.captured", payload: { payment: { entity: payment } } };
      const sig = createHmac("sha256", webhookSecret).update(JSON.stringify(body)).digest("hex");
      assert.equal((await checkout("/api/webhooks/razorpay", body, "", { "X-Razorpay-Signature": sig })).status, 200);
    }
    assert.equal((await database.query("SELECT id FROM bookings WHERE event_id=$1", [loadEvent])).rowCount, 10);
    const times = outcomes.map(outcome => outcome.time).sort((a, b) => a - b);
    const percentile = fraction => Math.round(times[Math.ceil(times.length * fraction) - 1]);
    console.log(`Checkout load on local builds with a simulated gateway: ${buyerCount} buyers, 32 concurrent requests, ${capacity} reservations, ${buyerCount-capacity} stock conflicts, zero unexpected responses. p50 ${percentile(.5)} ms, p95 ${percentile(.95)} ms, p99 ${percentile(.99)} ms. ${Math.round(elapsed)} ms elapsed.`);
  }
  console.log("Split app smoke checks passed: private service authentication, replay protection, organizer and customer access, email OTP, free and paid checkout, payment webhook replay, QR scans, booking ownership, account export, and reminders.");
} finally {
  if (browser) await browser.close();
  if (child && child.exitCode === null) { child.kill("SIGTERM"); await new Promise(resolve => child.once("exit", resolve)); }
  if (backend && backend.exitCode === null) { backend.kill("SIGTERM"); await new Promise(resolve => backend.once("exit", resolve)); }
  if (storageServer) await close(storageServer);
  if (database) await database.end();
  fixture?.stop();
  if (smtpServer) await close(smtpServer);
  rmSync(temp, { recursive: true, force: true });
}
