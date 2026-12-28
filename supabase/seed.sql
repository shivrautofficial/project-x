-- =============================================================================
-- URJA — Seed Cities & Clearly Labeled Demo Catalog Notes
-- Run after 0001_initial_schema.sql and 0002_rls_and_functions.sql
-- =============================================================================

INSERT INTO public.cities (id, name, state, country, timezone, center, radius_km, is_active) VALUES
  ('bengaluru', 'Bengaluru', 'Karnataka', 'IN', 'Asia/Kolkata', ST_GeogFromText('SRID=4326;POINT(77.5946 12.9716)'), 40, true),
  ('mumbai', 'Mumbai', 'Maharashtra', 'IN', 'Asia/Kolkata', ST_GeogFromText('SRID=4326;POINT(72.8777 19.0760)'), 35, true),
  ('delhi-ncr', 'Delhi NCR', 'Delhi', 'IN', 'Asia/Kolkata', ST_GeogFromText('SRID=4326;POINT(77.2090 28.6139)'), 45, true),
  ('pune', 'Pune', 'Maharashtra', 'IN', 'Asia/Kolkata', ST_GeogFromText('SRID=4326;POINT(73.8567 18.5204)'), 30, true),
  ('hyderabad', 'Hyderabad', 'Telangana', 'IN', 'Asia/Kolkata', ST_GeogFromText('SRID=4326;POINT(78.4867 17.3850)'), 35, false),
  ('chennai', 'Chennai', 'Tamil Nadu', 'IN', 'Asia/Kolkata', ST_GeogFromText('SRID=4326;POINT(80.2707 13.0827)'), 30, false)
ON CONFLICT (id) DO NOTHING;

-- Note: Create real Supabase Auth users via Dashboard or Auth API before seeding
-- providers, locations, chargers, and bookings. No fake customer testimonials or
-- fake verification badges are seeded here.
