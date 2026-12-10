-- Checkout uses the existing event coupons and booking tables.
begin;
set local lock_timeout = '5s';

alter table public.coupons
  add column if not exists is_active boolean not null default true,
  add column if not exists code_key text generated always as (upper(btrim(name))) stored;
create unique index if not exists aftr_event_coupon_key on public.coupons (event_id, code_key);
grant select, insert, update on public.coupons to service_role;

alter table public.bookings add column if not exists coupon_code text;
create index if not exists aftr_booking_payment_lookup on public.bookings (payment_id);

create or replace function public.aftr_record_booking(booking_fields jsonb)
returns table (id uuid, inserted boolean) language plpgsql set search_path = '' as $$
declare
  fields public.bookings%rowtype;
  booking_id uuid;
begin
  fields := jsonb_populate_record(null::public.bookings, booking_fields);
  perform pg_advisory_xact_lock(hashtextextended(fields.payment_id, 0));
  select b.id into booking_id from public.bookings b where b.payment_id = fields.payment_id limit 1;

  if booking_id is not null then
    return query select booking_id, false;
    return;
  end if;

  insert into public.bookings as b (event_id, payment_id, user_name, user_email, user_phone, tickets, coupon_code)
    values (fields.event_id, fields.payment_id, fields.user_name, fields.user_email, fields.user_phone, fields.tickets, fields.coupon_code)
    returning b.id into booking_id;
  return query select booking_id, true;
end;
$$;

revoke all on function public.aftr_record_booking(jsonb) from public, anon, authenticated;
grant execute on function public.aftr_record_booking(jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
