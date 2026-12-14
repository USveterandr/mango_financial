import React, { Component, Suspense, lazy, useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { MangoLogo } from './components/MangoLogo';
import { useAuth, isSupabaseConfigured } from './lib/supabase-auth';
import { isIOSApp } from './lib/native-auth';
import { APPLE_MANAGE_SUBSCRIPTIONS_URL, storeProductId, storePrices, buyPlanInStore, initStorePurchases, resetStorePurchases, restoreStorePurchases, storeBilling } from './lib/iap';
import { translations, Language } from './translations';
import { getPlanConfig, canUseFeature, PLAN_PRICES } from './config/plans';
import { getProfessionConfig } from './config/professions';
import { detectDeviceCurrency, detectDeviceCountry, getCountryInfo, setPreferredLocale, getCurrencySymbol, formatCurrencyValue } from './config/currency';
import { AppPreferences, type AppPreferencesValue, type NumberFormatMode } from './components/settings/AppPreferences';
import * as db from './lib/db';
import { findDuplicate } from './lib/duplicates';
import { localTodayISO, toLocalNoonISO, toDateKey, formatTxDate, parseLocalDate } from './lib/date';
import { downloadCsv } from './lib/csv';
import { supabase } from './lib/supabase-auth';
import { aiGenerate, aiGenerateMultimodal, aiOpenRouter, apiGet, apiPost } from './lib/api';
import { isNativeAndroid, purchaseWithGooglePlay, restoreGooglePlayPurchases, openGooglePlaySubscriptions } from './lib/play-billing';
import { prepareReceiptImage, receiptScanErrorMessage } from './lib/receipt-image';
import { parseScanResult } from './lib/receipt-parse';
import { classifyTransaction } from './lib/categorize';
import { referralCodeFor, referralLinkFor, type ReferralStats } from './lib/referral';
import { getReferralMilestone } from './lib/gamification';
import { GamificationPanel } from './features/universal/components/GamificationPanel';
import { FreedomNumberCard } from './features/universal/components/FreedomNumberCard';
import { CashflowProphet } from './features/universal/components/CashflowProphet';
import { RoundUpWidget } from './features/universal/components/RoundUpWidget';
import { RunwayDashboard } from './features/universal/components/RunwayDashboard';
import { TaxVaultCard } from './features/universal/components/TaxVaultCard';
import { DashboardRouter } from './features/universal/components/DashboardRouter';
const FamilyHarmonyHub = lazy(() => import('./features/universal/components/FamilyHarmonyHub').then(m => ({ default: m.FamilyHarmonyHub })));
const TaxReportCenter = lazy(() => import('./features/universal/components/TaxReportCenter').then(m => ({ default: m.TaxReportCenter })));
const SubscriptionsDashboard = lazy(() => import('./features/universal/components/SubscriptionsDashboard').then(m => ({ default: m.SubscriptionsDashboard })));
const ReportsView = lazy(() => import('./features/universal/components/ReportsView').then(m => ({ default: m.ReportsView })));
const AdminPanel = lazy(() => import('./features/universal/components/AdminPanel').then(m => ({ default: m.AdminPanel })));
import { isAdminEmail } from './lib/admin';
import { detectSubscriptions, nextBillingDate, monthlyCost, type DetectedSubscription, type TrackedSubscription } from './lib/subscriptions';
const HelpCenter = lazy(() => import('./components/help/HelpCenter').then(m => ({ default: m.HelpCenter })));
const TutorialWizard = lazy(() => import('./components/onboarding/TutorialWizard').then(m => ({ default: m.TutorialWizard })));
import { ContextualHelp } from './components/ui/ContextualHelp';
import { LuxuryMenu } from './components/ui/LuxuryMenu';
import { InstallAppButton } from './components/InstallAppButton';
import { InstallGate } from './components/InstallGate';
import { Header } from './components/Header';
import { ProfileAvatarUpload } from './components/settings/ProfileAvatarUpload';
const VendorNegotiator = lazy(() => import('./features/entrepreneur/components/VendorNegotiator').then(m => ({ default: m.VendorNegotiator })));
const DepartmentalBuckets = lazy(() => import('./features/enterprise/components/DepartmentalBuckets').then(m => ({ default: m.DepartmentalBuckets })));
const ReceiptScanner = lazy(() => import('./features/enterprise/components/ReceiptScanner').then(m => ({ default: m.ReceiptScanner })));
const FridayFinanceMeeting = lazy(() => import('./features/family/components/FridayFinanceMeeting').then(m => ({ default: m.FridayFinanceMeeting })));
const WelcomeOnboarding = lazy(() => import('./components/onboarding/WelcomeOnboarding').then(m => ({ default: m.WelcomeOnboarding })));
import type { OnboardingData } from './components/onboarding/WelcomeOnboarding';
const TaxCalculator = lazy(() => import('./features/universal/components/TaxCalculator').then(m => ({ default: m.TaxCalculator })));
const Generator1099 = lazy(() => import('./features/universal/components/Generator1099').then(m => ({ default: m.Generator1099 })));
const AuditPrep = lazy(() => import('./features/universal/components/AuditPrep').then(m => ({ default: m.AuditPrep })));
const MoneyToolsHub = lazy(() => import('./features/money-tools/MoneyToolsHub').then(m => ({ default: m.MoneyToolsHub })));
import { SpendingPulseCard } from './features/insights/SpendingPulseCard';
import { SavingsGoalsCard } from './features/insights/SavingsGoalsCard';
import { crossedBudgetThreshold } from './features/insights/insightsMath';
import { loadNotificationPrefs, saveNotificationPrefs, type NotificationPrefs } from './features/insights/notificationPrefs';
import { HealthAndWealthStrip } from './features/wealth/HealthAndWealthStrip';
import { loadNetWorthItems } from './features/wealth/netWorthStore';
import { resetAllData } from './features/wealth/reports';
import type { NetWorthItem } from './features/wealth/wealthMath';
import { getUsdRates } from './lib/fxRates';
import { supabase as supabaseClient } from './lib/supabase-auth';
const WealthHub = lazy(() => import('./features/wealth/WealthHub').then(m => ({ default: m.WealthHub })));
const PlanHub = lazy(() => import('./features/wealth/PlanHub').then(m => ({ default: m.PlanHub })));

// Plan order for features from the Financial Operating System spec:
// 0 free, 1 Solo/Early Bird, 2 Family, 3 Startup, 4 Enterprise.
const PLAN_RANK: Record<string, number> = { free: 0, 'early-bird': 1, solo: 1, family: 2, startup: 3, enterprise: 4 };


import { 
  Plus, 
  Wallet, 
  TrendingUp, 
  PieChart, 
  ArrowUpRight, 
  ArrowDownLeft,
  Loader2,
  Sparkles,
  Trash2,
  ChevronRight,
  Calendar,
  PiggyBank,
  Pencil,
  X,
  Settings,
  Tag,
  Camera,
  CreditCard,
  Palette,
  CheckCircle2,
  Filter,
  CalendarRange,
  LogOut,
  MessageSquare,
  Send,
  Briefcase,
  Leaf,
  Cpu,
  Stethoscope,
  User as UserIcon,
  RefreshCw,
  ShieldAlert,
  Menu,
  Users,
  FileText,
  DollarSign,
  HelpCircle,
  Upload,
  File,
  Sun,
  Moon,
  Monitor,
  Flame,
  AlertTriangle,
  BarChart3,
  Download
} from 'lucide-react';
import { TransactionList } from './TransactionList';
const EmployeesTab = lazy(() => import('./components/BusinessFeatures').then(m => ({ default: m.EmployeesTab })));
const InvoicesTab = lazy(() => import('./components/BusinessFeatures').then(m => ({ default: m.InvoicesTab })));
const PayrollTab = lazy(() => import('./components/BusinessFeatures').then(m => ({ default: m.PayrollTab })));
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';


function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

import type { Transaction, Category, UserProfile, Goal, MonthlySummary, PaymentMethod } from './types';
export type { Transaction, Category, UserProfile, Goal, MonthlySummary, PaymentMethod };
interface Message {
  role: 'user' | 'model';
  text: string;
}

const THEMES: Record<string, { primary: string, hover: string, shadow: string, border: string, bg: string, text: string, hex: string, icon: any }> = {
  creative: { primary: 'bg-violet-600', hover: 'hover:bg-violet-700', shadow: 'shadow-violet-600/20', border: 'border-violet-200', bg: 'bg-violet-50', text: 'text-violet-600', hex: '#7C3AED', icon: Palette },
  corporate: { primary: 'bg-blue-600', hover: 'hover:bg-blue-700', shadow: 'shadow-blue-600/20', border: 'border-blue-200', bg: 'bg-blue-50', text: 'text-blue-600', hex: '#2563EB', icon: Briefcase },
  eco: { primary: 'bg-emerald-600', hover: 'hover:bg-emerald-700', shadow: 'shadow-emerald-600/20', border: 'border-emerald-200', bg: 'bg-emerald-50', text: 'text-emerald-600', hex: '#059669', icon: Leaf },
  tech: { primary: 'bg-cyan-600', hover: 'hover:bg-cyan-700', shadow: 'shadow-cyan-600/20', border: 'border-cyan-200', bg: 'bg-cyan-50', text: 'text-cyan-600', hex: '#0891B2', icon: Cpu },
  medical: { primary: 'bg-rose-600', hover: 'hover:bg-rose-700', shadow: 'shadow-rose-600/20', border: 'border-rose-200', bg: 'bg-rose-50', text: 'text-rose-600', hex: '#E11D48', icon: Stethoscope },
};


class ErrorBoundary extends React.Component<any, any> {
  state: any;
  props: any;
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-rose-50 p-4">
          <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full border border-rose-100">
            <h2 className="text-2xl font-bold text-rose-600 mb-4">Something went wrong</h2>
            <p className="text-gray-600 mb-6">The application encountered an unexpected error. Please try refreshing the page.</p>
            <pre className="bg-rose-50 p-4 rounded-lg text-xs text-rose-800 overflow-auto max-h-40 mb-6">
              {this.state.error?.message}
            </pre>
            <button 
              onClick={() => window.location.reload()}
              className="w-full bg-rose-600 text-white py-3 rounded-xl font-bold hover:bg-rose-700 transition-colors"
            >
              Refresh Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// The signed-in user's Stripe subscription, read fresh from Stripe.
export interface SubscriptionInfo {
  hasSubscription: boolean;
  plan: string;
  status?: string;
  trialEndsAt?: string | null;
  currentPeriodEnd?: string | null;
  cancelAtPeriodEnd?: boolean;
}

// Founding-offer status (GET /api/founding-offer-status, public): the
// current offer phase, the requesting user's PERSONAL deadline (their
// trial start + 24h), and Stripe's real redemption counts. Phase is
// 'founding' while the founding offer is the offer (Nov 18 – Dec 6) and
// 'mango12' from Dec 7. MANGO12's status is 'available' on launch day
// (Nov 18, uncapped), 'paused' Nov 19 – Dec 6, 'active' from Dec 7 while
// under the 100 cap, and 'ended' once 100 people have signed up with it.
// claimed is null when the coupon isn't configured or the lookup failed —
// the UI hides that counter instead of showing a number. personalEndsAt
// is null for visitors and users who have not started a trial.
export interface FoundingOfferStatus {
  launched: boolean;
  phase: 'founding' | 'mango12';
  foundingEndsAt: string | null;
  mango12StartsAt: string | null;
  mango12: { status: 'available' | 'paused' | 'active' | 'ended'; claimed: number | null; total: number };
  personalEndsAt: string | null;
  personalStarted: boolean;
  mango5: { claimed: number | null; total: number };
  mango3: { claimed: number | null; total: number };
}

// Offer banner: shows the CURRENT offer for the phase (Isaac, Nov 18).
// Founding phase (Nov 18 – Dec 6): the 24-hour clock is PER USER — it
// starts when they start their free trial and ends 24 hours later. While
// the user's own window is running, show a ticking HH:MM:SS countdown of
// THEIR remaining time, plus Claim buttons (trialing users only) that apply
// MANGO5 / MANGO3 to their existing subscription. A visitor, or a user who
// has not started a trial, sees the offer without a timer and a note that
// the clock starts when they start their free trial. The banner hides the
// moment the user's window passes. The countdown counts to the server's
// personalEndsAt and never resets. MANGO12 phase (from Dec 7): no
// countdown — MANGO12 ends when 100 people have signed up with it, so
// the banner shows the real "X of 100 claimed" count from Stripe.
function FoundingOfferBanner({
  status,
  t,
  isTrialing,
  onClaimed,
}: {
  status: FoundingOfferStatus;
  t: typeof translations.en;
  isTrialing: boolean;
  onClaimed: () => void;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [claiming, setClaiming] = useState<string | null>(null);
  const [claimedCode, setClaimedCode] = useState<string | null>(null);
  const [claimMessage, setClaimMessage] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  // MANGO12 phase (from Dec 7): no countdown — MANGO12 ends when 100
  // people have signed up with it. Show the real count from Stripe; hide
  // the counter when the count is unknown. When all 100 are claimed, say
  // so plainly instead of promoting it.
  if (status.phase === 'mango12') {
    const mango12 = status.mango12 ?? { status: 'active' as const, claimed: null as number | null, total: 100 };
    const ended = mango12.status === 'ended';
    return (
      <div className="mb-6 p-5 rounded-2xl border border-emerald-200 bg-emerald-50">
        <p className="font-bold text-gray-900">{ended ? t.mango12OfferEnded : t.mango12OfferTitle}</p>
        {!ended && (
          <>
            <p className="text-sm text-gray-600 mt-1">{t.mango12OfferBody}</p>
            {mango12.claimed !== null && (
              <p className="text-sm text-gray-600 mt-1">
                {t.mango12OfferClaimed(mango12.claimed, mango12.total)}
              </p>
            )}
          </>
        )}
      </div>
    );
  }
  if (!status.launched) return null;
  const hasPersonalClock = status.personalStarted && status.personalEndsAt;
  let remaining: { hours: number; minutes: number; seconds: number } | null = null;
  if (hasPersonalClock) {
    const ms = new Date(status.personalEndsAt as string).getTime() - nowMs;
    if (ms <= 0) return null; // this user's window has closed
    const totalSeconds = Math.floor(ms / 1000);
    remaining = {
      hours: Math.floor(totalSeconds / 3600),
      minutes: Math.floor((totalSeconds % 3600) / 60),
      seconds: totalSeconds % 60,
    };
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  const counts: Array<{ code: string; claimed: number; total: number }> = [
    { code: 'MANGO5', claimed: status.mango5.claimed, total: status.mango5.total },
    { code: 'MANGO3', claimed: status.mango3.claimed, total: status.mango3.total },
  ].filter((c): c is { code: string; claimed: number; total: number } => c.claimed !== null);

  const claim = async (code: 'MANGO5' | 'MANGO3') => {
    setClaiming(code);
    setClaimMessage(null);
    try {
      const res = await apiPost<{ ok: boolean; promoCode: string; months: number }>('/api/claim-founding-offer', { promoCode: code });
      setClaimedCode(res.promoCode);
      setClaimMessage({ ok: true, text: t.foundingOfferClaimSuccess(res.promoCode, res.months) });
      onClaimed();
    } catch (err) {
      setClaimMessage({ ok: false, text: err instanceof Error ? err.message : t.foundingOfferClaimError });
    } finally {
      setClaiming(null);
    }
  };

  return (
    <div className="mb-6 p-5 rounded-2xl border border-emerald-200 bg-emerald-50">
      {remaining ? (
        <p className="font-bold text-gray-900">{t.foundingOfferTitle} {pad(remaining.hours)}:{pad(remaining.minutes)}:{pad(remaining.seconds)}</p>
      ) : (
        <p className="font-bold text-gray-900">{t.foundingOfferTitleNoTimer}</p>
      )}
      <p className="text-sm text-gray-600 mt-1">{t.foundingOfferBody}</p>
      <p className="text-sm text-gray-600 mt-1">{t.foundingOfferEndsDec6}</p>
      {!remaining && (
        <p className="text-sm text-gray-600 mt-1">{t.foundingOfferStartsWithTrial}</p>
      )}
      {counts.length > 0 && (
        <p className="text-sm text-gray-600 mt-1">
          {counts.map((c) => t.foundingOfferClaimed(c.code, c.claimed, c.total)).join(' · ')}
        </p>
      )}
      {isTrialing && remaining && !claimedCode && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            onClick={() => claim('MANGO5')}
            disabled={claiming !== null}
            className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-bold disabled:opacity-50"
          >
            {claiming === 'MANGO5' ? t.foundingOfferClaiming : t.foundingOfferClaimButton('MANGO5')}
          </button>
          <button
            onClick={() => claim('MANGO3')}
            disabled={claiming !== null}
            className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-bold disabled:opacity-50"
          >
            {claiming === 'MANGO3' ? t.foundingOfferClaiming : t.foundingOfferClaimButton('MANGO3')}
          </button>
        </div>
      )}
      {claimMessage && (
        <p className={`text-sm mt-2 ${claimMessage.ok ? 'text-green-700' : 'text-red-600'}`}>{claimMessage.text}</p>
      )}
    </div>
  );
}

// Whether the orange MANGO12 banner in the pricing modal may show.
// MANGO12 is the offer on launch day (Nov 18, uncapped) and from Dec 7
// (capped at 100), but paused Nov 19 – Dec 6 and gone once 100 people
// have claimed it. When the status has not loaded yet (null), show it —
// the server still enforces the phase at checkout.
function mango12BannerVisible(status: FoundingOfferStatus | null): boolean {
  if (!status || !status.mango12) return true;
  return status.mango12.status === 'available' || status.mango12.status === 'active';
}

// Compact trial countdown ("2d 5h", "5h 12m", "12m"), or null when there is
// no trial running. Ticks with the `now` state in App.
// A row of the Supabase goals table, as the app's Goal shape.
function mapGoalRow(row: any): Goal {
  const target = Number(row.target_amount) || 0;
  const current = Number(row.current_amount) || 0;
  return {
    id: String(row.id),
    name: String(row.name || ''),
    targetAmount: target,
    currentAmount: current,
    target_amount: target,
    current_amount: current,
    deadline: row.deadline || undefined,
    type: 'savings',
  };
}

function trialRemainingText(trialEndsAt: string | null | undefined, nowMs: number): string | null {
  if (!trialEndsAt) return null;
  const ms = new Date(trialEndsAt).getTime() - nowMs;
  if (ms <= 0) return null;
  const totalMinutes = Math.floor(ms / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

// Promo codes: 100% off any plan for 12, 5 or 3 months, once per new
// subscriber. Offer schedule (Isaac, Nov 18): MANGO5 and MANGO3 are the
// founding offer through Dec 6, capped at the first 99 people each.
// MANGO12 is uncapped on launch day (Nov 18), paused Nov 19 – Dec 6, and
// from Dec 7 capped at 100 redemptions. The server enforces the schedule;
// this map only drives the "applied" label.
const PROMO_MONTHS: Record<string, number> = { MANGO12: 12, MANGO5: 5, MANGO3: 3 };

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}

// Shown after the user opens a "reset password" email link.
function SetNewPasswordSheet() {
  const { isPasswordRecovery, updatePassword } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  if (!isPasswordRecovery) return null;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) return setError('Use at least 6 characters.');
    if (password !== confirm) return setError("The two passwords don't match.");
    setIsSaving(true);
    try {
      await updatePassword(password);
    } catch (err: any) {
      setError(err?.message || "Couldn't save your new password. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="new-password-title">
      <div className="absolute inset-0 bg-black/40" />
      <form
        onSubmit={save}
        className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl space-y-4"
        style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <h3 id="new-password-title" className="text-lg font-bold text-gray-900 dark:text-white">Choose a new password</h3>
        <input
          type="password"
          autoComplete="new-password"
          placeholder="New password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 dark:text-white"
          required
          minLength={6}
        />
        <input
          type="password"
          autoComplete="new-password"
          placeholder="Type it again"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 dark:text-white"
          required
          minLength={6}
        />
        {error && <p className="text-sm text-rose-600" role="alert">{error}</p>}
        <button
          type="submit"
          disabled={isSaving}
          className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl disabled:opacity-50"
        >
          {isSaving ? 'Saving...' : 'Save new password'}
        </button>
      </form>
    </div>
  );
}

function AuthModal() {
  const { signIn, signUp, signInWithGoogle, signInWithApple, sendPasswordReset, authError, clearAuthError } = useAuth();
  // The App Store requires Sign in with Apple next to Google in the iPhone app.
  // On the web it shows once Apple is set up in Supabase (VITE_ENABLE_APPLE_SIGNIN=true).
  const showAppleSignIn = isIOSApp() || import.meta.env.VITE_ENABLE_APPLE_SIGNIN === 'true';
  const [mode, setMode] = useState<'signIn' | 'signUp' | 'reset'>('signIn');
  const isSignUp = mode === 'signUp';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  // Good news (check your email), shown in green rather than as an error.
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (authError) {
      setError(authError);
      clearAuthError();
    }
  }, [authError, clearAuthError]);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setIsLoading(true);
    try {
      if (mode === 'reset') {
        await sendPasswordReset(email);
        setNotice('If that email has a Mango account, a link to choose a new password is on its way.');
      } else if (isSignUp) {
        await signUp(email, password);
        setNotice('Check your email for a confirmation link.');
      } else {
        await signIn(email, password);
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setIsLoading(true);
    try {
      await signInWithGoogle();
      // On the web the page has already left for Google; in the app we're back.
      setIsLoading(false);
    } catch (err: any) {
      setError(err.message || 'Google sign in failed');
      setIsLoading(false);
    }
  };

  const handleAppleSignIn = async () => {
    setError('');
    setIsLoading(true);
    try {
      await signInWithApple();
      setIsLoading(false);
    } catch (err: any) {
      setError(err.message || 'Apple sign in failed');
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-gray-100 dark:border-slate-800 p-6">
      <h2 className="text-xl font-bold mb-4 text-center text-gray-900 dark:text-white">
        {mode === 'reset' ? 'Reset Password' : isSignUp ? 'Create Account' : 'Sign In'}
      </h2>

      {!isSupabaseConfigured && (
        <div className="mb-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs" role="alert">
          Sign-in is not configured in this build. Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to <code>.env</code> (or your host build settings) and rebuild.
        </div>
      )}

      {mode !== 'reset' && (<>
      {showAppleSignIn && (
      <button
        type="button"
        onClick={handleAppleSignIn}
        disabled={isLoading}
        className="w-full min-h-[44px] flex items-center justify-center gap-2 bg-black text-white dark:bg-white dark:text-black py-2.5 rounded-xl font-medium hover:opacity-90 disabled:opacity-50 mb-3 transition-opacity"
      >
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M16.365 1.43c0 1.14-.467 2.23-1.21 3.03-.79.86-2.08 1.52-3.12 1.43-.13-1.1.42-2.27 1.15-3.04.81-.87 2.2-1.5 3.18-1.42zM20.5 17.2c-.55 1.28-.82 1.85-1.53 2.98-.99 1.58-2.39 3.55-4.12 3.56-1.54.02-1.93-1-4.02-.99-2.09.01-2.52 1.01-4.06.99-1.73-.02-3.05-1.79-4.04-3.37C-.04 15.98-.33 10.82 1.47 8.09c1.28-1.94 3.3-3.08 5.2-3.08 1.93 0 3.15 1.06 4.75 1.06 1.55 0 2.5-1.06 4.73-1.06 1.69 0 3.48.92 4.75 2.51-4.17 2.29-3.5 8.24-.4 9.68z"/>
        </svg>
        Continue with Apple
      </button>
      )}
      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={isLoading}
        className="w-full min-h-[44px] flex items-center justify-center gap-3 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-700 text-gray-700 dark:text-slate-100 py-2.5 rounded-xl font-medium hover:bg-gray-50 dark:hover:bg-slate-700 disabled:opacity-50 mb-4 transition-colors"
      >
        <svg className="w-5 h-5" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
        </svg>
        Continue with Google
      </button>

      <div className="relative mb-4">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-gray-300 dark:border-slate-700"></div>
        </div>
        <div className="relative flex justify-center text-sm">
          <span className="px-2 bg-white dark:bg-slate-900 text-gray-500 dark:text-slate-400">or</span>
        </div>
      </div>
      </>)}

      {mode === 'reset' && (
        <p className="text-sm text-gray-500 mb-4 text-center">
          Enter your email and we'll send you a link to choose a new password.
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            required
          />
        </div>
        {mode !== 'reset' && (
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-sm font-medium text-gray-700">Password</label>
            {mode === 'signIn' && (
              <button
                type="button"
                onClick={() => { setMode('reset'); setError(''); setNotice(''); }}
                className="text-xs text-emerald-600 font-medium hover:underline"
              >
                Forgot password?
              </button>
            )}
          </div>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            required
            minLength={6}
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
          />
        </div>
        )}
        {error && <p className="text-red-500 text-sm" role="alert">{error}</p>}
        {notice && <p className="text-emerald-700 text-sm" role="status">{notice}</p>}
        <button
          type="submit"
          disabled={isLoading}
          className="w-full bg-emerald-600 text-white py-2 rounded-xl font-medium hover:bg-emerald-700 disabled:opacity-50"
        >
          {isLoading ? 'Please wait...' : mode === 'reset' ? 'Send Reset Link' : isSignUp ? 'Sign Up' : 'Sign In'}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-gray-600">
        {mode === 'signIn' ? "Don't have an account?" : 'Already have an account?'}{' '}
        <button
          type="button"
          onClick={() => { setMode(mode === 'signIn' ? 'signUp' : 'signIn'); setError(''); setNotice(''); }}
          className="text-emerald-600 font-medium hover:underline"
        >
          {mode === 'signIn' ? 'Sign Up' : 'Sign In'}
        </button>
      </p>
    </div>
  );
}

// Country and number style picked in Currency & region, kept on this device.
// (Currency itself is saved to the profile, so it follows the account.)
const REGION_PREFS_KEY = 'mango-region';

function loadRegionPrefs(): { country: string; numberFormat: NumberFormatMode } {
  try {
    const saved = JSON.parse(localStorage.getItem(REGION_PREFS_KEY) || 'null');
    if (saved && typeof saved.country === 'string' && getCountryInfo(saved.country)) {
      return { country: saved.country, numberFormat: saved.numberFormat === 'device' ? 'device' : 'country' };
    }
  } catch { /* storage blocked or bad JSON */ }
  return { country: detectDeviceCountry(), numberFormat: 'device' };
}

function AppContent() {
  const { user, isLoading: isAuthLoading, isCallback, signIn, signUp, signOut } = useAuth();

  const [language, setLanguage] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('mango-language');
      if (saved === 'en' || saved === 'es') return saved;
    } catch { /* storage blocked */ }
    return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('es') ? 'es' : 'en';
  });
  // Country and number style live on this device (see loadRegionPrefs).
  const [country, setCountry] = useState<string>(() => loadRegionPrefs().country);
  const [numberFormat, setNumberFormat] = useState<NumberFormatMode>(() => loadRegionPrefs().numberFormat);
  const [isPreferencesOpen, setIsPreferencesOpen] = useState(false);
  const isAuthReady = !isAuthLoading;
  const [activeTab, setActiveTab] = useState<'dashboard' | 'employees' | 'invoices' | 'payroll'>('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);

  // Set when the user comes back from Stripe Checkout; the plan is saved by
  // Stripe's webhook, which can land a few seconds after the redirect.
  const checkoutReturnRef = useRef(false);

  // Handle Stripe checkout return URLs
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // Referral link (?ref=MANGO-...): remember who sent this user, so the
    // referrer earns their $6 when this user pays their first bill.
    const ref = params.get('ref');
    if (ref) localStorage.setItem('mango_referral', ref);
    const checkoutStatus = params.get('checkout');
    if (checkoutStatus === 'success') {
      checkoutReturnRef.current = true;
      const plan = params.get('plan');
      if (plan) {
        setSubscriptionSuccess(plan);
        setTimeout(() => setSubscriptionSuccess(null), 5000);
      }
      // Clean URL
      window.history.replaceState({}, '', window.location.pathname);
    } else if (checkoutStatus === 'cancel') {
      setLimitWarning('Checkout was cancelled.');
      setTimeout(() => setLimitWarning(null), 5000);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [monthlySummaries, setMonthlySummaries] = useState<MonthlySummary[]>([]);
  const [insight, setInsight] = useState<string>('');
  const [insightStartDate, setInsightStartDate] = useState('');
  const [insightEndDate, setInsightEndDate] = useState('');

  // Multi-currency support - auto-detect from device locale
  const [confirmDialog, setConfirmDialog] = useState<{ message: string; onConfirm: () => void } | null>(null);
  const [currency, setCurrency] = useState<string>(() => detectDeviceCurrency());
  const currencySymbol = getCurrencySymbol(currency);

  const [isGeneratingInsight, setIsGeneratingInsight] = useState(false);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [transactionDate, setTransactionDate] = useState(() => localTodayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [txCurrency, setTxCurrency] = useState<string>(() => detectDeviceCurrency());
  const [selectedCurrencyFilter, setSelectedCurrencyFilter] = useState<string>('ALL');
  const [transactionCategory, setTransactionCategory] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
      const [isPricingModalOpen, setIsPricingModalOpen] = useState(false);
      const [isHelpOpen, setIsHelpOpen] = useState(false);
      const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [subscriptionSuccess, setSubscriptionSuccess] = useState<string | null>(null);
  const [themeUpdateSuccess, setThemeUpdateSuccess] = useState(false);
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false);
  const [limitWarning, setLimitWarning] = useState<string | null>(null);
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'annual'>('monthly');
  // iPhone app: App Store prices by product id, in the shopper's currency.
  const [appStorePrices, setAppStorePrices] = useState<Record<string, string>>({});
  // iPhone bills through Apple (RevenueCat). Android uses Google Play Billing
  // directly (src/lib/play-billing.ts, isNativeAndroid checks below).
  const inAppBilling = storeBilling() === 'apple';
  const [referralCopied, setReferralCopied] = useState(false);
  const [referralStats, setReferralStats] = useState<ReferralStats | null>(null);
  const [foundingOffer, setFoundingOffer] = useState<FoundingOfferStatus | null>(null);
  const [subscriptionInfo, setSubscriptionInfo] = useState<SubscriptionInfo | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // Monthly usage tracking (resets on page load - for real persistence, store in DB)
  const [monthlyUsage, setMonthlyUsage] = useState({
    aiInsights: 0,
    receiptScans: 0,
  });
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  // After Stripe Checkout, re-read the plan until the webhook has saved it.
  useEffect(() => {
    if (!user || !checkoutReturnRef.current) return;
    checkoutReturnRef.current = false;
    let cancelled = false;
    let tries = 0;
    const startPlan = userProfile?.subscription;
    const check = async () => {
      if (cancelled) return;
      tries += 1;
      try {
        const doc = await db.getUserProfile(user.id);
        if (doc?.subscription && doc.subscription !== startPlan) {
          setUserProfile(prev => {
            const next = prev ? { ...prev, subscription: doc.subscription } : prev;
            if (next) localStorage.setItem(`profile_${user.id}`, JSON.stringify(next));
            return next;
          });
          return;
        }
      } catch {
        // Try again below.
      }
      if (tries < 8) setTimeout(check, 3000);
    };
    setTimeout(check, 2000);
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);
  const [promoAvailable, setPromoAvailable] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState('#64748B');
  const [newCategoryBudget, setNewCategoryBudget] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const deletingIdsRef = useRef<Set<string>>(new Set());
  const hasVibratedRef = useRef(false);
  const hasTriggeredTutorialRef = useRef(false);
  const hasAutoScannedDocsRef = useRef<string | null>(null);
  const [isDragOverUpload, setIsDragOverUpload] = useState(false);
  const [scanSuccessToast, setScanSuccessToast] = useState<string | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [isAddTransactionModalOpen, setIsAddTransactionModalOpen] = useState(false);
  
  // Feature modal states
  const [activeFeature, setActiveFeature] = useState<string | null>(null);
  const [isVendorNegotiatorOpen, setIsVendorNegotiatorOpen] = useState(false);
  const [isDepartmentalBucketsOpen, setIsDepartmentalBucketsOpen] = useState(false);
  const [isReceiptScannerOpen, setIsReceiptScannerOpen] = useState(false);
  const [isFridayMeetingOpen, setIsFridayMeetingOpen] = useState(false);
  const [isTaxCalculatorOpen, setIsTaxCalculatorOpen] = useState(false);
  const [isMoneyToolsOpen, setIsMoneyToolsOpen] = useState(false);
  const [netWorthItems, setNetWorthItems] = useState<NetWorthItem[]>([]);
  const [fxRates, setFxRates] = useState<Record<string, number> | null>(null);
  const [isWealthOpen, setIsWealthOpen] = useState(false);
  const [planHubTab, setPlanHubTab] = useState<'budgets' | 'calendar' | 'cashflow' | 'report' | null>(null);
  const [activePropelModal, setActivePropelModal] = useState<'taxVault' | 'roundUps' | 'cashflowProphet' | 'familyHub' | null>(null);
  const [is1099GeneratorOpen, setIs1099GeneratorOpen] = useState(false);
  const [isAuditPrepOpen, setIsAuditPrepOpen] = useState(false);
  const [showWelcomeOnboarding, setShowWelcomeOnboarding] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [sortConfig, setSortConfig] = useState<{ key: keyof Transaction; direction: 'asc' | 'desc' }>({ key: 'date', direction: 'desc' });
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Chatbot state
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<Message[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const successAudio = useRef<HTMLAudioElement | null>(null);
  const errorAudio = useRef<HTMLAudioElement | null>(null);
  const [pendingOcrTransactions, setPendingOcrTransactions] = useState<any[]>([]);
  const [isVerifyModalOpen, setIsVerifyModalOpen] = useState(false);
  // A typed-in entry that matches one already saved waits here for "Save anyway".
  const [manualDuplicate, setManualDuplicate] = useState<Transaction | null>(null);
  // Set when Confirm is pressed on scanned items that match saved ones.
  const [ocrDuplicatePrompt, setOcrDuplicatePrompt] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  // The theme choice is kept on this device; 'system' follows the phone or computer setting.
  const [themeMode, setThemeMode] = useState<'light' | 'dark' | 'system'>(() => {
    try {
      const saved = localStorage.getItem('mango-theme');
      return saved === 'light' || saved === 'dark' ? saved : 'system';
    } catch {
      return 'system';
    }
  });
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
  );
  const resolvedTheme: 'light' | 'dark' = themeMode === 'system' ? (systemDark ? 'dark' : 'light') : themeMode;
  // Savings goals, saved in the Supabase goals table.
  const [goals, setGoals] = useState<Goal[]>([]);
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPrefs>(() => loadNotificationPrefs());
  const [budgetAlert, setBudgetAlert] = useState<string | null>(null);

  useEffect(() => {
    if (!budgetAlert) return;
    const id = window.setTimeout(() => setBudgetAlert(null), 6000);
    return () => window.clearTimeout(id);
  }, [budgetAlert]);

  // Presence for the admin dashboard: stamp last_seen_at while the app is open.
  useEffect(() => {
    if (!user || !supabaseClient) return;
    let stopped = false;
    const beat = () => {
      if (stopped || document.visibilityState !== 'visible') return;
      supabaseClient!.from('user_profiles').update({ last_seen_at: new Date().toISOString() }).eq('id', user.id).then(({ error }) => {
        // Before migration 20261213000001 the column doesn't exist; stop trying.
        if (error && /last_seen_at/.test(error.message || '')) stopped = true;
      });
    };
    beat();
    const id = window.setInterval(beat, 2 * 60 * 1000);
    document.addEventListener('visibilitychange', beat);
    return () => {
      stopped = true;
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', beat);
    };
  }, [user]);

  const handleNotificationPrefsChange = (updates: Partial<NotificationPrefs>) => {
    setNotificationPrefs(prev => {
      const next = { ...prev, ...updates };
      saveNotificationPrefs(next);
      return next;
    });
  };

  const handleAddGoal = async (goal: { name: string; targetAmount: number; deadline?: string | null }) => {
    if (!user) return;
    const saved = await db.insertGoal({ user_id: user.id, name: goal.name, target_amount: goal.targetAmount, deadline: goal.deadline || null });
    if (!saved) {
      setLimitWarning(language === 'es' ? 'No se pudo guardar la meta. Inténtalo de nuevo.' : "This goal couldn't be saved. Try again.");
      return;
    }
    setGoals(prev => [...prev, mapGoalRow(saved)]);
  };

  const handleUpdateGoalAmount = async (id: string, currentAmount: number) => {
    const before = goals;
    setGoals(prev => prev.map(g => (g.id === id ? { ...g, currentAmount, current_amount: currentAmount } : g)));
    const saved = await db.updateGoal(id, { current_amount: currentAmount, completed: false });
    if (!saved) {
      setGoals(before);
      setLimitWarning(language === 'es' ? 'No se pudo actualizar la meta.' : "This goal couldn't be updated. Try again.");
    }
  };

  const handleDeleteGoal = async (id: string) => {
    const before = goals;
    setGoals(prev => prev.filter(g => g.id !== id));
    const ok = await db.deleteGoal(id);
    if (!ok) setGoals(before);
  };

  const handleUpdateGoal = async (id: string, updates: Partial<Goal>) => {
    setGoals(prev => prev.map(g => g.id === id ? { ...g, ...updates } : g));
    
    try {
      await db.updateGoal(id, updates); // Ensure this helper exists in your db.ts
    } catch (error) {
      console.error("Failed to persist goal update:", error);
    }
    
    window.navigator.vibrate?.(10);
    (successAudio.current?.cloneNode(true) as HTMLAudioElement).play().catch(() => {});
  };

  useEffect(() => {
    // Preload audio files
    try {
      successAudio.current = new Audio('/sounds/success.mp3');
      errorAudio.current = new Audio('/sounds/error.mp3');
      successAudio.current.load();
      errorAudio.current.load();
    } catch (e) {
      console.log('Audio not available:', e);
    }

    if (isAuthReady && user) {
      fetchData();

      // Refetch data when app returns to foreground (mobile wake-up)
      const handleVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
          fetchData();
        }
      };
      document.addEventListener('visibilitychange', handleVisibilityChange);

      return () => {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      };
    } else if (isAuthReady && !user) {
      setIsFetching(false);
      setTransactions([]);
      setCategories([]);
      setGoals([]);
      setUserProfile(null);
    }
  }, [isAuthReady, user, language]);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages]);

  // Tracked subscriptions: same persistence pattern as transactions —
  // the list lives in state and is written to `subscriptions_${user.id}`
  // in localStorage on every change (see updateSubscriptions).
  const [subscriptions, setSubscriptions] = useState<TrackedSubscription[]>([]);
  const [detectedSubscriptions, setDetectedSubscriptions] = useState<DetectedSubscription[]>([]);
  const [dismissedCandidates, setDismissedCandidates] = useState<string[]>([]);
  const [isDetectingSubs, setIsDetectingSubs] = useState(false);
  const [isSubscriptionsOpen, setIsSubscriptionsOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);

  const updateSubscriptions = (updater: (prev: TrackedSubscription[]) => TrackedSubscription[]) => {
    setSubscriptions(prev => {
      const next = updater(prev);
      if (user) {
        try { localStorage.setItem(`subscriptions_${user.id}`, JSON.stringify(next)); } catch { /* storage blocked */ }
      }
      return next;
    });
  };

  // Local detection over the user's own transactions. The old version called
  // /api/subscriptions/detect, which has no server endpoint — detection now
  // runs on-device from the transactions already loaded (see lib/subscriptions.ts).
  const handleDetectSubscriptions = () => {
    setIsDetectingSubs(true);
    try {
      const found = detectSubscriptions(transactions, { defaultCurrency: currency });
      setDetectedSubscriptions(found.filter(c =>
        !dismissedCandidates.includes(c.key) &&
        !subscriptions.some(s =>
          s.name.toLowerCase() === c.name.toLowerCase() &&
          (s.currency || currency).toUpperCase() === (c.currency || currency).toUpperCase()
        )
      ));
    } catch (error) {
      console.error('Subscription detection failed:', error);
    } finally {
      setIsDetectingSubs(false);
    }
  };

  const handleConfirmCandidate = (candidate: DetectedSubscription) => {
    const subCurr = (candidate.currency || currency || 'USD').toUpperCase();
    const tracked: TrackedSubscription = {
      id: crypto.randomUUID(),
      name: candidate.name,
      amount: candidate.amount,
      currency: subCurr,
      billing_cycle: candidate.frequency,
      next_billing_date: nextBillingDate(candidate.lastChargeDate, candidate.frequency),
      category: candidate.category,
      is_active: true,
    };
    updateSubscriptions(prev => [...prev, tracked]);
    setDetectedSubscriptions(prev => prev.filter(c => c.key !== candidate.key));
    if (user) {
      db.upsertSubscription({ ...tracked, user_id: user.id }).catch(() => {});
    }
  };

  const handleAddManualSubscription = (input: Omit<TrackedSubscription, 'id' | 'is_active'>) => {
    const tracked: TrackedSubscription = {
      ...input,
      id: crypto.randomUUID(),
      currency: (input.currency || currency || 'USD').toUpperCase(),
      is_active: true,
    };
    updateSubscriptions(prev => [tracked, ...prev]);
    if (user) {
      db.upsertSubscription({ ...tracked, user_id: user.id }).catch(() => {});
    }
  };

  const handleDismissCandidate = (candidate: DetectedSubscription) => {
    setDismissedCandidates(prev => [...prev, candidate.key]);
    setDetectedSubscriptions(prev => prev.filter(c => c.key !== candidate.key));
  };

  const handleToggleUnused = (id: string) => {
    let nextVal = false;
    updateSubscriptions(prev => prev.map(s => {
      if (s.id !== id) return s;
      nextVal = !s.is_unused;
      return { ...s, is_unused: nextVal };
    }));
    if (user) {
      db.updateSubscription(id, { is_unused: nextVal }).catch(() => {});
    }
  };

  // Guided cancellation: the user cancels with the merchant; Mango only
  // records it here and tracks the monthly savings.
  const handleMarkCancelled = (id: string) => {
    const cancelledAt = localTodayISO();
    updateSubscriptions(prev => prev.map(s => s.id === id
      ? { ...s, is_active: false, cancelled_at: cancelledAt }
      : s));
    if (user) {
      db.updateSubscription(id, { is_active: false, cancelled_at: cancelledAt }).catch(() => {});
    }
  };

  const handleRemoveSubscription = (id: string) => {
    updateSubscriptions(prev => prev.filter(s => s.id !== id));
    if (user) {
      db.deleteSubscription(id).catch(() => {});
    }
  };

  // Follow the device setting while the theme is 'system'.
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Apply the theme: Tailwind's dark: classes key off the .dark class on <html>.
  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.style.colorScheme = resolvedTheme;
    try {
      if (themeMode === 'system') localStorage.removeItem('mango-theme');
      else localStorage.setItem('mango-theme', themeMode);
    } catch {
      // Private browsing can block storage; the theme still applies for this visit.
    }
  }, [resolvedTheme, themeMode]);

  // A changed entry needs a fresh duplicate check.
  useEffect(() => { setManualDuplicate(null); }, [amount, description, transactionDate]);
  useEffect(() => { setOcrDuplicatePrompt(false); }, [pendingOcrTransactions]);

  const handleSignInPopup = async () => {
    setLoginError(null);
  };

  const handleSignInRedirect = async () => {
    setLoginError(null);
  };

  // The photo shown for the user: the one they chose, else their Google picture.
  const profilePhotoUrl: string | null =
    userProfile?.avatarUrl || user?.user_metadata?.avatar_url || user?.user_metadata?.picture || null;

  const handleAvatarUpdated = useCallback((url: string | null) => {
    setUserProfile(prev => {
      if (!prev) return prev;
      const next = { ...prev, avatarUrl: url };
      if (user) {
        try { localStorage.setItem(`profile_${user.id}`, JSON.stringify(next)); } catch { /* storage full or blocked */ }
      }
      return next;
    });
  }, [user]);

  // Keep the language and region choices for the next visit.
  useEffect(() => {
    try { localStorage.setItem('mango-language', language); } catch { /* storage blocked */ }
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    try { localStorage.setItem(REGION_PREFS_KEY, JSON.stringify({ country, numberFormat })); } catch { /* storage blocked */ }
  }, [country, numberFormat]);

  const handlePreferencesChange = (updates: Partial<AppPreferencesValue>) => {
    if (updates.country !== undefined) setCountry(updates.country);
    if (updates.numberFormat !== undefined) setNumberFormat(updates.numberFormat);
    if (updates.language !== undefined) setLanguage(updates.language);
    if (updates.themeMode !== undefined) setThemeMode(updates.themeMode);
    const profileUpdates: Partial<UserProfile> = {};
    if (updates.currency !== undefined && updates.currency !== currency) {
      setCurrency(updates.currency);
      profileUpdates.currency = updates.currency;
    }
    if (updates.profession !== undefined && updates.profession !== userProfile?.profession) {
      profileUpdates.profession = updates.profession;
    }
    if (Object.keys(profileUpdates).length > 0) {
      updateProfile(profileUpdates);
      if (profileUpdates.profession) {
        applyProfessionBudgetPresets(profileUpdates.profession);
      }
    }
  };

  const handleSignOut = async () => {
    try {
      await resetStorePurchases();
      await signOut();
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  // iPhone app: link App Store purchases to this Mango account and load prices.
  useEffect(() => {
    if (!user || !inAppBilling) return;
    let cancelled = false;
    initStorePurchases(user.id)
      .then(() => storePrices())
      .then((prices) => { if (!cancelled) setAppStorePrices(prices); })
      .catch((err) => console.error('In-app purchase setup failed:', err));
    return () => { cancelled = true; };
  }, [user?.id, inAppBilling]);

  // Re-reads the plan from the server after an App Store purchase or restore.
  const refreshPlanFromServer = async () => {
    if (!user) return;
    const fresh = await db.getUserProfile(user.id);
    if (fresh?.subscription) {
      setUserProfile(prev => prev ? { ...prev, subscription: fresh.subscription, subscriptionStatus: fresh.subscription_status ?? null, billingProvider: fresh.billing_provider ?? null } : prev);
    }
  };

  const handleRestoreApplePurchases = async () => {
    setIsCheckoutLoading(true);
    setLimitWarning(null);
    try {
      await restoreStorePurchases();
      await refreshPlanFromServer();
    } catch (error: any) {
      console.error('Restore purchases error:', error);
      setLimitWarning(error?.message || t.checkoutFailed);
    } finally {
      setIsCheckoutLoading(false);
    }
  };

  const fetchData = async () => {
    if (!user) return;
    
    // Load from localStorage first for instant UI without blocking skeletons
    let hasCachedData = false;
    try {
      const localTxs = localStorage.getItem(`transactions_${user.id}`);
      const localCats = localStorage.getItem(`categories_${user.id}`);
      const localProfile = localStorage.getItem(`profile_${user.id}`);

      if (localTxs) {
        const parsed = JSON.parse(localTxs);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter((t: any) => !deletingIdsRef.current.has(t.id));
          setTransactions(filtered);
          hasCachedData = true;
        }
      }
      if (localCats) {
        const parsedCats = JSON.parse(localCats);
        if (Array.isArray(parsedCats) && parsedCats.length > 0) {
          setCategories(parsedCats);
          hasCachedData = true;
        }
      }
      const localSubs = localStorage.getItem(`subscriptions_${user.id}`);
      if (localSubs) setSubscriptions(JSON.parse(localSubs));
      if (localProfile) {
        const parsedProfile = JSON.parse(localProfile);
        setUserProfile(parsedProfile);
        if (parsedProfile.currency) setCurrency(parsedProfile.currency);
      }
    } catch (e) {
      console.warn('Failed to parse cached data from localStorage, will refetch from server.');
    }

    if (!hasCachedData) setIsFetching(true);

    try {
      // Fetch profile, categories, and transactions in parallel for faster startup
      const [profileDoc, cats, initialTxData, remoteSubs, goalRows] = await Promise.all([
        db.getUserProfile(user.id),
        db.getCategories(user.id),
        db.getTransactions(user.id),
        db.getSubscriptions(user.id),
        db.getGoals(user.id),
      ]);
      setGoals(goalRows.map(mapGoalRow));
      loadNetWorthItems(user.id).then(setNetWorthItems).catch(err => console.error('Net worth load failed', err));
      getUsdRates().then(r => setFxRates(r?.rates ?? null));

      if (Array.isArray(remoteSubs)) {
        try {
          const cachedSubs: TrackedSubscription[] = JSON.parse(localStorage.getItem(`subscriptions_${user.id}`) || '[]');
          const remoteIds = new Set(remoteSubs.map((s: any) => s.id));
          const unsavedSubs = Array.isArray(cachedSubs) ? cachedSubs.filter(s => s?.id && !remoteIds.has(s.id)) : [];
          if (unsavedSubs.length > 0) {
            await Promise.all(unsavedSubs.map(s => db.upsertSubscription({ ...s, user_id: user.id })));
          }
          const mergedSubs: TrackedSubscription[] = [
            ...unsavedSubs,
            ...remoteSubs.map((s: any) => ({
              id: s.id,
              name: s.name,
              amount: Number(s.amount),
              currency: s.currency || 'USD',
              billing_cycle: s.billing_cycle,
              next_billing_date: s.next_billing_date,
              category: s.category || 'Other',
              is_active: Boolean(s.is_active),
              is_unused: Boolean(s.is_unused),
              cancelled_at: s.cancelled_at || null,
            })),
          ];
          setSubscriptions(mergedSubs);
          localStorage.setItem(`subscriptions_${user.id}`, JSON.stringify(mergedSubs));
        } catch {
          // ignore cache parse errors
        }
      }

      // 1. User Profile
      let resolvedSubscription = 'free';
      if (profileDoc) {
        resolvedSubscription = profileDoc.subscription || 'free';
        const profile = {
          profession: profileDoc.profession,
          subscription: profileDoc.subscription,
          isEarlyBird: profileDoc.is_early_bird,
          currency: profileDoc.currency || detectDeviceCurrency(),
          uid: profileDoc.id,
          tutorialCompleted: profileDoc.tutorial_completed || false,
          autoInvest: profileDoc.auto_invest || false,
          avatarUrl: profileDoc.avatar_url || null,
          xp: profileDoc.xp || 0,
          billingProvider: profileDoc.billing_provider || null
        };
        setUserProfile(profile);
        if (profileDoc.currency) setCurrency(profileDoc.currency);
        localStorage.setItem(`profile_${user.id}`, JSON.stringify(profile));
        
        // Check localStorage for tutorial completion (fallback if DB column doesn't exist)
        const tutorialDismissed = localStorage.getItem(`tutorial_completed_${user.id}`);
        if (!profile.tutorialCompleted && tutorialDismissed !== 'true' && !hasTriggeredTutorialRef.current) {
          hasTriggeredTutorialRef.current = true;
          setIsTutorialOpen(true);
        }
      } else {
        const detectedCurrency = detectDeviceCurrency();
        await db.createUserProfile({
          id: user.id,
          profession: 'eco',
          subscription: 'free',
          is_early_bird: false,
          currency: detectedCurrency
        });
        const profile = {
          profession: 'eco',
          subscription: 'free',
          isEarlyBird: false,
          currency: detectedCurrency,
          uid: user.id,
          tutorialCompleted: false,
          autoInvest: false,
          avatarUrl: null,
          xp: 0
        };
        setUserProfile(profile);
        localStorage.setItem(`profile_${user.id}`, JSON.stringify(profile));

        // Show WelcomeOnboarding (role/profession, currency, goal) on first-time signup
        const onboardingDone = localStorage.getItem(`onboarding_completed_${user.id}`);
        if (onboardingDone !== 'true') {
          setShowWelcomeOnboarding(true);
        } else {
          const tutorialDismissed = localStorage.getItem(`tutorial_completed_${user.id}`);
          if (tutorialDismissed !== 'true' && !hasTriggeredTutorialRef.current) {
            hasTriggeredTutorialRef.current = true;
            setIsTutorialOpen(true);
          }
        }
      }

      // 2. Categories
      let formattedCats: Category[];
      if (!cats || cats.length === 0) {
        const defaults = [
          { name: 'Food', color: '#10B981', budget: 500, user_id: user.id, id: crypto.randomUUID() },
          { name: 'Transport', color: '#3B82F6', budget: 200, user_id: user.id, id: crypto.randomUUID() },
          { name: 'Utilities', color: '#F59E0B', budget: 300, user_id: user.id, id: crypto.randomUUID() },
          { name: 'Entertainment', color: '#8B5CF6', budget: 150, user_id: user.id, id: crypto.randomUUID() },
          { name: 'Income', color: '#10B981', budget: 0, user_id: user.id, id: crypto.randomUUID() },
          { name: 'Other', color: '#64748B', budget: 100, user_id: user.id, id: crypto.randomUUID() },
        ];
        await Promise.all(defaults.map(cat => db.insertCategory(cat)));
        formattedCats = defaults.map(c => ({ id: c.id, name: c.name, color: c.color, budget: c.budget }));
      } else {
        const seenCatNames = new Set<string>();
        formattedCats = cats
          .map((c: any) => ({ id: c.id, name: c.name, color: c.color, budget: c.budget }))
          .filter((c: Category) => {
            const key = c.name.trim().toLowerCase();
            if (seenCatNames.has(key)) return false;
            seenCatNames.add(key);
            return true;
          });
      }
      setCategories(formattedCats);
      localStorage.setItem(`categories_${user.id}`, JSON.stringify(formattedCats));

      // 3. Transactions
      let txData = initialTxData;

      // Expenses kept only on this device (an earlier save failed) are uploaded
      // in one batch instead of being wiped when the cache is refreshed.
      try {
        const cachedTxs = JSON.parse(localStorage.getItem(`transactions_${user.id}`) || '[]');
        const savedIds = new Set(txData.map((doc: any) => doc.id));
        const unsaved = Array.isArray(cachedTxs)
          ? cachedTxs.filter((tx: any) =>
              tx?.id && !savedIds.has(tx.id) && !deletingIdsRef.current.has(tx.id) &&
              typeof tx.amount === 'number' && tx.description && tx.category)
          : [];
        if (unsaved.length > 0) {
          try {
            const inserted = await db.insertTransactions(
              unsaved.map((tx: any) => ({
                id: tx.id,
                amount: tx.amount,
                description: tx.description,
                category: tx.category,
                date: tx.date || new Date().toISOString(),
                payment_method: tx.paymentMethod || tx.payment_method || 'cash',
                user_id: user.id,
                ...(tx.currency ? { currency: tx.currency } : {}),
              }))
            );
            if (inserted.length > 0) {
              txData = [...inserted, ...txData];
            }
          } catch (uploadError) {
            console.error('Could not upload locally saved transactions:', uploadError);
            txData = [...unsaved, ...txData];
          }
        }
      } catch (syncError) {
        console.warn('Could not check for unsaved transactions:', syncError);
      }

      const txs: Transaction[] = txData
        .filter((doc: any) => !deletingIdsRef.current.has(doc.id))
        .map((doc: any) => ({
          id: doc.id,
          amount: doc.amount,
          description: doc.description,
          category: doc.category,
          date: doc.date,
          paymentMethod: (doc.payment_method || doc.paymentMethod || 'cash') as PaymentMethod,
          ...(doc.currency ? { currency: doc.currency } : {}),
        }));
      setTransactions(txs);
      localStorage.setItem(`transactions_${user.id}`, JSON.stringify(txs));
      
      setInsight(translations[language].selectDateRange);
      setPromoAvailable(true);

      // Background auto-scan of previously uploaded unscanned documents for paid tiers
      if (resolvedSubscription !== 'free') {
        autoScanUnprocessedStoredDocs(user.id, formattedCats, txs).catch(err =>
          console.warn('Background stored document auto-scan error:', err)
        );
      }
    } catch (error) {
      console.error('Error in fetchData:', error);
    } finally {
      setIsFetching(false);
    }
  };

  const generateAIInsights = async (txData: Transaction[], start?: string, end?: string) => {
    // Guard: Prevent automatic insights if dates are missing
    if (!start || !end) {
      setInsight(translations[language].selectDateRange);
      return;
    }

    // Feature gating: check AI insights limit
    const insightCheck = canUseFeature(userProfile?.subscription || 'free', 'aiInsights', monthlyUsage.aiInsights);
    if (!insightCheck.allowed) {
      setInsight(t.limitReached('AI insights', insightCheck.limit!));
      setLimitWarning(t.limitReached('AI insights', insightCheck.limit!));
      return;
    }

    let filteredTx = txData;
    const dateRangeStr = `between ${start} and ${end}`;

    filteredTx = txData.filter(tx => {
      const key = toDateKey(tx.date);
      return Boolean(key) && key >= start && key <= end;
    });

    if (!filteredTx || filteredTx.length === 0) {
      setInsight(translations[language].aiInsightPlaceholder);
      return;
    }

    setIsGeneratingInsight(true);
    try {
      const txSummary = filteredTx.slice(0, 30).map(t => `${t.description?.substring(0, 30)}:${formatCurrency(t.amount)}:${t.category?.substring(0, 15)}`).join("|");
      const prompt = translations[language].aiInsightPrompt(txSummary, dateRangeStr);
      
      const profConfig = getProfessionConfig(userProfile?.profession);
      const advisorSystem = `You are a financial advisor for a ${profConfig.labelEn} user. ${profConfig.aiFocus} Provide concise, actionable insights.`;
      let insightText = '';
      try {
        insightText = await aiGenerate(prompt, advisorSystem);
      } catch (geminiError) {
        console.warn('Gemini failed, trying OpenRouter fallback...');
        insightText = await aiOpenRouter(prompt, advisorSystem);
      }
      
      setInsight(insightText || translations[language].aiInsightEmpty);
      // Track usage for feature gating
      setMonthlyUsage(prev => ({ ...prev, aiInsights: prev.aiInsights + 1 }));
    } catch (error) {
      console.error('Error generating AI insights:', error);
      setInsight(translations[language].aiInsightError);
    } finally {
      setIsGeneratingInsight(false);
    }
  };

  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (!user) return;
    try {
      const updatePayload: any = {};
      if (updates.profession !== undefined) updatePayload.profession = updates.profession;
      if (updates.isEarlyBird !== undefined) updatePayload.is_early_bird = updates.isEarlyBird;
      if (updates.currency !== undefined) updatePayload.currency = updates.currency;
      if (updates.xp !== undefined) updatePayload.xp = updates.xp;
      
      await db.updateUserProfile(user.id, updatePayload);
      setUserProfile(prev => prev ? { ...prev, ...updates } : null);
      if (updates.currency !== undefined) {
        setCurrency(updates.currency);
      }
      if (updates.profession) {
        setThemeUpdateSuccess(true);
        setTimeout(() => setThemeUpdateSuccess(false), 2000);
      }
    } catch (error) {
      console.error('Error updating profile:', error);
    }
  };

  const applyProfessionBudgetPresets = async (profId: string, syncExistingBudgets = false) => {
    if (!user) return;
    const presets = getProfessionConfig(profId).categories;
    const existingNames = new Set(categories.map((c) => c.name.trim().toLowerCase()));
    const toAdd = presets
      .filter((p) => !existingNames.has(p.name.trim().toLowerCase()))
      .map((p) => ({ id: crypto.randomUUID(), name: p.name, color: p.color, budget: p.budget }));

    const presetMap = new Map(presets.map((p) => [p.name.trim().toLowerCase(), p]));
    const toUpdate = syncExistingBudgets
      ? categories.filter((c) => {
          const p = presetMap.get(c.name.trim().toLowerCase());
          return p && p.budget > 0 && c.budget !== p.budget;
        })
      : [];

    if (toAdd.length === 0 && toUpdate.length === 0) return;

    setCategories((prev) => {
      const updated = prev
        .map((c) => {
          if (!syncExistingBudgets) return c;
          const p = presetMap.get(c.name.trim().toLowerCase());
          return p && p.budget > 0 ? { ...c, budget: p.budget } : c;
        })
        .concat(toAdd);
      try { localStorage.setItem(`categories_${user.id}`, JSON.stringify(updated)); } catch { /* storage blocked */ }
      return updated;
    });

    await Promise.all([
      ...toAdd.map((cat) => db.insertCategory({ ...cat, user_id: user.id })),
      ...toUpdate.map((cat) => {
        const p = presetMap.get(cat.name.trim().toLowerCase())!;
        return db.updateCategoryBudget(cat.id, p.budget);
      }),
    ]);
  };

  const handleSelectProfession = async (profId: string) => {
    if (!user) return;
    await updateProfile({ profession: profId });
    await applyProfessionBudgetPresets(profId);
  };

  const handleCompleteOnboarding = async (data: OnboardingData) => {
    setShowWelcomeOnboarding(false);
    if (!user) return;
    localStorage.setItem(`onboarding_completed_${user.id}`, 'true');
    const chosenProf = data.profession || 'eco';
    const chosenCurrency = data.currency || currency;
    await updateProfile({ profession: chosenProf, currency: chosenCurrency });
    await applyProfessionBudgetPresets(chosenProf);
    const tutorialDismissed = localStorage.getItem(`tutorial_completed_${user.id}`);
    if (tutorialDismissed !== 'true' && !hasTriggeredTutorialRef.current) {
      hasTriggeredTutorialRef.current = true;
      setIsTutorialOpen(true);
    }
  };

  const handleToggleAutoInvest = async (newValue: boolean) => {
    if (!user) return;
    // Optimistic update
    setUserProfile(prev => prev ? { ...prev, autoInvest: newValue } : null);
    try {
      await db.updateUserProfile(user.id, { auto_invest: newValue });
    } catch (error) {
      console.error('Failed to update auto-invest preference:', error);
    }
  };

  // Native Android uses Google Play Billing; web uses Stripe Checkout.
  const handleSubscribe = async (planId: string, noCard = false) => {
    if (!user || planId === 'free' || planId === userProfile?.subscription) return;

    setIsCheckoutLoading(true);
    setLimitWarning(null);
    // iPhone app: App Store rules require Apple in-app purchase, not Stripe.
    if (inAppBilling) {
      try {
        const outcome = await buyPlanInStore(planId, billingPeriod);
        if (outcome === 'purchased') await refreshPlanFromServer();
      } catch (error: any) {
        console.error('In-app purchase error:', error);
        setLimitWarning(error?.message || t.checkoutFailed);
      } finally {
        setIsCheckoutLoading(false);
      }
      return;
    }
    try {
      if (isNativeAndroid()) {
        const purchase = await purchaseWithGooglePlay(planId, billingPeriod, user.id);
        const verified = await apiPost<{ ok: boolean; plan: string; status: string }>('/api/google-play/verify', {
          purchaseToken: purchase.purchaseToken,
          productId: purchase.productId,
          orderId: purchase.orderId,
        });
        if (verified.plan) {
          setUserProfile((prev) =>
            prev ? { ...prev, subscription: verified.plan as any } : prev
          );
        }
        setIsPricingModalOpen(false);
        return;
      }

      const referralCode = localStorage.getItem('mango_referral') || undefined;
      const data = await apiPost<{ url?: string }>('/api/create-checkout-session', { planId, noCard, billingPeriod, promoCode: appliedPromo || undefined, referralCode });
      if (data.url) {
        window.location.href = data.url;
      } else {
        setLimitWarning(t.checkoutFailed);
      }
    } catch (error: any) {
      if (error?.code === 'USER_CANCELED' || /cancel/i.test(error?.message || '')) {
        return;
      }
      if (error?.status === 409) {
        // Already subscribed: change plans in Stripe's customer portal instead.
        setIsCheckoutLoading(false);
        await handleManageSubscription();
        return;
      }
      console.error('Checkout error:', error);
      setLimitWarning(error?.message || t.checkoutFailed);
    } finally {
      setIsCheckoutLoading(false);
    }
  };

  // Open Google Play subscriptions on Android or Stripe customer portal on web
  const handleManageSubscription = async () => {
    if (!user) return;
    // iPhone App Store plans are changed or cancelled in Apple's settings.
    if (userProfile?.billingProvider === 'apple') {
      const { Browser } = await import('@capacitor/browser');
      await Browser.open({ url: APPLE_MANAGE_SUBSCRIPTIONS_URL });
      return;
    }
    // Google Play plans (Android app, or bought there earlier) are managed in Play.
    if (isNativeAndroid() || userProfile?.billingProvider === 'google') {
      openGooglePlaySubscriptions();
      return;
    }
    setIsCheckoutLoading(true);
    try {
      const data = await apiPost<{ url?: string }>('/api/create-portal-session', {});
      if (data.url) {
        window.location.href = data.url;
      } else {
        setLimitWarning(t.checkoutFailed);
      }
    } catch (error: any) {
      console.error('Portal error:', error);
      window.navigator.vibrate?.([100, 50, 100]);
      setLimitWarning(error?.message || t.checkoutFailed);
    } finally {
      setIsCheckoutLoading(false);
    }
  };

  const handleRestorePurchases = async () => {
    if (!user || !isNativeAndroid()) return;
    setIsCheckoutLoading(true);
    setLimitWarning(null);
    try {
      const purchases = await restoreGooglePlayPurchases();
      if (purchases.length === 0) {
        setLimitWarning(
          language === 'es'
            ? 'No se encontraron suscripciones activas en Google Play para esta cuenta.'
            : 'No active Google Play subscriptions were found for this account.'
        );
        return;
      }
      const verified = await apiPost<{ ok: boolean; plan: string; status: string }>('/api/google-play/verify', {
        purchases,
      });
      if (verified.plan) {
        setUserProfile((prev) =>
          prev ? { ...prev, subscription: verified.plan as any } : prev
        );
        setIsPricingModalOpen(false);
      }
    } catch (error: any) {
      console.error('Restore purchases error:', error);
      setLimitWarning(error?.message || t.checkoutFailed);
    } finally {
      setIsCheckoutLoading(false);
    }
  };

  // Cancel before being charged: the plan ends at the period end, never
  // renews, and a trialing user is never charged. Resume undoes it.
  const handleCancelSubscription = async () => {
    if (!subscriptionInfo?.hasSubscription) return;
    const endDate = subscriptionInfo.currentPeriodEnd || subscriptionInfo.trialEndsAt;
    const endText = endDate
      ? new Date(endDate).toLocaleDateString(language === 'es' ? 'es-ES' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      : '';
    setConfirmDialog({
      message: t.trialCancelConfirm.replace('{date}', endText),
      onConfirm: async () => {
        setConfirmDialog(null);
        setIsCheckoutLoading(true);
        try {
          const data = await apiPost<SubscriptionInfo>('/api/cancel-subscription', {});
          setSubscriptionInfo((prev) => (prev ? { ...prev, status: data.status, cancelAtPeriodEnd: data.cancelAtPeriodEnd, currentPeriodEnd: data.currentPeriodEnd } : prev));
        } catch (error: any) {
          setLimitWarning(error?.message || t.checkoutFailed);
        } finally {
          setIsCheckoutLoading(false);
        }
      },
    });
  };

  const handleResumeSubscription = async () => {
    setIsCheckoutLoading(true);
    try {
      const data = await apiPost<SubscriptionInfo>('/api/cancel-subscription', { resume: true });
      setSubscriptionInfo((prev) => (prev ? { ...prev, status: data.status, cancelAtPeriodEnd: data.cancelAtPeriodEnd, currentPeriodEnd: data.currentPeriodEnd } : prev));
    } catch (error: any) {
      setLimitWarning(error?.message || t.checkoutFailed);
    } finally {
      setIsCheckoutLoading(false);
    }
  };

  const handleAddTransaction = async (
    e?: React.FormEvent,
    options: { allowDuplicate?: boolean } = {}
  ): Promise<boolean> => {
    e?.preventDefault();
    if (!user) return false;
    const parsedAmount = parseFloat(amount);
    if (!description.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0 || !transactionDate || !paymentMethod) {
      setLimitWarning(t.txValidationRequired);
      return false;
    }

    // Ask first when this looks like an entry that's already saved.
    if (!options.allowDuplicate) {
      const match = findDuplicate(
        { amount: parseFloat(amount), description, date: transactionDate || new Date().toISOString() },
        transactions
      );
      if (match) {
        setManualDuplicate(match);
        return false;
      }
    }
    setManualDuplicate(null);

    // Feature gating: check transaction limit. Free plan: 9 new transactions
    // per month (counted by transaction date in the current month). Paid plans
    // keep the total cap.
    const planId = userProfile?.subscription || 'free';
    const currentMonthKey = localTodayISO().slice(0, 7);
    const txCount = planId === 'free'
      ? transactions.filter((tx) => toDateKey(tx.date).startsWith(currentMonthKey)).length
      : transactions.length;
    const txCheck = canUseFeature(planId, 'transactions', txCount);
    if (!txCheck.allowed) {
      setLimitWarning(planId === 'free' ? t.freeTxLimit : t.limitReached('transactions', txCheck.limit!));
      setIsPricingModalOpen(true);
      return false;
    }

    setIsLoading(true);
    try {
      // Instant local merchant-history + bilingual rule classification, with AI fallback
      let category = translations[language].other;

      if (!transactionCategory) {
        const localGuess = classifyTransaction(description, categories, transactions, undefined, translations[language].other);
        category = localGuess.category;
        if (!localGuess.matchedLocally) {
          try {
            const categoryNames = categories.map(c => c.name).join(', ');
            // Never let a slow or missing AI service hold up saving the expense
            const rawAiCategory = await Promise.race([
              aiGenerate(
                translations[language].categorizePrompt(description, amount, categoryNames, currencySymbol)
              ),
              new Promise<string>((_, reject) => setTimeout(() => reject(new Error('AI categorization timed out')), 8000)),
            ]);
            category = classifyTransaction(description, categories, transactions, rawAiCategory, translations[language].other).category;
          } catch (e) {
            console.error('AI Categorization failed', e);
          }
        }
      }

      // Use manually selected category if provided, otherwise use AI categorized one
      const finalCategory = transactionCategory || category;
      const finalDate = toLocalNoonISO(transactionDate);
      const finalCurrency = (txCurrency || currency || 'USD').toUpperCase();

      const newTx: Transaction = {
        id: crypto.randomUUID(),
        amount: parsedAmount,
        description: description.trim(),
        category: finalCategory,
        date: finalDate,
        paymentMethod,
        currency: finalCurrency,
      };

      // Optimistic update
      setTransactions(prev => {
        const updated = [newTx, ...prev];
        localStorage.setItem(`transactions_${user.id}`, JSON.stringify(updated));
        return updated;
      });

      try {
        await db.insertTransaction({
          id: newTx.id,
          amount: newTx.amount,
          description: newTx.description,
          category: newTx.category,
          date: newTx.date,
          payment_method: paymentMethod,
          currency: finalCurrency,
          user_id: user.id
        });
      } catch (saveError) {
        console.error('Error saving transaction:', saveError);
        setTransactions(prev => {
          const updated = prev.filter(t => t.id !== newTx.id);
          localStorage.setItem(`transactions_${user.id}`, JSON.stringify(updated));
          return updated;
        });
        setLimitWarning(
          language === 'es'
            ? 'No se pudo guardar este gasto. Revisa tu conexión e inténtalo de nuevo.'
            : "This expense couldn't be saved. Check your connection and try again."
        );
        return false;
      }

      // Budget alert: tell the person when this expense takes its category past 80% or 100% of this month's budget.
      if (notificationPrefs.budgetAlerts && finalCategory !== 'Income' && finalCategory !== 'Ingresos') {
        const cat = categories.find(c => c.name === finalCategory);
        const txMonth = transactionDate.slice(0, 7);
        if (cat && Number(cat.budget) > 0 && finalCurrency === (currency || 'USD').toUpperCase() && txMonth === localTodayISO().slice(0, 7)) {
          const spentBefore = transactions
            .filter(tx => tx.category === finalCategory && (tx.currency || currency || 'USD').toUpperCase() === finalCurrency && toDateKey(tx.date).slice(0, 7) === txMonth)
            .reduce((sum, tx) => sum + Math.abs(Number(tx.amount) || 0), 0);
          const crossed = crossedBudgetThreshold(spentBefore, parsedAmount, Number(cat.budget));
          if (crossed) {
            setBudgetAlert(
              language === 'es'
                ? crossed === 100
                  ? `Llegaste al límite de ${cat.name} este mes.`
                  : `Ya usaste el 80% del presupuesto de ${cat.name} este mes.`
                : crossed === 100
                  ? `You've reached your ${cat.name} budget for this month.`
                  : `You've used 80% of your ${cat.name} budget this month.`
            );
          }
        }
      }

      // Award XP bounty and trigger confetti for completed Manual Mission quests
      if (description.includes('Manual Mission') && userProfile) {
        await updateProfile({ xp: (userProfile.xp || 0) + 15 });
        import('canvas-confetti').then((mod) => {
          mod.default({
            particleCount: 150,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#10B981', '#06B6D4', '#3B82F6', '#F59E0B']
          });
        }).catch(() => {});
      }

      window.navigator.vibrate?.(10);
      // Play preloaded success sound
      (successAudio.current?.cloneNode(true) as HTMLAudioElement).play().catch(() => {});

      setAmount('');
      setDescription('');
      setTransactionDate(localTodayISO());
      setPaymentMethod('cash');
      setTxCurrency(currency);
      setTransactionCategory('');
      setIsRecurring(false);
      return true;
    } catch (error) {
      console.error('Error adding transaction:', error);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const [uploadedDocuments, setUploadedDocuments] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const runWithConcurrency = async <T,>(
    items: T[],
    limit: number,
    worker: (item: T, index: number) => Promise<void>
  ) => {
    let nextIndex = 0;
    const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (nextIndex < items.length) {
        const current = nextIndex++;
        await worker(items[current], current);
      }
    });
    await Promise.all(workers);
  };

  const markDocsScanned = (uid: string, docIds: string[]) => {
    if (docIds.length === 0) return;
    try {
      const key = `mango_scanned_docs_${uid}`;
      const existing = JSON.parse(localStorage.getItem(key) || '[]');
      const set = new Set<string>(Array.isArray(existing) ? existing : []);
      docIds.forEach(id => set.add(id));
      localStorage.setItem(key, JSON.stringify([...set]));
    } catch { /* storage blocked */ }
  };

  const getScannedDocIds = (uid: string): Set<string> => {
    try {
      const parsed = JSON.parse(localStorage.getItem(`mango_scanned_docs_${uid}`) || '[]');
      return new Set<string>(Array.isArray(parsed) ? parsed : []);
    } catch {
      return new Set<string>();
    }
  };

  const extractEntriesFromPayload = async (
    base64Data: string,
    mimeType: string,
    categoryNames: string
  ) => {
    const text = await aiGenerateMultimodal(
      translations[language].scanPrompt(categoryNames),
      base64Data,
      mimeType
    );
    let entries = parseScanResult(text);
    if (!entries || entries.length === 0) {
      entries = parseScanResult(
        await aiGenerateMultimodal(
          translations[language].scanPromptFallback(categoryNames),
          base64Data,
          mimeType
        )
      );
    }
    return entries;
  };

  const mapEntriesToTransactions = (
    entries: ReturnType<typeof parseScanResult>,
    activeCategories: Category[]
  ): Transaction[] =>
    entries.map((item) => ({
      id: crypto.randomUUID(),
      amount: Math.abs(Number(item.amount)) || 0,
      description: item.description || 'Scanned Item',
      category: classifyTransaction(
        item.description || 'Scanned Item',
        activeCategories,
        transactions,
        item.category,
        translations[language].other
      ).category,
      date: item.date || localTodayISO(),
      paymentMethod: item.paymentMethod || 'cash',
      ...(item.currency ? { currency: item.currency } : { currency }),
    }));

  const persistAutoScannedTransactions = async (
    uid: string,
    scanned: Transaction[],
    existingTxs: Transaction[],
    sourceFileCount: number,
    silent = false
  ) => {
    // Deduplicate against saved transactions and within the scanned batch itself
    const newTxs: Transaction[] = [];
    for (const tx of scanned) {
      if (tx.amount <= 0) continue;
      if (!findDuplicate<Transaction>(tx, existingTxs) && !findDuplicate<Transaction>(tx, newTxs)) {
        newTxs.push(tx);
      }
    }

    if (newTxs.length === 0) {
      if (!silent && scanned.length > 0) {
        setPendingOcrTransactions(scanned);
        setOcrDuplicatePrompt(true);
        setIsVerifyModalOpen(true);
      }
      return;
    }

    // Optimistic state update + localStorage cache
    setTransactions(prev => {
      const merged = [...newTxs, ...prev.filter(p => !newTxs.some(n => n.id === p.id))];
      try { localStorage.setItem(`transactions_${uid}`, JSON.stringify(merged)); } catch { /* storage blocked */ }
      return merged;
    });

    try {
      await db.insertTransactions(
        newTxs.map(tx => ({
          id: tx.id,
          amount: tx.amount,
          description: tx.description,
          category: tx.category,
          date: tx.date,
          payment_method: tx.paymentMethod || 'cash',
          user_id: uid,
          ...(tx.currency ? { currency: tx.currency } : {}),
        }))
      );
    } catch (saveErr) {
      const newIds = new Set(newTxs.map(n => n.id));
      setTransactions(prev => {
        const rolledBack = prev.filter(p => !newIds.has(p.id));
        try { localStorage.setItem(`transactions_${uid}`, JSON.stringify(rolledBack)); } catch { /* storage blocked */ }
        return rolledBack;
      });
      throw saveErr;
    }

    if (userProfile) {
      updateProfile({ xp: (userProfile.xp || 0) + newTxs.length * 10 }).catch(() => {});
    }

    window.navigator.vibrate?.(10);
    (successAudio.current?.cloneNode(true) as HTMLAudioElement | null)?.play().catch(() => {});

    const msg =
      language === 'es'
        ? `Escaneado automático: ${newTxs.length} transacción(es) guardada(s)`
        : sourceFileCount > 1
        ? `Auto-scanned ${sourceFileCount} documents & saved ${newTxs.length} transactions`
        : `Auto-scanned & saved ${newTxs.length} transaction${newTxs.length === 1 ? '' : 's'}`;
    setScanSuccessToast(msg);
    setTimeout(() => setScanSuccessToast(null), 5000);
  };

  const autoScanUnprocessedStoredDocs = async (
    uid: string,
    activeCategories: Category[],
    existingTxs: Transaction[]
  ) => {
    if (hasAutoScannedDocsRef.current === uid) return;
    hasAutoScannedDocsRef.current = uid;

    const docs = await db.getDocuments(uid);
    if (!Array.isArray(docs) || docs.length === 0) return;

    const scannedIds = getScannedDocIds(uid);
    const pendingDocs = docs
      .filter((doc: any) => doc?.id && !scannedIds.has(doc.id) && typeof doc.file_data === 'string' && doc.file_data.startsWith('data:'))
      .slice(0, 12);

    if (pendingDocs.length === 0) return;

    // Mark immediately so repeated renders don't re-scan the same stored documents
    markDocsScanned(uid, pendingDocs.map((d: any) => d.id));

    const categoryNames = activeCategories.map(c => c.name).join(', ');
    const allExtracted: Transaction[] = [];

    setIsScanning(true);
    setOcrProgress(15);
    let completed = 0;
    try {
      await runWithConcurrency(pendingDocs, 3, async (doc: any) => {
        try {
          const commaIdx = doc.file_data.indexOf(',');
          if (commaIdx < 0) return;
          const header = doc.file_data.slice(0, commaIdx);
          const mimeMatch = header.match(/^data:([^;]+);base64/i);
          const mimeType = mimeMatch?.[1] || doc.file_type || 'application/pdf';
          const base64Data = doc.file_data.slice(commaIdx + 1);
          const entries = await extractEntriesFromPayload(base64Data, mimeType, categoryNames);
          if (entries.length > 0) {
            allExtracted.push(...mapEntriesToTransactions(entries, activeCategories));
          }
        } catch (err) {
          console.warn('Auto-scan skipped stored doc', doc?.file_name, err);
        } finally {
          completed++;
          setOcrProgress(Math.min(95, Math.round(15 + (completed / pendingDocs.length) * 80)));
        }
      });

      if (allExtracted.length > 0) {
        setOcrProgress(100);
        await persistAutoScannedTransactions(uid, allExtracted, existingTxs, pendingDocs.length, true);
      }
    } finally {
      setIsScanning(false);
      setOcrProgress(0);
    }
  };

  const scanFilesAutomatically = async (fileList: FileList | File[] | null) => {
    const files = fileList ? Array.from(fileList) : [];
    if (files.length === 0 || !user) return;

    // Feature gating: check receipt scan limit
    const scanCheck = canUseFeature(userProfile?.subscription || 'free', 'receiptScans', monthlyUsage.receiptScans);
    if (!scanCheck.allowed) {
      setLimitWarning((userProfile?.subscription || 'free') === 'free' ? t.freeUploadBlocked : t.limitReached('receipt scans', scanCheck.limit!));
      setIsPricingModalOpen(true);
      return;
    }

    const validFiles = files.filter((file) => {
      const isSupportedType =
        file.type.startsWith('image/') ||
        file.type === 'application/pdf' ||
        file.name.toLowerCase().endsWith('.pdf');
      return isSupportedType && file.size <= 10 * 1024 * 1024;
    });

    if (validFiles.length === 0) {
      setLimitWarning(
        language === 'es'
          ? 'Sube imágenes o PDFs menores de 10 MB.'
          : 'Please upload image or PDF files under 10MB.'
      );
      return;
    }

    setIsScanning(true);
    setIsUploading(true);
    setOcrProgress(10);
    const categoryNames = categories.map(c => c.name).join(', ');
    const allScannedTxs: Transaction[] = [];
    let completed = 0;
    let succeededFiles = 0;
    let lastError: unknown = null;

    try {
      await runWithConcurrency(validFiles, 3, async (file) => {
        try {
          // Compress & encode locally first, then run AI OCR before background archival
          const { data: base64Data, mimeType } = await prepareReceiptImage(file);
          const entries = await extractEntriesFromPayload(base64Data, mimeType, categoryNames);
          if (entries.length > 0) {
            allScannedTxs.push(...mapEntriesToTransactions(entries, categories));
            succeededFiles++;
          }

          // Background archive so upload bandwidth never delays OCR speed
          const docId = crypto.randomUUID();
          markDocsScanned(user.id, [docId]);
          db.insertDocument({
            id: docId,
            user_id: user.id,
            file_name: file.name,
            file_type: mimeType,
            file_data: `data:${mimeType};base64,${base64Data}`,
            uploaded_at: new Date().toISOString(),
          })
            .then(saved => { if (saved) setUploadedDocuments(prev => [...prev, docId]); })
            .catch(err => console.error('Error storing document:', err));
        } catch (fileErr) {
          console.error('Error auto-scanning file:', file.name, fileErr);
          lastError = fileErr;
        } finally {
          completed++;
          setOcrProgress(Math.min(95, Math.round(15 + (completed / validFiles.length) * 80)));
        }
      });

      if (allScannedTxs.length > 0) {
        setOcrProgress(100);
        try {
          await persistAutoScannedTransactions(user.id, allScannedTxs, transactions, succeededFiles, false);
          setMonthlyUsage(prev => ({ ...prev, receiptScans: prev.receiptScans + Math.max(1, succeededFiles) }));
        } catch (saveErr) {
          console.error('Error saving scanned transactions:', saveErr);
          (errorAudio.current?.cloneNode(true) as HTMLAudioElement | null)?.play().catch(() => {});
          window.navigator.vibrate?.([100, 50, 100]);
          setLimitWarning(
            language === 'es'
              ? 'Se escaneó el documento, pero no se pudieron guardar las transacciones. Inténtalo de nuevo.'
              : "Scanned your document, but couldn't save the transactions. Please try again."
          );
          return;
        }
        if (succeededFiles < validFiles.length) {
          setLimitWarning(
            language === 'es'
              ? `Se leyeron ${succeededFiles} de ${validFiles.length} archivos.`
              : `Scanned ${succeededFiles} of ${validFiles.length} files (${validFiles.length - succeededFiles} could not be read).`
          );
        }
      } else if (lastError) {
        throw lastError;
      } else {
        setLimitWarning(
          language === 'en'
            ? 'Could not read the document clearly. Try a clearer photo or enter manually.'
            : 'No se pudo leer el documento con claridad. Intenta con una foto más clara.'
        );
      }
    } catch (error) {
      console.error('Error auto-scanning document:', error);
      (errorAudio.current?.cloneNode(true) as HTMLAudioElement | null)?.play().catch(() => {});
      window.navigator.vibrate?.([100, 50, 100]);
      setLimitWarning(
        receiptScanErrorMessage(error, language) ||
        (language === 'en' ? 'Scanning failed. Please ensure the document is clear.' : 'Error al escanear. Asegúrate de que el documento sea claro.')
      );
    } finally {
      setIsScanning(false);
      setIsUploading(false);
      setOcrProgress(0);
    }
  };

  const handleScanReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    try {
      await scanFilesAutomatically(files);
    } finally {
      e.target.value = '';
    }
  };

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    try {
      await scanFilesAutomatically(files);
    } finally {
      e.target.value = '';
    }
  };

  // Scanned items that match an entry already saved, by scanned item id.
  const ocrDuplicates = useMemo(() => {
    const found = new Map<string, Transaction>();
    for (const tx of pendingOcrTransactions) {
      const match = findDuplicate<Transaction>(tx, transactions);
      if (match) found.set(tx.id, match);
    }
    return found;
  }, [pendingOcrTransactions, transactions]);

  const shortDate = (date: string) => {
    const bare = /^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T12:00:00` : date;
    const d = new Date(bare);
    return Number.isNaN(d.getTime())
      ? date
      : d.toLocaleDateString(language === 'es' ? 'es' : 'en-US', { month: 'short', day: 'numeric' });
  };

  const handleConfirmOcr = async (mode: 'check' | 'skipDuplicates' | 'saveAll' = 'check') => {
    if (!user || pendingOcrTransactions.length === 0) return;

    if (mode === 'check' && ocrDuplicates.size > 0) {
      setOcrDuplicatePrompt(true);
      return;
    }
    setOcrDuplicatePrompt(false);
    const toSave: Transaction[] = (mode === 'skipDuplicates'
      ? pendingOcrTransactions.filter(tx => !ocrDuplicates.has(tx.id))
      : pendingOcrTransactions).map(tx => ({
        ...tx,
        paymentMethod: tx.paymentMethod || 'cash',
      }));
    if (toSave.length === 0) {
      setIsVerifyModalOpen(false);
      setPendingOcrTransactions([]);
      return;
    }
    const hasInvalid = toSave.some(tx => !tx.description?.trim() || !Number.isFinite(tx.amount) || tx.amount <= 0 || !tx.date || !tx.paymentMethod);
    if (hasInvalid) {
      setLimitWarning(t.txValidationRequired);
      return;
    }
    
    setIsLoading(true);
    try {
      setTransactions(prev => {
        const updated = [...toSave, ...prev];
        localStorage.setItem(`transactions_${user.id}`, JSON.stringify(updated));
        return updated;
      });

      await db.insertTransactions(
        toSave.map(tx => ({
          id: tx.id,
          amount: tx.amount,
          description: tx.description,
          category: tx.category,
          date: tx.date,
          payment_method: tx.paymentMethod || 'cash',
          user_id: user.id,
          ...(tx.currency ? { currency: tx.currency } : {}),
        }))
      );
      
      // Award XP for verifying/saving scanned data
      if (userProfile) {
        updateProfile({ xp: (userProfile.xp || 0) + (toSave.length * 10) }).catch(() => {});
      }

      window.navigator.vibrate?.(10);
      (successAudio.current?.cloneNode(true) as HTMLAudioElement | null)?.play().catch(() => {});
      setIsVerifyModalOpen(false);
      setPendingOcrTransactions([]);
    } catch (error) {
      console.error('Error saving OCR transactions:', error);
      setLimitWarning('Failed to save transactions.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTransaction || !user) return;
    const pm: PaymentMethod = editingTransaction.paymentMethod || 'cash';
    if (
      !editingTransaction.description?.trim() ||
      !Number.isFinite(editingTransaction.amount) ||
      editingTransaction.amount <= 0 ||
      !editingTransaction.date ||
      !pm
    ) {
      setLimitWarning(t.txValidationRequired);
      return;
    }
    const finalCurrency = (editingTransaction.currency || currency || 'USD').toUpperCase();
    const normalizedTx: Transaction = {
      ...editingTransaction,
      description: editingTransaction.description.trim(),
      date: toLocalNoonISO(editingTransaction.date),
      paymentMethod: pm,
      currency: finalCurrency,
    };
    const previousTx = transactions.find(t => t.id === normalizedTx.id) || null;

    setIsLoading(true);
    try {
      // Optimistic update
      setTransactions(prev => {
        const updated = prev.map(t => t.id === normalizedTx.id ? normalizedTx : t);
        localStorage.setItem(`transactions_${user.id}`, JSON.stringify(updated));
        return updated;
      });
      await db.updateTransaction(normalizedTx.id, {
        amount: normalizedTx.amount,
        description: normalizedTx.description,
        category: normalizedTx.category,
        date: normalizedTx.date,
        payment_method: pm,
        currency: finalCurrency,
      });
      setEditingTransaction(null);
    } catch (error) {
      console.error('Error updating transaction:', error);
      if (previousTx) {
        setTransactions(prev => {
          const rolledBack = prev.map(t => t.id === previousTx.id ? previousTx : t);
          localStorage.setItem(`transactions_${user.id}`, JSON.stringify(rolledBack));
          return rolledBack;
        });
      }
      setLimitWarning(
        language === 'es'
          ? 'No se pudo guardar el cambio. Inténtalo de nuevo.'
          : "That change couldn't be saved. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteTransaction = async (id: string) => {
    if (!user) {
      setLimitWarning('You must be signed in to perform this action.');
      return;
    }

    setConfirmDialog({
      message: language === 'en' ? 'Are you sure you want to delete this transaction?' : '¿Estás seguro de que deseas eliminar esta transacción?',
      onConfirm: async () => {
        // Save the item for potential rollback
        const deletedTx = transactions.find(t => t.id === id);
        
        // Mark this ID as being deleted
        deletingIdsRef.current.add(id);
        
        // Optimistic update
        setTransactions(prev => {
          const updated = prev.filter(t => t.id !== id);
          localStorage.setItem(`transactions_${user.id}`, JSON.stringify(updated));
          return updated;
        });
        
        setConfirmDialog(null);

        try {
          await db.deleteTransaction(id);
          setTimeout(() => deletingIdsRef.current.delete(id), 2000);
        } catch (error: any) {
          setLimitWarning(`Delete error: ${error?.message || 'Unknown error'}`);
          deletingIdsRef.current.delete(id);
          if (deletedTx) {
            setTransactions(prev => {
              const updated = [deletedTx, ...prev].sort((a, b) => toDateKey(b.date).localeCompare(toDateKey(a.date)));
              localStorage.setItem(`transactions_${user.id}`, JSON.stringify(updated));
              return updated;
            });
          }
        }
      }
    });
  };
  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName || !user) return;

    // Feature gating: check category limit
    const catCheck = canUseFeature(userProfile?.subscription || 'free', 'categories', categories.length);
    if (!catCheck.allowed) {
      setLimitWarning(t.limitReached('categories', catCheck.limit!));
      setIsPricingModalOpen(true);
      return;
    }

    const newCat = {
      id: crypto.randomUUID(),
      name: newCategoryName,
      color: newCategoryColor,
      budget: parseFloat(newCategoryBudget) || 0,
    };

    // Optimistic update
    setCategories(prev => {
      const updated = [...prev, newCat];
      try { localStorage.setItem(`categories_${user.id}`, JSON.stringify(updated)); } catch { /* storage blocked */ }
      return updated;
    });

    try {
      await db.insertCategory({
        id: newCat.id,
        name: newCat.name,
        color: newCat.color,
        budget: newCat.budget,
        user_id: user.id
      });
      setNewCategoryName('');
      setNewCategoryBudget('');
    } catch (error) {
      console.error('Error adding category:', error);
      setCategories(prev => {
        const rolledBack = prev.filter(c => c.id !== newCat.id);
        try { localStorage.setItem(`categories_${user.id}`, JSON.stringify(rolledBack)); } catch { /* storage blocked */ }
        return rolledBack;
      });
      setLimitWarning(language === 'es' ? 'No se pudo guardar la categoría. Inténtalo de nuevo.' : 'Could not save category. Please try again.');
    }
  };

  const handleUpdateCategoryBudget = async (id: string, budget: number) => {
    if (!user) return;
    const previousCat = categories.find(c => c.id === id);
    if (!previousCat || previousCat.budget === budget) return;

    setCategories(prev => {
      const updated = prev.map(c => c.id === id ? { ...c, budget } : c);
      try { localStorage.setItem(`categories_${user.id}`, JSON.stringify(updated)); } catch { /* storage blocked */ }
      return updated;
    });

    try {
      await db.updateCategoryBudget(id, budget);
    } catch (error) {
      console.error('Error updating category budget:', error);
      setCategories(prev => {
        const rolledBack = prev.map(c => c.id === id ? previousCat : c);
        try { localStorage.setItem(`categories_${user.id}`, JSON.stringify(rolledBack)); } catch { /* storage blocked */ }
        return rolledBack;
      });
      setLimitWarning(language === 'es' ? 'No se pudo actualizar el presupuesto.' : 'Could not update category budget.');
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!user) return;
    setConfirmDialog({
      message: t.confirmDeleteCategory,
      onConfirm: async () => {
        setConfirmDialog(null);
        const deletedCat = categories.find(c => c.id === id);
        setCategories(prev => {
          const updated = prev.filter(c => c.id !== id);
          try { localStorage.setItem(`categories_${user.id}`, JSON.stringify(updated)); } catch { /* storage blocked */ }
          return updated;
        });
        try {
          await db.deleteCategory(id);
        } catch (error) {
          console.error('Error deleting category:', error);
          if (deletedCat) {
            setCategories(prev => {
              const rolledBack = [...prev, deletedCat];
              try { localStorage.setItem(`categories_${user.id}`, JSON.stringify(rolledBack)); } catch { /* storage blocked */ }
              return rolledBack;
            });
          }
          setLimitWarning(language === 'es' ? 'No se pudo eliminar la categoría.' : 'Could not delete category.');
        }
      }
    });
  };

  const handleChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isChatLoading) return;

    const userMessage: Message = { role: 'user', text: chatInput };
    setChatMessages(prev => [...prev, userMessage]);
    setChatInput('');
    setIsChatLoading(true);

    try {
      // Truncate data to prevent context limit errors
      const recentTx = transactions.slice(0, 10).map(tx => ({
        d: tx.description?.substring(0, 50),
        a: tx.amount,
        c: tx.category?.substring(0, 20),
        dt: tx.date?.substring(0, 10)
      }));
      const catNames = categories.slice(0, 15).map(c => c.name);
      const profConfig = getProfessionConfig(userProfile?.profession);
      const systemPrompt = t.chatSystemInstruction + `\n\nUser profession: ${profConfig.labelEn}. ${profConfig.aiFocus}\nRecent transactions (last 10): ${JSON.stringify(recentTx)}\nCategories: ${catNames.join(', ')}`;
      
      let responseText = '';
      
      try {
        responseText = await aiGenerate(chatInput, systemPrompt);
      } catch (geminiError) {
        console.warn('Gemini failed, trying OpenRouter fallback...');
        responseText = await aiOpenRouter(chatInput, systemPrompt);
      }
      
      const modelMessage: Message = { role: 'model', text: responseText || "I'm sorry, I couldn't process that." };
      setChatMessages(prev => [...prev, modelMessage]);
    } catch (error) {
      console.error('Chat error:', error);
      setChatMessages(prev => [...prev, { role: 'model', text: "Sorry, I'm having trouble connecting right now." }]);
    } finally {
      setIsChatLoading(false);
    }
  };

  // Upgrade warning shown when someone opens a feature their plan doesn't include
  const [upgradePrompt, setUpgradePrompt] = useState<{ feature: string; plan?: string } | null>(null);

  const planRank = PLAN_RANK[userProfile?.subscription || 'free'] ?? 0;
  const handleNamedUpgrade = (feature: string, plan: string) => setUpgradePrompt({ feature, plan });

  // One-click budget changes from Budget and planning.
  const handleSetBudget = async (categoryId: string, monthly: number) => {
    const before = categories;
    setCategories(prev => {
      const next = prev.map(c => (c.id === categoryId ? { ...c, budget: monthly } : c));
      if (user) localStorage.setItem(`categories_${user.id}`, JSON.stringify(next));
      return next;
    });
    const saved = await db.updateCategoryBudget(categoryId, monthly);
    if (!saved) {
      setCategories(before);
      setLimitWarning(language === 'es' ? 'No se pudo guardar el presupuesto.' : "This budget couldn't be saved. Try again.");
    }
  };

  const handleResetData = async () => {
    if (!user) return;
    await resetAllData(user.id);
    window.location.reload();
  };

  // Mango AI features on the dashboard (Spending Pulse report, goal suggestions)
  // share the plan's monthly AI insight allowance.
  const aiFeatureAllowed = canUseFeature(userProfile?.subscription || 'free', 'aiInsights', monthlyUsage.aiInsights).allowed;
  const openAiUpgrade = () => {
    const check = canUseFeature(userProfile?.subscription || 'free', 'aiInsights', monthlyUsage.aiInsights);
    // A paid plan that used up this month's AI allowance gets the limit note, not "upgrade to unlock".
    if (check.limit && check.limit > 0) setLimitWarning(t.limitReached('AI insights', check.limit));
    else setUpgradePrompt({ feature: 'Mango AI', plan: 'solo' });
  };
  const countAiUse = () => setMonthlyUsage(prev => ({ ...prev, aiInsights: prev.aiInsights + 1 }));
  // Weekly pulse and goals compare amounts, so they use the main currency only.
  const primaryCurrencyTransactions = useMemo(() => {
    const main = (currency || 'USD').toUpperCase();
    return transactions.filter(tx => (tx.currency || main).toUpperCase() === main);
  }, [transactions, currency]);

  const planDisplayName = (plan?: string) => {
    const key = (plan || '').replace('+', '').trim().toLowerCase();
    const names: Record<string, string> = {
      solo: t.soloSaver,
      family: t.familyFinance,
      startup: t.startupSage,
      enterprise: t.enterpriseEdge,
    };
    return names[key];
  };

  // Tabs: open the tab, or the upgrade warning when the plan doesn't include it
  const handleNavigateTab = (tab: 'dashboard' | 'employees' | 'invoices' | 'payroll') => {
    const gates = {
      employees: { feature: 'sharedBudgets', plan: 'family', en: 'Employees', es: 'Empleados' },
      invoices: { feature: 'invoicing', plan: 'startup', en: 'Invoices', es: 'Facturas' },
      payroll: { feature: 'invoicing', plan: 'startup', en: 'Payroll', es: 'Nómina' },
    } as const;
    const gate = tab === 'dashboard' ? null : gates[tab];
    if (gate && !canUseFeature(userProfile?.subscription || 'free', gate.feature).allowed) {
      setIsMobileMenuOpen(false);
      setUpgradePrompt({ feature: language === 'es' ? gate.es : gate.en, plan: gate.plan });
      return;
    }
    setActiveTab(tab);
  };

  const handleOpenFeature = useCallback((feature: string) => {
    setActiveFeature(feature);
    switch (feature) {
      case 'vendorNegotiator':
        setIsVendorNegotiatorOpen(true);
        break;
      case 'departmentalBuckets':
        setIsDepartmentalBucketsOpen(true);
        break;
      case 'receiptScanner':
        setIsReceiptScannerOpen(true);
        break;
      case 'fridayMeeting':
        setIsFridayMeetingOpen(true);
        break;
      case 'moneyTools':
        setIsMoneyToolsOpen(true);
        break;
      case 'taxCalculator':
        setIsTaxCalculatorOpen(true);
        break;
      case 'generator1099':
        setIs1099GeneratorOpen(true);
        break;
      case 'auditPrep':
        setIsAuditPrepOpen(true);
        break;
      case 'subscriptions':
        setIsSubscriptionsOpen(true);
        break;
      case 'invoices':
        setActiveTab('invoices');
        break;
      case 'employees':
        setActiveTab('employees');
        break;
      case 'payroll':
        setActiveTab('payroll');
        break;
      case 'freedomNumber':
        setActiveTab('dashboard');
        setTimeout(() => document.getElementById('tutorial-freedom-number')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);
        break;
      case 'taxReports':
        setActiveTab('dashboard');
        setTimeout(() => document.getElementById('tutorial-tax-report')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);
        break;
      case 'taxVault':
      case 'roundUps':
      case 'cashflowProphet':
      case 'familyHub':
        setActivePropelModal(feature);
        break;
      case 'prioritySupport':
      case 'dedicatedManager':
        setIsHelpOpen(true);
        break;
      case 'apiAccess':
        setLimitWarning('API keys and webhooks can be requested via Support in the Help Center.');
        setTimeout(() => setLimitWarning(null), 5000);
        break;
      case 'whiteLabel':
        setLimitWarning('Custom Enterprise white-labeling is configured with your account manager.');
        setTimeout(() => setLimitWarning(null), 5000);
        break;
      default:
        break;
    }
  }, []);

  const availableCurrencies = useMemo(() => {
    const codes = new Set<string>();
    codes.add((currency || 'USD').toUpperCase());
    for (const tx of transactions) {
      codes.add((tx.currency || currency || 'USD').toUpperCase());
    }
    return Array.from(codes);
  }, [transactions, currency]);

  // Memoize filtered & sorted transactions to avoid recomputing on every render
  const filteredTransactions = useMemo(() => {
    const query = searchQuery.toLowerCase();
    return transactions
      .filter(tx => {
        const dateKey = toDateKey(tx.date);
        const matchesDate = (!startDate || (dateKey && dateKey >= startDate)) && (!endDate || (dateKey && dateKey <= endDate));
        const txCurr = (tx.currency || currency || 'USD').toUpperCase();
        const matchesCurrency = selectedCurrencyFilter === 'ALL' || txCurr === selectedCurrencyFilter;
        const matchesSearch = tx.description.toLowerCase().includes(query) || 
                             tx.category.toLowerCase().includes(query) ||
                             (tx.paymentMethod || '').toLowerCase().includes(query) ||
                             txCurr.toLowerCase().includes(query) ||
                             tx.amount.toString().includes(query);
        const matchesCategory = selectedCategory === 'All' || tx.category === selectedCategory;
        return matchesDate && matchesCurrency && matchesSearch && matchesCategory;
      })
      .sort((a, b) => {
        const aValue = a[sortConfig.key];
        const bValue = b[sortConfig.key];
        if (typeof aValue === 'string' && typeof bValue === 'string') {
          return sortConfig.direction === 'asc' 
            ? aValue.localeCompare(bValue) 
            : bValue.localeCompare(aValue);
        }
        if (typeof aValue === 'number' && typeof bValue === 'number') {
          return sortConfig.direction === 'asc' 
            ? aValue - bValue 
            : bValue - aValue;
        }
        return 0;
      });
  }, [transactions, searchQuery, startDate, endDate, selectedCategory, selectedCurrencyFilter, currency, sortConfig]);

  const totalPages = useMemo(() => Math.ceil(filteredTransactions.length / itemsPerPage), [filteredTransactions.length, itemsPerPage]);
  const paginatedTransactions = useMemo(() => filteredTransactions.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  ), [filteredTransactions, currentPage, itemsPerPage]);

  // The locale amounts are written in: the chosen country's, or the device's.
  const displayLocale = useMemo(() => {
    const locale = numberFormat === 'country' ? getCountryInfo(country)?.locale || null : null;
    setPreferredLocale(locale);
    return locale;
  }, [country, numberFormat]);

  const formatCurrency = useCallback(
    (amount: number | string, currencyCode?: string) => formatCurrencyValue(amount, currencyCode || currency, displayLocale || undefined),
    [currency, displayLocale]
  );

  const primaryCurrencyCode = (selectedCurrencyFilter !== 'ALL' ? selectedCurrencyFilter : currency || 'USD').toUpperCase();

  // Memoize all financial metrics strictly separated by currency (never mix USD & DOP)
  const financialMetrics = useMemo(() => {
    let balance = 0, income = 0, expenses = 0;
    const now = new Date();
    const currentMonthStr = localTodayISO(now).substring(0, 7);
    const monthSpending: Record<string, number> = {};
    const secondary: Record<string, { balance: number; income: number; expenses: number }> = {};

    for (const tx of filteredTransactions) {
      const amt = typeof tx.amount === 'number' ? tx.amount : parseFloat(tx.amount) || 0;
      const isInc = tx.category === 'Income' || tx.category === 'Ingresos';
      const txCurr = (tx.currency || currency || 'USD').toUpperCase();

      if (txCurr === primaryCurrencyCode) {
        if (isInc) { income += amt; balance += amt; } else { expenses += amt; balance -= amt; }
        const txMonth = toDateKey(tx.date).substring(0, 7);
        if (txMonth === currentMonthStr && !isInc) {
          monthSpending[tx.category] = (monthSpending[tx.category] || 0) + amt;
        }
      } else {
        if (!secondary[txCurr]) secondary[txCurr] = { balance: 0, income: 0, expenses: 0 };
        if (isInc) { secondary[txCurr].income += amt; secondary[txCurr].balance += amt; } else { secondary[txCurr].expenses += amt; secondary[txCurr].balance -= amt; }
      }
    }
    const otherCurrencyMetrics = Object.entries(secondary).map(([code, vals]) => ({ code, ...vals }));
    return { totalBalance: balance, totalIncome: income, totalExpenses: expenses, currentMonthSpendingByCategory: monthSpending, otherCurrencyMetrics };
  }, [filteredTransactions, primaryCurrencyCode, currency]);

  const { totalBalance, totalIncome, totalExpenses, currentMonthSpendingByCategory, otherCurrencyMetrics } = financialMetrics;

  const currentMonth = localTodayISO().substring(0, 7);

  // Memoize monthly burn rate (30-day expenses) scoped to primary currency
  const monthlyBurnRate = useMemo(() => {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    return transactions.filter(t => {
      const txDate = parseLocalDate(t.date);
      const txCurr = (t.currency || currency || 'USD').toUpperCase();
      return txCurr === primaryCurrencyCode && txDate >= thirtyDaysAgo && t.category !== 'Income' && t.category !== 'Ingresos';
    }).reduce((sum, t) => sum + Math.abs(t.amount), 0);
  }, [transactions, primaryCurrencyCode, currency]);

  const handleExportFilteredCsv = useCallback(() => {
    if (filteredTransactions.length === 0) return;
    const rows = filteredTransactions.map(tx => {
      const isInc = tx.category === 'Income' || tx.category === 'Ingresos';
      const signedAmount = isInc ? Math.abs(Number(tx.amount) || 0) : -Math.abs(Number(tx.amount) || 0);
      return [
        toDateKey(tx.date) || String(tx.date).slice(0, 10),
        tx.description,
        tx.category,
        tx.paymentMethod || '',
        (tx.currency || currency || 'USD').toUpperCase(),
        Math.round(signedAmount * 100) / 100,
      ];
    });
    downloadCsv(`mango-transactions-${localTodayISO()}.csv`, [
      ['Date', 'Business / Description', 'Category', 'Payment Method', 'Currency', 'Amount'],
      ...rows,
    ]);
  }, [filteredTransactions, currency]);

  // Memoize theme and translations
  const theme = useMemo(() => THEMES[userProfile?.profession || 'eco'] || THEMES.eco, [userProfile?.profession]);
  const t = useMemo(() => translations[language], [language]);
  const myReferralCode = useMemo(() => (user ? referralCodeFor(user.id) : null), [user]);
  const myReferralLink = useMemo(() => (user ? referralLinkFor(user.id) : null), [user]);
  const referralMilestone = useMemo(
    () => (referralStats ? getReferralMilestone(referralStats.totalReferred) : null),
    [referralStats],
  );
  const trialCountdown = useMemo(
    () => (subscriptionInfo?.status === 'trialing' ? trialRemainingText(subscriptionInfo.trialEndsAt, now) : null),
    [subscriptionInfo, now],
  );
  // Day 8: the trial ended and the account never paid, so the user has to
  // pick a plan — or keep the free plan (read-only, 9 manual transactions).
  const trialEndedUnpaid = useMemo(
    () =>
      Boolean(
        subscriptionInfo?.hasSubscription &&
        subscriptionInfo.status !== 'active' &&
        subscriptionInfo.status !== 'trialing' &&
        subscriptionInfo.trialEndsAt &&
        new Date(subscriptionInfo.trialEndsAt).getTime() < now,
      ),
    [subscriptionInfo, now],
  );

  // Trial countdown: tick every 30 seconds, and re-read the subscription from
  // Stripe when the user signs in or opens the pricing modal.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!user || isNativeAndroid()) return;
    let cancelled = false;
    apiGet<SubscriptionInfo>('/api/subscription')
      .then((data) => { if (!cancelled) setSubscriptionInfo(data); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user, isPricingModalOpen]);

  // Day 8: when the trial has ended unpaid, open the pricing modal on its own
  // once per device so the user picks a plan. Closing it keeps the free plan.
  useEffect(() => {
    if (!trialEndedUnpaid) return;
    if (typeof window !== 'undefined' && window.localStorage.getItem('mango_trial_ended_seen')) return;
    window.localStorage.setItem('mango_trial_ended_seen', 'true');
    setIsPricingModalOpen(true);
  }, [trialEndedUnpaid]);

  // Referral clock: load the referrer's counts and credit dates when the
  // pricing modal opens. A failed load just hides the stats, never the code.
  useEffect(() => {
    if (!isPricingModalOpen || !user) return;
    let cancelled = false;
    apiGet<ReferralStats>('/api/referrals')
      .then((data) => { if (!cancelled) setReferralStats(data); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [isPricingModalOpen, user]);

  // Offer status: load the live status (current phase, per-user countdown
  // deadline, real claim counts) on mount, when the pricing modal opens,
  // and again after the user signs in — the deadline is personal, so the
  // status changes with the signed-in user. Public endpoint — no sign-in
  // needed. Loading on mount means the MANGO12 banner gating and the
  // phase are ready before the modal opens. A failed load just hides the
  // banner.
  useEffect(() => {
    let cancelled = false;
    apiGet<FoundingOfferStatus>('/api/founding-offer-status')
      .then((data) => { if (!cancelled) setFoundingOffer(data); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [isPricingModalOpen, user]);

  if (isCallback) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center bg-[#F8F9FA] dark:bg-slate-950">
        <Loader2 className="animate-spin text-emerald-600 mb-4" size={40} />
        <p className="text-gray-600 dark:text-slate-300 font-medium">Completing authentication...</p>
      </div>
    );
  }

  if (!isAuthReady) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[#F8F9FA] dark:bg-slate-950">
        <Loader2 className="animate-spin text-emerald-600" size={40} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-dvh bg-[#F8F9FA] dark:bg-slate-950 dark:text-slate-100 flex flex-col items-center justify-center p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
        <div className="w-full max-w-md">
          <div className="text-center mb-6">
            <div className="w-16 h-16 bg-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-emerald-600/20">
              <MangoLogo size={44} title="Mango" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight">{t.title}</h1>
            <p className="text-sm text-gray-500 dark:text-slate-400 mt-1 font-medium">Your Money, AI-Powered.</p>
          </div>
          <AuthModal />
          <div className="mt-4">
            <InstallAppButton strings={t.install} variant="wide" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#F8F9FA] dark:bg-slate-950 text-[#1A1A1A] dark:text-slate-100 font-sans selection:bg-emerald-100 transition-colors duration-300">
      {/* Limit Warning Toast */}
      <AnimatePresence>
        {limitWarning && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 mb-[env(safe-area-inset-bottom)] z-[200] bg-amber-500 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 w-[calc(100vw-2rem)] max-w-md"
          >
            <ShieldAlert size={20} className="shrink-0" />
            <span className="font-bold text-sm flex-1">{limitWarning}</span>
            <button onClick={() => setLimitWarning(null)} aria-label="Dismiss" className="min-w-[32px] min-h-[32px] flex items-center justify-center hover:bg-white/20 rounded-full shrink-0">
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Budget alert toast */}
      <AnimatePresence>
        {budgetAlert && !limitWarning && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 mb-[env(safe-area-inset-bottom)] z-[200] bg-slate-900 dark:bg-slate-800 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 w-[calc(100vw-2rem)] max-w-md"
          >
            <ShieldAlert size={20} className="shrink-0 text-amber-400" />
            <span className="font-bold text-sm flex-1">{budgetAlert}</span>
            <button onClick={() => setBudgetAlert(null)} aria-label="Dismiss" className="min-w-[32px] min-h-[32px] flex items-center justify-center hover:bg-white/20 rounded-full shrink-0">
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Subscription Success Toast */}
      <AnimatePresence>
        {subscriptionSuccess && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 mb-[env(safe-area-inset-bottom)] z-[200] bg-emerald-600 text-white px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3"
          >
            <CheckCircle2 size={20} className="shrink-0" />
            <span className="font-bold">
              {language === 'en' 
                ? `Successfully subscribed to ${subscriptionSuccess.charAt(0).toUpperCase() + subscriptionSuccess.slice(1)}!` 
                : `¡Suscrito con éxito a ${subscriptionSuccess.charAt(0).toUpperCase() + subscriptionSuccess.slice(1)}!`}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Auto-Scan Success Toast */}
      <AnimatePresence>
        {scanSuccessToast && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 mb-[env(safe-area-inset-bottom)] z-[200] bg-emerald-600 text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 w-[calc(100vw-2rem)] max-w-md"
          >
            <CheckCircle2 size={20} className="shrink-0" />
            <span className="font-bold text-sm flex-1">{scanSuccessToast}</span>
            <button onClick={() => setScanSuccessToast(null)} aria-label="Dismiss" className="min-w-[32px] min-h-[32px] flex items-center justify-center hover:bg-white/20 rounded-full shrink-0">
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile / Burger Menu Drawer */}
      <LuxuryMenu
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
        user={user}
        userProfile={userProfile}
        onOpenPricing={() => setIsPricingModalOpen(true)}
        onOpenHelp={() => setIsHelpOpen(true)}
        onOpenSettings={() => setIsCategoryModalOpen(true)}
        avatarUrl={profilePhotoUrl}
        onAvatarClick={() => { setIsMobileMenuOpen(false); setIsPhotoModalOpen(true); }}
        onAvatarUpdated={handleAvatarUpdated}
        onOpenPreferences={() => { setIsMobileMenuOpen(false); setIsPreferencesOpen(true); }}
        onNavigate={handleNavigateTab}
        onLockedFeature={(feature, plan) => setUpgradePrompt({ feature, plan })}
        onOpenFeature={(feature) => {
          setIsMobileMenuOpen(false);
          handleOpenFeature(feature);
        }}
        onSignOut={handleSignOut}
        activeTab={activeTab}
      />

      {/* Header */}
      <Header 
        onMenuClick={() => setIsMobileMenuOpen(true)}
        userProfile={userProfile}
        theme={theme}
        t={t}
        setThemeMode={setThemeMode}
        themeMode={resolvedTheme}
        language={language}
        setLanguage={setLanguage}
        onPricingClick={() => setIsPricingModalOpen(true)}
        trialCountdown={trialCountdown}
        promoAvailable={promoAvailable}
        onCategoryClick={() => setIsCategoryModalOpen(true)}
        onHelpClick={() => setIsHelpOpen(true)}
        onSignOut={handleSignOut}
        onPreferencesClick={() => setIsPreferencesOpen(true)}
        user={user}
        activeTab={activeTab}
        onNavigate={handleNavigateTab}
        avatarUrl={profilePhotoUrl}
        onAvatarClick={() => setIsPhotoModalOpen(true)}
      />

      <main className="app-container w-full max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6 md:py-8 space-y-4 sm:space-y-6 pb-safe">
        {activeTab === 'dashboard' && (
          <>
            {/* Live FOMO / Urgency Banner (Free & Trialing users) */}
            {(userProfile?.subscription === 'free' || (subscriptionInfo?.status === 'trialing' && trialCountdown)) && (
              <button
                type="button"
                onClick={() => setIsPricingModalOpen(true)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white shadow-lg shadow-orange-500/20 flex items-center justify-between gap-3 text-left transition-transform active:scale-[0.99]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Sparkles size={16} className="shrink-0 animate-pulse" />
                  <span className="text-xs sm:text-sm font-bold truncate">
                    {subscriptionInfo?.status === 'trialing' && trialCountdown
                      ? (language === 'es'
                          ? `Tu prueba termina en ${trialCountdown} — Reclama MANGO5 (5 meses gratis) antes de que cierre`
                          : `Free trial ends in ${trialCountdown} — Claim MANGO5 (5 months free) before your window closes`)
                      : (language === 'es'
                          ? `Plan gratis: ${Math.max(0, 9 - transactions.filter((tx) => toDateKey(tx.date).startsWith(currentMonth)).length)} de 9 gastos este mes · Desbloquea escaneo con IA (MANGO12)`
                          : `Free plan: ${Math.max(0, 9 - transactions.filter((tx) => toDateKey(tx.date).startsWith(currentMonth)).length)} of 9 free entries left · Unlock AI scan (7-day free trial)`)}
                  </span>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-full bg-white/20 text-[11px] font-black uppercase tracking-wider">
                  {language === 'es' ? 'Ver oferta' : 'Claim'} →
                </span>
              </button>
            )}

            {/* One-Tap Quick Action Strip (Simple & Easy to Use) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={() => setIsAddTransactionModalOpen(true)}
                className="min-h-[44px] px-3.5 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 shadow-sm hover:shadow-md flex items-center gap-2.5 text-left transition-all active:scale-[0.98]"
              >
                <span className={cn('w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0', theme.primary)}>
                  <Plus size={16} />
                </span>
                <span className="text-xs sm:text-sm font-bold text-gray-900 dark:text-slate-100 truncate">
                  {t.addTransaction}
                </span>
              </button>
              <button
                type="button"
                onClick={() => document.getElementById('receipt-upload')?.click()}
                className="min-h-[44px] px-3.5 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 shadow-sm hover:shadow-md flex items-center gap-2.5 text-left transition-all active:scale-[0.98]"
              >
                <span className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                  <Camera size={16} />
                </span>
                <span className="text-xs sm:text-sm font-bold text-gray-900 dark:text-slate-100 truncate">
                  {t.scanReceipt}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setIsMoneyToolsOpen(true)}
                className="min-h-[44px] px-3.5 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 shadow-sm hover:shadow-md flex items-center gap-2.5 text-left transition-all active:scale-[0.98]"
              >
                <span className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Wallet size={16} />
                </span>
                <span className="text-xs sm:text-sm font-bold text-gray-900 dark:text-slate-100 truncate">
                  Money Tools
                </span>
              </button>
              <button
                type="button"
                onClick={() => { setIsSubscriptionsOpen(true); handleDetectSubscriptions(); }}
                className="min-h-[44px] px-3.5 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 shadow-sm hover:shadow-md flex items-center gap-2.5 text-left transition-all active:scale-[0.98]"
              >
                <span className="w-8 h-8 rounded-xl bg-violet-600 text-white flex items-center justify-center shrink-0">
                  <CreditCard size={16} />
                </span>
                <span className="text-xs sm:text-sm font-bold text-gray-900 dark:text-slate-100 truncate">
                  {t.subscriptions.title}
                </span>
              </button>
            </div>

            {/* 🧭 DAILY MONEY COMMAND CENTER */}
            <AnimatePresence mode="wait">
              {isFetching ? (
                <motion.div
                  key="skeleton-hero"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="relative overflow-hidden rounded-[2.5rem] border border-gray-100 dark:border-slate-800/50 bg-white/40 dark:bg-slate-900/40 p-8 h-48 animate-pulse"
                >
                  <div className="space-y-4">
                    <div className="h-3 w-32 bg-gray-200 dark:bg-slate-800 rounded-full" />
                    <div className="h-12 w-64 bg-gray-200 dark:bg-slate-800 rounded-xl" />
                    <div className="h-10 w-full max-w-lg bg-gray-200 dark:bg-slate-800 rounded-2xl" />
                  </div>
                </motion.div>
              ) : (
            <motion.div 
              key="content-hero"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ type: 'spring', stiffness: 300, damping: 25 }}
              className="relative overflow-hidden rounded-[2.5rem] border border-white/20 bg-white/40 p-8 shadow-2xl backdrop-blur-[40px] dark:border-slate-800/50 dark:bg-slate-900/40"
            >
              <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-black uppercase tracking-[0.2em] text-[10px]">
                    <Flame size={18} className="fill-current" />
                    {t.financialStatus}
                  </div>
                  <h2 className="text-4xl sm:text-5xl font-black tracking-tighter tabular-nums text-slate-900 dark:text-white">
                    {totalBalance >= 0 ? '+' : '-'}{formatCurrency(Math.abs(totalIncome - totalExpenses))}
                    <span className="text-slate-400 text-xl font-light ml-3 tracking-normal">
                      {totalIncome > totalExpenses ? t.ahead : t.behind}
                    </span>
                  </h2>
                  {(() => {
                    const totalMonthlyBudget = categories
                      .filter((c) => c.name !== 'Income' && c.name !== 'Ingresos' && c.budget > 0)
                      .reduce((sum, c) => sum + c.budget, 0);
                    const totalMonthlySpent = Object.values(currentMonthSpendingByCategory).reduce((s, v) => s + v, 0);
                    const today = new Date();
                    const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
                    const daysLeft = Math.max(1, daysInMonth - today.getDate() + 1);
                    const safeDaily = (totalMonthlyBudget - totalMonthlySpent) / daysLeft;
                    const savingsRate = totalIncome > 0 ? Math.round(((totalIncome - totalExpenses) / totalIncome) * 100) : null;
                    return (totalMonthlyBudget > 0 || savingsRate !== null) ? (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {totalMonthlyBudget > 0 && (
                          <span className={cn(
                            'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tabular-nums',
                            safeDaily >= 0
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          )}>
                            {language === 'es' ? 'Seguro gastar hoy:' : 'Safe to spend today:'}{' '}
                            {safeDaily >= 0 ? formatCurrency(safeDaily) : formatCurrency(0)}
                          </span>
                        )}
                        {savingsRate !== null && (
                          <span className={cn(
                            'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tabular-nums',
                            savingsRate >= 20
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : savingsRate >= 0
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          )}>
                            {language === 'es' ? 'Tasa de ahorro:' : 'Savings rate:'} {savingsRate}%
                          </span>
                        )}
                      </div>
                    ) : null;
                  })()}
                  <motion.div 
                    initial={{ opacity: 0 }} 
                    animate={{ opacity: 1 }} 
                    className="flex items-center gap-3 rounded-2xl bg-emerald-500/10 p-4 border border-emerald-500/20 backdrop-blur-sm max-w-lg"
                  >
                    <Sparkles size={20} className="text-emerald-500 shrink-0" />
                    <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300 leading-relaxed">
                      <span className="font-black uppercase mr-2">Oracle Intelligence:</span>
                      {(() => {
                        const entries = Object.entries(currentMonthSpendingByCategory);
                        const fallbackEntries = entries.length > 0 ? entries : Object.entries(
                          filteredTransactions.reduce<Record<string, number>>((acc, tx) => {
                            if (tx.category !== 'Income' && tx.category !== 'Ingresos') {
                              acc[tx.category] = (acc[tx.category] || 0) + (typeof tx.amount === 'number' ? tx.amount : parseFloat(tx.amount) || 0);
                            }
                            return acc;
                          }, {})
                        );
                        if (fallbackEntries.length === 0) {
                          return language === 'es'
                            ? 'Aún no hay gastos registrados. Agrega uno o escanea un recibo para ver tu análisis.'
                            : 'No expenses logged yet — add one or scan a receipt for live insights.';
                        }
                        const [topCat, topAmt] = fallbackEntries.sort((a, b) => b[1] - a[1])[0];
                        const catLabel = (t.categories_list as any)[topCat] || topCat;
                        return language === 'es'
                          ? (<>Tu mayor gasto es <span className="text-rose-500 font-bold underline decoration-rose-500/30">{catLabel}</span> ({formatCurrency(topAmt)}). {totalIncome >= totalExpenses ? `Vas adelante por ${formatCurrency(totalIncome - totalExpenses)}.` : `Revisa ${catLabel} para equilibrar tu presupuesto.`}</>)
                          : (<>Top spending is <span className="text-rose-500 font-bold underline decoration-rose-500/30">{catLabel}</span> ({formatCurrency(topAmt)}). {totalIncome >= totalExpenses ? `You're pacing ahead by ${formatCurrency(totalIncome - totalExpenses)}.` : `Trimming ${catLabel} helps close your ${formatCurrency(totalExpenses - totalIncome)} gap.`}</>);
                      })()}
                    </p>
                  </motion.div>
                </div>
                <button
                  onClick={() => document.getElementById('tutorial-budget')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                  className={cn("px-10 py-5 text-white font-black rounded-2xl shadow-2xl transition-all hover:scale-105 active:scale-95 uppercase tracking-widest text-[11px] ring-offset-2 ring-emerald-500/50 hover:ring-4", theme.primary, theme.shadow)}>
                  {t.fixMyBudget}
                </button>
              </div>
              {/* Hypnotic Gradient Blobs */}
              <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-emerald-500/10 blur-[80px] animate-pulse" />
              <div className="absolute -left-20 -bottom-20 h-64 w-64 rounded-full bg-violet-500/10 blur-[80px] animate-pulse" />
            </motion.div>
            )}
            </AnimatePresence>

            {/* 🥭 MONEY TOOLS */}
            <button
              onClick={() => setIsMoneyToolsOpen(true)}
              className="w-full text-left rounded-3xl border border-emerald-100 dark:border-emerald-900/50 bg-gradient-to-r from-emerald-50 to-amber-50 dark:from-emerald-900/20 dark:to-amber-900/10 p-4 sm:p-5 flex items-center gap-4 hover:shadow-lg transition-all"
            >
              <span className="w-12 h-12 shrink-0 rounded-2xl bg-emerald-600 text-white flex items-center justify-center"><Wallet size={22} /></span>
              <span className="flex-1 min-w-0">
                <span className="block font-bold text-gray-900 dark:text-slate-100">Money Tools</span>
                <span className="block text-xs text-gray-500 dark:text-slate-400 truncate">10 tools: what-if scenarios, debt payoff, leak detector and more</span>
              </span>
              <ChevronRight size={20} className="text-gray-400 shrink-0" />
            </button>

            {/* Financial health, net worth, budget and planning */}
            <HealthAndWealthStrip
              transactions={primaryCurrencyTransactions}
              categories={categories}
              netWorthItems={netWorthItems}
              cashBalance={totalBalance}
              currency={currency || 'USD'}
              currencySymbol={currencySymbol}
              rates={fxRates}
              planRank={planRank}
              onOpenWealth={() => setIsWealthOpen(true)}
              onOpenPlan={(tab) => setPlanHubTab(tab || 'budgets')}
            />

            {/* Weekly Spending Pulse and savings goals (Mango AI) */}
            <div className="grid gap-3 sm:gap-4 lg:grid-cols-2 items-start">
              <SpendingPulseCard
                transactions={primaryCurrencyTransactions}
                categories={categories}
                currencySymbol={currencySymbol}
                language={language}
                aiAllowed={aiFeatureAllowed}
                onUpgrade={openAiUpgrade}
                onAiUsed={countAiUse}
                remindWeekly={notificationPrefs.weeklyPulse}
              />
              <SavingsGoalsCard
                goals={goals}
                transactions={primaryCurrencyTransactions}
                currencySymbol={currencySymbol}
                language={language}
                aiAllowed={aiFeatureAllowed}
                onUpgrade={openAiUpgrade}
                onAiUsed={countAiUse}
                onAddGoal={handleAddGoal}
                onUpdateGoalAmount={handleUpdateGoalAmount}
                onDeleteGoal={handleDeleteGoal}
              />
            </div>

            {/* 📊 KEY METRICS (Compact) */}
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4 md:gap-6">
              <AnimatePresence mode="popLayout">
                {isFetching ? (
                  [...Array(3)].map((_, i) => (
                    <motion.div 
                      key={`skeleton-metric-${i}`}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      className="h-32 bg-white/60 dark:bg-slate-900/60 backdrop-blur-md rounded-[2rem] border border-white/20 dark:border-slate-800/50 animate-pulse" 
                    />
                  ))
              ) : (
                <React.Fragment key="metrics-content">
                <motion.div 
                  key="metric-balance"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 25 }}
                  className="group bg-white/60 dark:bg-slate-900/60 backdrop-blur-md p-6 rounded-[2rem] border border-white/20 dark:border-slate-800/50 shadow-lg hover:shadow-emerald-500/10 transition-all flex items-center justify-between overflow-hidden relative"
                >
                <div className="absolute inset-0 bg-emerald-500/0 group-hover:bg-emerald-500/5 transition-colors duration-500" />
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{t.totalBalance} ({primaryCurrencyCode})</p>
                <h2 className={cn("text-2xl sm:text-3xl font-black tracking-tighter tabular-nums", totalBalance >= 0 ? theme.text : "text-rose-600")}>
                  {formatCurrency(totalBalance, primaryCurrencyCode)}
                </h2>
                {otherCurrencyMetrics.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {otherCurrencyMetrics.map(m => (
                      <span key={m.code} className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums">
                        {m.code}: {formatCurrency(m.balance, m.code)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <Wallet size={32} className="text-slate-200 dark:text-slate-700 opacity-50 transition-transform group-hover:scale-110" />
          </motion.div>

          <motion.div 
            key="metric-income"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 300, damping: 25, delay: 0.05 }}
            className="bg-white/60 dark:bg-slate-900/60 backdrop-blur-md p-6 rounded-[2rem] border border-white/20 dark:border-slate-800/50 shadow-lg"
          >
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t.monthlyIncome} ({primaryCurrencyCode})</p>
              <ArrowUpRight size={16} className="text-emerald-500" />
            </div>
            <h2 className={cn("text-3xl font-black tracking-tighter tabular-nums", theme.text)}>
              {formatCurrency(totalIncome, primaryCurrencyCode)}
            </h2>
            {otherCurrencyMetrics.filter(m => m.income > 0).length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {otherCurrencyMetrics.filter(m => m.income > 0).map(m => (
                  <span key={m.code} className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {m.code}: {formatCurrency(m.income, m.code)}
                  </span>
                ))}
              </div>
            )}
          </motion.div>

            <motion.div 
              key="metric-expenses"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ type: 'spring', stiffness: 300, damping: 25, delay: 0.1 }}
              className="bg-white/60 dark:bg-slate-900/60 backdrop-blur-md p-6 rounded-[2rem] border border-white/20 dark:border-slate-800/50 shadow-lg"
            >
              <div className="flex items-center justify-between mb-2">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t.monthlyExpenses} ({primaryCurrencyCode})</p>
                <ArrowDownLeft size={16} className="text-rose-500" />
              </div>
              <h2 className="text-3xl font-black tracking-tighter text-rose-600 tabular-nums">
                {formatCurrency(totalExpenses, primaryCurrencyCode)}
              </h2>
              {otherCurrencyMetrics.filter(m => m.expenses > 0).length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {otherCurrencyMetrics.filter(m => m.expenses > 0).map(m => (
                    <span key={m.code} className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 tabular-nums">
                      {m.code}: {formatCurrency(m.expenses, m.code)}
                    </span>
                  ))}
                </div>
              )}
            </motion.div>
                  </React.Fragment>
                )}
              </AnimatePresence>
        </div>

        {/* Budget Progress Section */}
        <div id="tutorial-budget" className="space-y-4 sm:space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <TrendingUp size={20} className={theme.text} />
              <h3 className="font-bold text-lg">{t.budgetProgress}</h3>
              {themeUpdateSuccess && (
                <motion.span 
                  initial={{ opacity: 0, x: -5 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold"
                >
                  ✓ {language === 'es' ? 'Actualizado' : 'Updated'}
                </motion.span>
              )}
            </div>
            
            <div className="flex flex-wrap items-center gap-1.5 bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm">
              {Object.keys(THEMES).map((prof) => {
                const Icon = THEMES[prof].icon;
                const isActive = (userProfile?.profession || 'eco') === prof;
                const shortLabel = prof === 'creative' ? (language === 'es' ? 'Creativo' : 'Creative')
                  : prof === 'corporate' ? (language === 'es' ? 'Finanzas' : 'Finance')
                  : prof === 'eco' ? 'Eco'
                  : prof === 'tech' ? 'Tech'
                  : (language === 'es' ? 'Médico' : 'Medical');
                return (
                  <motion.button
                    key={prof}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => handleSelectProfession(prof)}
                    className={cn(
                      "min-h-[44px] px-3 py-2 rounded-xl transition-all flex items-center gap-1.5 text-xs font-bold",
                      isActive
                        ? `${THEMES[prof].primary} text-white shadow-md ${THEMES[prof].shadow}` 
                        : `bg-transparent text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800`
                    )}
                    title={t[prof as keyof typeof t] as string}
                  >
                    <Icon size={16} />
                    <span>{shortLabel}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Profession Focus & Smart Preset Banner */}
          {(() => {
            const profConfig = getProfessionConfig(userProfile?.profession);
            const profPresets = profConfig.categories;
            const existingMap = new Map(categories.map((c) => [c.name.trim().toLowerCase(), c]));
            const needsPresetSync = profPresets.some((p) => {
              const match = existingMap.get(p.name.trim().toLowerCase());
              return !match || (p.budget > 0 && match.budget !== p.budget);
            });
            return (
              <div className="bg-white/80 dark:bg-slate-900/80 border border-gray-100 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-xs font-bold text-gray-900 dark:text-slate-100 flex items-center gap-2 flex-wrap">
                    <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider text-white", theme.primary)}>
                      {language === 'es' ? profConfig.labelEs : profConfig.labelEn}
                    </span>
                    <span className="text-gray-500 dark:text-slate-400 font-medium">
                      {language === 'es' ? profConfig.descriptionEs : profConfig.descriptionEn}
                    </span>
                  </p>
                  <p className="text-[11px] text-gray-500 dark:text-slate-400">
                    <span className="font-semibold text-gray-700 dark:text-slate-300">{language === 'es' ? 'Enfoque IA:' : 'AI Focus:'}</span> {profConfig.aiFocus}
                  </p>
                </div>
                {needsPresetSync && (
                  <button
                    type="button"
                    onClick={() => applyProfessionBudgetPresets(profConfig.id, true)}
                    className="min-h-[44px] shrink-0 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-sm"
                  >
                    {language === 'es' ? 'Aplicar presupuestos recomendados' : 'Apply recommended budgets'}
                  </button>
                )}
              </div>
            );
          })()}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
            <AnimatePresence mode="popLayout">
              {isFetching ? (
                [...Array(4)].map((_, i) => (
                  <motion.div 
                    key={`skeleton-budget-${i}`}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="h-28 bg-white dark:bg-slate-900 rounded-[2rem] border border-gray-100 dark:border-slate-800 animate-pulse" 
                  />
                ))
              ) : (
              categories
              .filter(cat => cat.name !== 'Income' && cat.name !== 'Ingresos' && cat.budget > 0)
              .map(cat => {
                const spent = currentMonthSpendingByCategory[cat.name] || 0;
                const progress = Math.min((spent / cat.budget) * 100, 100);
                const isOver = spent > cat.budget;
                
                return (
                  <motion.div 
                    key={cat.id}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 25 }}
                    className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm space-y-3 transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: cat.color }} />
                        <span className="font-bold text-gray-900 dark:text-slate-100">{(t.categories_list as any)[cat.name] || cat.name}</span>
                      </div>
                      <span className={cn(
                        "text-xs font-bold px-2 py-1 rounded-lg",
                        isOver ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-600"
                      )}>
                        {progress.toFixed(0)}%
                      </span>
                    </div>
                    
                    <div className="space-y-2">
                      <div className="h-2 w-full bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: `${progress}%` }}
                          className={cn(
                            "h-full transition-all duration-1000",
                            isOver ? "bg-rose-500" : theme.primary
                          )}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] sm:text-xs">
                        <span className="text-gray-500 dark:text-slate-400">{t.spent}: {formatCurrency(spent)}</span>
                        <span className="text-gray-900 dark:text-slate-200 font-bold">{t.monthlyBudget}: {formatCurrency(cat.budget)}</span>
                      </div>
                      {isOver && (
                        <p className="text-[10px] font-bold text-rose-500 uppercase tracking-wider">
                          {t.overspent} by {formatCurrency(spent - cat.budget)}
                        </p>
                      )}
                    </div>
                  </motion.div>
                );
              })
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
          {/* Left Column: Form & Insights */}
          <div className="lg:col-span-4 space-y-6">
            <AnimatePresence mode="wait">
              {isFetching ? (
                <motion.div 
                  key="skeleton-insights"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="h-56 bg-emerald-50/50 dark:bg-emerald-950/10 rounded-[2rem] border border-emerald-100 dark:border-emerald-900/50 animate-pulse" 
                />
              ) : (
                <motion.div 
                  key="content-insights"
                  id="tutorial-ai-insights"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 25 }}
                  className="bg-emerald-50 dark:bg-emerald-950/20 p-4 sm:p-6 rounded-2xl border border-emerald-100 dark:border-emerald-900/50 relative overflow-hidden transition-all"
                >
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Sparkles size={18} className="text-emerald-600 dark:text-emerald-400" />
                    <h3 className="font-bold text-emerald-900 dark:text-emerald-100">{t.aiInsights}</h3>
                  </div>
                </div>
                
                <div className="flex flex-col sm:flex-row gap-2 mb-4">
                  <div className="flex-1">
                    <label className="block text-[10px] font-semibold text-emerald-700 uppercase tracking-wider mb-1">
                      {t.startDate}
                    </label>
                    <input 
                      type="date" 
                      value={insightStartDate}
                      onChange={(e) => setInsightStartDate(e.target.value)}
                      className="w-full px-2 py-1.5 text-xs rounded-lg border border-emerald-200 dark:border-emerald-900/50 bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="block text-[10px] font-semibold text-emerald-700 uppercase tracking-wider mb-1">
                      {t.endDate}
                    </label>
                    <input 
                      type="date" 
                      value={insightEndDate}
                      onChange={(e) => setInsightEndDate(e.target.value)}
                      className="w-full px-2 py-1.5 text-xs rounded-lg border border-emerald-200 dark:border-emerald-900/50 bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                    />
                  </div>
                </div>

                <button 
                  onClick={() => generateAIInsights(transactions, insightStartDate, insightEndDate)}
                  disabled={isGeneratingInsight || !insightStartDate || !insightEndDate}
                  className="w-full mb-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isGeneratingInsight ? (
                    <><Loader2 size={16} className="animate-spin" /> {t.loading}</>
                  ) : (
                    <>Submit</>
                  )}
                </button>

                {isGeneratingInsight ? (
                  <div className="flex items-center gap-2 text-emerald-700/60 text-sm py-2">
                    <Loader2 size={14} className="animate-spin" />
                    {t.loading}
                  </div>
                ) : (
                  <p className="text-emerald-800 leading-relaxed text-sm">
                    {insight}
                  </p>
                )}
              </div>
              <div className="absolute -right-4 -bottom-4 opacity-10 pointer-events-none">
                <TrendingUp size={120} className="text-emerald-600" />
              </div>
            </motion.div>
            )}
            </AnimatePresence>

            {/* Add Transaction Form */}
            <AnimatePresence mode="wait">
              {isFetching ? (
                <motion.div 
                  key="skeleton-form"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="h-96 bg-white dark:bg-slate-900 rounded-[2rem] border border-gray-100 dark:border-slate-800 animate-pulse" 
                />
              ) : (
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm">
              <h3 className="font-bold mb-4 flex items-center gap-2 text-gray-900 dark:text-white">
                <Plus size={18} className="text-emerald-600" />
                {t.addTransaction}
              </h3>
              <form onSubmit={handleAddTransaction} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                    {t.description}
                  </label>
                  <input 
                    type="text" 
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={t.placeholderDescription}
                    className="w-full px-4 py-3 rounded-xl border border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-700 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                    {t.amount}
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">{currencySymbol}</span>
                    <input 
                      type="number" 
                      inputMode="decimal"
                      step="any"
                      min="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full pl-8 pr-4 py-3 rounded-xl border border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 dark:text-slate-100 tabular-nums focus:bg-white dark:focus:bg-slate-700 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                      {t.paymentMethod}
                    </label>
                    <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label={t.paymentMethod}>
                      {(['cash', 'credit', 'loan'] as const).map((method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setPaymentMethod(method)}
                          className={cn(
                            "min-h-[44px] px-2 py-2 rounded-xl text-xs font-bold border transition-all",
                            paymentMethod === method
                              ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                              : "bg-gray-50 dark:bg-slate-800 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700"
                          )}
                        >
                          {t.paymentMethods[method]}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                      {t.purchasedDate}
                    </label>
                    <input
                      type="date"
                      value={transactionDate}
                      onChange={(e) => setTransactionDate(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-700 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                    {language === 'es' ? 'Moneda' : 'Currency'}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {Array.from(new Set(['USD', 'DOP', currency.toUpperCase()])).slice(0, 3).map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setTxCurrency(code)}
                        className={cn(
                          "min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border transition-all",
                          txCurrency.toUpperCase() === code
                            ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                            : "bg-gray-50 dark:bg-slate-800 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700"
                        )}
                      >
                        {code} ({getCurrencySymbol(code)})
                      </button>
                    ))}
                  </div>
                </div>
                <button 
                  type="submit"
                  disabled={isLoading || isScanning}
                  className={cn(
                    "w-full h-12 text-white font-bold rounded-xl shadow-lg transition-all active:scale-95 disabled:opacity-50 disabled:active:scale-100 flex items-center justify-center gap-2",
                    theme.primary, theme.shadow, theme.hover
                  )}
                >
                  <AnimatePresence mode="wait">
                    {isLoading ? (
                      <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2">
                        <Loader2 size={18} className="animate-spin" />
                        <span>{t.loading}</span>
                      </motion.div>
                    ) : (
                      <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2">
                        <Sparkles size={18} />
                        <span>{t.addAndCategorize}</span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </button>
                
                <div
                  className={cn(
                    "space-y-3 rounded-2xl transition-all",
                    isDragOverUpload && "ring-2 ring-emerald-500 ring-offset-2 bg-emerald-50/40 dark:bg-emerald-950/20 p-1"
                  )}
                  onDragOver={(e) => { e.preventDefault(); setIsDragOverUpload(true); }}
                  onDragLeave={() => setIsDragOverUpload(false)}
                  onDrop={async (e) => {
                    e.preventDefault();
                    setIsDragOverUpload(false);
                    if (e.dataTransfer.files?.length) {
                      await scanFilesAutomatically(e.dataTransfer.files);
                    }
                  }}
                >
                  <div className="relative">
                    <input 
                      type="file" 
                      multiple
                      accept="image/*,application/pdf,.pdf" 
                      onChange={handleScanReceipt}
                      className="hidden" 
                      id="receipt-upload"
                      disabled={isScanning || isLoading}
                    />
                    <label 
                      htmlFor="receipt-upload"
                      className={cn(
                        "w-full h-12 border-2 border-dashed font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all",
                        theme.border, theme.text, theme.bg, "hover:opacity-80",
                        (isScanning || isLoading) && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      <AnimatePresence mode="wait">
                        {isScanning ? (
                          <motion.div key="scanning" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2">
                            <Loader2 size={18} className="animate-spin" />
                            <span>{t.scanning}</span>
                          </motion.div>
                        ) : (
                          <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2">
                            <Camera size={18} />
                            <span>{t.scanReceipt}</span>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </label>
                  </div>
                  
                  <div className="relative">
                    <input 
                      type="file" 
                      multiple
                      accept="image/*,application/pdf,.pdf"
                      onChange={handleDocumentUpload}
                      className="hidden" 
                      id="document-upload"
                      disabled={isUploading || isScanning || isLoading}
                    />
                    <label 
                      htmlFor="document-upload"
                      className={cn(
                        "w-full py-3 border-2 border-dashed rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all",
                        "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100",
                        (isUploading || isScanning || isLoading) && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      {isUploading || isScanning ? (
                        <Loader2 size={18} className="animate-spin" />
                      ) : (
                        <Upload size={18} />
                      )}
                      {isUploading || isScanning ? t.scanning : t.uploadDocument}
                    </label>
                    <p className="text-xs text-gray-400 mt-1 text-center">{t.supportedFormats}</p>
                  </div>
                </div>
              </form>
            </div>
              )}
            </AnimatePresence>
          </div>

          {/* Right Column: Transactions List */}
          <div className="lg:col-span-8 space-y-6">
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-lg">{t.recentTransactions}</h3>
                <div className="flex items-center gap-2">
                  {availableCurrencies.length > 1 && (
                    <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-xl border border-gray-100 dark:border-slate-800">
                      {(['ALL', ...availableCurrencies]).map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => { setSelectedCurrencyFilter(code); setCurrentPage(1); }}
                          className={cn(
                            "px-2.5 py-1 rounded-lg text-xs font-bold transition-all",
                            selectedCurrencyFilter === code
                              ? "bg-emerald-600 text-white shadow-sm"
                              : "text-gray-500 dark:text-slate-400 hover:bg-gray-50 dark:hover:bg-slate-800"
                          )}
                        >
                          {code === 'ALL' ? (t.all || 'All') : `${code} (${getCurrencySymbol(code)})`}
                        </button>
                      ))}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleExportFilteredCsv}
                    disabled={filteredTransactions.length === 0}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-40 cursor-pointer"
                    title="Export visible transactions to CSV"
                  >
                    <Download size={14} />
                    <span>{language === 'es' ? 'Exportar CSV' : 'Export CSV'}</span>
                  </button>
                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    <PieChart size={16} />
                    <span>{filteredTransactions.length} {t.total}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[200px] relative">
                  <Filter size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    placeholder={t.search}
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full pl-10 pr-4 py-2 bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 dark:text-slate-100 outline-none transition-all"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowFilters(!showFilters)}
                    className={cn(
                      "flex items-center gap-2 px-3 py-2 rounded-xl transition-all text-sm font-medium border",
                      showFilters || startDate || endDate 
                        ? cn(theme.bg, theme.text, theme.border) 
                        : "bg-white dark:bg-slate-800 border-gray-100 dark:border-slate-700 text-gray-500 dark:text-slate-400 hover:bg-gray-50 dark:hover:bg-slate-700"
                    )}
                  >
                    <CalendarRange size={14} />
                    <span>{t.dateRange}</span>
                    {(startDate || endDate || selectedCategory !== 'All') && (
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                    )}
                  </button>

                  <div className="relative group">
                    <select
                      value={`${sortConfig.key}-${sortConfig.direction}`}
                      onChange={(e) => {
                        const [key, direction] = e.target.value.split('-');
                        setSortConfig({ key: key as keyof Transaction, direction: direction as 'asc' | 'desc' });
                      }}
                      className="appearance-none bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 text-gray-500 dark:text-slate-400 px-3 py-2 pr-8 rounded-xl text-sm font-medium hover:bg-gray-50 dark:hover:bg-slate-700 outline-none cursor-pointer transition-all"
                    >
                      <option value="date-desc">{t.date} (Newest)</option>
                      <option value="date-asc">{t.date} (Oldest)</option>
                      <option value="amount-desc">{t.amount} (Highest)</option>
                      <option value="amount-asc">{t.amount} (Lowest)</option>
                      <option value="description-asc">{t.description} (A-Z)</option>
                      <option value="category-asc">{t.category} (A-Z)</option>
                    </select>
                    <ChevronRight size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 rotate-90 pointer-events-none" />
                  </div>
                </div>
              </div>
            </div>

            <AnimatePresence>
              {showFilters && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm flex flex-wrap items-end gap-4 mb-2 transition-all">
                    <div className="flex-1 min-w-[140px]">
                      <label className="block text-[10px] font-bold text-gray-400 mb-1.5 uppercase tracking-widest">
                        {t.startDate}
                      </label>
                      <div className="relative">
                        <Calendar size={14} className={cn("absolute left-3 top-1/2 -translate-y-1/2", theme.text)} />
                        <input
                          type="date"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-slate-800 border-none rounded-xl text-sm dark:text-slate-100 focus:ring-2 focus:ring-gray-200 transition-all"
                        />
                      </div>
                    </div>
                    <div className="flex-1 min-w-[140px]">
                      <label className="block text-[10px] font-bold text-gray-400 mb-1.5 uppercase tracking-widest">
                        {t.endDate}
                      </label>
                      <div className="relative">
                        <Calendar size={14} className={cn("absolute left-3 top-1/2 -translate-y-1/2", theme.text)} />
                        <input
                          type="date"
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                          className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-slate-800 border-none rounded-xl text-sm dark:text-slate-100 focus:ring-2 focus:ring-gray-200 transition-all"
                        />
                      </div>
                    </div>
                    <div className="flex-1 min-w-[140px]">
                      <label className="block text-[10px] font-bold text-gray-400 mb-1.5 uppercase tracking-widest">
                        {t.category}
                      </label>
                      <div className="relative">
                        <PieChart size={14} className={cn("absolute left-3 top-1/2 -translate-y-1/2", theme.text)} />
                        <select
                          value={selectedCategory}
                          onChange={(e) => {
                            setSelectedCategory(e.target.value);
                            setCurrentPage(1);
                          }}
                          className="w-full pl-9 pr-3 py-2.5 bg-gray-50 dark:bg-slate-800 border-none rounded-xl text-sm dark:text-slate-100 focus:ring-2 focus:ring-gray-200 transition-all appearance-none cursor-pointer"
                        >
                          <option value="All">{t.all}</option>
                          {categories.map(cat => (
                            <option key={cat.id} value={cat.name}>{cat.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    {(startDate || endDate || selectedCategory !== 'All') && (
                      <button
                        onClick={() => {
                          setStartDate('');
                          setEndDate('');
                          setSelectedCategory('All');
                        }}
                        className="h-[42px] px-4 flex items-center gap-2 text-sm font-bold text-rose-500 hover:bg-rose-50 rounded-xl transition-all"
                      >
                        <X size={16} />
                        {t.clearFilter}
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="space-y-3">
              <AnimatePresence mode="popLayout">
                {isScanning && (
                  <motion.div
                    key="scanning-placeholder"
                    initial={{ opacity: 0, y: -20, height: 0 }}
                    animate={{ opacity: 1, y: 0, height: 80 }}
                    exit={{ opacity: 0, scale: 0.95, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-emerald-100 dark:border-emerald-900/50 border-dashed flex items-center px-4 gap-4 h-[80px] animate-pulse transition-all">
                      <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                        <Loader2 size={24} className="animate-spin text-emerald-600" />
                      </div>
                      <div className="flex-1 space-y-2">
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">
                            {ocrProgress < 50 ? t.ocrAnalyzing : t.ocrRetrying}
                          </span>
                          <span className="text-[10px] font-bold text-emerald-600">{ocrProgress}%</span>
                        </div>
                        <div className="h-2 w-full bg-emerald-100 rounded-full overflow-hidden">
                          <motion.div 
                            className="h-full bg-emerald-500"
                            initial={{ width: 0 }}
                            animate={{ width: `${ocrProgress}%` }}
                            transition={{ type: 'spring', bounce: 0, duration: 0.5 }}
                          />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
                {isFetching ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="h-20 bg-gray-100 rounded-2xl animate-pulse" />
                  ))
                ) : filteredTransactions.length === 0 ? (
                  <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-gray-200 dark:border-slate-800 transition-all">
                    <p className="text-gray-400">{t.noTransactions}</p>
                  </div>
                ) : (
                  paginatedTransactions.map((tx) => (
                    <motion.div
                      key={tx.id}
                      // layout removed for performance
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="relative overflow-hidden rounded-2xl"
                    >
                      {/* Swipe Background Layer (Native Feel) */}
                      <div className="absolute inset-0 bg-rose-600 flex items-center justify-end px-6">
                        <Trash2 className="text-white" size={20} />
                      </div>

                      <motion.div
                        drag="x"
                        dragDirectionLock
                        dragConstraints={{ left: -100, right: 0 }}
                        dragElastic={0.1}
                        onDragStart={() => {
                          hasVibratedRef.current = false;
                        }}
                        onDrag={(_, info) => {
                          if (info.offset.x < -70 && !hasVibratedRef.current) {
                            window.navigator.vibrate?.(10); // Short haptic pulse
                            hasVibratedRef.current = true;
                          } else if (info.offset.x >= -70 && hasVibratedRef.current) {
                            hasVibratedRef.current = false;
                          }
                        }}
                        onDragEnd={(_, info) => {
                          if (info.offset.x < -70) {
                            handleDeleteTransaction(tx.id);
                          }
                        }}
                        className="relative group bg-white dark:bg-slate-900 p-3 sm:p-4 border border-gray-100 dark:border-slate-800 shadow-sm hover:shadow-md transition-all flex items-center justify-between z-10 cursor-grab active:cursor-grabbing overflow-hidden"
                      >
                      <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
                        <div className={cn(
                          "w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center shrink-0",
                          (tx.category === 'Income' || tx.category === 'Ingresos') ? "bg-emerald-50 text-emerald-600" : "bg-gray-50 text-gray-600"
                        )}
                        style={(tx.category !== 'Income' && tx.category !== 'Ingresos') ? { 
                          backgroundColor: (categories.find(c => c.name === tx.category)?.color || '#64748B') + '15', 
                          color: categories.find(c => c.name === tx.category)?.color || '#64748B' 
                        } : {}}
                        >
                          {(tx.category === 'Income' || tx.category === 'Ingresos') ? <ArrowUpRight size={24} /> : <ArrowDownLeft size={24} />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="font-bold text-sm sm:text-base text-gray-900 dark:text-slate-100 truncate">{tx.description}</h4>
                          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                            <span className="text-[10px] sm:text-xs font-medium px-2 py-0.5 bg-gray-100 dark:bg-slate-800 text-gray-500 dark:text-slate-400 rounded-full truncate max-w-[80px] sm:max-w-[120px]">
                              {(t.categories_list as any)[tx.category] || tx.category}
                            </span>
                            {tx.paymentMethod && (
                              <span className={cn(
                                "text-[10px] sm:text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap",
                                tx.paymentMethod === 'cash' && "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
                                tx.paymentMethod === 'credit' && "bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
                                tx.paymentMethod === 'loan' && "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                              )}>
                                {t.paymentMethods[tx.paymentMethod]}
                              </span>
                            )}
                            {(tx.currency || availableCurrencies.length > 1) && (
                              <span className="text-[10px] sm:text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 uppercase">
                                {(tx.currency || currency).toUpperCase()}
                              </span>
                            )}
                            <span className="text-[10px] sm:text-xs text-gray-400 whitespace-nowrap">
                              {formatTxDate(tx.date, displayLocale)}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col items-end sm:flex-row sm:items-center gap-1 sm:gap-4 shrink-0 ml-2 sm:ml-4">
                        <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                          <button 
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={() => setEditingTransaction(tx)}
                            className="p-2 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-emerald-600 transition-colors"
                            title="Edit"
                          >
                            <Pencil size={16} />
                          </button>
                          <button 
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={() => handleDeleteTransaction(tx.id)}
                            className="p-2 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-rose-600 transition-colors"
                            title="Delete"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                        <div className="text-right min-w-[70px] sm:min-w-[80px]">
                          <p className={cn(
                            "font-bold text-base sm:text-lg whitespace-nowrap tabular-nums",
                            tx.category === 'Income' || tx.category === 'Ingresos' ? "text-emerald-600" : "text-gray-900 dark:text-slate-100"
                          )}>
                            {tx.category === 'Income' || tx.category === 'Ingresos' ? '+' : '-'}{formatCurrency(tx.amount, tx.currency)}
                          </p>
                        </div>
                      </div>
                      </motion.div>
                    </motion.div>
                  ))
                )}
              </AnimatePresence>
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-4">
                <p className="text-xs text-gray-500 font-medium">
                  {t.page} {currentPage} {t.of} {totalPages}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                    className="p-2 bg-white border border-gray-100 rounded-xl text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                  >
                    <ChevronRight size={18} className="rotate-180" />
                  </button>
                  <button
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                    className="p-2 bg-white border border-gray-100 rounded-xl text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Propel Features - shown for all users, more features for paid plans */}
          <div className="col-span-full space-y-4 pt-4">
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-violet-600" />
              <h3 className="text-sm lg:text-base font-bold">Propel Features</h3>
              {(userProfile?.subscription === 'free') && (
                <span className="hidden sm:inline-block px-2 py-0.5 bg-amber-100 text-amber-700 text-[10px] rounded-full font-bold uppercase">Upgrade for more</span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 lg:gap-4">
              <AnimatePresence mode="popLayout">
                {isFetching ? (
                  [...Array(4)].map((_, i) => (
                    <motion.div 
                      key={`skeleton-propel-${i}`}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      className="h-48 bg-white/60 dark:bg-slate-900/60 backdrop-blur-md rounded-[2.5rem] border border-white/20 dark:border-slate-800/50 animate-pulse" 
                    />
                  ))
                ) : (
                  <React.Fragment key="propel-content">
              <div id="tutorial-freedom-number" className="min-w-0">
                <FreedomNumberCard
                  freedomNumber={monthlyBurnRate > 0 ? Math.floor((totalBalance > 0 ? totalBalance : 10000) / monthlyBurnRate) : 0}
                  monthlyBurnRate={monthlyBurnRate}
                  currencySymbol={currencySymbol}
                  userId={user?.id ?? null}
                  t={t}
                />
              </div>

              <div className="min-w-0 sm:col-span-2 lg:col-span-3 xl:col-span-4">
                <GamificationPanel
                  transactions={transactions}
                  categories={categories}
                  taxVaultData={{
                    incomeAccumulated: totalIncome,
                    taxSetAside: totalIncome * 0.25,
                    spendableBalance: totalIncome - totalExpenses - (totalIncome * 0.25),
                  }}
                  freedomNumber={monthlyBurnRate > 0 ? Math.floor((totalBalance > 0 ? totalBalance : 10000) / monthlyBurnRate) : 0}
                  monthlyBurnRate={monthlyBurnRate}
                  totalBalance={totalBalance}
                  totalIncome={totalIncome}
                  totalExpenses={totalExpenses}
                  currencySymbol={currencySymbol}
                  userId={user?.id ?? null}
                  t={t}
                />
              </div>

              {(userProfile?.subscription === 'family' || userProfile?.subscription === 'startup' || userProfile?.subscription === 'enterprise') && (
                <div className="min-w-0">
                  <RunwayDashboard
                    currentCash={totalBalance > 0 ? totalBalance : 0}
                    monthlyBurnRate={monthlyBurnRate}
                    currencySymbol={currencySymbol}
                  />
                </div>
              )}

              {(userProfile?.subscription === 'startup' || userProfile?.subscription === 'enterprise') && (
                <div id="tutorial-tax-report" className="min-w-0">
                  <Suspense fallback={<div className="p-6 flex justify-center"><Loader2 className="animate-spin text-emerald-600" size={24} /></div>}>
                    <TaxReportCenter
                      transactions={transactions}
                      totalIncome={totalIncome}
                      totalExpenses={totalExpenses}
                      currencySymbol={currencySymbol}
                      t={t}
                    />
                  </Suspense>
                </div>
              )}

              {/* Subscriptions: scan, track, and guided cancellation */}
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={() => { setIsSubscriptionsOpen(true); handleDetectSubscriptions(); }}
                  className="w-full h-full text-left bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-gray-100 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className={cn("w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-lg", theme.primary, theme.shadow)}>
                      <CreditCard size={22} />
                    </div>
                    <h3 className="font-bold text-gray-900 dark:text-white">{t.subscriptions.title}</h3>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-slate-400">
                    {(() => {
                      const active = subscriptions.filter(s => s.is_active);
                      if (active.length === 0) return t.subscriptions.noTracked;
                      const byCurr: Record<string, number> = {};
                      for (const s of active) {
                        const code = (s.currency || primaryCurrencyCode).toUpperCase();
                        byCurr[code] = (byCurr[code] || 0) + monthlyCost(s.amount, s.billing_cycle);
                      }
                      const summary = Object.entries(byCurr).map(([c, v]) => `${formatCurrency(v, c)}/mo`).join(' · ');
                      return `${t.subscriptions.activeCount(active.length)} · ${summary}`;
                    })()}
                  </p>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                    {t.subscriptions.scan} <ChevronRight size={14} />
                  </span>
                </button>
              </div>

              {/* Admin: users, plans, and accounts — Isaac only. The tile is
                  hidden for everyone else; the Worker enforces it server-side. */}
              {isAdminEmail(user?.email) && (
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => setIsAdminOpen(true)}
                    className="w-full h-full text-left bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-gray-100 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-center gap-3 mb-3">
                      <div className={cn("w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-lg", theme.primary, theme.shadow)}>
                        <Users size={22} />
                      </div>
                      <h3 className="font-bold text-gray-900 dark:text-white">{t.admin.title}</h3>
                    </div>
                    <p className="text-sm text-gray-500 dark:text-slate-400">
                      {t.admin.subtitle}
                    </p>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                      {t.admin.totalUsers} <ChevronRight size={14} />
                    </span>
                  </button>
                </div>
              )}

              {/* Deeper reporting: year-over-year + category trends */}
              <div className="min-w-0 sm:col-span-2 lg:col-span-3 xl:col-span-4">
                <Suspense fallback={<div className="p-8 flex justify-center"><Loader2 className="animate-spin text-emerald-600" size={24} /></div>}>
                  <ReportsView
                    transactions={transactions}
                    currencySymbol={currencySymbol}
                    t={t}
                  />
                </Suspense>
              </div>
                  </React.Fragment>
                )}
              </AnimatePresence>
            </div>
          </div>
          </div>
        </>
        )}

        {activeTab === 'employees' && (
          <Suspense fallback={<div className="p-12 flex justify-center"><Loader2 className="animate-spin text-emerald-600" size={28} /></div>}>
            <EmployeesTab user={user} theme={theme} t={t} formatCurrency={formatCurrency} />
          </Suspense>
        )}

        {activeTab === 'invoices' && (
          <Suspense fallback={<div className="p-12 flex justify-center"><Loader2 className="animate-spin text-emerald-600" size={28} /></div>}>
            <InvoicesTab user={user} theme={theme} t={t} formatCurrency={formatCurrency} />
          </Suspense>
        )}

        {activeTab === 'payroll' && (
          <Suspense fallback={<div className="p-12 flex justify-center"><Loader2 className="animate-spin text-emerald-600" size={28} /></div>}>
            <PayrollTab user={user} theme={theme} t={t} formatCurrency={formatCurrency} />
          </Suspense>
        )}
      </main>

      {/* Floating Action Buttons - Mobile Responsive Positioning */}
      <div className="fixed bottom-6 right-6 sm:bottom-8 sm:right-8 flex flex-col gap-4 z-40 mb-[env(safe-area-inset-bottom)]">
        {/* Add Transaction FAB */}
        <motion.button 
          id="tutorial-add-transaction"
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => setIsAddTransactionModalOpen(true)}
          className={cn(
            "w-14 h-14 rounded-full shadow-2xl flex items-center justify-center text-white transition-all",
            theme.primary, theme.shadow
          )}
          title={t.addTransaction}
          aria-label={t.addTransaction}
        >
          <Plus size={28} />
        </motion.button>

        {/* Chatbot Toggle */}
        <motion.button 
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => setIsChatOpen(!isChatOpen)}
          className={cn(
            "w-14 h-14 rounded-full shadow-2xl flex items-center justify-center text-white transition-all",
            theme.primary, theme.shadow
          )}
          aria-label={isChatOpen ? t.cancel : t.chatWithGemini}
        >
          {isChatOpen ? <X size={24} /> : <MessageSquare size={24} />}
        </motion.button>
      </div>

      {/* Chatbot Window */}
      <AnimatePresence>
        {isChatOpen && (
          <motion.div 
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-24 right-4 sm:right-6 mb-[env(safe-area-inset-bottom)] w-[calc(100vw-2rem)] sm:w-96 h-[60dvh] max-h-[500px] bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-gray-100 dark:border-slate-800 flex flex-col z-40 overflow-hidden"
          >
            <div className={cn("p-4 text-white flex items-center justify-between gap-2", theme.primary)}>
              <div className="flex items-center gap-2">
                <Sparkles size={18} />
                <h4 className="font-bold">{t.chatWithGemini}</h4>
              </div>
              <button
                type="button"
                onClick={() => setIsChatOpen(false)}
                aria-label="Close chat"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl hover:bg-white/20 transition-colors"
              >
                <X size={18} />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-4 ios-scroll">
              {chatMessages.length === 0 && (
                <div className="text-center py-8 space-y-2">
                  <div className="w-12 h-12 bg-gray-50 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto text-gray-300 dark:text-slate-600">
                    <MessageSquare size={24} />
                  </div>
                  <p className="text-sm text-gray-400 dark:text-slate-500">How can I help you today?</p>
                </div>
              )}
              {chatMessages.map((msg, i) => (
                <div key={i} className={cn(
                  "flex",
                  msg.role === 'user' ? "justify-end" : "justify-start"
                )}>
                  <div className={cn(
                    "max-w-[80%] p-3 rounded-2xl text-sm",
                    msg.role === 'user' 
                      ? cn("text-white", theme.primary) 
                      : "bg-gray-100 dark:bg-slate-800 text-gray-800 dark:text-slate-100"
                  )}>
                    {msg.text}
                  </div>
                </div>
              ))}
              {isChatLoading && (
                <div className="flex justify-start">
                  <div className="bg-gray-100 dark:bg-slate-800 p-3 rounded-2xl">
                    <Loader2 size={16} className="animate-spin text-gray-400" />
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={handleChat} className="p-3 sm:p-4 border-t border-gray-100 dark:border-slate-800 flex gap-2">
              <input 
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={t.chatPlaceholder}
                className="flex-1 px-4 py-2.5 bg-gray-50 dark:bg-slate-800 dark:text-slate-100 rounded-xl text-sm outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
              />
              <button 
                type="submit"
                aria-label="Send message"
                disabled={isChatLoading || !chatInput.trim()}
                className={cn(
                  "min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-white transition-all disabled:opacity-50",
                  theme.primary
                )}
              >
                <Send size={18} />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add Transaction Modal */}
      <AnimatePresence>
        {isAddTransactionModalOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-sm" onClick={() => setIsAddTransactionModalOpen(false)}>
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-slate-900 w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden border border-gray-100 dark:border-slate-800 max-h-[92dvh] flex flex-col"
              style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
            >
              <div className={cn("p-6 text-white flex items-center justify-between", theme.primary)}>
                <div className="flex items-center gap-2">
                  <Plus size={20} />
                  <h3 className="font-bold text-lg">{t.addTransaction}</h3>
                </div>
                <button 
                  onClick={() => setIsAddTransactionModalOpen(false)}
                  aria-label="Close"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-white/20 rounded-xl transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="p-6 overflow-y-auto ios-scroll">
                <form 
                  onSubmit={async (e) => {
                    const saved = await handleAddTransaction(e);
                    if (saved) setIsAddTransactionModalOpen(false);
                  }} 
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                      {t.description}
                    </label>
                    <input 
                      type="text" 
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder={t.placeholderDescription}
                      className="w-full px-4 py-3 rounded-xl border border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-700 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                      {t.amount}
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">{currencySymbol}</span>
                      <input 
                        type="number" 
                        inputMode="decimal"
                        step="any"
                        min="0.01"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder="0.00"
                        className="w-full pl-8 pr-4 py-3 rounded-xl border border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 dark:text-slate-100 tabular-nums focus:bg-white dark:focus:bg-slate-700 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                      {t.paymentMethod}
                    </label>
                    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t.paymentMethod}>
                      {(['cash', 'credit', 'loan'] as const).map((method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setPaymentMethod(method)}
                          className={cn(
                            "min-h-[44px] px-3 py-2 rounded-xl text-sm font-bold border transition-all",
                            paymentMethod === method
                              ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                              : "bg-gray-50 dark:bg-slate-800 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700"
                          )}
                        >
                          {t.paymentMethods[method]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                      {language === 'es' ? 'Moneda' : 'Currency'}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {Array.from(new Set(['USD', 'DOP', currency.toUpperCase()])).slice(0, 3).map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => setTxCurrency(code)}
                          className={cn(
                            "min-h-[44px] px-3 py-2 rounded-xl text-sm font-bold border transition-all",
                            txCurrency.toUpperCase() === code
                              ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                              : "bg-gray-50 dark:bg-slate-800 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700"
                          )}
                        >
                          {code} ({getCurrencySymbol(code)})
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                        {t.purchasedDate}
                      </label>
                      <input 
                        type="date" 
                        value={transactionDate}
                        onChange={(e) => setTransactionDate(e.target.value)}
                        className="w-full min-h-[44px] px-4 py-3 rounded-xl border border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-700 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                        {t.category}
                      </label>
                      <select
                        value={transactionCategory}
                        onChange={(e) => setTransactionCategory(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl border border-gray-100 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                      >
                        <option value="">Auto (AI)</option>
                        {categories.map(cat => (
                          <option key={cat.id} value={cat.name}>{cat.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <button 
                    type="submit"
                    disabled={isLoading || isScanning}
                    className={cn(
                      "w-full h-14 text-white font-bold rounded-xl shadow-lg transition-all active:scale-95 disabled:opacity-50 disabled:active:scale-100 flex items-center justify-center gap-2",
                      theme.primary, theme.shadow, theme.hover
                    )}
                  >
                    <AnimatePresence mode="wait">
                      {isLoading ? (
                        <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2">
                          <Loader2 size={18} className="animate-spin" />
                          <span>{t.loading}</span>
                        </motion.div>
                      ) : (
                        <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2">
                          <Sparkles size={18} />
                          <span>{t.addAndCategorize}</span>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsRecurring(!isRecurring)}
                    className={cn(
                      "w-full h-12 font-bold rounded-xl flex items-center justify-center gap-2 transition-all border-2",
                      isRecurring 
                        ? "bg-emerald-50 border-emerald-500 text-emerald-700" 
                        : "bg-gray-50 border-gray-200 text-gray-500 hover:border-gray-300"
                    )}
                  >
                    <RefreshCw size={18} className={isRecurring ? "animate-spin-slow text-emerald-600" : "text-gray-400"} />
                    {isRecurring ? 'Recurring Transaction' : 'Mark as Recurring'}
                  </button>
                  
                  <div className="relative">
                    <input 
                      type="file" 
                      multiple
                      accept="image/*,application/pdf,.pdf" 
                      onChange={async (e) => {
                        setIsAddTransactionModalOpen(false);
                        await handleScanReceipt(e);
                      }}
                      className="hidden" 
                      id="modal-receipt-upload"
                      disabled={isScanning || isLoading}
                    />
                    <label 
                      htmlFor="modal-receipt-upload"
                      className={cn(
                        "w-full h-14 border-2 border-dashed font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all",
                        theme.border, theme.text, theme.bg, "hover:opacity-80",
                        (isScanning || isLoading) && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      <AnimatePresence mode="wait">
                        {isScanning ? (
                          <motion.div key="scanning" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2">
                            <Loader2 size={18} className="animate-spin" />
                            <span>{t.scanning}</span>
                          </motion.div>
                        ) : (
                          <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2">
                            <Camera size={18} />
                            <span>{t.scanReceipt}</span>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </label>
                  </div>
                  
                  <div className="relative">
                    <input 
                      type="file" 
                      multiple
                      accept="image/*,application/pdf,.pdf"
                      onChange={async (e) => {
                        setIsAddTransactionModalOpen(false);
                        await handleDocumentUpload(e);
                      }}
                      className="hidden" 
                      id="modal-document-upload"
                      disabled={isUploading || isScanning || isLoading}
                    />
                    <label 
                      htmlFor="modal-document-upload"
                      className={cn(
                        "w-full py-4 border-2 border-dashed rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all",
                        "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100",
                        (isUploading || isScanning || isLoading) && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      {isUploading || isScanning ? (
                        <Loader2 size={18} className="animate-spin" />
                      ) : (
                        <Upload size={18} />
                      )}
                      {isUploading || isScanning ? t.scanning : t.uploadDocument}
                    </label>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Modal */}
      <AnimatePresence>
        {editingTransaction && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingTransaction(null)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white dark:bg-slate-900 dark:border dark:border-slate-800 rounded-t-3xl sm:rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[92dvh] overflow-y-auto ios-scroll"
              style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
            >
              <div className="sm:hidden w-10 h-1 bg-gray-300 dark:bg-slate-700 rounded-full mx-auto mb-4" />
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-900 dark:text-white">{t.editTransaction}</h3>
                <button 
                  onClick={() => setEditingTransaction(null)}
                  aria-label="Close"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full transition-colors text-gray-500 dark:text-slate-400"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleUpdateTransaction} className="space-y-6">
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                      {t.description}
                    </label>
                    <input 
                      type="text" 
                      value={editingTransaction.description}
                      onChange={(e) => setEditingTransaction({ ...editingTransaction, description: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl border border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 dark:text-white focus:bg-white dark:focus:bg-slate-700 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                      {t.amount}
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">{currencySymbol}</span>
                      <input 
                        type="number" 
                        inputMode="decimal"
                        step="any"
                        min="0.01"
                        value={editingTransaction.amount}
                        onChange={(e) => setEditingTransaction({ ...editingTransaction, amount: parseFloat(e.target.value) || 0 })}
                        className="w-full pl-8 pr-4 py-3 rounded-xl border border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 dark:text-white tabular-nums focus:bg-white dark:focus:bg-slate-700 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                        required
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                        {t.paymentMethod}
                      </label>
                      <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label={t.paymentMethod}>
                        {(['cash', 'credit', 'loan'] as const).map((method) => {
                          const activeMethod = editingTransaction.paymentMethod || 'cash';
                          return (
                            <button
                              key={method}
                              type="button"
                              onClick={() => setEditingTransaction({ ...editingTransaction, paymentMethod: method })}
                              className={cn(
                                "min-h-[44px] px-2 py-2 rounded-xl text-xs font-bold border transition-all",
                                activeMethod === method
                                  ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                                  : "bg-gray-50 dark:bg-slate-800 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700"
                              )}
                            >
                              {t.paymentMethods[method]}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                        {t.purchasedDate}
                      </label>
                      <input 
                        type="date" 
                        value={editingTransaction.date ? editingTransaction.date.split('T')[0] : ''}
                        onChange={(e) => setEditingTransaction({ ...editingTransaction, date: e.target.value })}
                        className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 dark:text-white focus:bg-white dark:focus:bg-slate-700 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                      {language === 'es' ? 'Moneda' : 'Currency'}
                    </label>
                    <div className="grid grid-cols-2 gap-2 mb-3">
                      {Array.from(new Set(['USD', 'DOP', currency.toUpperCase(), (editingTransaction.currency || currency).toUpperCase()])).slice(0, 4).map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => setEditingTransaction({ ...editingTransaction, currency: code })}
                          className={cn(
                            "min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border transition-all",
                            (editingTransaction.currency || currency).toUpperCase() === code
                              ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                              : "bg-gray-50 dark:bg-slate-800 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700"
                          )}
                        >
                          {code} ({getCurrencySymbol(code)})
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                      {t.category}
                    </label>
                    <select 
                      value={editingTransaction.category}
                      onChange={(e) => setEditingTransaction({ ...editingTransaction, category: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl border border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 dark:text-white focus:bg-white dark:focus:bg-slate-700 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all appearance-none"
                    >
                      {categories.map(cat => (
                        <option key={cat.id} value={cat.name}>{(t.categories_list as any)[cat.name] || cat.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button 
                    type="button"
                    onClick={() => setEditingTransaction(null)}
                    className="flex-1 min-h-[44px] py-3 bg-gray-100 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-gray-600 dark:text-slate-200 font-bold rounded-xl transition-all"
                  >
                    {t.cancel}
                  </button>
                  <button 
                    type="submit"
                    disabled={isLoading}
                    className={cn("flex-1 min-h-[44px] py-3 text-white font-bold rounded-xl shadow-lg transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2", theme.primary, theme.shadow, theme.hover)}
                  >
                    {isLoading ? <Loader2 size={18} className="animate-spin" /> : t.saveChanges}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Categories Modal */}
      <AnimatePresence>
        {isCategoryModalOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCategoryModalOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white dark:bg-slate-900 dark:border dark:border-slate-800 rounded-t-3xl sm:rounded-3xl p-6 sm:p-8 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col"
              style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
            >
              <div className="sm:hidden w-10 h-1 bg-gray-300 dark:bg-slate-700 rounded-full mx-auto mb-4 shrink-0" />
              <div className="flex items-center justify-between mb-6 shrink-0">
                <h3 className="text-xl font-bold text-gray-900 dark:text-white">{t.manageCategories}</h3>
                <button 
                  onClick={() => setIsCategoryModalOpen(false)}
                  aria-label="Close"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full transition-colors text-gray-500 dark:text-slate-400"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-6 overflow-y-auto ios-scroll">
                <form onSubmit={handleAddCategory} className="space-y-3">
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder={t.newCategoryName}
                      className="flex-1 px-4 py-2.5 rounded-xl border border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 dark:text-white focus:bg-white dark:focus:bg-slate-700 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                      required
                    />
                    <input 
                      type="color" 
                      aria-label="Category color"
                      value={newCategoryColor}
                      onChange={(e) => setNewCategoryColor(e.target.value)}
                      className="w-11 h-11 p-1 rounded-xl border border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 cursor-pointer shrink-0"
                    />
                  </div>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm">{currencySymbol}</span>
                      <input 
                        type="number" 
                        inputMode="decimal"
                        step="any"
                        value={newCategoryBudget}
                        onChange={(e) => setNewCategoryBudget(e.target.value)}
                        placeholder={t.monthlyBudget}
                        className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 dark:text-white tabular-nums focus:bg-white dark:focus:bg-slate-700 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"
                      />
                    </div>
                    <button 
                      type="submit"
                      className={cn("min-h-[44px] px-4 py-2 text-white rounded-xl transition-colors flex items-center gap-2", theme.primary, theme.hover)}
                    >
                      <Plus size={20} />
                      <span className="text-sm font-bold">{t.addTransaction}</span>
                    </button>
                  </div>
                </form>

                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                  {categories.map(cat => (
                    <div key={cat.id} className="p-4 bg-gray-50 rounded-2xl border border-gray-100 space-y-3 group">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: cat.color }} />
                          <span className="font-bold text-gray-700">{(t.categories_list as any)[cat.name] || cat.name}</span>
                        </div>
                        <button 
                          onClick={() => handleDeleteCategory(cat.id)}
                          className="p-2 text-gray-400 hover:text-rose-600 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-all"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                      
                      {cat.name !== 'Income' && cat.name !== 'Ingresos' && (
                        <div className="flex items-center gap-3">
                          <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t.monthlyBudget}</label>
                          <div className="relative flex-1">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs">{currencySymbol}</span>
                            <input 
                              type="number"
                              defaultValue={cat.budget}
                              onBlur={(e) => handleUpdateCategoryBudget(cat.id, parseFloat(e.target.value) || 0)}
                              className="w-full pl-6 pr-3 py-1.5 text-sm rounded-lg border border-gray-200 bg-white focus:ring-2 focus:ring-emerald-500/20 outline-none"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Verify OCR Modal */}
      <AnimatePresence>
        {isVerifyModalOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setIsVerifyModalOpen(false);
                setPendingOcrTransactions([]);
              }}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-t-3xl sm:rounded-3xl p-6 sm:p-8 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
              style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className={cn("p-2 rounded-lg text-white", theme.primary)}>
                    <CheckCircle2 size={20} />
                  </div>
                  <h3 className="text-xl font-bold">{t.verifyOcr}</h3>
                </div>
                <button 
                  onClick={() => {
                    setIsVerifyModalOpen(false);
                    setPendingOcrTransactions([]);
                  }}
                  className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              <p className="text-sm text-gray-500 mb-6">{t.ocrResults}</p>

              <div className="flex-1 overflow-y-auto space-y-3 pr-2 custom-scrollbar">
                {pendingOcrTransactions.map((tx, idx) => (
                  <div key={tx.id} className="p-3 sm:p-4 bg-gray-50 dark:bg-slate-800/70 rounded-2xl border border-gray-100 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-3 items-center">
                    <div className="sm:col-span-3 min-w-0">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">{t.description}</label>
                      <input 
                        type="text" 
                        required
                        value={tx.description}
                        onChange={(e) => {
                          const updated = [...pendingOcrTransactions];
                          updated[idx] = { ...tx, description: e.target.value };
                          setPendingOcrTransactions(updated);
                        }}
                        className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500/20 outline-none min-w-0"
                      />
                    </div>
                    <div className="sm:col-span-2 min-w-0">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">{t.amount}</label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs">{currencySymbol}</span>
                        <input 
                          type="number" 
                          inputMode="decimal"
                          step="any"
                          min="0.01"
                          required
                          value={tx.amount}
                          onChange={(e) => {
                            const updated = [...pendingOcrTransactions];
                            updated[idx] = { ...tx, amount: parseFloat(e.target.value) || 0 };
                            setPendingOcrTransactions(updated);
                          }}
                          className="w-full pl-6 pr-2 py-2 text-sm rounded-xl border border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500/20 outline-none min-w-0"
                        />
                      </div>
                    </div>
                    <div className="sm:col-span-2 min-w-0">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">{t.paymentMethod}</label>
                      <select
                        required
                        value={tx.paymentMethod || 'cash'}
                        onChange={(e) => {
                          const updated = [...pendingOcrTransactions];
                          updated[idx] = { ...tx, paymentMethod: e.target.value as PaymentMethod };
                          setPendingOcrTransactions(updated);
                        }}
                        className="w-full px-2.5 py-2 text-sm rounded-xl border border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500/20 outline-none min-w-0"
                      >
                        <option value="cash">{t.paymentMethods.cash}</option>
                        <option value="credit">{t.paymentMethods.credit}</option>
                        <option value="loan">{t.paymentMethods.loan}</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2 min-w-0">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">{t.purchasedDate}</label>
                      <input
                        type="date"
                        required
                        value={tx.date ? tx.date.split('T')[0] : ''}
                        onChange={(e) => {
                          const updated = [...pendingOcrTransactions];
                          updated[idx] = { ...tx, date: e.target.value };
                          setPendingOcrTransactions(updated);
                        }}
                        className="w-full px-2.5 py-2 text-sm rounded-xl border border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500/20 outline-none min-w-0"
                      />
                    </div>
                    <div className="sm:col-span-2 min-w-0">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">{t.category}</label>
                      <select 
                        value={tx.category}
                        onChange={(e) => {
                          const updated = [...pendingOcrTransactions];
                          updated[idx] = { ...tx, category: e.target.value };
                          setPendingOcrTransactions(updated);
                        }}
                        className="w-full px-2.5 py-2 text-sm rounded-xl border border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500/20 outline-none appearance-none min-w-0"
                      >
                        {categories.map(c => <option key={c.id} value={c.name}>{(t.categories_list as any)[c.name] || c.name}</option>)}
                      </select>
                    </div>
                    <div className="sm:col-span-1 flex justify-center">
                      <button 
                        onClick={() => setPendingOcrTransactions(prev => prev.filter((_, i) => i !== idx))}
                        className="p-2 text-gray-400 hover:text-rose-600 transition-colors"
                        aria-label="Remove"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                    {ocrDuplicates.has(tx.id) && (() => {
                      const match = ocrDuplicates.get(tx.id)!;
                      return (
                        <p className="sm:col-span-11 flex items-start gap-2 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                          <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                          <span>{t.duplicates.scanRow(formatCurrency(match.amount), match.description, shortDate(match.date))}</span>
                        </p>
                      );
                    })()}
                  </div>
                ))}
              </div>

              {ocrDuplicatePrompt ? (
                <div className="pt-6 border-t border-gray-100 mt-4 space-y-3">
                  <p className="flex items-start gap-2 text-sm font-medium text-amber-800">
                    <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                    <span>{t.duplicates.scanSummary(ocrDuplicates.size)}</span>
                  </p>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => handleConfirmOcr('saveAll')}
                      disabled={isLoading}
                      className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold rounded-xl transition-all disabled:opacity-50"
                    >
                      {t.duplicates.saveAll}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConfirmOcr('skipDuplicates')}
                      disabled={isLoading}
                      className={cn("flex-1 py-3 text-white font-bold rounded-xl shadow-lg transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2", theme.primary, theme.shadow, theme.hover)}
                    >
                      {isLoading ? <Loader2 size={18} className="animate-spin" /> : t.duplicates.skipDuplicates}
                    </button>
                  </div>
                </div>
              ) : (
              <div className="flex gap-3 pt-6 border-t border-gray-100 mt-4">
                <button 
                  type="button"
                  onClick={() => {
                    setIsVerifyModalOpen(false);
                    setPendingOcrTransactions([]);
                  }}
                  className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold rounded-xl transition-all"
                >
                  {t.cancel}
                </button>
                <button 
                  onClick={() => handleConfirmOcr()}
                  disabled={isLoading || pendingOcrTransactions.length === 0}
                  className={cn("flex-1 py-3 text-white font-bold rounded-xl shadow-lg transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2", theme.primary, theme.shadow, theme.hover)}
                >
                  {isLoading ? <Loader2 size={18} className="animate-spin" /> : t.confirmAndSave}
                </button>
              </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Profile photo: opened by tapping the photo in the header or menu */}
      {isPhotoModalOpen && user && (
        <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="Profile photo">
          <div className="absolute inset-0 bg-black/40" onClick={() => setIsPhotoModalOpen(false)} />
          <div
            className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl"
            style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
          >
            <button
              type="button"
              onClick={() => setIsPhotoModalOpen(false)}
              className="absolute top-4 right-4 p-2 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-slate-800"
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <ProfileAvatarUpload
              userId={user.id}
              userEmail={user.email}
              currentAvatarUrl={profilePhotoUrl}
              startWithOptions
              onAvatarUpdated={(url) => { handleAvatarUpdated(url); setIsPhotoModalOpen(false); }}
            />
          </div>
        </div>
      )}

      {/* First-time signup onboarding (name, profession, currency, goal) */}
      {showWelcomeOnboarding && (
        <Suspense fallback={null}>
          <WelcomeOnboarding
            isOpen={showWelcomeOnboarding}
            onComplete={handleCompleteOnboarding}
            onSkip={() => {
              setShowWelcomeOnboarding(false);
              if (user) localStorage.setItem(`onboarding_completed_${user.id}`, 'true');
            }}
          />
        </Suspense>
      )}

      {/* Profile, profession, currency, country, number style, language and appearance */}
      <AppPreferences
        isOpen={isPreferencesOpen}
        onClose={() => setIsPreferencesOpen(false)}
        value={{ country, currency, numberFormat, language, themeMode, profession: userProfile?.profession || 'eco' }}
        onChange={handlePreferencesChange}
        notifications={notificationPrefs}
        onNotificationsChange={handleNotificationPrefsChange}
        onResetData={user ? handleResetData : undefined}
      />

      {/* After a "reset password" email link */}
      <SetNewPasswordSheet />

      {/* Typed-in entry that matches one already saved */}
      {manualDuplicate && (
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="duplicate-title">
          <div className="absolute inset-0 bg-black/40" onClick={() => setManualDuplicate(null)} />
          <div
            className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl"
            style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
          >
            <div className="flex items-center gap-2 mb-3 text-amber-600">
              <AlertTriangle size={20} />
              <h3 id="duplicate-title" className="text-lg font-bold text-gray-900 dark:text-white">{t.duplicates.title}</h3>
            </div>
            <p className="text-sm text-gray-600 dark:text-slate-300 mb-6">
              {t.duplicates.manual(formatCurrency(manualDuplicate.amount), manualDuplicate.description, shortDate(manualDuplicate.date))}
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setManualDuplicate(null)}
                className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 font-bold rounded-xl transition-all"
              >
                {t.duplicates.dontSave}
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={async () => {
                  const saved = await handleAddTransaction(undefined, { allowDuplicate: true });
                  if (saved) setIsAddTransactionModalOpen(false);
                }}
                className={cn("flex-1 py-3 text-white font-bold rounded-xl shadow-lg transition-all active:scale-95 disabled:opacity-50", theme.primary, theme.shadow, theme.hover)}
              >
                {t.duplicates.saveAnyway}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pricing Modal */}
      <AnimatePresence>
          {isPricingModalOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsPricingModalOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-5xl bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-6 sm:p-8 shadow-2xl overflow-hidden flex flex-col max-h-[85dvh]"
              style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
            >
                <div className="p-6 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between bg-gray-50 dark:bg-slate-900">
                  <div className="flex items-center gap-3">
                    <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center text-white", theme.primary)}>
                      <CreditCard size={24} />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-gray-900 dark:text-white">{t.pricing}</h2>
                      <p className="text-sm text-gray-500 dark:text-slate-400">{t.currentPlan}: <span className={cn("font-bold uppercase", theme.text)}>{userProfile?.subscription}</span></p>
                    </div>
                  </div>
                  <button 
                    onClick={() => setIsPricingModalOpen(false)}
                    aria-label="Close"
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-white dark:hover:bg-slate-800 rounded-xl transition-colors text-gray-400 hover:text-gray-600 dark:hover:text-slate-200"
                  >
                    <X size={24} />
                  </button>
                </div>

                <div className="p-8 overflow-y-auto custom-scrollbar">
                  {!isNativeAndroid() && userProfile?.subscription === 'free' && promoAvailable && mango12BannerVisible(foundingOffer) && (
                    <motion.button
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.99 }}
                      onClick={() => {
                        setAppliedPromo('MANGO12');
                        setPromoCodeInput('MANGO12');
                        setPromoError(null);
                      }}
                      className="w-full mb-8 p-6 bg-linear-to-r from-amber-400 to-orange-500 rounded-2xl text-white flex items-center justify-between shadow-lg shadow-orange-500/20 group"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                          <Sparkles size={24} />
                        </div>
                        <div className="text-left">
                          <h3 className="font-bold text-lg">{t.first15Promo}</h3>
                          <p className="text-sm text-white/80">Tap Claim Now and code MANGO12 is applied for you.</p>
                        </div>
                      </div>
                      <div className="bg-white text-orange-600 px-4 py-2 rounded-xl font-bold text-sm group-hover:bg-orange-50 transition-colors">
                        Claim Now
                      </div>
                    </motion.button>
                  )}

                  {trialEndedUnpaid && (
                    <div className="mb-6 p-5 rounded-2xl border border-amber-200 bg-amber-50">
                      <p className="font-bold text-gray-900">{t.trialEndedTitle}</p>
                      <p className="text-sm text-gray-600 mt-1">{t.trialEndedBody}</p>
                    </div>
                  )}
                  {!isNativeAndroid() && subscriptionInfo?.status === 'trialing' && trialCountdown && !subscriptionInfo.cancelAtPeriodEnd && (
                    <div className="mb-6 p-5 rounded-2xl border border-amber-200 bg-amber-50">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="font-bold text-gray-900">{t.trialEndsIn} {trialCountdown}</p>
                          <p className="text-sm text-gray-600">
                            {t.trialFirstCharge} {subscriptionInfo.trialEndsAt ? new Date(subscriptionInfo.trialEndsAt).toLocaleDateString(language === 'es' ? 'es-ES' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''}
                          </p>
                        </div>
                        <button onClick={handleCancelSubscription} disabled={isCheckoutLoading} className="px-4 py-2 rounded-xl bg-white border border-amber-300 text-amber-700 text-sm font-bold shrink-0">
                          {t.trialCancel}
                        </button>
                      </div>
                    </div>
                  )}
                  {!isNativeAndroid() && subscriptionInfo?.hasSubscription && subscriptionInfo.cancelAtPeriodEnd && (
                    <div className="mb-6 p-5 rounded-2xl border border-gray-200 bg-gray-50">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="font-bold text-gray-900">
                            {t.trialEndsOn} {subscriptionInfo.currentPeriodEnd ? new Date(subscriptionInfo.currentPeriodEnd).toLocaleDateString(language === 'es' ? 'es-ES' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''}
                          </p>
                          <p className="text-sm text-gray-600">{t.trialNotCharged}</p>
                        </div>
                        <button onClick={handleResumeSubscription} disabled={isCheckoutLoading} className="px-4 py-2 rounded-xl bg-gray-900 text-white text-sm font-bold shrink-0">
                          {t.trialKeepPlan}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Monthly / Annual toggle — annual is 30% off the 12-month total, already in the yearly price. */}
                  <div className="flex flex-col items-center mb-6">
                    <div className="inline-flex rounded-xl border border-gray-200 bg-gray-50 p-1">
                      <button
                        onClick={() => setBillingPeriod('monthly')}
                        className={cn("px-5 py-2 rounded-lg text-sm font-bold transition-colors", billingPeriod === 'monthly' ? "bg-gray-900 text-white" : "text-gray-600 hover:text-gray-900")}
                      >
                        {t.billingMonthly}
                      </button>
                      <button
                        onClick={() => setBillingPeriod('annual')}
                        className={cn("px-5 py-2 rounded-lg text-sm font-bold transition-colors flex items-center gap-2", billingPeriod === 'annual' ? "bg-gray-900 text-white" : "text-gray-600 hover:text-gray-900")}
                      >
                        {t.billingAnnual}
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-bold uppercase tracking-wide">{t.annualSaveBadge}</span>
                      </button>
                    </div>
                    {billingPeriod === 'annual' && (
                      <p className="mt-2 text-xs text-gray-500 text-center">{t.annualNote}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    {[
                      { id: 'solo', name: t.soloSaver, trial: true, features: t.features.solo },
                      { id: 'family', name: t.familyFinance, trial: true, features: t.features.family },
                      { id: 'startup', name: t.startupSage, trial: true, features: t.features.startup },
                      { id: 'enterprise', name: t.enterpriseEdge, trial: true, features: t.features.enterprise },
                    ].map((plan) => {
                      const annualPrice = PLAN_PRICES[plan.id].annual;
                      // Annual price divided by 12, rounded to cents:
                      // Solo $6.98, Family $11.88, Startup $20.98, Enterprise $55.98.
                      const annualPerMonth = (parseFloat(annualPrice) / 12).toFixed(2);
                      const storePrice = inAppBilling ? appStorePrices[storeProductId(plan.id, billingPeriod)] : undefined;
                      const displayPrice = storePrice || (billingPeriod === 'annual' ? formatCurrency(annualPrice) : formatCurrency(PLAN_PRICES[plan.id].monthly));
                      return (
                      <div 
                        key={plan.id}
                        className={cn(
                          "p-6 rounded-2xl border transition-all flex flex-col text-center",
                          userProfile?.subscription === plan.id ? cn("border-2", theme.border, theme.bg) : "border-gray-100 hover:border-gray-200"
                        )}
                      >
                        <h3 className="font-bold text-gray-900 mb-1">{plan.name}</h3>
                        <div className="flex items-baseline justify-center gap-1 mb-1">
                          <span className="text-2xl font-bold text-gray-900">{displayPrice}</span>
                          <span className="text-xs text-gray-500">{billingPeriod === 'annual' ? t.perYear : '/mo'}</span>
                        </div>
                        {billingPeriod === 'annual' && !storePrice && (
                          <p className="text-xs text-gray-500 mb-3">{t.annualPerMonth(formatCurrency(annualPerMonth))}</p>
                        )}
                        {(billingPeriod === 'monthly' || storePrice) && <div className="mb-3" />}
                        
                        {plan.trial && (
                          <div className={cn("mb-4 px-2 py-1 text-[10px] font-bold rounded-md uppercase tracking-wider text-center", theme.bg, theme.text)}>
                            {t.freeTrial}
                          </div>
                        )}

                        <ul className="space-y-3 mb-8 flex-1">
                          {plan.features.map((f, i) => (
                            <li key={i} className="flex items-center justify-center gap-2 text-xs text-gray-600 text-center">
                              <CheckCircle2 size={14} className={cn(theme.text, "shrink-0")} />
                              {f}
                            </li>
                          ))}
                        </ul>

                        <button
                          onClick={() => userProfile?.subscription === plan.id ? handleManageSubscription() : handleSubscribe(plan.id)}
                          disabled={isCheckoutLoading}
                          className={cn(
                            "w-full py-2 rounded-xl font-bold text-sm transition-all",
                            userProfile?.subscription === plan.id 
                              ? cn("border-2", theme.border, theme.text, "bg-transparent hover:bg-gray-50 cursor-pointer")
                              : cn("text-white", theme.primary, theme.hover)
                          )}
                        >
                          {isCheckoutLoading 
                            ? t.redirectingToCheckout
                            : userProfile?.subscription === plan.id 
                              ? t.manageSubscription 
                              : t.subscribe}
                        </button>

                        {!inAppBilling && !isNativeAndroid() && userProfile?.subscription !== plan.id && (
                          <div className="mt-3 text-center">
                            <button
                              onClick={() => handleSubscribe(plan.id, true)}
                              disabled={isCheckoutLoading}
                              className="text-xs font-semibold text-gray-500 hover:text-gray-800 underline underline-offset-2 transition-colors"
                            >
                              {t.tryFreeNoCard}
                            </button>
                            {billingPeriod === 'monthly' && (
                              <p className="mt-1 text-[11px] leading-snug text-gray-400">
                                {t.oneTimeDiscountNote}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                      );
                    })}
                  </div>

                  {inAppBilling && (
                    <div className="mt-6 text-center space-y-3">
                      <button
                        onClick={handleRestoreApplePurchases}
                        disabled={isCheckoutLoading}
                        className="text-sm font-semibold text-gray-700 underline underline-offset-2"
                      >
                        {language === 'es' ? 'Restaurar compras' : 'Restore Purchases'}
                      </button>
                      <p className="text-[11px] leading-snug text-gray-400 max-w-xl mx-auto">
                        {language === 'es'
                          ? 'El pago se carga a tu cuenta de Apple al confirmar. La suscripción se renueva automáticamente salvo que la canceles al menos 24 horas antes del fin del período. Adminístrala en Ajustes de tu cuenta de Apple.'
                          : 'Payment is charged to your Apple ID at confirmation. The subscription renews automatically unless cancelled at least 24 hours before the end of the current period. Manage or cancel it in your Apple ID settings.'}
                        {' '}
                        <a href="https://mango.isaac-trinidad.work/terms.html" target="_blank" rel="noopener noreferrer" className="underline">{language === 'es' ? 'Términos' : 'Terms of Use'}</a>
                        {' · '}
                        <a href="https://mango.isaac-trinidad.work/privacy.html" target="_blank" rel="noopener noreferrer" className="underline">{language === 'es' ? 'Privacidad' : 'Privacy Policy'}</a>
                      </p>
                    </div>
                  )}

                  {isNativeAndroid() && (
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={handleRestorePurchases}
                        disabled={isCheckoutLoading}
                        className="px-4 py-2 rounded-xl border border-gray-200 dark:border-slate-700 text-xs font-semibold text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors"
                      >
                        {language === 'es' ? 'Restaurar compras' : 'Restore Purchases'}
                      </button>
                      {userProfile?.subscription && userProfile.subscription !== 'free' && (
                        <button
                          type="button"
                          onClick={handleManageSubscription}
                          disabled={isCheckoutLoading}
                          className="px-4 py-2 rounded-xl border border-gray-200 dark:border-slate-700 text-xs font-semibold text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors"
                        >
                          {language === 'es' ? 'Administrar en Google Play' : 'Manage in Google Play'}
                        </button>
                      )}
                    </div>
                  )}

                  {!inAppBilling && !isNativeAndroid() && foundingOffer && (
                    <FoundingOfferBanner
                      status={foundingOffer}
                      t={t}
                      isTrialing={subscriptionInfo?.status === 'trialing'}
                      onClaimed={() => {
                        apiGet<FoundingOfferStatus>('/api/founding-offer-status')
                          .then((data) => setFoundingOffer(data))
                          .catch(() => {});
                      }}
                    />
                  )}

                  {!inAppBilling && !isNativeAndroid() && (
                    <>
                      <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <input
                          value={promoCodeInput}
                          onChange={(e) => { setPromoCodeInput(e.target.value); setPromoError(null); }}
                          placeholder={t.promoPlaceholder}
                          disabled={!!appliedPromo || isCheckoutLoading}
                          className="flex-1 px-4 py-2 rounded-xl border border-gray-200 text-sm outline-none focus:border-gray-400 uppercase"
                        />
                        {appliedPromo ? (
                          <span className="px-4 py-2 rounded-xl bg-green-50 text-green-700 text-sm font-bold text-center">{t.promoApplied(appliedPromo, PROMO_MONTHS[appliedPromo])}</span>
                        ) : (
                          <button
                            onClick={() => {
                              const code = promoCodeInput.trim().toUpperCase();
                              if (!(code in PROMO_MONTHS)) {
                                setPromoError(t.promoInvalid);
                                return;
                              }
                              // Offer schedule (Isaac, Nov 18): the founding
                              // offer (MANGO5/MANGO3) runs through Dec 6 and
                              // MANGO12 is paused Nov 19 – Dec 6, then capped
                              // at 100 from Dec 7. The server enforces it at
                              // checkout; this is the early, friendly error.
                              if (code === 'MANGO12' && foundingOffer?.mango12) {
                                if (foundingOffer.mango12.status === 'paused') {
                                  setPromoError(t.promoMango12Paused);
                                  return;
                                }
                                if (foundingOffer.mango12.status === 'ended') {
                                  setPromoError(t.promoMango12Ended);
                                  return;
                                }
                              }
                              if ((code === 'MANGO5' || code === 'MANGO3') && foundingOffer?.phase === 'mango12') {
                                setPromoError(t.promoFoundingEnded);
                                return;
                              }
                              setAppliedPromo(code);
                              setPromoError(null);
                            }}
                            disabled={isCheckoutLoading}
                            className="px-4 py-2 rounded-xl bg-gray-900 text-white text-sm font-bold"
                          >
                            {t.promoApply}
                          </button>
                        )}
                      </div>
                      {promoError && <p className="mt-2 text-xs text-red-500">{promoError}</p>}
                    </>
                  )}

                  {myReferralCode && myReferralLink && (
                    <div className="mt-6 p-6 rounded-2xl border border-gray-100 bg-gray-50">
                      <h3 className="font-bold text-gray-900 mb-1">{t.referTitle}</h3>
                      <p className="text-sm text-gray-600 mb-4">{t.referBody}</p>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          readOnly
                          value={myReferralCode}
                          onFocus={(e) => e.target.select()}
                          className="flex-1 px-4 py-2 rounded-xl border border-gray-200 bg-white text-sm font-mono"
                        />
                        <button
                          onClick={async () => {
                            try { await navigator.clipboard.writeText(myReferralLink); } catch { /* clipboard unavailable; the code is selectable above */ }
                            setReferralCopied(true);
                            setTimeout(() => setReferralCopied(false), 2000);
                          }}
                          className="px-4 py-2 rounded-xl bg-gray-900 text-white text-sm font-bold"
                        >
                          {referralCopied ? t.referCopied : t.referCopy}
                        </button>
                      </div>
                      <p className="mt-2 text-xs text-gray-400 break-all">{myReferralLink}</p>
                      {referralStats && (
                        <div className="mt-4 pt-4 border-t border-gray-200">
                          <div className="flex gap-4 text-center">
                            <div className="flex-1">
                              <div className="text-lg font-bold text-gray-900">{referralStats.totalReferred}</div>
                              <div className="text-xs text-gray-500">{t.referStatsReferred}</div>
                            </div>
                            <div className="flex-1">
                              <div className="text-lg font-bold text-gray-900">${referralStats.creditsEarnedDollars}</div>
                              <div className="text-xs text-gray-500">{t.referStatsEarned}</div>
                            </div>
                            <div className="flex-1">
                              <div className="text-lg font-bold text-gray-900">${referralStats.creditsPendingDollars}</div>
                              <div className="text-xs text-gray-500">{t.referStatsComing}</div>
                            </div>
                          </div>
                          {referralMilestone && (
                            <div className="mt-4">
                              <div className="flex items-center justify-between gap-2 text-xs mb-1">
                                <span className="font-bold text-gray-700">{t.referGoalTitle}</span>
                                <span className="text-gray-500 shrink-0">
                                  {referralMilestone.next !== null
                                    ? t.referGoalLine(referralStats.totalReferred, referralMilestone.next)
                                    : t.referGoalDone}
                                </span>
                              </div>
                              <div className="h-2 w-full bg-gray-200 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-emerald-500 rounded-full"
                                  style={{ width: `${Math.round(referralMilestone.progress * 100)}%` }}
                                />
                              </div>
                              {referralMilestone.next !== null && referralMilestone.next - referralStats.totalReferred > 0 && (
                                <p className="mt-1 text-xs text-gray-500">
                                  {t.referGoalMore(referralMilestone.next - referralStats.totalReferred)}
                                </p>
                              )}
                            </div>
                          )}
                          {referralStats.nextCreditDate && (
                            <p className="mt-3 text-xs text-gray-600 text-center">
                              {t.referNextCredit} {new Date(referralStats.nextCreditDate + 'T00:00:00').toLocaleDateString(language === 'es' ? 'es-ES' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                            </p>
                          )}
                          {referralStats.referrals.length > 0 && (
                            <div className="mt-3 space-y-1">
                              {referralStats.referrals.map((r, i) => (
                                <p key={i} className="text-xs text-gray-600">
                                  {r.state === 'earned'
                                    ? t.referCreditApplied
                                    : r.state === 'ended'
                                      ? t.referEnded
                                      : `${t.referMonth} ${r.monthsPaid} ${t.referMonthOf} 3${r.creditDate ? ` — ${new Date(r.creditDate + 'T00:00:00').toLocaleDateString(language === 'es' ? 'es-ES' : 'en-US', { month: 'short', day: 'numeric' })}` : ''}`}
                                </p>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

      {/* Reusable Confirmation Modal */}
      <AnimatePresence>
        {confirmDialog && (
          <div className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 border border-gray-100"
            >
              <p className="text-gray-800 font-medium text-sm mb-6 leading-relaxed">
                {confirmDialog.message}
              </p>
              <div className="flex gap-3">
                <button 
                  onClick={() => setConfirmDialog(null)}
                  className="flex-1 py-2.5 rounded-xl font-semibold text-sm bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors"
                >
                  {t.cancel}
                </button>
                <button 
                  onClick={confirmDialog.onConfirm}
                  className={cn(
                    "flex-1 py-2.5 rounded-xl font-semibold text-sm text-white transition-colors flex items-center justify-center gap-2",
                    "bg-rose-600 hover:bg-rose-700"
                  )}
                >
                  {language === 'en' ? 'Confirm' : 'Confirmar'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Upgrade warning for paid features */}
      <AnimatePresence>
        {upgradePrompt && (
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
            onClick={() => setUpgradePrompt(null)}
          >
            <motion.div
              role="alertdialog"
              aria-labelledby="upgrade-prompt-title"
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="w-full max-w-sm bg-white dark:bg-slate-900 text-gray-900 dark:text-slate-100 rounded-3xl shadow-2xl p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <ShieldAlert size={22} />
                </div>
                <h3 id="upgrade-prompt-title" className="text-lg font-bold">{t.upgradeRequired}</h3>
              </div>
              <p className="text-sm text-gray-600 dark:text-slate-300 leading-relaxed">
                {language === 'es'
                  ? `${upgradePrompt.feature} es una función de pago y tu plan actual no la incluye.${planDisplayName(upgradePrompt.plan) ? ` Actualiza a ${planDisplayName(upgradePrompt.plan)} o superior para desbloquearla.` : ' Actualiza tu plan para desbloquearla.'}`
                  : `${upgradePrompt.feature} is a paid feature and your current plan doesn't include it.${planDisplayName(upgradePrompt.plan) ? ` Upgrade to ${planDisplayName(upgradePrompt.plan)} or higher to unlock it.` : ' Upgrade your plan to unlock it.'}`}
              </p>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => setUpgradePrompt(null)}
                  className="flex-1 px-4 py-3 rounded-xl text-sm font-semibold text-gray-600 dark:text-slate-300 bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors"
                >
                  {language === 'es' ? 'Ahora no' : 'Not now'}
                </button>
                <button
                  onClick={() => {
                    setUpgradePrompt(null);
                    setIsPricingModalOpen(true);
                  }}
                  className={cn("flex-1 px-4 py-3 rounded-xl text-sm font-bold text-white transition-all hover:opacity-90", theme.primary)}
                >
                  {t.upgradePlan}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Help Center */}
      {isHelpOpen && (
        <Suspense fallback={null}>
          <HelpCenter 
            isOpen={isHelpOpen} 
            onClose={() => setIsHelpOpen(false)}
            onStartTutorial={() => setIsTutorialOpen(true)}
          />
        </Suspense>
      )}

      {/* Tutorial Wizard */}
      {isTutorialOpen && (
        <Suspense fallback={null}>
          <TutorialWizard
            isOpen={isTutorialOpen}
            onClose={() => {
              setIsTutorialOpen(false);
              if (user) {
                localStorage.setItem(`tutorial_completed_${user.id}`, 'true');
              }
            }}
            onComplete={() => {
              // Save to both database and localStorage
              if (user) {
                db.updateUserProfile(user.id, { tutorial_completed: true });
                localStorage.setItem(`tutorial_completed_${user.id}`, 'true');
                setUserProfile(prev => prev ? { ...prev, tutorialCompleted: true } : prev);
              }
            }}
          />
        </Suspense>
      )}

      {/* Vendor Negotiator Modal */}
      {isVendorNegotiatorOpen && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm" onClick={() => setIsVendorNegotiatorOpen(false)}>
          <div className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()} style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}>
            <div className="sticky top-0 bg-white border-b border-gray-100 p-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">AI Vendor Negotiator</h2>
              <button onClick={() => setIsVendorNegotiatorOpen(false)} className="p-2 hover:bg-gray-100 rounded-full">
                <X size={20} />
              </button>
            </div>
            <div className="p-6">
              <Suspense fallback={<div className="p-8 flex justify-center"><Loader2 className="animate-spin text-emerald-600" size={24} /></div>}>
                <VendorNegotiator 
                  currencySymbol={currencySymbol}
                  theme={theme}
                />
              </Suspense>
            </div>
          </div>
        </div>
      )}

      {/* Departmental Buckets Modal */}
      {isDepartmentalBucketsOpen && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm" onClick={() => setIsDepartmentalBucketsOpen(false)}>
          <div className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()} style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}>
            <div className="sticky top-0 bg-white border-b border-gray-100 p-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">Departmental Budget Buckets</h2>
              <button onClick={() => setIsDepartmentalBucketsOpen(false)} className="p-2 hover:bg-gray-100 rounded-full">
                <X size={20} />
              </button>
            </div>
            <div className="p-6">
              <Suspense fallback={<div className="p-8 flex justify-center"><Loader2 className="animate-spin text-emerald-600" size={24} /></div>}>
                <DepartmentalBuckets 
                  currencySymbol={currencySymbol}
                  theme={theme}
                />
              </Suspense>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Scanner Modal */}
      {isReceiptScannerOpen && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm" onClick={() => setIsReceiptScannerOpen(false)}>
          <div className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()} style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}>
            <div className="sticky top-0 bg-white border-b border-gray-100 p-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">Receipt Scanner</h2>
              <button onClick={() => setIsReceiptScannerOpen(false)} className="p-2 hover:bg-gray-100 rounded-full">
                <X size={20} />
              </button>
            </div>
            <div className="p-6">
              <Suspense fallback={<div className="p-8 flex justify-center"><Loader2 className="animate-spin text-emerald-600" size={24} /></div>}>
                <ReceiptScanner 
                  currencySymbol={currencySymbol}
                  // The ReceiptScanner now returns an array of Transaction objects
                  onScanComplete={(transactions) => {
                    // When ReceiptScanner completes, it passes an array of transactions
                    // We can then use App.tsx's existing verification flow
                    setPendingOcrTransactions(transactions);
                    setIsVerifyModalOpen(true);
                    setMonthlyUsage(prev => ({ ...prev, receiptScans: prev.receiptScans + 1 }));
                    // Close the ReceiptScanner modal after it completes its job
                    setIsReceiptScannerOpen(false);
                  }}
                  // You would need to fetch and format actual scanned receipts if you want to display them in ReceiptScanner's "Recent Scans"
                  scannedReceipts={[]} 
                  theme={theme}
                />
              </Suspense>
            </div>
          </div>
        </div>
      )}

      {/* Friday Finance Meeting Modal */}
      {isFridayMeetingOpen && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm" onClick={() => setIsFridayMeetingOpen(false)}>
          <div className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()} style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}>
            <div className="sticky top-0 bg-white border-b border-gray-100 p-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">Friday Finance Meeting</h2>
              <button onClick={() => setIsFridayMeetingOpen(false)} className="p-2 hover:bg-gray-100 rounded-full">
                <X size={20} />
              </button>
            </div>
            <div className="p-6">
              <Suspense fallback={<div className="p-8 flex justify-center"><Loader2 className="animate-spin text-emerald-600" size={24} /></div>}>
                <FridayFinanceMeeting 
                  familyBalance={totalBalance}
                  currencySymbol={currencySymbol}
                  theme={theme}
                />
              </Suspense>
            </div>
          </div>
        </div>
      )}

      {/* Phones in a mobile browser: install Mango first (skippable) */}
      {user && <InstallGate strings={t.install} language={language} />}

      {/* Wealth: net worth, portfolio, retirement, stock options */}
      {isWealthOpen && user && (
        <Suspense fallback={null}>
          <WealthHub
            userId={user.id}
            currency={currency || 'USD'}
            currencySymbol={currencySymbol}
            planRank={planRank}
            onClose={() => setIsWealthOpen(false)}
            onUpgrade={(feature, plan) => { setIsWealthOpen(false); handleNamedUpgrade(feature, plan); }}
            onItemsChange={setNetWorthItems}
          />
        </Suspense>
      )}

      {/* Budget and planning: budgets, calendar, cash flow, report card */}
      {planHubTab && (
        <Suspense fallback={null}>
          <PlanHub
            transactions={primaryCurrencyTransactions}
            categories={categories}
            currency={currency || 'USD'}
            currencySymbol={currencySymbol}
            planRank={planRank}
            initialTab={planHubTab}
            onClose={() => setPlanHubTab(null)}
            onUpgrade={(feature, plan) => { setPlanHubTab(null); handleNamedUpgrade(feature, plan); }}
            onSetBudget={handleSetBudget}
          />
        </Suspense>
      )}

      {/* Money Tools */}
      {isMoneyToolsOpen && (
        <Suspense fallback={null}>
          <MoneyToolsHub
            onClose={() => setIsMoneyToolsOpen(false)}
            transactions={transactions}
            categories={categories}
            goals={goals}
            currencySymbol={currencySymbol}
            theme={theme}
          />
        </Suspense>
      )}

      {/* Tax Calculator Modal */}
      {isTaxCalculatorOpen && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm" onClick={() => setIsTaxCalculatorOpen(false)}>
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-white dark:bg-slate-900 border-b border-gray-100 dark:border-slate-800 p-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900 dark:text-slate-100">Tax Liability Calculator</h2>
              <button onClick={() => setIsTaxCalculatorOpen(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full">
                <X size={20} />
              </button>
            </div>
            <div className="p-6">
              <Suspense fallback={<div className="p-8 flex justify-center"><Loader2 className="animate-spin text-emerald-600" size={24} /></div>}>
                <TaxCalculator 
                  totalIncome={totalIncome}
                  totalExpenses={totalExpenses}
                  currencySymbol={currencySymbol}
                  theme={theme}
                />
              </Suspense>
            </div>
          </div>
        </div>
      )}

      {/* 1099 Generator Modal */}
      {is1099GeneratorOpen && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm" onClick={() => setIs1099GeneratorOpen(false)}>
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-white dark:bg-slate-900 border-b border-gray-100 dark:border-slate-800 p-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900 dark:text-slate-100">1099-NEC Assistant</h2>
              <button onClick={() => setIs1099GeneratorOpen(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full">
                <X size={20} />
              </button>
            </div>
            <div className="p-6">
              <Suspense fallback={<div className="p-8 flex justify-center"><Loader2 className="animate-spin text-emerald-600" size={24} /></div>}>
                <Generator1099 
                  transactions={transactions}
                  currencySymbol={currencySymbol}
                  theme={theme}
                />
              </Suspense>
            </div>
          </div>
        </div>
      )}

      {/* Audit Prep Modal */}
      {isAuditPrepOpen && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm" onClick={() => setIsAuditPrepOpen(false)}>
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-white dark:bg-slate-900 border-b border-gray-100 dark:border-slate-800 p-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900 dark:text-slate-100">Audit Readiness Kit</h2>
              <button onClick={() => setIsAuditPrepOpen(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full">
                <X size={20} />
              </button>
            </div>
            <div className="p-6">
              <Suspense fallback={<div className="p-8 flex justify-center"><Loader2 className="animate-spin text-emerald-600" size={24} /></div>}>
                <AuditPrep 
                  transactions={transactions}
                  categories={categories}
                  theme={theme}
                />
              </Suspense>
            </div>
          </div>
        </div>
      )}

      {/* Subscriptions Modal */}
      {isSubscriptionsOpen && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm" onClick={() => setIsSubscriptionsOpen(false)}>
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-white dark:bg-slate-900 border-b border-gray-100 dark:border-slate-800 p-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900 dark:text-slate-100">{t.subscriptions.title}</h2>
              <button onClick={() => setIsSubscriptionsOpen(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full">
                <X size={20} />
              </button>
            </div>
            <div className="p-6">
              <Suspense fallback={<div className="p-8 flex justify-center"><Loader2 className="animate-spin text-emerald-600" size={24} /></div>}>
                <SubscriptionsDashboard
                  subscriptions={subscriptions}
                  detected={detectedSubscriptions}
                  isDetecting={isDetectingSubs}
                  onScan={handleDetectSubscriptions}
                  onConfirmCandidate={handleConfirmCandidate}
                  onAddManualSubscription={handleAddManualSubscription}
                  onDismissCandidate={handleDismissCandidate}
                  onToggleUnused={handleToggleUnused}
                  onMarkCancelled={handleMarkCancelled}
                  onRemove={handleRemoveSubscription}
                  formatCurrency={formatCurrency}
                  primaryCurrency={primaryCurrencyCode}
                  theme={theme}
                  t={t}
                />
              </Suspense>
            </div>
          </div>
        </div>
      )}

      {/* Admin Modal — Isaac only (the tile only renders for him, and the
          Worker enforces admin access on every admin endpoint) */}
      {isAdminOpen && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm" onClick={() => setIsAdminOpen(false)}>
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 bg-white dark:bg-slate-900 border-b border-gray-100 dark:border-slate-800 p-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900 dark:text-slate-100">{t.admin.title}</h2>
              <button onClick={() => setIsAdminOpen(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full">
                <X size={20} />
              </button>
            </div>
            <div className="p-6">
              <Suspense fallback={<div className="p-8 flex justify-center"><Loader2 className="animate-spin text-emerald-600" size={24} /></div>}>
                <AdminPanel t={t} />
              </Suspense>
            </div>
          </div>
        </div>
      )}

      {/* Propel Feature Modal (Tax Vault, Round-Ups, Cashflow Prophet, Family Hub) */}
      <AnimatePresence>
        {activePropelModal && (
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm"
            onClick={() => setActivePropelModal(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-slate-900 dark:border dark:border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl w-full max-w-lg max-h-[90dvh] overflow-y-auto ios-scroll"
              style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
            >
              <div className="sm:hidden w-10 h-1 bg-gray-300 dark:bg-slate-700 rounded-full mx-auto mt-3" />
              <div className="sticky top-0 bg-white dark:bg-slate-900 border-b border-gray-100 dark:border-slate-800 p-4 flex items-center justify-between z-10">
                <h2 className="text-lg font-bold text-gray-900 dark:text-slate-100">
                  {activePropelModal === 'taxVault' && 'Tax Vault'}
                  {activePropelModal === 'roundUps' && 'Round-Ups'}
                  {activePropelModal === 'cashflowProphet' && 'Cashflow Prophet'}
                  {activePropelModal === 'familyHub' && 'Family Harmony Hub'}
                </h2>
                <button
                  onClick={() => setActivePropelModal(null)}
                  aria-label="Close"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full text-gray-500 dark:text-slate-400"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="p-5">
                {activePropelModal === 'taxVault' && (
                  <TaxVaultCard
                    incomeAccumulated={totalIncome}
                    taxSetAside={totalIncome * 0.25}
                    spendableBalance={totalIncome - totalExpenses - totalIncome * 0.25}
                    currencySymbol={currencySymbol}
                  />
                )}
                {activePropelModal === 'roundUps' && (() => {
                  const spareChange = transactions.reduce((sum, tx) => {
                    if (tx.category === 'Income' || tx.category === 'Ingresos') return sum;
                    const amt = Math.abs(Number(tx.amount) || 0);
                    const diff = Math.ceil(amt) - amt;
                    return sum + (diff > 0.001 ? diff : 0);
                  }, 0);
                  return (
                    <RoundUpWidget
                      roundUpBalance={spareChange}
                      currencySymbol={currencySymbol}
                      t={t}
                      isAutoInvest={Boolean(userProfile?.autoInvest)}
                      onToggleAutoInvest={handleToggleAutoInvest}
                      totalLifetimeSavings={spareChange}
                    />
                  );
                })()}
                {activePropelModal === 'cashflowProphet' && (() => {
                  const daysOut = 14;
                  const dailyBurn = monthlyBurnRate / 30;
                  const predictedBalance = totalBalance - dailyBurn * daysOut;
                  return (
                    <CashflowProphet
                      predictedBalance={predictedBalance}
                      isDanger={predictedBalance < 0}
                      daysOut={daysOut}
                      currencySymbol={currencySymbol}
                    />
                  );
                })()}
                {activePropelModal === 'familyHub' && (
                  <Suspense fallback={<div className="p-8 flex justify-center"><Loader2 className="animate-spin text-emerald-600" size={24} /></div>}>
                    <FamilyHarmonyHub
                      totalBalance={totalBalance}
                      monthlyBurnRate={monthlyBurnRate}
                      currencySymbol={currencySymbol}
                    />
                  </Suspense>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Contextual Help Button */}
      <ContextualHelp
        currentView="dashboard"
        onStartTutorial={() => setIsTutorialOpen(true)}
        onBrowseFeatures={() => setIsHelpOpen(true)}
      />
    </div>
  );
}
// deploy 1775001390
// deploy 1775001390
// deploy 1775001399
// deploy 1775001399
// deploy 1775001417
