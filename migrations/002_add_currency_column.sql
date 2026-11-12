-- Migration: Add currency column to user_profiles
-- Run this on existing databases to add multi-currency support

ALTER TABLE user_profiles 
  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'USD';
