import { SUPPORTED_LOCALES } from '@wp/game-core';
import { describe, expect, it } from 'vitest';
import { MISSION_IDS } from '../src/missions';
import { filled, storyTexts, type StoryTexts } from '../src/story-texts';
import { en } from '../src/story-texts/en';

const flat = (x: StoryTexts): [string, string][] => [...Object.entries(x.say), ...Object.entries(x.missions).flatMap(([id, m]) => Object.entries(m).map(([k, v]): [string, string] => [`${id}.${k}`, v as string]))];
const holes = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
const english = new Map(flat(en));

describe.each(SUPPORTED_LOCALES)('the story in %s', (locale) => {
  it('has every text with every value, and nothing left in English', async () => {
    await storyTexts.preload(locale);
    expect(storyTexts.isLoaded(locale)).toBe(true);
    const all = flat(storyTexts.get(locale));
    expect(all.map(([k]) => k).sort()).toEqual([...english.keys()].sort());
    for (const [key, text] of all) {
      expect(text.trim(), key).not.toBe('');
      expect(holes(text), key).toEqual(holes(english.get(key)!));
      if (locale !== 'en' && english.get(key)!.split(' ').length > 3) expect(text, key).not.toBe(english.get(key));
    }
  });
  it('has titles that fit on a card, and keeps a value with its unit', async () => {
    await storyTexts.preload(locale);
    const { say, missions } = storyTexts.get(locale);
    expect(Object.keys(missions)).toEqual([...MISSION_IDS]);
    for (const m of Object.values(missions)) expect([...m.title].length, m.title).toBeLessThan(45);
    for (const key of ['far', 'film'] as const) expect(say[key], key).not.toMatch(/\} (?:m|м|م|मी|%)(?!\p{L})/u);
  });
});
it('values are put into their places, and unknown ones stay visible', () => {
  expect(filled('{n} of {count}', { n: 1, count: 12 })).toBe('1 of 12');
  expect(filled('{n} {m}', { n: 0 })).toBe('0 {m}');
  expect(filled('no values')).toBe('no values');
});
