-- Apply after the platform and dining tables exist.
begin;
set local lock_timeout = '5s';

create table if not exists public.aftr_customers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(btrim(email))),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  last_sign_in_at timestamptz
);

create table if not exists public.aftr_customer_otps (
  email text primary key,
  challenge uuid not null,
  code_hash text not null,
  issued_at timestamptz not null,
  attempts smallint not null default 0,
  used boolean not null default false,
  hour_started_at timestamptz not null,
  hour_requests smallint not null
);
create index if not exists aftr_customer_otp_issued on public.aftr_customer_otps (issued_at);

create table if not exists public.aftr_customer_sessions (
  token_hash text primary key,
  customer_id uuid not null references public.aftr_customers(id) on delete cascade,
  expires_at timestamptz not null
);
create index if not exists aftr_customer_session_expiry on public.aftr_customer_sessions (expires_at);
create index if not exists aftr_customer_session_owner on public.aftr_customer_sessions (customer_id);

-- Preserve existing ownership IDs when importing customers from the former auth system.
alter table public.aftr_offer_claims add column if not exists customer_id uuid;
insert into public.aftr_customers (id, email, verified_at, created_at, last_sign_in_at)
select distinct on (lower(btrim(u.email))) u.id, lower(btrim(u.email)), u.email_confirmed_at, coalesce(u.created_at, now()), u.last_sign_in_at
from auth.users u where nullif(btrim(u.email), '') is not null
order by lower(btrim(u.email)),
  (exists (select 1 from public.aftr_offer_claims c where c.customer_id = u.id) or
   exists (select 1 from public.aftr_dining_reservations d where d.customer_id = u.id)) desc,
  u.email_confirmed_at desc nulls last, u.created_at, u.id
on conflict (email) do nothing;

-- If multiple legacy identities share an email and own records, stop rather than reassign ownership.
alter table public.aftr_offer_claims drop constraint if exists aftr_offer_claims_customer_id_fkey;
alter table public.aftr_offer_claims add constraint aftr_offer_claims_customer_id_fkey
  foreign key (customer_id) references public.aftr_customers(id) on delete set null;
alter table public.aftr_dining_reservations drop constraint if exists aftr_dining_reservations_customer_id_fkey;
alter table public.aftr_dining_reservations add constraint aftr_dining_reservations_customer_id_fkey
  foreign key (customer_id) references public.aftr_customers(id) on delete cascade;

create unique index if not exists aftr_offer_claim_customer_unique on public.aftr_offer_claims (offer_id, customer_id);
create index if not exists aftr_offer_claim_customer_recent on public.aftr_offer_claims (customer_id, created_at desc, id);
create index if not exists aftr_booking_customer_email_recent on public.bookings (lower(btrim(user_email)), created_at desc, id);

alter table public.aftr_customers enable row level security;
alter table public.aftr_customer_otps enable row level security;
alter table public.aftr_customer_sessions enable row level security;
revoke all on public.aftr_customers, public.aftr_customer_otps, public.aftr_customer_sessions from public, anon, authenticated;
grant select, insert, update on public.aftr_customers to service_role;
grant select, insert, update, delete on public.aftr_customer_otps, public.aftr_customer_sessions to service_role;

create or replace function public.aftr_issue_customer_otp(target_email text, new_challenge uuid, new_hash text)
returns boolean language plpgsql set search_path = '' as $$
declare
  issued timestamptz := now();
  previous public.aftr_customer_otps%rowtype;
  same_hour boolean;
begin
  perform pg_advisory_xact_lock(hashtextextended(target_email, 418));
  select * into previous from public.aftr_customer_otps where email = target_email;
  same_hour := coalesce(previous.hour_started_at > issued - interval '1 hour', false);
  if previous.issued_at > issued - interval '1 minute' or (same_hour and previous.hour_requests >= 5) then
    return false;
  end if;

  perform pg_advisory_xact_lock(418, 1);
  if (select count(*) from public.aftr_customer_otps where issued_at > issued - interval '1 minute') >= 60 then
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

create or replace function public.aftr_verify_customer_otp(target_email text, target_challenge uuid, candidate_hash text, new_token_hash text)
returns text language plpgsql set search_path = '' as $$
declare
  verified timestamptz := now();
  otp public.aftr_customer_otps%rowtype;
  owner_id uuid;
begin
  select * into otp from public.aftr_customer_otps where email = target_email for update;
  if not found or otp.challenge <> target_challenge or otp.used or otp.issued_at <= verified - interval '5 minutes' then
    return 'invalid';
  end if;
  if otp.attempts >= 5 then return 'locked'; end if;

  if otp.code_hash <> candidate_hash then
    update public.aftr_customer_otps set attempts = attempts + 1 where email = target_email;
    return case when otp.attempts = 4 then 'locked' else 'invalid' end;
  end if;

  update public.aftr_customer_otps set used = true where email = target_email;
  insert into public.aftr_customers (email, verified_at, last_sign_in_at)
  values (target_email, verified, verified)
  on conflict (email) do update set verified_at = coalesce(aftr_customers.verified_at, excluded.verified_at), last_sign_in_at = excluded.last_sign_in_at
  returning id into owner_id;
  insert into public.aftr_customer_sessions (token_hash, customer_id, expires_at)
  values (new_token_hash, owner_id, verified + interval '7 days');
  return 'verified';
end $$;

create or replace function public.aftr_admin_customers(search_text text, target_id uuid)
returns table (id uuid, email text, verified_at timestamptz, created_at timestamptz, last_sign_in_at timestamptz, booking_count bigint, offer_count bigint)
language sql stable security invoker set search_path = '' as $$
  select u.id, u.email, u.verified_at, u.created_at, u.last_sign_in_at,
    (select count(*) from public.bookings b where u.verified_at is not null and lower(btrim(b.user_email)) = u.email),
    (select count(*) from public.aftr_offer_claims c where c.customer_id = u.id)
  from public.aftr_customers u
  where (target_id is null or u.id = target_id) and (search_text is null or strpos(u.email, lower(btrim(search_text))) > 0);
$$;

create or replace function public.aftr_account_bookings(target_id uuid)
returns table (id uuid, created_at timestamptz, event_name text, event_date text, event_venue text, checked_in boolean)
language sql stable security invoker set search_path = '' as $$
  select b.id, b.created_at, e.name, e.date, e.venue,
    exists (select 1 from public.scanned_tickets s where s.booking_id = b.id)
  from public.aftr_customers u
  join public.bookings b on lower(btrim(b.user_email)) = u.email
  left join public.events e on e.id = b.event_id
  where u.id = target_id and u.verified_at is not null;
$$;

create or replace function public.aftr_claim_account_offer(target_customer uuid, target_offer uuid)
returns uuid language sql set search_path = '' as $$
  insert into public.aftr_offer_claims (offer_id, offer_title, cafe_title, customer_id)
  select offer.id, offer.title, cafe.title, customer.id
  from public.aftr_content offer
  join public.aftr_content cafe on cafe.id = offer.cafe_id and cafe.kind = 'cafe' and cafe.published
  join public.aftr_customers customer on customer.id = target_customer and customer.verified_at is not null
  where offer.id = target_offer and offer.kind = 'offer' and offer.published
  on conflict (offer_id, customer_id) do update set customer_id = excluded.customer_id
  returning id;
$$;

create or replace function public.aftr_save_account_offer(target_customer uuid, target_pass uuid)
returns boolean language plpgsql set search_path = '' as $$
begin
  update public.aftr_offer_claims c set customer_id = customer.id
  from public.aftr_customers customer
  where c.id = target_pass and customer.id = target_customer and customer.verified_at is not null
    and (c.customer_id is null or c.customer_id = customer.id);
  return found;
exception when unique_violation then return false;
end $$;

revoke all on function public.aftr_issue_customer_otp(text, uuid, text), public.aftr_verify_customer_otp(text, uuid, text, text),
  public.aftr_admin_customers(text, uuid), public.aftr_account_bookings(uuid),
  public.aftr_claim_account_offer(uuid, uuid), public.aftr_save_account_offer(uuid, uuid) from public, anon, authenticated;
grant execute on function public.aftr_issue_customer_otp(text, uuid, text), public.aftr_verify_customer_otp(text, uuid, text, text),
  public.aftr_admin_customers(text, uuid), public.aftr_account_bookings(uuid),
  public.aftr_claim_account_offer(uuid, uuid), public.aftr_save_account_offer(uuid, uuid) to service_role;

do $$
declare fn regprocedure;
begin
  foreach fn in array array[to_regprocedure('public.aftr_my_bookings()'), to_regprocedure('public.aftr_my_offer_passes()'),
    to_regprocedure('public.aftr_claim_customer_offer(uuid)'), to_regprocedure('public.aftr_save_customer_offer(uuid)'),
    to_regprocedure('public.aftr_admin_customer_bookings(uuid)')]
  loop
    if fn is not null then execute format('revoke all on function %s from public, anon, authenticated, service_role', fn); end if;
  end loop;
end $$;

notify pgrst, 'reload schema';
commit;
