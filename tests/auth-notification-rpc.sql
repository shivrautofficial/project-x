-- Run only against the local Supabase stack:
-- npx supabase db query --file tests/auth-notification-rpc.sql
DO $test$
DECLARE
  v_submitter uuid := gen_random_uuid();
  v_admin uuid := gen_random_uuid();
  v_provider uuid;
  v_verification uuid;
  v_result boolean;
  v_count integer;
BEGIN
  INSERT INTO auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  )
  VALUES
    (
      v_submitter, 'authenticated', 'authenticated',
      'notification-test-' || v_submitter::text || '@urja.test', '',
      now(), '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Notification Test Submitter"}'::jsonb, now(), now()
    ),
    (
      v_admin, 'authenticated', 'authenticated',
      'notification-admin-' || v_admin::text || '@urja.test', '',
      now(), '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Notification Test Admin"}'::jsonb, now(), now()
    );

  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_admin, 'admin');

  INSERT INTO public.providers (owner_user_id, provider_type, display_name)
  VALUES (v_submitter, 'private', 'Local notification RPC test')
  RETURNING id INTO v_provider;

  INSERT INTO public.verification_records (
    provider_id, submitted_by_user_id, provider_type, status
  )
  VALUES (v_provider, v_submitter, 'private', 'verified')
  RETURNING id INTO v_verification;

  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', v_submitter::text, true);

  BEGIN
    PERFORM public.create_authorized_notification('verification_updated', v_verification);
    RAISE EXCEPTION 'Unprivileged notification write unexpectedly succeeded';
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;

  PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
  SELECT public.create_authorized_notification('verification_updated', v_verification)
  INTO v_result;
  IF NOT v_result THEN
    RAISE EXCEPTION 'Expected first authorized notification insert';
  END IF;

  SELECT public.create_authorized_notification('verification_updated', v_verification)
  INTO v_result;
  IF v_result THEN
    RAISE EXCEPTION 'Duplicate notification was not suppressed';
  END IF;

  SELECT count(*) INTO v_count
  FROM public.notifications
  WHERE user_id = v_submitter
    AND dedupe_key = 'verification:' || v_verification::text || ':verified';
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one notification for the authorized recipient';
  END IF;

  DELETE FROM public.notifications WHERE user_id IN (v_submitter, v_admin);
  DELETE FROM public.verification_records WHERE id = v_verification;
  DELETE FROM public.providers WHERE id = v_provider;
  DELETE FROM auth.users WHERE id IN (v_submitter, v_admin);
END;
$test$;
