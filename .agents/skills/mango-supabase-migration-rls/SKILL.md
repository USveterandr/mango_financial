---
name: mango-supabase-migration-rls
description: "Author idempotent Supabase SQL migrations, RLS policies, and billing-guard trigger updates while keeping TypeScript profile types in sync. Use when adding or altering tables, columns, or user_profiles fields in Mango. Do not use for read-only SQL queries."
---

# Mango Supabase Migration & RLS

## Overview

Mango's database schema is managed through ordered, idempotent SQL files in `supabase/migrations/` (documented in `docs/BACKEND_SETUP.md`). Because the browser connects with Supabase's `anon`/`authenticated` roles, row-level security (RLS) and the `protect_billing_fields()` trigger are the primary defense against unauthorized data access or plan tampering.

## When to Use

- Use when adding a new table or column in `supabase/migrations/`.
- Use when modifying `user_profiles` fields or `UserProfile` TypeScript interfaces.
- Use when changing RLS policies or billing/trial protection triggers.
- Do not use for ad-hoc local data inspection.

## Workflow

1. **Create an ordered, idempotent migration:**
   - Name the file `supabase/migrations/YYYYMMDDNNNNNN_description.sql`.
   - Use `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, and `CREATE OR REPLACE FUNCTION` so every migration can be re-run safely in Supabase SQL Editor or via `supabase db push`.
2. **Protect billing and server-owned columns:**
   - If adding a billing, trial, or quota column to `user_profiles`, update `protect_billing_fields()` so `anon` and `authenticated` roles cannot set or mutate it on `INSERT` or `UPDATE`.
3. **Ensure RLS is enabled:**
   - Any new user-owned table must have `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` and policies scoped to `auth.uid()::text = user_id` (matching `20261112000004_security.sql`).
4. **Sync TypeScript types and loaders:**
   - Update `UserProfile` in `src/FinancialContext.tsx` and profile mapping in `src/App.tsx` (`getUserProfile` / `createUserProfile`) and `src/lib/db.ts`.
5. **Update setup docs if required:**
   - If a fresh project needs the new migration listed, update `docs/BACKEND_SETUP.md`.
6. **Verify:** Run `npm run lint`.

## Example

```sql
ALTER TABLE user_profiles
  ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ DEFAULT (now() + interval '7 days');
```
