import type { Adventure, Cond, Effect, Hotspot, Rule, Shape } from '@wp/adventure-engine';

/**
 * Adventure C, chapter 2 (`papers`, docs/design/adventure-c.md § 2.1, § 4): the first cover is earned with a paper, a tool
 * and one thing the real person would know.
 *
 * - The paper: three rings on the stamp press; last year's permit shows the pattern, the gazette what has changed since.
 * - The tool: of three tuning forks the one that lays the sand in as many lines as the hotel's piano string.
 * - The knowledge: the key that sticks, told by the old tuner to somebody who has found the fork.
 * - Then the porter (a talk, P1): three questions, asked without words where he can help it, each with one answer. Losing
 *   means being shown out politely and starting over. Behind the key that sticks lies a letter for Nobody.
 */

export const PAPERS_SHAPES = {
  'stamp-room': {
    'stamp-cutter': { x: 1010, y: 300, w: 210, h: 420 },
    'old-permit': { x: 90, y: 170, w: 230, h: 200 },
    gazette: { x: 370, y: 160, w: 200, h: 230 },
    'ring-top': { x: 620, y: 280, w: 260, h: 110 },
    'ring-middle': { x: 620, y: 400, w: 260, h: 110 },
    'ring-bottom': { x: 620, y: 520, w: 260, h: 110 },
    press: { x: 580, y: 650, w: 340, h: 130 },
    street: { x: 1340, y: 220, w: 230, h: 560 }
  },
  'tuner-yard': {
    'old-tuner': { x: 850, y: 330, w: 220, h: 390 },
    'sand-board': { x: 440, y: 520, w: 330, h: 140 },
    'fork-short': { x: 380, y: 320, w: 110, h: 170 },
    'fork-middle': { x: 520, y: 300, w: 110, h: 190 },
    'fork-long': { x: 660, y: 270, w: 110, h: 220 },
    'felt-shoes': { x: 1100, y: 670, w: 190, h: 120 },
    back: { x: 40, y: 260, w: 220, h: 500 },
    gate: { x: 1340, y: 250, w: 230, h: 520 }
  },
  'hotel-hall': {
    porter: { x: 540, y: 280, w: 220, h: 460 },
    piano: { x: 880, y: 390, w: 420, h: 330 },
    'revolving-door': { x: 70, y: 210, w: 300, h: 560 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = PAPERS_SHAPES;
const got = (item: string): Cond => ({ any: [{ has: item }, { used: item }] });
const notTaken = (item: string): Cond => ({ not: got(item) });
const all = (...cs: Cond[]): Cond => ({ all: cs });
const eq = (flag: string, n: number): Cond => ({ flag, eq: n });

/** The signs on the three rings of the press, in turning order, and the ones a permit needs this year. */
export const RINGS = {
  top: ['star', 'sun', 'moon'],
  middle: ['anchor', 'wheel', 'anchor-down'],
  bottom: ['fish', 'rope', 'wave']
} as const;
export const PERMIT = { top: 'moon', middle: 'anchor-down', bottom: 'wave' } as const;
type Ring = keyof typeof RINGS;
const RING_IDS = Object.keys(RINGS) as Ring[];
const ring = (r: Ring): Hotspot => ({
  id: `ring-${r}`,
  shape: S['stamp-room'][`ring-${r}`],
  visible: notTaken('permit'),
  timeless: true,
  on: {
    examine: RINGS[r].map((_, n) => ({ when: eq(`ring-${r}`, n) })),
    use: RINGS[r].map((_, n): Rule => ({ when: eq(`ring-${r}`, n), then: [{ set: `ring-${r}`, to: (n + 1) % 3 }] }))
  }
});
const isRight = (r: Ring): Cond => eq(`ring-${r}`, (RINGS[r] as readonly string[]).indexOf(PERMIT[r]));
const zeroRings: Effect[] = RING_IDS.map((r) => ({ set: `ring-${r}`, to: 0 }));

/** Lines the sand gathers in: the string of the hotel's piano, and each fork. */
export const SAND = { string: 4, short: 6, middle: 4, long: 3 } as const;
const fork = (id: 'short' | 'middle' | 'long'): Hotspot => ({
  id: `fork-${id}`,
  shape: S['tuner-yard'][`fork-${id}`],
  visible: notTaken('tuning-fork'),
  timeless: true,
  on: { use: [{}], take: SAND[id] === SAND.string ? [{ then: [{ give: 'tuning-fork' }] }] : [{}] }
});

type Part = Pick<Adventure, 'scenes' | 'items' | 'clues' | 'dialogues' | 'goals' | 'chapters' | 'endings'> & Required<Pick<Adventure, 'duels'>> & { flags: Adventure['flags'] };

export const PAPERS: Part = {
  flags: {
    'ring-top': { max: 2 },
    'ring-middle': { max: 2 },
    'ring-bottom': { max: 2 },
    /** You left the yard as the piano tuner. */
    'tuner-cover': { max: 1 },
    'porter-sure': { max: 3 },
    nerves: { max: 2 },
    'porter-step': { max: 2 },
    'porter-passed': { max: 1 },
    'papers-done': { max: 1 }
  },
  items: [{ id: 'permit' }, { id: 'tuning-fork' }, { id: 'felt-shoes' }, { id: 'night-ticket' }],
  clues: [{ id: 'permit-pattern' }, { id: 'permit-change' }, { id: 'sand-lines' }, { id: 'sticking-key' }, { id: 'tuner-shoes' }],
  scenes: [
    {
      id: 'stamp-room',
      region: 'papers',
      timeless: true,
      onEnter: [{ when: { not: { visited: 'tuner-yard' } } }, {}],
      hotspots: [
        { id: 'stamp-cutter', shape: S['stamp-room']['stamp-cutter'], on: { talk: [{ then: [{ dialogue: 'stamp-cutter' }] }] } },
        { id: 'old-permit', shape: S['stamp-room']['old-permit'], on: { examine: [{ then: [{ learn: 'permit-pattern' }] }] } },
        { id: 'gazette', shape: S['stamp-room'].gazette, on: { examine: [{ then: [{ learn: 'permit-change' }] }] } },
        ring('top'),
        ring('middle'),
        ring('bottom'),
        {
          id: 'press',
          shape: S['stamp-room'].press,
          timeless: true,
          on: { use: [{ when: got('permit') }, { when: all(...RING_IDS.map(isRight)), then: [{ give: 'permit' }, ...zeroRings] }, { when: { not: isRight('top') } }, { when: { not: isRight('middle') } }, {}] }
        },
        { id: 'street', shape: S['stamp-room'].street, on: { use: [{ then: [{ go: 'tuner-yard' }] }] } }
      ]
    },
    {
      id: 'tuner-yard',
      region: 'papers',
      timeless: true,
      onEnter: [{}],
      hotspots: [
        { id: 'old-tuner', shape: S['tuner-yard']['old-tuner'], on: { talk: [{ then: [{ dialogue: 'old-tuner' }] }] } },
        { id: 'sand-board', shape: S['tuner-yard']['sand-board'], on: { examine: [{ then: [{ learn: 'sand-lines' }] }] } },
        fork('short'),
        fork('middle'),
        fork('long'),
        { id: 'felt-shoes', shape: S['tuner-yard']['felt-shoes'], visible: notTaken('felt-shoes'), on: { take: [{ then: [{ give: 'felt-shoes' }] }] } },
        { id: 'back', shape: S['tuner-yard'].back, on: { use: [{ then: [{ go: 'stamp-room' }] }] } },
        {
          id: 'gate',
          shape: S['tuner-yard'].gate,
          on: {
            use: [
              { when: { not: got('permit') } },
              { when: { not: { knows: 'sticking-key' } } },
              { when: notTaken('felt-shoes') },
              { then: [{ set: 'tuner-cover', to: 1 }, { go: 'hotel-hall' }] }
            ]
          }
        }
      ]
    },
    {
      id: 'hotel-hall',
      region: 'papers',
      timeless: true,
      map: false,
      onEnter: [{}],
      hotspots: [
        { id: 'porter', shape: S['hotel-hall'].porter, on: { examine: [{ when: { not: { flag: 'porter-passed' } } }, {}] } },
        {
          id: 'piano',
          shape: S['hotel-hall'].piano,
          on: { examine: [{ when: notTaken('night-ticket') }, {}], use: [{ when: { not: { flag: 'porter-passed' } } }, { when: notTaken('night-ticket'), then: [{ give: 'night-ticket' }] }, {}] }
        },
        { id: 'revolving-door', shape: S['hotel-hall']['revolving-door'], on: { use: [{ when: { has: 'night-ticket' }, then: [{ set: 'papers-done', to: 1 }] }, {}] } }
      ]
    }
  ],
  dialogues: [
    {
      id: 'stamp-cutter',
      nodes: [
        { id: 'hello', options: [{ id: 'tuner', next: 'tuner' }, { id: 'press', next: 'press' }, { id: 'bye', next: null }] },
        { id: 'tuner', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'press', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
      ]
    },
    {
      id: 'old-tuner',
      nodes: [
        {
          id: 'hello',
          options: [
            { id: 'trade', next: 'trade' },
            { id: 'fork', when: notTaken('tuning-fork'), next: 'fork' },
            // The one thing only the real tuner knows is told to somebody who has found the fork.
            { id: 'piano', when: got('tuning-fork'), next: 'piano', then: [{ learn: 'sticking-key' }] },
            { id: 'shoes', next: 'shoes', then: [{ learn: 'tuner-shoes' }] },
            { id: 'bye', next: null }
          ]
        },
        ...['trade', 'fork', 'piano', 'shoes'].map((id) => ({ id, options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }))
      ]
    }
  ],
  goals: [
    { id: 'make-permit', active: { visited: 'stamp-room' }, done: got('permit') },
    { id: 'find-fork', active: { visited: 'stamp-room' }, done: { knows: 'sticking-key' } },
    { id: 'find-shoes', active: { visited: 'tuner-yard' }, done: got('felt-shoes') },
    { id: 'enter-hotel', active: { visited: 'stamp-room' }, done: { flag: 'tuner-cover' } },
    { id: 'pass-porter', active: { flag: 'tuner-cover' }, done: { flag: 'porter-passed' } },
    { id: 'open-piano', active: { flag: 'porter-passed' }, done: got('night-ticket') },
    { id: 'catch-train', active: got('night-ticket'), done: { flag: 'papers-done' } }
  ],
  chapters: [{ id: 'papers', done: { flag: 'papers-done' } }],
  // Provisional: the story goes on aboard the night train (chapter 3) with a migration.
  endings: [{ id: 'ticket-end', when: { flag: 'papers-done' } }],
  duels: [
    {
      id: 'porter',
      scene: 'hotel-hall',
      foe: 'porter-sure',
      self: 'nerves',
      step: 'porter-step',
      talk: true,
      // A hand held out, a glance at the floor, a remark about the instrument: each wants its own answer.
      intents: [{ id: 'hand', hits: 1 }, { id: 'glance', hits: 1 }, { id: 'remark', hits: 1 }],
      moves: [
        { id: 'show-permit', damage: 1, item: 'permit', on: ['hand'], blocks: ['hand'] },
        { id: 'lift-foot', damage: 1, item: 'felt-shoes', on: ['glance'], blocks: ['glance'] },
        { id: 'name-key', damage: 1, on: ['remark'], blocks: ['remark'] },
        { id: 'praise-cap', damage: 0 }
      ],
      won: [{ set: 'porter-passed', to: 1 }]
    }
  ]
};
