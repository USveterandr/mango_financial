# Mango — Apple App Store & Google Play Compliance & Listing Package

> Prepared from the real data model (`supabase/migrations/0001_initial_schema.sql`), Edge Functions (`process-document`, `delete-user-account`), and PII-scrubbed telemetry (`src/services/telemetry.ts`).

---

## 1. Apple App Store Privacy Nutrition Labels

| Data Category | Data Type | Collected? | Linked to Identity? | Used for Tracking? | Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Contact Info** | Email Address | **Yes** | Yes | No | App Functionality (Account authentication via Supabase Auth, Sign in with Apple, Google OAuth) |
| **Financial Info** | Other Financial Info (Transactions, Budgets, Uploaded Receipts & Statements) | **Yes** | Yes | No | App Functionality (Storing the user's personal budget ledger and attached receipt/statement files in private RLS-isolated storage) |
| **Financial Info** | Payment Info | **No** (Handled by Apple IAP / RevenueCat) | No | No | N/A |
| **Purchases** | Purchase History | **Yes** | Yes | No | App Functionality (Validating the subscription plan via RevenueCat and Apple/Google) |
| **User Content** | Photos or Videos / Other User Content (Receipt photos, PDF/CSV/OFX statements) | **Yes** | Yes | No | App Functionality (3-layer OCR extraction and transaction attachment) |
| **Identifiers** | User ID | **Yes** | Yes | No | App Functionality (Row-Level Security isolation and subscription entitlement lookup) |
| **Diagnostics** | Crash Data | **Yes** | No | No | App Functionality (PII-scrubbed Sentry crash diagnostics — amounts, merchants, and OCR text are redacted on-device before transmission) |

> **Apple App Store Review Notes (Copy-Paste into App Store Connect):**
> - **Guideline 5.1.1(v) Account Deletion:** Users can permanently delete their account and all associated cloud documents, statements, and transactions inside the app via **Settings → "Delete My Account and All My Data"**.
> - **Guideline 3.1.2 Subscriptions:** Four monthly plans (Solo $9.97, Family $16.97, Startup $29.97, Enterprise $79.97), each with a 7-day free trial for new subscribers. The Paywall shows the store-reported price and trial length, a **Restore Purchases** button, links to the **Privacy Policy** and **Terms of Service**, and the auto-renew disclosure.
> - **Guideline 4.8 Sign in with Apple:** Offered (native) alongside Google and email sign-in.
> - **No Bank Credentials:** Mango never asks for bank login credentials. Users scan receipts with the camera or upload statement files (PDF/CSV/OFX).

---

## 2. Google Play Data Safety Questionnaire Answers

### 2.1 Overview Questions
- **Does your app collect or share any of the required user data types?** `Yes`
- **Is all of the user data collected by your app encrypted in transit?** `Yes` (TLS 1.3 to Supabase & Edge Functions)
- **Do you provide a way for users to request that their data is deleted?** `Yes` (In-app one-tap deletion in Vault & Settings + hosted deletion support)

### 2.2 Data Types Collected vs Shared
| Data Type | Collected? | Shared with Third Parties? | Ephemeral? | Required or Optional? | Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Personal Info → Email address** | Yes | No | No | Required | Account management & App functionality |
| **Financial Info → User payment info** | No (Google Play Billing handles card details) | No | N/A | N/A | N/A |
| **Financial Info → Purchase history** | Yes | No | No | Optional (paid plans) | App functionality (Subscription management) |
| **Financial Info → Other financial info** (Ledger rows, budgets) | Yes | No (Processed only by our backend & paid zero-retention OCR processors as service providers) | No | Optional | App functionality |
| **Photos and videos → Photos** (Scanned receipts) | Yes | No | No | Optional | App functionality |
| **Files and docs → Files and docs** (PDF/CSV/OFX statements) | Yes | No | No | Optional | App functionality |
| **App info and performance → Crash logs** | Yes | No | No | Required | App functionality (PII-scrubbed Sentry) |

---

## 3. Google Play Financial Features Declaration Checklist

When submitting on Google Play Console (**App content → Financial features**):
- [x] **Selection:** Check **"My app doesn't provide any financial products or services"** OR **"Budgeting / Expense Tracker only (no lending, banking, wire transfers, cryptocurrency, or investment brokerage)"**.
- [x] **Personal Loans Check:** Confirm Mango does **NOT** offer, facilitate, or lead-generate personal loans, payday loans, or credit lines.
- [x] **Credential Scraping Check:** Confirm Mango **NEVER** requests banking usernames, passwords, or OTP codes.
- [x] **Accuracy Disclosure:** Mango never claims "100% guaranteed tax/accounting accuracy" and always highlights low-confidence OCR digits in amber for explicit user confirmation.

---

## 4. App Store & Google Play Store Listing Copy

### 4.1 App Store (iOS)
- **Title (30 chars max):** `Mango: Receipt & Budget Scan`
- **Subtitle (30 chars max):** `Scan Bills, PDF Statements, AI`
- **Keywords (100 chars max):** `budget,receipt scanner,expense tracker,bank statement,ocr,pdf,csv,ofx,bills,personal finance,money`
- **Promotional Text (170 chars max):**
  `Stop typing expenses by hand. Point your camera at any receipt, bill, or invoice—or upload a PDF/CSV/OFX bank statement—and Mango files every transaction automatically.`

### 4.2 Google Play (Android)
- **App Name (30 chars max):** `Mango: Receipt & Budget Scanner`
- **Short Description (80 chars max):** `Scan receipts, bills & bank statements (PDF/CSV/OFX) into a smart monthly budget.`

### 4.3 Full Store Description (Both Stores)
```text
Point your camera at any paper receipt, utility bill, or invoice—or upload your monthly bank or credit card statement (PDF, photo, CSV, or OFX)—and Mango reads the money details and files each transaction in the right budget category. Typing expenses by hand is the backup, not the main path.

BUILT FOR REAL ACCURACY, NOT GUESSWORK
• 3-Layer Reading Engine: Combines fast, private on-device OCR with cloud multimodal reading for multi-page statements and faded thermal receipts.
• Side-by-Side Verification: Review the original receipt photo right next to the extracted merchant, date, tax, and total before it counts toward your budget.
• Never Silently Alters Amounts: If a faded digit on a receipt is uncertain, Mango highlights it in amber and asks you to confirm in one tap.
• Automatic Duplicate & Self-Transfer Detection: Paying off your credit card from your checking account is automatically paired as an internal transfer so it never inflates your income or spending.

PRIVATE & SECURE BY DESIGN
• No Bank Logins Required: Mango never asks for your bank username or password. You choose which receipts or statement files to import.
• Biometric App Lock: Protect your budget with Face ID / fingerprint lock and automatic privacy shielding in the app switcher.
• Full Data Ownership: Export your ledger to CSV or PDF anytime, or permanently delete your account and all cloud documents with one tap inside Settings.

PLANS
• Free: manual entry plus a limited number of document scans each month.
• Paid plans (Solo, Family, Startup, Enterprise): more scans each month. Every paid plan starts with a 7-day free trial for new subscribers.
```

> Localized (EN/ES) listing copy, subscription names and review notes now live in `store/`. This section is kept for the data-safety and compliance answers above.
