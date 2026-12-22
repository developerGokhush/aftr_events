# Event Reminder Emails

Open `/send-reminders` with an organizer session and the reminder admin key. The browser keeps the key in memory until the page is refreshed or locked. Next.js forwards authenticated requests to the private NestJS service.

## Setup

Use the existing reminder tables in the AFTR PostgreSQL database and the private `reminder-assets` bucket in Supabase Storage. For a new setup, [reminder-emails.sql](../database/migrations/reminder-emails.sql) defines the tables and bucket. The storage bucket remains in Supabase when the tables are migrated to aaPanel.

Set these values in the NestJS environment.

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | Supabase project that owns the private attachment bucket |
| `SUPABASE_SERVICE_ROLE_KEY` | Storage service credential |
| `REMINDER_ADMIN_KEY` | Random key of at least 24 characters, entered on the reminder page |
| `REMINDER_CRON_SECRET` | Separate random key of at least 24 characters |
| `REMINDER_APP_URL` | Public site origin for booking links in emails |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_EMAIL`, `SMTP_PASSWORD` | SMTP credentials. Port 465 uses implicit TLS. Other ports require STARTTLS unless `SMTP_SECURE=true` |

## Worker deployment

Run one worker alongside NestJS with `AFTR_BACKEND_URL` set to its private loopback origin and the same `REMINDER_CRON_SECRET`. Run the worker under a process supervisor in production.

```sh
AFTR_BACKEND_URL=http://127.0.0.1:3200 node --env-file=.env scripts/reminder-worker.mjs
```

The worker calls `/internal/worker/reminders` directly on the private service. It checks for work every five seconds. Each check claims up to 25 messages with a 20-second window for starting new deliveries. The reminder page requires a recent worker heartbeat before allowing organizers to queue a campaign.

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

Run these commands from `backend/`.

```sh
pnpm test
```

After building both applications, run `pnpm test:integration` from `backend/` to check authorization, storage, and delivery using disposable PostgreSQL, local storage, and local TLS SMTP fixtures. It uses available local ports and requires `openssl` and the PostgreSQL command-line tools. Optional browser checks use a Playwright module configured through `PLAYWRIGHT_MODULE`.

`tests/reminders-queue.sql` also exercises idempotency, duplicate-email bookings,
future scheduling, cancellation, expired claims, and anonymous-access restrictions.
Run it **only in an empty disposable PostgreSQL database** with superuser privileges:

```sh
psql -v ON_ERROR_STOP=1 -f tests/reminders-queue.sql
```
