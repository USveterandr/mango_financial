import { en } from '@/i18n/en';
import { es } from '@/i18n/es';
import { interpolate, resolveLanguage, translate } from '@/i18n/core';

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('i18n', () => {
  const enKeys = Object.keys(en).sort();
  const esKeys = Object.keys(es).sort();

  test('English and Spanish define exactly the same keys', () => {
    expect(esKeys).toEqual(enKeys);
  });

  test('no empty strings and identical placeholders in both languages', () => {
    for (const key of enKeys) {
      const a = (en as Record<string, string>)[key];
      const b = (es as Record<string, string>)[key];
      expect(a.trim().length).toBeGreaterThan(0);
      expect(b.trim().length).toBeGreaterThan(0);
      expect({ key, ph: placeholders(b) }).toEqual({ key, ph: placeholders(a) });
    }
  });

  test('language resolution follows the device unless overridden', () => {
    expect(resolveLanguage('system', 'es')).toBe('es');
    expect(resolveLanguage('system', 'es-MX')).toBe('es');
    expect(resolveLanguage('system', 'fr')).toBe('en');
    expect(resolveLanguage('system', null)).toBe('en');
    expect(resolveLanguage('en', 'es')).toBe('en');
    expect(resolveLanguage('es', 'en')).toBe('es');
  });

  test('interpolation and fallback', () => {
    expect(interpolate('Hi {name}, {n} left', { name: 'Ana', n: 3 })).toBe('Hi Ana, 3 left');
    expect(interpolate('Hi {name}')).toBe('Hi {name}');
    const dicts = { en: { a: 'A' }, es: {} as Record<string, string> };
    expect(translate(dicts, 'es', 'a')).toBe('A'); // falls back to English
    expect(translate(dicts, 'es', 'missing')).toBe('missing');
  });

  test('every plan tier and validation code used by the app has a translation', () => {
    for (const k of ['tier.solo', 'tier.family', 'tier.startup', 'tier.enterprise', 'val.amountRequired', 'val.amountInvalid', 'val.merchantRequired', 'val.dateFormat', 'val.accountRequired', 'val.categoryRequired', 'dup.exact', 'dup.fuzzy']) {
      expect(enKeys).toContain(k);
    }
  });
});
