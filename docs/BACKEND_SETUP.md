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
| `VITE_SUPABASE_ANON_KEY` | the `anon` `public` key |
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

## 6. Enter the settings in your host

Open your hosting provider's environment settings for Mango
(Vercel: **Project > Settings > Environment Variables**;
Cloudflare: **Workers & Pages > your project > Settings > Variables and Secrets**).
Add each name from `.env.example` with its value, then redeploy.
`VITE_` values are built into the app, so they only take effect after a new build.

Leave `VITE_GEMINI_API_KEY` empty. The AI features then go through the server,
which keeps the Gemini key private.

## 7. Check it works

1. Open Mango and create an account.
2. In Supabase, **Table Editor > user_profiles** should show one new row.
3. Add a transaction in Mango and check it appears in **transactions**.

## Good to know

- Stripe keys and price IDs are separate. Use keys from a Stripe account meant for Mango.
- The invoice email, recurring invoice and push notification routes in
  `src/app/api/` are written for a different server setup and are not served
  by Mango's Express server yet. They are ready for the new variables, but they
  won't run until they are wired in.
- Those push notification routes use the Neon driver, so `DATABASE_URL` must be a
  Neon database if you turn them on.
