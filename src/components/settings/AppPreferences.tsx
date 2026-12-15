import React, { useMemo, useState } from 'react';
import { X, Globe, Check, Sun, Moon, Monitor, Download, Trash2, Loader2, Briefcase, Bell } from 'lucide-react';
import type { NotificationPrefs } from '../../features/insights/notificationPrefs';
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
import { PROFESSION_LIST, type ProfessionId } from '../../config/professions';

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
  profession: string;
}

interface AppPreferencesProps {
  isOpen: boolean;
  onClose: () => void;
  value: AppPreferencesValue;
  onChange: (updates: Partial<AppPreferencesValue>) => void;
  // "Your data": download everything, or delete the account for good.
  onExportData?: () => Promise<void>;
  onDeleteAccount?: () => Promise<void>;
  // In-app alerts: the weekly Spending Pulse reminder and budget alerts.
  notifications?: NotificationPrefs;
  onNotificationsChange?: (updates: Partial<NotificationPrefs>) => void;
  // Wipes transactions, budgets, goals, subscriptions and net worth; keeps the account.
  onResetData?: () => Promise<void>;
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
    profession: 'Profession',
    professionHint: 'Tailors your accent theme, AI insights, and suggested budget categories.',
    appearance: 'Appearance',
    notifications: 'Notifications',
    weeklyPulse: 'Weekly Spending Pulse',
    weeklyPulseHint: 'Marks the Spending Pulse on your dashboard when a new week starts.',
    resetData: 'Start over (erase my data)',
    resetWarning: 'This erases your transactions, budgets, goals, subscriptions and net worth on every device. Your account, plan and business records stay. It can\'t be undone.',
    resetTypeLabel: 'Type RESET to confirm',
    resetWord: 'RESET',
    resetConfirm: 'Erase my data',
    resetting: 'Erasing…',
    budgetAlerts: 'Budget alerts',
    budgetAlertsHint: 'Tells you when an expense takes a category past 80% or 100% of its monthly budget.',
    light: 'Light',
    dark: 'Dark',
    system: 'Automatic',
    done: 'Done',
    yourData: 'Your data',
    exportData: 'Download my data',
    exportHint: 'A file with everything Mango holds for you: transactions, budgets, goals, business records and links to your files.',
    exporting: 'Preparing your file…',
    exportDone: 'Your file is downloading.',
    deleteAccount: 'Delete my account',
    deleteWarning: 'This deletes your account, your data and your uploaded files for good, and cancels a card subscription right away. If you pay through Google Play, also cancel it in the Play Store. It can\'t be undone. Download your data first if you want a copy.',
    deleteTypeLabel: 'Type DELETE to confirm',
    deleteWord: 'DELETE',
    deleteConfirm: 'Delete forever',
    deleting: 'Deleting…',
    cancel: 'Cancel',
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
    profession: 'Profesión',
    professionHint: 'Ajusta el tema, los análisis de IA y las categorías de presupuesto sugeridas.',
    appearance: 'Apariencia',
    notifications: 'Notificaciones',
    weeklyPulse: 'Pulso semanal de gastos',
    weeklyPulseHint: 'Marca el Pulso de gastos en tu panel cuando empieza una semana nueva.',
    resetData: 'Empezar de cero (borrar mis datos)',
    resetWarning: 'Esto borra tus movimientos, presupuestos, metas, suscripciones y patrimonio en todos tus dispositivos. Tu cuenta, tu plan y los registros del negocio se quedan. No se puede deshacer.',
    resetTypeLabel: 'Escribe BORRAR para confirmar',
    resetWord: 'BORRAR',
    resetConfirm: 'Borrar mis datos',
    resetting: 'Borrando…',
    budgetAlerts: 'Alertas de presupuesto',
    budgetAlertsHint: 'Te avisa cuando un gasto pasa el 80% o el 100% del presupuesto mensual de una categoría.',
    light: 'Claro',
    dark: 'Oscuro',
    system: 'Automático',
    done: 'Listo',
    yourData: 'Tus datos',
    exportData: 'Descargar mis datos',
    exportHint: 'Un archivo con todo lo que Mango guarda de ti: movimientos, presupuestos, metas, registros del negocio y enlaces a tus archivos.',
    exporting: 'Preparando tu archivo…',
    exportDone: 'Tu archivo se está descargando.',
    deleteAccount: 'Eliminar mi cuenta',
    deleteWarning: 'Esto elimina para siempre tu cuenta, tus datos y tus archivos, y cancela de inmediato una suscripción con tarjeta. Si pagas por Google Play, cancélala también en Play Store. No se puede deshacer. Si quieres una copia, descarga tus datos primero.',
    deleteTypeLabel: 'Escribe ELIMINAR para confirmar',
    deleteWord: 'ELIMINAR',
    deleteConfirm: 'Eliminar para siempre',
    deleting: 'Eliminando…',
    cancel: 'Cancelar',
  },
};

export function AppPreferences({ isOpen, onClose, value, onChange, onExportData, onDeleteAccount, notifications, onNotificationsChange, onResetData }: AppPreferencesProps) {
  const [resetOpen, setResetOpen] = useState(false);
  const [resetText, setResetText] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState('');
  const tx = TEXT[value.language] || TEXT.en;
  const [dataBusy, setDataBusy] = useState<'export' | 'delete' | null>(null);
  const [dataMessage, setDataMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteText, setDeleteText] = useState('');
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

  const runExport = async () => {
    if (!onExportData || dataBusy) return;
    setDataBusy('export');
    setDataMessage(null);
    try {
      await onExportData();
      setDataMessage({ text: tx.exportDone, error: false });
    } catch (err: any) {
      setDataMessage({ text: err?.message || 'Something went wrong.', error: true });
    } finally {
      setDataBusy(null);
    }
  };

  const runDelete = async () => {
    if (!onDeleteAccount || dataBusy || deleteText.trim().toUpperCase() !== tx.deleteWord) return;
    setDataBusy('delete');
    setDataMessage(null);
    try {
      await onDeleteAccount();
    } catch (err: any) {
      setDataMessage({ text: err?.message || 'Something went wrong.', error: true });
      setDataBusy(null);
    }
  };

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
        className="relative w-full max-w-lg max-h-[92dvh] overflow-y-auto bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl"
        style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="sm:hidden w-9 h-1 rounded-full bg-gray-300 dark:bg-slate-700 mx-auto -mt-2 mb-4" aria-hidden="true" />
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
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-slate-800"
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

          {/* Profession */}
          <div className="space-y-2">
            <label htmlFor="prefs-profession" className={cn(sectionLabel, 'flex items-center gap-1.5')}>
              <Briefcase size={13} /> {tx.profession}
            </label>
            <select
              id="prefs-profession"
              value={value.profession || 'eco'}
              onChange={(e) => onChange({ profession: e.target.value as ProfessionId })}
              className={selectClass}
            >
              {PROFESSION_LIST.map((p) => (
                <option key={p.id} value={p.id}>
                  {value.language === 'es' ? p.labelEs : p.labelEn}
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-400 dark:text-slate-500">{tx.professionHint}</p>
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

          {notifications && onNotificationsChange && (
            <div className="space-y-2">
              <p className={cn(sectionLabel, 'flex items-center gap-1.5')}><Bell size={14} /> {tx.notifications}</p>
              {([
                ['weeklyPulse', tx.weeklyPulse, tx.weeklyPulseHint],
                ['budgetAlerts', tx.budgetAlerts, tx.budgetAlertsHint],
              ] as const).map(([key, label, hint]) => (
                <label key={key} className="flex items-start gap-3 p-3 rounded-xl border border-gray-200 dark:border-slate-700 cursor-pointer">
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold text-gray-900 dark:text-white">{label}</span>
                    <span className="block text-xs text-gray-500 dark:text-slate-400">{hint}</span>
                  </span>
                  <input
                    type="checkbox"
                    role="switch"
                    aria-checked={notifications[key]}
                    checked={notifications[key]}
                    onChange={(e) => onNotificationsChange({ [key]: e.target.checked })}
                    className="mt-1 w-5 h-5 accent-emerald-600 shrink-0"
                  />
                </label>
              ))}
            </div>
          )}

          {onResetData && (
            <div className="space-y-2">
              {!resetOpen ? (
                <button
                  type="button"
                  onClick={() => { setResetOpen(true); setResetText(''); setResetError(''); }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold border border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-all"
                >
                  <Trash2 size={16} /> {tx.resetData}
                </button>
              ) : (
                <div className="p-3 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 space-y-2">
                  <p className="text-xs text-amber-800 dark:text-amber-200">{tx.resetWarning}</p>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-slate-200">
                    {tx.resetTypeLabel}
                    <input value={resetText} onChange={(e) => setResetText(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" autoCapitalize="characters" />
                  </label>
                  {resetError && <p className="text-xs text-red-600">{resetError}</p>}
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setResetOpen(false)} className="flex-1 py-2 rounded-lg text-sm font-semibold bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700">{tx.cancel}</button>
                    <button
                      type="button"
                      disabled={resetText.trim().toUpperCase() !== tx.resetWord || resetBusy}
                      onClick={async () => {
                        setResetBusy(true);
                        setResetError('');
                        try {
                          await onResetData();
                        } catch (e: any) {
                          setResetError(e?.message || 'Something went wrong. Try again.');
                          setResetBusy(false);
                        }
                      }}
                      className="flex-1 py-2 rounded-lg text-sm font-bold bg-amber-600 text-white disabled:opacity-50 flex items-center justify-center gap-1"
                    >
                      {resetBusy && <Loader2 size={14} className="animate-spin" />}
                      {resetBusy ? tx.resetting : tx.resetConfirm}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {(onExportData || onDeleteAccount) && (
            <div className="space-y-2">
              <p className={sectionLabel}>{tx.yourData}</p>
              {onExportData && (
                <>
                  <button
                    type="button"
                    onClick={runExport}
                    disabled={dataBusy !== null}
                    className={cn(pill(false), 'w-full disabled:opacity-60')}
                  >
                    {dataBusy === 'export' ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                    {dataBusy === 'export' ? tx.exporting : tx.exportData}
                  </button>
                  <p className="text-xs text-gray-500 dark:text-slate-400">{tx.exportHint}</p>
                </>
              )}
              {onDeleteAccount && !confirmingDelete && (
                <button
                  type="button"
                  onClick={() => { setConfirmingDelete(true); setDeleteText(''); setDataMessage(null); }}
                  disabled={dataBusy !== null}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-all disabled:opacity-60"
                >
                  <Trash2 size={16} /> {tx.deleteAccount}
                </button>
              )}
              {onDeleteAccount && confirmingDelete && (
                <div className="space-y-3 p-4 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10">
                  <p className="text-sm text-red-700 dark:text-red-300">{tx.deleteWarning}</p>
                  <label htmlFor="prefs-delete-confirm" className="block text-xs font-semibold text-red-700 dark:text-red-300">{tx.deleteTypeLabel}</label>
                  <input
                    id="prefs-delete-confirm"
                    type="text"
                    autoComplete="off"
                    autoCapitalize="characters"
                    value={deleteText}
                    onChange={(e) => setDeleteText(e.target.value)}
                    disabled={dataBusy === 'delete'}
                    className={cn(selectClass, 'bg-white dark:bg-slate-900')}
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => { setConfirmingDelete(false); setDeleteText(''); }}
                      disabled={dataBusy === 'delete'}
                      className={cn(pill(false), 'bg-white dark:bg-slate-900 disabled:opacity-60')}
                    >
                      {tx.cancel}
                    </button>
                    <button
                      type="button"
                      onClick={runDelete}
                      disabled={dataBusy !== null || deleteText.trim().toUpperCase() !== tx.deleteWord}
                      className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold bg-red-600 hover:bg-red-700 text-white transition-all disabled:opacity-50"
                    >
                      {dataBusy === 'delete' && <Loader2 size={16} className="animate-spin" />}
                      {dataBusy === 'delete' ? tx.deleting : tx.deleteConfirm}
                    </button>
                  </div>
                </div>
              )}
              {dataMessage && (
                <p role="status" className={cn('text-sm', dataMessage.error ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-300')}>
                  {dataMessage.text}
                </p>
              )}
            </div>
          )}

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
