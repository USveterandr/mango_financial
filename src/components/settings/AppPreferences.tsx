import React, { useMemo, useState } from 'react';
import { X, Globe, Check, Sun, Moon, Monitor } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import {
  ALL_COUNTRIES,
  ALL_CURRENCY_CODES,
  TOP_CURRENCIES,
  TOP_CURRENCY_FLAGS,
  formatCurrencyValue,
  getCurrencyName,
  getCurrencySymbol,
  detectDeviceLocale,
} from '../../config/currency';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type NumberFormatMode = 'country' | 'device';

export interface AppPreferencesValue {
  country: string;
  currency: string;
  numberFormat: NumberFormatMode;
  language: 'en' | 'es';
  themeMode: 'light' | 'dark' | 'system';
}

interface AppPreferencesProps {
  isOpen: boolean;
  onClose: () => void;
  value: AppPreferencesValue;
  onChange: (updates: Partial<AppPreferencesValue>) => void;
}

const TEXT = {
  en: {
    title: 'Currency & region',
    subtitle: 'Make Mango fit the way you live.',
    country: 'Country',
    countryHint: 'Picking a country also sets its currency and number style. You can change either after.',
    currency: 'Currency',
    topCurrencies: 'Most used in the world',
    moreCurrencies: 'More currencies',
    noConvert: 'Changing the currency only changes how amounts look. It does not convert amounts you already saved.',
    numberFormat: 'Number and date style',
    matchCountry: 'Match my country',
    matchDevice: 'Match this device',
    preview: 'Preview',
    language: 'Language',
    appearance: 'Appearance',
    light: 'Light',
    dark: 'Dark',
    system: 'Automatic',
    done: 'Done',
  },
  es: {
    title: 'Moneda y región',
    subtitle: 'Ajusta Mango a tu manera.',
    country: 'País',
    countryHint: 'Al elegir un país también se ajustan su moneda y el formato de números. Puedes cambiarlos después.',
    currency: 'Moneda',
    topCurrencies: 'Las más usadas del mundo',
    moreCurrencies: 'Más monedas',
    noConvert: 'Cambiar la moneda solo cambia cómo se ven los montos. No convierte los montos que ya guardaste.',
    numberFormat: 'Formato de números y fechas',
    matchCountry: 'Según mi país',
    matchDevice: 'Según este dispositivo',
    preview: 'Vista previa',
    language: 'Idioma',
    appearance: 'Apariencia',
    light: 'Claro',
    dark: 'Oscuro',
    system: 'Automático',
    done: 'Listo',
  },
};

export function AppPreferences({ isOpen, onClose, value, onChange }: AppPreferencesProps) {
  const tx = TEXT[value.language] || TEXT.en;
  const uiLocale = value.language === 'es' ? 'es' : 'en';
  const [showAllCurrencies, setShowAllCurrencies] = useState(
    !TOP_CURRENCIES.includes(value.currency)
  );

  const countries = useMemo(() => {
    let names: Intl.DisplayNames | null = null;
    try { names = new Intl.DisplayNames([uiLocale], { type: 'region' }); } catch { names = null; }
    return ALL_COUNTRIES
      .map(c => ({ ...c, label: names?.of(c.code) || c.name }))
      .sort((a, b) => a.label.localeCompare(b.label, uiLocale));
  }, [uiLocale]);

  const otherCurrencies = useMemo(
    () => ALL_CURRENCY_CODES.filter(code => !TOP_CURRENCIES.includes(code)),
    []
  );

  const countryInfo = ALL_COUNTRIES.find(c => c.code === value.country);
  const previewLocale = value.numberFormat === 'country' && countryInfo ? countryInfo.locale : detectDeviceLocale();
  const previewAmount = formatCurrencyValue(1234.5, value.currency, previewLocale);
  let previewDate = '';
  try {
    previewDate = new Date().toLocaleDateString(previewLocale, { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    previewDate = new Date().toDateString();
  }

  if (!isOpen) return null;

  const pickCountry = (code: string) => {
    const info = ALL_COUNTRIES.find(c => c.code === code);
    if (!info) return;
    setShowAllCurrencies(!TOP_CURRENCIES.includes(info.currency));
    onChange({ country: code, currency: info.currency, numberFormat: 'country' });
  };

  const sectionLabel = 'text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider';
  const selectClass =
    'w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none';
  const pill = (active: boolean) =>
    cn(
      'flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold border transition-all',
      active
        ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
        : 'border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800'
    );

  return (
    <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="prefs-title">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl"
        style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="flex items-start justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center">
              <Globe size={20} className="text-white" />
            </div>
            <div>
              <h3 id="prefs-title" className="text-lg font-bold text-gray-900 dark:text-white">{tx.title}</h3>
              <p className="text-sm text-gray-500 dark:text-slate-400">{tx.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-6">
          {/* Country */}
          <div className="space-y-2">
            <label htmlFor="prefs-country" className={sectionLabel}>{tx.country}</label>
            <select
              id="prefs-country"
              value={value.country}
              onChange={(e) => pickCountry(e.target.value)}
              className={selectClass}
            >
              {countries.map(c => (
                <option key={c.code} value={c.code}>{c.flag} {c.label}</option>
              ))}
            </select>
            <p className="text-xs text-gray-400 dark:text-slate-500">{tx.countryHint}</p>
          </div>

          {/* Currency */}
          <div className="space-y-2">
            <p className={sectionLabel}>{tx.currency}</p>
            <p className="text-xs text-gray-400 dark:text-slate-500">{tx.topCurrencies}</p>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {TOP_CURRENCIES.map(code => {
                const active = value.currency === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => { setShowAllCurrencies(false); onChange({ currency: code }); }}
                    className={cn(
                      'relative p-2.5 rounded-xl border-2 text-center transition-all',
                      active
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/10'
                        : 'border-gray-200 dark:border-slate-700 hover:border-gray-300 dark:hover:border-slate-600'
                    )}
                    title={getCurrencyName(code, uiLocale)}
                    aria-pressed={active}
                  >
                    {active && <Check size={14} className="absolute top-1.5 right-1.5 text-emerald-600" />}
                    <p className="text-lg leading-none">{TOP_CURRENCY_FLAGS[code]}</p>
                    <p className="text-sm font-bold text-gray-900 dark:text-white mt-1">{code}</p>
                    <p className="text-[11px] text-gray-400 dark:text-slate-500 truncate">{getCurrencySymbol(code)}</p>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setShowAllCurrencies(true)}
                className={cn(
                  'p-2.5 rounded-xl border-2 border-dashed text-center text-xs font-semibold transition-all',
                  showAllCurrencies
                    ? 'border-emerald-500 text-emerald-700 dark:text-emerald-300'
                    : 'border-gray-300 dark:border-slate-600 text-gray-500 dark:text-slate-400 hover:border-emerald-400'
                )}
              >
                {tx.moreCurrencies}
              </button>
            </div>
            {showAllCurrencies && (
              <select
                value={TOP_CURRENCIES.includes(value.currency) ? '' : value.currency}
                onChange={(e) => e.target.value && onChange({ currency: e.target.value })}
                className={selectClass}
                aria-label={tx.moreCurrencies}
              >
                <option value="" disabled>{tx.moreCurrencies}</option>
                {otherCurrencies.map(code => (
                  <option key={code} value={code}>{code}, {getCurrencyName(code, uiLocale)}</option>
                ))}
              </select>
            )}
            <p className="text-xs text-amber-600 dark:text-amber-400">{tx.noConvert}</p>
          </div>

          {/* Number style */}
          <div className="space-y-2">
            <p className={sectionLabel}>{tx.numberFormat}</p>
            <div className="flex gap-2">
              <button type="button" className={pill(value.numberFormat === 'country')} onClick={() => onChange({ numberFormat: 'country' })}>
                {tx.matchCountry}
              </button>
              <button type="button" className={pill(value.numberFormat === 'device')} onClick={() => onChange({ numberFormat: 'device' })}>
                {tx.matchDevice}
              </button>
            </div>
            <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-gray-50 dark:bg-slate-800 text-sm">
              <span className="text-gray-500 dark:text-slate-400">{tx.preview}</span>
              <span className="font-semibold text-gray-900 dark:text-white">{previewAmount} · {previewDate}</span>
            </div>
          </div>

          {/* Language */}
          <div className="space-y-2">
            <p className={sectionLabel}>{tx.language}</p>
            <div className="flex gap-2">
              <button type="button" className={pill(value.language === 'en')} onClick={() => onChange({ language: 'en' })}>English</button>
              <button type="button" className={pill(value.language === 'es')} onClick={() => onChange({ language: 'es' })}>Español</button>
            </div>
          </div>

          {/* Appearance */}
          <div className="space-y-2">
            <p className={sectionLabel}>{tx.appearance}</p>
            <div className="flex gap-2">
              <button type="button" className={pill(value.themeMode === 'light')} onClick={() => onChange({ themeMode: 'light' })}>
                <Sun size={16} /> {tx.light}
              </button>
              <button type="button" className={pill(value.themeMode === 'dark')} onClick={() => onChange({ themeMode: 'dark' })}>
                <Moon size={16} /> {tx.dark}
              </button>
              <button type="button" className={pill(value.themeMode === 'system')} onClick={() => onChange({ themeMode: 'system' })}>
                <Monitor size={16} /> {tx.system}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-lg transition-all active:scale-95"
          >
            {tx.done}
          </button>
        </div>
      </div>
    </div>
  );
}

export default AppPreferences;
