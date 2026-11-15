---
name: mango-stripe-pricing-sync
description: "Keep Mango's plan pricing, 7-day no-card trial, 30% trial discount, and Stripe checkout/webhook handlers synchronized across frontend and both backends. Use when modifying plan prices, trial duration, discounts, or Stripe billing routes. Do not use for one-off invoice checkout links."
---

# Mango Stripe & Pricing Sync

## Overview

Mango's subscription and trial rules live across four places that must stay identical:
1. `src/config/plans.ts` (plan limits, `FREE_TRIAL_DAYS`, `TRIAL_DISCOUNT_PERCENT`, `getTrialStatus`, `getEffectivePlan`, `getDiscountedPrice`)
2. `src/App.tsx` (pricing modal, trial banner, and `Propel Features` gating)
3. `server.ts` (`/api/create-checkout-session`, `/api/create-portal-session`, `/api/stripe/webhook`)
4. `worker/index.ts` (`handleCheckout`, `handlePortal`, `handleWebhook`)

## When to Use

- Use when changing plan prices (`solo`, `family`, `startup`, `enterprise`).
- Use when updating trial length, trial-to-paid discounts, or Stripe coupon logic.
- Use when debugging mismatches between displayed prices/trial status and Stripe Checkout.
- Do not use for client-to-client invoice payments in `src/app/api/invoices/`.

## Workflow

1. **Update shared config first:** Edit `src/config/plans.ts` (`PLAN_CONFIGS`, `PLAN_PRICES`, `FREE_TRIAL_DAYS`, `TRIAL_DISCOUNT_PERCENT`).
2. **Sync UI pricing & gating:** Update `src/App.tsx` (pricing modal cards and trial banner) and verify `src/Dashboard.tsx`, `src/FinancialContext.tsx`, and `src/components/ui/LuxuryMenu.tsx` use `getEffectivePlan(userProfile)`.
3. **Sync Express & Cloudflare Worker checkout:**
   - Update both `server.ts` and `worker/index.ts` so `/api/create-checkout-session` reads `stripe_customer_id, subscription, trial_ends_at, created_at` from `user_profiles`.
   - Apply the 30% trial discount (`STRIPE_TRIAL_COUPON_ID` or `MANGO_TRIAL_30`) only when `subscription === 'free'` and `trial_ends_at` is in the future.
   - Preserve remaining trial time via `subscription_data.trial_end` only when at least 48 hours remain (Stripe rejects `trial_end` < 48h in the future).
4. **Verify webhook & DB guard:** Confirm `protect_billing_fields()` in `supabase/migrations/` allows `service_role` updates to `subscription`, `stripe_customer_id`, `stripe_subscription_id`, and `trial_ends_at` while blocking `anon`/`authenticated` edits.
5. **Verify build:** Run `npm run lint` and `npm run build`.

## Example

```text
User: Change the trial-upgrade discount from 30% to 25%
Action:
1. Update TRIAL_DISCOUNT_PERCENT = 25 in src/config/plans.ts.
2. Update the coupon percent_off and coupon ID in server.ts and worker/index.ts.
3. Update the pricing modal copy in src/App.tsx.
4. Run npm run lint && npm run build.
```
