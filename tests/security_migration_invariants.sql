-- Run against the local Supabase stack only, after applying migrations:
-- docker exec -i supabase_db_urja psql -X -U postgres -d postgres -v ON_ERROR_STOP=1 < tests/security_migration_invariants.sql
BEGIN;

CREATE TEMP TABLE urja_security_fixture (
  user_a uuid NOT NULL,
  user_b uuid NOT NULL,
  provider_verified uuid NOT NULL,
  provider_pending uuid NOT NULL,
  location_residential uuid NOT NULL,
  charger_verified uuid NOT NULL,
  charger_pending uuid NOT NULL,
  booking_id uuid NOT NULL,
  expired_manual_id uuid NOT NULL,
  expired_payment_id uuid NOT NULL,
  live_manual_id uuid NOT NULL,
  confirmed_id uuid NOT NULL,
  city_id text NOT NULL
);

DO $fixtures$
DECLARE
  v_user_a uuid := gen_random_uuid();
  v_user_b uuid := gen_random_uuid();
  v_provider_verified uuid;
  v_provider_pending uuid;
  v_location uuid;
  v_pending_location uuid;
  v_charger_verified uuid;
  v_charger_pending uuid;
  v_booking uuid;
  v_expired_manual uuid;
  v_expired_payment uuid;
  v_live_manual uuid;
  v_confirmed uuid;
  v_city text := 'security-test-' || gen_random_uuid()::text;
  v_now timestamptz := now();
  v_exact extensions.geography := extensions.ST_SetSRID(extensions.ST_MakePoint(77.1234, 12.3456), 4326)::extensions.geography;
BEGIN
  INSERT INTO auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  )
  VALUES
    (v_user_a, 'authenticated', 'authenticated',
      'security-a-' || v_user_a::text || '@urja.test', '', v_now,
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Security Test A"}'::jsonb, v_now, v_now),
    (v_user_b, 'authenticated', 'authenticated',
      'security-b-' || v_user_b::text || '@urja.test', '', v_now,
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Security Test B"}'::jsonb, v_now, v_now);

  INSERT INTO public.cities (id, name, state, country, center)
  VALUES (v_city, 'Security Test City', 'Test State', 'IN', v_exact);

  INSERT INTO public.providers (owner_user_id, provider_type, display_name, verification_status)
  VALUES (v_user_a, 'private', 'Private test host', 'verified')
  RETURNING id INTO v_provider_verified;
  INSERT INTO public.providers (owner_user_id, provider_type, display_name, verification_status)
  VALUES (v_user_b, 'private', 'Unverified test host', 'pending')
  RETURNING id INTO v_provider_pending;

  INSERT INTO public.locations (
    provider_id, city_id, name, area_label, is_residential,
    public_geog, exact_geog, address_line1, postal_code,
    access_instructions, parking_notes, amenities
  )
  VALUES (
    v_provider_verified, v_city,
    'SENSITIVE_LOCATION_NAME', 'SENSITIVE_AREA_LABEL', true,
    v_exact, v_exact, 'SENSITIVE_EXACT_ADDRESS', '123456',
    'SENSITIVE_GATE_CODE', 'SENSITIVE_PARKING_NOTE', ARRAY['SENSITIVE_AMENITY']
  )
  RETURNING id INTO v_location;
  IF extensions.ST_Distance(
    (SELECT public_geog FROM public.locations WHERE id = v_location),
    (SELECT exact_geog FROM public.locations WHERE id = v_location)
  ) NOT BETWEEN 300 AND 500 THEN
    RAISE EXCEPTION 'Residential trigger did not preserve an approximate public point';
  END IF;

  INSERT INTO public.locations (
    provider_id, city_id, name, area_label, is_residential,
    public_geog, exact_geog, address_line1, postal_code
  )
  VALUES (
    v_provider_pending, v_city, 'Pending site', 'Pending area', false,
    v_exact, v_exact, 'Not public', '123456'
  )
  RETURNING id INTO v_pending_location;

  INSERT INTO public.vehicles (
    user_id, make, model, year, category, connectors, battery_kwh
  )
  VALUES (v_user_a, 'Test', 'EV', 2025, '4w_suv', ARRAY['type_2']::public.connector_standard[], 50);

  INSERT INTO public.chargers (
    provider_id, location_id, name, description, charger_type,
    connector_standard, current_type, max_power_kw, voltage_v, phases,
    supported_categories, pricing_model, price_per_kwh_paise,
    booking_mode, status, metadata
  )
  VALUES (
    v_provider_verified, v_location, 'SENSITIVE_CHARGER_NAME',
    'SENSITIVE_DESCRIPTION', 'ac_fast', 'type_2', 'ac', 7.4, 230, 1,
    ARRAY['4w_suv']::public.vehicle_category[], 'per_kwh', 1000,
    'instant', 'active',
    '{"privateAddress":"SENSITIVE_METADATA_ADDRESS","secret":"SENSITIVE_METADATA_VALUE"}'::jsonb
  )
  RETURNING id INTO v_charger_verified;

  INSERT INTO public.chargers (
    provider_id, location_id, name, description, charger_type,
    connector_standard, current_type, max_power_kw, voltage_v, phases,
    supported_categories, pricing_model, price_per_kwh_paise,
    booking_mode, status
  )
  VALUES (
    v_provider_pending, v_pending_location, 'UNVERIFIED_CHARGER_SENTINEL',
    'Unverified', 'ac_fast', 'type_2', 'ac', 7.4, 230, 1,
    ARRAY['4w_suv']::public.vehicle_category[], 'per_kwh', 1000,
    'instant', 'active'
  )
  RETURNING id INTO v_charger_pending;

  INSERT INTO public.bookings (
    reference_code, customer_id, provider_id, charger_id, location_id,
    vehicle_id, booking_mode, status, start_time, end_time, pricing_model,
    duration_minutes, estimated_kwh, unit_rate_paise, base_amount_paise,
    platform_fee_paise, gst_paise, total_amount_paise, provider_net_paise,
    hold_expires_at
  )
  SELECT
    'SEC-' || gen_random_uuid()::text, v_user_a, v_provider_verified, v_charger_verified,
    v_location, vehicle.id, 'instant', 'pending_payment',
    '2030-01-01 10:00:00+00', '2030-01-01 11:00:00+00', 'per_kwh',
    60, 1, 1000, 1000, 80, 14, 1094, 920, v_now + interval '10 minutes'
  FROM public.vehicles AS vehicle
  WHERE vehicle.user_id = v_user_a
  RETURNING id INTO v_booking;

  INSERT INTO public.bookings (
    reference_code, customer_id, provider_id, charger_id, location_id,
    vehicle_id, booking_mode, status, start_time, end_time, pricing_model,
    duration_minutes, estimated_kwh, unit_rate_paise, base_amount_paise,
    platform_fee_paise, gst_paise, total_amount_paise, provider_net_paise,
    request_expires_at
  )
  SELECT 'SEC-' || gen_random_uuid()::text, v_user_a, v_provider_verified, v_charger_verified,
    v_location, vehicle.id, 'manual', 'pending_provider',
    '2030-01-01 12:00:00+00', '2030-01-01 13:00:00+00', 'per_kwh',
    60, 1, 1000, 1000, 80, 14, 1094, 920, v_now - interval '1 minute'
  FROM public.vehicles AS vehicle WHERE vehicle.user_id = v_user_a
  RETURNING id INTO v_expired_manual;

  INSERT INTO public.bookings (
    reference_code, customer_id, provider_id, charger_id, location_id,
    vehicle_id, booking_mode, status, start_time, end_time, pricing_model,
    duration_minutes, estimated_kwh, unit_rate_paise, base_amount_paise,
    platform_fee_paise, gst_paise, total_amount_paise, provider_net_paise,
    hold_expires_at
  )
  SELECT 'SEC-' || gen_random_uuid()::text, v_user_a, v_provider_verified, v_charger_verified,
    v_location, vehicle.id, 'instant', 'pending_payment',
    '2030-01-01 14:00:00+00', '2030-01-01 15:00:00+00', 'per_kwh',
    60, 1, 1000, 1000, 80, 14, 1094, 920, v_now - interval '1 minute'
  FROM public.vehicles AS vehicle WHERE vehicle.user_id = v_user_a
  RETURNING id INTO v_expired_payment;

  INSERT INTO public.bookings (
    reference_code, customer_id, provider_id, charger_id, location_id,
    vehicle_id, booking_mode, status, start_time, end_time, pricing_model,
    duration_minutes, estimated_kwh, unit_rate_paise, base_amount_paise,
    platform_fee_paise, gst_paise, total_amount_paise, provider_net_paise,
    request_expires_at
  )
  SELECT 'SEC-' || gen_random_uuid()::text, v_user_a, v_provider_verified, v_charger_verified,
    v_location, vehicle.id, 'manual', 'pending_provider',
    '2030-01-01 16:00:00+00', '2030-01-01 17:00:00+00', 'per_kwh',
    60, 1, 1000, 1000, 80, 14, 1094, 920, v_now + interval '1 day'
  FROM public.vehicles AS vehicle WHERE vehicle.user_id = v_user_a
  RETURNING id INTO v_live_manual;

  INSERT INTO public.bookings (
    reference_code, customer_id, provider_id, charger_id, location_id,
    vehicle_id, booking_mode, status, start_time, end_time, pricing_model,
    duration_minutes, estimated_kwh, unit_rate_paise, base_amount_paise,
    platform_fee_paise, gst_paise, total_amount_paise, provider_net_paise,
    hold_expires_at
  )
  SELECT 'SEC-' || gen_random_uuid()::text, v_user_a, v_provider_verified, v_charger_verified,
    v_location, vehicle.id, 'instant', 'confirmed',
    '2030-01-01 18:00:00+00', '2030-01-01 19:00:00+00', 'per_kwh',
    60, 1, 1000, 1000, 80, 14, 1094, 920, v_now - interval '1 day'
  FROM public.vehicles AS vehicle WHERE vehicle.user_id = v_user_a
  RETURNING id INTO v_confirmed;

  INSERT INTO urja_security_fixture VALUES (
    v_user_a, v_user_b, v_provider_verified, v_provider_pending, v_location,
    v_charger_verified, v_charger_pending, v_booking, v_expired_manual,
    v_expired_payment, v_live_manual, v_confirmed, v_city
  );
END;
$fixtures$;

SELECT set_config('urja.test.user_a', user_a::text, true),
       set_config('urja.test.user_b', user_b::text, true),
       set_config('urja.test.charger_verified', charger_verified::text, true),
       set_config('urja.test.charger_pending', charger_pending::text, true),
       set_config('urja.test.location_residential', location_residential::text, true),
       set_config('urja.test.booking_id', booking_id::text, true),
       set_config('urja.test.expired_manual_id', expired_manual_id::text, true),
       set_config('urja.test.expired_payment_id', expired_payment_id::text, true),
       set_config('urja.test.live_manual_id', live_manual_id::text, true),
       set_config('urja.test.confirmed_id', confirmed_id::text, true),
       set_config('urja.test.city_id', city_id, true)
FROM urja_security_fixture;

DO $privileges$
BEGIN
  IF has_table_privilege('anon', 'public.bookings', 'SELECT')
    OR has_table_privilege('anon', 'public.bookings', 'INSERT')
    OR has_table_privilege('anon', 'public.bookings', 'UPDATE') THEN
    RAISE EXCEPTION 'Anonymous role has a booking table privilege';
  END IF;
  IF NOT has_table_privilege('authenticated', 'public.bookings', 'SELECT')
    OR has_table_privilege('authenticated', 'public.bookings', 'INSERT')
    OR has_table_privilege('authenticated', 'public.bookings', 'UPDATE')
    OR has_table_privilege('authenticated', 'public.bookings', 'DELETE') THEN
    RAISE EXCEPTION 'Authenticated booking grants are not read-only';
  END IF;
  IF has_table_privilege('authenticated', 'public.account_deletion_requests', 'UPDATE')
    OR has_table_privilege('authenticated', 'public.account_deletion_requests', 'DELETE')
    OR has_column_privilege('authenticated', 'public.account_deletion_requests', 'status', 'INSERT')
    OR has_column_privilege('authenticated', 'public.account_deletion_requests', 'reviewed_by', 'INSERT')
    OR has_column_privilege('authenticated', 'public.account_deletion_requests', 'reviewed_at', 'INSERT') THEN
    RAISE EXCEPTION 'Requester can write reviewer-controlled deletion fields';
  END IF;
  IF has_function_privilege('anon', 'public.expire_unfinished_bookings()', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.expire_unfinished_bookings()', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.expire_unfinished_bookings()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Booking expiration execute grants are incorrect';
  END IF;
END;
$privileges$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SELECT set_config('request.jwt.claim.sub', current_setting('urja.test.user_b'), true);

DO $blocked_booking_writes$
DECLARE
  v_booking uuid := current_setting('urja.test.booking_id')::uuid;
BEGIN
  INSERT INTO public.account_deletion_requests (user_id, reason)
  VALUES (current_setting('urja.test.user_b')::uuid, 'Synthetic security test');

  BEGIN
    UPDATE public.bookings SET status = 'cancelled' WHERE id = v_booking;
    RAISE EXCEPTION 'Cross-account status update unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    UPDATE public.bookings SET total_amount_paise = 1 WHERE id = v_booking;
    RAISE EXCEPTION 'Cross-account price update unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO public.bookings (
      reference_code, customer_id, provider_id, charger_id, location_id,
      vehicle_id, booking_mode, status, start_time, end_time, pricing_model,
      duration_minutes, estimated_kwh, unit_rate_paise, base_amount_paise,
      platform_fee_paise, gst_paise, total_amount_paise, provider_net_paise
    )
    VALUES (
      'SEC-UNAUTHORIZED-' || gen_random_uuid()::text,
      current_setting('urja.test.user_b')::uuid,
      (SELECT provider_id FROM public.bookings WHERE id = v_booking),
      (SELECT charger_id FROM public.bookings WHERE id = v_booking),
      (SELECT location_id FROM public.bookings WHERE id = v_booking),
      (SELECT id FROM public.vehicles WHERE user_id = current_setting('urja.test.user_b')::uuid LIMIT 1),
      'instant', 'confirmed', now(), now() + interval '1 hour', 'per_kwh',
      60, 1, 1, 1, 0, 0, 1, 1
    );
    RAISE EXCEPTION 'Direct booking insert unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    UPDATE public.account_deletion_requests
    SET status = 'completed', reviewed_by = current_setting('urja.test.user_b')::uuid,
        reviewed_at = now()
    WHERE user_id = current_setting('urja.test.user_b')::uuid;
    RAISE EXCEPTION 'Deletion request escalation unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    UPDATE public.chargers SET status = 'active'
    WHERE id = current_setting('urja.test.charger_pending')::uuid;
    RAISE EXCEPTION 'Unverified provider published an active charger';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  IF EXISTS (
    SELECT 1 FROM public.chargers
    WHERE id = current_setting('urja.test.charger_verified')::uuid
  ) THEN
    RAISE EXCEPTION 'A non-provider account can read raw public charger rows';
  END IF;

  UPDATE public.chargers
  SET name = 'CROSS_ACCOUNT_TAMPER'
  WHERE id = current_setting('urja.test.charger_verified')::uuid;
  IF FOUND THEN
    RAISE EXCEPTION 'Provider modified another provider''s charger';
  END IF;

  BEGIN
    INSERT INTO public.account_deletion_requests (user_id, reason, status)
    VALUES (current_setting('urja.test.user_b')::uuid, 'test', 'completed');
    RAISE EXCEPTION 'Requester supplied status unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM public.expire_unfinished_bookings();
    RAISE EXCEPTION 'Authenticated role executed booking expiration';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$blocked_booking_writes$;

RESET ROLE;

SET LOCAL ROLE service_role;
DO $server_booking_integrity$
DECLARE
  v_booking uuid := current_setting('urja.test.booking_id')::uuid;
BEGIN
  BEGIN
    UPDATE public.bookings SET total_amount_paise = 1 WHERE id = v_booking;
    RAISE EXCEPTION 'Server-side price mutation unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    UPDATE public.bookings SET status = 'completed' WHERE id = v_booking;
    RAISE EXCEPTION 'Invalid state transition unexpectedly succeeded';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  BEGIN
    UPDATE public.bookings SET status = 'confirmed' WHERE id = v_booking;
    RAISE EXCEPTION 'Unpaid booking was confirmed';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  INSERT INTO public.payments (
    booking_id, customer_id, provider_id, gateway, gateway_order_id,
    mode, amount_paise, status
  )
  SELECT b.id, b.customer_id, b.provider_id, 'sandbox',
    'security-test-' || gen_random_uuid()::text, 'sandbox',
    b.total_amount_paise, 'captured'
  FROM public.bookings AS b
  WHERE b.id = v_booking;

  UPDATE public.bookings SET status = 'confirmed', updated_at = now()
  WHERE id = v_booking AND status = 'pending_payment';
  IF NOT FOUND THEN RAISE EXCEPTION 'Valid paid booking transition was rejected'; END IF;
END;
$server_booking_integrity$;

DO $expiration$
DECLARE
  v_expired integer;
BEGIN
  v_expired := public.expire_unfinished_bookings();
  IF v_expired < 2 THEN
    RAISE EXCEPTION 'Expected at least two expired unfinished bookings, got %', v_expired;
  END IF;
  IF public.expire_unfinished_bookings() <> 0 THEN
    RAISE EXCEPTION 'Expiration retry was not idempotent';
  END IF;
  IF (SELECT status FROM public.bookings WHERE id = current_setting('urja.test.expired_manual_id')::uuid) <> 'expired'
    OR (SELECT status FROM public.bookings WHERE id = current_setting('urja.test.expired_payment_id')::uuid) <> 'expired' THEN
    RAISE EXCEPTION 'An expired unfinished booking was not transitioned';
  END IF;
  IF (SELECT status FROM public.bookings WHERE id = current_setting('urja.test.live_manual_id')::uuid) <> 'pending_provider'
    OR (SELECT status FROM public.bookings WHERE id = current_setting('urja.test.confirmed_id')::uuid) <> 'confirmed' THEN
    RAISE EXCEPTION 'Expiration overwrote a valid booking state';
  END IF;
END;
$expiration$;
RESET ROLE;

SET LOCAL ROLE anon;
DO $public_discovery$
DECLARE
  v_result record;
  v_rows integer;
  v_json text;
BEGIN
  SELECT * INTO v_result
  FROM public.search_chargers_nearby(p_limit := 50)
  WHERE charger_id = current_setting('urja.test.charger_verified')::uuid;
  IF NOT FOUND THEN RAISE EXCEPTION 'Verified public charger missing from discovery'; END IF;

  v_json := pg_catalog.to_jsonb(v_result)::text;
  IF v_json LIKE '%SENSITIVE_%' THEN
    RAISE EXCEPTION 'Public discovery leaked sensitive residential text: %', v_json;
  END IF;
  IF v_result.metadata <> '{}'::jsonb
    OR v_result.charger_name <> 'Residential charging point'
    OR v_result.location_name <> 'Private residential location'
    OR v_result.provider_display_name <> 'Private host' THEN
    RAISE EXCEPTION 'Residential public projection was not sanitized';
  END IF;
  IF v_result.public_lat = 12.3456 AND v_result.public_lng = 77.1234 THEN
    RAISE EXCEPTION 'Discovery returned the exact residential coordinates';
  END IF;

  SELECT pg_catalog.count(*) INTO v_rows
  FROM public.search_chargers_nearby(p_query := 'SENSITIVE_EXACT_ADDRESS');
  IF v_rows <> 0 THEN RAISE EXCEPTION 'Residential search filters leak private address values'; END IF;

  SELECT pg_catalog.count(*) INTO v_rows
  FROM public.search_chargers_nearby(p_query := 'UNVERIFIED_CHARGER_SENTINEL');
  IF v_rows <> 0 THEN RAISE EXCEPTION 'Unverified provider was returned in anonymous discovery'; END IF;

  IF EXISTS (
    SELECT 1 FROM public.chargers
    WHERE id = current_setting('urja.test.charger_verified')::uuid
  ) THEN
    RAISE EXCEPTION 'Anonymous caller can bypass the discovery RPC through the raw table';
  END IF;
END;
$public_discovery$;
RESET ROLE;

DO $postgis_publication$
DECLARE
  v_insert boolean;
  v_update boolean;
  v_delete boolean;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
    WHERE e.extname = 'postgis' AND n.nspname IN ('public', 'extensions')
  ) THEN
    RAISE EXCEPTION 'PostGIS extension is not in a supported schema';
  END IF;
  SELECT pubinsert, pubupdate, pubdelete INTO v_insert, v_update, v_delete
  FROM pg_publication WHERE pubname = 'supabase_realtime';
  IF NOT v_insert OR NOT v_update OR v_delete THEN
    RAISE EXCEPTION 'Realtime event settings differ from the documented INSERT/UPDATE behavior';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'bookings'
  ) THEN
    RAISE EXCEPTION 'Required Realtime tables are not published';
  END IF;
END;
$postgis_publication$;

ROLLBACK;
