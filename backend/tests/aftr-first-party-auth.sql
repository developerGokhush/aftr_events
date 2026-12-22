-- Run in an isolated database after applying aftr-first-party-auth.sql.
begin;

set local role service_role;

do $$
declare
  first_challenge uuid := '10000000-0000-4000-8000-000000000001';
  second_challenge uuid := '10000000-0000-4000-8000-000000000002';
  email_one text := 'aftr-auth-one@example.test';
  email_two text := 'aftr-auth-two@example.test';
  client_id uuid;
begin
  if not public.aftr_issue_customer_otp(email_one, first_challenge, 'first-hash')
    or public.aftr_issue_customer_otp(email_one, second_challenge, 'replacement') then
    raise exception 'OTP resend cooldown failed';
  end if;
  if public.aftr_verify_customer_otp(email_two, first_challenge, 'first-hash', 'wrong-owner') <> 'invalid' then
    raise exception 'Accepted another email''s OTP';
  end if;
  if public.aftr_verify_customer_otp(email_one, first_challenge, 'first-hash', 'first-session') <> 'verified'
    or public.aftr_verify_customer_otp(email_one, first_challenge, 'first-hash', 'replayed-session') <> 'invalid' then
    raise exception 'OTP was not single-use';
  end if;
  select id into client_id from public.aftr_customers where email = email_one;
  if not exists(select 1 from public.aftr_customer_sessions where token_hash = 'first-session' and customer_id = client_id and expires_at > now()) then
    raise exception 'Session did not belong to the verified email';
  end if;

  if not public.aftr_issue_customer_otp(email_two, second_challenge, 'second-hash') then
    raise exception 'Could not issue second customer OTP';
  end if;
  for attempt in 1..4 loop
    if public.aftr_verify_customer_otp(email_two, second_challenge, 'wrong-hash', 'unused') <> 'invalid' then
      raise exception 'Unexpected OTP result before attempt limit';
    end if;
  end loop;
  if public.aftr_verify_customer_otp(email_two, second_challenge, 'wrong-hash', 'unused') <> 'locked'
    or public.aftr_verify_customer_otp(email_two, second_challenge, 'second-hash', 'locked-session') <> 'locked' then
    raise exception 'OTP remained usable after too many attempts';
  end if;
  update public.aftr_customer_otps set issued_at = now() - interval '6 minutes', attempts = 0 where email = email_two;
  if public.aftr_verify_customer_otp(email_two, second_challenge, 'second-hash', 'expired-session') <> 'invalid' then
    raise exception 'Expired OTP was accepted';
  end if;
end $$;

reset role;

do $$
begin
  if has_table_privilege('anon', 'public.aftr_customer_otps', 'SELECT')
    or has_table_privilege('authenticated', 'public.aftr_customer_sessions', 'SELECT')
    or has_function_privilege('anon', 'public.aftr_verify_customer_otp(text,uuid,text,text)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.aftr_claim_account_offer(uuid,uuid)', 'EXECUTE') then
    raise exception 'Auth storage or functions were exposed outside the AFTR server';
  end if;
end $$;

rollback;
