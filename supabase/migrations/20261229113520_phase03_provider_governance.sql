CREATE TABLE IF NOT EXISTS public.provider_onboarding_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  provider_type public.provider_type,
  draft jsonb NOT NULL DEFAULT '{}'::jsonb,
  step text NOT NULL DEFAULT 'profile',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);

ALTER TABLE public.provider_onboarding_drafts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS provider_onboarding_draft_own ON public.provider_onboarding_drafts;
CREATE POLICY provider_onboarding_draft_own
  ON public.provider_onboarding_drafts
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS provider_onboarding_draft_admin ON public.provider_onboarding_drafts;
CREATE POLICY provider_onboarding_draft_admin
  ON public.provider_onboarding_drafts
  FOR SELECT
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'staff'));