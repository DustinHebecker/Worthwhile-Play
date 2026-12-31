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
      expect(text.trim(), key).toBe(text);
      expect(text, key).not.toBe('');
      expect(holes(text), key).toEqual(holes(english[key]!));
    }
  });
  it('keep a value together with its unit', () => {
    for (const key of ['hud.left', 'hud.high', 'hud.edge', 'hud.swing', 'hud.ahead', 'hud.behind']) expect(all[key], key).toMatch(/\{value\}\u00a0\p{L}/u);
  });
  it('name the letter keys that work', () => {
    for (const key of ['P', 'M']) expect(all['ready.keys']).toMatch(new RegExp(`(?<!\\p{Script=Latin})${key}(?!\\p{Script=Latin})`, 'u'));
  });
  it('call the figures by one name, on the menu, in the race and at the end', () => {
    for (const id of ['mika', 'nilo', 'tilda', 'odo']) expect(all[`figure.${id}`], id).toContain(all[`name.${id}`]);
  });
  it('are short where there is little room', () => {
    for (const key of ['deed.jump', 'deed.open', 'deed.pack', 'deed.none']) {
      expect(all[key]!.length, key).toBeLessThanOrEqual(19);
      for (const word of all[key]!.split(' ')) expect(word.length, key).toBeLessThanOrEqual(12);
    }
    for (const key of ['hud.lee', 'hud.exit', 'hud.swing', 'hud.edge', 'hud.mishap.solid', 'hud.mishap.fall']) expect(all[key]!.length, key).toBeLessThanOrEqual(46);
  });
  it.skipIf(locale === 'en')('are translated: no whole sentence is left in English', () => {
    for (const [key, text] of Object.entries(all)) if (plain(english[key]!).split(' ').length > 3) expect(plain(text), key).not.toBe(plain(english[key]!));
  });
});
