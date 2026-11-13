# Mango — Architecture & Implementation Plan (`PLAN.md`)

> **Positioning:** Production-grade personal finance & document-first budgeting app for iOS and Android from a single Expo codebase. Designed from line one for Apple App Store (Guideline 3.1.2, 5.1.1(v)) and Google Play (Financial Features Policy, Data Safety) compliance, zero client-side secret exposure, and deterministic integer-cent money math.

---

## 1. Architecture Summary

### 1.1 Monorepo / Project Layout
```text
/Users/isaactrinidad/mango
├── app/                          # Expo Router v4 file-based navigation
│   ├── (auth)/                   # Sign-in, Sign-up, Apple/Google OAuth
│   ├── (lock)/                   # Biometric / Passcode lock modal & background shield
│   ├── (tabs)/                   # Home Dashboard, Transactions, Scan/Import, Budgets, Settings
│   ├── scan/                     # Camera scanner, Layer-1 OCR preview, side-by-side Review Screen
│   ├── statements/               # Statement upload (PDF/CSV/OFX/Image), Bulk Review & Transfer matcher
│   └── paywall/                  # RevenueCat subscription paywall & restore purchases
├── src/
│   ├── components/               # Reusable UI primitives, privacy-blur wrapper, split review panes
│   ├── core/
│   │   ├── money/                # Integer-minor-unit (cents) arithmetic, currency formatting, rounding
│   │   ├── ocr/                  # Layer 1 ML Kit bridge, confidence heuristics, image preprocessor
│   │   ├── parsers/              # Deterministic CSV, OFX/QFX, PDF text-layer, receipt & statement parsers
│   │   ├── deduplication/        # Fingerprint hashing & fuzzy duplicate / self-transfer detection
│   │   └── categorizer/          # Local merchant-rule cache + LLM fallback categorization
│   ├── hooks/                    # TanStack Query hooks, AppState background lock timer, biometric hook
│   ├── services/                 # Supabase client (PKCE + SecureStore chunking), Edge Function RPCs
│   ├── stores/                   # Zustand stores (UI filter state, draft scan review queue, lock state)
│   └── types/                    # Shared Zod schemas & TypeScript database types
├── supabase/
│   ├── migrations/               # SQL DDL, RLS policies, triggers, storage policies, pgTAP tests
│   └── functions/                # Deno Edge Functions:
│       ├── process-document/     # Layer 2 & 3 orchestrator (Gemini Paid/Vertex + Cloud Vision/Textract fallback)
│       ├── normalize-ocr-text/   # Layer 3 LLM cleanup pass for Layer 1 / fallback raw OCR text
│       ├── delete-user-account/  # Atomic wipe of Storage objects, tables, and auth.users record
│       └── revenuecat-webhook/   # Server-side entitlement sync & monthly scan quota enforcement
├── __tests__/
│   ├── unit/                     # Money math, CSV/OFX parsers, amount/OCR normalization, transfer detection
│   ├── fixtures/                 # Sample receipts, multi-page statements (PDF/CSV/OFX), OCR outputs
│   └── rls/                      # Supabase Row-Level Security isolation test suite
├── app.json                      # Expo config plugins (ML Kit, SecureStore, LocalAuthentication, Sentry)
└── eas.json                      # EAS Build & Submit profiles (development, preview, production)
```

### 1.2 Key Architectural Decisions (One-Line Explanations)
- **Expo Prebuild (`expo-dev-client`) over Expo Go:** Required from Phase 2 onward because native edge-detecting document scanners and on-device ML Kit text recognition require custom native modules.
- **Integer Minor Units (`BIGINT` cents) Everywhere:** Storing and computing money as integer cents (e.g., `$14.99` = `1499`) eliminates IEEE-754 floating-point drift across balances, splits, taxes, and budgets.
- **Zero Financial PII in Telemetry:** Sentry is configured with `beforeSend` and breadcrumb scrubbers that strip transaction amounts, merchant names, account numbers, and OCR payloads before leaving the device.
- **Native Privacy Screen Shield:** On `AppState` transition to `inactive`/`background`, the app renders an immediate opaque privacy splash (preventing iOS/Android app-switcher screenshots from leaking financial balances) and arms a 60-second monotonic timer requiring `expo-local-authentication` upon return.
- **Aggregator-Ready Schema:** Accounts and transactions include nullable `external_provider` (`'manual' | 'statement_upload' | 'plaid'`) and `external_id` columns so regulated open-banking aggregators can be added later with zero schema rewrites.

```mermaid
flowchart TD
    subgraph Client["React Native + Expo App (iOS & Android)"]
        Cam["Document Scanner UI / File Picker"]
        PDFCheck{"File Type?"}
        LocalParse["CSV / OFX Parser or PDF Text-Layer Extractor"]
        L1["Layer 1: On-Device ML Kit OCR"]
        ConfCheck{"Confidence >= 0.85 & Not Statement?"}
        Review["Side-by-Side / Bulk Review Screen"]
    end

    subgraph Backend["Supabase Backend (RLS + Private Storage + Edge Functions)"]
        Bucket[("Private Storage Bucket\n(60s Signed URLs)")]
        Edge["Edge Function: process-document"]
        Quota{"Quota OK?\n(Free: <=10/mo, Paid: Unlimited)"}
        GeminiFlash["Layer 2a: Gemini 2.5 Flash\n(Vertex AI / Paid Tier, Strict JSON Schema)"]
        GeminiPro["Layer 2b: Gemini 2.5 Pro\n(Dense / Low-Conf Statements)"]
        FallbackOCR["Layer 2c Fallback: Cloud Vision / AWS Textract"]
        L3Cleanup["Layer 3: LLM Cleanup & Categorizer Pass\n(Flags uncertain digits, never silently alters amounts)"]
        DB[("Postgres DB\n(RLS Enforced)")]
    end

    Cam --> PDFCheck
    PDFCheck -->|"CSV / OFX"| LocalParse --> Review
    PDFCheck -->|"PDF with Text Layer"| LocalParse
    PDFCheck -->|"Receipt / Bill Photo"| L1
    PDFCheck -->|"Scanned PDF / Statement"| Bucket
    L1 --> ConfCheck
    ConfCheck -->|"Yes (Fast & Free)"| L3Cleanup
    ConfCheck -->|"No (Low Conf or Statement)"| Bucket
    Bucket --> Edge --> Quota
    Quota -->|"Allowed"| GeminiFlash
    GeminiFlash -->|"Low Confidence / Multi-page Dense"| GeminiPro
    GeminiFlash -->|"Provider Outage / Unusable"| FallbackOCR
    FallbackOCR --> L3Cleanup
    GeminiFlash -->|"Structured JSON + Confidence"| Review
    GeminiPro -->|"Structured JSON + Confidence"| Review
    L3Cleanup -->|"Normalized Fields + Uncertain Flags"| Review
    Review -->|"User Confirms / Edits"| DB
```

---

## 2. Database Schema (Supabase Postgres + RLS)

Every table resides in `public`, enforces `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`, and scopes access strictly to `(SELECT auth.uid()) = user_id`.

### 2.1 Core Tables & DDL

```sql
-- 1. PROFILES & SUBSCRIPTION QUOTA
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  default_currency CHAR(3) NOT NULL DEFAULT 'USD',
  subscription_tier TEXT NOT NULL DEFAULT 'free' CHECK (subscription_tier IN ('free', 'pro')),
  rc_app_user_id TEXT UNIQUE,
  monthly_scan_count INT NOT NULL DEFAULT 0,
  scan_quota_reset_at TIMESTAMPTZ NOT NULL DEFAULT date_trunc('month', now()) + interval '1 month',
  biometric_lock_enabled BOOLEAN NOT NULL DEFAULT true,
  auto_lock_seconds INT NOT NULL DEFAULT 60,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. ACCOUNTS (Cash, Bank, Credit Card — Plaid-ready)
CREATE TABLE public.accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  account_type TEXT NOT NULL CHECK (account_type IN ('cash', 'checking', 'savings', 'credit_card')),
  currency CHAR(3) NOT NULL DEFAULT 'USD',
  initial_balance_cents BIGINT NOT NULL DEFAULT 0,
  current_balance_cents BIGINT NOT NULL DEFAULT 0,
  institution_name TEXT,
  last_four CHAR(4),
  -- Future-proofing for Plaid / regulated aggregator (never stores credentials)
  external_provider TEXT NOT NULL DEFAULT 'manual' CHECK (external_provider IN ('manual', 'statement_upload', 'plaid')),
  external_account_id TEXT,
  is_archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, external_provider, external_account_id)
);

-- 3. CATEGORIES (System defaults seeded per user + custom user categories)
CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  icon TEXT NOT NULL,
  color TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('expense', 'income', 'transfer')),
  is_system BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, name, kind)
);

-- 4. DOCUMENTS (Receipts, Bills, Invoices, Statements in Private Storage)
CREATE TABLE public.documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL UNIQUE, -- Enforced prefix: "{user_id}/{year}/{doc_id}.ext"
  source_type TEXT NOT NULL CHECK (source_type IN ('receipt', 'bill', 'invoice', 'bank_statement', 'card_statement', 'csv', 'ofx')),
  mime_type TEXT NOT NULL,
  file_size_bytes BIGINT NOT NULL,
  sha256_hash TEXT NOT NULL,
  ocr_layer_used TEXT CHECK (ocr_layer_used IN ('pdf_text', 'csv_ofx_exact', 'mlkit_layer1', 'gemini_flash', 'gemini_pro', 'fallback_vision_textract')),
  ocr_status TEXT NOT NULL DEFAULT 'pending' CHECK (ocr_status IN ('pending', 'processing', 'needs_review', 'confirmed', 'failed')),
  raw_extracted_json JSONB,          -- Structured output + per-field confidence before user edits
  overall_confidence NUMERIC(4,3),   -- 0.000 to 1.000
  page_count INT NOT NULL DEFAULT 1,
  processing_cost_micros BIGINT DEFAULT 0, -- Cost tracking in 1/1,000,000 USD
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. STATEMENT IMPORTS (Metadata for multi-row bank/card statement uploads)
CREATE TABLE public.statement_imports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  period_start DATE,
  period_end DATE,
  opening_balance_cents BIGINT,
  closing_balance_cents BIGINT,
  total_rows INT NOT NULL DEFAULT 0,
  imported_rows INT NOT NULL DEFAULT 0,
  skipped_duplicates INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'needs_review' CHECK (status IN ('needs_review', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. TRANSACTIONS (Core ledger — integer cents, confidence scores, transfer links)
CREATE TABLE public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  document_id UUID REFERENCES public.documents(id) ON DELETE SET NULL,
  statement_import_id UUID REFERENCES public.statement_imports(id) ON DELETE SET NULL,
  
  kind TEXT NOT NULL CHECK (kind IN ('expense', 'income', 'transfer')),
  amount_cents BIGINT NOT NULL CHECK (amount_cents >= 0), -- Absolute value; direction governed by `kind` & transfer link
  tax_cents BIGINT DEFAULT 0 CHECK (tax_cents >= 0),
  currency CHAR(3) NOT NULL DEFAULT 'USD',
  
  merchant_name TEXT NOT NULL,
  normalized_merchant TEXT NOT NULL, -- Lowercase, stripped store numbers for duplicate/recurring matching
  description TEXT,
  transaction_date DATE NOT NULL,
  
  -- Self-transfer linkage (prevents counting moving money between own accounts as income/spending)
  transfer_peer_tx_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
  transfer_target_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
  
  -- Accuracy & review metadata
  field_confidences JSONB NOT NULL DEFAULT '{}'::jsonb, -- e.g. {"merchant":0.98,"amount":0.99,"date":0.95,"tax":0.80,"uncertain_fields":[]}
  is_reviewed BOOLEAN NOT NULL DEFAULT true,
  dedupe_fingerprint TEXT NOT NULL, -- sha256(user_id | date | amount_cents | normalized_merchant)
  external_tx_id TEXT,              -- FITID from OFX or future Plaid transaction_id
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. BUDGETS (Monthly category budgets with 80% and 100% alert state)
CREATE TABLE public.budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  month_date DATE NOT NULL, -- Always first day of month: YYYY-MM-01
  limit_cents BIGINT NOT NULL CHECK (limit_cents > 0),
  alert_80_sent_at TIMESTAMPTZ,
  alert_100_sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, category_id, month_date)
);

-- 8. RECURRING RULES (Detected recurring bills & subscriptions)
CREATE TABLE public.recurring_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  normalized_merchant TEXT NOT NULL,
  display_merchant TEXT NOT NULL,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  cadence TEXT NOT NULL CHECK (cadence IN ('weekly', 'biweekly', 'monthly', 'quarterly', 'yearly')),
  expected_amount_cents BIGINT NOT NULL,
  amount_variance_cents BIGINT NOT NULL DEFAULT 0,
  next_due_date DATE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, normalized_merchant, cadence)
);

-- 9. MERCHANT CATEGORY RULES (Learns user's 1-tap category corrections)
CREATE TABLE public.merchant_category_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  normalized_merchant TEXT NOT NULL,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, normalized_merchant)
);
```

### 2.2 Indexes, RLS, and Storage Policies
- **Indexes:**
  - `idx_tx_user_date` on `transactions(user_id, transaction_date DESC)`
  - `idx_tx_dedupe` on `transactions(user_id, dedupe_fingerprint)`
  - `idx_tx_account_date` on `transactions(account_id, transaction_date DESC)`
  - `idx_docs_user_hash` on `documents(user_id, sha256_hash)`
- **RLS Policy Pattern (applied to all 9 tables):**
  ```sql
  ALTER TABLE public.<table_name> ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.<table_name> FORCE ROW LEVEL SECURITY;

  CREATE POLICY "user_isolation_select" ON public.<table_name>
    FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
  CREATE POLICY "user_isolation_insert" ON public.<table_name>
    FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
  CREATE POLICY "user_isolation_update" ON public.<table_name>
    FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
  CREATE POLICY "user_isolation_delete" ON public.<table_name>
    FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);
  ```
- **Private Storage Bucket (`documents`):**
  - `public = false`, max file size `20MB`, allowed MIME types: `image/jpeg`, `image/png`, `image/heic`, `application/pdf`, `text/csv`, `application/x-ofx`.
  - Storage RLS requires `(storage.foldername(name))[1] = (SELECT auth.uid())::text`.
  - Signed URLs are minted with a **60-second TTL** only when mounting the side-by-side review screen or viewing a transaction attachment.

---

## 3. Three-Layer OCR & Document Engine Design

### 3.1 Pre-OCR Deterministic Fast Paths (Zero Cloud Cost)
1. **CSV / OFX / QFX Imports:** Parsed 100% deterministically on-device/Edge using strict schema mappers (`FITID`, `DTPOSTED`, `TRNAMT`, `NAME` for OFX; header-sniffing + column mapper for CSV). Confidence = `1.00`.
2. **Digital PDFs (Built-in Text Layer):** Before rendering any PDF page to an image for OCR, inspect each page's text stream. If a page contains extractable text tokens with valid character encoding and coordinate bounding boxes (>50 non-whitespace characters and recognizable date/amount patterns), extract the text layer directly and pass it to Layer 3. Only rasterize and OCR pages that are scanned images.

### 3.2 Layer 1 — On-Device Scanner & ML Kit (Free, Offline, Private)
- **Scanner UI:** Google ML Kit Document Scanner API on Android + Apple `VNDocumentCameraViewController` on iOS (via native Expo module wrapper). Auto-detects paper edges, corrects perspective trapezoid distortion, strips shadows, and applies adaptive contrast enhancement before saving a compressed JPEG (~1800px long edge, 85% quality).
- **Text Recognition:** On-device Google ML Kit Text Recognition v2 (Latin script). Extracts blocks, lines, elements, bounding boxes, and line-level confidence.
- **Escalation Gate to Layer 2:** Layer 1 output stays local and goes directly to Layer 3 if **all** of the following hold:
  1. Document type is a single receipt/bill (not a multi-column bank/card statement).
  2. A valid date and a total amount (`subtotal + tax == total` or clear `TOTAL` anchor) are parsed.
  3. Mean line confidence is `>= 0.85` and no digit in the total amount is ambiguous.
  - Otherwise, the app automatically escalates the document to Layer 2 in the cloud.

### 3.3 Layer 2 — Cloud Multimodal & Classic OCR Fallback (Via Supabase Edge Function)
All cloud calls execute inside `supabase/functions/process-document` using server-side secrets (`GEMINI_API_KEY` / Vertex service account, `FALLBACK_OCR_PROVIDER`, `AWS_*` / `GOOGLE_VISION_*`).
- **Primary Model (Default):** **Gemini 2.5 Flash** (Paid API tier / Vertex AI — **zero data retention / never used to train Google models**). Called with `responseMimeType: "application/json"` and a strict `responseSchema`:
  ```json
  {
    "documentType": "receipt | bill | invoice | bank_statement | card_statement",
    "merchantOrInstitution": { "value": "string", "confidence": 0.99 },
    "date": { "value": "YYYY-MM-DD", "confidence": 0.98 },
    "currency": { "value": "USD", "confidence": 0.99 },
    "subtotalCents": { "value": 1250, "confidence": 0.95 },
    "taxCents": { "value": 100, "confidence": 0.95 },
    "totalCents": { "value": 1350, "confidence": 0.99, "isUncertain": false },
    "lineItemsOrTransactions": [
      {
        "date": "YYYY-MM-DD",
        "description": "string",
        "normalizedMerchant": "string",
        "amountCents": -1350,
        "runningBalanceCents": 142050,
        "proposedCategory": "Groceries",
        "confidence": 0.97,
        "uncertainFields": []
      }
    ]
  }
  ```
- **Escalation Model (Hard / Dense Statements):** **Gemini 2.5 Pro** is triggered automatically when:
  - Gemini Flash returns `overall_confidence < 0.85`, OR
  - Statement balance reconciliation fails (`opening_balance + sum(transactions) != closing_balance`), OR
  - Document is a dense statement `>= 5` pages.
- **Classic OCR Fallback (Switchable via single env var `FALLBACK_OCR_PROVIDER=vision|textract`):**
  - Triggered if Gemini returns 5xx/timeout or invalid schema.
  - **Option A (`vision`):** Google Cloud Vision `DOCUMENT_TEXT_DETECTION` (full layout blocks + character confidence).
  - **Option B (`textract`):** AWS Textract `AnalyzeExpense` (purpose-built for receipts/invoices) or `AnalyzeDocument` (`TABLES` + `FORMS` for statements).

### 3.4 Layer 3 — Understanding, Normalization, Duplicate & Transfer Engine
1. **LLM Cleanup Pass (for Layer 1 & Classic Fallback OCR):**
   - Sends raw OCR text lines (never the image) to Gemini 2.5 Flash-Lite / Flash with strict instructions:
     - Repair classic OCR glyph collisions (`O`/`0`, `l`/`I`/`1`, `S`/`5`, `B`/`8`, European vs US decimal separators `1.234,56` vs `1,234.56`) **only when mathematically proven** by cross-checking `subtotal + tax == total` or `previous_balance + amount == new_balance`.
     - **Hard Safety Rule:** If an amount cannot be mathematically proven, **never silently alter it** — keep the literal reading, set `field_confidences.amount < 0.70`, add `"amount"` to `uncertain_fields`, and force an amber highlight on the Review Screen requiring explicit user confirmation before saving.
2. **Categorization:**
   - First checks `merchant_category_rules` (user's historical 1-tap overrides, instant & 100% consistent).
   - Otherwise uses the LLM's proposed category mapped against the user's `categories` table.
3. **Duplicate Detection:**
   - Computes `dedupe_fingerprint = sha256(user_id | date | amount_cents | normalized_merchant)`.
   - Also checks a `±2 day` window for exact `amount_cents` + fuzzy merchant match (handling pending-to-posted date shifts between a physical receipt and a monthly statement).
   - Flags matches with a high-visibility `Possible Duplicate` badge on both single-receipt and bulk-statement review screens.
4. **Automatic Self-Transfer Detection:**
   - When importing statements or saving transactions, scans for an opposite-sign transaction of equal `amount_cents` across the user's other accounts within `±3 days`, or matching transfer keywords (`PAYMENT THANK YOU`, `AUTOPAY`, `ONLINE TRANSFER TO/FROM`, `ZELLE TO SELF`, matching `last_four`).
   - Links the pair via `transfer_peer_tx_id` and sets `kind = 'transfer'` so neither leg inflates "Money In" or "Money Out".

### 3.5 Per-Scan Cost Estimates (Paid / Enterprise Privacy Tiers Only)

| Path / Provider | When Used | Unit Pricing (Paid Tier) | Est. Cost per Receipt (1 page) | Est. Cost per Statement (5 pages) | Est. Cost per 1,000 Scans |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Layer 1: On-Device ML Kit** | Clear receipts & bills (~70% of receipts) | **$0.00** (On-device) | **$0.00** | N/A | **$0.00** |
| **Layer 1 + Layer 3 Text Cleanup** | ML Kit text -> Gemini 2.5 Flash text pass | $0.30 / 1M in, $2.50 / 1M out | **~$0.0004** | N/A | **~$0.40** |
| **Digital PDF Text Layer + Layer 3** | Native PDF statements (~80% of bank PDFs) | $0.30 / 1M in, $2.50 / 1M out | **~$0.0004** | **~$0.0025** | **~$2.50** (statements) |
| **Layer 2a: Gemini 2.5 Flash (Multimodal)** | Low-conf receipts & scanned statements | $0.30 / 1M in, $2.50 / 1M out | **~$0.0012** | **~$0.0055** | **~$1.20** (receipts) |
| **Layer 2b: Gemini 2.5 Pro (Multimodal)** | Dense / low-conf statements (~10% escalation) | $1.25 / 1M in, $10.00 / 1M out | **~$0.0045** | **~$0.0220** | **~$22.00** (dense 5p PDFs) |
| **Layer 2c Fallback: Google Cloud Vision** | `DOCUMENT_TEXT_DETECTION` fallback | $1.50 / 1,000 pages | **$0.0015** | **$0.0075** | **$1.50** (per 1k pages) |
| **Layer 2c Fallback: AWS Textract** | `AnalyzeExpense` / `AnalyzeDocument` | $10–$15 / 1,000 pages | **$0.0100** | **$0.0500** | **$10.00** (per 1k pages) |

> **Blended Unit Economics:** With Layer 1 handling ~70% of receipts and native PDF text extraction handling ~80% of bank statements, the blended cloud cost per active Pro user scanning 30 receipts + 2 statements/month is **~$0.03–$0.06/month**, leaving >98% gross margin after store fees on a standard $4.99–$7.99/mo subscription.

---

## 4. Phased Implementation Checklists

### Phase 1 — Skeleton (Auth, Biometric Lock, Dashboard, Manual Ledger, Accounts & Categories)
- [ ] Initialize Expo TypeScript project (`expo-router`, `zustand`, `@tanstack/react-query`, `react-hook-form`, `zod`, `@supabase/supabase-js`, `expo-secure-store`, `expo-local-authentication`, `expo-apple-authentication`).
- [ ] Configure `eas.json` with `development`, `preview`, and `production` build & submit profiles.
- [ ] Write Supabase migration `0001_initial_schema.sql` (all 9 tables, indexes, triggers, default category seeder, and strict RLS policies) + RLS isolation test script.
- [ ] Implement `src/core/money/` integer-cent library (`toCents`, `fromCents`, `formatMoney`, `allocateSplit`, `sumLedger`) with 100% unit test coverage.
- [ ] Build Auth flows: Email/Password, Sign in with Apple (mandatory for iOS when Google OAuth is present), and Google OAuth with PKCE.
- [ ] Build Biometric App Lock & Background Shield: immediate privacy blur on `inactive`/`background`, 60-second monotonic timeout, and Face ID / Touch ID / Android Biometric unlock screen.
- [ ] Build Accounts CRUD (`cash`, `checking`, `savings`, `credit_card`) and Categories CRUD with icons & colors.
- [ ] Build Manual Transaction Entry form (React Hook Form + Zod) and Home Dashboard showing **Money In**, **Money Out**, and **Left to Spend This Month**.
- [ ] Run Jest unit tests, `tsc --noEmit`, and ESLint; output Phase 1 verification guide.

### Phase 2 — Scanning (Camera Scanner, 3-Layer Receipt Pipeline, Side-by-Side Review)
- [ ] Integrate native document scanner (`react-native-document-scanner-plugin` / ML Kit Document Scanner) + photo library picker (`expo-image-picker`) + image compression (`expo-image-manipulator`).
- [ ] Integrate Layer 1 on-device Google ML Kit Text Recognition (`@react-native-ml-kit/text-recognition`) and deterministic receipt parser (`src/core/parsers/receiptParser.ts`).
- [ ] Build Supabase Edge Function `process-document` (Gemini 2.5 Flash/Pro structured JSON extraction + Cloud Vision / AWS Textract switchable fallback) and `normalize-ocr-text` (Layer 3 cleanup & categorization).
- [ ] Create test fixture suite of sample receipts, utility bills, and OCR noisy strings (`O` vs `0`, `l` vs `1`, comma decimals) and unit-test parser accuracy + uncertain-amount flagging.
- [ ] Build Private Storage upload flow with SHA-256 hashing and 60-second signed URL viewer.
- [ ] Build the **Side-by-Side Review Screen**: pinch-to-zoom document image on top/left, extracted fields below/right, confidence badges, amber highlight on uncertain amounts, duplicate warning banner, and 1-tap category selector that saves to `merchant_category_rules`.
- [ ] Run Jest tests, `tsc --noEmit`, and ESLint; output Phase 2 verification guide.

### Phase 3 — Statements (PDF/CSV/OFX Import, Statement Parser, Bulk Review, Self-Transfers)
- [ ] Implement deterministic **CSV** and **OFX/QFX** parsers (`src/core/parsers/csvParser.ts`, `src/core/parsers/ofxParser.ts`) with fixture tests across major bank formats (Chase, BofA, Amex, Wells Fargo, European semicolon CSVs).
- [ ] Implement PDF inspection pipeline: extract native PDF text layer first; only rasterize/OCR scanned pages via Layer 2; reconcile statement opening/closing balances against summed rows.
- [ ] Implement **Duplicate Detection** (`dedupe_fingerprint` + `±2 day` fuzzy window) and **Automatic Self-Transfer Detection** (matching opposite-sign amounts across user accounts within `±3 days` or transfer descriptors).
- [ ] Build **Bulk Statement Review Screen**: summary header (reconciliation status, total rows, duplicates found, transfers paired), filterable row list (Accept All High-Confidence, Edit inline, Skip duplicate, Confirm Uncertain Amount).
- [ ] Run Jest tests, `tsc --noEmit`, and ESLint; output Phase 3 verification guide.

### Phase 4 — Budgeting, Recurring Bills, Reports, Search & Export
- [ ] Build **Monthly Budgets** per category with visual progress bars, "Left to Spend" rollup on Home Dashboard, and threshold alerts at **80%** and **100%** (local notification + in-app banner).
- [ ] Implement **Recurring Bills Detector** (`src/core/parsers/recurringDetector.ts`): analyzes normalized merchant history for weekly/monthly/annual cadence and predicts upcoming bills & price hikes.
- [ ] Build **Monthly Report Screen** with charts (`react-native-gifted-charts`): spending by category donut/bar chart, top merchants, and month-over-month delta.
- [ ] Build **Global Search & Multi-Filter** (by merchant, category, account, date range, amount range, attachment presence, review status).
- [ ] Build **CSV & PDF Export** (`expo-print` + `expo-sharing`) for tax/accountant reporting.
- [ ] Run Jest tests, `tsc --noEmit`, and ESLint; output Phase 4 verification guide.

### Phase 5 — Store Readiness (RevenueCat, Account Deletion, Sentry, Legal & Store Metadata)
- [ ] Integrate **RevenueCat** (`react-native-purchases`) paywall & restore-purchases flow: Free tier (manual entry + 10 scans/month enforced both in UI and `process-document` Edge Function) vs Mango Pro (unlimited scans & statement imports).
- [ ] Build **In-App Account & Data Deletion** (`Settings -> Delete My Account and All My Data`) calling `delete-user-account` Edge Function to wipe Storage files, database rows, and `auth.users` entry (mandatory for Apple Guideline 5.1.1(v) and Google Play).
- [ ] Integrate **Sentry** (`@sentry/react-native`) with strict PII scrubbing (`beforeSend` stripping amounts, merchants, and OCR text).
- [ ] Add Privacy Policy & Terms of Service screens (hosted URL + in-app fallback view) linked on Sign-Up, Paywall, and Settings.
- [ ] Generate `STORE_COMPLIANCE.md` containing:
  - Complete **Apple App Store Privacy Nutrition Labels** mapping.
  - Complete **Google Play Data Safety** questionnaire answers & **Financial Features Declaration** checklist (confirming Mango is a personal budgeting tool with zero lending, banking, or credential scraping).
  - Production **App Store & Google Play Listing Copy** (Title, Subtitle, Promotional Text, Full Description, Keywords).
- [ ] Configure final app icon and splash screen assets and run full pre-submission verification suite.

---

## 5. Three Questions Before Starting Phase 1

1. **Supabase Environment:** Do you want to connect to an existing cloud Supabase project right now (you provide `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`), or should I configure the repo for local Supabase CLI (`supabase start`) first so we can build and test immediately?
2. **Classic OCR Fallback Provider (Layer 2c):** For the single-config fallback behind Gemini, which cloud account do you prefer wired as the default in `process-document`: **Google Cloud Vision (`DOCUMENT_TEXT_DETECTION`)** (cheaper at $1.50/1k pages and shares your GCP project with Gemini/Vertex) or **AWS Textract (`AnalyzeExpense`)** ($10/1k pages, pre-trained expense fields)?
3. **Brand Palette & Assets:** Do you already have app icon/splash image files and a preferred color palette for **Mango**, or should I establish a clean, high-contrast "Mango Finance" design system (warm mango amber `#FF8C42` + deep slate `#0F172A` + emerald `#10B981`, light/dark mode) and generate placeholder vector assets until Phase 5?

