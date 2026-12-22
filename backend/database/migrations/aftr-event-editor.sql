-- Install the AFTR event editor fields and its server-only save transaction.
-- Safe to rerun on an existing AFTR database.
begin;

alter table public.events
  add column if not exists category text,
  add column if not exists locality text,
  add column if not exists starts_on date,
  add column if not exists is_featured boolean not null default false,
  add column if not exists publication_status text check (publication_status in ('draft', 'published', 'archived')),
  add column if not exists edited_at timestamptz,
  add column if not exists host_user text,
  add column if not exists contact_host jsonb,
  add column if not exists selling_limit integer;

alter table public.ticket_types
  add column if not exists ticket_limit integer,
  add column if not exists ticket_value integer default 1,
  add column if not exists is_listed boolean not null default true;

do $$
begin
  if not exists (select 1 from pg_catalog.pg_policies where schemaname = 'public' and tablename = 'events' and policyname = 'aftr_hide_draft_events') then
    create policy aftr_hide_draft_events on public.events as restrictive for select to anon, authenticated
      using (publication_status is distinct from 'draft');
  end if;
  if not exists (select 1 from pg_catalog.pg_policies where schemaname = 'public' and tablename = 'ticket_types' and policyname = 'aftr_hide_draft_tiers') then
    create policy aftr_hide_draft_tiers on public.ticket_types as restrictive for select to anon, authenticated
      using (is_listed and exists (
        select 1 from public.events e where e.id = event_id and e.publication_status is distinct from 'draft'
      ));
  end if;
end;
$$;

create or replace function public.aftr_save_event(
  event_id uuid,
  event_fields jsonb,
  tiers jsonb,
  expected_edit timestamptz
) returns uuid language plpgsql set search_path = '' as $$
declare
  saved_id uuid;
  tier jsonb;
  tier_id uuid;
  ids uuid[] := '{}'::uuid[];
  fields public.events%rowtype;
  previous_tier public.ticket_types%rowtype;
begin
  fields := jsonb_populate_record(null::public.events, event_fields);
  if event_id is null then
    insert into public.events (
      name, description, venue, date, starts_on, time, location, expectations, image_urls,
      terms_conditions, contact_host, event_host, host_user, is_active, publication_status,
      is_featured, category, locality, selling_limit, has_gst, has_platform_fee, has_payment_charge,
      gst_percent, platform_fee, payment_charges, edited_at
    ) values (
      fields.name, fields.description, fields.venue, fields.date, fields.starts_on, fields.time, fields.location,
      fields.expectations, fields.image_urls, fields.terms_conditions, fields.contact_host, fields.event_host,
      fields.host_user, fields.is_active, fields.publication_status, fields.is_featured, fields.category, fields.locality,
      fields.selling_limit, fields.has_gst, fields.has_platform_fee, fields.has_payment_charge, fields.gst_percent,
      fields.platform_fee, fields.payment_charges, now()
    ) returning id into saved_id;
  else
    update public.events e set
      name = fields.name, description = fields.description, venue = fields.venue, date = fields.date,
      starts_on = fields.starts_on, time = fields.time, location = fields.location, expectations = fields.expectations,
      image_urls = fields.image_urls, terms_conditions = fields.terms_conditions, contact_host = fields.contact_host,
      event_host = fields.event_host, host_user = fields.host_user, is_active = fields.is_active,
      publication_status = fields.publication_status, is_featured = fields.is_featured, category = fields.category,
      locality = fields.locality, selling_limit = fields.selling_limit, has_gst = fields.has_gst,
      has_platform_fee = fields.has_platform_fee, has_payment_charge = fields.has_payment_charge,
      gst_percent = fields.gst_percent, platform_fee = fields.platform_fee, payment_charges = fields.payment_charges,
      edited_at = now()
    where e.id = aftr_save_event.event_id and e.edited_at is not distinct from expected_edit
    returning e.id into saved_id;
    if saved_id is null then
      raise exception 'This event changed while you were editing it. Open it again before saving.' using errcode = 'PT409';
    end if;
  end if;

  for tier in select value from jsonb_array_elements(tiers)
  loop
    tier_id := nullif(tier->>'id', '')::uuid;
    if tier_id is null then
      insert into public.ticket_types (event_id, name, description, price, ticket_value, ticket_limit, is_listed)
      values (saved_id, tier->>'name', tier->>'description', (tier->>'price')::numeric,
        (tier->>'ticket_value')::integer, (tier->>'ticket_limit')::integer, (tier->>'is_listed')::boolean)
      returning id into tier_id;
    else
      select t.* into previous_tier from public.ticket_types t where t.id = tier_id and t.event_id = saved_id;
      if not found or tier_id = any(ids) then
        raise exception 'Invalid ticket tier.';
      end if;
      if previous_tier.name is distinct from tier->>'name' or previous_tier.ticket_value is distinct from (tier->>'ticket_value')::integer then
        update public.bookings b set tickets = (
          select jsonb_agg(
            case when item.value->>'id' = tier_id::text
                or (nullif(item.value->>'id', '') is null and item.value->>'name' = previous_tier.name)
              then item.value || jsonb_build_object('id', tier_id, 'ticket_value', coalesce(nullif(item.value->'ticket_value', 'null'::jsonb), to_jsonb(coalesce(previous_tier.ticket_value, 1))))
              else item.value end order by item.ordinality
          ) from jsonb_array_elements(b.tickets::jsonb) with ordinality as item
        )
        where b.event_id = saved_id and jsonb_typeof(b.tickets::jsonb) = 'array'
          and (b.tickets::jsonb @> jsonb_build_array(jsonb_build_object('id', tier_id)) or b.tickets::jsonb @> jsonb_build_array(jsonb_build_object('name', previous_tier.name)));
      end if;
      update public.ticket_types t set name = tier->>'name', description = tier->>'description',
        price = (tier->>'price')::numeric, ticket_value = (tier->>'ticket_value')::integer,
        ticket_limit = (tier->>'ticket_limit')::integer, is_listed = (tier->>'is_listed')::boolean
      where t.id = tier_id and t.event_id = saved_id;
    end if;
    ids := array_append(ids, tier_id);
  end loop;

  update public.ticket_types t set is_listed = false
  where t.event_id = saved_id and t.is_listed and not (t.id = any(ids));
  return saved_id;
end;
$$;

revoke all on function public.aftr_save_event(uuid, jsonb, jsonb, timestamptz) from public, anon, authenticated;
grant execute on function public.aftr_save_event(uuid, jsonb, jsonb, timestamptz) to service_role;
notify pgrst, 'reload schema';

commit;
