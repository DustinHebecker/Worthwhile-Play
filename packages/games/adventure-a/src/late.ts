import type { Adventure, Cond, Effect, Hotspot, Shape } from '@wp/adventure-engine';

/**
 * Adventure A, chapters 8–13 (docs/design/adventures.md § 10.3): from the old shafts below the town to the
 * decision in the heart of the dam and the way home. Merged into `ADVENTURE_A` by `structure.ts`.
 *
 * - Chapter 8 (`shafts`): an older people's site below the town. Three relief stones turn through wave, tower
 *   and key; a carving gives their order (puzzle). A blind guardian hears every step: a pebble dropped down a
 *   side shaft turns its head (puzzle enemy, P1).
 * - Chapter 9 (`echoes`): mirrors carry a beam of lake light to a crystal; lit, it replays the council session
 *   of the flood night, whose topics open as the clues are known (P2) and give the motive. The warden-shade of
 *   the council is fought with the crystal lens (open only while it watches).
 * - Chapter 10 (`names`): the wall of names. A charcoal rubbing of the chiselled seat shows a compass rose; the
 *   guild's founding stone names the First Surveyor: the First Councillor was the founder of the player's own
 *   guild.
 * - Chapter 11 (`heart`): the dam's guardian in two phases (gaff against stone, then lens against its core);
 *   inside, the lens lights the counterweight chamber and the weights must balance the beam.
 * - Chapter 12 (`decision`): Venn's echo at the great sluice; the player closes it (the lake rises, the archive
 *   goes under again, the valley keeps its water) or keeps it open (the archive's heart stays dry and the
 *   charter can be read; the low meadows flood each spring). Both are endings, neither is "bad".
 * - Chapter 13 (`surface`): back in the village at dawn, changed by the choice. The guild's letter, which calls
 *   the apprentice to another valley, is the extension point: a later chapter continues from either ending with
 *   a migration, as every chapter so far did.
 *
 * Every chapter is entered one way and its exit puts its chapter-local flags back to rest.
 */

export const LATE_SHAPES = {
  'shaft-mouth': {
    carving: { x: 520, y: 140, w: 560, h: 300 },
    'relief-door': { x: 1180, y: 260, w: 300, h: 480 }
  },
  'relief-hall': {
    'stone-1': { x: 260, y: 260, w: 260, h: 380 },
    'stone-2': { x: 670, y: 260, w: 260, h: 380 },
    'stone-3': { x: 1080, y: 260, w: 260, h: 380 },
    door: { x: 640, y: 660, w: 320, h: 200 },
    back: { x: 40, y: 640, w: 200, h: 220 }
  },
  'guardian-gallery': {
    guardian: { x: 640, y: 200, w: 320, h: 520 },
    well: { x: 140, y: 600, w: 300, h: 200 },
    rubble: { x: 960, y: 700, w: 240, h: 160 },
    passage: { x: 1240, y: 260, w: 300, h: 480 }
  },
  'echo-hall': {
    'light-shaft': { x: 60, y: 40, w: 240, h: 300 },
    'mirror-1': { x: 300, y: 380, w: 160, h: 240 },
    'mirror-2': { x: 720, y: 160, w: 160, h: 240 },
    'mirror-3': { x: 1140, y: 380, w: 160, h: 240 },
    crystal: { x: 720, y: 560, w: 160, h: 200 },
    echoes: { x: 420, y: 300, w: 760, h: 260 },
    archway: { x: 1360, y: 240, w: 220, h: 500 }
  },
  'warden-hall': {
    shade: { x: 620, y: 180, w: 360, h: 560 },
    gate: { x: 1260, y: 220, w: 300, h: 520 }
  },
  'names-hall': {
    wall: { x: 360, y: 120, w: 880, h: 420 },
    'founding-stone': { x: 60, y: 300, w: 240, h: 420 },
    brazier: { x: 1300, y: 480, w: 200, h: 300 },
    lectern: { x: 1060, y: 560, w: 200, h: 220 },
    stair: { x: 620, y: 620, w: 360, h: 240 }
  },
  'heart-gate': {
    guardian: { x: 560, y: 120, w: 480, h: 640 },
    gate: { x: 1280, y: 240, w: 280, h: 520 }
  },
  heart: {
    socket: { x: 720, y: 60, w: 160, h: 160 },
    beam: { x: 300, y: 260, w: 1000, h: 140 },
    'small-weight': { x: 300, y: 440, w: 160, h: 220 },
    'mid-weight': { x: 520, y: 440, w: 180, h: 260 },
    'great-weight': { x: 1080, y: 420, w: 220, h: 320 },
    'inner-gate': { x: 760, y: 520, w: 260, h: 340 }
  },
  'heart-core': {
    venn: { x: 640, y: 220, w: 300, h: 500 },
    charter: { x: 980, y: 560, w: 200, h: 160 },
    'close-wheel': { x: 120, y: 300, w: 300, h: 400 },
    'open-wheel': { x: 1220, y: 300, w: 300, h: 400 }
  },
  homecoming: {
    keeper: { x: 160, y: 380, w: 220, h: 420 },
    mender: { x: 520, y: 420, w: 200, h: 380 },
    warden: { x: 860, y: 380, w: 220, h: 420 },
    letter: { x: 1180, y: 600, w: 160, h: 160 },
    road: { x: 1380, y: 260, w: 200, h: 480 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = LATE_SHAPES;
const got = (item: string): Cond => ({ any: [{ has: item }, { used: item }] });
const notTaken = (item: string): Cond => ({ not: got(item) });
const zero = (...flags: string[]): Effect[] => flags.map((f) => ({ set: f, to: 0 }));

/** A relief stone: each use turns it on to the next sign (wave → tower → key → wave). */
function relief(n: 1 | 2 | 3): Hotspot {
  const f = `relief-${n}`;
  return {
    id: `stone-${n}`,
    shape: S['relief-hall'][`stone-${n}`],
    on: {
      use: [
        { when: { flag: f, eq: 0 }, then: [{ set: f, to: 1 }] },
        { when: { flag: f, eq: 1 }, then: [{ set: f, to: 2 }] },
        { then: [{ set: f, to: 0 }] }
      ],
      // One text per sign, so the stone's face can be read at any time.
      examine: [0, 1, 2].map((v) => ({ when: { flag: f, eq: v } }))
    }
  };
}

/** A mirror of the echo hall: using it turns it between its two angles; looking tells where it sends light. */
function mirror(n: 1 | 2 | 3): Hotspot {
  const f = `mirror-${n}`;
  return {
    id: `mirror-${n}`,
    shape: S['echo-hall'][`mirror-${n}`],
    on: {
      use: [{ when: { flag: f }, then: [{ set: f, to: 0 }] }, { then: [{ set: f, to: 1 }] }],
      examine: [0, 1].map((v) => ({ when: { flag: f, eq: v } }))
    }
  };
}

/** A counterweight in the heart: hung on the beam or lifted off it. */
function weight(id: 'small' | 'mid' | 'great'): Hotspot {
  const f = `${id}-hung`;
  return {
    id: `${id}-weight`,
    shape: S.heart[`${id}-weight`],
    visible: { flag: 'heart-lit' },
    // Its size and notches, hung or not; the beam shows the balance (checker rule P17).
    timeless: true,
    on: { use: [{ when: { flag: f }, then: [{ set: f, to: 0 }] }, { then: [{ set: f, to: 1 }] }] }
  };
}

const BEAM_PATH: Cond = { all: [{ flag: 'mirror-1', eq: 1 }, { flag: 'mirror-2', eq: 1 }, { flag: 'mirror-3', eq: 0 }] };
const RELIEFS_SET: Cond = { all: [{ flag: 'relief-1', eq: 0 }, { flag: 'relief-2', eq: 1 }, { flag: 'relief-3', eq: 2 }] };
/** The load at the beam's far end weighs three; small (1) + mid (2), or the great weight (3) alone, balance it. */
const BALANCED: Cond = {
  any: [
    { all: [{ flag: 'small-hung' }, { flag: 'mid-hung' }, { not: { flag: 'great-hung' } }] },
    { all: [{ flag: 'great-hung' }, { not: { flag: 'small-hung' } }, { not: { flag: 'mid-hung' } }] }
  ]
};
const LIGHT: Cond = { any: [{ flag: 'small-hung' }, { flag: 'mid-hung' }, { flag: 'great-hung' }] };

type Part = Pick<Adventure, 'scenes' | 'items' | 'clues' | 'combinations' | 'deductions' | 'dialogues' | 'goals' | 'chapters'> &
  Required<Pick<Adventure, 'duels'>> & { flags: Adventure['flags']; endings: Adventure['endings'] };

export const LATE: Part = {
  flags: {
    // Chapter 8.
    'relief-1': { max: 2 },
    'relief-2': { max: 2 },
    'relief-3': { max: 2 },
    'reliefs-open': { max: 1 },
    'guardian-turned': { max: 1 },
    'halls-reached': { max: 1 },
    // Chapter 9.
    'mirror-1': { max: 1 },
    'mirror-2': { max: 1 },
    'mirror-3': { max: 1 },
    'crystal-lit': { max: 1 },
    'shade-wounds': { max: 3 },
    dread: { max: 4 },
    'shade-step': { max: 3 },
    'shade-gone': { max: 1 },
    'names-reached': { max: 1 },
    // Chapter 10.
    'heart-reached': { max: 1 },
    // Chapter 11: the guardian's two phases, the light, the weights.
    'stone-wounds': { max: 2 },
    strain: { max: 3 },
    'stone-step': { max: 2 },
    'stone-broken': { max: 1 },
    'core-wounds': { max: 2 },
    glare: { max: 3 },
    'core-step': { max: 2 },
    'guardian-gone': { max: 1 },
    'heart-lit': { max: 1 },
    'small-hung': { max: 1 },
    'mid-hung': { max: 1 },
    'great-hung': { max: 1 },
    'core-reached': { max: 1 },
    // Chapter 12: 1 = the great sluice closed (the lake rises), 2 = kept open (the archive's heart stays dry).
    choice: { max: 2 },
    'heard-venn': { max: 1 },
    // Chapter 13.
    departed: { max: 1 }
  },
  items: [{ id: 'pebbles' }, { id: 'lens' }, { id: 'charcoal' }, { id: 'vellum' }, { id: 'rubbing-kit' }, { id: 'charter' }],
  clues: [
    { id: 'old-order' },
    { id: 'guardian-blind' },
    { id: 'session-motion' },
    { id: 'motive' },
    { id: 'shade-ways' },
    { id: 'seat-one-blank' },
    { id: 'guild-stone' },
    { id: 'rubbing' },
    { id: 'venn-named' },
    { id: 'guardian-ways' }
  ],
  scenes: [
    // ── Chapter 8: the old shafts (one way in: the tunnel at the end of the reach) ──────────────────
    {
      id: 'shaft-mouth',
      region: 'shafts',
      onEnter: [{ when: { not: { visited: 'relief-hall' } } }, {}],
      hotspots: [
        { id: 'carving', shape: S['shaft-mouth'].carving, on: { examine: [{ then: [{ learn: 'old-order' }] }] } },
        { id: 'relief-door', shape: S['shaft-mouth']['relief-door'], on: { use: [{ then: [{ go: 'relief-hall' }] }] } }
      ]
    },
    {
      id: 'relief-hall',
      region: 'shafts',
      // Its description names nothing that changes here (checker rule P18).
      timeless: true,
      hotspots: [
        relief(1),
        relief(2),
        relief(3),
        {
          id: 'door',
          shape: S['relief-hall'].door,
          // The stones go back to rest behind you (chapter-local state).
          on: { use: [{ when: RELIEFS_SET, then: [{ set: 'reliefs-open', to: 1 }, ...zero('relief-1', 'relief-2', 'relief-3'), { go: 'guardian-gallery' }] }, {}] }
        },
        { id: 'back', shape: S['relief-hall'].back, on: { use: [{ then: [{ go: 'shaft-mouth' }] }] } }
      ]
    },
    {
      id: 'guardian-gallery',
      region: 'shafts',
      // Its description names nothing that changes here (checker rule P18).
      timeless: true,
      // No map travel back: the previous room's puzzle stays as it was left (chapter-local state).
      map: false,
      onEnter: [{}],
      hotspots: [
        { id: 'guardian', shape: S['guardian-gallery'].guardian, on: { examine: [{ then: [{ learn: 'guardian-blind' }] }] } },
        {
          id: 'well',
          shape: S['guardian-gallery'].well,
          timeless: true,
          items: { pebbles: [{ then: [{ take: 'pebbles' }, { set: 'guardian-turned', to: 1 }] }] }
        },
        { id: 'rubble', shape: S['guardian-gallery'].rubble, visible: notTaken('pebbles'), on: { take: [{ then: [{ give: 'pebbles' }] }] } },
        {
          id: 'passage',
          shape: S['guardian-gallery'].passage,
          on: { use: [{ when: { flag: 'guardian-turned' }, then: [{ set: 'halls-reached', to: 1 }, ...zero('guardian-turned'), { go: 'echo-hall' }] }, {}] }
        }
      ]
    },
    // ── Chapter 9: the echo halls ───────────────────────────────────────────────────────────────────
    {
      id: 'echo-hall',
      region: 'echoes',
      // The description follows what changes here (checker rule P18).
      desc: [{ when: { not: { flag: 'crystal-lit' } } }, { when: notTaken('lens') }, {}],
      onEnter: [{}],
      hotspots: [
        { id: 'light-shaft', shape: S['echo-hall']['light-shaft'] },
        mirror(1),
        mirror(2),
        mirror(3),
        {
          id: 'crystal',
          shape: S['echo-hall'].crystal,
          visible: notTaken('lens'),
          on: {
            examine: [{ when: { not: { flag: 'crystal-lit' } } }, {}],
            use: [{ when: { all: [BEAM_PATH, { not: { flag: 'crystal-lit' } }] }, then: [{ set: 'crystal-lit', to: 1 }] }, { when: { not: { flag: 'crystal-lit' } } }, {}],
            // Once it has shown the night, the crystal comes loose: a lens that holds light.
            take: [{ when: { flag: 'crystal-lit' }, then: [{ give: 'lens' }] }, {}]
          }
        },
        { id: 'echoes', shape: S['echo-hall'].echoes, visible: { flag: 'crystal-lit' }, on: { talk: [{ then: [{ dialogue: 'session' }] }] } },
        {
          id: 'archway',
          shape: S['echo-hall'].archway,
          on: { use: [{ when: { all: [{ knows: 'motive' }, got('lens')] }, then: [...zero('mirror-1', 'mirror-2', 'mirror-3'), { go: 'warden-hall' }] }, { when: { not: { knows: 'motive' } } }, {}] }
        }
      ]
    },
    {
      id: 'warden-hall',
      region: 'echoes',
      // The description follows what changes here (checker rule P18).
      desc: [{ when: { not: { flag: 'shade-gone' } } }, {}],
      // No map travel back: the previous room's puzzle stays as it was left (chapter-local state).
      map: false,
      onEnter: [{}],
      hotspots: [
        { id: 'shade', shape: S['warden-hall'].shade, visible: { not: { flag: 'shade-gone' } }, on: { examine: [{ then: [{ learn: 'shade-ways' }] }] } },
        {
          id: 'gate',
          shape: S['warden-hall'].gate,
          on: {
            use: [
              { when: { flag: 'shade-gone' }, then: [{ set: 'names-reached', to: 1 }, ...zero('shade-wounds', 'dread', 'shade-step'), { go: 'names-hall' }] },
              {}
            ]
          }
        }
      ]
    },
    // ── Chapter 10: the wall of names ───────────────────────────────────────────────────────────────
    {
      id: 'names-hall',
      region: 'names',
      // Its description names nothing that changes here (checker rule P18).
      timeless: true,
      onEnter: [{}],
      hotspots: [
        {
          id: 'wall',
          shape: S['names-hall'].wall,
          on: { examine: [{ then: [{ learn: 'seat-one-blank' }] }] },
          items: { 'rubbing-kit': [{ then: [{ take: 'rubbing-kit' }, { learn: 'rubbing' }] }] }
        },
        { id: 'founding-stone', shape: S['names-hall']['founding-stone'], on: { examine: [{ then: [{ learn: 'guild-stone' }] }] } },
        // One stick or one sheet taken leaves them as described (checker rule P17).
        { id: 'brazier', shape: S['names-hall'].brazier, timeless: true, on: { take: [{ when: notTaken('charcoal'), then: [{ give: 'charcoal' }] }, {}] } },
        { id: 'lectern', shape: S['names-hall'].lectern, timeless: true, on: { take: [{ when: notTaken('vellum'), then: [{ give: 'vellum' }] }, {}] } },
        {
          id: 'stair',
          shape: S['names-hall'].stair,
          on: { use: [{ when: { knows: 'venn-named' }, then: [{ set: 'heart-reached', to: 1 }, { go: 'heart-gate' }] }, {}] }
        }
      ]
    },
    // ── Chapter 11: the heart of the dam ────────────────────────────────────────────────────────────
    {
      id: 'heart-gate',
      region: 'heart',
      // The description follows what changes here (checker rule P18).
      desc: [{ when: { not: { flag: 'stone-broken' } } }, { when: { not: { flag: 'guardian-gone' } } }, {}],
      onEnter: [{}],
      hotspots: [
        { id: 'guardian', shape: S['heart-gate'].guardian, visible: { not: { flag: 'guardian-gone' } }, on: { examine: [{ when: { not: { flag: 'stone-broken' } }, then: [{ learn: 'guardian-ways' }] }, {}] } },
        {
          id: 'gate',
          shape: S['heart-gate'].gate,
          on: { use: [{ when: { flag: 'guardian-gone' }, then: [...zero('stone-wounds', 'strain', 'stone-step', 'core-wounds', 'glare', 'core-step'), { go: 'heart' }] }, {}] }
        }
      ]
    },
    {
      id: 'heart',
      region: 'heart',
      // The description follows what changes here (checker rule P18).
      desc: [{ when: { not: { flag: 'heart-lit' } } }, {}],
      // No map travel back: the previous room's puzzle stays as it was left (chapter-local state).
      map: false,
      onEnter: [{}],
      hotspots: [
        { id: 'socket', shape: S.heart.socket, on: { examine: [{ when: { not: { flag: 'heart-lit' } } }, {}] }, items: { lens: [{ then: [{ take: 'lens' }, { set: 'heart-lit', to: 1 }] }] } },
        {
          id: 'beam',
          shape: S.heart.beam,
          visible: { flag: 'heart-lit' },
          // Reading the beam: level, the load end low (too little weight), or the weight end low (too much).
          on: {
            examine: [
              { when: BALANCED },
              { when: { any: [{ not: LIGHT }, { all: [{ not: { flag: 'great-hung' } }, { not: { all: [{ flag: 'small-hung' }, { flag: 'mid-hung' }] } }] }] } },
              {}
            ]
          }
        },
        weight('small'),
        weight('mid'),
        weight('great'),
        {
          id: 'inner-gate',
          shape: S.heart['inner-gate'],
          on: {
            use: [
              { when: { all: [{ flag: 'heart-lit' }, BALANCED] }, then: [{ set: 'core-reached', to: 1 }, ...zero('small-hung', 'mid-hung', 'great-hung'), { go: 'heart-core' }] },
              { when: { not: { flag: 'heart-lit' } } },
              {}
            ]
          }
        }
      ]
    },
    // ── Chapter 12: the decision ────────────────────────────────────────────────────────────────────
    {
      id: 'heart-core',
      region: 'decision',
      // The description follows what changes here (checker rule P18).
      desc: [{ when: notTaken('charter') }, {}],
      onEnter: [{}],
      hotspots: [
        { id: 'venn', shape: S['heart-core'].venn, on: { talk: [{ then: [{ dialogue: 'venn' }] }] } },
        { id: 'charter', shape: S['heart-core'].charter, visible: notTaken('charter'), on: { take: [{ then: [{ give: 'charter' }] }] } },
        {
          id: 'close-wheel',
          shape: S['heart-core']['close-wheel'],
          visible: { flag: 'heard-venn' },
          on: { use: [{ when: got('charter'), then: [{ set: 'choice', to: 1 }, { go: 'homecoming' }] }, {}] }
        },
        {
          id: 'open-wheel',
          shape: S['heart-core']['open-wheel'],
          visible: { flag: 'heard-venn' },
          on: { use: [{ when: got('charter'), then: [{ set: 'choice', to: 2 }, { go: 'homecoming' }] }, {}] }
        }
      ]
    },
    // ── Chapter 13: the way home ────────────────────────────────────────────────────────────────────
    {
      id: 'homecoming',
      region: 'surface',
      // The village as the choice left it: one text per ending.
      onEnter: [{ when: { flag: 'choice', eq: 1 } }, {}],
      hotspots: [
        { id: 'keeper', shape: S.homecoming.keeper, on: { talk: [{ when: { flag: 'choice', eq: 1 } }, {}] } },
        { id: 'mender', shape: S.homecoming.mender, on: { talk: [{ when: { flag: 'choice', eq: 1 } }, {}] } },
        {
          id: 'warden',
          shape: S.homecoming.warden,
          on: { talk: [{ when: { flag: 'choice', eq: 1 } }, {}] },
          items: { charter: [{ then: [{ take: 'charter' }] }] }
        },
        // The extension point: the guild's letter calls the apprentice to another valley.
        { id: 'letter', shape: S.homecoming.letter, on: { examine: [{}] } },
        {
          id: 'road',
          shape: S.homecoming.road,
          on: { use: [{ when: { used: 'charter' }, then: [{ set: 'departed', to: 1 }] }, {}] }
        }
      ]
    }
  ],
  combinations: [{ items: ['charcoal', 'vellum'], rules: [{ then: [{ take: 'charcoal' }, { take: 'vellum' }, { give: 'rubbing-kit' }] }] }],
  deductions: [{ clues: ['rubbing', 'guild-stone'], rules: [{ then: [{ learn: 'venn-named' }] }] }],
  dialogues: [
    {
      id: 'session',
      nodes: [
        {
          id: 'hello',
          options: [
            { id: 'motion', next: 'motion', then: [{ learn: 'session-motion' }] },
            // P2: what the council chamber revealed opens the question the echoes answer.
            { id: 'why', when: { knows: 'nameless-vote' }, next: 'why', then: [{ learn: 'motive' }] },
            { id: 'bye', next: null }
          ]
        },
        { id: 'motion', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'why', options: [{ id: 'bye', next: null }] }
      ]
    },
    {
      id: 'venn',
      nodes: [
        {
          id: 'hello',
          options: [
            { id: 'why', next: 'why' },
            { id: 'guild', when: { knows: 'venn-named' }, next: 'guild', then: [{ set: 'heard-venn', to: 1 }] },
            { id: 'bye', next: null }
          ]
        },
        { id: 'why', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'guild', options: [{ id: 'bye', next: null }] }
      ]
    }
  ],
  goals: [
    { id: 'set-reliefs', active: { visited: 'shaft-mouth' }, done: { flag: 'reliefs-open' } },
    { id: 'pass-blind', active: { flag: 'reliefs-open' }, done: { flag: 'halls-reached' } },
    { id: 'light-crystal', active: { visited: 'echo-hall' }, done: { flag: 'crystal-lit' } },
    { id: 'hear-session', active: { flag: 'crystal-lit' }, done: { knows: 'motive' } },
    { id: 'take-lens', active: { flag: 'crystal-lit' }, done: got('lens') },
    { id: 'follow-echoes', active: { all: [{ knows: 'motive' }, got('lens')] }, done: { visited: 'warden-hall' } },
    { id: 'beat-shade', active: { visited: 'warden-hall' }, done: { flag: 'shade-gone' } },
    { id: 'go-names', active: { flag: 'shade-gone' }, done: { flag: 'names-reached' } },
    { id: 'name-seat', active: { visited: 'names-hall' }, done: { knows: 'venn-named' } },
    { id: 'go-heart', active: { knows: 'venn-named' }, done: { flag: 'heart-reached' } },
    { id: 'beat-guardian', active: { visited: 'heart-gate' }, done: { flag: 'guardian-gone' } },
    { id: 'enter-heart', active: { flag: 'guardian-gone' }, done: { visited: 'heart' } },
    { id: 'light-heart', active: { visited: 'heart' }, done: { flag: 'heart-lit' } },
    { id: 'balance', active: { flag: 'heart-lit' }, done: { flag: 'core-reached' } },
    { id: 'face-venn', active: { visited: 'heart-core' }, done: { flag: 'heard-venn' } },
    { id: 'take-charter', active: { visited: 'heart-core' }, done: got('charter') },
    { id: 'decide', active: { all: [{ flag: 'heard-venn' }, got('charter')] }, done: { flag: 'choice', gte: 1 } },
    { id: 'hand-over', active: { visited: 'homecoming' }, done: { used: 'charter' } },
    { id: 'set-out', active: { used: 'charter' }, done: { flag: 'departed' } }
  ],
  chapters: [
    { id: 'shafts', done: { flag: 'halls-reached' } },
    { id: 'echoes', done: { flag: 'names-reached' } },
    { id: 'names', done: { flag: 'heart-reached' } },
    { id: 'heart', done: { flag: 'core-reached' } },
    { id: 'decision', done: { flag: 'choice', gte: 1 } },
    { id: 'surface', done: { flag: 'departed' } }
  ],
  endings: [
    { id: 'restored-end', when: { all: [{ flag: 'departed' }, { flag: 'choice', eq: 1 }] } },
    { id: 'opened-end', when: { all: [{ flag: 'departed' }, { flag: 'choice', eq: 2 }] } }
  ],
  duels: [
    {
      id: 'shade',
      scene: 'warden-hall',
      foe: 'shade-wounds',
      self: 'dread',
      step: 'shade-step',
      // It watches (open to the lens's light), sweeps its staff, reaches, fades. Only the watch leaves it open.
      intents: [{ id: 'watch', hits: 0 }, { id: 'sweep', hits: 2, guard: true }, { id: 'reach', hits: 1, guard: true }, { id: 'fade', hits: 0, guard: true }],
      moves: [
        { id: 'flash', damage: 1, item: 'lens' },
        { id: 'step-back', damage: 0, blocks: ['sweep'] },
        { id: 'duck', damage: 0, blocks: ['reach'] }
      ],
      won: [{ set: 'shade-gone', to: 1 }]
    },
    {
      // The dam's guardian, phase one: its stone shell, broken with the gaff while its arm is raised.
      id: 'stone',
      scene: 'heart-gate',
      foe: 'stone-wounds',
      self: 'strain',
      step: 'stone-step',
      intents: [{ id: 'raise', hits: 0 }, { id: 'slam', hits: 2, guard: true }, { id: 'grind', hits: 1, guard: true }],
      moves: [
        { id: 'strike', damage: 1, item: 'gaff' },
        { id: 'leap', damage: 0, blocks: ['slam'] },
        { id: 'brace', damage: 0, blocks: ['grind'] }
      ],
      won: [{ set: 'stone-broken', to: 1 }]
    },
    {
      // Phase two: the core inside the broken shell, dazzled by the lens while it opens.
      id: 'core',
      scene: 'heart-gate',
      foe: 'core-wounds',
      self: 'glare',
      step: 'core-step',
      intents: [{ id: 'open', hits: 0 }, { id: 'flare', hits: 2, guard: true }, { id: 'pulse', hits: 1, guard: true }],
      moves: [
        { id: 'shine', damage: 1, item: 'lens' },
        { id: 'shield', damage: 0, blocks: ['flare'] },
        { id: 'kneel', damage: 0, blocks: ['pulse'] }
      ],
      won: [{ set: 'guardian-gone', to: 1 }]
    }
  ]
};
