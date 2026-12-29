-- URJA security and migration-compatibility remediation.
-- PostGIS is resolved through pg_catalog/public/extensions; do not relocate it.
CREATE SCHEMA IF NOT EXISTS extensions;

-- Clients may read their own/participating bookings, but all booking writes
-- must pass through authenticated server handlers using the service role.
DROP POLICY IF EXISTS bookings_insert_customer ON public.bookings;
DROP POLICY IF EXISTS bookings_update_participant ON public.bookings;

REVOKE ALL ON public.bookings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.bookings TO authenticated;
REVOKE ALL ON public.bookings FROM service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bookings TO service_role;

CREATE OR REPLACE FUNCTION public.enforce_booking_update_integrity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  IF ROW(
    NEW.id,
    NEW.reference_code,
    NEW.customer_id,
    NEW.provider_id,
    NEW.charger_id,
    NEW.location_id,
    NEW.vehicle_id,
    NEW.booking_mode,
    NEW.start_time,
    NEW.end_time,
    NEW.pricing_model,
    NEW.duration_minutes,
    NEW.estimated_kwh,
    NEW.unit_rate_paise,
    NEW.base_amount_paise,
    NEW.platform_fee_paise,
    NEW.gst_paise,
    NEW.total_amount_paise,
    NEW.provider_net_paise,
    NEW.hold_expires_at,
    NEW.request_expires_at,
    NEW.notes,
    NEW.is_demo,
    NEW.created_at
  ) IS DISTINCT FROM ROW(
    OLD.id,
    OLD.reference_code,
    OLD.customer_id,
    OLD.provider_id,
    OLD.charger_id,
    OLD.location_id,
    OLD.vehicle_id,
    OLD.booking_mode,
    OLD.start_time,
    OLD.end_time,
    OLD.pricing_model,
    OLD.duration_minutes,
    OLD.estimated_kwh,
    OLD.unit_rate_paise,
    OLD.base_amount_paise,
    OLD.platform_fee_paise,
    OLD.gst_paise,
    OLD.total_amount_paise,
    OLD.provider_net_paise,
    OLD.hold_expires_at,
    OLD.request_expires_at,
    OLD.notes,
    OLD.is_demo,
    OLD.created_at
  ) THEN
    RAISE EXCEPTION 'Booking identity, reservation, and pricing fields are immutable'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status AND NOT (
    (OLD.status = 'draft' AND NEW.status IN ('pending_provider', 'pending_payment', 'cancelled'))
    OR (OLD.status = 'pending_provider' AND NEW.status IN ('pending_payment', 'rejected', 'expired', 'cancelled'))
    OR (OLD.status = 'pending_payment' AND NEW.status IN ('confirmed', 'failed', 'expired', 'cancelled'))
    OR (OLD.status = 'confirmed' AND NEW.status IN ('in_progress', 'completed', 'cancelled', 'disputed'))
    OR (OLD.status = 'in_progress' AND NEW.status IN ('completed', 'disputed'))
    OR (OLD.status = 'completed' AND NEW.status = 'disputed')
    OR (OLD.status = 'failed' AND NEW.status = 'pending_payment')
    OR (OLD.status = 'disputed' AND NEW.status IN ('completed', 'cancelled'))
  ) THEN
    RAISE EXCEPTION 'Invalid booking status transition: % -> %', OLD.status, NEW.status
      USING ERRCODE = '23514';
  END IF;

  IF NEW.status = 'confirmed'
    AND OLD.status = 'pending_payment'
    AND NOT EXISTS (
      SELECT 1
      FROM public.payments AS payment
      WHERE payment.booking_id = OLD.id
        AND payment.status = 'captured'
    ) THEN
    RAISE EXCEPTION 'A booking cannot be confirmed before payment is captured'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.payment_deadline_at IS DISTINCT FROM OLD.payment_deadline_at
    AND NOT (
      OLD.status = 'pending_provider'
      AND NEW.status = 'pending_payment'
      AND NEW.payment_deadline_at IS NOT NULL
      AND NEW.payment_deadline_at > pg_catalog.now()
    ) THEN
    RAISE EXCEPTION 'Payment deadline may only be set while accepting a pending provider request'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.dispute_reason IS DISTINCT FROM OLD.dispute_reason
    AND NOT (
      NEW.status IS DISTINCT FROM OLD.status
      AND NEW.status IN ('rejected', 'disputed')
    ) THEN
    RAISE EXCEPTION 'Dispute reason may only be set while rejecting or disputing a booking'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS booking_update_integrity ON public.bookings;
CREATE TRIGGER booking_update_integrity
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_booking_update_integrity();
REVOKE ALL ON FUNCTION public.enforce_booking_update_integrity() FROM PUBLIC, anon, authenticated;

-- Requesters may submit/read their own request. Processing and reviewer fields
-- are writable only by trusted server/service operations.
DROP POLICY IF EXISTS account_deletion_request_own ON public.account_deletion_requests;
DROP POLICY IF EXISTS account_deletion_select_owner_or_staff ON public.account_deletion_requests;
DROP POLICY IF EXISTS account_deletion_insert_own ON public.account_deletion_requests;
CREATE POLICY account_deletion_select_owner_or_staff
  ON public.account_deletion_requests
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'staff')
  );
CREATE POLICY account_deletion_insert_own
  ON public.account_deletion_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND status = 'pending'
    AND reviewed_at IS NULL
    AND reviewed_by IS NULL
  );
REVOKE ALL ON public.account_deletion_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT (user_id, reason)
  ON public.account_deletion_requests TO authenticated;
REVOKE ALL ON public.account_deletion_requests FROM service_role;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.account_deletion_requests TO service_role;

-- Expiration is safe to retry and only moves unfinished states. Expose it to
-- service-role schedulers, not anonymous or ordinary authenticated clients.
CREATE OR REPLACE FUNCTION public.expire_unfinished_bookings()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  changed_count integer;
  current_time timestamptz := pg_catalog.now();
BEGIN
  UPDATE public.bookings
  SET status = 'expired',
      updated_at = current_time
  WHERE status IN ('pending_provider', 'pending_payment')
    AND (
      (status = 'pending_provider' AND request_expires_at IS NOT NULL AND request_expires_at < current_time)
      OR (status = 'pending_payment' AND hold_expires_at IS NOT NULL AND hold_expires_at < current_time)
    );

  GET DIAGNOSTICS changed_count = ROW_COUNT;
  RETURN changed_count;
END;
$function$;
REVOKE ALL ON FUNCTION public.expire_unfinished_bookings() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expire_unfinished_bookings() TO service_role;

-- Enforce residential coordinate masking for direct REST writes as well as the app.
-- PostGIS is intentionally not relocated; both supported extension schemas are
-- included in search_path so the same migration works on either layout.
CREATE OR REPLACE FUNCTION public.mask_residential_location_public_geography()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public, extensions
AS $function$
DECLARE
  coordinate_hash bigint := pg_catalog.hashtextextended(NEW.id::text, 0);
  offset_meters double precision;
  angle_radians double precision;
BEGIN
  IF NEW.is_residential THEN
    offset_meters := 350 + pg_catalog.abs(coordinate_hash % 150);
    angle_radians := pg_catalog.abs(coordinate_hash % 6283190)::double precision / 1000000.0;
    NEW.public_geog := ST_Project(NEW.exact_geog, offset_meters, angle_radians);
  ELSE
    NEW.public_geog := NEW.exact_geog;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS locations_mask_residential_public_geog ON public.locations;
CREATE TRIGGER locations_mask_residential_public_geog
  BEFORE INSERT OR UPDATE OF is_residential, exact_geog, public_geog ON public.locations
  FOR EACH ROW EXECUTE FUNCTION public.mask_residential_location_public_geography();
REVOKE ALL ON FUNCTION public.mask_residential_location_public_geography() FROM PUBLIC, anon, authenticated;

-- Active charging infrastructure must be owned by an approved provider.
DROP POLICY IF EXISTS chargers_manage_owner ON public.chargers;
CREATE POLICY chargers_manage_owner ON public.chargers
  FOR ALL
  USING (
    public.has_provider_role(auth.uid(), provider_id, ARRAY['owner', 'manager'])
    OR public.has_role(auth.uid(), 'admin')
  )
  WITH CHECK (
    (
      public.has_provider_role(auth.uid(), provider_id, ARRAY['owner', 'manager'])
      OR public.has_role(auth.uid(), 'admin')
    )
    AND (
      status <> 'active'
      OR EXISTS (
        SELECT 1
        FROM public.providers AS provider
        WHERE provider.id = provider_id
          AND provider.verification_status = 'verified'
      )
    )
  );

-- The existing publication intentionally sends INSERT/UPDATE for these two
-- tables. There are no DELETE subscribers; do not change global publication
-- settings or affect other tables in a hosted publication.

-- Keep the RPC signature stable; resolve PostGIS through the extension
-- namespace search path, redact arbitrary metadata, and mask all residential
-- free-text fields in the anonymous projection.
CREATE OR REPLACE FUNCTION public.search_chargers_nearby(
  p_lat double precision DEFAULT NULL,
  p_lng double precision DEFAULT NULL,
  p_radius_km double precision DEFAULT NULL,
  p_min_lng double precision DEFAULT NULL,
  p_min_lat double precision DEFAULT NULL,
  p_max_lng double precision DEFAULT NULL,
  p_max_lat double precision DEFAULT NULL,
  p_city_id text DEFAULT NULL,
  p_query text DEFAULT NULL,
  p_connector public.connector_standard DEFAULT NULL,
  p_charger_type public.charger_type DEFAULT NULL,
  p_min_kw numeric DEFAULT NULL,
  p_max_price_paise integer DEFAULT NULL,
  p_booking_mode public.booking_mode DEFAULT NULL,
  p_provider_type public.provider_type DEFAULT NULL,
  p_verified_only boolean DEFAULT false,
  p_sort text DEFAULT 'relevance',
  p_limit integer DEFAULT 20,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  charger_id uuid,
  provider_id uuid,
  location_id uuid,
  charger_name text,
  description text,
  charger_type public.charger_type,
  connector_standard public.connector_standard,
  current_type public.current_type,
  max_power_kw numeric,
  voltage_v integer,
  phases smallint,
  supported_categories public.vehicle_category[],
  pricing_model text,
  price_per_kwh_paise integer,
  price_per_hour_paise integer,
  booking_mode public.booking_mode,
  charger_status public.charger_status,
  min_slot_minutes integer,
  max_slot_minutes integer,
  cable_provided boolean,
  weather_protected boolean,
  safety_equipment_note text,
  is_demo boolean,
  metadata jsonb,
  charger_created_at timestamptz,
  charger_updated_at timestamptz,
  provider_display_name text,
  provider_type public.provider_type,
  provider_verification_status public.verification_status,
  provider_verified_at timestamptz,
  provider_is_demo boolean,
  city_id text,
  city_name text,
  location_name text,
  area_label text,
  is_residential boolean,
  public_lat double precision,
  public_lng double precision,
  parking_notes text,
  amenities text[],
  distance_km double precision,
  rating_average numeric,
  review_count bigint,
  total_count bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $function$
  WITH origin AS (
    SELECT CASE
      WHEN p_lat IS NOT NULL AND p_lng IS NOT NULL
      THEN ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography
      ELSE NULL
    END AS pt
  ),
  public_locations AS (
    SELECT
      l.*,
      CASE
        WHEN l.is_residential THEN ST_Project(
          l.exact_geog,
          (350 + pg_catalog.abs(pg_catalog.hashtextextended(l.id::text, 0) % 150))::double precision,
          (pg_catalog.abs(pg_catalog.hashtextextended(l.id::text, 0) % 6283190)::double precision / 1000000.0)
        )
        ELSE l.public_geog
      END AS discovery_geog
    FROM public.locations AS l
  ),
  review_stats AS (
    SELECT
      r.charger_id,
      pg_catalog.round(pg_catalog.avg(r.rating)::numeric, 1) AS rating_average,
      pg_catalog.count(*)::bigint AS review_count
    FROM public.reviews AS r
    WHERE r.moderation_status = 'published'
    GROUP BY r.charger_id
  ),
  filtered AS (
    SELECT
      c.id AS charger_id,
      c.provider_id,
      c.location_id,
      CASE WHEN l.is_residential THEN 'Residential charging point' ELSE c.name END AS charger_name,
      CASE WHEN l.is_residential THEN '' ELSE c.description END AS description,
      c.charger_type,
      c.connector_standard,
      c.current_type,
      c.max_power_kw,
      c.voltage_v,
      c.phases,
      c.supported_categories,
      c.pricing_model,
      c.price_per_kwh_paise,
      c.price_per_hour_paise,
      c.booking_mode,
      c.status AS charger_status,
      c.min_slot_minutes,
      c.max_slot_minutes,
      c.cable_provided,
      c.weather_protected,
      CASE WHEN l.is_residential THEN NULL ELSE c.safety_equipment_note END AS safety_equipment_note,
      c.is_demo,
      '{}'::jsonb AS metadata,
      c.created_at AS charger_created_at,
      c.updated_at AS charger_updated_at,
      CASE WHEN p.provider_type = 'private' THEN 'Private host' ELSE p.display_name END AS provider_display_name,
      p.provider_type,
      p.verification_status AS provider_verification_status,
      p.verified_at AS provider_verified_at,
      p.is_demo AS provider_is_demo,
      l.city_id,
      ct.name AS city_name,
      CASE WHEN l.is_residential THEN 'Private residential location' ELSE l.name END AS location_name,
      CASE WHEN l.is_residential THEN ct.name ELSE l.area_label END AS area_label,
      l.is_residential,
      ST_Y(l.discovery_geog::geometry) AS public_lat,
      ST_X(l.discovery_geog::geometry) AS public_lng,
      CASE WHEN l.is_residential THEN NULL ELSE l.parking_notes END AS parking_notes,
      CASE WHEN l.is_residential THEN ARRAY[]::text[] ELSE l.amenities END AS amenities,
      CASE
        WHEN o.pt IS NOT NULL
        THEN pg_catalog.round((ST_Distance(l.discovery_geog, o.pt) / 1000.0)::numeric, 1)::double precision
        ELSE NULL
      END AS distance_km,
      rs.rating_average,
      COALESCE(rs.review_count, 0)::bigint AS review_count
    FROM public.chargers AS c
    JOIN public.providers AS p ON p.id = c.provider_id
    JOIN public_locations AS l ON l.id = c.location_id
    JOIN public.cities AS ct ON ct.id = l.city_id
    CROSS JOIN origin AS o
    LEFT JOIN review_stats AS rs ON rs.charger_id = c.id
    WHERE c.status = 'active'
      AND p.verification_status = 'verified'
      AND (p_city_id IS NULL OR l.city_id = p_city_id)
      AND (p_connector IS NULL OR c.connector_standard = p_connector)
      AND (p_charger_type IS NULL OR c.charger_type = p_charger_type)
      AND (p_min_kw IS NULL OR c.max_power_kw >= p_min_kw)
      AND (p_booking_mode IS NULL OR c.booking_mode = p_booking_mode)
      AND (p_provider_type IS NULL OR p.provider_type = p_provider_type)
      AND (NOT COALESCE(p_verified_only, false) OR p.verification_status = 'verified')
      AND (
        p_max_price_paise IS NULL OR
        CASE WHEN c.pricing_model = 'per_hour' THEN c.price_per_hour_paise ELSE c.price_per_kwh_paise END <= p_max_price_paise
      )
      AND (
        p_query IS NULL OR p_query = '' OR
        c.name ILIKE '%' || p_query || '%' OR
        c.description ILIKE '%' || p_query || '%' OR
        l.area_label ILIKE '%' || p_query || '%' OR
        l.name ILIKE '%' || p_query || '%' OR
        p.display_name ILIKE '%' || p_query || '%' OR
        ct.name ILIKE '%' || p_query || '%'
      )
      AND (
        o.pt IS NULL OR p_radius_km IS NULL OR
        ST_DWithin(l.discovery_geog, o.pt, p_radius_km * 1000.0)
      )
      AND (
        p_min_lng IS NULL OR p_min_lat IS NULL OR p_max_lng IS NULL OR p_max_lat IS NULL OR
        ST_Intersects(
          l.discovery_geog::geometry,
          ST_MakeEnvelope(p_min_lng, p_min_lat, p_max_lng, p_max_lat, 4326)
        )
      )
  )
  SELECT
    f.*,
    pg_catalog.count(*) OVER()::bigint AS total_count
  FROM filtered AS f
  ORDER BY
    CASE WHEN p_sort = 'distance' THEN f.distance_km END ASC NULLS LAST,
    CASE WHEN p_sort = 'price' THEN
      CASE WHEN f.pricing_model = 'per_hour' THEN f.price_per_hour_paise ELSE f.price_per_kwh_paise END
    END ASC NULLS LAST,
    CASE WHEN p_sort = 'power' THEN f.max_power_kw END DESC NULLS LAST,
    CASE WHEN p_sort = 'rating' THEN f.rating_average END DESC NULLS LAST,
    CASE WHEN f.provider_verification_status = 'verified' THEN 0 ELSE 1 END ASC,
    f.distance_km ASC NULLS LAST,
    COALESCE(f.rating_average, 0) DESC,
    f.charger_created_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 20), 1), 50)
  OFFSET GREATEST(COALESCE(p_offset, 0), 0);
$function$;

REVOKE ALL ON FUNCTION public.search_chargers_nearby(
  double precision, double precision, double precision,
  double precision, double precision, double precision, double precision,
  text, text, public.connector_standard, public.charger_type,
  numeric, integer, public.booking_mode, public.provider_type,
  boolean, text, integer, integer
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_chargers_nearby(
  double precision, double precision, double precision,
  double precision, double precision, double precision, double precision,
  text, text, public.connector_standard, public.charger_type,
  numeric, integer, public.booking_mode, public.provider_type,
  boolean, text, integer, integer
) TO anon, authenticated;
