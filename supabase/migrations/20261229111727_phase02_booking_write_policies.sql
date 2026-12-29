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