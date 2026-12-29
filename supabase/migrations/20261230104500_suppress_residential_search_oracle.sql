-- Patch only the residential free-text search predicate of the stable RPC.
-- Keeping this as a forward migration avoids rewriting its applied definition.
DO $migration$
DECLARE
  function_signature regprocedure :=
    'public.search_chargers_nearby(double precision,double precision,double precision,double precision,double precision,double precision,double precision,text,text,public.connector_standard,public.charger_type,numeric,integer,public.booking_mode,public.provider_type,boolean,text,integer,integer)'::regprocedure;
  function_definition text := pg_catalog.pg_get_functiondef(function_signature);
  old_predicate text := $old$
        c.name ILIKE '%' || p_query || '%' OR
        c.description ILIKE '%' || p_query || '%' OR
        l.area_label ILIKE '%' || p_query || '%' OR
        l.name ILIKE '%' || p_query || '%' OR
        p.display_name ILIKE '%' || p_query || '%' OR
        ct.name ILIKE '%' || p_query || '%'
$old$;
  new_predicate text := $new$
        ct.name ILIKE '%' || p_query || '%' OR
        (
          NOT l.is_residential
          AND (
            c.name ILIKE '%' || p_query || '%' OR
            c.description ILIKE '%' || p_query || '%' OR
            l.area_label ILIKE '%' || p_query || '%' OR
            l.name ILIKE '%' || p_query || '%' OR
            p.display_name ILIKE '%' || p_query || '%'
          )
        )
$new$;
BEGIN
  IF pg_catalog.strpos(function_definition, old_predicate) = 0 THEN
    RAISE EXCEPTION 'Expected discovery predicate was not found; refusing to alter the RPC';
  END IF;

  function_definition := pg_catalog.replace(function_definition, old_predicate, new_predicate);
  EXECUTE function_definition;
END;
$migration$;
