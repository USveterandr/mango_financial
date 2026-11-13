-- =============================================================================
-- MANGO PERSONAL BUDGET APP — INITIAL PRODUCTION SCHEMA & RLS POLICIES
-- Migration: 0001_initial_schema.sql
-- Security model:
--   1. Every table has ENABLE ROW LEVEL SECURITY and FORCE ROW LEVEL SECURITY.
--   2. Every table enforces strict user isolation: (SELECT auth.uid()) = user_id.
--   3. Storage bucket 'documents' is private (public = false) and folder-scoped
--      to the authenticated user's UUID.
--   4. All monetary values are stored in integer minor units (BIGINT cents).
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. PROFILES & SUBSCRIPTION QUOTA
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  default_currency CHAR(3) NOT NULL DEFAULT 'USD',
  subscription_tier TEXT NOT NULL DEFAULT 'free' CHECK (subscription_tier IN ('free', 'pro')),
  rc_app_user_id TEXT UNIQUE,
  monthly_scan_count INT NOT NULL DEFAULT 0 CHECK (monthly_scan_count >= 0),
  scan_quota_reset_at TIMESTAMPTZ NOT NULL DEFAULT (date_trunc('month', now()) + interval '1 month'),
  biometric_lock_enabled BOOLEAN NOT NULL DEFAULT true,
  auto_lock_seconds INT NOT NULL DEFAULT 60 CHECK (auto_lock_seconds >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;

CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = id);
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = id);
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = id) WITH CHECK ((SELECT auth.uid()) = id);
CREATE POLICY "profiles_delete_own" ON public.profiles
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = id);

-- -----------------------------------------------------------------------------
-- 2. ACCOUNTS (Cash, Checking, Savings, Credit Card — Aggregator/Plaid Ready)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  account_type TEXT NOT NULL CHECK (account_type IN ('cash', 'checking', 'savings', 'credit_card')),
  currency CHAR(3) NOT NULL DEFAULT 'USD',
  initial_balance_cents BIGINT NOT NULL DEFAULT 0,
  current_balance_cents BIGINT NOT NULL DEFAULT 0,
  institution_name TEXT,
  last_four CHAR(4),
  external_provider TEXT NOT NULL DEFAULT 'manual' CHECK (external_provider IN ('manual', 'statement_upload', 'plaid')),
  external_account_id TEXT,
  is_archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, external_provider, external_account_id)
);

CREATE INDEX IF NOT EXISTS idx_accounts_user_id ON public.accounts(user_id);

ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounts FORCE ROW LEVEL SECURITY;

CREATE POLICY "accounts_select_own" ON public.accounts
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "accounts_insert_own" ON public.accounts
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "accounts_update_own" ON public.accounts
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "accounts_delete_own" ON public.accounts
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- 3. CATEGORIES (Default System Categories + Custom User Categories)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  icon TEXT NOT NULL,
  color TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('expense', 'income', 'transfer')),
  is_system BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, name, kind)
);

CREATE INDEX IF NOT EXISTS idx_categories_user_id ON public.categories(user_id);

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories FORCE ROW LEVEL SECURITY;

CREATE POLICY "categories_select_own" ON public.categories
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "categories_insert_own" ON public.categories
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "categories_update_own" ON public.categories
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "categories_delete_own" ON public.categories
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- 4. DOCUMENTS (Private Storage Metadata & OCR Audit Trail)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL UNIQUE,
  source_type TEXT NOT NULL CHECK (source_type IN ('receipt', 'bill', 'invoice', 'bank_statement', 'card_statement', 'csv', 'ofx')),
  mime_type TEXT NOT NULL,
  file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0),
  sha256_hash TEXT NOT NULL,
  ocr_layer_used TEXT CHECK (ocr_layer_used IN ('pdf_text', 'csv_ofx_exact', 'mlkit_layer1', 'gemini_flash', 'gemini_pro', 'fallback_vision_textract')),
  ocr_status TEXT NOT NULL DEFAULT 'pending' CHECK (ocr_status IN ('pending', 'processing', 'needs_review', 'confirmed', 'failed')),
  raw_extracted_json JSONB,
  overall_confidence NUMERIC(4,3) CHECK (overall_confidence IS NULL OR (overall_confidence >= 0 AND overall_confidence <= 1)),
  page_count INT NOT NULL DEFAULT 1 CHECK (page_count >= 1),
  processing_cost_micros BIGINT NOT NULL DEFAULT 0 CHECK (processing_cost_micros >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_documents_user_hash ON public.documents(user_id, sha256_hash);

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents FORCE ROW LEVEL SECURITY;

CREATE POLICY "documents_select_own" ON public.documents
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "documents_insert_own" ON public.documents
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "documents_update_own" ON public.documents
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "documents_delete_own" ON public.documents
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- 5. STATEMENT IMPORTS (Bank & Credit Card Bulk Upload Sessions)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.statement_imports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  period_start DATE,
  period_end DATE,
  opening_balance_cents BIGINT,
  closing_balance_cents BIGINT,
  total_rows INT NOT NULL DEFAULT 0,
  imported_rows INT NOT NULL DEFAULT 0,
  skipped_duplicates INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'needs_review' CHECK (status IN ('needs_review', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_statement_imports_user_id ON public.statement_imports(user_id);

ALTER TABLE public.statement_imports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.statement_imports FORCE ROW LEVEL SECURITY;

CREATE POLICY "statement_imports_select_own" ON public.statement_imports
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "statement_imports_insert_own" ON public.statement_imports
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "statement_imports_update_own" ON public.statement_imports
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "statement_imports_delete_own" ON public.statement_imports
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- 6. TRANSACTIONS (Core Ledger — Integer Cents, Confidence, Transfers)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  document_id UUID REFERENCES public.documents(id) ON DELETE SET NULL,
  statement_import_id UUID REFERENCES public.statement_imports(id) ON DELETE SET NULL,

  kind TEXT NOT NULL CHECK (kind IN ('expense', 'income', 'transfer')),
  amount_cents BIGINT NOT NULL CHECK (amount_cents >= 0),
  tax_cents BIGINT NOT NULL DEFAULT 0 CHECK (tax_cents >= 0),
  currency CHAR(3) NOT NULL DEFAULT 'USD',

  merchant_name TEXT NOT NULL,
  normalized_merchant TEXT NOT NULL,
  description TEXT,
  transaction_date DATE NOT NULL,

  transfer_peer_tx_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
  transfer_target_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,

  field_confidences JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_reviewed BOOLEAN NOT NULL DEFAULT true,
  dedupe_fingerprint TEXT NOT NULL,
  external_tx_id TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tx_user_date ON public.transactions(user_id, transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_tx_dedupe ON public.transactions(user_id, dedupe_fingerprint);
CREATE INDEX IF NOT EXISTS idx_tx_account_date ON public.transactions(account_id, transaction_date DESC);

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions FORCE ROW LEVEL SECURITY;

CREATE POLICY "transactions_select_own" ON public.transactions
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "transactions_insert_own" ON public.transactions
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "transactions_update_own" ON public.transactions
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "transactions_delete_own" ON public.transactions
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- 7. BUDGETS (Monthly Category Limits & 80% / 100% Alert Tracking)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  month_date DATE NOT NULL,
  limit_cents BIGINT NOT NULL CHECK (limit_cents > 0),
  alert_80_sent_at TIMESTAMPTZ,
  alert_100_sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, category_id, month_date)
);

CREATE INDEX IF NOT EXISTS idx_budgets_user_month ON public.budgets(user_id, month_date);

ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgets FORCE ROW LEVEL SECURITY;

CREATE POLICY "budgets_select_own" ON public.budgets
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "budgets_insert_own" ON public.budgets
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "budgets_update_own" ON public.budgets
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "budgets_delete_own" ON public.budgets
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- 8. RECURRING RULES (Detected Subscriptions & Recurring Bills)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.recurring_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  normalized_merchant TEXT NOT NULL,
  display_merchant TEXT NOT NULL,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  cadence TEXT NOT NULL CHECK (cadence IN ('weekly', 'biweekly', 'monthly', 'quarterly', 'yearly')),
  expected_amount_cents BIGINT NOT NULL CHECK (expected_amount_cents >= 0),
  amount_variance_cents BIGINT NOT NULL DEFAULT 0 CHECK (amount_variance_cents >= 0),
  next_due_date DATE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, normalized_merchant, cadence)
);

CREATE INDEX IF NOT EXISTS idx_recurring_user_due ON public.recurring_rules(user_id, next_due_date);

ALTER TABLE public.recurring_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_rules FORCE ROW LEVEL SECURITY;

CREATE POLICY "recurring_rules_select_own" ON public.recurring_rules
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "recurring_rules_insert_own" ON public.recurring_rules
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "recurring_rules_update_own" ON public.recurring_rules
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "recurring_rules_delete_own" ON public.recurring_rules
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- 9. MERCHANT CATEGORY RULES (Learns 1-Tap Category Overrides)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.merchant_category_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  normalized_merchant TEXT NOT NULL,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, normalized_merchant)
);

CREATE INDEX IF NOT EXISTS idx_merchant_rules_user_merchant ON public.merchant_category_rules(user_id, normalized_merchant);

ALTER TABLE public.merchant_category_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.merchant_category_rules FORCE ROW LEVEL SECURITY;

CREATE POLICY "merchant_rules_select_own" ON public.merchant_category_rules
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "merchant_rules_insert_own" ON public.merchant_category_rules
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "merchant_rules_update_own" ON public.merchant_category_rules
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "merchant_rules_delete_own" ON public.merchant_category_rules
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- 10. AUTOMATIC USER ONBOARDING TRIGGER (Profile + Default Categories + Cash Account)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (NEW.id, NEW.email)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.accounts (user_id, name, account_type, currency, initial_balance_cents, current_balance_cents)
  VALUES
    (NEW.id, 'Cash Wallet', 'cash', 'USD', 0, 0),
    (NEW.id, 'Main Checking', 'checking', 'USD', 0, 0),
    (NEW.id, 'Primary Credit Card', 'credit_card', 'USD', 0, 0);

  INSERT INTO public.categories (user_id, name, icon, color, kind, is_system)
  VALUES
    (NEW.id, 'Groceries', 'cart-outline', '#10B981', 'expense', true),
    (NEW.id, 'Dining & Coffee', 'restaurant-outline', '#F59E0B', 'expense', true),
    (NEW.id, 'Housing & Rent', 'home-outline', '#3B82F6', 'expense', true),
    (NEW.id, 'Utilities & Bills', 'flash-outline', '#8B5CF6', 'expense', true),
    (NEW.id, 'Transport & Fuel', 'car-outline', '#EC4899', 'expense', true),
    (NEW.id, 'Shopping', 'bag-handle-outline', '#F97316', 'expense', true),
    (NEW.id, 'Health & Medical', 'medkit-outline', '#EF4444', 'expense', true),
    (NEW.id, 'Subscriptions', 'repeat-outline', '#6366F1', 'expense', true),
    (NEW.id, 'Entertainment', 'film-outline', '#14B8A6', 'expense', true),
    (NEW.id, 'Salary & Paycheck', 'cash-outline', '#22C55E', 'income', true),
    (NEW.id, 'Other Income', 'trending-up-outline', '#06B6D4', 'income', true),
    (NEW.id, 'Account Transfer', 'swap-horizontal-outline', '#64748B', 'transfer', true);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 11. PRIVATE STORAGE BUCKET ('documents') & STORAGE RLS POLICIES
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'documents',
  'documents',
  false,
  20971520, -- 20 MB limit
  ARRAY['image/jpeg', 'image/png', 'image/heic', 'image/webp', 'application/pdf', 'text/csv', 'application/x-ofx', 'text/plain']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 20971520;

CREATE POLICY "documents_storage_select_own" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

CREATE POLICY "documents_storage_insert_own" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'documents' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

CREATE POLICY "documents_storage_update_own" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text)
  WITH CHECK (bucket_id = 'documents' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

CREATE POLICY "documents_storage_delete_own" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

