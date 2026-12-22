begin;
set local lock_timeout = '5s';
alter table public.aftr_checkout_orders add column if not exists event_terms_accepted_at timestamptz;
commit;
