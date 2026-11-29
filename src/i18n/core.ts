// Pure i18n core (no React / native imports) so it can be unit-tested.
export type Language = 'en' | 'es';
export type LanguagePref = 'system' | Language;
export type Dict = Record<string, string>;

export function resolveLanguage(pref: LanguagePref, deviceLanguageCode: string | null | undefined): Language {
  if (pref === 'en' || pref === 'es') return pref;
  return (deviceLanguageCode ?? '').toLowerCase().startsWith('es') ? 'es' : 'en';
}

/** Replaces {name} placeholders. Missing params are left visible so bugs are noticeable. */
export function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
}

export function translate(
  dicts: Record<Language, Dict>,
  lang: Language,
  key: string,
  params?: Record<string, string | number>
): string {
  const raw = dicts[lang][key] ?? dicts.en[key] ?? key;
  return interpolate(raw, params);
}
