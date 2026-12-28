-- =============================================================================
-- URJA — Row Level Security Policies & Security Functions (Migration 0002)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.has_role(target_user uuid, target_role public.user_capability)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = target_user AND role = target_role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_provider_owner_or_member(target_user uuid, target_provider uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.providers p
    WHERE p.id = target_provider AND p.owner_user_id = target_user
  ) OR EXISTS (
    SELECT 1 FROM public.provider_members pm
    WHERE pm.provider_id = target_provider
      AND pm.user_id = target_user
      AND pm.status = 'active'
  );
$$;

-- Enable RLS on all user-facing tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chargers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.availability_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.availability_exceptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_chargers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.charging_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.review_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY profiles_select_own_or_admin ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- User roles: users can read own roles; only admins can insert/delete
CREATE POLICY user_roles_select_own_or_admin ON public.user_roles
  FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY user_roles_admin_manage ON public.user_roles
  FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Vehicles: strictly owner or admin
CREATE POLICY vehicles_owner_all ON public.vehicles
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY vehicles_admin_select ON public.vehicles
  FOR SELECT USING (public.has_role(auth.uid(), 'admin'));

-- Providers: public non-sensitive read via API view; write strictly owner or admin
CREATE POLICY providers_read_active_or_owner ON public.providers
  FOR SELECT USING (
    verification_status = 'verified'
    OR owner_user_id = auth.uid()
    OR public.is_provider_owner_or_member(auth.uid(), id)
    OR public.has_role(auth.uid(), 'admin')
  );
CREATE POLICY providers_update_owner ON public.providers
  FOR UPDATE USING (owner_user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY providers_insert_self ON public.providers
  FOR INSERT WITH CHECK (owner_user_id = auth.uid());

-- Locations: exact street address masked in API layer; DB permits owner/admin direct write
CREATE POLICY locations_select_owner_or_admin ON public.locations
  FOR SELECT USING (
    public.is_provider_owner_or_member(auth.uid(), provider_id)
    OR public.has_role(auth.uid(), 'admin')
    OR NOT is_residential
  );
CREATE POLICY locations_manage_owner ON public.locations
  FOR ALL USING (public.is_provider_owner_or_member(auth.uid(), provider_id) OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.is_provider_owner_or_member(auth.uid(), provider_id) OR public.has_role(auth.uid(), 'admin'));

-- Chargers
CREATE POLICY chargers_select_public_or_owner ON public.chargers
  FOR SELECT USING (
    status = 'active'
    OR public.is_provider_owner_or_member(auth.uid(), provider_id)
    OR public.has_role(auth.uid(), 'admin')
  );
CREATE POLICY chargers_manage_owner ON public.chargers
  FOR ALL USING (public.is_provider_owner_or_member(auth.uid(), provider_id) OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.is_provider_owner_or_member(auth.uid(), provider_id) OR public.has_role(auth.uid(), 'admin'));

-- Availability
CREATE POLICY avail_rules_read ON public.availability_rules FOR SELECT USING (true);
CREATE POLICY avail_rules_write ON public.availability_rules FOR ALL USING (
  EXISTS (
    SELECT 1 FROM public.chargers c
    WHERE c.id = charger_id
      AND (public.is_provider_owner_or_member(auth.uid(), c.provider_id) OR public.has_role(auth.uid(), 'admin'))
  )
);

-- Saved chargers
CREATE POLICY saved_chargers_own ON public.saved_chargers
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Bookings: customer, owning provider, or admin/staff
CREATE POLICY bookings_select_participant ON public.bookings
  FOR SELECT USING (
    customer_id = auth.uid()
    OR public.is_provider_owner_or_member(auth.uid(), provider_id)
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'staff')
  );

-- Payments: customer, owning provider, or admin
CREATE POLICY payments_select_participant ON public.payments
  FOR SELECT USING (
    customer_id = auth.uid()
    OR public.is_provider_owner_or_member(auth.uid(), provider_id)
    OR public.has_role(auth.uid(), 'admin')
  );

-- Ledger & Payouts: owning provider or admin
CREATE POLICY ledger_select_owner ON public.ledger_entries
  FOR SELECT USING (public.is_provider_owner_or_member(auth.uid(), provider_id) OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY payouts_select_owner ON public.payouts
  FOR SELECT USING (public.is_provider_owner_or_member(auth.uid(), provider_id) OR public.has_role(auth.uid(), 'admin'));

-- Verification records: strictly owning provider or admin/staff
CREATE POLICY verification_select_owner_or_admin ON public.verification_records
  FOR SELECT USING (
    public.is_provider_owner_or_member(auth.uid(), provider_id)
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'staff')
  );
CREATE POLICY verification_insert_owner ON public.verification_records
  FOR INSERT WITH CHECK (
    submitted_by_user_id = auth.uid()
    AND public.is_provider_owner_or_member(auth.uid(), provider_id)
  );

-- Reviews: published reviews readable; insert ONLY by customer of completed booking
CREATE POLICY reviews_read_published ON public.reviews
  FOR SELECT USING (
    moderation_status = 'published'
    OR customer_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin')
  );
CREATE POLICY reviews_insert_completed_booking ON public.reviews
  FOR INSERT WITH CHECK (
    customer_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_id
        AND b.customer_id = auth.uid()
        AND b.status = 'completed'
    )
  );

-- Notifications: strictly owner
CREATE POLICY notifications_own ON public.notifications
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Audit logs: strictly admin/staff read-only
CREATE POLICY audit_logs_admin_read ON public.audit_logs
  FOR SELECT USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));
