import type { Category, MerchantCategoryRule, TransactionKind } from '@/types/domain';
import { normalizeMerchantName } from '@/core/deduplication/deduplication';

export interface CategoryProposal {
  categoryName: string;
  categoryId: string | null;
  kind: TransactionKind;
  confidence: number;
  source: 'user_rule' | 'keyword_heuristic' | 'fallback';
}

const KEYWORD_CATEGORY_MAP: Array<{
  keywords: RegExp;
  categoryName: string;
  kind: TransactionKind;
}> = [
  {
    keywords: /\b(trader\s+joes?|whole\s+foods|kroger|safeway|aldi|costco|walmart|heb|publix|supermarket|grocery|market)\b/i,
    categoryName: 'Groceries',
    kind: 'expense',
  },
  {
    keywords: /\b(starbucks|coffee|cafe|mcdonald|chipotle|panera|doordash|ubereats|grubhub|restaurant|pizza|bistro|diner|bakery)\b/i,
    categoryName: 'Dining & Coffee',
    kind: 'expense',
  },
  {
    keywords: /\b(shell|chevron|exxon|mobil|texaco|bp|uber\s+trip|lyft|metro|transit|parking|toll|airlines|delta|united)\b/i,
    categoryName: 'Transport & Fuel',
    kind: 'expense',
  },
  {
    keywords: /\b(con\s*edison|pg&e|electric|water\s+dept|comcast|xfinity|verizon|at&t|t-mobile|internet|utility|energy|gas\s+bill)\b/i,
    categoryName: 'Utilities & Bills',
    kind: 'expense',
  },
  {
    keywords: /\b(netflix|spotify|hulu|apple\.com\/bill|icloud|openai|chatgpt|claude|disney\+|youtube\s+premium|gym|planet\s+fitness)\b/i,
    categoryName: 'Subscriptions',
    kind: 'expense',
  },
  {
    keywords: /\b(cvs|walgreens|pharmacy|dental|medical|clinic|hospital|doctor|optometry)\b/i,
    categoryName: 'Health & Medical',
    kind: 'expense',
  },
  {
    keywords: /\b(rent|apartment|mortgage|hoa\s+dues|property\s+mgmt)\b/i,
    categoryName: 'Housing & Rent',
    kind: 'expense',
  },
  {
    keywords: /\b(amazon|amzn|target|best\s+buy|apple\s+store|ikea|home\s+depot|lowes|nike|zara)\b/i,
    categoryName: 'Shopping',
    kind: 'expense',
  },
  {
    keywords: /\b(payroll|direct\s+dep|salary|gusto|adp\s+wage|stripe\s+transfer)\b/i,
    categoryName: 'Salary & Paycheck',
    kind: 'income',
  },
  {
    keywords: /\b(payment\s+thank\s+you|autopay|online\s+transfer|internal\s+transfer)\b/i,
    categoryName: 'Account Transfer',
    kind: 'transfer',
  },
];

/**
 * Proposes a category for a transaction using:
 *   1. User's saved 1-tap `merchant_category_rules` (100% confidence)
 *   2. Built-in merchant keyword patterns (0.88 confidence)
 *   3. Fallback default category (0.50 confidence)
 */
export function proposeCategoryForMerchant(
  merchantOrDescription: string,
  categories: Pick<Category, 'id' | 'name' | 'kind'>[],
  userRules: Pick<MerchantCategoryRule, 'normalized_merchant' | 'category_id'>[] = [],
  defaultKind: TransactionKind = 'expense'
): CategoryProposal {
  const norm = normalizeMerchantName(merchantOrDescription);

  // 1. Check user's explicit 1-tap saved rules first
  const matchedRule = userRules.find((r) => r.normalized_merchant === norm);
  if (matchedRule) {
    const cat = categories.find((c) => c.id === matchedRule.category_id);
    if (cat) {
      return {
        categoryName: cat.name,
        categoryId: cat.id,
        kind: cat.kind,
        confidence: 1.0,
        source: 'user_rule',
      };
    }
  }

  // 2. Check deterministic merchant keyword dictionary
  for (const entry of KEYWORD_CATEGORY_MAP) {
    if (entry.keywords.test(merchantOrDescription) || entry.keywords.test(norm)) {
      const matchedCat = categories.find(
        (c) => c.name.toLowerCase() === entry.categoryName.toLowerCase()
      );
      return {
        categoryName: matchedCat?.name ?? entry.categoryName,
        categoryId: matchedCat?.id ?? null,
        kind: entry.kind,
        confidence: 0.88,
        source: 'keyword_heuristic',
      };
    }
  }

  // 3. Fallback to first matching kind category (e.g. Shopping or Other Income)
  const fallbackName = defaultKind === 'income' ? 'Other Income' : 'Shopping';
  const fallbackCat =
    categories.find((c) => c.name.toLowerCase() === fallbackName.toLowerCase()) ??
    categories.find((c) => c.kind === defaultKind);

  return {
    categoryName: fallbackCat?.name ?? fallbackName,
    categoryId: fallbackCat?.id ?? null,
    kind: defaultKind,
    confidence: 0.5,
    source: 'fallback',
  };
}

