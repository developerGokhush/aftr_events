-- Run each statement separately in the source SQL Editor and download each result as CSV.
WITH definitions AS (
  SELECT c.oid, c.relname
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'r'
)
SELECT 'tables' AS kind, jsonb_agg(jsonb_build_object(
  'table', d.relname, 'columns', (
    SELECT jsonb_agg(jsonb_build_object(
      'name', a.attname, 'type', format_type(a.atttypid, a.atttypmod),
      'default', pg_get_expr(ad.adbin, ad.adrelid), 'required', a.attnotnull,
      'generated', a.attgenerated, 'identity', a.attidentity
    ) ORDER BY a.attnum)
    FROM pg_attribute a LEFT JOIN pg_attrdef ad ON ad.adrelid = a.attrelid AND ad.adnum = a.attnum
    WHERE a.attrelid = d.oid AND a.attnum > 0 AND NOT a.attisdropped
  )
))::text AS definition FROM definitions d
UNION ALL
SELECT 'constraints', coalesce(jsonb_agg(jsonb_build_object(
  'table', d.relname, 'name', q.conname, 'sql', pg_get_constraintdef(q.oid, true), 'type', q.contype
)), '[]')::text FROM pg_constraint q JOIN definitions d ON d.oid = q.conrelid
UNION ALL
SELECT 'indexes', coalesce(jsonb_agg(pg_get_indexdef(i.indexrelid)), '[]')::text
FROM pg_index i JOIN definitions d ON d.oid = i.indrelid
WHERE NOT EXISTS (SELECT 1 FROM pg_constraint q WHERE q.conindid = i.indexrelid AND q.contype IN ('u', 'p', 'x'))
UNION ALL
SELECT 'functions', coalesce(jsonb_agg(jsonb_build_object(
  'name', p.proname, 'sql', pg_get_functiondef(p.oid)
)), '[]')::text
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.prokind = 'f'
  AND NOT EXISTS (SELECT 1 FROM pg_depend dep WHERE dep.classid = 'pg_proc'::regclass AND dep.objid = p.oid AND dep.deptype = 'e')
UNION ALL
SELECT 'triggers', coalesce(jsonb_agg(pg_get_triggerdef(t.oid, true)), '[]')::text
FROM pg_trigger t JOIN definitions d ON d.oid = t.tgrelid WHERE NOT t.tgisinternal;

SELECT 'events' AS table_name, count(*) AS row_count, coalesce(jsonb_agg(to_jsonb(t)), '[]')::text AS row_payload FROM public.events t
UNION ALL SELECT 'ticket_types', count(*), coalesce(jsonb_agg(to_jsonb(t)), '[]')::text FROM public.ticket_types t
UNION ALL SELECT 'bookings', count(*), coalesce(jsonb_agg(to_jsonb(t)), '[]')::text FROM public.bookings t
UNION ALL SELECT 'scanned_tickets', count(*), coalesce(jsonb_agg(to_jsonb(t)), '[]')::text FROM public.scanned_tickets t
UNION ALL SELECT 'coupons', count(*), coalesce(jsonb_agg(to_jsonb(t)), '[]')::text FROM public.coupons t
UNION ALL SELECT 'aftr_site_settings', count(*), coalesce(jsonb_agg(to_jsonb(t)), '[]')::text FROM public.aftr_site_settings t
UNION ALL SELECT 'aftr_content', count(*), coalesce(jsonb_agg(to_jsonb(t)), '[]')::text FROM public.aftr_content t
UNION ALL SELECT 'aftr_enquiries', count(*), coalesce(jsonb_agg(to_jsonb(t)), '[]')::text FROM public.aftr_enquiries t
UNION ALL SELECT 'aftr_offer_claims', count(*), coalesce(jsonb_agg(to_jsonb(t)), '[]')::text FROM public.aftr_offer_claims t
UNION ALL SELECT 'aftr_customers', count(*), coalesce(jsonb_agg(to_jsonb(t)), '[]')::text FROM public.aftr_customers t
UNION ALL SELECT 'aftr_dining_reservations', count(*), coalesce(jsonb_agg(to_jsonb(t)), '[]')::text FROM public.aftr_dining_reservations t
UNION ALL SELECT 'email_reminder_assets', count(*), coalesce(jsonb_agg(to_jsonb(t)), '[]')::text FROM public.email_reminder_assets t
UNION ALL SELECT 'email_reminder_campaigns', count(*), coalesce(jsonb_agg(to_jsonb(t)), '[]')::text FROM public.email_reminder_campaigns t
UNION ALL SELECT 'email_reminder_deliveries', count(*), coalesce(jsonb_agg(to_jsonb(t)), '[]')::text FROM public.email_reminder_deliveries t;
