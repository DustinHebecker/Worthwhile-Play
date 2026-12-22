import { compile, type Action, type Adventure, type Compiled, type Hotspot, type TimeRoom } from '../src';

/**
 * Era fixture (design § 9.6, § 9.7 example 5): one hall in two eras, earliest first `past`, then `now`.
 *
 * The story starts *now* (as Adventure B does). The console sends you back once (story travel) to the same hall in
 * the past; there, in the planter (a time room), you plant a seedling and hasten it until it has rooted. That sets
 * the past's era fact `planted`. The beacon sends you back to now, where the derived fact `roots` ("its roots have
 * cracked the sealed floor") shows a crack in the hall's floor: a new route down into the vault, the ending.
 *
 * All scenes share one region, so the map's era boundary (not the region rule) is what keeps the eras apart.
 */
const box = { x: 100, y: 100, w: 200, h: 200 };
const spot = (id: string, on: Hotspot['on'] = {}, visible?: Hotspot['visible']): Hotspot => ({ id, shape: box, on, ...(visible ? { visible } : {}) });

export const PLANTER: TimeRoom = {
  id: 'planter',
  scene: 'planter',
  objects: [
    // Four sub-steps per state: a planted seedling stays planted for a beat, then sprouts and rests until hastened.
    { id: 'seedling', hs: 'soil', states: ['bag', 'planted', 'sprout', 'rooted'], next: { bag: 'bag', planted: 'sprout', sprout: 'rooted', rooted: 'rooted' }, every: 4, rest: ['sprout'], scalable: true }
  ],
  stages: [{ goal: { obj: 'seedling', is: 'rooted' }, solved: [{ set: 'planted', to: 1 }, { go: 'hall-past' }] }]
};

export const ERAS: Adventure = {
  id: 'eras',
  contentVersion: 1,
  start: { scene: 'hall-now', flags: { 'p-hasten': 1, capacity: 1 } },
  flags: { 'p-hasten': { max: 1 }, capacity: { max: 1 }, planted: { max: 1, era: 'past' }, 'console-on': { max: 1, era: 'now' } },
  eras: [{ id: 'past' }, { id: 'now' }],
  links: [{ id: 'roots', era: 'now', when: { flag: 'planted' } }],
  items: [],
  clues: [],
  scenes: [
    {
      id: 'hall-now',
      region: 'station', timeless: true,
      era: 'now',
      location: 'hall',
      hotspots: [
        spot('console', {
          use: [{ when: { not: { visited: 'hall-past' } }, then: [{ set: 'console-on', to: 1 }, { travelEra: 'past' }] }, {}],
          examine: [{ when: { flag: 'console-on' } }, {}]
        }),
        spot('crack', { use: [{ then: [{ go: 'vault' }] }] }, { link: 'roots' }),
        spot('store-door', { use: [{ then: [{ go: 'store' }] }] })
      ]
    },
    { id: 'store', region: 'station', timeless: true, era: 'now', hotspots: [spot('back', { use: [{ then: [{ go: 'hall-now' }] }] })] },
    {
      id: 'hall-past',
      region: 'station', timeless: true,
      era: 'past',
      location: 'hall',
      hotspots: [
        spot('planter-door', { use: [{ when: { not: { room: 'planter' } }, then: [{ go: 'planter' }] }, {}] }),
        spot('beacon', { use: [{ when: { room: 'planter' }, then: [{ travelEra: 'now' }] }, {}] })
      ]
    },
    {
      id: 'planter',
      region: 'station', timeless: true,
      era: 'past',
      hotspots: [
        { timeless: true, ...spot('soil', { use: [{ when: { obj: 'seedling', is: 'bag' }, then: [{ obj: 'seedling', to: 'planted' }] }, {}] }) },
        spot('back', { use: [{ then: [{ go: 'hall-past' }] }] })
      ]
    },
    { id: 'vault', region: 'station', timeless: true, era: 'now', location: 'vault', hotspots: [spot('roots')] }
  ],
  combinations: [],
  deductions: [],
  dialogues: [],
  goals: [
    { id: 'plant', active: { all: [] }, done: { flag: 'planted' } },
    { id: 'vault', active: { flag: 'planted' }, done: { visited: 'vault' } }
  ],
  chapters: [],
  endings: [{ id: 'found', when: { visited: 'vault' } }],
  time: { capacity: 'capacity', powers: { hasten: 'p-hasten' }, rooms: [PLANTER] }
};

let compiled: Compiled | undefined;
/**
 * The compiled fixture, built on first use inside a test (not at import): a mutant of `compile` that rejects the
 * fixture then fails the tests that use it, instead of the whole file failing to load (which mutation testing
 * cannot count as a kill).
 */
export const ec = (): Compiled => (compiled ??= compile(ERAS));

/** A shortest solution (checked by the checker test). */
export const ERAS_WALKTHROUGH: readonly Action[] = [
  { a: 'use', hs: 'console' },
  { a: 'use', hs: 'planter-door' },
  { a: 'use', hs: 'soil' },
  { a: 'power', power: 'hasten', obj: 'seedling' },
  { a: 'wait', beats: 1 },
  { a: 'use', hs: 'beacon' },
  { a: 'use', hs: 'crack' }
];
