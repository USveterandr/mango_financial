import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  TrendingUp,
  Calculator,
  ArrowRight,
  CheckCircle2,
  FileText,
  Zap,
  ChevronRight,
  Globe2,
} from 'lucide-react';
import { PLAN_FEATURES, PLAN_PRICES } from '../config/plans';
import { MangoLogo } from './MangoLogo';

const SUPPORT_EMAIL = 'isaac@isaac-trinidad.com';

// Display names for the plans, in the order they are shown.
const PLAN_ORDER: { id: string; name: string }[] = [
  { id: 'solo', name: 'Solo Saver' },
  { id: 'family', name: 'Family Finance' },
  { id: 'startup', name: 'Startup Sage' },
  { id: 'enterprise', name: 'Enterprise Edge' },
];
const FEATURED_PLAN_ID = 'family';

// What /api/promo/mango12 returns when the MANGO12 coupon is live and capped.
interface PromoStatus {
  code: string;
  total: number;
  remaining: number;
  months: number | null;
}

interface LandingPageProps {
  onGetStarted: () => void;
  onSignIn: () => void;
}

export function LandingPage({ onGetStarted, onSignIn }: LandingPageProps) {
  // Launch promo counter. The numbers come from the coupon in Stripe; if the
  // lookup fails or the promo is not running, the banner shows the trial only.
  const [promo, setPromo] = useState<PromoStatus | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/promo/mango12')
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (cancelled || !data || data.available !== true) return;
        if (typeof data.total !== 'number' || typeof data.remaining !== 'number' || data.remaining <= 0) return;
        setPromo({ code: String(data.code), total: data.total, remaining: data.remaining, months: typeof data.months === 'number' ? data.months : null });
      })
      .catch(() => {
        // No counter without real numbers.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#070B14] text-white selection:bg-amber-400 selection:text-black overflow-x-hidden relative">
      {/* Offer banner */}
      <div className="bg-slate-900 border-b border-white/10 text-slate-200 text-xs sm:text-sm font-semibold py-2.5 px-4 text-center">
        {promo && promo.months ? (
          <span>
            First {promo.total} subscribers get {promo.months} months free with code{' '}
            <strong className="text-amber-300">{promo.code}</strong>. {promo.remaining} of {promo.total} left.
          </span>
        ) : (
          <span>Try any plan free for 7 days. No card needed to start.</span>
        )}
      </div>

      {/* Navigation */}
      <header className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-3">
          <MangoLogo size={42} title="Mango Financial" />
          <div>
            <span className="text-xl font-black tracking-tight bg-gradient-to-r from-white via-amber-100 to-amber-400 bg-clip-text text-transparent">
              Mango
            </span>
            <span className="hidden sm:inline text-[10px] ml-1.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">
              AI 2.0
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-4">
          <button 
            onClick={onSignIn}
            className="text-xs sm:text-sm font-bold text-gray-300 hover:text-white transition-colors cursor-pointer px-3 py-2.5 whitespace-nowrap"
          >
            Sign In
          </button>
          <button 
            onClick={onGetStarted}
            className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 font-black text-xs sm:text-sm px-4 sm:px-5 py-2.5 rounded-xl shadow-lg shadow-amber-500/25 transition-all transform hover:scale-105 active:scale-95 cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>Start Free Trial</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-16 pb-20">
        <div className="text-center max-w-4xl mx-auto space-y-6">
          {/* Eyebrow badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/5 border border-white/10 backdrop-blur-md shadow-inner text-amber-300 text-xs sm:text-sm font-bold">
            <Sparkles size={15} className="text-amber-400 animate-spin" />
            <span>Stop Guessing Your Cash Flow. Protect Your Freedom.</span>
          </div>

          {/* Punchy Title */}
          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight leading-[1.08]">
            Never Wonder If You’re{' '}
            <span className="bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500 bg-clip-text text-transparent">
              Running Out of Money
            </span>{' '}
            Again.
          </h1>

          {/* Subheading */}
          <p className="text-base sm:text-xl text-slate-300 max-w-2xl mx-auto font-normal leading-relaxed">
            The all-in-one financial cockpit that calculates your exact <strong className="text-white font-semibold">Runway Freedom Number</strong>, predicts tax liability, and gives you <strong className="text-amber-300 font-semibold">Enrique: your AI Copilot</strong> who stops silent cash leaks before they hurt.
          </p>

          {/* High Conversion CTA Container */}
          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-4 max-w-md mx-auto">
            <button
              onClick={onGetStarted}
              className="w-full sm:w-auto bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-black text-base px-8 py-4 rounded-2xl shadow-xl shadow-amber-500/30 transition-all transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer flex items-center justify-center gap-2 group"
            >
              <span>Start Free Trial</span>
              <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
            </button>
          </div>

          {/* Micro trust indicators */}
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-8 pt-3 text-xs text-slate-400 font-medium">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 size={15} className="text-emerald-400" /> 7-Day Free Trial, No Card Needed
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 size={15} className="text-emerald-400" /> Encrypted Connection (TLS)
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 size={15} className="text-emerald-400" /> Cancel Anytime
            </span>
          </div>

        </div>

        {/* Hero Interactive App Mockup Preview */}
        <div className="mt-14 relative max-w-5xl mx-auto">
          <div className="absolute -inset-1 bg-gradient-to-r from-amber-500/20 via-orange-500/20 to-purple-500/20 rounded-3xl blur-2xl opacity-60"></div>
          <div className="relative bg-slate-900/90 rounded-3xl border border-white/10 shadow-2xl overflow-hidden backdrop-blur-xl">
            {/* Window header */}
            <div className="bg-slate-950 px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-rose-500/80"></div>
                <div className="w-3 h-3 rounded-full bg-amber-500/80"></div>
                <div className="w-3 h-3 rounded-full bg-emerald-500/80"></div>
                <span className="text-xs text-slate-400 ml-2 font-mono">mango.isaac-trinidad.work</span>
              </div>
              <div className="text-xs bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-bold">
                ● LIVE SYNC
              </div>
            </div>

            {/* Dashboard Teaser Grid */}
            <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Card 1: Freedom Number */}
              <div className="bg-gradient-to-br from-emerald-950/40 to-slate-900 border border-emerald-500/30 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black text-emerald-400 uppercase tracking-wider">FREEDOM NUMBER</span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">Safe</span>
                </div>
                <div>
                  <p className="text-4xl font-black text-white">291 <span className="text-base font-normal text-slate-400">months</span></p>
                  <p className="text-xs text-slate-400 mt-1">Zero-income survival buffer</p>
                </div>
                <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div className="bg-emerald-400 h-full w-[95%] rounded-full"></div>
                </div>
              </div>

              {/* Card 2: Enrique AI Alert */}
              <div className="bg-gradient-to-br from-indigo-950/40 to-slate-900 border border-indigo-500/30 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black text-indigo-300 uppercase tracking-wider">ENRIQUE COPILOT</span>
                  <Zap size={14} className="text-amber-400" />
                </div>
                <p className="text-sm font-semibold text-white">
                  "Found 3 dormant subscriptions draining $420/year. Cancel them with 1 click."
                </p>
                <div className="flex items-center gap-2 pt-1 text-xs text-amber-300 font-bold">
                  <span>Action: Save $35/mo</span>
                  <ChevronRight size={14} />
                </div>
              </div>

              {/* Card 3: Dual Currency Budget (USD & DOP) */}
              <div className="bg-gradient-to-br from-amber-950/40 to-slate-900 border border-amber-500/30 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black text-amber-300 uppercase tracking-wider">DUAL CURRENCY BUDGET</span>
                  <span className="text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded font-bold">NEW</span>
                </div>
                <div className="flex items-baseline justify-between">
                  <div>
                    <p className="text-2xl font-black text-white">$4,021</p>
                    <p className="text-[10px] text-slate-400">USD Budget</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-black text-amber-400">RD$ 243,270</p>
                    <p className="text-[10px] text-slate-400">Dominican Pesos</p>
                  </div>
                </div>
                <p className="text-xs text-slate-400">Instant toggle between US Dollars &amp; Dominican Pesos</p>
              </div>
            </div>
          </div>
          <p className="relative text-center text-xs text-slate-500 mt-3">Example screen with sample data.</p>
        </div>

        {/* Feature Highlights Grid */}
        <div className="mt-24">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-3xl sm:text-4xl font-black text-white">
              Built for People Who Want Financial Peace of Mind
            </h2>
            <p className="text-slate-400 mt-2 text-sm sm:text-base">
              Say goodbye to messy spreadsheets and surprise quarterly tax headaches.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-slate-900/60 border border-white/10 rounded-2xl p-6 space-y-3 hover:border-amber-500/50 transition-colors">
              <div className="w-12 h-12 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                <Calculator size={24} />
              </div>
              <h3 className="font-bold text-lg text-white">Quarterly Tax Vault</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Automatically reserve taxes on every dollar earned and estimate your IRS liability so you never face April panic.
              </p>
            </div>

            <div className="bg-slate-900/60 border border-white/10 rounded-2xl p-6 space-y-3 hover:border-emerald-500/50 transition-colors">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                <TrendingUp size={24} />
              </div>
              <h3 className="font-bold text-lg text-white">1099-NEC Generator</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Generate 1-click contractor payment summaries and organized audit defense records ready for your CPA.
              </p>
            </div>

            <div className="bg-slate-900/60 border border-white/10 rounded-2xl p-6 space-y-3 hover:border-blue-500/50 transition-colors">
              <div className="w-12 h-12 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center">
                <FileText size={24} />
              </div>
              <h3 className="font-bold text-lg text-white">12-Document Batch Upload</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Upload up to 12 bank statements, PDFs, Excel sheets, and CSVs simultaneously. Our AI parses every line in seconds.
              </p>
            </div>

            <div className="bg-slate-900/60 border border-white/10 rounded-2xl p-6 space-y-3 hover:border-purple-500/50 transition-colors">
              <div className="w-12 h-12 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center">
                <Globe2 size={24} />
              </div>
              <h3 className="font-bold text-lg text-white">USD &amp; DOP Dual Budget</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Run cross-border finances effortlessly with native support for Dominican Pesos and US Dollars in one seamless interface.
              </p>
            </div>
          </div>
        </div>

        {/* Pricing */}
        <section id="pricing" aria-labelledby="pricing-heading" className="mt-24">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 id="pricing-heading" className="text-3xl sm:text-4xl font-black text-white">
              Simple Monthly Pricing
            </h2>
            <p className="text-slate-400 mt-2 text-sm sm:text-base">
              Every plan starts with a 7-day free trial. No card needed to start, and you can cancel anytime.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {PLAN_ORDER.map(({ id, name }) => {
              const price = PLAN_PRICES[id];
              const details = PLAN_FEATURES[id];
              const featured = id === FEATURED_PLAN_ID;
              return (
                <div
                  key={id}
                  className={`flex flex-col rounded-2xl p-6 border ${
                    featured ? 'bg-slate-900 border-amber-500/60' : 'bg-slate-900/60 border-white/10'
                  }`}
                >
                  <h3 className="font-bold text-lg text-white">{name}</h3>
                  <p className="text-xs text-slate-400 mt-1">{price.tagline}</p>
                  <p className="mt-4">
                    <span className="text-4xl font-black text-white">${price.monthly}</span>
                    <span className="text-sm text-slate-400"> / month</span>
                  </p>
                  <ul className="mt-5 space-y-2 text-sm text-slate-300 flex-1">
                    {[details.users, details.bankAccounts, details.aiCapabilities, ...details.features].map(item => (
                      <li key={item} className="flex items-start gap-2">
                        <CheckCircle2 size={16} className="text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <button
                    onClick={onGetStarted}
                    aria-label={`Start free trial of ${name}`}
                    className={`mt-6 w-full font-black text-sm px-5 py-3 rounded-xl transition-colors cursor-pointer ${
                      featured
                        ? 'bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500 text-slate-950 hover:from-amber-300 hover:to-orange-400'
                        : 'bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    Start Free Trial
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Closing call to action */}
        <div className="mt-20 bg-gradient-to-br from-amber-600 via-orange-600 to-amber-700 rounded-3xl p-8 sm:p-12 text-center text-white relative overflow-hidden shadow-2xl">
          <div className="relative z-10 max-w-2xl mx-auto space-y-5">
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight">
              Start Your 7-Day Free Trial
            </h2>
            <p className="text-white/90 text-sm sm:text-base">
              Full access to the plan you pick for 7 days. No card needed to start.
            </p>
            <div className="pt-2">
              <button
                onClick={onGetStarted}
                className="bg-slate-950 hover:bg-slate-900 text-amber-400 font-black text-base px-10 py-4 rounded-2xl shadow-2xl transition-all transform hover:scale-105 active:scale-95 cursor-pointer inline-flex items-center gap-2"
              >
                <span>Start Free Trial</span>
                <ArrowRight size={18} />
              </button>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-400">
          <p>&copy; {new Date().getFullYear()} Mango Budget Tracker</p>
          <nav aria-label="Footer" className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
            <a href="#pricing" className="hover:text-white transition-colors">Pricing</a>
            <a href="/privacy.html" className="hover:text-white transition-colors">Privacy</a>
            <a href="/terms.html" className="hover:text-white transition-colors">Terms</a>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-white transition-colors">Contact</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
