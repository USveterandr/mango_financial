-- Apple in-app purchases (iPhone app, through RevenueCat).
--
-- billing_provider says which store bills the current paid plan ('apple',
-- 'google' or 'stripe'/NULL; the apple_* columns hold either store's product). Mango's server sets these after RevenueCat confirms a
-- purchase; the billing guard below keeps the app from writing them.
-- Safe to run more than once.

ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS billing_provider text;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS apple_product_id text;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS apple_expires_at timestamptz;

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
    NEW.billing_provider := NULL;
    NEW.apple_product_id := NULL;
    NEW.apple_expires_at := NULL;
    IF NEW.subscription IS DISTINCT FROM 'free' AND NEW.subscription IS DISTINCT FROM 'early-bird' THEN
      NEW.subscription := 'free';
    END IF;
    RETURN NEW;
  END IF;

  NEW.stripe_customer_id := OLD.stripe_customer_id;
  NEW.stripe_subscription_id := OLD.stripe_subscription_id;
  NEW.subscription_status := OLD.subscription_status;
  NEW.trial_ends_at := OLD.trial_ends_at;
  NEW.billing_provider := OLD.billing_provider;
  NEW.apple_product_id := OLD.apple_product_id;
  NEW.apple_expires_at := OLD.apple_expires_at;
  IF NEW.subscription IS DISTINCT FROM OLD.subscription
     AND NOT (OLD.subscription = 'free' AND NEW.subscription = 'early-bird') THEN
    NEW.subscription := OLD.subscription;
  END IF;
  RETURN NEW;
END;
$$;
