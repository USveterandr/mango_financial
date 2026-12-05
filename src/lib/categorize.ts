import type { Category, Transaction } from '../types';

// Bilingual category aliases so AI responses or Spanish/English labels map cleanly
// to the user's actual category names (case-insensitively).
const CATEGORY_ALIASES: Record<string, string[]> = {
  Food: ['food', 'comida', 'groceries', 'grocery', 'supermercado', 'restaurant', 'restaurante', 'dining', 'coffee', 'cafe', 'café', 'fast food', 'delivery'],
  Transport: ['transport', 'transporte', 'transportation', 'uber', 'lyft', 'taxi', 'gas', 'fuel', 'combustible', 'gasolina', 'parking', 'estacionamiento', 'transit', 'flight', 'airline', 'toll', 'peaje'],
  Utilities: ['utilities', 'servicios', 'electric', 'electricity', 'luz', 'water', 'agua', 'internet', 'wifi', 'phone', 'mobile', 'celular', 'gas bill', 'telecom', 'cable'],
  Entertainment: ['entertainment', 'entretenimiento', 'streaming', 'movies', 'cine', 'music', 'música', 'gaming', 'games', 'juegos', 'concert', 'concierto', 'subscription', 'suscripción'],
  Income: ['income', 'ingresos', 'salary', 'salario', 'payroll', 'nómina', 'deposit', 'depósito', 'refund', 'reembolso', 'freelance', 'payout', 'dividend'],
  Other: ['other', 'otros', 'misc', 'miscellaneous', 'general'],
};

// High-signal merchant & keyword patterns (English + Spanish + DR/US merchants).
const KEYWORD_RULES: Array<{ canonical: string; pattern: RegExp }> = [
  {
    canonical: 'Income',
    pattern: /\b(payroll|salary|n[oó]mina|salario|sueldo|direct deposit|dep[oó]sito|ach credit|stripe payout|zelle from|venmo cashout|refund|reembolso|interest paid|intereses ganados|dividend)\b/i,
  },
  {
    canonical: 'Food',
    pattern: /\b(starbucks|mcdonald|chipotle|subway|wendy|burger king|kfc|taco bell|domino|pizza|panera|dunkin|chick-fil-a|sweetgreen|whole foods|trader joe|costco|walmart|target|aldi|kroger|publix|safeway|instacart|doordash|ubereats|uber eats|grubhub|postmates|seamless|caf[eé]|bakery|panader[ií]a|supermercado|la sirena|bravo|nacional|jumbo|ole|restaurant|restaurante|bistro|grill|sushi|tacos)\b/i,
  },
  {
    canonical: 'Transport',
    pattern: /\b(uber(?!\s*eats)|lyft|taxi|cab|shell|chevron|exxon|mobil|bp|texaco|sunoco|gasolina|combustible|fuel|parking|estacionamiento|garage|metro|subway fare|mta|bart|amtrak|delta|american airlines|united|jetblue|spirit|southwest|car wash|autozone|jiffy lube|toll|peaje|paso r[aá]pido)\b/i,
  },
  {
    canonical: 'Utilities',
    pattern: /\b(electric|electricity|energ[ií]a|coned|con edison|pg&e|duke energy|edesur|edenorte|edeeste|water bill|agua|caasd|internet|comcast|xfinity|spectrum|verizon|at&t|t-mobile|claro|altice|viva|mint mobile|google fi|icloud|aws|cloudflare|insurance|seguro)\b/i,
  },
  {
    canonical: 'Entertainment',
    pattern: /\b(netflix|spotify|hulu|disney\+|disney plus|max|hbo|apple tv|apple music|youtube|twitch|playstation|xbox|nintendo|steam|amc|regal|cinema|cine|ticketmaster|stubhub|live nation|audible|kindle)\b/i,
  },
];

export function normalizeMerchantKey(description: string): string {
  return description
    .toLowerCase()
    .replace(/[#*0-9]+/g, ' ')
    .replace(/\b(inc|llc|corp|co|store|pos|debit|credit|card|purchase|payment|sq|tst)\b/g, ' ')
    .replace(/[^a-z\u00C0-\u017F\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchUserCategory(candidate: string | undefined, categories: Category[]): string | null {
  if (!candidate) return null;
  const trimmed = candidate.trim().toLowerCase();
  if (!trimmed) return null;

  // 1. Exact case-insensitive match against user's categories
  const exact = categories.find((c) => c.name.trim().toLowerCase() === trimmed);
  if (exact) return exact.name;

  // 2. Alias match (e.g. "groceries" or "Comida" -> user's "Food" category)
  for (const [canonical, aliases] of Object.entries(CATEGORY_ALIASES)) {
    if (aliases.some((alias) => trimmed === alias || trimmed.includes(alias))) {
      const matched = categories.find(
        (c) =>
          c.name.trim().toLowerCase() === canonical.toLowerCase() ||
          aliases.includes(c.name.trim().toLowerCase()),
      );
      if (matched) return matched.name;
    }
  }

  // 3. Partial containment against user's custom category names
  const partial = categories.find(
    (c) => trimmed.includes(c.name.trim().toLowerCase()) || c.name.trim().toLowerCase().includes(trimmed),
  );
  return partial ? partial.name : null;
}

/**
 * Classifies a transaction using:
 * 1) User's own historical merchant-to-category patterns (instant, zero-cost)
 * 2) AI-suggested category mapped case-insensitively & bilingually
 * 3) Curated bilingual merchant/keyword rules
 */
export function classifyTransaction(
  description: string,
  categories: Category[],
  history: Transaction[],
  aiSuggestedCategory?: string,
  fallbackCategory = 'Other',
): { category: string; matchedLocally: boolean } {
  const merchantKey = normalizeMerchantKey(description);

  // 1. Learn from the user's own past transactions first
  if (merchantKey.length >= 3 && history.length > 0) {
    const counts = new Map<string, number>();
    for (const tx of history) {
      const txKey = normalizeMerchantKey(tx.description || '');
      if (!txKey) continue;
      if (txKey === merchantKey || (merchantKey.length >= 4 && (txKey.includes(merchantKey) || merchantKey.includes(txKey)))) {
        const validCat = matchUserCategory(tx.category, categories);
        if (validCat && validCat.toLowerCase() !== 'other' && validCat.toLowerCase() !== 'otros') {
          counts.set(validCat, (counts.get(validCat) || 0) + 1);
        }
      }
    }
    if (counts.size > 0) {
      const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
      return { category: best, matchedLocally: true };
    }
  }

  // 2. Bilingual keyword & merchant rules
  for (const rule of KEYWORD_RULES) {
    if (rule.pattern.test(description)) {
      const matched = matchUserCategory(rule.canonical, categories);
      if (matched) return { category: matched, matchedLocally: true };
    }
  }

  // 3. AI-suggested category (normalized against user categories & aliases)
  const fromAi = matchUserCategory(aiSuggestedCategory, categories);
  if (fromAi) return { category: fromAi, matchedLocally: false };

  return {
    category: matchUserCategory(fallbackCategory, categories) || fallbackCategory,
    matchedLocally: false,
  };
}
