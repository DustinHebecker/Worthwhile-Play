import { describe, expect, it } from 'vitest';
import type { Adventure } from '../src';
import { checkAdventure, type Catalogues, type CheckOptions } from '../src/check';
import { CRANE } from './crane';
import { ERAS } from './eras';
import { FIGHT } from './fight';
import { WATCHTOWER } from './fixture';
import { fixtureTexts } from './game';
import { STATION } from './station';
import { twin } from './twin';

/**
 * The checker's whole reports (errors, warnings, metrics) on the fixtures, pinned by a snapshot that was recorded with
 * the checker before its speed-up (design § 8.3, "checker performance"): the faster exploration, P13 and interpreter
 * must report exactly the same. A change to a fixture or to a check updates the snapshot deliberately (`vitest -u`).
 */
const leakyEras: Adventure = {
  ...ERAS,
  items: [{ id: 'lens' }, { id: 'strap' }],
  clues: [{ id: 'glint' }],
  start: { ...ERAS.start, items: ['lens', 'strap'] },
  combinations: [{ items: ['lens', 'strap'], rules: [{ when: { all: [{ flag: 'console-on' }, { not: { visited: 'vault' } }] }, then: [{ learn: 'glint' }] }] }]
};
const texts = (adv: Adventure): Catalogues => {
  const de = { ...fixtureTexts('de', adv) };
  delete de[Object.keys(de)[0] ?? ''];
  return { en: fixtureTexts('en', adv), de: { ...de, 'scene.nowhere': 'x' } };
};

const CASES: readonly (readonly [string, () => Adventure, CheckOptions])[] = [
  ['watchtower with texts', () => WATCHTOWER, { texts: texts(WATCHTOWER) }],
  ['watchtower over budget', () => WATCHTOWER, { budget: 40 }],
  ['fight', () => FIGHT, {}],
  ['station', () => STATION, {}],
  ['station, small room budget', () => STATION, { roomBudget: 3 }],
  ['crane', () => CRANE, {}],
  ['eras', () => ERAS, {}],
  ['eras, a later-era fact read in the past (P13)', () => leakyEras, {}],
  ['twin', () => twin(), {}],
  ['twin, needs held', () => twin({ needs: { powers: 1, capacity: 2 } }), {}],
  ['twin, needs not held', () => twin({ needs: { powers: 2, capacity: 3 } }), {}],
  ['twin, hold and slow', () => twin({ powers: ['hold', 'slow'], blockB: true, needs: { powers: 2, capacity: 2 } }), {}],
  ['twin, propped', () => twin({ prop: true, needs: { capacity: 2 } }), {}],
  ['twin, capacity 1', () => twin({ capacity: 1, max: 3 }), {}]
];

describe('the checker reports exactly what it reported before its speed-up', () => {
  it.each(CASES)('%s', (_name, adv, opts) => {
    expect(checkAdventure(adv(), opts)).toMatchSnapshot();
  });
});
