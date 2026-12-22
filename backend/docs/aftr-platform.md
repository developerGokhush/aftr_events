# AFTR website and organizer dashboard

## Launch

Use the [two-service deployment guide](../../README.md) and the [aaPanel PostgreSQL guide](aftr-postgres-migration.md) to configure Next.js and NestJS. Keep the existing database and apply the feature migrations it still needs. For a fresh database, start with the [base schema](../database/schema.sql), then apply the [event editor](../database/migrations/aftr-event-editor.sql) and [AFTR platform](../database/migrations/aftr-platform.sql) migrations.

Set a unique organizer password of at least 16 characters and a separate `AFTR_ADMIN_SESSION_SECRET` of at least 32 characters in NestJS. Rotate the signing secret to invalidate all organizer sessions. Keep Razorpay and SMTP secrets in NestJS. Use the public HTTPS site URL for `REMINDER_APP_URL` so booking emails link to the correct domain.

Apply [the dining reservations migration](../database/migrations/aftr-dining-reservations.sql) after creating the AFTR content tables, then apply [the first-party auth migration](../database/migrations/aftr-first-party-auth.sql) and [the customer profile migration](../database/migrations/aftr-customer-profile.sql).

Apply [the checkout and coupons migration](../database/migrations/aftr-checkout-coupons.sql) before deploying the verified checkout. It keeps existing coupons active and adds an event-level, case-insensitive code index.

Apply [the enquiry source migration](../database/migrations/aftr-enquiry-source.sql) to record which public form submitted each new enquiry. Older messages keep an unrecorded source.

## Event editor database repair

If PostgreSQL reports that `aftr_save_event` is missing, apply [the event editor migration](../database/migrations/aftr-event-editor.sql) to the affected AFTR database. This migration adds the editor's fields and transactional save function without rewriting existing events or bookings. It can be applied separately from the platform and customer account migrations.

## Customer email sign-in

1. Set the server-only `AFTR_CUSTOMER_AUTH_SECRET` to a new random secret of at least 32 characters. `openssl rand -hex 32` generates a suitable value. Use a separate value for each environment.
2. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_EMAIL` and `SMTP_PASSWORD` for AFTR’s SMTP sender. The application sends six-digit codes that expire after five minutes. Successful verification starts a seven-day AFTR session.
3. Open `/passes`, request a code for an address you control, and verify that past tickets for that email appear. Use a separate address to check account isolation.

AFTR issues the codes and validates its own sessions. PostgreSQL stores customer accounts, hashed OTPs and hashed session tokens. The migration imports existing customer IDs so reservations and claimed passes keep their ownership. Existing sessions require a fresh sign-in. The older `aftr-customer-accounts.sql` file records the previous database setup.

Event tickets match the verified account email after trimming whitespace and folding case. Older booking links open the ticket QR after the guest verifies the booking email. Organizers may open the ticket with their organizer session. Café offers claimed while signed in are saved automatically. A guest claim from the earlier flow can be added by opening its original pass link and selecting **Save to My Passes**. The organizer login uses its existing separate credentials.

## Organizer workflow

- **Events** creates drafts or publishes listings. Use the calendar date to control the upcoming view. Add photos by URL, host details, terms, fees and ticket tiers. The first image is the cover. Tier capacity is measured in admissions, so a two-person pass consumes two spots. An event capacity applies across tiers. Unlisting a tier retains its sales history. Archiving an event preserves its public details and bookings while closing ticket sales.
- **Event coupons** are managed inside each saved event. Set a percentage or a fixed rupee discount, share the code with guests, and turn off **Active at checkout** to stop accepting it. Discounts apply to the ticket subtotal. Checkout shows any remaining fees before payment.
- **Bookings** lists confirmed purchases and check-ins for the selected event. **Record a manual booking** supports payments recorded outside Razorpay. **Ticket scanner** checks in an entire booking once. Real-time sales holds during payment are outside the checkout workflow, so simultaneous purchases can exceed available capacity.
- **Customers** searches customer accounts by email and shows verification status, last sign-in, event bookings and café pass redemption history.
- **Cafés & marketing** publishes café listings, offers, services, portfolio entries and packages. Publish a café before publishing its offers. For offer redemption, enter the pass code from the visitor’s offer page. The code can be used once.
- **Dining bookings** receives table requests from published venue pages. Confirm availability before approving. Leave the amount blank for a booking that needs no upfront payment, or enter the exact amount in rupees. The customer pays through a Razorpay Payment Link in their account and can use **Check payment** after checkout. A paid reservation becomes confirmed after AFTR verifies the amount with Razorpay.
- **Enquiries** collects organizer pitches, café partnerships, marketing briefs, messages and newsletter registrations. Newsletter registrations are stored for the team to use and are independent of the event reminder system.
- **Site settings** controls home and About copy, the public contact email and the Instagram link.

The attachment’s sample events, cafés, partnerships, metrics and testimonials were used as design reference. The public event directory reads published records through NestJS. Café listings, offers, portfolio entries and packages appear after the organizer publishes them.

## Visual assets

The three stock photos used in the hero, café and marketing sections are from the reference’s Unsplash assets. [City nights](https://images.unsplash.com/photo-1514525253161-7a46d19cd819), [Coffee](https://images.unsplash.com/photo-1495474472287-4d71bcdd2085), [Creative](https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3).
