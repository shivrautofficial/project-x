-- A stable event key prevents retried state transitions from creating duplicate notifications.
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS dedupe_key text;

CREATE UNIQUE INDEX IF NOT EXISTS notifications_dedupe_key_unique
  ON public.notifications (dedupe_key);

CREATE OR REPLACE FUNCTION public.create_authorized_notification(
  p_type text,
  p_entity_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_service_role boolean := COALESCE(auth.role() = 'service_role', false);
  v_customer_id uuid;
  v_provider_id uuid;
  v_owner_user_id uuid;
  v_recipient_id uuid;
  v_reference text;
  v_status text;
  v_booking_mode text;
  v_title text;
  v_body text;
  v_href text;
  v_dedupe_key text;
  v_is_provider boolean := false;
  v_rows integer;
BEGIN
  IF v_actor IS NULL AND NOT v_service_role THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_type IN (
    'booking_requested',
    'booking_accepted',
    'booking_declined',
    'booking_cancelled',
    'booking_confirmed'
  ) THEN
    SELECT
      b.customer_id,
      b.provider_id,
      b.reference_code,
      b.status::text,
      b.booking_mode::text,
      p.owner_user_id
    INTO
      v_customer_id,
      v_provider_id,
      v_reference,
      v_status,
      v_booking_mode,
      v_owner_user_id
    FROM public.bookings AS b
    JOIN public.providers AS p ON p.id = b.provider_id
    WHERE b.id = p_entity_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Booking not found' USING ERRCODE = '42501';
    END IF;

    IF v_actor IS NOT NULL THEN
      SELECT v_actor = v_owner_user_id OR EXISTS (
        SELECT 1
        FROM public.provider_members AS pm
        WHERE pm.provider_id = v_provider_id
          AND pm.user_id = v_actor
          AND pm.status = 'active'
          AND pm.member_role IN ('owner', 'manager', 'operator')
      )
      INTO v_is_provider;
    END IF;

    IF p_type = 'booking_requested' THEN
      IF v_service_role OR v_actor <> v_customer_id
        OR v_status NOT IN ('pending_provider', 'pending_payment') THEN
        RAISE EXCEPTION 'Not authorized for booking notification' USING ERRCODE = '42501';
      END IF;
      v_recipient_id := v_owner_user_id;
      v_title := 'New booking request';
      v_body := v_reference || ' has a new booking request.';
      v_href := '/provider/bookings/' || p_entity_id::text;
      v_dedupe_key := 'booking:' || p_entity_id::text || ':requested:provider';
    ELSIF p_type = 'booking_accepted' THEN
      IF v_service_role OR NOT v_is_provider OR v_booking_mode <> 'manual' OR v_status <> 'pending_payment' THEN
        RAISE EXCEPTION 'Not authorized for booking notification' USING ERRCODE = '42501';
      END IF;
      v_recipient_id := v_customer_id;
      v_title := 'Booking request accepted';
      v_body := v_reference || ' was accepted. Complete payment before the deadline.';
      v_href := '/app/bookings/' || p_entity_id::text;
      v_dedupe_key := 'booking:' || p_entity_id::text || ':accepted';
    ELSIF p_type = 'booking_declined' THEN
      IF v_service_role OR NOT v_is_provider OR v_booking_mode <> 'manual' OR v_status <> 'rejected' THEN
        RAISE EXCEPTION 'Not authorized for booking notification' USING ERRCODE = '42501';
      END IF;
      v_recipient_id := v_customer_id;
      v_title := 'Booking request declined';
      v_body := v_reference || ' was declined.';
      v_href := '/app/bookings/' || p_entity_id::text;
      v_dedupe_key := 'booking:' || p_entity_id::text || ':declined';
    ELSIF p_type = 'booking_cancelled' THEN
      IF v_status <> 'cancelled'
        OR (NOT v_service_role AND v_actor <> v_customer_id AND NOT v_is_provider
          AND NOT EXISTS (
            SELECT 1 FROM public.user_roles AS ur
            WHERE ur.user_id = v_actor AND ur.role::text IN ('admin', 'staff')
          )) THEN
        RAISE EXCEPTION 'Not authorized for booking notification' USING ERRCODE = '42501';
      END IF;
      v_recipient_id := CASE
        WHEN v_actor = v_customer_id THEN v_owner_user_id
        ELSE v_customer_id
      END;
      v_title := 'Booking cancelled';
      v_body := v_reference || ' was cancelled.';
      v_href := CASE
        WHEN v_recipient_id = v_customer_id THEN '/app/bookings/' || p_entity_id::text
        ELSE '/provider/bookings/' || p_entity_id::text
      END;
      v_dedupe_key := 'booking:' || p_entity_id::text || ':cancelled';
    ELSE
      IF v_status <> 'completed'
        OR (NOT v_service_role AND NOT v_is_provider
          AND NOT EXISTS (
            SELECT 1 FROM public.user_roles AS ur
            WHERE ur.user_id = v_actor AND ur.role::text IN ('admin', 'staff')
          )) THEN
        RAISE EXCEPTION 'Not authorized for booking notification' USING ERRCODE = '42501';
      END IF;
      v_recipient_id := v_customer_id;
      v_title := 'Charging session completed';
      v_body := 'You can now review booking ' || v_reference || '.';
      v_href := '/app/bookings/' || p_entity_id::text;
      v_dedupe_key := 'booking:' || p_entity_id::text || ':completed';
    END IF;
  ELSIF p_type IN ('payment_successful', 'payment_failed') THEN
    SELECT p.customer_id, p.status::text, b.reference_code
    INTO v_customer_id, v_status, v_reference
    FROM public.payments AS p
    JOIN public.bookings AS b ON b.id = p.booking_id
    WHERE p.id = p_entity_id;

    IF NOT FOUND
      OR (NOT v_service_role AND v_actor <> v_customer_id)
      OR (p_type = 'payment_successful' AND v_status <> 'captured')
      OR (p_type = 'payment_failed' AND v_status <> 'failed') THEN
      RAISE EXCEPTION 'Not authorized for payment notification' USING ERRCODE = '42501';
    END IF;

    v_recipient_id := v_customer_id;
    v_title := CASE WHEN p_type = 'payment_successful' THEN 'Booking confirmed' ELSE 'Payment failed' END;
    v_body := CASE
      WHEN p_type = 'payment_successful' THEN 'Sandbox payment succeeded for ' || v_reference || '.'
      ELSE 'Payment failed for ' || v_reference || '.'
    END;
    v_href := '/app/bookings/' || (
      SELECT p.booking_id::text FROM public.payments AS p WHERE p.id = p_entity_id
    );
    v_dedupe_key := 'payment:' || p_entity_id::text || ':' ||
      CASE WHEN p_type = 'payment_successful' THEN 'successful' ELSE 'failed' END;
  ELSIF p_type = 'verification_updated' THEN
    SELECT vr.submitted_by_user_id, vr.status::text
    INTO v_recipient_id, v_status
    FROM public.verification_records AS vr
    WHERE vr.id = p_entity_id;

    IF NOT FOUND
      OR (NOT v_service_role AND NOT EXISTS (
        SELECT 1 FROM public.user_roles AS ur
        WHERE ur.user_id = v_actor AND ur.role::text IN ('admin', 'staff')
      )) THEN
      RAISE EXCEPTION 'Not authorized for verification notification' USING ERRCODE = '42501';
    END IF;

    v_title := 'Verification status: ' || replace(v_status, '_', ' ');
    v_body := 'Your provider verification is now ' || v_status || '.';
    v_href := '/provider/verification';
    v_dedupe_key := 'verification:' || p_entity_id::text || ':' || v_status;
  ELSE
    RAISE EXCEPTION 'Unsupported notification event' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.notifications (
    user_id,
    type,
    title,
    body,
    href,
    channel,
    delivery_status,
    dedupe_key
  )
  VALUES (
    v_recipient_id,
    p_type,
    v_title,
    v_body,
    v_href,
    'in_app',
    'delivered',
    v_dedupe_key
  )
  ON CONFLICT (dedupe_key) DO NOTHING;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows = 1;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_authorized_notification(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_authorized_notification(text, uuid) TO authenticated, service_role;
