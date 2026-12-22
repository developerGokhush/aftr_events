"""Build a transactional restore for a new AFTR database from SQL Editor CSV exports."""
import csv
import json
import re
import sys
from pathlib import Path

TABLES = {
    "events", "ticket_types", "bookings", "scanned_tickets", "coupons", "aftr_site_settings",
    "aftr_content", "aftr_enquiries", "aftr_offer_claims", "aftr_customers", "aftr_dining_reservations",
    "email_reminder_assets", "email_reminder_campaigns", "email_reminder_deliveries",
}
EMPTY_TABLES = {"aftr_customer_otps", "aftr_customer_sessions", "email_reminder_worker_state"}
LEGACY_FUNCTIONS = {"rls_auto_enable", "aftr_admin_customer_bookings"}


def quote(identifier):
    return '"' + identifier.replace('"', '""') + '"'


def literal(value):
    return "'" + value.replace("'", "''") + "'"


def relation(name):
    return "public." + quote(name)


def read_csv(path):
    csv.field_size_limit(sys.maxsize)
    with path.open(newline="", encoding="utf-8-sig") as source:
        return list(csv.DictReader(source))


def restore(schema_file, data_file):
    schema = {row["kind"]: json.loads(row["definition"]) for row in read_csv(schema_file)}
    data_rows = read_csv(data_file)
    data = {row["table_name"]: row for row in data_rows}
    if set(data) != TABLES or len(data) != len(data_rows):
        raise ValueError("The export must have one row for every AFTR business table.")
    tables = {table["table"]: table for table in schema["tables"]}
    if set(tables) != TABLES | EMPTY_TABLES:
        raise ValueError("Source tables changed. Review the export and migration allowlist.")
    for name, row in data.items():
        records = json.loads(row["row_payload"])
        allowed = {column["name"] for column in tables[name]["columns"]}
        if len(records) != int(row["row_count"]) or any(set(item) != allowed for item in records):
            raise ValueError(f"Missing records or columns in the {name} export.")

    yield "BEGIN;"
    yield "SET LOCAL standard_conforming_strings = on;"
    yield "SET LOCAL TIME ZONE 'UTC';"
    yield "CREATE SCHEMA IF NOT EXISTS extensions;"
    yield 'CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;'
    yield "SET LOCAL search_path = public, extensions;"
    for name, table in tables.items():
        parts = []
        for column in table["columns"]:
            sql = f'{quote(column["name"])} {column["type"]}'
            if column["identity"]:
                sql += " GENERATED " + ("ALWAYS" if column["identity"] == "a" else "BY DEFAULT") + " AS IDENTITY"
            elif column["generated"]:
                sql += f' GENERATED ALWAYS AS ({column["default"]}) STORED'
            elif column["default"] is not None:
                sql += f' DEFAULT {column["default"]}'
            if column["required"]:
                sql += " NOT NULL"
            parts.append(sql)
        yield f'CREATE TABLE {relation(name)} ({", ".join(parts)});'

    for name, row in data.items():
        cols = ", ".join(quote(c["name"]) for c in tables[name]["columns"] if not c["generated"])
        digest_source = literal(row["row_payload"])
        yield f"INSERT INTO {relation(name)} ({cols}) OVERRIDING SYSTEM VALUE SELECT {cols} FROM jsonb_populate_recordset(NULL::{relation(name)}, {digest_source}::jsonb);"
        yield f"""DO $verify$ BEGIN
          IF EXISTS (SELECT to_jsonb(t) FROM {relation(name)} t EXCEPT ALL SELECT value FROM jsonb_array_elements({digest_source}::jsonb))
          OR EXISTS (SELECT value FROM jsonb_array_elements({digest_source}::jsonb) EXCEPT ALL SELECT to_jsonb(t) FROM {relation(name)} t)
          THEN RAISE EXCEPTION 'Data verification failed for %', {literal(name)};
          END IF;
        END $verify$;"""

    constraints = sorted(schema["constraints"], key=lambda item: item["type"] == "f")
    for constraint in constraints:
        yield f'ALTER TABLE {relation(constraint["table"])} ADD CONSTRAINT {quote(constraint["name"])} {constraint["sql"]};'
    for sql in schema["indexes"]:
        yield sql.rstrip(";") + ";"
    for function in schema["functions"]:
        if function["name"] in LEGACY_FUNCTIONS:
            continue
        # Definitions come from pg_get_functiondef in the AFTR source database.
        if not re.fullmatch(r"(aftr|queue|claim|finish|cancel)_[a-z_]+", function["name"]):
            raise ValueError(f'Unexpected source function {function["name"]}.')
        yield function["sql"].rstrip(";\n") + ";"
    for trigger in schema["triggers"]:
        yield trigger.rstrip(";") + ";"
    yield "REVOKE ALL ON SCHEMA public FROM PUBLIC;"
    yield "REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;"
    yield "GRANT USAGE ON SCHEMA public, extensions TO aftr_app;"
    yield "GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO aftr_app;"
    yield "GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO aftr_app;"
    for name in tables:
        yield f"ALTER TABLE {relation(name)} ENABLE ROW LEVEL SECURITY;"
        yield f"CREATE POLICY aftr_app_access ON {relation(name)} FOR ALL TO aftr_app USING (true) WITH CHECK (true);"
    yield "COMMIT;"


if __name__ == "__main__":
    for statement in restore(Path(sys.argv[1]), Path(sys.argv[2])):
        print(statement)
