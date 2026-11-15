# Setting up Mango's own backend

Mango no longer points at BudgetWise's Supabase or Firebase. It reads every
backend setting from environment variables, listed in `.env.example`.
These steps create Mango's own projects. They take about 20 minutes.

Keep keys out of chat, email and git. Paste them only into your hosting
provider's environment settings, or into a local `.env` file, which git ignores.

## 1. Create the Supabase project

1. Go to supabase.com, sign in, and click **New project**.
2. Name it `mango`, pick the region closest to your users, and set a database
   password. Save that password in your password manager.
3. Wait for the project to finish setting up.

## 2. Create the database tables

1. In the project, open **SQL Editor** and click **New query**.
2. Open each file in `supabase/migrations/` in this order, paste its contents,
   and click **Run**:
   1. `20261112000001_core.sql` (profiles, categories, transactions, goals)
   2. `20261112000002_invoicing.sql` (clients, invoices, documents, employees)
   3. `20261112000003_notifications.sql` (push notification tables)
   4. `20261112000004_security.sql` (privacy rules and storage buckets)
3. Each one should say **Success**. All four can be run again safely.

Do not skip the fourth file. It makes sure each user can only see their own
data. Without it, anyone with the app's public key could read everyone's.

If you use the Supabase CLI instead, `supabase link` then `supabase db push`
runs the same files.

## 3. Turn on sign-in

1. Open **Authentication > URL Configuration**.
2. Set **Site URL** to Mango's public address, for example `https://app.yourdomain.com`.
3. Under **Redirect URLs**, add that address and `http://localhost:3000` for local work.
4. For Google sign-in, open **Authentication > Providers > Google**, turn it on,
   and enter a Google OAuth client ID and secret from Google Cloud Console.
   Supabase shows the callback URL to paste into Google there.

## 4. Copy the Supabase settings

Open **Project Settings > API**. You need three values:

| Variable | Where it comes from |
| --- | --- |
| `VITE_SUPABASE_URL` and `SUPABASE_URL` | Project URL (same value for both) |
| `VITE_SUPABASE_ANON_KEY` | the `publishable` key (`sb_publishable_...`, replaces the legacy `anon` key) |
| `SUPABASE_SERVICE_ROLE_KEY` | the `service_role` key. Server only. Never put it in a `VITE_` variable |

## 5. Create the Firebase project (push notifications)

Firebase is only used to send push notifications to the Android app.

1. Go to console.firebase.google.com and click **Create a project**. Name it `mango`.
   Google Analytics is optional.
2. Click the Android icon to add an app. Use the package name
   `com.mangofinance.app`, then download `google-services.json`.
3. Put that file at `android/app/google-services.json`. Git ignores it.
4. Open **Project settings > Service accounts** and click
   **Generate new private key**. A JSON file downloads.
5. That whole file, on one line, is the value of `FIREBASE_SERVICE_ACCOUNT_JSON`.
   Keep the file somewhere safe and delete the download once it is saved in your host.

## 6. Turn on the AI coaches and Stripe checkout (Cloudflare)

Mango's Cloudflare Worker `mango-financial` serves the app and, since this
change, also runs the server routes under `/api/`:

| Route | What it does | Keys it needs |
| --- | --- | --- |
| `POST /api/ai/generate` | AI coaches, insights, chat, receipt scanning (Gemini) | `GEMINI_API_KEY` |
| `POST /api/ai/openrouter` | Backup AI when Gemini fails | `OPENROUTER_API_KEY` |
| `POST /api/create-checkout-session` | Starts a Stripe subscription checkout | `STRIPE_SECRET_KEY`, `STRIPE_PRICE_*` |
| `POST /api/create-portal-session` | Opens Stripe's page to manage a subscription | `STRIPE_SECRET_KEY` |
| `POST /api/stripe/webhook` | Stripe tells Mango a payment went through or a plan changed | `STRIPE_WEBHOOK_SECRET` |
| `GET /api/health` | Shows which keys are set (never their values) | none |

All routes except the webhook and health check need a signed-in user, and the
Worker reads which user from their Supabase session, never from the request body.

### 6a. Run the billing guard migration

In Supabase **SQL Editor**, run `supabase/migrations/20261112035416_billing_guard.sql`.
It stops a signed-in user from giving their own account a paid plan from the browser.
Only the Worker, after Stripe confirms payment, can change plans.

### 6b. Set up Stripe

1. In Stripe, open **Product catalog** and create four products with a monthly
   recurring price each: Solo Saver $9.97, Family Finance $16.97,
   Startup Sage $29.97, Enterprise Edge $79.97. Copy each price ID (`price_...`).
   Free trials (7 days on every plan) are added by Mango at checkout, so don't add them in Stripe.
3. Promotions and referrals (Nov 14, limits Nov 15): three in-app promo codes,
   each 100% off any plan, once per new subscriber, and only for the first 99
   people: **MANGO12** (12 months, coupon `mango12_100pct_12mo`, secret
   `STRIPE_COUPON_MANGO12`), **MANGO5** (5 months, `STRIPE_COUPON_MANGO5`) and
   **MANGO3** (3 months, `STRIPE_COUPON_MANGO3`). Make each coupon 100% off,
   duration repeating for its months, with max redemptions 99; the Worker also
   refuses a code once its coupon has been redeemed 99 times. The app applies
   the coupon at checkout (Stripe refuses a session with both
   a coupon and promo-code entry). The 30% off first bill stays the default for
   card signups (`STRIPE_COUPON_CARD30`). Referral codes are derived from the
   user's id (`MANGO-` + base64url of the UUID); when a referred subscriber
   has paid for 3 months (3 monthly invoices over $0), the referrer gets a
   one-time $6 Stripe customer credit on their next bill (once per referred
   subscriber, no cap on how many people someone refers). Isaac's own
   accounts (isaactrinidadllc@gmail.com, isaactrinidad1@gmail.com) get
   Enterprise Edge free forever, set by the Worker from the account email —
   never charged.
4. Trial-end flow (Nov 14): when a trial ends without payment, the webhook
   drops the account to the free plan (only if the account never paid a real
   bill — a renewal failure on a paying account keeps the plan while Stripe
   retries). Free plan: read-only, 9 manual transactions a month, no receipt
   scans, no document uploads, no AI insights. On day 8 the pricing modal
   opens on its own so the user picks a plan; closing it keeps the free plan.
   A daily cron (14:00 UTC, `triggers` in wrangler.jsonc) sends the trial-end
   email series through Mailgun or Resend — day 6, day 8, day 11 and day 15,
   bilingual, tracked on the subscription metadata so nothing sends twice.
   Mailgun (used first when set): add a sending domain in Mailgun (for example
   `mg.isaac-trinidad.work`), add its DNS records in Cloudflare and wait for it
   to verify, then set `MAILGUN_API_KEY` as a secret and `MAILGUN_DOMAIN`
   (plus optional `MAILGUN_FROM`, and `MAILGUN_REGION=eu` for an EU account).
   Or Resend: set `RESEND_API_KEY` as a secret and verify a sending domain for
   `RESEND_FROM`. With neither, the cron logs a skip and no email sends.
2. Open **Developers > Webhooks**, add an endpoint at
   `https://mango.isaac-trinidad.work/api/stripe/webhook`, and choose these events:
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
   `customer.subscription.created`, `customer.subscription.updated`,
   `customer.subscription.deleted`, `customer.subscription.paused`,
   `customer.subscription.resumed`, `invoice.paid`, `invoice.payment_failed`,
   `charge.dispute.created`, `charge.refunded` and `radar.early_fraud_warning.created`.
   Copy its signing secret (`whsec_...`).
3. Open **Settings > Billing > Customer portal** and turn the portal on, so
   subscribers can switch plans, update their card or cancel.
4. Create a **restricted key** in **Developers > API keys** (`rk_test_...` while
   testing, `rk_live_...` for real payments) instead of using the full secret key.
   Give it **Write** on Customers, Checkout Sessions and Customer portal, and
   **Read** on Subscriptions. If a payment step fails with a permission error,
   Stripe's logs name the missing permission. Put it in
   `STRIPE_SECRET_KEY`; Mango accepts either kind.
5. Sales tax: Mango doesn't turn on Stripe Tax. If you need to charge tax, add a
   tax registration in **Tax > Registrations** first; turning tax on without one
   collects nothing.

`/api/health` shows `stripeMode` as `test` or `live`, from the key's prefix,
so you can see which mode is set without showing the key.

### 6c. Add the keys in Cloudflare

Open **Workers & Pages > mango-financial > Settings > Variables and Secrets**,
click **Add**, choose type **Secret** for each, and save:

| Name | Where to get it |
| --- | --- |
| `SUPABASE_URL` | Supabase **Project Settings > API**, Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase **Project Settings > API Keys**, the `service_role` (secret) key |
| `GEMINI_API_KEY` | Google AI Studio, **Get API key** |
| `OPENROUTER_API_KEY` | openrouter.ai, **Keys** (optional backup) |
| `STRIPE_SECRET_KEY` | Stripe **Developers > API keys** |
| `STRIPE_WEBHOOK_SECRET` | the webhook endpoint from 6b |
| `STRIPE_PRICE_SOLO`, `STRIPE_PRICE_FAMILY`, `STRIPE_PRICE_STARTUP`, `STRIPE_PRICE_ENTERPRISE` | the price IDs from 6b |

These are runtime secrets, separate from the **Build** variables
(`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`), which stay as they are.
Never put a secret key in a `VITE_` variable. `BASE_URL` is already set in `wrangler.jsonc`.

Secrets take effect without a rebuild. Check `https://mango.isaac-trinidad.work/api/health`:
every key you added should read `true`.

## 7. Enter the settings in another host

Open your hosting provider's environment settings for Mango
(Vercel: **Project > Settings > Environment Variables**;
Cloudflare: **Workers & Pages > your project > Settings > Variables and Secrets**).
Add each name from `.env.example` with its value, then redeploy.
`VITE_` values are built into the app, so they only take effect after a new build.

The browser no longer calls Gemini directly, so there is no `VITE_GEMINI_API_KEY`.

## 8. Check it works

1. Open Mango and create an account.
2. In Supabase, **Table Editor > user_profiles** should show one new row.
3. Add a transaction in Mango and check it appears in **transactions**.

## Good to know

- Stripe keys and price IDs are separate. Use keys from a Stripe account meant for Mango.
- The invoice email, recurring invoice and push notification routes in
  `src/app/api/` are written for a different server setup and are not served
  by the Cloudflare Worker or Mango's Express server yet. They are ready for the new variables, but they
  won't run until they are wired in.
- Those push notification routes use the Neon driver, so `DATABASE_URL` must be a
  Neon database if you turn them on.
