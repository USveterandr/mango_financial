# App Review notes (paste into App Store Connect → App Review Information, and Play Console → App access)

**Demo account** (create it in Supabase Auth before submitting, and keep it working):
- Email: `<REVIEW_EMAIL>`   Password: `<REVIEW_PASSWORD>`
- Give it a few sample transactions and leave it on the Free plan.

**What the app does:** personal budgeting. The user scans paper receipts/bills with the camera or imports a bank statement file (CSV, OFX/QFX, PDF, photo). Mango never asks for bank credentials and does not connect to banks.

**How to test**
1. Sign in with the demo account (Sign in with Apple and Google are also offered).
2. Dashboard → Scan Receipt (camera or photo library). Review screen shows the original beside the extracted fields.
3. Statements → import a CSV/OFX file.
4. Budgets → set a category limit; export CSV/PDF.
5. Settings → Language switches English / Spanish.

**Subscriptions (Guideline 3.1.2):** four auto-renewing monthly plans (Solo, Family, Startup, Enterprise), each with a 7-day free trial for new subscribers. The paywall (Scan tab → Upgrade, or Settings → View Plans) shows price, trial length, renewal terms, Restore Purchases, Privacy Policy and Terms. Purchases are handled only through Apple In-App Purchase / Google Play Billing via RevenueCat.

**Account deletion (5.1.1(v)):** Settings → "Delete My Account and All My Data" (bottom of the screen). Deletes the account and all stored files immediately.

**Sign in with Apple (4.8):** offered alongside Google and email sign-in.

**Permissions:** Camera (scan receipts), Photo Library (import receipt photos), Face ID (optional app lock).

**AI processing:** complex documents are processed in the cloud by Google Gemini / Cloud Vision under paid terms; user documents are not used to train models. Disclosed in the Privacy Policy.

**Contact:** isaac@isaac-trinidad.com
