# AFTR on aaPanel PostgreSQL

AFTR has a separate `aftr` database on the aaPanel PostgreSQL cluster. The database gateway uses a dedicated login and a pool of eight PostgreSQL connections. It listens on `127.0.0.1:5714`, requires a server token, and runs under `aftr-postgrest.service`. PostgreSQL accepts connections for the AFTR roles over loopback. The organizer booking form reads ticket options through an authenticated AFTR endpoint.

## Application configuration

Set `AFTR_DATABASE_API_URL=http://127.0.0.1:5714` and `AFTR_DATABASE_API_TOKEN` in the AFTR app's server environment. Read the token from the server's protected `/etc/aftr-db/api-token` file. For development from another host, forward the gateway port through SSH and set the URL to the forwarded local address. Set both variables together. With both omitted, AFTR uses the existing Supabase data endpoint. Keep credentials out of `NEXT_PUBLIC_` variables.

Keep the Supabase project URL and service key available for reminder attachments. The current event image URLs also point to Supabase Storage. Database exports carry URLs and attachment metadata. Object files remain in Storage.

## Snapshot and switch

Create a new destination for the final sync. Pause booking, organizer and reminder writes before running the statements in [export-aftr-postgres.sql](../scripts/export-aftr-postgres.sql) in the source SQL Editor. Download the schema and data results as separate CSVs. Apply its schema and business records with `scripts/restore-aftr-postgres.py`, passing the schema CSV first and data CSV second. Use PostgreSQL 18, provision the `aftr_app` role, and run the output through `psql -v ON_ERROR_STOP=1` against the empty target database. The restore checks the contents of each imported table in the transaction.

The schema CSV contains `kind` and `definition` columns with JSON entries for `tables`, `constraints`, `indexes`, `functions` and `triggers`. The data CSV contains `table_name`, `row_count` and `row_payload`, with one JSON array per table. The restore script enumerates the business tables and rejects unexpected schema changes. Protect the CSVs and backup archives because they contain customer and booking information.

The snapshot leaves OTP challenges, session tokens and reminder-worker heartbeat records behind. Customers will sign in again when the site switches. Confirm the booking and check-in counts, paid order flow, account access and reminder queue before enabling writes. Run only one reminder worker against the active database.

The initial verified archive on the server is `/var/backups/aftr/initial-verified.dump`. Compare current source counts against the copy again at cutover. Keep Supabase intact through the verification window. Any AFTR records written after a switch need to be reconciled before switching the live app back to the earlier data source.
