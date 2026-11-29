# Mango release checklist

Everything here needs one of your accounts, so it can't be done from the repo. Do it in order.

## 1. Supabase (backend)
```bash
supabase link --project-ref <ref>
supabase db push                       # applies 0001 + 0002 (subscription tiers, profile lockdown, scan quota)
supabase secrets set GEMINI_API_KEY=... \
  REVENUECAT_SECRET_KEY=sk_...  \      # RevenueCat → Project settings → API keys → SECRET key
  REVENUECAT_WEBHOOK_AUTH='Bearer <long-random-string>'
supabase functions deploy process-document delete-user-account
supabase functions deploy revenuecat-webhook --no-verify-jwt   # RevenueCat calls it without a Supabase JWT
```
Auth → URL configuration → add redirect `mango://auth-callback`. Enable Apple and Google providers.
Create the review demo account (see `store/review-notes.md`).

## 2. Store products (7-day free trial on each)
Product IDs: `mango_solo_monthly`, `mango_family_monthly`, `mango_startup_monthly`, `mango_enterprise_monthly`.
Create them in App Store Connect and Play Console with a 7-day free-trial introductory offer.
Launch only the tiers whose features exist in the app; the paywall automatically shows only tiers present in the RevenueCat offering.

## 3. RevenueCat
- Entitlements: `solo`, `family`, `startup`, `enterprise` (each attached to its product).
- One **current** Offering containing the products above.
- Webhook → `https://<ref>.supabase.co/functions/v1/revenuecat-webhook`, Authorization header = the exact `REVENUECAT_WEBHOOK_AUTH` value.
- Put the public SDK keys in EAS secrets: `EXPO_PUBLIC_REVENUECAT_API_KEY_IOS`, `EXPO_PUBLIC_REVENUECAT_API_KEY_ANDROID`.

## 4. EAS secrets (never commit these)
```bash
eas secret:create --name EXPO_PUBLIC_SUPABASE_URL --value ...
eas secret:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value ...
eas secret:create --name EXPO_PUBLIC_SENTRY_DSN --value ...      # optional
```

## 5. Build and test
```bash
eas build --profile production --platform all
```
Install via TestFlight / Play internal testing. Test on a real device with sandbox accounts: purchase with trial, restore, cancel, expiry, account deletion, Spanish.

## 6. Submit (only when you say so)
```bash
eas submit --profile production --platform ios       # after ascAppId is set in eas.json
eas submit --profile production --platform android   # needs google-play-service-account.json (gitignored)
```
First Play release must be uploaded to a testing track before production; new personal Play accounts need 12 testers for 14 days before production access.

## Verifying the edge functions locally
```bash
deno check supabase/functions/*/index.ts        # type-check (needs internet for jsr/esm.sh)
supabase functions serve --env-file .env.functions   # run locally, then curl them
```
