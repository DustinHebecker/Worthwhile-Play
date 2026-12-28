import { SUPPORTED_LOCALES } from '@wp/game-core';
import { describe, expect, it } from 'vitest';
import { en } from '../src/locales/en';
import { messages } from '../src/messages';

type Texts = Readonly<Record<string, string>>;
const english: Texts = en;
const plain = (s: string): string => s.replaceAll('\u00ad', '').replaceAll('\u00a0', ' ');
const holes = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();

describe.each(SUPPORTED_LOCALES)('texts in %s', (locale) => {
  const all = messages[locale] as Texts;
  it('have every key and every placeholder of the English ones', () => {
    expect(Object.keys(all).sort()).toEqual(Object.keys(english).sort());
    for (const [key, text] of Object.entries(all)) {
      expect(text.trim(), key).not.toBe('');
      expect(holes(text), key).toEqual(holes(english[key]!));
    }
  });
  it('keep the names of the aircraft, and a value together with its unit', () => {
    for (const [key, text] of Object.entries(english)) for (const name of text.match(/WPF\u00a0\d+/g) ?? []) expect(all[key], key).toContain(name);
    for (const key of ['hud.height', 'hud.throttle', 'hud.gate', 'hud.tank', 'hud.deck']) expect(all[key], key).not.toMatch(/\} (?:m|м|م|मी|%)(?!\p{L})/u);
  });
  it('name the letter keys that work', () => {
    for (const key of ['W/S', 'A/D', 'C', 'E', 'G', 'H', 'M', 'P']) expect(all['ready.keys']).toMatch(new RegExp(`· ${key}[\\s:：]`));
  });
  it.skipIf(locale === 'en')('are translated: no whole sentence is left in English', () => {
    for (const [key, text] of Object.entries(all)) if (plain(english[key]!).split(' ').length > 3) expect(plain(text), key).not.toBe(plain(english[key]!));
  });
});
