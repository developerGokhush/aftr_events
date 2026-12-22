-- Run once in the Supabase SQL editor. All reminder data and files are server-only.
create table if not exists public.email_reminder_assets (
  id uuid primary key,
  name text not null,
  mime text not null,
  size integer not null check (size > 0 and size <= 3145728),
  path text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.email_reminder_campaigns (
  id uuid primary key,
  event_id uuid not null references public.events(id),
  fingerprint text not null,
  subject_template text not null,
  body_template text not null,
  scheduled_at timestamptz not null,
  status text not null default 'queued' check (status in ('queued','completed','completed_with_errors','cancelled')),
  total_count integer not null,
  created_at timestamptz not null default now()
);

create table if not exists public.email_reminder_deliveries (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.email_reminder_campaigns(id) on delete cascade,
  recipient_key text not null,
  email text not null,
  booking_id text,
  subject text not null,
  html text not null,
  text_body text not null,
  asset_ids uuid[] not null default '{}',
  inline_ids uuid[] not null default '{}',
  status text not null default 'pending' check (status in ('pending','sending','sent','failed','uncertain','cancelled')),
  lease_token uuid,
  claimed_at timestamptz,
  sent_at timestamptz,
  error text,
  unique (campaign_id, recipient_key)
);
create index if not exists email_reminder_due on public.email_reminder_campaigns(scheduled_at) where status = 'queued';
create index if not exists email_reminder_pending on public.email_reminder_deliveries(campaign_id, status);

create table if not exists public.email_reminder_worker_state (
  id integer primary key check(id=1),
  last_run timestamptz not null
);

alter table public.email_reminder_assets enable row level security;
alter table public.email_reminder_campaigns enable row level security;
alter table public.email_reminder_deliveries enable row level security;
alter table public.email_reminder_worker_state enable row level security;
revoke all on public.email_reminder_assets, public.email_reminder_campaigns, public.email_reminder_deliveries, public.email_reminder_worker_state from anon, authenticated;
grant all on public.email_reminder_assets, public.email_reminder_campaigns, public.email_reminder_deliveries, public.email_reminder_worker_state to service_role;

insert into storage.buckets (id, name, public, file_size_limit)
values ('reminder-assets', 'reminder-assets', false, 3145728)
on conflict (id) do nothing;

create or replace function public.queue_email_reminder(
  campaign_id uuid, selected_event uuid, content_fingerprint text,
  subject_template text, body_template text, send_at timestamptz, messages jsonb
) returns uuid language plpgsql security invoker set search_path = public as $$
declare existing_fingerprint text;
begin
  -- Duplicate browser submissions must return the same campaign, not another send.
  perform pg_advisory_xact_lock(hashtextextended(campaign_id::text, 0));
  select c.fingerprint into existing_fingerprint from email_reminder_campaigns c where c.id = campaign_id;
  if found then
    if existing_fingerprint <> content_fingerprint then raise exception 'This request ID was already used for different content.'; end if;
    return campaign_id;
  end if;
  if jsonb_array_length(messages) < 1 or jsonb_array_length(messages) > 2000 then raise exception 'Invalid recipient count.'; end if;
  insert into email_reminder_campaigns(id,event_id,fingerprint,subject_template,body_template,scheduled_at,total_count)
    values(campaign_id,selected_event,content_fingerprint,subject_template,body_template,send_at,jsonb_array_length(messages));
  insert into email_reminder_deliveries(campaign_id,recipient_key,email,booking_id,subject,html,text_body,asset_ids,inline_ids)
  select campaign_id, m->>'key', m->>'email', m->>'booking_id', m->>'subject', m->>'html', m->>'text',
    array(select jsonb_array_elements_text(m->'asset_ids'))::uuid[],
    array(select jsonb_array_elements_text(m->'inline_ids'))::uuid[]
  from jsonb_array_elements(messages) as m;
  return campaign_id;
end $$;

create or replace function public.claim_email_reminder()
returns setof public.email_reminder_deliveries language plpgsql security invoker set search_path = public as $$
declare selected_id uuid;
begin
  insert into email_reminder_worker_state(id,last_run) values(1,now()) on conflict(id) do update set last_run=excluded.last_run;
  -- A crashed process might have handed the message to SMTP. Do not retry blindly.
  update email_reminder_deliveries set status='uncertain', error='Worker interrupted; verify delivery before resending.'
    where status='sending' and claimed_at < now() - interval '15 minutes';
  update email_reminder_campaigns c set status = case
    when exists(select 1 from email_reminder_deliveries d where d.campaign_id=c.id and d.status in ('failed','uncertain')) then 'completed_with_errors'
    else 'completed' end
    where c.status='queued' and not exists(select 1 from email_reminder_deliveries d where d.campaign_id=c.id and d.status in ('pending','sending'));
  select d.id into selected_id from email_reminder_deliveries d
    join email_reminder_campaigns c on c.id=d.campaign_id
    where d.status='pending' and c.status='queued' and c.scheduled_at<=now()
    order by c.scheduled_at,d.id for update of d skip locked limit 1;
  if selected_id is null then return; end if;
  return query update email_reminder_deliveries set status='sending',lease_token=gen_random_uuid(),claimed_at=now()
    where id=selected_id returning *;
end $$;

create or replace function public.finish_email_reminder(delivery_id uuid, claim_token uuid, delivery_status text, delivery_error text)
returns void language plpgsql security invoker set search_path = public as $$
declare selected_campaign uuid;
begin
  if delivery_status not in ('sent','failed','uncertain','cancelled') then raise exception 'Invalid delivery result.'; end if;
  update email_reminder_deliveries set status=delivery_status,error=delivery_error,
    sent_at=case when delivery_status='sent' then now() else null end
    where id=delivery_id and lease_token=claim_token and status='sending' returning campaign_id into selected_campaign;
  if selected_campaign is null then raise exception 'Delivery lease no longer valid.'; end if;
  update email_reminder_campaigns c set status=case
    when exists(select 1 from email_reminder_deliveries d where d.campaign_id=c.id and d.status in ('failed','uncertain')) then 'completed_with_errors'
    else 'completed' end
    where c.id=selected_campaign and c.status='queued'
    and not exists(select 1 from email_reminder_deliveries d where d.campaign_id=c.id and d.status in ('pending','sending'));
end $$;

create or replace function public.cancel_email_reminder(selected_campaign uuid)
returns void language plpgsql security invoker set search_path = public as $$
begin
  update email_reminder_campaigns set status='cancelled' where id=selected_campaign and status='queued';
  update email_reminder_deliveries set status='cancelled' where campaign_id=selected_campaign and status='pending';
end $$;

revoke all on function public.queue_email_reminder(uuid,uuid,text,text,text,timestamptz,jsonb) from public,anon,authenticated;
revoke all on function public.claim_email_reminder() from public,anon,authenticated;
revoke all on function public.finish_email_reminder(uuid,uuid,text,text) from public,anon,authenticated;
revoke all on function public.cancel_email_reminder(uuid) from public,anon,authenticated;
grant execute on function public.queue_email_reminder(uuid,uuid,text,text,text,timestamptz,jsonb) to service_role;
grant execute on function public.claim_email_reminder() to service_role;
grant execute on function public.finish_email_reminder(uuid,uuid,text,text) to service_role;
grant execute on function public.cancel_email_reminder(uuid) to service_role;
