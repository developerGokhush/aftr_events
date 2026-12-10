-- Apply after the AFTR content tables exist.
begin;
set local lock_timeout = '5s';

create table if not exists public.aftr_dining_reservations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users(id) on delete cascade,
  customer_email text not null,
  cafe_id uuid not null references public.aftr_content(id) on delete restrict,
  cafe_title text not null,
  starts_at timestamptz not null,
  guests smallint not null check (guests between 1 and 20),
  status text not null default 'requested' check (status in ('requested', 'payment_due', 'confirmed', 'declined')),
  amount_due integer not null default 0 check (amount_due = 0 or amount_due between 100 and 10000000),
  payment_link_id text unique,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  check (status <> 'payment_due' or (amount_due > 0 and paid_at is null)),
  check (status <> 'confirmed' or amount_due = 0 or (payment_link_id is not null and paid_at is not null))
);

create index if not exists aftr_dining_customer on public.aftr_dining_reservations (customer_id, created_at desc, id);
create index if not exists aftr_dining_admin on public.aftr_dining_reservations (created_at desc, id);
create unique index if not exists aftr_dining_unique_request
  on public.aftr_dining_reservations (customer_id, cafe_id, starts_at) where status <> 'declined';

alter table public.aftr_dining_reservations enable row level security;
revoke all on public.aftr_dining_reservations from public, anon, authenticated;
grant select, insert, update on public.aftr_dining_reservations to service_role;
notify pgrst, 'reload schema';
commit;
