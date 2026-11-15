-- 7-day no-card free trial for every user.
-- New profiles automatically receive trial_ends_at = now() + 7 days.
-- Existing profiles without trial_ends_at are backfilled from created_at + 7 days.
-- Safe to run more than once.

ALTER TABLE user_profiles
  ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ DEFAULT (now() + interval '7 days');

UPDATE user_profiles
SET trial_ends_at = COALESCE(created_at, now()) + interval '7 days'
WHERE trial_ends_at IS NULL;

CREATE OR REPLACE FUNCTION protect_billing_fields() RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.stripe_customer_id := NULL;
    NEW.stripe_subscription_id := NULL;
    NEW.subscription_status := NULL;
    NEW.trial_ends_at := now() + interval '7 days';
    IF NEW.subscription IS DISTINCT FROM 'free' AND NEW.subscription IS DISTINCT FROM 'early-bird' THEN
      NEW.subscription := 'free';
    END IF;
    RETURN NEW;
  END IF;

  NEW.stripe_customer_id := OLD.stripe_customer_id;
  NEW.stripe_subscription_id := OLD.stripe_subscription_id;
  NEW.subscription_status := OLD.subscription_status;
  NEW.trial_ends_at := OLD.trial_ends_at;
  IF NEW.subscription IS DISTINCT FROM OLD.subscription
     AND NOT (OLD.subscription = 'free' AND NEW.subscription = 'early-bird') THEN
    NEW.subscription := OLD.subscription;
  END IF;
  RETURN NEW;
END;
$$;
