-- Migration: Add Stripe columns to user_profiles
-- Run this on existing databases to add payment integration support

ALTER TABLE user_profiles 
  ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id TEXT;

-- Create indexes for faster lookups
CREATE INDEX IF NOT EXISTS idx_user_profiles_stripe_customer 
  ON user_profiles(stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;
