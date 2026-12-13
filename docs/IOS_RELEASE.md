# Mango on iPhone

The iPhone app is the same React app as the website, wrapped with Capacitor
(`ios/`). Web, iPhone and Android share one codebase and one Supabase backend.

## One-time setup (needs the Apple Developer account)

1. **Supabase redirect URL.** Supabase → Authentication → URL Configuration →
   Redirect URLs: add `com.mangofinance.app://auth-callback`. Without it, Google
   and Apple sign-in in the app return to an error.
2. **Sign in with Apple** (required by App Store guideline 4.8 because the app
   offers Google sign-in):
   - Apple Developer → Identifiers: enable *Sign in with Apple* on the App ID
     `com.mangofinance.app`.
   - Create a *Services ID* (e.g. `com.mangofinance.app.signin`), enable Sign in
     with Apple, and set the return URL to
     `https://<your-project>.supabase.co/auth/v1/callback`.
   - Create a Sign in with Apple *key* (.p8).
   - Supabase → Authentication → Providers → Apple: enable, enter the Services
     ID, Team ID, Key ID and the .p8 contents.
   - To show the Apple button on the website too, set
     `VITE_ENABLE_APPLE_SIGNIN=true` in the Cloudflare build variables.
3. **App Store Connect:** create the app with bundle ID `com.mangofinance.app`.

## In-app purchases (required: App Store rule 3.1.1)

In the iPhone app, plans are sold only through Apple. The web and Android keep
Stripe. The server sets the plan either way, so a plan bought anywhere works
everywhere.

1. **App Store Connect → Subscriptions:** create one subscription group
   ("Mango Plans") with these 8 auto-renewable products. Give each a
   7-day free-trial introductory offer to match the web trial.

   | Product ID | Web price |
   |---|---|
   | `mango.solo.monthly` / `mango.solo.annual` | $9.97 / $83.75 |
   | `mango.family.monthly` / `mango.family.annual` | $16.97 / $142.55 |
   | `mango.startup.monthly` / `mango.startup.annual` | $29.97 / $251.75 |
   | `mango.enterprise.monthly` / `mango.enterprise.annual` | $79.97 / $671.75 |

   Apple uses fixed price points, so pick the closest ones. Join the App Store
   Small Business Program so Apple keeps 15%, not 30%.
2. **RevenueCat** (free up to $2.5k/month in revenue): create a project, add
   the iOS app with an App Store Connect API key, import the 8 products, and
   put them all in the *default* offering.
3. **Keys:**
   - Cloudflare build variable `VITE_REVENUECAT_IOS_KEY` = RevenueCat's
     Apple public key (`appl_...`).
   - Cloudflare secrets `REVENUECAT_SECRET_KEY` (`sk_...`) and
     `REVENUECAT_WEBHOOK_SECRET` (any long random string).
4. **RevenueCat → Integrations → Webhooks:** URL
   `https://mango.isaac-trinidad.work/api/revenuecat/webhook`, Authorization
   header = the same `REVENUECAT_WEBHOOK_SECRET`.
5. **Supabase:** run `supabase/migrations/20261211000001_apple_billing.sql`.
6. Test with a Sandbox tester (App Store Connect → Users and Access →
   Sandbox) on a TestFlight build before submitting.

How it works: the app links purchases to the Mango user id, buys through
StoreKit, then calls `/api/revenuecat/sync`; the server reads the subscriber
from RevenueCat and sets `user_profiles.subscription`. The webhook keeps it
current on renewals, cancellations, refunds and billing retries. Promo codes,
the no-card trial and the founding offer are web-only; the paywall shows
Restore Purchases and the auto-renew terms Apple requires.

## Building (on the Mac)

```bash
npm ci
npm run cap:sync      # builds the web app and copies it into ios/
npm run cap:open:ios  # opens Xcode
```

In Xcode: select the *App* target → Signing & Capabilities → choose your team,
add the *Sign in with Apple* capability, bump the version/build number, then
Product → Archive → Distribute App → App Store Connect. The build appears in
TestFlight after processing.

## Notes

- The app calls the live API at `https://mango.isaac-trinidad.work`
  (`src/lib/api.ts`), so web deploys and the app always share the backend.
- Password-reset and sign-up confirmation emails link to the website, since an
  email can be opened on any device.
- Account deletion (guideline 5.1.1(v)) is in Settings → Your data.
