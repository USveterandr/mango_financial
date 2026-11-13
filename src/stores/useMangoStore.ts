import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import type {
  Account,
  Category,
  Transaction,
  Budget,
  DocumentRecord,
  MerchantCategoryRule,
  Profile,
  FieldConfidenceMap,
} from '@/types/domain';
import {
  computeDedupeFingerprint,
  normalizeMerchantName,
} from '@/core/deduplication/deduplication';
import { supabase, isSupabaseConfigured } from '@/services/supabase';

const isTestEnv =
  typeof process !== 'undefined' && Boolean(process.env.JEST_WORKER_ID);
const memoryStorageMap = new Map<string, string>();
const safeStorage: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    if (!isTestEnv) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        if (AsyncStorage && typeof AsyncStorage.getItem === 'function') {
          return await AsyncStorage.getItem(name);
        }
      } catch {
        // Fallback to in-memory storage
      }
    }
    return memoryStorageMap.get(name) ?? null;
  },
  setItem: async (name: string, value: string): Promise<void> => {
    if (!isTestEnv) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        if (AsyncStorage && typeof AsyncStorage.setItem === 'function') {
          await AsyncStorage.setItem(name, value);
          return;
        }
      } catch {
        // Fallback to in-memory storage
      }
    }
    memoryStorageMap.set(name, value);
  },
  removeItem: async (name: string): Promise<void> => {
    if (!isTestEnv) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        if (AsyncStorage && typeof AsyncStorage.removeItem === 'function') {
          await AsyncStorage.removeItem(name);
          return;
        }
      } catch {
        // Fallback to in-memory storage
      }
    }
    memoryStorageMap.delete(name);
  },
};

export interface DraftScannedTransaction {
  id: string;
  documentUri: string;
  sourceType: 'receipt' | 'bill' | 'invoice';
  ocrLayerUsed: 'mlkit_layer1' | 'gemini_flash' | 'gemini_pro' | 'fallback_vision_textract';
  merchantName: string;
  transactionDate: string;
  amountCents: number;
  taxCents: number;
  currency: string;
  categoryId: string;
  accountId: string;
  fieldConfidences: FieldConfidenceMap;
  rawText: string;
}

export interface StatementDraftRow {
  rowId: string;
  transactionDate: string;
  merchantName: string;
  description: string;
  amountCents: number;
  kind: 'expense' | 'income' | 'transfer';
  categoryId: string;
  confidence: number;
  isUncertainAmount: boolean;
  isDuplicate: boolean;
  duplicateReason: string | null;
  isSelfTransfer: boolean;
  transferTargetAccountId: string | null;
  selected: boolean;
}

interface MangoAppState {
  // Auth & Security state
  isAuthenticated: boolean;
  isLocked: boolean;
  isPrivacyShieldVisible: boolean;
  lastBackgroundedAtMs: number | null;
  profile: Profile;

  // Core Financial Entities
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  documents: DocumentRecord[];
  merchantRules: MerchantCategoryRule[];

  // Active OCR Review Drafts
  activeScanDraft: DraftScannedTransaction | null;
  activeStatementDrafts: StatementDraftRow[];
  activeStatementAccountId: string | null;

  // Actions — Auth & Cloud Sync
  signInUser: (email: string, userId?: string) => void;
  syncFromSupabase: () => Promise<void>;
  signOutUser: () => void;
  setLocked: (locked: boolean) => void;
  setPrivacyShieldVisible: (visible: boolean) => void;
  recordBackgroundTimestamp: (ms: number | null) => void;
  upgradeToPro: () => void;
  incrementScanCount: () => boolean;
  deleteAllUserDataAndAccount: () => void;

  // Actions — Ledger & Accounts
  addAccount: (input: Omit<Account, 'id' | 'user_id' | 'created_at' | 'updated_at'>) => Account;
  addCategory: (input: Omit<Category, 'id' | 'user_id' | 'created_at'>) => Category;
  addTransaction: (
    input: Omit<
      Transaction,
      | 'id'
      | 'user_id'
      | 'normalized_merchant'
      | 'dedupe_fingerprint'
      | 'created_at'
      | 'updated_at'
    >
  ) => Transaction;
  updateTransaction: (id: string, patch: Partial<Transaction>) => void;
  deleteTransaction: (id: string) => void;
  saveMerchantCategoryRule: (merchantName: string, categoryId: string) => void;
  upsertBudget: (categoryId: string, monthDate: string, limitCents: number) => void;

  // Actions — OCR Drafts
  setActiveScanDraft: (draft: DraftScannedTransaction | null) => void;
  setStatementDrafts: (accountId: string, rows: StatementDraftRow[]) => void;
  toggleStatementDraftRow: (rowId: string) => void;
  updateStatementDraftRow: (rowId: string, patch: Partial<StatementDraftRow>) => void;
  commitSelectedStatementDrafts: () => number;
}

/**
 * Standard system categories matching the Supabase `handle_new_user()` trigger
 * in `supabase/migrations/0001_initial_schema.sql` (not mock transactions).
 */
export function buildSystemCategories(userId: string): Category[] {
  const now = new Date().toISOString();
  return [
    { id: 'cat-groceries', user_id: userId, name: 'Groceries', icon: 'cart-outline', color: '#10B981', kind: 'expense', is_system: true, created_at: now },
    { id: 'cat-dining', user_id: userId, name: 'Dining & Coffee', icon: 'restaurant-outline', color: '#F59E0B', kind: 'expense', is_system: true, created_at: now },
    { id: 'cat-housing', user_id: userId, name: 'Housing & Rent', icon: 'home-outline', color: '#3B82F6', kind: 'expense', is_system: true, created_at: now },
    { id: 'cat-utilities', user_id: userId, name: 'Utilities & Bills', icon: 'flash-outline', color: '#8B5CF6', kind: 'expense', is_system: true, created_at: now },
    { id: 'cat-transport', user_id: userId, name: 'Transport & Fuel', icon: 'car-outline', color: '#EC4899', kind: 'expense', is_system: true, created_at: now },
    { id: 'cat-shopping', user_id: userId, name: 'Shopping', icon: 'bag-handle-outline', color: '#F97316', kind: 'expense', is_system: true, created_at: now },
    { id: 'cat-health', user_id: userId, name: 'Health & Medical', icon: 'medkit-outline', color: '#EF4444', kind: 'expense', is_system: true, created_at: now },
    { id: 'cat-subscriptions', user_id: userId, name: 'Subscriptions', icon: 'repeat-outline', color: '#6366F1', kind: 'expense', is_system: true, created_at: now },
    { id: 'cat-entertainment', user_id: userId, name: 'Entertainment', icon: 'film-outline', color: '#14B8A6', kind: 'expense', is_system: true, created_at: now },
    { id: 'cat-salary', user_id: userId, name: 'Salary & Paycheck', icon: 'cash-outline', color: '#22C55E', kind: 'income', is_system: true, created_at: now },
    { id: 'cat-income-other', user_id: userId, name: 'Other Income', icon: 'trending-up-outline', color: '#06B6D4', kind: 'income', is_system: true, created_at: now },
    { id: 'cat-transfer', user_id: userId, name: 'Account Transfer', icon: 'swap-horizontal-outline', color: '#64748B', kind: 'transfer', is_system: true, created_at: now },
  ];
}

/**
 * Default $0.00 accounts matching the Supabase `handle_new_user()` onboarding trigger.
 */
export function buildDefaultAccounts(userId: string): Account[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'acc-checking',
      user_id: userId,
      name: 'Main Checking',
      account_type: 'checking',
      currency: 'USD',
      initial_balance_cents: 0,
      current_balance_cents: 0,
      institution_name: null,
      last_four: null,
      external_provider: 'manual',
      external_account_id: null,
      is_archived: false,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'acc-card',
      user_id: userId,
      name: 'Primary Credit Card',
      account_type: 'credit_card',
      currency: 'USD',
      initial_balance_cents: 0,
      current_balance_cents: 0,
      institution_name: null,
      last_four: null,
      external_provider: 'manual',
      external_account_id: null,
      is_archived: false,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'acc-cash',
      user_id: userId,
      name: 'Cash Wallet',
      account_type: 'cash',
      currency: 'USD',
      initial_balance_cents: 0,
      current_balance_cents: 0,
      institution_name: null,
      last_four: null,
      external_provider: 'manual',
      external_account_id: null,
      is_archived: false,
      created_at: now,
      updated_at: now,
    },
  ];
}

function buildEmptyProfile(userId = '', email: string | null = null): Profile {
  const now = new Date();
  const nextMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return {
    id: userId,
    email,
    default_currency: 'USD',
    subscription_tier: 'free',
    rc_app_user_id: null,
    monthly_scan_count: 0,
    scan_quota_reset_at: nextMonth.toISOString(),
    biometric_lock_enabled: true,
    auto_lock_seconds: 60,
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
  };
}

export const useMangoStore = create<MangoAppState>()(
  persist(
    (set, get) => ({
      isAuthenticated: false,
      isLocked: false,
      isPrivacyShieldVisible: false,
      lastBackgroundedAtMs: null,
      profile: buildEmptyProfile(),

      accounts: [],
      categories: [],
      transactions: [],
      budgets: [],
      documents: [],
      merchantRules: [],

      activeScanDraft: null,
      activeStatementDrafts: [],
      activeStatementAccountId: null,

      signInUser: (email: string, userId?: string) => {
        const resolvedId = userId || get().profile.id || `usr_${Date.now()}`;
        set((state) => ({
          isAuthenticated: true,
          isLocked: false,
          profile: {
            ...state.profile,
            id: resolvedId,
            email,
            updated_at: new Date().toISOString(),
          },
          accounts:
            state.accounts.length > 0
              ? state.accounts
              : buildDefaultAccounts(resolvedId),
          categories:
            state.categories.length > 0
              ? state.categories
              : buildSystemCategories(resolvedId),
        }));
      },

      syncFromSupabase: async () => {
        if (!isSupabaseConfigured) return;
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;

        const [
          profileRes,
          accountsRes,
          categoriesRes,
          txRes,
          budgetsRes,
          rulesRes,
        ] = await Promise.all([
          supabase.from('profiles').select('*').eq('id', user.id).single(),
          supabase.from('accounts').select('*').eq('user_id', user.id).order('created_at'),
          supabase.from('categories').select('*').eq('user_id', user.id).order('name'),
          supabase
            .from('transactions')
            .select('*')
            .eq('user_id', user.id)
            .order('transaction_date', { ascending: false }),
          supabase.from('budgets').select('*').eq('user_id', user.id),
          supabase.from('merchant_category_rules').select('*').eq('user_id', user.id),
        ]);

        set((state) => ({
          isAuthenticated: true,
          profile: (profileRes.data as Profile | null) ?? {
            ...state.profile,
            id: user.id,
            email: user.email ?? state.profile.email,
          },
          accounts:
            accountsRes.data && accountsRes.data.length > 0
              ? (accountsRes.data as Account[])
              : state.accounts.length > 0
                ? state.accounts
                : buildDefaultAccounts(user.id),
          categories:
            categoriesRes.data && categoriesRes.data.length > 0
              ? (categoriesRes.data as Category[])
              : state.categories.length > 0
                ? state.categories
                : buildSystemCategories(user.id),
          transactions: (txRes.data as Transaction[] | null) ?? state.transactions,
          budgets: (budgetsRes.data as Budget[] | null) ?? state.budgets,
          merchantRules:
            (rulesRes.data as MerchantCategoryRule[] | null) ?? state.merchantRules,
        }));
      },

      signOutUser: () =>
        set({
          isAuthenticated: false,
          isLocked: false,
        }),

      setLocked: (locked: boolean) => set({ isLocked: locked }),
      setPrivacyShieldVisible: (visible: boolean) =>
        set({ isPrivacyShieldVisible: visible }),
      recordBackgroundTimestamp: (ms: number | null) =>
        set({ lastBackgroundedAtMs: ms }),

      upgradeToPro: () => {
        const { profile } = get();
        set({
          profile: {
            ...profile,
            subscription_tier: 'pro',
            updated_at: new Date().toISOString(),
          },
        });
        if (isSupabaseConfigured && profile.id) {
          void supabase
            .from('profiles')
            .update({ subscription_tier: 'pro' })
            .eq('id', profile.id);
        }
      },

      incrementScanCount: () => {
        const { profile } = get();
        if (profile.subscription_tier === 'free' && profile.monthly_scan_count >= 10) {
          return false;
        }
        const nextCount = profile.monthly_scan_count + 1;
        set({
          profile: {
            ...profile,
            monthly_scan_count: nextCount,
            updated_at: new Date().toISOString(),
          },
        });
        if (isSupabaseConfigured && profile.id) {
          void supabase
            .from('profiles')
            .update({ monthly_scan_count: nextCount })
            .eq('id', profile.id);
        }
        return true;
      },

      deleteAllUserDataAndAccount: () =>
        set({
          isAuthenticated: false,
          isLocked: false,
          profile: buildEmptyProfile(),
          accounts: [],
          categories: [],
          transactions: [],
          budgets: [],
          documents: [],
          merchantRules: [],
          activeScanDraft: null,
          activeStatementDrafts: [],
          activeStatementAccountId: null,
        }),

      addAccount: (input) => {
        const userId = get().profile.id || 'local-user';
        const now = new Date().toISOString();
        const newAcc: Account = {
          ...input,
          id: `acc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          user_id: userId,
          created_at: now,
          updated_at: now,
        };
        set((state) => ({ accounts: [...state.accounts, newAcc] }));
        if (isSupabaseConfigured && get().profile.id) {
          void supabase.from('accounts').insert(newAcc);
        }
        return newAcc;
      },

      addCategory: (input) => {
        const userId = get().profile.id || 'local-user';
        const newCat: Category = {
          ...input,
          id: `cat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          user_id: userId,
          created_at: new Date().toISOString(),
        };
        set((state) => ({ categories: [...state.categories, newCat] }));
        if (isSupabaseConfigured && get().profile.id) {
          void supabase.from('categories').insert(newCat);
        }
        return newCat;
      },

      addTransaction: (input) => {
        const userId = get().profile.id || 'local-user';
        const normMerchant = normalizeMerchantName(input.merchant_name);
        const dedupeFp = computeDedupeFingerprint(
          userId,
          input.transaction_date,
          input.amount_cents,
          input.merchant_name
        );
        const now = new Date().toISOString();
        const newTx: Transaction = {
          ...input,
          id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          user_id: userId,
          normalized_merchant: normMerchant,
          dedupe_fingerprint: dedupeFp,
          created_at: now,
          updated_at: now,
        };

        set((state) => {
          const updatedAccounts = state.accounts.map((acc) => {
            if (acc.id === newTx.account_id) {
              const delta =
                newTx.kind === 'income' ? newTx.amount_cents : -newTx.amount_cents;
              const nextBal = acc.current_balance_cents + delta;
              if (isSupabaseConfigured && state.profile.id) {
                void supabase
                  .from('accounts')
                  .update({ current_balance_cents: nextBal, updated_at: now })
                  .eq('id', acc.id);
              }
              return {
                ...acc,
                current_balance_cents: nextBal,
                updated_at: now,
              };
            }
            if (
              newTx.kind === 'transfer' &&
              newTx.transfer_target_account_id &&
              acc.id === newTx.transfer_target_account_id
            ) {
              const nextBal = acc.current_balance_cents + newTx.amount_cents;
              if (isSupabaseConfigured && state.profile.id) {
                void supabase
                  .from('accounts')
                  .update({ current_balance_cents: nextBal, updated_at: now })
                  .eq('id', acc.id);
              }
              return {
                ...acc,
                current_balance_cents: nextBal,
                updated_at: now,
              };
            }
            return acc;
          });

          return {
            transactions: [newTx, ...state.transactions],
            accounts: updatedAccounts,
          };
        });

        if (isSupabaseConfigured && get().profile.id) {
          void supabase.from('transactions').insert(newTx);
        }

        return newTx;
      },

      updateTransaction: (id, patch) => {
        const now = new Date().toISOString();
        set((state) => ({
          transactions: state.transactions.map((tx) =>
            tx.id === id
              ? {
                  ...tx,
                  ...patch,
                  normalized_merchant: patch.merchant_name
                    ? normalizeMerchantName(patch.merchant_name)
                    : tx.normalized_merchant,
                  updated_at: now,
                }
              : tx
          ),
        }));
        if (isSupabaseConfigured && get().profile.id) {
          void supabase
            .from('transactions')
            .update({ ...patch, updated_at: now })
            .eq('id', id);
        }
      },

      deleteTransaction: (id) => {
        set((state) => ({
          transactions: state.transactions.filter((tx) => tx.id !== id),
        }));
        if (isSupabaseConfigured && get().profile.id) {
          void supabase.from('transactions').delete().eq('id', id);
        }
      },

      saveMerchantCategoryRule: (merchantName, categoryId) => {
        const norm = normalizeMerchantName(merchantName);
        if (!norm) return;
        const userId = get().profile.id || 'local-user';
        const now = new Date().toISOString();
        const rule: MerchantCategoryRule = {
          id: `rule-${Date.now()}`,
          user_id: userId,
          normalized_merchant: norm,
          category_id: categoryId,
          updated_at: now,
        };
        set((state) => {
          const filtered = state.merchantRules.filter(
            (r) => r.normalized_merchant !== norm
          );
          return {
            merchantRules: [...filtered, rule],
          };
        });
        if (isSupabaseConfigured && get().profile.id) {
          void supabase
            .from('merchant_category_rules')
            .upsert(rule, { onConflict: 'user_id,normalized_merchant' });
        }
      },

      upsertBudget: (categoryId, monthDate, limitCents) => {
        const userId = get().profile.id || 'local-user';
        const now = new Date().toISOString();
        set((state) => {
          const existingIdx = state.budgets.findIndex(
            (b) => b.category_id === categoryId && b.month_date === monthDate
          );
          if (existingIdx > -1) {
            const next = [...state.budgets];
            next[existingIdx] = {
              ...next[existingIdx],
              limit_cents: limitCents,
              updated_at: now,
            };
            return { budgets: next };
          }
          const newBudget: Budget = {
            id: `bud-${Date.now()}`,
            user_id: userId,
            category_id: categoryId,
            month_date: monthDate,
            limit_cents: limitCents,
            alert_80_sent_at: null,
            alert_100_sent_at: null,
            created_at: now,
            updated_at: now,
          };
          return {
            budgets: [...state.budgets, newBudget],
          };
        });
        if (isSupabaseConfigured && get().profile.id) {
          void supabase.from('budgets').upsert(
            {
              user_id: userId,
              category_id: categoryId,
              month_date: monthDate,
              limit_cents: limitCents,
              updated_at: now,
            },
            { onConflict: 'user_id,category_id,month_date' }
          );
        }
      },

      setActiveScanDraft: (draft) => set({ activeScanDraft: draft }),

      setStatementDrafts: (accountId, rows) =>
        set({
          activeStatementAccountId: accountId,
          activeStatementDrafts: rows,
        }),

      toggleStatementDraftRow: (rowId) =>
        set((state) => ({
          activeStatementDrafts: state.activeStatementDrafts.map((r) =>
            r.rowId === rowId ? { ...r, selected: !r.selected } : r
          ),
        })),

      updateStatementDraftRow: (rowId, patch) =>
        set((state) => ({
          activeStatementDrafts: state.activeStatementDrafts.map((r) =>
            r.rowId === rowId ? { ...r, ...patch } : r
          ),
        })),

      commitSelectedStatementDrafts: () => {
        const {
          activeStatementDrafts,
          activeStatementAccountId,
          accounts,
          addTransaction,
        } = get();
        const accountId =
          activeStatementAccountId || accounts[0]?.id || 'acc-checking';
        const selectedRows = activeStatementDrafts.filter((r) => r.selected);

        for (const row of selectedRows) {
          addTransaction({
            account_id: accountId,
            category_id: row.categoryId,
            document_id: null,
            statement_import_id: `stmt-${Date.now()}`,
            kind: row.isSelfTransfer ? 'transfer' : row.kind,
            amount_cents: Math.abs(row.amountCents),
            tax_cents: 0,
            currency: get().profile.default_currency,
            merchant_name: row.merchantName,
            description: row.description,
            transaction_date: row.transactionDate,
            transfer_peer_tx_id: null,
            transfer_target_account_id: row.transferTargetAccountId,
            field_confidences: {
              merchant: row.confidence,
              amount: row.confidence,
              date: 0.99,
              uncertain_fields: row.isUncertainAmount ? ['amount'] : [],
            },
            is_reviewed: true,
            external_tx_id: null,
          });
        }

        set({ activeStatementDrafts: [] });
        return selectedRows.length;
      },
    }),
    {
      name: 'mango-production-vault-v1',
      storage: createJSONStorage(() => safeStorage),
      partialize: (state) => ({
        isAuthenticated: state.isAuthenticated,
        profile: state.profile,
        accounts: state.accounts,
        categories: state.categories,
        transactions: state.transactions,
        budgets: state.budgets,
        documents: state.documents,
        merchantRules: state.merchantRules,
      }),
    }
  )
);
