import type { Adventure, Cond, Shape } from '@wp/adventure-engine';

/**
 * Adventure A (docs/design/adventures.md § 10.1): a lakeside valley below a reservoir that has sunk low for
 * the first time in a century.
 *
 * - Prologue (increment A1), region `village`: the jetty, the village square, the ferry keeper's hut.
 * - Chapter 1 (increment A2), region `shore`: the far shore where the sluice keepers lived — the landing, the
 *   lane, the boathouse, the bell tower, the gatehouse and the gate to the sluice works. Testimony chains
 *   (two accounts of the flood night that cannot both be true), a bell call deduced from carved marks, and a
 *   tool built from two parts that serves twice (lever and rake).
 *
 * The puzzles are language-independent where possible (pictograms, notches, marks, cause and effect).
 * Structure only: every text lives in `content/<locale>.ts` under keys derived from these ids.
 */

/** Hotspot shapes in scene units (1600 × 900); the art draws its objects at the same places. */
export const SHAPES = {
  jetty: {
    keeper: { x: 1080, y: 380, w: 150, h: 300 },
    lamp: { x: 300, y: 250, w: 130, h: 200 },
    boat: { x: 620, y: 600, w: 380, h: 170 },
    lock: { x: 1010, y: 610, w: 120, h: 120 },
    path: { x: 1400, y: 470, w: 200, h: 260 }
  },
  square: {
    board: { x: 640, y: 300, w: 300, h: 260 },
    well: { x: 1060, y: 480, w: 230, h: 230 },
    door: { x: 180, y: 330, w: 190, h: 330 },
    path: { x: 1400, y: 560, w: 200, h: 260 }
  },
  hut: {
    flask: { x: 980, y: 260, w: 130, h: 160 },
    hearth: { x: 520, y: 430, w: 380, h: 300 },
    door: { x: 1330, y: 280, w: 200, h: 420 }
  },
  landing: {
    keeper: { x: 200, y: 360, w: 150, h: 310 },
    wreck: { x: 700, y: 600, w: 460, h: 190 },
    steps: { x: 1360, y: 300, w: 220, h: 420 }
  },
  lane: {
    boathouse: { x: 60, y: 330, w: 210, h: 330 },
    mender: { x: 440, y: 400, w: 160, h: 300 },
    memorial: { x: 700, y: 500, w: 170, h: 210 },
    tower: { x: 1000, y: 280, w: 180, h: 330 },
    gatehouse: { x: 1380, y: 460, w: 200, h: 300 },
    steps: { x: 620, y: 750, w: 360, h: 140 }
  },
  boathouse: {
    rope: { x: 240, y: 540, w: 220, h: 160 },
    pole: { x: 700, y: 200, w: 130, h: 540 },
    'rake-head': { x: 980, y: 580, w: 220, h: 140 },
    door: { x: 1350, y: 280, w: 200, h: 420 }
  },
  tower: {
    marks: { x: 180, y: 360, w: 240, h: 320 },
    bell: { x: 620, y: 110, w: 360, h: 360 },
    door: { x: 1250, y: 300, w: 200, h: 420 }
  },
  gatehouse: {
    lane: { x: 30, y: 470, w: 220, h: 300 },
    shutter: { x: 640, y: 250, w: 300, h: 260 },
    warden: { x: 640, y: 230, w: 300, h: 300 },
    gate: { x: 1350, y: 420, w: 220, h: 320 }
  },
  gate: {
    back: { x: 40, y: 520, w: 220, h: 300 },
    gate: { x: 560, y: 170, w: 480, h: 580 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const notTaken = (item: string): Cond => ({ not: { any: [{ has: item }, { used: item }] } });
const got = (item: string): Cond => ({ any: [{ has: item }, { used: item }] });

export const ADVENTURE_A: Adventure = {
  id: 'adventure-a',
  contentVersion: 2,
  start: { scene: 'jetty' },
  flags: {
    'chain-open': { max: 1 },
    'keeper-ready': { max: 1 },
    crossed: { max: 1 },
    'tower-open': { max: 1 },
    'bell-rope': { max: 1 },
    'warden-called': { max: 1 },
    'warden-trusts': { max: 1 },
    'gate-open': { max: 1 }
  },
  items: [{ id: 'lamp' }, { id: 'oil' }, { id: 'lamp-filled' }, { id: 'lamp-lit' }, { id: 'rope' }, { id: 'pole' }, { id: 'rake-head' }, { id: 'rake' }, { id: 'gate-key' }],
  clues: [
    { id: 'ferry-rule' },
    { id: 'fog-fear' },
    { id: 'heron-notches' },
    { id: 'chain-code' },
    { id: 'bell-call' },
    { id: 'bell-marks' },
    { id: 'call-pattern' },
    { id: 'mender-story' },
    { id: 'warden-story' },
    { id: 'key-lost' },
    { id: 'night-contradiction' }
  ],
  scenes: [
    {
      id: 'jetty',
      region: 'village',
      onEnter: [{ when: { not: { visited: 'square' } } }, {}],
      hotspots: [
        {
          id: 'keeper',
          shape: SHAPES.jetty.keeper,
          on: { talk: [{ then: [{ dialogue: 'keeper' }] }] },
          items: {
            'lamp-lit': [{ then: [{ take: 'lamp-lit' }, { set: 'keeper-ready', to: 1 }] }],
            lamp: [{}],
            'lamp-filled': [{}]
          }
        },
        { id: 'lamp', shape: SHAPES.jetty.lamp, visible: notTaken('lamp'), on: { take: [{ then: [{ give: 'lamp' }] }] } },
        {
          id: 'boat',
          shape: SHAPES.jetty.boat,
          on: {
            use: [
              { when: { all: [{ flag: 'chain-open' }, { flag: 'keeper-ready' }] }, then: [{ set: 'crossed', to: 1 }, { go: 'landing' }] },
              { when: { flag: 'chain-open' } },
              {}
            ]
          }
        },
        {
          id: 'lock',
          shape: SHAPES.jetty.lock,
          visible: { not: { flag: 'chain-open' } },
          on: { use: [{ when: { knows: 'chain-code' }, then: [{ set: 'chain-open', to: 1 }] }, {}] }
        },
        { id: 'path', shape: SHAPES.jetty.path, on: { use: [{ then: [{ go: 'square' }] }] } }
      ]
    },
    {
      id: 'square',
      region: 'village',
      hotspots: [
        { id: 'board', shape: SHAPES.square.board, on: { examine: [{ then: [{ learn: 'heron-notches' }] }] } },
        { id: 'well', shape: SHAPES.square.well, on: { use: [{}] } },
        { id: 'door', shape: SHAPES.square.door, on: { use: [{ then: [{ go: 'hut' }] }] } },
        { id: 'path', shape: SHAPES.square.path, on: { use: [{ then: [{ go: 'jetty' }] }] } }
      ]
    },
    {
      id: 'hut',
      region: 'village',
      hotspots: [
        { id: 'flask', shape: SHAPES.hut.flask, visible: notTaken('oil'), on: { take: [{ then: [{ give: 'oil' }] }] } },
        {
          id: 'hearth',
          shape: SHAPES.hut.hearth,
          items: { 'lamp-filled': [{ then: [{ take: 'lamp-filled' }, { give: 'lamp-lit' }] }], lamp: [{}], oil: [{}] }
        },
        { id: 'door', shape: SHAPES.hut.door, on: { use: [{ then: [{ go: 'square' }] }] } }
      ]
    },
    // ── Chapter 1: the keepers' shore ─────────────────────────────────────────────────────────────
    {
      id: 'landing',
      region: 'shore',
      onEnter: [{ when: { not: { visited: 'lane' } } }, {}],
      hotspots: [
        { id: 'keeper', shape: SHAPES.landing.keeper, on: { talk: [{}] } },
        {
          id: 'wreck',
          shape: SHAPES.landing.wreck,
          visible: notTaken('gate-key'),
          items: { rake: [{ then: [{ give: 'gate-key' }] }], pole: [{}], 'rake-head': [{}], rope: [{}] }
        },
        { id: 'steps', shape: SHAPES.landing.steps, on: { use: [{ then: [{ go: 'lane' }] }] } }
      ]
    },
    {
      id: 'lane',
      region: 'shore',
      hotspots: [
        { id: 'mender', shape: SHAPES.lane.mender, on: { talk: [{ then: [{ dialogue: 'mender' }] }] }, clues: { 'warden-story': [{}], 'night-contradiction': [{}] } },
        { id: 'memorial', shape: SHAPES.lane.memorial },
        { id: 'boathouse', shape: SHAPES.lane.boathouse, on: { use: [{ then: [{ go: 'boathouse' }] }] } },
        {
          id: 'tower',
          shape: SHAPES.lane.tower,
          on: { use: [{ when: { flag: 'tower-open' }, then: [{ go: 'tower' }] }, {}] },
          // Two parts, one tool, two uses: the bare pole or the finished rake levers the jammed beam.
          items: {
            pole: [{ when: { flag: 'tower-open' } }, { then: [{ set: 'tower-open', to: 1 }] }],
            rake: [{ when: { flag: 'tower-open' } }, { then: [{ set: 'tower-open', to: 1 }] }],
            rope: [{}]
          }
        },
        { id: 'gatehouse', shape: SHAPES.lane.gatehouse, on: { use: [{ then: [{ go: 'gatehouse' }] }] } },
        { id: 'steps', shape: SHAPES.lane.steps, on: { use: [{ then: [{ go: 'landing' }] }] } }
      ]
    },
    {
      id: 'boathouse',
      region: 'shore',
      hotspots: [
        { id: 'rope', shape: SHAPES.boathouse.rope, visible: notTaken('rope'), on: { take: [{ then: [{ give: 'rope' }] }] } },
        { id: 'pole', shape: SHAPES.boathouse.pole, visible: { all: [notTaken('pole'), notTaken('rake')] }, on: { take: [{ then: [{ give: 'pole' }] }] } },
        { id: 'rake-head', shape: SHAPES.boathouse['rake-head'], visible: { all: [notTaken('rake-head'), notTaken('rake')] }, on: { take: [{ then: [{ give: 'rake-head' }] }] } },
        { id: 'door', shape: SHAPES.boathouse.door, on: { use: [{ then: [{ go: 'lane' }] }] } }
      ]
    },
    {
      id: 'tower',
      region: 'shore',
      hotspots: [
        { id: 'marks', shape: SHAPES.tower.marks, on: { examine: [{ then: [{ learn: 'bell-marks' }] }] } },
        {
          id: 'bell',
          shape: SHAPES.tower.bell,
          on: {
            use: [
              { when: { not: { flag: 'bell-rope' } } },
              { when: { flag: 'warden-called' } },
              { when: { knows: 'call-pattern' }, then: [{ set: 'warden-called', to: 1 }] },
              {}
            ]
          },
          items: { rope: [{ then: [{ take: 'rope' }, { set: 'bell-rope', to: 1 }] }] }
        },
        { id: 'door', shape: SHAPES.tower.door, on: { use: [{ then: [{ go: 'lane' }] }] } }
      ]
    },
    {
      id: 'gatehouse',
      region: 'shore',
      hotspots: [
        { id: 'shutter', shape: SHAPES.gatehouse.shutter, visible: { not: { flag: 'warden-called' } }, on: { use: [{}], talk: [{}] } },
        {
          id: 'warden',
          shape: SHAPES.gatehouse.warden,
          visible: { flag: 'warden-called' },
          on: { talk: [{ then: [{ dialogue: 'warden' }] }] },
          clues: { 'night-contradiction': [{ when: { not: { flag: 'warden-trusts' } }, then: [{ set: 'warden-trusts', to: 1 }] }, {}], 'mender-story': [{}] }
        },
        { id: 'gate', shape: SHAPES.gatehouse.gate, on: { use: [{ then: [{ go: 'gate' }] }] } },
        { id: 'lane', shape: SHAPES.gatehouse.lane, on: { use: [{ then: [{ go: 'lane' }] }] } }
      ]
    },
    {
      id: 'gate',
      region: 'shore',
      hotspots: [
        {
          id: 'gate',
          shape: SHAPES.gate.gate,
          on: { use: [{ when: { has: 'gate-key' } }, {}] },
          items: { 'gate-key': [{ when: { flag: 'warden-trusts' }, then: [{ take: 'gate-key' }, { set: 'gate-open', to: 1 }] }, {}] }
        },
        { id: 'back', shape: SHAPES.gate.back, on: { use: [{ then: [{ go: 'gatehouse' }] }] } }
      ]
    }
  ],
  combinations: [
    { items: ['lamp', 'oil'], rules: [{ then: [{ take: 'lamp' }, { take: 'oil' }, { give: 'lamp-filled' }] }] },
    { items: ['pole', 'rake-head'], rules: [{ then: [{ take: 'pole' }, { take: 'rake-head' }, { give: 'rake' }] }] }
  ],
  deductions: [
    { clues: ['ferry-rule', 'heron-notches'], rules: [{ then: [{ learn: 'chain-code' }] }] },
    { clues: ['bell-call', 'bell-marks'], rules: [{ then: [{ learn: 'call-pattern' }] }] },
    { clues: ['mender-story', 'warden-story'], rules: [{ then: [{ learn: 'night-contradiction' }] }] }
  ],
  dialogues: [
    {
      id: 'keeper',
      nodes: [
        {
          id: 'hello',
          options: [
            { id: 'crossing', next: 'crossing', then: [{ learn: 'ferry-rule' }, { learn: 'fog-fear' }] },
            { id: 'archive', next: 'archive' },
            { id: 'bye', next: null }
          ]
        },
        { id: 'crossing', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'archive', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
      ]
    },
    {
      id: 'mender',
      nodes: [
        {
          id: 'hello',
          options: [
            { id: 'bell', next: 'bell', then: [{ learn: 'bell-call' }] },
            { id: 'night', next: 'night', then: [{ learn: 'mender-story' }] },
            { id: 'bye', next: null }
          ]
        },
        { id: 'bell', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'night', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
      ]
    },
    {
      id: 'warden',
      nodes: [
        {
          id: 'hello',
          options: [
            { id: 'gate', next: 'gate', then: [{ learn: 'warden-story' }, { learn: 'key-lost' }] },
            { id: 'keepers', next: 'keepers' },
            { id: 'bye', next: null }
          ]
        },
        { id: 'gate', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'keepers', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
      ]
    }
  ],
  goals: [
    { id: 'ask-keeper', active: { not: { knows: 'ferry-rule' } }, done: { knows: 'ferry-rule' } },
    { id: 'open-lock', active: { knows: 'ferry-rule' }, done: { flag: 'chain-open' } },
    { id: 'light-lamp', active: { knows: 'fog-fear' }, done: { flag: 'keeper-ready' } },
    { id: 'cross', active: { all: [{ flag: 'chain-open' }, { flag: 'keeper-ready' }] }, done: { flag: 'crossed' } },
    { id: 'find-warden', active: { flag: 'crossed' }, done: { flag: 'warden-called' } },
    { id: 'open-tower', active: { knows: 'bell-call' }, done: { flag: 'tower-open' } },
    { id: 'ask-warden', active: { flag: 'warden-called' }, done: { knows: 'warden-story' } },
    { id: 'find-key', active: { knows: 'key-lost' }, done: got('gate-key') },
    { id: 'win-warden', active: { knows: 'warden-story' }, done: { flag: 'warden-trusts' } },
    { id: 'open-gate', active: { all: [{ flag: 'warden-trusts' }, got('gate-key')] }, done: { flag: 'gate-open' } }
  ],
  chapters: [
    { id: 'prologue', done: { flag: 'crossed' } },
    { id: 'shore', done: { flag: 'gate-open' } }
  ],
  endings: [{ id: 'shore-end', when: { flag: 'gate-open' } }]
};
