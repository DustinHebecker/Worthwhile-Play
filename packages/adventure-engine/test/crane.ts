import { compile, type Action, type Adventure, type Compiled, type Hotspot, type TimeRoom } from '../src';

/**
 * Riding fixture (design § 9.4 rule T4, § 9.7 example 6, *crate lift*): a quay with a crane.
 *
 * You pick up the cargo in the yard and walk onto the quay (a time room). As you arrive, a crate slips off the
 * crane's hook (hook → falling → ground, one step per beat). The cargo is needed up at the loft hatch, beside the
 * hook. Put the cargo on the fallen crate (use the item on it: the room's loose thing `load` now rests on the
 * crate), then rewind the crate to the hook: it rises back along its own path, and the load rides along. The
 * crane's jib swings across the hook's place every other two beats (clear, clear, over, over): while it is over
 * there, a rewind *into* the hook is refused (something solid is there now), a rewind into mid-fall is not.
 *
 * The cargo stays an item in your inventory while the room runs (rooms change only their own objects; a rewind
 * never touches what you carry). Solving the room hands it over at the hatch (`take`) and takes you up.
 */
const box = { x: 100, y: 100, w: 200, h: 200 };
const spot = (id: string, on: Hotspot['on'] = {}, extra: Partial<Hotspot> = {}): Hotspot => ({ id, shape: box, on, ...extra });

export const LIFT: TimeRoom = {
  id: 'lift',
  scene: 'quay',
  objects: [
    {
      id: 'crate',
      hs: 'crate',
      states: ['hook', 'falling', 'ground'],
      next: { hook: 'falling', falling: 'ground', ground: 'ground' },
      rewindable: true,
      blocked: [{ power: 'rewind', into: ['hook'], when: { obj: 'jib', is: 'over' } }]
    },
    // Every 4 half beats: two beats clear, two beats over the hook's place.
    { id: 'jib', hs: 'jib', states: ['clear', 'over'], next: { clear: 'over', over: 'clear' }, every: 4 },
    // A loose thing: lying on the crate it goes wherever the crate goes.
    { id: 'load', hs: 'load', states: ['none', 'crate'], next: { none: 'none', crate: 'crate' }, restsOn: { crate: 'crate' } }
  ],
  stages: [{ goal: { all: [{ obj: 'crate', is: 'hook' }, { obj: 'load', is: 'crate' }] }, solved: [{ take: 'cargo' }, { go: 'loft' }] }]
};

export const CRANE: Adventure = {
  id: 'crane',
  contentVersion: 1,
  start: { scene: 'yard', flags: { 'p-rewind': 1, capacity: 1 } },
  flags: { 'p-rewind': { max: 1 }, capacity: { max: 1 } },
  items: [{ id: 'cargo' }],
  clues: [],
  scenes: [
    {
      id: 'yard',
      region: 'harbour', timeless: true,
      hotspots: [
        spot('cargo', { take: [{ then: [{ give: 'cargo' }] }] }, { visible: { not: { any: [{ has: 'cargo' }, { used: 'cargo' }] } } }),
        spot('quay-gate', { use: [{ when: { has: 'cargo' }, then: [{ go: 'quay' }] }, {}] })
      ]
    },
    {
      id: 'quay',
      region: 'harbour', timeless: true,
      hotspots: [
        spot('crate', {}, { timeless: true, items: { cargo: [{ when: { all: [{ obj: 'crate', is: 'ground' }, { obj: 'load', is: 'none' }] }, then: [{ obj: 'load', to: 'crate' }] }, {}] } }),
        spot('load', {}, { visible: { obj: 'load', is: 'crate' } }),
        spot('jib'),
        spot('yard-gate', { use: [{ then: [{ go: 'yard' }] }] })
      ]
    },
    { id: 'loft', region: 'harbour', timeless: true, hotspots: [spot('hatch')] }
  ],
  combinations: [],
  deductions: [],
  dialogues: [],
  goals: [{ id: 'lift', active: { all: [] }, done: { room: 'lift' } }],
  chapters: [],
  endings: [{ id: 'delivered', when: { visited: 'loft' } }],
  time: { capacity: 'capacity', powers: { rewind: 'p-rewind' }, rooms: [LIFT] }
};

let compiled: Compiled | undefined;
/** The compiled fixture, built on first use inside a test (a compile mutant then fails tests, not the import). */
export const cc = (): Compiled => (compiled ??= compile(CRANE));

/** A shortest solution (checked by the checker test). */
export const CRANE_WALKTHROUGH: readonly Action[] = [
  { a: 'take', hs: 'cargo' },
  { a: 'use', hs: 'quay-gate' },
  // The crate lands at beat 2; rewound at beat 3, it comes to the hook at beat 5, when the jib is clear of it.
  { a: 'wait', beats: 1 },
  { a: 'wait', beats: 1 },
  { a: 'wait', beats: 1 },
  { a: 'useItem', item: 'cargo', hs: 'crate' },
  { a: 'power', power: 'rewind', obj: 'crate' },
  { a: 'wait', beats: 1 },
  { a: 'wait', beats: 1 }
];
