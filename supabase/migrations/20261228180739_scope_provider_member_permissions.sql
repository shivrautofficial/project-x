CREATE OR REPLACE FUNCTION public.has_provider_role(
  target_user uuid,
  target_provider uuid,
  allowed_roles text[]
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.providers AS p
    WHERE p.id = target_provider
      AND p.owner_user_id = target_user
  ) OR EXISTS (
    SELECT 1
    FROM public.provider_members AS pm
    WHERE pm.provider_id = target_provider
      AND pm.user_id = target_user
      AND pm.status = 'active'
      AND pm.member_role = ANY (allowed_roles)
  );
$$;

DROP POLICY IF EXISTS locations_manage_owner ON public.locations;
CREATE POLICY locations_manage_owner ON public.locations
  FOR ALL USING (
    public.has_provider_role(auth.uid(), provider_id, ARRAY['owner', 'manager'])
    OR public.has_role(auth.uid(), 'admin')
  )
  WITH CHECK (
    public.has_provider_role(auth.uid(), provider_id, ARRAY['owner', 'manager'])
    OR public.has_role(auth.uid(), 'admin')
  );

DROP POLICY IF EXISTS chargers_manage_owner ON public.chargers;
CREATE POLICY chargers_manage_owner ON public.chargers
  FOR ALL USING (
    public.has_provider_role(auth.uid(), provider_id, ARRAY['owner', 'manager'])
    OR public.has_role(auth.uid(), 'admin')
  )
  WITH CHECK (
    public.has_provider_role(auth.uid(), provider_id, ARRAY['owner', 'manager'])
    OR public.has_role(auth.uid(), 'admin')
  );

DROP POLICY IF EXISTS avail_rules_write ON public.availability_rules;
CREATE POLICY avail_rules_write ON public.availability_rules
  FOR ALL USING (
    EXISTS (
      SELECT 1
      FROM public.chargers AS c
      WHERE c.id = charger_id
        AND (
          public.has_provider_role(auth.uid(), c.provider_id, ARRAY['owner', 'manager', 'operator'])
          OR public.has_role(auth.uid(), 'admin')
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.chargers AS c
      WHERE c.id = charger_id
        AND (
          public.has_provider_role(auth.uid(), c.provider_id, ARRAY['owner', 'manager', 'operator'])
          OR public.has_role(auth.uid(), 'admin')
        )
    )
  );

DROP POLICY IF EXISTS charger_photos_insert_provider ON storage.objects;
CREATE POLICY charger_photos_insert_provider
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'charger-photos'
    AND EXISTS (
      SELECT 1
      FROM public.providers AS p
      WHERE p.id::text = (storage.foldername(name))[1]
        AND public.has_provider_role(auth.uid(), p.id, ARRAY['owner', 'manager', 'operator'])
    )
  );

DROP POLICY IF EXISTS charger_photos_update_provider ON storage.objects;
CREATE POLICY charger_photos_update_provider
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'charger-photos'
    AND EXISTS (
      SELECT 1
      FROM public.providers AS p
      WHERE p.id::text = (storage.foldername(name))[1]
        AND public.has_provider_role(auth.uid(), p.id, ARRAY['owner', 'manager', 'operator'])
    )
  )
  WITH CHECK (
    bucket_id = 'charger-photos'
    AND EXISTS (
      SELECT 1
      FROM public.providers AS p
      WHERE p.id::text = (storage.foldername(name))[1]
        AND public.has_provider_role(auth.uid(), p.id, ARRAY['owner', 'manager', 'operator'])
    )
  );

DROP POLICY IF EXISTS charger_photos_delete_provider ON storage.objects;
CREATE POLICY charger_photos_delete_provider
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'charger-photos'
    AND EXISTS (
      SELECT 1
      FROM public.providers AS p
      WHERE p.id::text = (storage.foldername(name))[1]
        AND public.has_provider_role(auth.uid(), p.id, ARRAY['owner', 'manager', 'operator'])
    )
  );

DROP POLICY IF EXISTS payments_select_participant ON public.payments;
CREATE POLICY payments_select_participant ON public.payments
  FOR SELECT USING (
    customer_id = auth.uid()
    OR public.has_provider_role(auth.uid(), provider_id, ARRAY['owner', 'manager'])
    OR public.has_role(auth.uid(), 'admin')
  );

DROP POLICY IF EXISTS ledger_select_owner ON public.ledger_entries;
CREATE POLICY ledger_select_owner ON public.ledger_entries
  FOR SELECT USING (
    public.has_provider_role(auth.uid(), provider_id, ARRAY['owner', 'manager'])
    OR public.has_role(auth.uid(), 'admin')
  );

DROP POLICY IF EXISTS payouts_select_owner ON public.payouts;
CREATE POLICY payouts_select_owner ON public.payouts
  FOR SELECT USING (
    public.has_provider_role(auth.uid(), provider_id, ARRAY['owner', 'manager'])
    OR public.has_role(auth.uid(), 'admin')
  );

DROP POLICY IF EXISTS verification_select_owner_or_admin ON public.verification_records;
CREATE POLICY verification_select_owner_or_admin ON public.verification_records
  FOR SELECT USING (
    public.has_provider_role(auth.uid(), provider_id, ARRAY['owner', 'manager'])
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'staff')
  );

DROP POLICY IF EXISTS verification_insert_owner ON public.verification_records;
CREATE POLICY verification_insert_owner ON public.verification_records
  FOR INSERT WITH CHECK (
    submitted_by_user_id = auth.uid()
    AND public.has_provider_role(auth.uid(), provider_id, ARRAY['owner', 'manager'])
  );