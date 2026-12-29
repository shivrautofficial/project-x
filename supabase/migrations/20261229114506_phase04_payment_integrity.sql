ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS pricing_snapshot jsonb,
  ADD COLUMN IF NOT EXISTS timeout_at timestamptz;

ALTER TABLE public.refunds
  ADD COLUMN IF NOT EXISTS gateway_refund_id text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS failure_reason text;

ALTER TABLE public.ledger_entries
  ADD COLUMN IF NOT EXISTS origin text NOT NULL DEFAULT 'booking',
  ADD COLUMN IF NOT EXISTS currency char(3) NOT NULL DEFAULT 'INR',
  ADD COLUMN IF NOT EXISTS reverses_entry_id uuid REFERENCES public.ledger_entries(id);

CREATE TABLE IF NOT EXISTS public.payment_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
  from_status public.payment_status,
  to_status public.payment_status NOT NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.refund_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  refund_id uuid NOT NULL REFERENCES public.refunds(id) ON DELETE CASCADE,
  from_status text,
  to_status text NOT NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS payments_one_captured_per_booking
  ON public.payments (booking_id)
  WHERE status = 'captured';

ALTER TABLE public.payment_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refund_status_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS payment_history_participant ON public.payment_status_history;
CREATE POLICY payment_history_participant ON public.payment_status_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.payments p
      WHERE p.id = payment_id
        AND (
          p.customer_id = auth.uid()
          OR p.provider_id IN (
            SELECT pr.id FROM public.providers pr
            WHERE pr.owner_user_id = auth.uid()
          )
          OR public.has_role(auth.uid(), 'admin')
        )
    )
  );

DROP POLICY IF EXISTS refund_history_participant ON public.refund_status_history;
CREATE POLICY refund_history_participant ON public.refund_status_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.refunds r
      JOIN public.payments p ON p.id = r.payment_id
      WHERE r.id = refund_id
        AND (
          p.customer_id = auth.uid()
          OR p.provider_id IN (
            SELECT pr.id FROM public.providers pr
            WHERE pr.owner_user_id = auth.uid()
          )
          OR public.has_role(auth.uid(), 'admin')
        )
    )
  );