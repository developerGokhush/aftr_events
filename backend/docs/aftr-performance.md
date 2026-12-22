# AFTR performance report

## Results

On the local production-build fixture, homepage LCP fell from **1,576 ms to 856 ms**, and the organizer bookings API p95 fell from **65.36 ms to 7.37 ms**. The homepage now requests up to three cards each for events and cafés. The public directories return up to 18 results per page.

## Measurement setup

Both Next.js builds used webpack and ran locally against the same disposable PostgreSQL fixture with 301 events, 80 cafés, 19,252 bookings and 2,000 check-ins. The API test used 100 recorded requests per endpoint, four in flight at a time, after an initial warm-up. Chrome ran five recorded mobile visits per route with a 390 × 844 viewport, 2× device pixel ratio, 4× CPU slowdown, 45 ms emulated latency and 5 Mbps download. Third-party services were outside the benchmark. These results describe the lab fixture. Real-user devices, networks and data distributions will produce different results.

## Browser

Times are median milliseconds. JavaScript is the encoded transfer for local initial route chunks.

| Route | LCP | TTFB | JavaScript | Renderer task time |
| --- | ---: | ---: | ---: | ---: |
| Home | 1,576 → 856 | 46.1 → 46.2 | 209.7 KiB → 206.1 KiB | 550.49 → 528.82 |
| Event details | 1,484 → 844 | 46.8 → 46.2 | 200.5 KiB → 199.2 KiB | 345.84 → 346.24 |
| Ticket scanner | 376 → 392 | 46.8 → 46.6 | 262.0 KiB → 206.6 KiB | 225.51 → 218.32 |

- CLS was 0 on the sampled routes in both builds. The homepage location-picker interaction was 56 ms in both builds in this run. That sample is a lab interaction measurement. Field INP comes from real-user interactions over the page visit. [INP measurement guidance](https://web.dev/articles/inp)
- The bundled hero selected by the mobile browser decreased from 508,173 bytes to 103,184 bytes. Four WebP widths serve the three bundled photos. The page keeps the existing crops and dimensions. CMS images on other hosts still load directly in the browser.
- The scanner moved its camera library behind Enable camera. Initial scanner JavaScript fell by about 21%. Its LCP increased by 16 ms on this fixture. Event renderer task time was essentially flat.

## API and database

Times are milliseconds in p50 / p95 / p99 order. Payload sizes are uncompressed response bytes.

| Endpoint | Before | After | Bytes |
| --- | ---: | ---: | ---: |
| Site settings | 0.69 / 1.47 / 3.31 | 0.55 / 1.25 / 3.02 | 526 → 526 |
| Homepage cafés | 1.96 / 3.83 / 4.29 | 0.58 / 1.55 / 1.57 | 145,082 → 1,310 |
| Homepage event cards | 174.38 / 215.87 / 225.6 | 13.67 / 15.04 / 15.56 | 401,335 → 1,281 |
| Upcoming event directory | 174.84 / 221.82 / 235.37 | 15.27 / 16.22 / 16.67 | 401,335 → 7,286 |
| Event details | 37.43 / 40.88 / 42.05 | 16.96 / 17.82 / 18.16 | 1,280 → 1,194 |
| Organizer bookings | 48.79 / 65.36 / 67.79 | 6.58 / 7.37 / 7.98 | 37,398 → 37,436 |

- A recent-bookings page went from **1.34 ms to 0.01 ms** in the EXPLAIN sample. The planner switched from sorting matching rows to using the new event and date index. The published café query also switched from sorting to an ordered index scan.
- Ticket availability groups identical booking lines in PostgreSQL and computes inventory only for visible events on public listings. Organizer bookings join page-level check-ins, aggregate ticket totals in the database and fetch just the current page of guest details. The customer directory counts bookings and offers for the selected customers.
- Warm reads reported 100% hits for the site settings, café catalog and event catalog in the measured request bursts. Catalog hits still compute fresh availability. Cold misses share an in-flight read. Failed responses are retried through normal reads. Public caches are per backend process with 15–60 second expiry and invalidate after organizer edits in that process.
- Under the complete fixture run, backend CPU time dropped from **13.46 s to 0.75 s**. End-of-run RSS was **107.5 → 81.5 MiB** for NestJS and **121.5 → 148.1 MiB** for Next.js. The two-process total was **229.0 → 229.5 MiB**. The memory figures are end-of-run snapshots.

## Interaction and release

- Location changes update the picker immediately, roll back on a failed save and reuse recent neighborhood results. Checkout keeps the existing quote when email verification refreshes the page. Coupon and payment confirmations still use the server response.
- Homepage scrolling pauses once the strip goes out of view. Parallax work runs while the image is in view. Spotlights move a fixed-size gradient with a transform. Reduced-motion preferences still apply.
- Reminder history keeps its current content during background refresh, with polling paused in hidden tabs. Scanner, OTP and Razorpay code load at their relevant steps.
- Apply the [read-performance index migration](../database/migrations/aftr-read-performance.sql) outside a transaction to get the query-plan improvements on a deployment database. Existing reads work without the new indexes.

## Validation

Frontend and backend linting, builds and unit tests passed. The PostgreSQL integration suite and the first-party auth, platform, legacy customer accounts and reminders queue SQL checks passed on disposable databases. Local Chrome and WebKit checks covered location rollback, catalog pagination, OTP, scanner loading and reduced motion. Checkout reached attendee details with verified email in browser tests. Live payment and production telemetry were outside this validation.

## Remaining opportunities

Collect production Web Vitals and database execution samples before resizing infrastructure. Legacy Razorpay totals still depend on the provider for historical payment references. Optimize CMS images through responsive variants at upload or a trusted image service. A deployment with multiple backends can add shared invalidation if publication updates must propagate faster than the current TTL.
