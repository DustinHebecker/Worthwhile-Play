import { SUPPORTED_LOCALES } from '@wp/localization';
import { beforeAll, describe, expect, it } from 'vitest';
import { CONTENT_LOADERS, PAIRS_PER_TOPIC, parsePairs } from '../src/content';
import { TOPICS, type Pair } from '../src/rules';

const all = new Map<string, readonly Pair[]>();
beforeAll(async () => {
  for (const locale of SUPPORTED_LOCALES) all.set(locale, await CONTENT_LOADERS[locale]());
});

describe('the words', () => {
  it('are 200 in every language, 20 for each topic', () => {
    expect(all.size).toBe(16);
    for (const [locale, pairs] of all) for (const topic of TOPICS) expect(pairs.filter((p) => p.topic === topic).length, `${locale} ${topic}`).toBe(PAIRS_PER_TOPIC);
    expect(all.get('en')!.flatMap((p) => p.words)).toHaveLength(200);
  });
  it('are all different, short, and have their own ids', () => {
    for (const [locale, pairs] of all) {
      const words = pairs.flatMap((p) => p.words).map((w) => w.toLocaleLowerCase(locale));
      expect(words.filter((w, i) => words.indexOf(w) !== i), locale).toEqual([]);
      const ids = pairs.flatMap((p) => p.ids);
      expect(new Set(ids).size).toBe(200);
      for (const id of ids) expect(id).toMatch(/^[a-z]+-\d+[ab]$/);
      for (const w of words) expect([...w].length, `${locale} ${w}`).toBeLessThanOrEqual(24);
    }
  });
  it('are in the letters of their language', () => {
    const script: Record<string, RegExp> = { ru: /\p{sc=Cyrillic}/u, uk: /\p{sc=Cyrillic}/u, ar: /\p{sc=Arabic}/u, hi: /\p{sc=Devanagari}/u, ko: /\p{sc=Hangul}/u, 'zh-Hans': /\p{sc=Han}/u, ja: /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]/u };
    for (const [locale, pairs] of all) for (const w of pairs.flatMap((p) => p.words)) {
      if (script[locale]) {
        expect(w, locale).toMatch(script[locale]);
        expect(w, locale).not.toMatch(/\p{sc=Latin}/u);
      } else expect(w, locale).toMatch(/^[\p{sc=Latin}\p{sc=Common}]+$/u);
      if (locale === 'uk') expect(w).not.toMatch(/[ыэъё]/);
      if (locale === 'ru') expect(w).not.toMatch(/[іїєґ]/);
    }
  });
  it('are refused when a topic is not complete', () => {
    const line = (topic: string, n = 10) => `${topic}: ${Array.from({ length: n }, (_, i) => `a${i}/b${i}`).join(', ')}`;
    const good = TOPICS.map((t) => line(t)).join('\n');
    expect(parsePairs(good)[11]).toEqual({ topic: 'animals', ids: ['animals-2a', 'animals-2b'], words: ['a1', 'b1'] });
    expect(() => parsePairs(good.replace(line('jobs'), line('jobs', 9)))).toThrow('jobs');
    expect(() => parsePairs(good.replace('a0/b0', 'a0'))).toThrow('food');
    expect(() => parsePairs(good.replace('a0/b0', 'a0/'))).toThrow('food');
  });
});
