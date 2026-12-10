-- Apply after aftr-platform.sql. Supabase Auth provides auth.users and auth.uid().
begin;

alter table public.aftr_offer_claims
  add column if not exists customer_id uuid references auth.users(id) on delete set null;

create unique index if not exists aftr_offer_claim_customer_unique
  on public.aftr_offer_claims (offer_id, customer_id);

create index if not exists aftr_offer_claim_customer_recent
  on public.aftr_offer_claims (customer_id, created_at desc, id);

create index if not exists aftr_booking_customer_email_recent
  on public.bookings (lower(btrim(user_email)), created_at desc, id);

create or replace function public.aftr_my_bookings()
returns table (id uuid, created_at timestamptz, event_name text, event_date text, event_venue text)
language sql stable security definer set search_path = '' as $$
  select b.id, b.created_at, e.name, e.date, e.venue
  from auth.users u
  join public.bookings b on lower(btrim(b.user_email)) = lower(btrim(u.email))
  left join public.events e on e.id = b.event_id
  where u.id = auth.uid() and u.email_confirmed_at is not null;
$$;

create or replace function public.aftr_my_offer_passes()
returns table (id uuid, created_at timestamptz, offer_title text, cafe_title text, redeemed_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, c.created_at, c.offer_title, c.cafe_title, c.redeemed_at
  from public.aftr_offer_claims c
  join auth.users u on u.id = c.customer_id
  where u.id = auth.uid() and u.email_confirmed_at is not null;
$$;

create or replace function public.aftr_claim_customer_offer(offer_id uuid)
returns uuid language sql security definer set search_path = '' as $$
  insert into public.aftr_offer_claims as claim (offer_id, offer_title, cafe_title, customer_id)
  select offer.id, offer.title, cafe.title, u.id
  from public.aftr_content offer
  join public.aftr_content cafe on cafe.id = offer.cafe_id and cafe.kind = 'cafe'
  join auth.users u on u.id = auth.uid() and u.email_confirmed_at is not null
  where offer.id = aftr_claim_customer_offer.offer_id
    and offer.kind = 'offer' and offer.published and cafe.published
  on conflict (offer_id, customer_id) do update set customer_id = excluded.customer_id
  returning claim.id;
$$;

create or replace function public.aftr_save_customer_offer(pass_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.aftr_offer_claims c set customer_id = u.id
  from auth.users u
  where c.id = pass_id and u.id = auth.uid() and u.email_confirmed_at is not null
    and (c.customer_id is null or c.customer_id = u.id);
  return found;
exception when unique_violation then
  return false;
end;
$$;

revoke all on function public.aftr_my_bookings() from public, anon, authenticated;
revoke all on function public.aftr_my_offer_passes() from public, anon, authenticated;
revoke all on function public.aftr_claim_customer_offer(uuid) from public, anon, authenticated;
revoke all on function public.aftr_save_customer_offer(uuid) from public, anon, authenticated;
grant execute on function public.aftr_my_bookings() to authenticated;
grant execute on function public.aftr_my_offer_passes() to authenticated;
grant execute on function public.aftr_claim_customer_offer(uuid) to authenticated;
grant execute on function public.aftr_save_customer_offer(uuid) to authenticated;

create or replace function public.aftr_admin_customers(search_text text, target_id uuid)
returns table (
  id uuid, email text, verified_at timestamptz, created_at timestamptz,
  last_sign_in_at timestamptz, booking_count bigint, offer_count bigint
)
language sql stable security definer set search_path = '' as $$
  select u.id, u.email::text, u.email_confirmed_at, u.created_at, u.last_sign_in_at,
    (select count(*) from public.bookings b where u.email_confirmed_at is not null
      and lower(btrim(b.user_email)) = lower(btrim(u.email))),
    (select count(*) from public.aftr_offer_claims c where c.customer_id = u.id)
  from auth.users u
  where nullif(btrim(u.email), '') is not null and (target_id is null or u.id = target_id)
    and (search_text is null or strpos(lower(u.email), lower(btrim(search_text))) > 0);
$$;

create or replace function public.aftr_admin_customer_bookings(target_id uuid)
returns table (id uuid, created_at timestamptz, event_name text, event_date text, checked_in boolean)
language sql stable security definer set search_path = '' as $$
  select b.id, b.created_at, e.name, e.date,
    exists (select 1 from public.scanned_tickets s where s.booking_id = b.id)
  from auth.users u
  join public.bookings b on lower(btrim(b.user_email)) = lower(btrim(u.email))
  left join public.events e on e.id = b.event_id
  where u.id = target_id and u.email_confirmed_at is not null;
$$;

revoke all on function public.aftr_admin_customers(text, uuid) from public, anon, authenticated;
revoke all on function public.aftr_admin_customer_bookings(uuid) from public, anon, authenticated;
grant execute on function public.aftr_admin_customers(text, uuid) to service_role;
grant execute on function public.aftr_admin_customer_bookings(uuid) to service_role;

notify pgrst, 'reload schema';
commit;
