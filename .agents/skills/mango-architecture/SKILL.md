---
name: mango-architecture
description: "Reference Mango Financial's actual full-stack architecture, file boundaries, and dual-backend pattern. Use when designing new features, debugging cross-layer issues, or onboarding to Mango's codebase. Do not use for generic React or Tailwind questions."
---

# Mango Architecture

## Overview

Mango is a Vite + React 19 + TypeScript + Tailwind CSS v4 web/PWA and Capacitor Android app backed by Supabase (Auth, Postgres, RLS, Storage), Stripe (subscriptions and invoicing), and Gemini/OpenRouter (AI insights and receipt scanning).

In production on Cloudflare Workers, `/api/*` requests are served by `worker/index.ts`; in local development, Express (`server.ts`) serves `/api/*`. Keep both backends in sync whenever changing API routes.

## When to Use

- Use when adding a new feature that spans UI, state, database, and `/api/*` routes.
- Use when deciding where business logic, feature gating, or secrets belong.
- Do not use for isolated UI styling tweaks or generic library usage.

## Stack & Directory Map

- **Frontend:** `src/App.tsx`, `src/Dashboard.tsx`, `src/FinancialContext.tsx`, `src/features/`, `src/components/`
- **Plan & Trial Gating:** `src/config/plans.ts` (`getEffectivePlan`, `getTrialStatus`, `canUseFeature`)
- **Database Client:** `src/lib/db.ts`, `src/lib/supabase-auth.ts`
- **Local Dev Server:** `server.ts` (Express + Vite middleware)
- **Production Edge API:** `worker/index.ts` (Cloudflare Worker, configured in `wrangler.jsonc`)
- **Database Migrations:** `supabase/migrations/` (ordered SQL files; see `docs/BACKEND_SETUP.md`)
- **PWA & Icons:** `public/` (`icon.svg`, `favicon.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`) and `vite.config.ts`
- **Mobile Wrapper:** `capacitor.config.ts` and `android/`

## Core Guardrails

1. Never expose server secrets (`SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`) in `VITE_*` variables or client code.
2. Always route feature limits through `getEffectivePlan(userProfile)` and `canUseFeature(...)` in `src/config/plans.ts` so 7-day no-card trials and paid tiers behave consistently.
3. Update both `server.ts` and `worker/index.ts` for any `/api/*` endpoint change.
4. Keep `user_profiles` billing/trial columns protected on the database via `protect_billing_fields()` in `supabase/migrations/`.

## Example

```text
User: Add a new /api/export-tax-summary endpoint
Action:
1. Gate the UI trigger with canUseFeature(getEffectivePlan(userProfile), 'taxReports').
2. Implement the route in both server.ts and worker/index.ts, verifying the Supabase Bearer token.
3. Run npm run lint and npm run build before committing.
```
