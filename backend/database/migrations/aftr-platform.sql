-- Apply after aftr-event-editor.sql when deploying the matching application.
begin;

alter table public.bookings add column if not exists coupon_code text;

create table if not exists public.aftr_site_settings (
  id boolean primary key default true check (id),
  content jsonb not null default '{}'::jsonb
);

create table if not exists public.aftr_content (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('cafe', 'offer', 'service', 'case', 'package')),
  slug text not null,
  title text not null,
  description text not null default '',
  image_url text not null default '',
  label text not null default '',
  locality text not null default '',
  details text not null default '',
  link_url text not null default '',
  cafe_id uuid references public.aftr_content(id) on delete restrict,
  published boolean not null default false,
  sort_order integer not null default 0,
  unique (kind, slug),
  check ((kind = 'offer') = (cafe_id is not null))
);

create table if not exists public.aftr_enquiries (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('General', 'Host an event', 'Café partnership', 'Marketing project', 'Newsletter')),
  name text not null,
  email text not null,
  message text not null,
  created_at timestamptz not null default now(),
  status text not null default 'new' check (status in ('new', 'in_progress', 'closed'))
);

create unique index if not exists aftr_newsletter_email
  on public.aftr_enquiries (email) where kind = 'Newsletter';

create table if not exists public.aftr_offer_claims (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.aftr_content(id) on delete restrict,
  offer_title text not null,
  cafe_title text not null,
  created_at timestamptz not null default now(),
  redeemed_at timestamptz
);

alter table public.aftr_site_settings enable row level security;
alter table public.aftr_content enable row level security;
alter table public.aftr_enquiries enable row level security;
alter table public.aftr_offer_claims enable row level security;
grant select on public.aftr_site_settings, public.aftr_content to anon, authenticated;
grant all on public.aftr_site_settings, public.aftr_content, public.aftr_enquiries, public.aftr_offer_claims to service_role;
revoke all on public.aftr_enquiries, public.aftr_offer_claims from anon, authenticated;
revoke insert, update, delete on public.events, public.ticket_types, public.coupons from anon, authenticated;
revoke all on public.bookings, public.scanned_tickets from anon, authenticated;
grant select on public.events, public.ticket_types, public.coupons to anon, authenticated;
grant all on public.events, public.ticket_types, public.coupons, public.bookings, public.scanned_tickets to service_role;
create index if not exists aftr_booking_payment_lookup on public.bookings (payment_id);

drop policy if exists aftr_public_settings on public.aftr_site_settings;
create policy aftr_public_settings on public.aftr_site_settings for select to anon, authenticated using (true);
drop policy if exists aftr_published_content on public.aftr_content;
create policy aftr_published_content on public.aftr_content for select to anon, authenticated using (published);
create or replace function public.aftr_claim_offer(offer_id uuid)
returns uuid language sql set search_path = '' as $$
  insert into public.aftr_offer_claims (offer_id, offer_title, cafe_title)
  select offer.id, offer.title, cafe.title
  from public.aftr_content offer
  join public.aftr_content cafe on cafe.id = offer.cafe_id and cafe.kind = 'cafe'
  where offer.id = aftr_claim_offer.offer_id and offer.kind = 'offer' and offer.published and cafe.published
  returning id;
$$;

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

revoke all on function public.aftr_claim_offer(uuid) from public, anon, authenticated;
grant execute on function public.aftr_claim_offer(uuid) to service_role;
notify pgrst, 'reload schema';

commit;
