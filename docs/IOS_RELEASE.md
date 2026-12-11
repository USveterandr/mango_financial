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
