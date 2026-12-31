import { SUPPORTED_LOCALES } from '@wp/localization';
import { beforeAll, describe, expect, it } from 'vitest';
import { CONTENT_LOADERS } from '../src/content';
import { COMMON, OWN } from '../src/content/catalogue';
import { parseFigures } from '../src/content/parse';
import { choose, KINDS, MAX_PEOPLE, type Figure } from '../src/rules';

const all = new Map<string, readonly Figure[]>();
beforeAll(async () => {
  for (const locale of SUPPORTED_LOCALES) all.set(locale, await CONTENT_LOADERS[locale]());
});
const count = (list: readonly Figure[], kind: string) => list.filter((f) => f.kind === kind).length;

describe('the figures', () => {
  it('are at least 150, equally many of each kind in every language', () => {
    for (const [locale, list] of all) {
      expect(list.length, locale).toBeGreaterThanOrEqual(150);
      expect(list.length, locale).toBe(COMMON.length + KINDS.reduce((n, k) => n + (OWN[k] ?? 0), 0));
      for (const k of KINDS) expect(count(list, k), `${locale} ${k}`).toBe(COMMON.filter((c) => c.kind === k).length + (OWN[k] ?? 0));
    }
  });
  it('have different ids and different names, in proper letters', () => {
    for (const [locale, list] of all) {
      expect(new Set(list.map((f) => f.id)).size, locale).toBe(list.length);
      const names = list.map((f) => f.name.toLocaleLowerCase(locale));
      expect(names.filter((n, i) => names.indexOf(n) !== i), locale).toEqual([]);
      for (const f of list) {
        expect(f.id).toMatch(/^[a-z0-9-]{1,40}$/);
        expect(f.name, `${locale} ${f.id}`).toBe(f.name.trim());
        expect([...f.name].length, `${locale} ${f.name}`).toBeLessThanOrEqual(40);
        expect([...f.hint].length, `${locale} ${f.hint}`).toBeLessThanOrEqual(130);
        expect(`${f.name}${f.hint}`).not.toMatch(/[|`]|\$\{/);
      }
    }
  });
  it('mix no other alphabet into a word', () => {
    const script: Record<string, RegExp> = { ru: /\p{sc=Cyrillic}/u, uk: /\p{sc=Cyrillic}/u, ar: /\p{sc=Arabic}/u, hi: /\p{sc=Devanagari}/u, ko: /\p{sc=Hangul}/u, 'zh-Hans': /\p{sc=Han}/u, ja: /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]/u };
    for (const [locale, list] of all) for (const f of list) {
      const text = `${f.name} ${f.hint}`;
      if (script[locale]) {
        expect(f.name, `${locale} ${f.id}`).toMatch(script[locale]);
        // Roman numbers of centuries are the only Latin letters.
        expect(text.replace(/\b[IVX]+\b/g, ''), `${locale} ${f.id}`).not.toMatch(/\p{sc=Latin}/u);
      } else expect(text, `${locale} ${f.id}`).toMatch(/^[\p{sc=Latin}\p{sc=Common}]+$/u);
      if (locale === 'ko') expect(text, f.id).not.toMatch(/\p{sc=Han}/u);
    }
    for (const f of all.get('uk')!) expect(`${f.name} ${f.hint}`, f.id).not.toMatch(/[ыэъё]/i);
    for (const f of all.get('ru')!) expect(`${f.name} ${f.hint}`, f.id).not.toMatch(/[іїєґ]/i);
  });
  it('explain everybody from history and from tales', () => {
    for (const [locale, list] of all) for (const f of list) if (f.kind === 'history' || f.kind === 'tales') expect(f.hint, `${locale} ${f.id}`).not.toBe('');
  });
  it('are enough for the largest table with any choice, and a swap each time', () => {
    for (const [locale, list] of all) for (const kind of KINDS) for (const easy of [true, false]) expect(choose(list, { way: 'secret', kinds: [kind], easy }).length, `${locale} ${kind} ${easy}`).toBeGreaterThanOrEqual(MAX_PEOPLE + 6);
  });
});

describe('reading them', () => {
  it('refuses what is not a figure', () => {
    expect(parseFigures('elephant|Elephant\n# tales\n+new-one|New|Hint')).toEqual([
      { id: 'elephant', name: 'Elephant', hint: '', kind: 'animals', easy: true },
      { id: 'new-one', name: 'New', hint: 'Hint', kind: 'tales', easy: true }
    ]);
    for (const wrong of ['nobody|X', 'elephant|', '# tales\nelephant|Elephant']) expect(() => parseFigures(wrong)).toThrow();
  });
});
