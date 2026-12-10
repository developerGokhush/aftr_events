# Event Reminder Emails

Page: `/send-reminders`. No navigation link is added. Robots exclusions, page metadata,
and response headers request that search engines do not index it. These are not access
controls: reminder APIs require a shared admin key. The key stays in browser memory
until the page is refreshed or locked; it is never saved in browser storage.

## Setup

1. Run `supabase/reminder-emails.sql` in the Supabase SQL editor. It creates private
   campaign, delivery, worker-heartbeat, and attachment tables plus a private storage
   bucket. No anonymous/authenticated policies expose reminder data or files.
2. Configure these **server-side** environment variables and restart/redeploy:

   | Variable | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Existing project URL |
   | `SUPABASE_URL` | Optional server-only override of the project URL |
   | `SUPABASE_SERVICE_ROLE_KEY` | Server-only Supabase service role key; never use a `NEXT_PUBLIC_` prefix |
   | `REMINDER_ADMIN_KEY` | New random secret of at least 24 characters; enter this in the reminder page |
   | `REMINDER_CRON_SECRET` | A different random secret of at least 24 characters |
   | `REMINDER_APP_URL` | Deployed HTTPS site URL; local preview can use an HTTP localhost URL |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_EMAIL`, `SMTP_PASSWORD` | Existing SMTP settings; port 465 uses implicit TLS, other ports require STARTTLS |
   | `SMTP_SECURE` | Optional `true` for implicit TLS on a custom SMTP port; otherwise inferred from port 465 |

   Generate each secret separately with `openssl rand -hex 32`. Do not put secrets
   in git, URLs, screenshots, or public environment variables.
3. Connect an independent delivery worker, using either option below. Run it once
   before queueing so the page shows a recent worker check-in. Queueing is blocked
   if there has been no successful check-in for ten minutes.
4. Open `/send-reminders`, unlock it, select an event, preview personalized emails,
   then send a test email to your own address before a real bulk send.

## Worker Deployment

`REMINDER_APP_URL` is required; there is no production fallback. During local
development, keep the Next.js server running and launch the worker with its URL:

```sh
REMINDER_APP_URL=http://localhost:3001 node --env-file=.env scripts/reminder-worker.mjs
```

The app server and worker must use the same `REMINDER_CRON_SECRET`. A production
URL works only after the reminder API has been deployed there. An HTML/404 response
usually means the URL points to a deployment without this API. Configuration errors
(missing URL, 404, redirects, or invalid credentials) stop the worker with a clear
message. Transient server failures are retried every five seconds.

### Persistent Node.js Host

Run `node --env-file=.env scripts/reminder-worker.mjs` under a process supervisor
(systemd, your host's worker service, etc.). Set `REMINDER_APP_URL` to the deployed
app URL, not the worker's local URL. The worker checks the protected HTTP endpoint
every five seconds. Do not rely on a laptop process for production delivery.

### Serverless Host

Configure the hosting scheduler or an external scheduler to make this request every
minute. This repository does not assume a particular hosting plan or install a cron
job automatically. Keep the bearer header in the scheduler's secret settings:

```sh
curl --fail --max-time 55 \
  -H "Authorization: Bearer $REMINDER_CRON_SECRET" \
  "$REMINDER_APP_URL/api/reminders/process"
```

Each request processes up to 25 due emails, starting new deliveries for up to 20
seconds. The Next.js route requests a 60-second runtime; ensure the hosting plan
supports it. Delivery starts on the first worker check after the requested time,
not necessarily at the exact second. For bigger campaigns, use the persistent worker
or more frequent scheduler runs and respect the SMTP provider's sending limits.

## Recipient and Template Rules

- Booking recipients are snapshotted at confirmation time, not dynamically expanded
  when a scheduled send becomes due. Newly created bookings are not added later.
- Every booking gets its own email, including bookings with the same email address.
- Manual recipients accept one address per line, or `Guest Name <email@example.com>`.
  Commas and semicolons are also separators; names containing them are not supported.
- Manual addresses matching event bookings use those bookings and their field values.
  They do not add an extra duplicate email when event bookings are also enabled.
- Unmatched addresses use their entered name (or `there`) and event fields. Booking
  fields on these addresses are missing and block sending until the template changes.
- Supported merge fields are listed by the composer. Use `{{name}}`, `{{booking_id}}`,
  `{{booking_url}}`, `{{email}}`, `{{tickets}}`, `{{event_name}}`, `{{date}}`, `{{time}}`,
  `{{venue}}`, and `{{location}}` in the subject or body. Unknown or missing fields
  block sending. Arbitrary table queries are intentionally not supported.
- The body uses Markdown, with toolbar controls for bold, italic, links, and uploaded
  inline images. Raw HTML and executable link schemes are not enabled.
- Upload up to ten files, 3 MB per file, 10 MB combined. Image, PDF, text/CSV and Office
  MIME types are accepted. Inline uploaded images use MIME CID attachments. Files
  remain private in Supabase; preview URLs expire after ten minutes. The preview is
  sandboxed. Files and delivery records persist until an administrator deletes them;
  establish a retention policy for your event's personal data and attachments.
- Scheduled times use the browser's displayed timezone and are stored as UTC.

## Delivery Guarantees and Operations

Preview does not send mail. Test sends go only to the entered test address, using the
first personalized recipient's content. Bulk delivery requires a separate confirmation.
Repeated submissions of the same request ID return the original campaign rather than
enqueueing another one. Changing the draft creates a new request ID.

Queue claims use database row locks and leases so concurrent workers do not claim the
same message. SMTP cannot provide a transactional exactly-once guarantee: a server may
accept mail before a worker disconnects. Such failures and expired leases are marked
`uncertain` and never automatically resent. Verify with the SMTP provider before
creating a replacement campaign. `sent` means accepted by SMTP, not guaranteed inbox
delivery. `failed` means failure before the SMTP send began (for example a missing
attachment). History exposes per-recipient results; it does not track opens or bounces.

Cancellation stops pending deliveries. Already accepted or in-flight SMTP messages
cannot be recalled. Monitor the worker check-in and delivery history; the web page's
presence alone is not a production scheduler. Revoke and rotate the shared keys if
they are exposed. Use HTTPS and host-level access controls for the reminder page.

## Verification

```sh
node --test tests/reminders.test.mjs tests/ticket-availability.test.mjs
```

After `pnpm build`, `node tests/smoke-reminders.mjs` runs HTTP, storage, and delivery
checks against local fixtures and a local TLS SMTP server. It does not contact real
recipients or Supabase. It needs `openssl` and an available local port (3013 by default;
override with `REMINDER_TEST_PORT`). Optional browser checks use an installed Playwright
module passed through `PLAYWRIGHT_MODULE` and local Chrome.

`tests/reminders-queue.sql` also exercises idempotency, duplicate-email bookings,
future scheduling, cancellation, expired claims, and anonymous-access restrictions.
Run it **only in an empty disposable PostgreSQL database** with superuser privileges:

```sh
psql -v ON_ERROR_STOP=1 -f tests/reminders-queue.sql
```
