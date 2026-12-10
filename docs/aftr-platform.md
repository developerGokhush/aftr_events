# AFTR website and organizer dashboard

## Launch

1. Apply [the event editor migration](../supabase/aftr-event-editor.sql), then [the AFTR platform migration](../supabase/aftr-platform.sql), to the Supabase project that holds the existing events, ticket tiers and bookings. For a fresh project, apply [the base schema](../schema.sql) first. Coordinate the application deployment with the migration. The migration makes booking and check-in records server-only, so the old application must be replaced when those permissions change. The new booking confirmation endpoint also requires the new database function.
2. Set the existing Supabase public URL and anon key, plus the server-only `SUPABASE_SERVICE_ROLE_KEY`. Set `AFTR_ADMIN_PASSWORD` to a unique, randomly generated password of at least 16 characters. Anyone with this password can operate the entire organizer workspace. Never set it in a `NEXT_PUBLIC_` variable. Changing the password invalidates existing organizer sessions.
3. Configure the existing Razorpay and SMTP environment variables for paid checkout and confirmation email. Set `REMINDER_APP_URL` to the public HTTPS site URL so ticket emails point to the deployed site. The existing reminder tool also uses its own `REMINDER_ADMIN_KEY` and worker configuration.
4. Configure [customer email sign-in](#customer-email-sign-in) for My Passes.
5. Build with `pnpm build`, start with `pnpm start`, and open `/admin` over HTTPS. For local development use `pnpm dev`.

Apply [the dining reservations migration](../supabase/aftr-dining-reservations.sql) after creating the AFTR content tables, then apply [the first-party auth migration](../supabase/aftr-first-party-auth.sql) and [the customer profile migration](../supabase/aftr-customer-profile.sql).

Apply [the checkout and coupons migration](../supabase/aftr-checkout-coupons.sql) before deploying the verified checkout. It keeps existing coupons active and adds an event-level, case-insensitive code index.

## Event editor database repair

If Supabase reports that `aftr_save_event` is missing, apply [the event editor migration](../supabase/aftr-event-editor.sql) in the affected project's SQL Editor. This migration adds the editor's fields and transactional save function without rewriting existing events or bookings. It can be applied separately from the platform and customer account migrations.

## Customer email sign-in

1. Set the server-only `AFTR_CUSTOMER_AUTH_SECRET` to a new random secret of at least 32 characters. `openssl rand -hex 32` generates a suitable value. Use a separate value for each environment.
2. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_EMAIL` and `SMTP_PASSWORD` for AFTR’s SMTP sender. The application sends six-digit codes that expire after five minutes. Successful verification starts a seven-day AFTR session.
3. Open `/passes`, request a code for an address you control, and verify that past tickets for that email appear. Use a separate address to check account isolation.

AFTR issues the codes and validates its own sessions. PostgreSQL stores customer accounts, hashed OTPs and hashed session tokens. The migration imports existing customer IDs so reservations and claimed passes keep their ownership. Existing sessions require a fresh sign-in. The older `aftr-customer-accounts.sql` file records the previous database setup.

Event tickets match the verified account email after trimming whitespace and folding case. Older booking email links continue to open the ticket QR. Café offers claimed while signed in are saved automatically. A guest claim from the earlier flow can be added by opening its original pass link and selecting **Save to My Passes**. The organizer login uses its existing separate credentials.

## Organizer workflow

- **Events** creates drafts or publishes listings. Use the calendar date to control the upcoming view. Add photos by URL, host details, terms, fees and ticket tiers. The first image is the cover. Tier capacity is measured in admissions, so a two-person pass consumes two spots. An event capacity applies across tiers. Unlisting a tier retains its sales history. Archiving an event preserves its public details and bookings while closing ticket sales.
- **Event coupons** are managed inside each saved event. Set a percentage or a fixed rupee discount, share the code with guests, and turn off **Active at checkout** to stop accepting it. Discounts apply to the ticket subtotal. Checkout shows any remaining fees before payment.
- **Bookings** lists confirmed purchases and check-ins for the selected event. **Record a manual booking** supports payments recorded outside Razorpay. **Ticket scanner** checks in an entire booking once. Real-time sales holds during payment are outside the checkout workflow, so simultaneous purchases can exceed available capacity.
- **Customers** searches customer accounts by email and shows verification status, last sign-in, event bookings and café pass redemption history.
- **Cafés & marketing** publishes café listings, offers, services, portfolio entries and packages. Publish a café before publishing its offers. For offer redemption, enter the pass code from the visitor’s offer page. The code can be used once.
- **Dining bookings** receives table requests from published venue pages. Confirm availability before approving. Leave the amount blank for a booking that needs no upfront payment, or enter the exact amount in rupees. The customer pays through a Razorpay Payment Link in their account and can use **Check payment** after checkout. A paid reservation becomes confirmed after AFTR verifies the amount with Razorpay.
- **Enquiries** collects organizer pitches, café partnerships, marketing briefs, messages and newsletter registrations. Newsletter registrations are stored for the team to use and are independent of the event reminder system.
- **Site settings** controls home and About copy, the public contact email and the Instagram link.

The attachment’s sample events, cafés, partnerships, metrics and testimonials were used as design reference. The public event directory uses the existing Supabase data. Café listings, offers, portfolio entries and packages appear after the organizer publishes them.

## Visual assets

The three stock photos used in the hero, café and marketing sections are from the reference’s Unsplash assets. [City nights](https://images.unsplash.com/photo-1514525253161-7a46d19cd819), [Coffee](https://images.unsplash.com/photo-1495474472287-4d71bcdd2085), [Creative](https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3).
