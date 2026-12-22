# AFTR on aaPanel PostgreSQL

AFTR uses separate databases on the aaPanel PostgreSQL cluster. The development site uses `aftr_dev` and production uses `aftrdev`. Each NestJS service connects directly through its own Node PostgreSQL pool.

## Application configuration

Set the connection in the private NestJS service environment using the same variables as Fixeefy. Keep the Next.js service environment limited to frontend settings and the shared service signing secret.

```dotenv
DB_HOST=127.0.0.1
DB_PORT=5432
DB_NAME=aftr_dev
DB_USER=aftr_dev_web
DB_PASSWORD=<database password>
DB_POOL_MAX=4
```

The login should have access only to its own AFTR database. For local development against the aaPanel `aftrdev` database, use the dedicated `aftrdev` login and put the connection settings in `backend/.env` or its local override `backend/.env.local`.

```dotenv
DB_HOST=187.127.165.118
DB_PORT=5443
DB_NAME=aftrdev
DB_USER=aftrdev
DB_PASSWORD=<database password>
DB_SSL=true
DB_SSL_CA_FILE=<absolute path to the trusted PostgreSQL endpoint certificate>
PGSSLNEGOTIATION=direct
```

The aaPanel PostgreSQL build lacks TLS support. Nginx on the database server accepts TLS on port `5443` and forwards the PostgreSQL connection to port `5432` with a dedicated loopback source address. UFW and Nginx allow the developer's current public IP. PostgreSQL allows only the `aftrdev` role to reach the `aftrdev` database through this forwarding address. Update the IP in UFW and Nginx if the developer changes networks. Get the server certificate through a trusted channel and replace the local copy when the server certificate is renewed.

NestJS connects directly to PostgreSQL. Configure only the dedicated AFTR database login and keep its credentials out of the frontend environment.

Keep the Supabase project URL and service key available for reminder attachments. The current event image URLs also point to Supabase Storage. Database exports carry URLs and attachment metadata. Object files remain in Storage.

## Snapshot and switch

Create a new destination for the final sync. Pause booking, organizer and reminder writes before running the statements in [export-aftr-postgres.sql](../scripts/export-aftr-postgres.sql) in the source SQL Editor. Download the schema and data results as separate CSVs. Apply its schema and business records with `scripts/restore-aftr-postgres.py`, passing the schema CSV first and data CSV second. Use PostgreSQL 18, provision the `aftr_app` role, and run the output through `psql -v ON_ERROR_STOP=1` against the empty target database. The restore checks the contents of each imported table in the transaction.

The schema CSV contains `kind` and `definition` columns with JSON entries for `tables`, `constraints`, `indexes`, `functions` and `triggers`. The data CSV contains `table_name`, `row_count` and `row_payload`, with one JSON array per table. The restore script enumerates the business tables and rejects unexpected schema changes. Protect the CSVs and backup archives because they contain customer and booking information.

The snapshot leaves OTP challenges, session tokens and reminder-worker heartbeat records behind. Customers will sign in again when the site switches. Confirm the booking and check-in counts, paid order flow, account access and reminder queue before enabling writes. Run only one reminder worker against the active database.

The initial verified archive on the server is `/var/backups/aftr/initial-verified.dump`. Compare current source counts against the copy again at cutover. Keep Supabase intact through the verification window. Any AFTR records written after a switch need to be reconciled before switching the live app back to the earlier data source.
