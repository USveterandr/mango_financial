import { useCallback } from 'react';
import { create } from 'zustand';
import { getLocales } from 'expo-localization';
import { en } from './en';
import { es } from './es';
import { resolveLanguage, translate, type Language, type LanguagePref } from './core';

export type { Language, LanguagePref } from './core';
export type TKey = keyof typeof en;

const STORAGE_KEY = 'mango.language.v1';
const dicts = { en, es } as const;

function deviceLanguage(): string | null {
  try {
    return getLocales()[0]?.languageCode ?? null;
  } catch {
    return null;
  }
}

function storage() {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('@react-native-async-storage/async-storage').default;
  } catch {
    return null;
  }
}

interface LangState {
  pref: LanguagePref;
  language: Language;
  setPref: (pref: LanguagePref) => void;
  hydrate: () => Promise<void>;
}

export const useLanguageStore = create<LangState>((set) => ({
  pref: 'system',
  language: resolveLanguage('system', deviceLanguage()),
  setPref: (pref) => {
    set({ pref, language: resolveLanguage(pref, deviceLanguage()) });
    void storage()?.setItem(STORAGE_KEY, pref);
  },
  hydrate: async () => {
    const saved = (await storage()?.getItem(STORAGE_KEY)) as LanguagePref | null;
    if (saved === 'en' || saved === 'es' || saved === 'system') {
      set({ pref: saved, language: resolveLanguage(saved, deviceLanguage()) });
    }
  },
}));

/** Translate outside React (alerts built in event handlers, store helpers). */
export function t(key: TKey, params?: Record<string, string | number>): string {
  return translate(dicts, useLanguageStore.getState().language, key, params);
}

/** Hook: re-renders on language change. */
export function useT() {
  const language = useLanguageStore((s) => s.language);
  return useCallback(
    (key: TKey, params?: Record<string, string | number>) => translate(dicts, language, key, params),
    [language]
  );
}

export function useLanguage() {
  const language = useLanguageStore((s) => s.language);
  const pref = useLanguageStore((s) => s.pref);
  const setPref = useLanguageStore((s) => s.setPref);
  return { language, pref, setPref };
}

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

/** Built-in category / account names are stored in English; show them in the user's language. Custom names pass through. */
export function useSystemName() {
  const language = useLanguageStore((s) => s.language);
  return useCallback(
    (name: string): string => {
      const key = `sys.${slug(name)}`;
      return (dicts[language] as Record<string, string>)[key] ?? name;
    },
    [language]
  );
}
