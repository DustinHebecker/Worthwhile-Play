import { compile, type Action, type Adventure, type Hotspot, type TimeRoom } from '../src';

/**
 * Time-room fixture (design § 9.7, examples 1–3): a station hall with three rooms.
 *
 * - **duct** (hold): a marked fan cycles p0 → p1 → p2 → p3, one phase per beat; only p2 leaves a gap. Crawling in
 *   at p2 and on through takes two actions, a beat apart; if the fan turns meanwhile, it pushes you back (a room rule).
 *   Hold it at p2, crawl twice. Solving returns you to the hall.
 * - **lab** (slow): stepping off the pressure plate starts the shutter (open → half → shut, one step per beat);
 *   you need three actions (step off, take the sample, pass). Slowed, it gives you the time. A shut shutter
 *   is a harmless failure. Solving grants hasten and rewind.
 * - **garden** (hasten + rewind), two stages: (0) the cell only charges while hastened (empty → half → charged, one
 *   step per hastened beat) while the sprout grows into a vine and withers at normal speed — capacity 1, so hasten the cell and
 *   rewind the vine; (1) a dormant seed (rest) only grows hastened: hasten it until it withers. A withered vine
 *   cannot be held (blocked).
 */
const box = { x: 100, y: 100, w: 200, h: 200 };
const spot = (id: string, on: Hotspot['on'] = {}): Hotspot => ({ id, shape: box, on });
const back: Hotspot = spot('back', { use: [{ then: [{ go: 'hall' }] }] });
const cycle = (states: readonly string[], last: 'loop' | 'stay'): Record<string, string> =>
  Object.fromEntries(states.map((st, i) => [st, states[i + 1] ?? (last === 'loop' ? (states[0] as string) : st)]));
const identity = (states: readonly string[]): Record<string, string> => Object.fromEntries(states.map((st) => [st, st]));

export const DUCT: TimeRoom = {
  id: 'duct',
  scene: 'duct',
  objects: [
    { id: 'fan', hs: 'fan', states: ['p0', 'p1', 'p2', 'p3'], next: cycle(['p0', 'p1', 'p2', 'p3'], 'loop'), holdable: true },
    { id: 'passage', hs: 'crawl', states: ['out', 'inside', 'through'], next: identity(['out', 'inside', 'through']) }
  ],
  rules: [{ when: { all: [{ obj: 'passage', is: 'inside' }, { not: { obj: 'fan', is: 'p2' } }] }, then: [{ obj: 'passage', to: 'out' }] }],
  stages: [{ goal: { obj: 'passage', is: 'through' }, solved: [{ go: 'hall' }] }]
};

export const LAB: TimeRoom = {
  id: 'lab',
  scene: 'lab',
  // A pace of its own while time runs (presentation only).
  beatMs: 1000,
  objects: [
    { id: 'plate', hs: 'plate', states: ['on', 'off'], next: identity(['on', 'off']) },
    { id: 'sample', hs: 'sample', states: ['there', 'carried'], next: identity(['there', 'carried']) },
    { id: 'shutter', hs: 'shutter', states: ['open', 'half', 'shut'], next: cycle(['open', 'half', 'shut'], 'stay'), scalable: true, trigger: { obj: 'plate', is: 'off' } },
    { id: 'gate', hs: 'gate', states: ['before', 'through'], next: identity(['before', 'through']) }
  ],
  stages: [
    {
      goal: { obj: 'gate', is: 'through' },
      failure: { all: [{ obj: 'shutter', is: 'shut' }, { obj: 'gate', is: 'before' }] },
      solved: [{ set: 'p-hasten', to: 1 }, { set: 'p-rewind', to: 1 }]
    }
  ]
};

export const GARDEN: TimeRoom = {
  id: 'garden',
  scene: 'garden',
  objects: [
    { id: 'vine', hs: 'vine', states: ['seed', 'sprout', 'vine', 'withered'], next: cycle(['seed', 'sprout', 'vine', 'withered'], 'stay'), rest: ['seed'], holdable: true, scalable: true, rewindable: true, blocked: [{ power: 'hold', when: { obj: 'vine', is: 'withered' } }] },
    // Eight sub-steps per transition: one step per hastened beat, none at rest otherwise.
    { id: 'cell', hs: 'cell', states: ['empty', 'half', 'charged'], next: cycle(['empty', 'half', 'charged'], 'stay'), every: 8, rest: ['empty', 'half'], scalable: true }
  ],
  stages: [
    { entry: { vine: 'sprout' }, goal: { all: [{ obj: 'cell', is: 'charged' }, { obj: 'vine', is: 'vine' }] } },
    { entry: { cell: 'charged' }, goal: { obj: 'vine', is: 'withered' }, solved: [{ go: 'hall' }] }
  ]
};

export const STATION: Adventure = {
  id: 'station',
  contentVersion: 1,
  start: { scene: 'hall', flags: { 'p-hold': 1, 'p-slow': 1, capacity: 1 } },
  flags: { 'p-hold': { max: 1 }, 'p-slow': { max: 1 }, 'p-hasten': { max: 1 }, 'p-rewind': { max: 1 }, capacity: { max: 3 } },
  items: [],
  clues: [],
  scenes: [
    {
      id: 'hall',
      region: 'station', timeless: true,
      hotspots: [
        spot('duct-door', { use: [{ when: { not: { room: 'duct' } }, then: [{ go: 'duct' }] }, {}] }),
        spot('lab-door', { use: [{ then: [{ go: 'lab' }] }] }),
        spot('garden-door', { use: [{ when: { flag: 'p-hasten' }, then: [{ go: 'garden' }] }, {}] })
      ]
    },
    {
      id: 'duct',
      region: 'station', timeless: true,
      hotspots: [
        spot('fan'),
        { timeless: true, ...spot('crawl', {
          use: [
            { when: { all: [{ obj: 'fan', is: 'p2' }, { obj: 'passage', is: 'inside' }] }, then: [{ obj: 'passage', to: 'through' }] },
            { when: { all: [{ obj: 'fan', is: 'p2' }, { obj: 'passage', is: 'out' }] }, then: [{ obj: 'passage', to: 'inside' }] },
            {}
          ]
        }) },
        back
      ]
    },
    {
      id: 'lab',
      region: 'station', timeless: true,
      hotspots: [
        { timeless: true, ...spot('plate', { use: [{ when: { obj: 'plate', is: 'on' }, then: [{ obj: 'plate', to: 'off' }] }] }) },
        { timeless: true, ...spot('sample', { take: [{ when: { all: [{ obj: 'plate', is: 'off' }, { obj: 'sample', is: 'there' }] }, then: [{ obj: 'sample', to: 'carried' }] }, { when: { obj: 'sample', is: 'there' } }] }) },
        spot('shutter'),
        { timeless: true, ...spot('gate', { use: [{ when: { all: [{ obj: 'sample', is: 'carried' }, { not: { obj: 'shutter', is: 'shut' } }] }, then: [{ obj: 'gate', to: 'through' }] }, {}] }) },
        back
      ]
    },
    { id: 'garden', region: 'station', timeless: true, hotspots: [spot('vine'), spot('cell'), back] }
  ],
  combinations: [],
  deductions: [],
  dialogues: [],
  goals: [
    { id: 'fan', active: { not: { room: 'duct' } }, done: { room: 'duct' } },
    { id: 'shutter', active: { not: { room: 'lab' } }, done: { room: 'lab' } },
    { id: 'garden', active: { flag: 'p-hasten' }, done: { room: 'garden' } }
  ],
  chapters: [],
  endings: [{ id: 'restored', when: { all: [{ room: 'duct' }, { room: 'lab' }, { room: 'garden' }] } }],
  time: { capacity: 'capacity', powers: { hold: 'p-hold', slow: 'p-slow', hasten: 'p-hasten', rewind: 'p-rewind' }, rooms: [DUCT, LAB, GARDEN] }
};

export const SC = compile(STATION);

/** A shortest solution (checked by the checker test). */
export const STATION_WALKTHROUGH: readonly Action[] = [
  { a: 'use', hs: 'duct-door' },
  { a: 'wait', beats: 1 },
  { a: 'wait', beats: 1 },
  { a: 'power', power: 'hold', obj: 'fan' },
  { a: 'use', hs: 'crawl' },
  { a: 'use', hs: 'crawl' },
  { a: 'use', hs: 'lab-door' },
  { a: 'power', power: 'slow', obj: 'shutter' },
  { a: 'use', hs: 'plate' },
  { a: 'take', hs: 'sample' },
  { a: 'use', hs: 'gate' },
  { a: 'use', hs: 'back' },
  { a: 'use', hs: 'garden-door' },
  { a: 'power', power: 'hasten', obj: 'cell' },
  { a: 'wait', beats: 1 },
  { a: 'wait', beats: 1 },
  { a: 'power', power: 'rewind', obj: 'vine' },
  { a: 'wait', beats: 1 },
  { a: 'power', power: 'hasten', obj: 'vine' },
  { a: 'wait', beats: 1 }
];
