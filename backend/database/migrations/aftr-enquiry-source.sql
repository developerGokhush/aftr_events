-- Apply after aftr-platform.sql. Existing enquiries keep an unknown source.
begin;
set local lock_timeout = '5s';

alter table public.aftr_enquiries
  add column if not exists source text
  check (source in ('contact', 'host', 'cafe', 'marketing', 'about'));

commit;
