import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { SUPPORTED_LOCALES } from '@wp/game-core';
import { STATS } from '@wp/life-engine';
import { describe, expect, it } from 'vitest';
import { en } from '../src/locales/en';
import { messages } from '../src/messages';
import { OUTCOME_FLAGS, REGIONS, textIdOf } from '../src/rules';

type Texts = Readonly<Record<string, string>>;
const english: Texts = en;
const plain = (s: string): string => s.replaceAll('\u00a0', ' ');
const holes = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
/** Names of sources, the same in every language. */
const NAMES = /World Inequality Lab|Bundesbank|Eurostat/g;
const LATIN = ['de', 'nl', 'es', 'fr', 'pt', 'it', 'pl', 'tr', 'en'];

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
  it('keep the sources and the years of the data', () => {
    for (const [key, text] of Object.entries(english)) {
      for (const name of text.match(NAMES) ?? []) expect(all[key], key).toContain(name);
      for (const year of text.match(/20\d\d/g) ?? []) expect(all[key], key).toContain(year);
    }
  });
  it.skipIf(locale === 'en')('are translated: no whole sentence is left in English', () => {
    for (const [key, text] of Object.entries(all)) if (plain(english[key]!).split(' ').length > 2) expect(plain(text), key).not.toBe(plain(english[key]!));
  });
  it.skipIf(LATIN.includes(locale))('have no Latin words but the names of the sources', () => {
    for (const [key, text] of Object.entries(all)) expect(text.replace(NAMES, '').replace(/\{\w+\}/g, ''), key).not.toMatch(/[A-Za-z]{2,}/);
  });
});

describe('message keys', () => {
  it('exist for everything the engine and the view can name', () => {
    const used = new Set<string>();
    for (const { profile, events } of Object.values(REGIONS)) {
      used.add(`region.${profile.id}`).add(`review.simplified.${profile.id}`).add(`household.${profile.id}`);
      for (const h of profile.households) used.add(`household.${h.id}`);
      for (const def of events) {
        const id = textIdOf(def);
        used.add(`event.${id}.title`).add(`event.${id}.text`);
        for (const c of def.choices) used.add(`choice.${id}.${c.id}`);
      }
    }
    for (const flag of OUTCOME_FLAGS) used.add(`outcome.${flag}`);
    for (const id of STATS) used.add(`stat.${id}`);
    // Keys written out in the sources: t('…') and the scene descriptions.
    const src = join(import.meta.dirname, '../src');
    for (const file of readdirSync(src).filter((f) => f.endsWith('.ts'))) {
      for (const [, key] of readFileSync(join(src, file), 'utf8').matchAll(/'((?:scene|review|status|time|budget|log|event|family(?!\.parent-dies)|help|wip|hint|setting)\.[\w.-]+)'/g)) used.add(key!);
    }
    expect([...used].filter((key) => !Object.hasOwn(english, key))).toEqual([]);
    expect(used).toContain('review.legend');
  });
});
