import { SUPPORTED_LOCALES } from '@wp/localization';
import { beforeAll, describe, expect, it } from 'vitest';
import { CONTENT_LOADERS, contentFor, preloadContent } from '../src/content';
import { ALL_SCALES, type LocaleContent } from '../src/scales';

const CONTENT: Record<string, LocaleContent> = {};
beforeAll(async () => {
  for (const [locale, load] of Object.entries(CONTENT_LOADERS)) CONTENT[locale] = await load();
});
/** Signs of these scripts are about twice as wide. */
const WIDE = new Set(['zh-Hans', 'ja', 'ko']);

describe('the scales in 16 languages', () => {
  it('are there in every language', () => {
    expect(Object.keys(CONTENT).sort()).toEqual([...SUPPORTED_LOCALES].sort());
  });
  for (const locale of SUPPORTED_LOCALES) {
    it(`${locale}: equally many, every end short and different, no pair twice`, () => {
      const table = CONTENT[locale]!;
      expect(Object.keys(table).sort()).toEqual([...ALL_SCALES].sort());
      const pairs = new Set<string>();
      for (const id of ALL_SCALES) {
        const [a, b] = table[id];
        for (const end of [a, b]) {
          expect(end, `${id}`).toBe(end.trim());
          expect(end.length, `${id}: ${end}`).toBeGreaterThan(0);
          expect(end.length, `${id}: ${end}`).toBeLessThanOrEqual(WIDE.has(locale) ? 16 : 36);
          expect(end, `${id}`).not.toMatch(/[{}"„“”«»「」]|\s\s/);
        }
        expect(a.toLocaleLowerCase(locale), id).not.toBe(b.toLocaleLowerCase(locale));
        pairs.add([a, b].sort().join('|').toLocaleLowerCase(locale));
      }
      expect(pairs.size).toBe(ALL_SCALES.length);
      // The same word may not stand for two different things on two scales.
      const ends = ALL_SCALES.flatMap((id) => table[id]);
      expect(ends.filter((e, i) => ends.indexOf(e) !== i)).toEqual([]);
    });
  }
  it('are written for each language, not left in English', () => {
    const en = CONTENT.en!;
    for (const locale of SUPPORTED_LOCALES) {
      if (locale === 'en') continue;
      expect(ALL_SCALES.filter((id) => CONTENT[locale]![id].every((e, i) => e === en[id][i])), locale).toEqual([]);
    }
  });
  it('are read by locale after loading, English for others', async () => {
    await preloadContent('de');
    expect(contentFor('de')['cold-hot']).toEqual(['kalt', 'heiß']);
    expect(contentFor('xx')['cold-hot']).toEqual(['cold', 'hot']);
  });
});
