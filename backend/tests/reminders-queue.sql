-- Run ONLY in an empty, disposable PostgreSQL database: psql -v ON_ERROR_STOP=1 -f tests/reminders-queue.sql
begin;
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema storage;
create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint);
create table public.events(id uuid primary key);
\ir ../database/migrations/reminder-emails.sql

insert into events values ('11111111-1111-4111-8111-111111111111');
do $$
declare campaign uuid := '22222222-2222-4222-8222-222222222222'; job email_reminder_deliveries; other_job email_reminder_deliveries; payload jsonb;
begin
  payload := '[{"key":"booking-1","email":"same@example.com","subject":"Hi","html":"Hi","text":"Hi","asset_ids":[],"inline_ids":[]},{"key":"booking-2","email":"same@example.com","subject":"Hi","html":"Hi","text":"Hi","asset_ids":[],"inline_ids":[]}]';
  perform queue_email_reminder(campaign,'11111111-1111-4111-8111-111111111111','fingerprint','Hi','Hello',now(),payload);
  perform queue_email_reminder(campaign,'11111111-1111-4111-8111-111111111111','fingerprint','Hi','Hello',now(),payload);
  assert (select count(*) from email_reminder_deliveries) = 2, 'Idempotency failed';
  begin
    perform queue_email_reminder(campaign,'11111111-1111-4111-8111-111111111111','different','Hi','Hello',now(),payload);
    raise exception 'Different content was accepted';
  exception when raise_exception then
    if sqlerrm = 'Different content was accepted' then raise; end if;
  end;
  select * into job from claim_email_reminder();
  select * into other_job from claim_email_reminder();
  assert job.id <> other_job.id, 'A delivery was claimed twice';
  perform finish_email_reminder(job.id,job.lease_token,'sent',null);
  perform finish_email_reminder(other_job.id,other_job.lease_token,'failed','Asset missing');
  assert (select status from email_reminder_campaigns where id=campaign) = 'completed_with_errors';
  assert not exists(select 1 from claim_email_reminder()), 'Failed delivery retried automatically';
  perform queue_email_reminder('33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111','future','Hi','Hello',now()+interval '1 day',payload);
  assert not exists(select 1 from claim_email_reminder()), 'Scheduled mail claimed too early';
  perform cancel_email_reminder('33333333-3333-4333-8333-333333333333');
  assert not exists(select 1 from email_reminder_deliveries where campaign_id='33333333-3333-4333-8333-333333333333' and status='pending');
  perform queue_email_reminder('44444444-4444-4444-8444-444444444444','11111111-1111-4111-8111-111111111111','crash','Hi','Hello',now(),payload);
  select * into job from claim_email_reminder();
  update email_reminder_deliveries set claimed_at=now()-interval '16 minutes' where id=job.id;
  select * into other_job from claim_email_reminder();
  assert (select status from email_reminder_deliveries where id=job.id) = 'uncertain', 'Stale send was not quarantined';
  assert other_job.id <> job.id, 'Ambiguous message retried';
  assert not has_table_privilege('anon','email_reminder_deliveries','SELECT'), 'Anonymous recipient access';
  assert not has_function_privilege('anon','claim_email_reminder()','EXECUTE'), 'Anonymous send access';
end $$;
rollback;
\echo Reminder queue SQL tests passed.
