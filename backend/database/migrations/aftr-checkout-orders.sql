begin;
set local lock_timeout = '5s';

create table if not exists public.aftr_checkout_orders (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  customer_id uuid not null references public.aftr_customers(id) on delete cascade,
  attempt uuid not null,
  snapshot jsonb not null,
  pay_until timestamptz not null,
  hold_until timestamptz not null,
  provider_order_id text unique,
  review_payment_id text,
  review_at timestamptz,
  booking_id uuid references public.bookings(id) on delete set null,
  unique (customer_id, event_id, attempt)
);

create index if not exists aftr_checkout_orders_inventory
  on public.aftr_checkout_orders (event_id, hold_until) where booking_id is null;
create index if not exists aftr_checkout_orders_review
  on public.aftr_checkout_orders (event_id, review_at desc) where booking_id is null and review_at is not null;

alter table public.aftr_checkout_orders enable row level security;
revoke all on public.aftr_checkout_orders from public, anon, authenticated;
grant select, insert, update, delete on public.aftr_checkout_orders to service_role;

-- Keep the existing OTP limits unless the backend supplies a tested provider quota.
create or replace function public.aftr_issue_customer_otp(target_email text, new_challenge uuid, new_hash text, minute_limit integer)
returns boolean language plpgsql set search_path = '' as $$
declare
  issued timestamptz;
  previous public.aftr_customer_otps%rowtype;
  same_hour boolean;
begin
  perform pg_advisory_xact_lock(hashtextextended(target_email, 418));
  issued := clock_timestamp();
  select * into previous from public.aftr_customer_otps where email = target_email;
  same_hour := coalesce(previous.hour_started_at > issued - interval '1 hour', false);
  if previous.issued_at > issued - interval '1 minute' or (same_hour and previous.hour_requests >= 5) then
    return false;
  end if;

  perform pg_advisory_xact_lock(418, 1);
  issued := clock_timestamp();
  if (select count(*) from public.aftr_customer_otps where issued_at > issued - interval '1 minute') >= least(greatest(minute_limit, 60), 1500) then
    return false;
  end if;

  insert into public.aftr_customer_otps (email, challenge, code_hash, issued_at, hour_started_at, hour_requests)
  values (target_email, new_challenge, new_hash, issued,
    case when same_hour then previous.hour_started_at else issued end,
    case when same_hour then previous.hour_requests + 1 else 1 end)
  on conflict (email) do update set challenge = excluded.challenge, code_hash = excluded.code_hash,
    issued_at = excluded.issued_at, attempts = 0, used = false,
    hour_started_at = excluded.hour_started_at, hour_requests = excluded.hour_requests;

  delete from public.aftr_customer_otps where issued_at < issued - interval '1 day';
  delete from public.aftr_customer_sessions where expires_at <= issued;
  return true;
end $$;

revoke all on function public.aftr_issue_customer_otp(text, uuid, text, integer) from public, anon, authenticated;
grant execute on function public.aftr_issue_customer_otp(text, uuid, text, integer) to service_role;
commit;
