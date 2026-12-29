-- =============================================================================
-- URJA — Initial PostgreSQL + PostGIS Schema (Migration 0001)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "postgis" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- Enums
CREATE TYPE public.user_capability AS ENUM (
  'customer', 'private_provider', 'business_provider', 'staff', 'admin', 'support_agent'
);

CREATE TYPE public.verification_status AS ENUM (
  'not_submitted', 'pending', 'under_review', 'verified', 'rejected', 'suspended'
);

CREATE TYPE public.provider_type AS ENUM ('private', 'commercial');
CREATE TYPE public.charger_type AS ENUM ('ac_slow', 'ac_fast', 'dc_fast', 'dc_ultra');
CREATE TYPE public.current_type AS ENUM ('ac', 'dc');
CREATE TYPE public.connector_standard AS ENUM (
  'type_2', 'ccs2', 'bharat_ac001', 'bharat_dc001', 'gbt', 'chademo', 'three_pin_15a'
);
CREATE TYPE public.vehicle_category AS ENUM (
  '2w', '3w', '4w_hatch', '4w_sedan', '4w_suv', 'commercial_van'
);
CREATE TYPE public.booking_mode AS ENUM ('instant', 'manual');
CREATE TYPE public.charger_status AS ENUM ('draft', 'active', 'paused', 'suspended');
CREATE TYPE public.booking_status AS ENUM (
  'draft', 'pending_provider', 'pending_payment', 'confirmed', 'rejected',
  'failed', 'expired', 'in_progress', 'completed', 'cancelled', 'disputed'
);
CREATE TYPE public.payment_status AS ENUM (
  'created', 'pending', 'authorized', 'captured', 'failed', 'refunded', 'partially_refunded'
);
CREATE TYPE public.review_moderation_status AS ENUM ('published', 'flagged', 'hidden');
CREATE TYPE public.ledger_entry_type AS ENUM (
  'booking_credit', 'platform_fee_debit', 'refund_debit', 'payout_debit', 'adjustment'
);

-- Cities
CREATE TABLE public.cities (
  id text PRIMARY KEY,
  name text NOT NULL,
  state text NOT NULL,
  country text NOT NULL DEFAULT 'IN',
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  center extensions.geography(Point, 4326) NOT NULL,
  radius_km numeric(6,2) NOT NULL DEFAULT 35,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Profiles (1:1 with Supabase auth.users — NO passwords stored here)
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL,
  phone text,
  avatar_url text,
  preferred_city_id text REFERENCES public.cities(id),
  is_active boolean NOT NULL DEFAULT true,
  is_demo boolean NOT NULL DEFAULT false,
  onboarding_completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Multi-capability roles
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.user_capability NOT NULL,
  granted_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

-- Vehicles
CREATE TABLE public.vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  make text NOT NULL,
  model text NOT NULL,
  variant text,
  year integer NOT NULL CHECK (year >= 2015 AND year <= 2035),
  category public.vehicle_category NOT NULL,
  connectors public.connector_standard[] NOT NULL CHECK (array_length(connectors, 1) >= 1),
  max_ac_kw numeric(6,2) NOT NULL DEFAULT 0,
  max_dc_kw numeric(6,2) NOT NULL DEFAULT 0,
  battery_kwh numeric(6,2) NOT NULL CHECK (battery_kwh > 0),
  registration_label text,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Providers (private individuals & commercial operators)
CREATE TABLE public.providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  provider_type public.provider_type NOT NULL,
  display_name text NOT NULL,
  legal_name text,
  business_registration_no text,
  gst_number text,
  bio text,
  verification_status public.verification_status NOT NULL DEFAULT 'not_submitted',
  verified_at timestamptz,
  rejection_reason text,
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.provider_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.providers(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  invited_email text,
  member_role text NOT NULL CHECK (member_role IN ('owner', 'manager', 'operator', 'viewer')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'invited', 'removed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Locations (separate from charging points for commercial multi-bay stations)
CREATE TABLE public.locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.providers(id) ON DELETE CASCADE,
  city_id text NOT NULL REFERENCES public.cities(id),
  name text NOT NULL,
  area_label text NOT NULL,
  is_residential boolean NOT NULL DEFAULT false,
  public_geog extensions.geography(Point, 4326) NOT NULL,
  exact_geog extensions.geography(Point, 4326) NOT NULL,
  address_line1 text NOT NULL,
  address_line2 text,
  postal_code text NOT NULL,
  access_instructions text,
  parking_notes text,
  amenities text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX locations_public_geog_idx ON public.locations USING gist (public_geog);
CREATE INDEX locations_provider_idx ON public.locations (provider_id);

-- Chargers (individual charging points)
CREATE TABLE public.chargers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.providers(id) ON DELETE CASCADE,
  location_id uuid NOT NULL REFERENCES public.locations(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL,
  charger_type public.charger_type NOT NULL,
  connector_standard public.connector_standard NOT NULL,
  current_type public.current_type NOT NULL,
  max_power_kw numeric(6,2) NOT NULL CHECK (max_power_kw > 0),
  voltage_v integer NOT NULL CHECK (voltage_v >= 100 AND voltage_v <= 1000),
  phases smallint NOT NULL CHECK (phases IN (1, 3)),
  supported_categories public.vehicle_category[] NOT NULL,
  pricing_model text NOT NULL CHECK (pricing_model IN ('per_kwh', 'per_hour')),
  price_per_kwh_paise integer NOT NULL DEFAULT 0 CHECK (price_per_kwh_paise >= 0),
  price_per_hour_paise integer NOT NULL DEFAULT 0 CHECK (price_per_hour_paise >= 0),
  booking_mode public.booking_mode NOT NULL DEFAULT 'instant',
  status public.charger_status NOT NULL DEFAULT 'draft',
  min_slot_minutes integer NOT NULL DEFAULT 30,
  max_slot_minutes integer NOT NULL DEFAULT 240,
  cable_provided boolean NOT NULL DEFAULT true,
  weather_protected boolean NOT NULL DEFAULT true,
  safety_equipment_note text,
  is_demo boolean NOT NULL DEFAULT false,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX chargers_search_idx ON public.chargers (status, connector_standard, charger_type, max_power_kw);
CREATE INDEX chargers_location_idx ON public.chargers (location_id);
CREATE INDEX chargers_provider_idx ON public.chargers (provider_id);

CREATE TABLE public.charger_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  charger_id uuid NOT NULL REFERENCES public.chargers(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.charger_compatibility (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  charger_id uuid NOT NULL REFERENCES public.chargers(id) ON DELETE CASCADE,
  vehicle_category public.vehicle_category NOT NULL,
  connector_standard public.connector_standard NOT NULL,
  max_supported_kw numeric(6,2),
  notes text,
  UNIQUE (charger_id, vehicle_category, connector_standard)
);

-- Availability
CREATE TABLE public.availability_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  charger_id uuid NOT NULL REFERENCES public.chargers(id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_minute integer NOT NULL CHECK (start_minute BETWEEN 0 AND 1439),
  end_minute integer NOT NULL CHECK (end_minute BETWEEN 1 AND 1440 AND end_minute > start_minute),
  is_available boolean NOT NULL DEFAULT true
);

CREATE TABLE public.availability_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  charger_id uuid NOT NULL REFERENCES public.chargers(id) ON DELETE CASCADE,
  exception_date date NOT NULL,
  is_blocked boolean NOT NULL DEFAULT true,
  start_minute integer,
  end_minute integer,
  reason text
);

-- Saved chargers
CREATE TABLE public.saved_chargers (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  charger_id uuid NOT NULL REFERENCES public.chargers(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, charger_id)
);

-- Bookings with PostgreSQL exclusion constraint preventing double bookings
CREATE TABLE public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code text NOT NULL UNIQUE,
  customer_id uuid NOT NULL REFERENCES public.profiles(id),
  provider_id uuid NOT NULL REFERENCES public.providers(id),
  charger_id uuid NOT NULL REFERENCES public.chargers(id),
  location_id uuid NOT NULL REFERENCES public.locations(id),
  vehicle_id uuid NOT NULL REFERENCES public.vehicles(id),
  booking_mode public.booking_mode NOT NULL,
  status public.booking_status NOT NULL DEFAULT 'pending_provider',
  start_time timestamptz NOT NULL,
  end_time timestamptz NOT NULL,
  pricing_model text NOT NULL,
  duration_minutes integer NOT NULL,
  estimated_kwh numeric(6,2) NOT NULL,
  unit_rate_paise integer NOT NULL,
  base_amount_paise integer NOT NULL,
  platform_fee_paise integer NOT NULL,
  gst_paise integer NOT NULL,
  total_amount_paise integer NOT NULL,
  provider_net_paise integer NOT NULL,
  hold_expires_at timestamptz,
  request_expires_at timestamptz,
  payment_deadline_at timestamptz,
  notes text,
  dispute_reason text,
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_time > start_time),
  EXCLUDE USING gist (
    charger_id WITH =,
    tstzrange(start_time, end_time, '[)') WITH &&
  ) WHERE (status IN ('pending_payment', 'confirmed', 'in_progress'))
);

CREATE INDEX bookings_customer_idx ON public.bookings (customer_id, created_at DESC);
CREATE INDEX bookings_provider_idx ON public.bookings (provider_id, created_at DESC);

CREATE TABLE public.booking_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  actor_user_id uuid REFERENCES public.profiles(id),
  from_status public.booking_status,
  to_status public.booking_status NOT NULL,
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.booking_cancellations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  cancelled_by_user_id uuid REFERENCES public.profiles(id),
  reason text,
  refundable_paise integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Separate charging session record (booking != proof of energy delivered)
CREATE TABLE public.charging_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  charger_id uuid NOT NULL REFERENCES public.chargers(id),
  started_at timestamptz,
  ended_at timestamptz,
  meter_start_kwh numeric(10,3),
  meter_end_kwh numeric(10,3),
  energy_delivered_kwh numeric(10,3),
  verification_source text NOT NULL DEFAULT 'provider_confirmed'
    CHECK (verification_source IN ('provider_confirmed', 'admin_validated', 'ocpp_hardware')),
  confirmed_by_user_id uuid REFERENCES public.profiles(id),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Payments & Ledger
CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id),
  customer_id uuid NOT NULL REFERENCES public.profiles(id),
  provider_id uuid NOT NULL REFERENCES public.providers(id),
  gateway text NOT NULL CHECK (gateway IN ('sandbox', 'razorpay', 'stripe')),
  gateway_order_id text NOT NULL UNIQUE,
  gateway_payment_id text,
  mode text NOT NULL DEFAULT 'sandbox' CHECK (mode IN ('sandbox', 'live')),
  amount_paise integer NOT NULL CHECK (amount_paise >= 0),
  platform_fee_paise integer NOT NULL DEFAULT 0,
  currency char(3) NOT NULL DEFAULT 'INR',
  status public.payment_status NOT NULL DEFAULT 'created',
  failure_reason text,
  idempotency_key text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.payment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid REFERENCES public.payments(id),
  gateway text NOT NULL,
  webhook_event_id text NOT NULL,
  event_type text NOT NULL,
  signature_verified boolean NOT NULL DEFAULT false,
  payload_summary text NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (gateway, webhook_event_id)
);

CREATE TABLE public.refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES public.payments(id),
  booking_id uuid NOT NULL REFERENCES public.bookings(id),
  amount_paise integer NOT NULL CHECK (amount_paise > 0),
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processed', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.platform_fees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL UNIQUE REFERENCES public.payments(id),
  booking_id uuid NOT NULL REFERENCES public.bookings(id),
  fee_paise integer NOT NULL CHECK (fee_paise >= 0),
  gst_paise integer NOT NULL CHECK (gst_paise >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.providers(id),
  booking_id uuid REFERENCES public.bookings(id),
  payment_id uuid REFERENCES public.payments(id),
  entry_type public.ledger_entry_type NOT NULL,
  amount_paise integer NOT NULL,
  description text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'available', 'settled')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE VIEW public.provider_balances AS
SELECT
  provider_id,
  COALESCE(SUM(CASE WHEN status = 'available' THEN amount_paise ELSE 0 END), 0) AS available_paise,
  COALESCE(SUM(CASE WHEN status = 'pending' THEN amount_paise ELSE 0 END), 0) AS pending_paise,
  COALESCE(SUM(CASE WHEN entry_type = 'booking_credit' THEN amount_paise ELSE 0 END), 0) AS total_earned_paise,
  COALESCE(SUM(CASE WHEN entry_type = 'platform_fee_debit' THEN ABS(amount_paise) ELSE 0 END), 0) AS total_fees_paise
FROM public.ledger_entries
GROUP BY provider_id;

CREATE TABLE public.payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.providers(id),
  amount_paise integer NOT NULL CHECK (amount_paise > 0),
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'processing', 'paid', 'failed')),
  reference_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Verification
CREATE TABLE public.verification_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.providers(id) ON DELETE CASCADE,
  submitted_by_user_id uuid NOT NULL REFERENCES public.profiles(id),
  provider_type public.provider_type NOT NULL,
  status public.verification_status NOT NULL DEFAULT 'pending',
  document_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
  safety_declaration_accepted boolean NOT NULL DEFAULT false,
  notes text,
  reviewed_by_user_id uuid REFERENCES public.profiles(id),
  review_note text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);

-- Reviews (strictly one per completed booking)
CREATE TABLE public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL UNIQUE REFERENCES public.bookings(id),
  charger_id uuid NOT NULL REFERENCES public.chargers(id),
  provider_id uuid NOT NULL REFERENCES public.providers(id),
  customer_id uuid NOT NULL REFERENCES public.profiles(id),
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL,
  moderation_status public.review_moderation_status NOT NULL DEFAULT 'published',
  report_count integer NOT NULL DEFAULT 0,
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.review_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id uuid NOT NULL UNIQUE REFERENCES public.reviews(id) ON DELETE CASCADE,
  provider_id uuid NOT NULL REFERENCES public.providers(id),
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Notifications & Support
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  href text,
  is_read boolean NOT NULL DEFAULT false,
  channel text NOT NULL DEFAULT 'in_app' CHECK (channel IN ('in_app', 'email')),
  delivery_status text NOT NULL DEFAULT 'delivered',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.support_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  booking_id uuid REFERENCES public.bookings(id),
  subject text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.support_conversations(id) ON DELETE CASCADE,
  sender_role text NOT NULL CHECK (sender_role IN ('user', 'assistant', 'support_agent')),
  sender_user_id uuid REFERENCES public.profiles(id),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Immutable audit trail
CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES public.profiles(id),
  actor_role text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
