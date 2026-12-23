import type { Adventure, Cond, Hotspot, Shape } from '@wp/adventure-engine';

/**
 * Adventure C, chapter 8 (`cable-station`, docs/design/adventure-c.md § 4): two bearings to one hidden transmitter; the
 * third bearing is a lie.
 *
 * A loop aerial falls silent when it points along the line to the sender: one measurement gives a line, two lines one
 * place. You take two yourself. The third comes by telegram from the lightship, and gives two more crossings. Which post
 * is wrong shows by the harbour horn, whose place everybody knows: the lightship reports it one notch off. The geometry
 * below is the chart; every direction in the texts is computed from it in the tests.
 */

export const LINES = ['north-south', 'northeast-southwest', 'west-east', 'northwest-southeast'] as const;
export type Line = (typeof LINES)[number];
/** The chart: x to the east, y to the north, one square each. */
export const CHART = {
  station: [0, 1],
  lighthouse: [2, 0],
  lightship: [4, 3],
  horn: [2, 1],
  'ice-house': [2, 3],
  chapel: [3, 4],
  'seal-rock': [2, 5],
  boathouse: [1, 2],
  mill: [0, 3]
} as const satisfies Record<string, readonly [number, number]>;
export type Spot = keyof typeof CHART;
export const ISLANDS = ['ice-house', 'chapel', 'seal-rock', 'boathouse', 'mill'] as const;
export const SENDER = 'ice-house';
/** The line (one of four notches) through two places of the chart, or undefined if it lies between two notches. */
export const lineOf = (a: Spot, b: Spot): Line | undefined => {
  const dx = CHART[b][0] - CHART[a][0];
  const dy = CHART[b][1] - CHART[a][1];
  return dx === 0 ? 'north-south' : dx === dy ? 'northeast-southwest' : dy === 0 ? 'west-east' : dx === -dy ? 'northwest-southeast' : undefined;
};
/** The lightship's loop sits one notch too far. */
export const oneNotchOn = (l: Line): Line => LINES[(LINES.indexOf(l) + 1) % LINES.length] as Line;
/** The notch of each loop as its flag counts: how far it is turned when you find it. */
export const LOOP_START = { a: 2, b: 1 } as const;
export const lineAt = (loop: 'a' | 'b', n: number): Line => LINES[(n + LOOP_START[loop]) % LINES.length] as Line;

export const COAST_SHAPES = {
  'cable-station': {
    operator: { x: 640, y: 320, w: 200, h: 420 },
    'loop-a': { x: 330, y: 150, w: 240, h: 420 },
    telegram: { x: 900, y: 560, w: 190, h: 120 },
    'to-chart': { x: 1110, y: 250, w: 220, h: 300 },
    'to-lighthouse': { x: 40, y: 240, w: 200, h: 540 },
    'back-tram': { x: 1380, y: 240, w: 190, h: 540 }
  },
  'lighthouse-room': {
    'light-keeper': { x: 980, y: 320, w: 210, h: 430 },
    'loop-b': { x: 420, y: 230, w: 250, h: 420 },
    'great-lamp': { x: 730, y: 90, w: 220, h: 330 },
    'rope-back': { x: 1340, y: 300, w: 220, h: 480 }
  },
  'sea-chart': {
    'isle-ice-house': { x: 535, y: 305, w: 170, h: 130 },
    'isle-chapel': { x: 745, y: 165, w: 170, h: 130 },
    'isle-seal-rock': { x: 535, y: 25, w: 170, h: 130 },
    'isle-boathouse': { x: 325, y: 445, w: 170, h: 130 },
    'isle-mill': { x: 115, y: 305, w: 170, h: 130 },
    'chart-horn': { x: 535, y: 590, w: 170, h: 120 },
    'chart-posts': { x: 1220, y: 560, w: 320, h: 260 },
    'fold-chart': { x: 1360, y: 40, w: 200, h: 130 }
  },
  'ice-house': {
    sender: { x: 560, y: 360, w: 430, h: 360 },
    strip: { x: 1010, y: 560, w: 170, h: 170 },
    'key-label': { x: 1210, y: 300, w: 140, h: 200 },
    'ice-door': { x: 1370, y: 220, w: 200, h: 560 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = COAST_SHAPES;
const got = (item: string): Cond => ({ any: [{ has: item }, { used: item }] });
const notTaken = (item: string): Cond => ({ not: got(item) });
const all = (...cs: Cond[]): Cond => ({ all: cs });
const not = (c: Cond): Cond => ({ not: c });
const BOTH_LINES = all({ knows: 'line-station' }, { knows: 'line-lighthouse' });

/** A loop turns by one notch a time; each notch sounds as it must, and the silent one is the answer. */
const loop = (id: 'a' | 'b', from: Spot, clue: string): Hotspot => ({
  id: `loop-${id}`,
  shape: id === 'a' ? S['cable-station']['loop-a'] : S['lighthouse-room']['loop-b'],
  timeless: true,
  on: {
    use: LINES.map((_, n) => {
      const next = (n + 1) % LINES.length;
      return { when: { flag: `loop-${id}`, eq: n }, then: [{ set: `loop-${id}`, to: next }, ...(lineAt(id, next) === lineOf(from, SENDER) ? [{ learn: clue }] : [])] };
    })
  }
});
const island = (id: (typeof ISLANDS)[number]): Hotspot => ({
  id: `isle-${id}`,
  shape: S['sea-chart'][`isle-${id}`],
  timeless: true,
  on: {
    examine: [{}],
    use:
      id === SENDER
        ? [{ when: not(BOTH_LINES) }, { when: not({ knows: 'one-notch' }) }, { when: notTaken('line-cap') }, { then: [{ go: 'ice-house' }] }]
        : [{ when: not(BOTH_LINES) }, {}]
  }
});

type Part = Pick<Adventure, 'scenes' | 'items' | 'clues' | 'deductions' | 'dialogues' | 'goals' | 'chapters'> & { flags: Adventure['flags'] };

export const COAST: Part = {
  flags: { 'loop-a': { max: 3 }, 'loop-b': { max: 3 }, 'coast-done': { max: 1 } },
  items: [{ id: 'line-cap' }],
  clues: [{ id: 'line-station' }, { id: 'line-lighthouse' }, { id: 'lightship-report' }, { id: 'horn-true' }, { id: 'one-notch' }, { id: 'ball-message' }, { id: 'round-hand' }],
  scenes: [
    {
      id: 'cable-station',
      region: 'coast',
      timeless: true,
      map: false,
      onEnter: [{ when: not({ any: [{ visited: 'lighthouse-room' }, { visited: 'sea-chart' }] }) }, {}],
      hotspots: [
        { id: 'operator', shape: S['cable-station'].operator, on: { talk: [{ then: [{ dialogue: 'operator' }] }] } },
        loop('a', 'station', 'line-station'),
        { id: 'telegram', shape: S['cable-station'].telegram, on: { examine: [{ then: [{ learn: 'lightship-report' }] }] } },
        { id: 'to-chart', shape: S['cable-station']['to-chart'], on: { use: [{ then: [{ go: 'sea-chart' }] }] } },
        { id: 'to-lighthouse', shape: S['cable-station']['to-lighthouse'], on: { use: [{ then: [{ go: 'lighthouse-room' }] }] } },
        { id: 'back-tram', shape: S['cable-station']['back-tram'], on: { examine: [{}] } }
      ]
    },
    {
      id: 'lighthouse-room',
      region: 'coast',
      timeless: true,
      map: false,
      onEnter: [{}],
      hotspots: [
        { id: 'light-keeper', shape: S['lighthouse-room']['light-keeper'], on: { talk: [{}] } },
        loop('b', 'lighthouse', 'line-lighthouse'),
        { id: 'great-lamp', shape: S['lighthouse-room']['great-lamp'], on: { examine: [{}] } },
        { id: 'rope-back', shape: S['lighthouse-room']['rope-back'], on: { use: [{ then: [{ go: 'cable-station' }] }] } }
      ]
    },
    {
      id: 'sea-chart',
      region: 'coast',
      timeless: true,
      map: false,
      hotspots: [
        ...ISLANDS.map(island),
        { id: 'chart-horn', shape: S['sea-chart']['chart-horn'], on: { examine: [{ then: [{ learn: 'horn-true' }] }] } },
        { id: 'chart-posts', shape: S['sea-chart']['chart-posts'], on: { examine: [{}] } },
        { id: 'fold-chart', shape: S['sea-chart']['fold-chart'], on: { use: [{ then: [{ go: 'cable-station' }] }] } }
      ]
    },
    {
      id: 'ice-house',
      region: 'skerries',
      timeless: true,
      map: false,
      onEnter: [{}],
      hotspots: [
        { id: 'sender', shape: S['ice-house'].sender, on: { examine: [{}] } },
        { id: 'strip', shape: S['ice-house'].strip, on: { examine: [{ then: [{ learn: 'ball-message' }] }] } },
        { id: 'key-label', shape: S['ice-house']['key-label'], on: { examine: [{ then: [{ learn: 'round-hand' }] }] } },
        {
          id: 'ice-door',
          shape: S['ice-house']['ice-door'],
          on: { use: [{ when: not({ knows: 'ball-message' }) }, { when: not({ knows: 'round-hand' }) }, { then: [{ set: 'loop-a', to: 0 }, { set: 'loop-b', to: 0 }, { set: 'coast-done', to: 1 }, { go: 'ferry-deck' }] }] }
        }
      ]
    }
  ],
  deductions: [{ clues: ['lightship-report', 'horn-true'], rules: [{ then: [{ learn: 'one-notch' }] }] }],
  dialogues: [
    {
      id: 'operator',
      nodes: [
        {
          id: 'hello',
          options: [
            { id: 'stranger', next: 'stranger' },
            { id: 'loop', next: 'loop' },
            { id: 'lightship', next: 'lightship' },
            { id: 'notch', when: all({ knows: 'one-notch' }, notTaken('line-cap')), next: 'notch', then: [{ give: 'line-cap' }] },
            { id: 'bye', next: null }
          ]
        },
        ...['stranger', 'loop', 'lightship', 'notch'].map((id) => ({ id, options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }))
      ]
    }
  ],
  goals: [
    { id: 'two-lines', active: { visited: 'cable-station' }, done: BOTH_LINES },
    { id: 'who-lies', active: BOTH_LINES, done: { knows: 'one-notch' } },
    { id: 'get-boat', active: { knows: 'one-notch' }, done: got('line-cap') },
    { id: 'find-sender', active: got('line-cap'), done: { visited: 'ice-house' } },
    { id: 'read-sender', active: { visited: 'ice-house' }, done: { flag: 'coast-done' } }
  ],
  chapters: [{ id: 'cable-station', done: { flag: 'coast-done' } }]
};
