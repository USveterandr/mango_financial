-- Row level security, helper functions and storage buckets.
-- Runs last. Without this file, anyone holding the public anon key could
-- read every user's data, so do not skip it.
--
-- The browser uses the anon key plus the signed-in user's session, so these
-- policies limit each user to their own rows. The server uses the service
-- role key, which bypasses row level security.

-- ---------- Tables owned through user_id ----------
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'categories', 'transactions', 'goals',
    'clients', 'invoices', 'payments', 'recurring_invoices',
    'invoice_sequences', 'documents', 'company_info', 'employees',
    'device_tokens', 'scheduled_notifications'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS "own rows" ON %I', t);
    EXECUTE format(
      'CREATE POLICY "own rows" ON %I FOR ALL TO authenticated
         USING (user_id::text = auth.uid()::text)
         WITH CHECK (user_id::text = auth.uid()::text)', t);
  END LOOP;
END $$;

-- ---------- Profiles: the row id is the user id ----------
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own profile" ON user_profiles;
CREATE POLICY "own profile" ON user_profiles FOR ALL TO authenticated
  USING (id = auth.uid()::text)
  WITH CHECK (id = auth.uid()::text);

-- ---------- Rows owned through their invoice ----------
ALTER TABLE invoice_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own invoice items" ON invoice_items;
CREATE POLICY "own invoice items" ON invoice_items FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM invoices i WHERE i.id = invoice_id AND i.user_id = auth.uid()::text))
  WITH CHECK (EXISTS (SELECT 1 FROM invoices i WHERE i.id = invoice_id AND i.user_id = auth.uid()::text));

ALTER TABLE invoice_reminders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own invoice reminders" ON invoice_reminders;
CREATE POLICY "own invoice reminders" ON invoice_reminders FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM invoices i WHERE i.id = invoice_id AND i.user_id = auth.uid()::text))
  WITH CHECK (EXISTS (SELECT 1 FROM invoices i WHERE i.id = invoice_id AND i.user_id = auth.uid()::text));

-- ---------- Early-bird spots ----------
-- Profiles are private, so the app reads the number of early-bird users
-- through this function instead of counting rows it cannot see.
CREATE OR REPLACE FUNCTION early_bird_count()
RETURNS INTEGER
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT COUNT(*)::int FROM user_profiles WHERE is_early_bird;
$$;

REVOKE ALL ON FUNCTION early_bird_count() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION early_bird_count() TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION get_next_invoice_number(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_next_invoice_number(TEXT) TO authenticated, service_role;

-- ---------- Storage: profile pictures and business logos ----------
-- Public to read (the app shows them by URL); each user writes only in a
-- folder named with their own user id.
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true), ('business-assets', 'business-assets', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "mango own folder insert" ON storage.objects;
CREATE POLICY "mango own folder insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('avatars', 'business-assets') AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "mango own folder update" ON storage.objects;
CREATE POLICY "mango own folder update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id IN ('avatars', 'business-assets') AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "mango own folder delete" ON storage.objects;
CREATE POLICY "mango own folder delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id IN ('avatars', 'business-assets') AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "mango own folder select" ON storage.objects;
CREATE POLICY "mango own folder select" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id IN ('avatars', 'business-assets') AND (storage.foldername(name))[1] = auth.uid()::text);
