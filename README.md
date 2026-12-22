# AFTR

AFTR has two standalone projects in one repository. [frontend](frontend) contains the Next.js website. [backend](backend) contains the NestJS service that owns PostgreSQL, authentication, bookings, payments, admin operations, and reminders. Each project has its own package manifest, pnpm lockfile, dependencies, configuration, and tests.

## Code organization

| Path | Responsibility |
| --- | --- |
| [`backend/src/app.module.ts`](backend/src/app.module.ts) | Registers feature modules and the default server-to-server authentication guard. |
| [`backend/src`](backend/src) | Auth, events, bookings, customers, content, dining, organizer reporting, and reminders. Each feature owns its routes and business logic. |
| [`backend/src/config`](backend/src/config) and [`backend/src/database`](backend/src/database) | Validate environment settings, configure the PostgreSQL pool, and close it during shutdown. SQL migrations manage the schema. |
| [`frontend/src/app`](frontend/src/app) | Public and organizer routes, loading states, server actions, and same-origin API handlers. |
| [`frontend/src/components`](frontend/src/components) and [`frontend/src/views`](frontend/src/views) | Reusable UI and larger organizer screens, grouped by feature. |
| [`frontend/src/utils/api.ts`](frontend/src/utils/api.ts) | Signs requests to NestJS on the server and handles response cookies, redirects, and revalidation. |
| [`backend/database`](backend/database) and [`backend/scripts`](backend/scripts) | PostgreSQL schema, migrations, and operational scripts. |
| `frontend/src/shared` and `backend/src/shared` | Each project's local copy of the API contracts and common helpers. Keep corresponding files aligned when changing the API. The integration test checks them for differences. |

The structure follows Fixeefy’s NestJS feature modules, database configuration, and Next.js `src` layout. AFTR keeps its PostgreSQL migrations, first-party email OTP sessions, and signed server-to-server API. Existing public URLs and the `/dev` and `/prod` API prefixes stay stable.

## Run locally

Run `pnpm install --frozen-lockfile` inside each app folder. Set up `frontend/.env` and `backend/.env` from their respective examples. Use the same random `AFTR_INTERNAL_SECRET` in both and set `AFTR_PUBLIC_ORIGIN` to the URL used in the browser. Set a separate random `AFTR_ADMIN_SESSION_SECRET` on NestJS. Generate each secret with `openssl rand -hex 32`.

Run `pnpm dev` in each app folder using separate terminals. The backend runs `nest start --watch` and loads `.env.local` before `.env`. The browser connects to `http://localhost:3100`. Next.js calls NestJS at `http://localhost:5010` from its server process. The [PostgreSQL guide](backend/docs/aftr-postgres-migration.md) documents direct TLS access to the aaPanel database.

The frontend runs Webpack in development to avoid the [Turbopack PostCSS worker issue](https://github.com/vercel/next.js/issues/92978). Tailwind searches only `frontend/src` for classes. On macOS and Linux, the frontend dev process has a 1.5 GiB Node heap limit, and the NestJS watcher and its app process each have a 768 MiB Node heap limit.

## Production

Run `pnpm build` in each app. Start Next.js with `pnpm start` from `frontend/`. Start NestJS with `pnpm start:prod` or `node dist/main.js` from `backend/`. Use separate service accounts and pass production settings through each service's environment.

- Serve the public websites through Nginx, and route the private NestJS endpoints for each environment through `api.aftr.wtf`. Next.js and NestJS listen on loopback. Configure the API proxy to allow the AFTR server and keep the worker route private.
- Set `AFTR_BACKEND_URL=https://api.aftr.wtf/dev` for `dev.aftr.wtf` and `AFTR_BACKEND_URL=https://api.aftr.wtf/prod` for `aftr.wtf` (or configure `AFTR_BACKEND_URL_LOCAL`, `AFTR_BACKEND_URL_DEV`, and `AFTR_BACKEND_URL_PROD` separately; when `AFTR_BACKEND_URL` is unset, `frontend` picks `http://localhost:5010` in development, `http://localhost:3200` for loopback production runs, `https://api.aftr.wtf/dev` for `https://dev.aftr.wtf`, and `https://api.aftr.wtf/prod` for production). Set the matching `AFTR_API_PREFIX` on each NestJS service. Use different signing secrets and PostgreSQL databases for dev and production.
- NestJS enforces an exact `Origin` allowlist using `AFTR_PUBLIC_ORIGIN` and optional comma-separated `AFTR_ALLOWED_ORIGINS` (rejecting wildcards, `null`, `cross-site` `Sec-Fetch-Site` headers, and non-matching origins with `403`, while allowing server-to-server requests without an `Origin` header).
- On the shared AFTR host, `api.aftr.wtf` resolves locally to `127.0.0.1` so Next.js reaches Nginx over TLS without relying on public DNS. The public DNS record points to the server so Let's Encrypt can issue and renew the certificate.
- Give the frontend its public origin, backend origin and service signing secret. Put the PostgreSQL, SMTP, Razorpay, storage, OTP and organizer settings in the NestJS environment. Checkout receives the Razorpay public key ID from the same backend that creates the order.
- Before setting `AFTR_TRUST_LOCAL_PROXY=1`, configure Nginx to replace `X-Real-IP` with the connecting client’s IP. The backend uses the signed IP to rate-limit organizer login, OTP requests, and booking requests.
- Run one reminder worker with `AFTR_BACKEND_URL=http://127.0.0.1:3200/prod` and the matching `REMINDER_CRON_SECRET`. Start it with `pnpm start:reminders` from `backend/`. It calls the private worker endpoint directly.
- Roll out both applications together. Organizer sessions issued by the previous version require a fresh sign-in after the switch. Existing customer sessions remain valid when the same database is used.

Next.js signs requests with a short-lived HMAC, including the method, path, request body, and session credentials. NestJS verifies the signature and rejects reused nonces. Signed requests still require the corresponding verified customer or organizer session for private operations. Ticket links require the verified booking email or an organizer session. Reminder administration also requires the reminder key. API responses use private, no-store caching and the browser cannot directly access NestJS through the public proxy.

### Booking launch

- Apply [the checkout orders migration](backend/database/migrations/aftr-checkout-orders.sql), then [the checkout cart migration](backend/database/migrations/aftr-checkout-cart.sql) before deploying the backend. When using a dedicated PostgreSQL application login, ensure it has the grants given to `service_role` by the migrations.
- Apply the [event terms acceptance migration](backend/database/migrations/aftr-event-terms-acceptance.sql) after checkout orders, and apply the [newsletter consent migration](backend/database/migrations/aftr-newsletter-consent.sql). Both add fields to existing tables.
- Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in NestJS. Enable automatic capture in Razorpay. Register `https://<website>/api/webhooks/razorpay` for `payment.captured` and put the matching webhook secret in `RAZORPAY_WEBHOOK_SECRET`. Use separate keys and webhooks for test and live modes. Exercise successful, failed and interrupted payments from the deployed test site. [Razorpay Checkout integration](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) · [Razorpay security checklist](https://razorpay.com/security/checklist)
- Confirm your transactional email quota and delivery speed before setting `AFTR_OTP_PER_MINUTE`. The default admits 60 new email codes per minute across all users. Per-address cooldowns and incorrect-code limits stay in effect. Test the deployed proxy and sender with a representative login burst.
- Monitor the selected event under **Admin → Bookings → Payments awaiting review**. Use the order and payment references to reconcile captures after stock sells out or amounts differ. Verify refunds and any manual booking in Razorpay first. Monitor SMTP failures separately since confirmed tickets remain available in My Passes.
- Browser Network shows Next.js document and navigation requests for server-rendered pages. Choose **All** or **Doc** for the first render. Checkout quote, create-order and confirmation are browser Fetch/XHR requests. The Razorpay SDK appears under **JS**. The signed calls from Next.js to NestJS run on the server.

## Verification

Run `pnpm lint` and `pnpm test` inside each project. After building both projects, run `pnpm test:integration` from `backend/`. This covers the API, free and paid checkout, organizer tools and reminders against disposable PostgreSQL, SMTP, storage and Razorpay fixtures. Run `AFTR_LOAD_CHECKOUT=1 pnpm test:integration` for 1,000 test buyers competing for 120 tickets through Next.js and NestJS. The fixture uses 32 concurrent requests and simulated payment responses. Set `AFTR_FRONTEND_DIR` if the frontend is in a separate checkout. The test uses `pg_config` to find PostgreSQL tools. Set `AFTR_TEST_PG_BIN` if needed.
