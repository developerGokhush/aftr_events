-- Apply after aftr-first-party-auth.sql.
begin;
set local lock_timeout = '5s';

alter table public.aftr_customers
  add column if not exists display_name text check (char_length(display_name) between 1 and 80),
  add column if not exists contact_phone text check (contact_phone ~ '^\+?[0-9]{7,15}$');

notify pgrst, 'reload schema';
commit;
