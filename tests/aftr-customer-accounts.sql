-- Run against isolated Supabase with both AFTR migrations applied.
begin;

insert into auth.users (id, email, email_confirmed_at, role, aud) values
  ('c1000000-0000-4000-8000-000000000001', 'customer_1@example.test', now(), 'authenticated', 'authenticated'),
  ('c1000000-0000-4000-8000-000000000002', 'customerx1@example.test', now(), 'authenticated', 'authenticated'),
  ('c1000000-0000-4000-8000-000000000003', 'pending@example.test', null, 'authenticated', 'authenticated');

insert into public.events (id, name) values ('c2000000-0000-4000-8000-000000000001', 'Account test event');
insert into public.bookings (id, event_id, payment_id, user_name, user_email, user_phone, tickets) values
  ('c3000000-0000-4000-8000-000000000001', 'c2000000-0000-4000-8000-000000000001', 'account-test-1', 'First fixture', ' CUSTOMER_1@example.test ', '9000000000', '[]'),
  ('c3000000-0000-4000-8000-000000000002', 'c2000000-0000-4000-8000-000000000001', 'account-test-2', 'Second fixture', 'customerx1@example.test', '9000000000', '[]'),
  ('c3000000-0000-4000-8000-000000000003', 'c2000000-0000-4000-8000-000000000001', 'account-test-3', 'Pending fixture', 'pending@example.test', '9000000000', '[]');

insert into public.aftr_content (id, kind, title, slug, cafe_id, published) values
  ('c4000000-0000-4000-8000-000000000001', 'cafe', 'Account test café', 'account-test-cafe', null, true),
  ('c4000000-0000-4000-8000-000000000002', 'offer', 'Account test offer', 'account-test-offer', 'c4000000-0000-4000-8000-000000000001', true),
  ('c4000000-0000-4000-8000-000000000003', 'offer', 'Account test older offer', 'account-test-old-offer', 'c4000000-0000-4000-8000-000000000001', true),
  ('c4000000-0000-4000-8000-000000000004', 'offer', 'Account test hidden offer', 'account-test-hidden-offer', 'c4000000-0000-4000-8000-000000000001', false);

insert into public.aftr_offer_claims (id, offer_id, offer_title, cafe_title) values
  ('c5000000-0000-4000-8000-000000000001', 'c4000000-0000-4000-8000-000000000003', 'Account test older offer', 'Account test café');

set local role anon;
do $$
begin
  if has_function_privilege(current_user, 'public.aftr_my_bookings()', 'execute')
    or has_function_privilege(current_user, 'public.aftr_my_offer_passes()', 'execute')
    or has_function_privilege(current_user, 'public.aftr_claim_customer_offer(uuid)', 'execute')
    or has_function_privilege(current_user, 'public.aftr_save_customer_offer(uuid)', 'execute') then
    raise exception 'Anonymous roles must not use customer pass functions';
  end if;
end $$;

set local role authenticated;
do $$
begin
  if has_function_privilege(current_user, 'public.aftr_admin_customers(text,uuid)', 'execute')
    or has_function_privilege(current_user, 'public.aftr_admin_customer_bookings(uuid)', 'execute') then
    raise exception 'Customer accounts must not use organizer functions';
  end if;
end $$;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
do $$
declare
  claim uuid;
begin
  if (select array_agg(id) from public.aftr_my_bookings()) is distinct from array['c3000000-0000-4000-8000-000000000001']::uuid[] then
    raise exception 'Booking lookup must use the normalized, exact verified email';
  end if;
  claim := public.aftr_claim_customer_offer('c4000000-0000-4000-8000-000000000002');
  if claim is null or claim is distinct from public.aftr_claim_customer_offer('c4000000-0000-4000-8000-000000000002') then
    raise exception 'Claiming twice must return the same pass';
  end if;
  if public.aftr_claim_customer_offer('c4000000-0000-4000-8000-000000000004') is not null then
    raise exception 'Unpublished offers must not be claimable';
  end if;
  if not public.aftr_save_customer_offer('c5000000-0000-4000-8000-000000000001') then
    raise exception 'Existing guest passes must be attachable from their pass link';
  end if;
  if (select count(*) from public.aftr_my_offer_passes()) <> 2 then
    raise exception 'A saved guest pass must appear in the authenticated list';
  end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
do $$
begin
  if (select array_agg(id) from public.aftr_my_bookings()) is distinct from array['c3000000-0000-4000-8000-000000000002']::uuid[]
    or exists (select 1 from public.aftr_my_offer_passes())
    or public.aftr_save_customer_offer('c5000000-0000-4000-8000-000000000001') then
    raise exception 'An account accessed passes belonging to another account';
  end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
do $$
begin
  if exists (select 1 from public.aftr_my_bookings()) or
    public.aftr_claim_customer_offer('c4000000-0000-4000-8000-000000000002') is not null then
    raise exception 'Unverified accounts must be excluded';
  end if;
end $$;

set local role service_role;
do $$
begin
  if not exists (
    select 1 from public.aftr_admin_customers('CUSTOMER_1', null)
    where email = 'customer_1@example.test' and booking_count = 1 and offer_count = 2
  ) or exists (
    select 1 from public.aftr_admin_customers('CUSTOMER_1', null) where email = 'customerx1@example.test'
  ) or (select count(*) from public.aftr_admin_customer_bookings('c1000000-0000-4000-8000-000000000001')) <> 1 then
    raise exception 'Organizer search or pass history returned unexpected results';
  end if;
end $$;

rollback;
