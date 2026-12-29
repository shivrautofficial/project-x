-- Run only in a newly-created disposable local test database whose PostGIS
-- extension was installed in public. This script makes no changes elsewhere.
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA public;

DO $compat$
DECLARE
  v_exact public.geography := public.ST_SetSRID(public.ST_MakePoint(77.1234, 12.3456), 4326)::public.geography;
  v_approx public.geography;
BEGIN
  PERFORM set_config('search_path', 'pg_catalog,public,extensions', true);
  v_approx := ST_Project(v_exact, 400, 1.25);
  IF ST_Distance(v_exact, v_approx) < 399 OR ST_Distance(v_exact, v_approx) > 401 THEN
    RAISE EXCEPTION 'PostGIS function lookup failed with extension in public';
  END IF;
  IF ST_X(v_approx::geometry) = 77.1234 AND ST_Y(v_approx::geometry) = 12.3456 THEN
    RAISE EXCEPTION 'Approximate location unexpectedly equals exact point';
  END IF;
END;
$compat$;
