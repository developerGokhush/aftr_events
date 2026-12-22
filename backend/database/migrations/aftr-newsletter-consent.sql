begin;
set local lock_timeout = '5s';

alter table public.aftr_enquiries
  add column if not exists newsletter_consent_at timestamptz,
  add column if not exists newsletter_consent_version text,
  add column if not exists newsletter_withdrawn_at timestamptz;
commit;
