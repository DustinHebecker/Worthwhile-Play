import { SUPPORTED_LOCALES } from '@wp/localization';
import { beforeAll, describe, expect, it } from 'vitest';
import { CONTENT_LOADERS, EASY, parseScales, SCALES } from '../src/content';
import type { Scale } from '../src/rules';

const all = new Map<string, readonly Scale[]>();
beforeAll(async () => {
  for (const locale of SUPPORTED_LOCALES) all.set(locale, await CONTENT_LOADERS[locale]());
});

describe('the scales', () => {
  it('are 80 in every language, half of them simple', () => {
    expect(all.size).toBe(16);
    for (const [locale, list] of all) {
      expect(list, locale).toHaveLength(SCALES);
      expect(list.filter((s) => s.easy), locale).toHaveLength(EASY);
      expect(list.map((s) => s.id)).toEqual(Array.from({ length: SCALES }, (_, i) => `s${i + 1}`));
    }
  });
  it('have two different ends, are all different and short enough for half a phone', () => {
    for (const [locale, list] of all) {
      expect(new Set(list.map((s) => `${s.low}/${s.high}`)).size, locale).toBe(SCALES);
      for (const s of list) {
        expect(s.low, locale).not.toBe(s.high);
        for (const end of [s.low, s.high]) {
          expect(end, locale).toBe(end.trim());
          expect([...end].length, `${locale} ${end}`).toBeLessThanOrEqual(45);
        }
      }
    }
  });
  it('are in the letters of their language', () => {
    const script: Record<string, RegExp> = { ru: /\p{sc=Cyrillic}/u, uk: /\p{sc=Cyrillic}/u, ar: /\p{sc=Arabic}/u, hi: /\p{sc=Devanagari}/u, ko: /\p{sc=Hangul}/u, 'zh-Hans': /\p{sc=Han}/u, ja: /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]/u };
    for (const [locale, list] of all) for (const end of list.flatMap((s) => [s.low, s.high])) {
      if (script[locale]) {
        expect(end, locale).toMatch(script[locale]);
        expect(end, locale).not.toMatch(/\p{sc=Latin}/u);
      } else expect(end, locale).toMatch(/^[\p{sc=Latin}\p{sc=Common}]+$/u);
      if (locale === 'uk') expect(end).not.toMatch(/[ыэъё]/);
      if (locale === 'ru') expect(end).not.toMatch(/[іїєґ]/);
    }
  });
  it('are refused when one is missing', () => {
    const lines = Array.from({ length: SCALES }, (_, i) => `a${i} / b${i}`);
    expect(parseScales(lines.join('\n'))[40]).toEqual({ id: 's41', low: 'a40', high: 'b40', easy: false });
    for (const wrong of [lines.slice(1), ['a', ...lines.slice(1)], ['a / b / c', ...lines.slice(1)], [' / b', ...lines.slice(1)]]) expect(() => parseScales(wrong.join('\n'))).toThrow();
  });
});
