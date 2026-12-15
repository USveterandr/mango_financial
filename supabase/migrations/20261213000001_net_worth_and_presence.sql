-- Net worth: assets (cash, investments, crypto, property, vehicles) and debts
-- that the person enters by hand. Also a last_seen_at stamp on profiles so the
-- admin dashboard can show who is online.

CREATE TABLE IF NOT EXISTS public.net_worth_items (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('asset', 'liability')),
  type TEXT NOT NULL,
  name TEXT NOT NULL,
  value NUMERIC NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  symbol TEXT,
  quantity NUMERIC,
  rate NUMERIC,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_net_worth_items_user_id ON public.net_worth_items(user_id);

ALTER TABLE public.net_worth_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "own rows" ON public.net_worth_items;
CREATE POLICY "own rows" ON public.net_worth_items FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())::text)
  WITH CHECK (user_id = (SELECT auth.uid())::text);

ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ;
