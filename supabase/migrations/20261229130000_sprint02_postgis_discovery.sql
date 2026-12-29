-- =============================================================================
-- URJA — Sprint 02: Privacy-Safe PostGIS Discovery RPC & Indexes
-- Never returns exact_geog, address_line1, address_line2, or access_instructions.
-- =============================================================================

CREATE INDEX IF NOT EXISTS locations_city_residential_idx
  ON public.locations (city_id, is_residential);

CREATE INDEX IF NOT EXISTS chargers_active_discovery_idx
  ON public.chargers (status, booking_mode, connector_standard, max_power_kw);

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
SET search_path = public, extensions
AS $$
  WITH origin AS (
    SELECT
      CASE
        WHEN p_lat IS NOT NULL AND p_lng IS NOT NULL
        THEN extensions.ST_SetSRID(extensions.ST_MakePoint(p_lng, p_lat), 4326)::extensions.geography
        ELSE NULL
      END AS pt
  ),
  review_stats AS (
    SELECT
      r.charger_id,
      ROUND(AVG(r.rating)::numeric, 1) AS rating_average,
      COUNT(*)::bigint AS review_count
    FROM public.reviews r
    WHERE r.moderation_status = 'published'
    GROUP BY r.charger_id
  ),
  filtered AS (
    SELECT
      c.id AS charger_id,
      c.provider_id,
      c.location_id,
      c.name AS charger_name,
      c.description,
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
      c.safety_equipment_note,
      c.is_demo,
      c.metadata,
      c.created_at AS charger_created_at,
      c.updated_at AS charger_updated_at,
      p.display_name AS provider_display_name,
      p.provider_type,
      p.verification_status AS provider_verification_status,
      p.verified_at AS provider_verified_at,
      p.is_demo AS provider_is_demo,
      l.city_id,
      ct.name AS city_name,
      l.name AS location_name,
      l.area_label,
      l.is_residential,
      -- Strictly expose ONLY public_geog (approximate for residential locations)
      extensions.ST_Y(l.public_geog::extensions.geometry) AS public_lat,
      extensions.ST_X(l.public_geog::extensions.geometry) AS public_lng,
      l.parking_notes,
      l.amenities,
      CASE
        WHEN o.pt IS NOT NULL
        THEN ROUND((extensions.ST_Distance(l.public_geog, o.pt) / 1000.0)::numeric, 1)::double precision
        ELSE NULL
      END AS distance_km,
      rs.rating_average,
      COALESCE(rs.review_count, 0)::bigint AS review_count
    FROM public.chargers c
    JOIN public.providers p ON p.id = c.provider_id
    JOIN public.locations l ON l.id = c.location_id
    JOIN public.cities ct ON ct.id = l.city_id
    CROSS JOIN origin o
    LEFT JOIN review_stats rs ON rs.charger_id = c.id
    WHERE c.status = 'active'
      AND p.verification_status <> 'suspended'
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
        extensions.ST_DWithin(l.public_geog, o.pt, p_radius_km * 1000.0)
      )
      AND (
        p_min_lng IS NULL OR p_min_lat IS NULL OR p_max_lng IS NULL OR p_max_lat IS NULL OR
        extensions.ST_Intersects(
          l.public_geog::extensions.geometry,
          extensions.ST_MakeEnvelope(p_min_lng, p_min_lat, p_max_lng, p_max_lat, 4326)
        )
      )
  )
  SELECT
    f.*,
    COUNT(*) OVER()::bigint AS total_count
  FROM filtered f
  ORDER BY
    CASE WHEN p_sort = 'distance' THEN f.distance_km END ASC NULLS LAST,
    CASE WHEN p_sort = 'price' THEN
      CASE WHEN f.pricing_model = 'per_hour' THEN f.price_per_hour_paise ELSE f.price_per_kwh_paise END
    END ASC NULLS LAST,
    CASE WHEN p_sort = 'power' THEN f.max_power_kw END DESC NULLS LAST,
    CASE WHEN p_sort = 'rating' THEN f.rating_average END DESC NULLS LAST,
    -- Default relevance: verified -> distance -> rating -> created_at
    CASE WHEN f.provider_verification_status = 'verified' THEN 0 ELSE 1 END ASC,
    f.distance_km ASC NULLS LAST,
    COALESCE(f.rating_average, 0) DESC,
    f.charger_created_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 20), 1), 50)
  OFFSET GREATEST(COALESCE(p_offset, 0), 0);
$$;

GRANT EXECUTE ON FUNCTION public.search_chargers_nearby(
  double precision, double precision, double precision,
  double precision, double precision, double precision, double precision,
  text, text, public.connector_standard, public.charger_type,
  numeric, integer, public.booking_mode, public.provider_type,
  boolean, text, integer, integer
) TO anon, authenticated;
