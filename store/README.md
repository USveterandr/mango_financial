# Store kit

| File | Use |
|---|---|
| `listing-en.md`, `listing-es.md` | Title, subtitle, keywords, descriptions, what's new, subscription names (EN + ES localizations) |
| `review-notes.md` | Paste into App Review Information / Play App access |
| `../STORE_COMPLIANCE.md` | Privacy labels, Play Data Safety, Financial Features declaration |

## Needed before you submit (cannot be done from the repo)
1. **Public Privacy Policy URL and Support URL.** Both stores require web pages, not just in-app screens. Publish the text from `app/legal` (privacy + terms) on a page you control and use that URL.
2. **Screenshots** (EN + ES): iPhone 6.9" (1320x2868) and 6.5", iPad if `supportsTablet` stays true; Android phone (min 2 images). Capture on a build with demo data.
3. **Demo account** from `review-notes.md`.
4. Apple Developer Program account ($99/yr) → create app `app.mango.budget` in App Store Connect → paste the numeric Apple ID into `eas.json` → `submit.production.ios.ascAppId`.
5. Subscriptions: create the 4 products (IDs in `listing-en.md`) with a 7-day free-trial introductory offer in App Store Connect and Play Console; create RevenueCat entitlements `solo`, `family`, `startup`, `enterprise` + one current Offering containing those products.
6. Supabase: deploy functions, set secrets, run migrations (see root README / release checklist).
7. Age rating questionnaire (no objectionable content) and Export Compliance (`ITSAppUsesNonExemptEncryption=false` is already set).
