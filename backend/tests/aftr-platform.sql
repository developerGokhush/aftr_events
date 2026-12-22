-- Run against an isolated database after schema.sql, aftr-event-editor.sql and aftr-platform.sql.
begin;

do $$
declare
  saved_id uuid;
  current_edit timestamptz;
  tier_id uuid;
  first_booking record;
  second_booking record;
  saved_tickets jsonb;
  original_ticket jsonb := '{"name":"Pair","quantity":1,"price":199}'::jsonb;
  event_fields jsonb := '{
    "name":"AFTR platform regression fixture","is_active":false,
    "publication_status":"draft","is_featured":false
  }'::jsonb;
  tier_fields jsonb := '{"name":"Pair","price":199,"ticket_value":2,"ticket_limit":4,"is_listed":true}'::jsonb;
  booking_fields jsonb;
begin
  saved_id := public.aftr_save_event(null, event_fields, jsonb_build_array(tier_fields), null);
  select id into tier_id from public.ticket_types where event_id = saved_id;
  select edited_at into current_edit from public.events where id = saved_id;
  if tier_id is null or current_edit is null then
    raise exception 'Event and tier were not created together';
  end if;

  booking_fields := jsonb_build_object(
    'event_id', saved_id, 'payment_id', 'aftr-sql-regression-reference',
    'user_name', 'Fixture', 'user_email', 'aftr-fixture@example.net', 'user_phone', '9000000000',
    'tickets', jsonb_build_array(original_ticket)
  );
  select * into first_booking from public.aftr_record_booking(booking_fields);
  select * into second_booking from public.aftr_record_booking(booking_fields);
  if not first_booking.inserted or second_booking.inserted or first_booking.id <> second_booking.id then
    raise exception 'Recording a payment twice created a duplicate booking';
  end if;

  perform public.aftr_save_event(saved_id, event_fields,
    jsonb_build_array(tier_fields || jsonb_build_object('id', tier_id, 'name', 'Solo', 'ticket_value', 1)), current_edit);
  select tickets into saved_tickets from public.bookings where id = first_booking.id;
  if saved_tickets->0->>'id' <> tier_id::text or saved_tickets->0->>'ticket_value' <> '2' then
    raise exception 'Changing a ticket tier did not preserve the original booking admissions';
  end if;

  begin
    perform public.aftr_save_event(saved_id, event_fields, '[]', null);
    raise exception 'The stale event update unexpectedly succeeded';
  exception when sqlstate 'PT409' then
    null;
  end;
end $$;

set local role anon;

do $$
begin
  if exists (select 1 from public.events where name = 'AFTR platform regression fixture') then
    raise exception 'A draft was publicly readable';
  end if;
  if has_table_privilege(current_user, 'public.bookings', 'SELECT') or
    has_table_privilege(current_user, 'public.scanned_tickets', 'INSERT') or
    has_function_privilege(current_user, 'public.aftr_save_event(uuid,jsonb,jsonb,timestamptz)', 'EXECUTE') then
    raise exception 'An anonymous role had organizer privileges';
  end if;
end $$;

rollback;
