import type { PlanTier } from '@/core/plans';
import { z } from 'zod';

export type AccountType = 'cash' | 'checking' | 'savings' | 'credit_card';
export type TransactionKind = 'expense' | 'income' | 'transfer';
export type DocumentSourceType =
  | 'receipt'
  | 'bill'
  | 'invoice'
  | 'bank_statement'
  | 'card_statement'
  | 'csv'
  | 'ofx';
export type OcrLayerUsed =
  | 'pdf_text'
  | 'csv_ofx_exact'
  | 'mlkit_layer1'
  | 'gemini_flash'
  | 'gemini_pro'
  | 'fallback_vision_textract';
export type OcrStatus = 'pending' | 'processing' | 'needs_review' | 'confirmed' | 'failed';
export type Cadence = 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'yearly';

export interface FieldConfidenceMap {
  merchant?: number;
  amount?: number;
  tax?: number;
  date?: number;
  category?: number;
  uncertain_fields?: string[];
}

export interface Profile {
  id: string;
  email: string | null;
  default_currency: string;
  subscription_tier: PlanTier;
  subscription_expires_at: string | null;
  subscription_is_trial: boolean;
  rc_app_user_id: string | null;
  monthly_scan_count: number;
  scan_quota_reset_at: string;
  biometric_lock_enabled: boolean;
  auto_lock_seconds: number;
  created_at: string;
  updated_at: string;
}

export interface Account {
  id: string;
  user_id: string;
  name: string;
  account_type: AccountType;
  currency: string;
  initial_balance_cents: number;
  current_balance_cents: number;
  institution_name: string | null;
  last_four: string | null;
  external_provider: 'manual' | 'statement_upload' | 'plaid';
  external_account_id: string | null;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  icon: string;
  color: string;
  kind: TransactionKind;
  is_system: boolean;
  created_at: string;
}

export interface DocumentRecord {
  id: string;
  user_id: string;
  storage_path: string;
  source_type: DocumentSourceType;
  mime_type: string;
  file_size_bytes: number;
  sha256_hash: string;
  ocr_layer_used: OcrLayerUsed | null;
  ocr_status: OcrStatus;
  raw_extracted_json: Record<string, unknown> | null;
  overall_confidence: number | null;
  page_count: number;
  processing_cost_micros: number;
  created_at: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  account_id: string;
  category_id: string | null;
  document_id: string | null;
  statement_import_id: string | null;
  kind: TransactionKind;
  amount_cents: number;
  tax_cents: number;
  currency: string;
  merchant_name: string;
  normalized_merchant: string;
  description: string | null;
  transaction_date: string; // YYYY-MM-DD
  transfer_peer_tx_id: string | null;
  transfer_target_account_id: string | null;
  field_confidences: FieldConfidenceMap;
  is_reviewed: boolean;
  dedupe_fingerprint: string;
  external_tx_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Budget {
  id: string;
  user_id: string;
  category_id: string;
  month_date: string; // YYYY-MM-01
  limit_cents: number;
  alert_80_sent_at: string | null;
  alert_100_sent_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface RecurringRule {
  id: string;
  user_id: string;
  normalized_merchant: string;
  display_merchant: string;
  category_id: string | null;
  cadence: Cadence;
  expected_amount_cents: number;
  amount_variance_cents: number;
  next_due_date: string;
  is_active: boolean;
  created_at: string;
}

export interface MerchantCategoryRule {
  id: string;
  user_id: string;
  normalized_merchant: string;
  category_id: string;
  updated_at: string;
}

// Validation Schemas (React Hook Form + Zod).
// Error messages are i18n keys (see src/i18n); screens translate them with t(message).
export const ManualTransactionSchema = z.object({
  kind: z.enum(['expense', 'income', 'transfer']),
  amountInput: z
    .string()
    .min(1, 'val.amountRequired')
    .refine((val) => {
      const cleaned = val.replace(/[^0-9.,-]/g, '');
      const num = Number(cleaned.replace(',', '.'));
      return !Number.isNaN(num) && num > 0;
    }, 'val.amountInvalid'),
  taxInput: z.string().optional(),
  merchantName: z.string().trim().min(1, 'val.merchantRequired').max(120),
  transactionDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'val.dateFormat'),
  accountId: z.string().min(1, 'val.accountRequired'),
  categoryId: z.string().min(1, 'val.categoryRequired'),
  transferTargetAccountId: z.string().optional(),
  description: z.string().max(500).optional(),
});

export type ManualTransactionFormValues = z.infer<typeof ManualTransactionSchema>;

export const AccountFormSchema = z.object({
  name: z.string().trim().min(1, 'Account name is required').max(60),
  accountType: z.enum(['cash', 'checking', 'savings', 'credit_card']),
  currency: z.string().length(3).default('USD'),
  initialBalanceInput: z.string().default('0.00'),
  institutionName: z.string().max(80).optional(),
  lastFour: z
    .string()
    .regex(/^(\d{4})?$/, 'Must be 4 digits')
    .optional(),
});

export type AccountFormValues = z.infer<typeof AccountFormSchema>;

export const BudgetFormSchema = z.object({
  categoryId: z.string().min(1, 'val.categoryRequired'),
  monthDate: z.string().regex(/^\d{4}-\d{2}-01$/),
  limitInput: z
    .string()
    .min(1, 'Monthly limit is required')
    .refine((v) => Number(v.replace(/[^0-9.]/g, '')) > 0, 'Limit must be > 0'),
});

export type BudgetFormValues = z.infer<typeof BudgetFormSchema>;

