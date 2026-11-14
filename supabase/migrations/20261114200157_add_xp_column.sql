-- Migration: Add xp column to user_profiles
-- Run this on existing databases to store gamification points.
-- App.tsx awards XP for completed quests (e.g. Manual Mission +15);
-- without this column the update has nowhere to save, so points vanish
-- on the next sign-in. Safe to run more than once.

ALTER TABLE user_profiles
  ADD COLUMN IF NOT EXISTS xp INTEGER NOT NULL DEFAULT 0;
