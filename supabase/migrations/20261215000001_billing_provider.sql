-- Which store bills this user: 'stripe' (web), 'google' (Play) or null.
-- Already present on the live database (added Dec 13); kept here so a fresh
-- database matches. Safe to run more than once.
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS billing_provider text;
