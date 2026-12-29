CREATE UNIQUE INDEX IF NOT EXISTS vehicles_one_primary_per_user
  ON public.vehicles (user_id)
  WHERE is_primary;

CREATE TABLE IF NOT EXISTS public.account_deletion_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'completed', 'cancelled')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES public.profiles(id),
  UNIQUE (user_id)
);

ALTER TABLE public.account_deletion_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS account_deletion_request_own ON public.account_deletion_requests;
CREATE POLICY account_deletion_request_own
  ON public.account_deletion_requests
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.expire_unfinished_bookings()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  changed_count integer;
BEGIN
  UPDATE public.bookings
  SET status = 'expired',
      updated_at = now()
  WHERE status IN ('pending_provider', 'pending_payment')
    AND (
      (status = 'pending_provider' AND request_expires_at IS NOT NULL AND request_expires_at < now())
      OR (status = 'pending_payment' AND hold_expires_at IS NOT NULL AND hold_expires_at < now())
    );

  GET DIAGNOSTICS changed_count = ROW_COUNT;
  RETURN changed_count;
END;
$$;

REVOKE ALL ON FUNCTION public.expire_unfinished_bookings() FROM PUBLIC;

DROP POLICY IF EXISTS bookings_insert_customer ON public.bookings;
CREATE POLICY bookings_insert_customer ON public.bookings
  FOR INSERT TO authenticated
  WITH CHECK (
    customer_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.vehicles AS v
      WHERE v.id = vehicle_id
        AND v.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS bookings_update_participant ON public.bookings;
CREATE POLICY bookings_update_participant ON public.bookings
  FOR UPDATE TO authenticated
  USING (
    customer_id = auth.uid()
    OR public.is_provider_owner_or_member(auth.uid(), provider_id)
    OR public.has_role(auth.uid(), 'admin')
  )
  WITH CHECK (
    customer_id = auth.uid()
    OR public.is_provider_owner_or_member(auth.uid(), provider_id)
    OR public.has_role(auth.uid(), 'admin')
  );