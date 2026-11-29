-- 0002: four paid tiers, server-only entitlements, atomic monthly scan quota.
-- SECURITY FIX: before this migration any signed-in user could UPDATE their own profile row,
-- including subscription_tier and monthly_scan_count, and so grant themselves a paid plan.

-- 1. Tiers --------------------------------------------------------------------------------
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_subscription_tier_check;
UPDATE public.profiles SET subscription_tier = 'solo' WHERE subscription_tier = 'pro';
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_subscription_tier_check
  CHECK (subscription_tier IN ('free', 'solo', 'family', 'startup', 'enterprise'));

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS subscription_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS subscription_is_trial BOOLEAN NOT NULL DEFAULT false;

-- 2. Lock the entitlement columns: the app may edit only harmless preference columns --------
REVOKE INSERT, UPDATE ON public.profiles FROM anon, authenticated;
GRANT INSERT (id, email, default_currency) ON public.profiles TO authenticated;
GRANT UPDATE (email, default_currency, biometric_lock_enabled, auto_lock_seconds)
  ON public.profiles TO authenticated;

-- 3. Atomic monthly scan quota (service role only) -------------------------------------------
CREATE OR REPLACE FUNCTION public.consume_scan_quota(p_user_id UUID, p_limit INT)
RETURNS TABLE (allowed BOOLEAN, used INT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_used INT;
BEGIN
  -- Start a new month when the reset time has passed.
  UPDATE public.profiles
     SET monthly_scan_count = 0,
         scan_quota_reset_at = date_trunc('month', now()) + interval '1 month',
         updated_at = now()
   WHERE id = p_user_id AND scan_quota_reset_at <= now();

  -- Reserve one scan only if under the limit (p_limit NULL = unlimited). Single statement = race-free.
  UPDATE public.profiles
     SET monthly_scan_count = monthly_scan_count + 1,
         updated_at = now()
   WHERE id = p_user_id AND (p_limit IS NULL OR monthly_scan_count < p_limit)
  RETURNING monthly_scan_count INTO v_used;

  IF FOUND THEN
    RETURN QUERY SELECT TRUE, v_used;
  ELSE
    SELECT monthly_scan_count INTO v_used FROM public.profiles WHERE id = p_user_id;
    RETURN QUERY SELECT FALSE, COALESCE(v_used, 0);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.refund_scan_quota(p_user_id UUID)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.profiles
     SET monthly_scan_count = GREATEST(monthly_scan_count - 1, 0), updated_at = now()
   WHERE id = p_user_id;
$$;

REVOKE ALL ON FUNCTION public.consume_scan_quota(UUID, INT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.refund_scan_quota(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_scan_quota(UUID, INT) TO service_role;
GRANT EXECUTE ON FUNCTION public.refund_scan_quota(UUID) TO service_role;
