# Google Play billing (Android app)

Inside the Android app, paid plans are sold with Google Play billing through
RevenueCat, the same way the iPhone app uses Apple. The web keeps Stripe.
Mango's server sets the plan after RevenueCat confirms the purchase, and
`user_profiles.billing_provider` becomes `google`.

## 1. Play Console (app `com.mangofinance.app`)

Monetize → Subscriptions. One subscription per plan, each with two
auto-renewing base plans whose IDs are exactly `monthly` and `annual`:

| Subscription ID    | monthly | annual  |
|--------------------|---------|---------|
| `mango.solo`       | $9.97   | $83.75  |
| `mango.family`     | $16.97  | $142.55 |
| `mango.startup`    | $29.97  | $251.75 |
| `mango.enterprise` | $79.97  | $671.75 |

Give each base plan a 7-day free-trial offer to match the web.

## 2. RevenueCat

1. Add a Google Play app (package `com.mangofinance.app`) and upload the
   Play service account credentials.
2. Import the 8 products (they show as `mango.solo:monthly` and so on) and
   add them to the same entitlement and offering as the App Store products.
3. The existing webhook (`https://mango.isaac-trinidad.work/api/revenuecat/webhook`)
   and server secrets (`REVENUECAT_SECRET_KEY`, `REVENUECAT_WEBHOOK_SECRET`)
   cover both stores; nothing new is needed on the server.

## 3. Build variable

Cloudflare build variable `VITE_REVENUECAT_ANDROID_KEY` = RevenueCat's public
Android SDK key (`goog_...`). Rebuild, then `npx cap sync android`.

## Testing

Add license testers in Play Console (Setup → License testing) and install a
build from an internal testing track; test purchases renew every few minutes.
