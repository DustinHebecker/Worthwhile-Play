import { createLocaleContent, type GameMessages, type GameMetadata } from '@wp/game-core';
import { SUPPORTED_LOCALES } from '@wp/localization';
import { defineAdventureGame, optionalTextKeys, plainArt, textKeys, withAdventureMessages, type Adventure, type Catalogue, type Scheduler, type Speech } from '../src';
import { WATCHTOWER } from './fixture';

/**
 * Fixture texts: every derived key, per locale, as "<locale>:<key>" (enough to find them in the DOM) — plus the
 * optional way labels of every place but `back` (whose way button shows the fallback, the place's name).
 */
export const fixtureTexts = (locale: string, adv: Adventure = WATCHTOWER): Catalogue =>
  Object.fromEntries([...textKeys(adv), ...optionalTextKeys(adv).filter((k) => !k.includes('.back.way.'))].map((k) => [k, `${locale}:${k}`]));

const own: GameMessages = Object.fromEntries(
  SUPPORTED_LOCALES.map((l) => [l, { title: `${l}: Watchtower`, tagline: `${l}: a test adventure`, rules: `${l}: explore, combine, deduce.` }])
);

export const FIXTURE_METADATA: GameMetadata = {
  id: 'watchtower',
  stateVersion: 1,
  skills: ['deduction'],
  typicalMinutes: [5, 10],
  inputMethods: ['pointer', 'touch', 'keyboard'],
  capabilities: { offline: true, audio: 'optional', aiOptional: false, webgpu: 'none', network: 'none', pauseable: true },
  messages: withAdventureMessages(own)
};

const store = createLocaleContent<Catalogue>(Object.fromEntries(SUPPORTED_LOCALES.map((l) => [l, () => Promise.resolve(fixtureTexts(l))])));

export function fixtureGame(speech?: Speech, adventure: Adventure = WATCHTOWER, clock?: Scheduler) {
  const content = adventure === WATCHTOWER ? store : createLocaleContent<Catalogue>(Object.fromEntries(SUPPORTED_LOCALES.map((l) => [l, () => Promise.resolve(fixtureTexts(l, adventure))])));
  return defineAdventureGame({ metadata: FIXTURE_METADATA, adventure, art: plainArt, content, speech: () => speech, ...(clock ? { clock } : {}) });
}
