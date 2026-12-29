-- URJA Storage access and Realtime subscriptions.

CREATE POLICY avatars_select_own
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY avatars_insert_own
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY avatars_update_own
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY avatars_delete_own
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY charger_photos_select_provider
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'charger-photos'
    AND EXISTS (
      SELECT 1
      FROM public.providers AS p
      WHERE p.id::text = (storage.foldername(name))[1]
        AND public.is_provider_owner_or_member(auth.uid(), p.id)
    )
  );

CREATE POLICY charger_photos_insert_provider
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'charger-photos'
    AND EXISTS (
      SELECT 1
      FROM public.providers AS p
      WHERE p.id::text = (storage.foldername(name))[1]
        AND public.is_provider_owner_or_member(auth.uid(), p.id)
    )
  );

CREATE POLICY charger_photos_update_provider
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'charger-photos'
    AND EXISTS (
      SELECT 1
      FROM public.providers AS p
      WHERE p.id::text = (storage.foldername(name))[1]
        AND public.is_provider_owner_or_member(auth.uid(), p.id)
    )
  )
  WITH CHECK (
    bucket_id = 'charger-photos'
    AND EXISTS (
      SELECT 1
      FROM public.providers AS p
      WHERE p.id::text = (storage.foldername(name))[1]
        AND public.is_provider_owner_or_member(auth.uid(), p.id)
    )
  );

CREATE POLICY charger_photos_delete_provider
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'charger-photos'
    AND EXISTS (
      SELECT 1
      FROM public.providers AS p
      WHERE p.id::text = (storage.foldername(name))[1]
        AND public.is_provider_owner_or_member(auth.uid(), p.id)
    )
  );

CREATE POLICY verification_documents_select_owner_or_staff
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'verification-documents'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.has_role(auth.uid(), 'admin')
      OR public.has_role(auth.uid(), 'staff')
    )
  );

CREATE POLICY verification_documents_insert_own
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'verification-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY verification_documents_update_own
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'verification-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'verification-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY verification_documents_delete_own
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'verification-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

GRANT SELECT ON public.bookings, public.notifications TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'bookings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.bookings;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
END;
$$;