import type { Transaction, Account } from '@/types/domain';

/**
 * Normalizes a raw merchant string from a receipt or bank statement so
 * "TRADER JOE'S #124 - AUSTIN TX" and "Trader Joes 0124" resolve to "trader joes".
 */
export function normalizeMerchantName(raw: string): string {
  return raw
    .toLowerCase()
    // Strip common POS/statement prefixes
    .replace(/^(sq\s*\*|tst\s*\*|pos\s+debit\s+|ach\s+debit\s+|ach\s+credit\s+|paypal\s*\*|dd\s+doordash\s+)/i, '')
    // Strip store numbers (#1234, store 402) and trailing transaction numbers
    .replace(/#\s*\d+/g, '')
    .replace(/\bstore\s+\d+\b/g, '')
    .replace(/\b\d{4,}\b/g, '')
    // Strip punctuation except spaces
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Deterministic fingerprint for duplicate detection across manual entries,
 * Layer 1/2 receipt scans, and Phase 3 statement imports.
 * Uses FNV-1a 64-bit / dual-32-bit hex digest so it runs synchronously in both
 * React Native Hermes and Node/Deno without async WebCrypto overhead.
 */
export function computeDedupeFingerprint(
  userId: string,
  transactionDate: string,
  amountCents: number,
  merchantName: string
): string {
  const normMerchant = normalizeMerchantName(merchantName);
  const canonical = `${userId}|${transactionDate}|${Math.abs(Math.round(amountCents))}|${normMerchant}`;

  let h1 = 0xdeadbeef ^ canonical.length;
  let h2 = 0x41c6ce57 ^ canonical.length;
  for (let i = 0; i < canonical.length; i++) {
    const ch = canonical.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);

  return `fp_${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  matchType: 'exact_fingerprint' | 'fuzzy_date_merchant' | 'none';
  matchedTransactionId: string | null;
  reason: string | null;
  /** i18n key + params for showing `reason` in the user's language. */
  reasonKey?: 'dup.exact' | 'dup.fuzzy';
  reasonParams?: Record<string, string>;
}

function daysBetween(dateA: string, dateB: string): number {
  const msA = Date.parse(`${dateA}T00:00:00Z`);
  const msB = Date.parse(`${dateB}T00:00:00Z`);
  if (Number.isNaN(msA) || Number.isNaN(msB)) return 999;
  return Math.abs(Math.round((msA - msB) / (1000 * 60 * 60 * 24)));
}

/**
 * Checks whether a candidate transaction is a duplicate of an existing transaction.
 * Supports:
 *   1. Exact same-day fingerprint match (same date + amount_cents + normalized_merchant).
 *   2. Fuzzy ±2 day match (handles receipt date vs credit card posting date lag).
 */
export function detectDuplicateTransaction(
  candidate: {
    userId: string;
    transactionDate: string;
    amountCents: number;
    merchantName: string;
  },
  existingTransactions: Pick<
    Transaction,
    'id' | 'transaction_date' | 'amount_cents' | 'normalized_merchant' | 'dedupe_fingerprint'
  >[]
): DuplicateCheckResult {
  const candidateFp = computeDedupeFingerprint(
    candidate.userId,
    candidate.transactionDate,
    candidate.amountCents,
    candidate.merchantName
  );
  const candidateNormMerchant = normalizeMerchantName(candidate.merchantName);
  const candidateAbsAmount = Math.abs(Math.round(candidate.amountCents));

  for (const existing of existingTransactions) {
    if (existing.dedupe_fingerprint === candidateFp) {
      return {
        isDuplicate: true,
        matchType: 'exact_fingerprint',
        matchedTransactionId: existing.id,
        reason: `Exact match found on ${existing.transaction_date} for ${candidate.merchantName}`,
        reasonKey: 'dup.exact',
        reasonParams: { date: existing.transaction_date, merchant: candidate.merchantName },
      };
    }

    const existingAbs = Math.abs(Math.round(existing.amount_cents));
    if (
      existingAbs === candidateAbsAmount &&
      existing.normalized_merchant === candidateNormMerchant &&
      daysBetween(candidate.transactionDate, existing.transaction_date) <= 2
    ) {
      return {
        isDuplicate: true,
        matchType: 'fuzzy_date_merchant',
        matchedTransactionId: existing.id,
        reason: `Same amount and merchant found within 2 days (${existing.transaction_date})`,
        reasonKey: 'dup.fuzzy',
        reasonParams: { date: existing.transaction_date },
      };
    }
  }

  return {
    isDuplicate: false,
    matchType: 'none',
    matchedTransactionId: null,
    reason: null,
  };
}

export interface TransferMatchCandidate {
  isSelfTransfer: boolean;
  peerTransactionId: string | null;
  targetAccountId: string | null;
  reason: string | null;
}

const SELF_TRANSFER_PATTERNS = [
  /\bpayment\s+thank\s+you\b/i,
  /\bautopay\s+payment\b/i,
  /\bonline\s+transfer\s+(to|from)\b/i,
  /\binternal\s+transfer\b/i,
  /\bcredit\s+card\s+bill\s+payment\b/i,
  /\btransfer\s+(to|from)\s+(checking|savings|chk|sav)\b/i,
];

/**
 * Detects whether a transaction is a self-transfer between the user's own accounts
 * so moving money between checking, savings, and credit cards is never counted as income or spending.
 */
export function detectSelfTransfer(
  candidate: {
    accountId: string;
    transactionDate: string;
    amountCents: number;
    kind: 'expense' | 'income' | 'transfer';
    merchantOrDescription: string;
  },
  existingTransactions: Pick<
    Transaction,
    'id' | 'account_id' | 'transaction_date' | 'amount_cents' | 'kind' | 'merchant_name'
  >[],
  userAccounts: Pick<Account, 'id' | 'name' | 'last_four' | 'account_type'>[]
): TransferMatchCandidate {
  const absAmount = Math.abs(Math.round(candidate.amountCents));

  // 1. Check for opposite-leg transaction in another own account within ±3 days
  for (const existing of existingTransactions) {
    if (existing.account_id === candidate.accountId) continue;
    if (Math.abs(Math.round(existing.amount_cents)) !== absAmount) continue;
    if (daysBetween(candidate.transactionDate, existing.transaction_date) > 3) continue;

    const oppositeDirection =
      (candidate.kind === 'expense' && existing.kind === 'income') ||
      (candidate.kind === 'income' && existing.kind === 'expense') ||
      existing.kind === 'transfer';

    if (oppositeDirection) {
      return {
        isSelfTransfer: true,
        peerTransactionId: existing.id,
        targetAccountId: existing.account_id,
        reason: `Matched opposite transfer leg on ${existing.transaction_date}`,
      };
    }
  }

  // 2. Check explicit credit-card payment / bank transfer descriptors referencing user's own accounts
  const text = candidate.merchantOrDescription;
  for (const pattern of SELF_TRANSFER_PATTERNS) {
    if (pattern.test(text)) {
      const matchedAccount = userAccounts.find(
        (acc) =>
          acc.id !== candidate.accountId &&
          ((acc.last_four && text.includes(acc.last_four)) ||
            text.toLowerCase().includes(acc.name.toLowerCase()))
      );
      return {
        isSelfTransfer: true,
        peerTransactionId: null,
        targetAccountId: matchedAccount?.id ?? null,
        reason: 'Descriptor matches internal account transfer or credit card bill payment',
      };
    }
  }

  return {
    isSelfTransfer: false,
    peerTransactionId: null,
    targetAccountId: null,
    reason: null,
  };
}

