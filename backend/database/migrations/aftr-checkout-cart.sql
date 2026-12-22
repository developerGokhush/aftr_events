begin;
set local lock_timeout = '5s';

create table if not exists public.aftr_checkout_cart (
  customer_id uuid not null references public.aftr_customers(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  attempt uuid not null,
  draft jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (customer_id, event_id)
);

alter table public.aftr_checkout_cart enable row level security;
revoke all on public.aftr_checkout_cart from public, anon, authenticated;
grant select, insert, update, delete on public.aftr_checkout_cart to service_role;

insert into public.aftr_checkout_cart (customer_id, event_id, attempt, draft)
select distinct on (customer_id, event_id) customer_id, event_id, attempt,
  jsonb_build_object('eventId', event_id, 'attempt', attempt, 'tickets', snapshot->'tickets',
    'coupon', snapshot->>'couponCode', 'attendee', (snapshot->'attendee') - 'email')
from public.aftr_checkout_orders
where booking_id is null and (hold_until > now() or review_at is not null)
order by customer_id, event_id, (review_at is not null) desc, hold_until desc
on conflict (customer_id, event_id) do nothing;
commit;
