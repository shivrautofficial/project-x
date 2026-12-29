-- Correct the PL/pgSQL clock variable without rewriting the applied migration.
CREATE OR REPLACE FUNCTION public.expire_unfinished_bookings()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  changed_count integer;
  v_now timestamptz := pg_catalog.now();
BEGIN
  UPDATE public.bookings
  SET status = 'expired',
      updated_at = v_now
  WHERE status IN ('pending_provider', 'pending_payment')
    AND (
      (status = 'pending_provider' AND request_expires_at IS NOT NULL AND request_expires_at < v_now)
      OR (status = 'pending_payment' AND hold_expires_at IS NOT NULL AND hold_expires_at < v_now)
    );

  GET DIAGNOSTICS changed_count = ROW_COUNT;
  RETURN changed_count;
END;
$function$;
REVOKE ALL ON FUNCTION public.expire_unfinished_bookings() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expire_unfinished_bookings() TO service_role;
