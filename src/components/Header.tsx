import { MangoLogo } from './MangoLogo';
import React from 'react';
import { Menu, Sun, Moon, Globe, CreditCard, Tag, HelpCircle, LogOut, User, Clock } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { InstallAppButton } from './InstallAppButton';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface HeaderProps {
  onMenuClick: () => void;
  userProfile: any;
  theme: any;
  t: any;
  setThemeMode: (mode: 'light' | 'dark') => void;
  themeMode: 'light' | 'dark';
  language: string;
  setLanguage: (lang: 'en' | 'es') => void;
  onPricingClick: () => void;
  trialCountdown?: string | null;
  promoAvailable: boolean;
  onCategoryClick: () => void;
  onHelpClick: () => void;
  onSignOut: () => void;
  onPreferencesClick?: () => void;
  user: any;
  activeTab?: string;
  onNavigate?: (tab: 'dashboard' | 'employees' | 'invoices' | 'payroll') => void;
  avatarUrl?: string | null;
  onAvatarClick?: () => void;
}

export function Header({
  onMenuClick,
  userProfile,
  theme,
  t,
  setThemeMode,
  themeMode,
  language,
  setLanguage,
  onPricingClick,
  trialCountdown,
  promoAvailable,
  onCategoryClick,
  onHelpClick,
  onSignOut,
  onPreferencesClick,
  user,
  activeTab,
  onNavigate,
  avatarUrl,
  onAvatarClick,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-gray-100 dark:border-slate-800 pt-[env(safe-area-inset-top,0px)]">
      <div className="w-full mx-auto px-3 sm:px-4 md:px-6">
        <div className="flex items-center justify-between h-16">
          {/* Left: Menu + Logo */}
          <div className="flex items-center gap-3">
            <button
              onClick={onMenuClick}
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Open menu"
            >
              <Menu size={20} className="text-gray-600 dark:text-gray-300" />
            </button>
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 flex items-center justify-center">
                <MangoLogo size={36} />
              </div>
              <h1 className="font-bold text-xl text-gray-900 dark:text-white hidden sm:inline-block">Mango</h1>
            </div>
          </div>

          {/* Center: Navigation Tabs (desktop) */}
          <nav className="hidden lg:flex items-center gap-1">
            {(['dashboard', 'employees', 'invoices', 'payroll'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => onNavigate?.(tab)}
                aria-current={activeTab === tab ? 'page' : undefined}
                className={cn(
                  "px-4 py-2 rounded-lg text-sm font-medium transition-colors capitalize",
                  theme.bg === 'bg-white' 
                    ? "text-gray-600 hover:text-gray-900 hover:bg-gray-100" 
                    : "text-gray-400 hover:text-white hover:bg-slate-800",
                  activeTab === tab && "text-emerald-600 dark:text-emerald-400"
                )}
              >
                {tab}
              </button>
            ))}
          </nav>

          {/* Right: Actions */}
          <div className="flex items-center gap-1 sm:gap-2">
            {/* Install Mango as an app (hidden once installed) */}
            {t?.install && <InstallAppButton strings={t.install} variant="compact" />}

            {/* Theme Toggle */}
            <button
              onClick={() => setThemeMode(themeMode === 'light' ? 'dark' : 'light')}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Toggle theme"
            >
              {themeMode === 'light' ? (
                <Moon size={18} className="text-gray-500" />
              ) : (
                <Sun size={18} className="text-gray-400" />
              )}
            </button>

            {/* Currency & region */}
            <button
              onClick={onPreferencesClick}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
              title={language === 'es' ? 'Moneda y región' : 'Currency & region'}
              aria-label={language === 'es' ? 'Moneda y región' : 'Currency & region'}
            >
              <Globe size={18} className="text-gray-500 dark:text-gray-400" />
            </button>

            {/* Language Toggle */}
            <div className="hidden md:flex bg-gray-100 dark:bg-slate-800 p-1 rounded-xl">
              <button
                onClick={() => setLanguage('en')}
                aria-label="Switch language to English"
                aria-pressed={language === 'en'}
                className={cn(
                  "min-w-[36px] min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-bold transition-all",
                  language === 'en'
                    ? "bg-white dark:bg-slate-700 shadow-sm text-gray-900 dark:text-white"
                    : "text-gray-500 dark:text-gray-400"
                )}
              >
                EN
              </button>
              <button
                onClick={() => setLanguage('es')}
                aria-label="Cambiar idioma a español"
                aria-pressed={language === 'es'}
                className={cn(
                  "min-w-[36px] min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-bold transition-all",
                  language === 'es'
                    ? "bg-white dark:bg-slate-700 shadow-sm text-gray-900 dark:text-white"
                    : "text-gray-500 dark:text-gray-400"
                )}
              >
                ES
              </button>
            </div>

            {/* Trial countdown: tap to open pricing, where the user can cancel */}
            {trialCountdown && (
              <button
                onClick={onPricingClick}
                className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold tabular-nums"
                title={t.trialEndsIn}
                aria-label={`${t.trialEndsIn}: ${trialCountdown}`}
              >
                <Clock size={14} />
                {trialCountdown} {t.trialLeft}
              </button>
            )}

            {/* Pricing */}
            <button
              onClick={onPricingClick}
              aria-label={t.pricing || 'Pricing'}
              title={t.pricing || 'Pricing'}
              className={cn("hidden sm:flex min-w-[44px] min-h-[44px] items-center justify-center rounded-xl transition-all relative", theme.bg, theme.text)}
            >
              <CreditCard size={18} />
              {userProfile?.subscription === 'free' && promoAvailable && (
                <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-rose-500 rounded-full" />
              )}
            </button>

            {/* Categories */}
            <button
              onClick={onCategoryClick}
              aria-label={t.manageCategories || 'Manage categories'}
              className={cn("hidden sm:flex min-w-[44px] min-h-[44px] items-center justify-center rounded-xl transition-all", theme.bg, theme.text)}
              title={t.manageCategories}
            >
              <Tag size={18} />
            </button>

            {/* Help */}
            <button
              onClick={onHelpClick}
              aria-label="Help Center"
              className="hidden md:flex min-w-[44px] min-h-[44px] items-center justify-center text-gray-400 hover:text-emerald-600 transition-colors"
              title="Help Center"
            >
              <HelpCircle size={18} />
            </button>

            {/* Sign Out */}
            <button
              onClick={onSignOut}
              aria-label={t.signOut || 'Sign out'}
              className="hidden md:flex min-w-[44px] min-h-[44px] items-center justify-center text-gray-400 hover:text-rose-600 transition-colors"
              title={t.signOut}
            >
              <LogOut size={18} />
            </button>

            {/* Avatar: tap to change the profile photo */}
            <button
              type="button"
              onClick={onAvatarClick}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full ml-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 transition-all"
              title="Change profile photo"
              aria-label="Change profile photo"
            >
              <span className="w-8 h-8 rounded-full overflow-hidden bg-gradient-to-br from-emerald-400 to-cyan-500 flex items-center justify-center ring-2 ring-transparent hover:ring-emerald-300 transition-all">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <User size={16} className="text-white" />
                )}
              </span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
