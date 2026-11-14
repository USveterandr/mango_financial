-- Keeps plan and billing fields under the server's control.
--
-- Signed-in users may edit their own profile (row level security allows it),
-- but only Mango's server, which uses the service_role key after Stripe confirms
-- a payment, may give an account a paid plan or change its Stripe ids.
-- Users may still move themselves from 'free' to 'early-bird', as the app does today.
-- Safe to run more than once.

CREATE OR REPLACE FUNCTION protect_billing_fields() RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- The browser connects as "anon" or "authenticated". The server and the
  -- SQL editor connect as other roles and are left alone.
  IF current_user NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.stripe_customer_id := NULL;
    NEW.stripe_subscription_id := NULL;
    NEW.subscription_status := NULL;
    IF NEW.subscription IS DISTINCT FROM 'free' AND NEW.subscription IS DISTINCT FROM 'early-bird' THEN
      NEW.subscription := 'free';
    END IF;
    RETURN NEW;
  END IF;

  NEW.stripe_customer_id := OLD.stripe_customer_id;
  NEW.stripe_subscription_id := OLD.stripe_subscription_id;
  NEW.subscription_status := OLD.subscription_status;
  IF NEW.subscription IS DISTINCT FROM OLD.subscription
     AND NOT (OLD.subscription = 'free' AND NEW.subscription = 'early-bird') THEN
    NEW.subscription := OLD.subscription;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS user_profiles_protect_billing ON user_profiles;
CREATE TRIGGER user_profiles_protect_billing
  BEFORE INSERT OR UPDATE ON user_profiles
  FOR EACH ROW EXECUTE FUNCTION protect_billing_fields();
