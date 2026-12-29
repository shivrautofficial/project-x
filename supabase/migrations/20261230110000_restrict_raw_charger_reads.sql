-- Public charger data is exposed only through search_chargers_nearby, which
-- applies the verified-provider filter and a privacy-safe field projection.
DROP POLICY IF EXISTS chargers_select_public_or_owner ON public.chargers;
CREATE POLICY chargers_select_public_or_owner ON public.chargers
  FOR SELECT
  USING (
    public.is_provider_owner_or_member(auth.uid(), provider_id)
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'staff')
  );
