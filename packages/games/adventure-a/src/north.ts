import type { Adventure, Cond, Effect, Hotspot, Rule, Shape } from '@wp/adventure-engine';

/**
 * Adventure A, second season, *The Older Water* (docs/design/adventures.md § 10.5), chapters 14–17: from the pass to the
 * door in the dam of ice. Merged into `ADVENTURE_A` by `structure.ts`.
 *
 * - Chapter 14 (`pass`): the guild's letter leads north, over a snowfield. Each cairn tells the way to the next by the
 *   stone on its top; the rule is carved in the waystation (`cairn-rule`), and a cairn that has lost its stone leaves the
 *   way to the wind. A wrong turn leads back to the hut.
 * - Chapter 15 (`winter-village`): the assessor's survey is finished, every measurement in it, before anybody has climbed
 *   to the dam. **Deduction**: the survey is written + he has not left the inn for nine days ⇒ the guild wants a
 *   signature, not a survey (`sham-survey`). Told to the bell keeper (P2), she gives the key to the ice road.
 * - Chapter 16 (`ice-road`): the river's ice bears you and one load. Embers may not stand beside pitch or candles while
 *   nobody watches (a crossing in seven moves). Then the rime wolf (fight, P1): open only for the beat after it has
 *   sprung; it fears the torch made of pitch and embers.
 * - Chapter 17 (`ice-dam`): three stakes sighted from two stands, read against the marks of a hundred years ago
 *   (`old-marks`, signed M. H.). **Deduction**: the dam has moved. Its door opens to the signs of the old shafts in the
 *   order of chapter 8 (wave, tower, key), which its lintel tells once more.
 *
 * Every chapter is entered one way and its exit puts its chapter-local flags back to rest.
 */

export const NORTH_SHAPES = {
  'way-hut': {
    letter: { x: 620, y: 520, w: 240, h: 140 },
    wall: { x: 120, y: 160, w: 380, h: 300 },
    frames: { x: 1010, y: 180, w: 180, h: 260 },
    chest: { x: 940, y: 600, w: 300, h: 180 },
    door: { x: 1320, y: 200, w: 230, h: 560 }
  },
  snowfield: {
    cairn: { x: 660, y: 420, w: 280, h: 300 },
    streamer: { x: 420, y: 330, w: 160, h: 330 },
    pine: { x: 90, y: 150, w: 220, h: 360 },
    rock: { x: 1290, y: 220, w: 260, h: 260 },
    gap: { x: 640, y: 60, w: 320, h: 220 },
    back: { x: 40, y: 700, w: 240, h: 170 }
  },
  overlook: {
    valley: { x: 380, y: 380, w: 700, h: 260 },
    dam: { x: 560, y: 90, w: 480, h: 230 },
    track: { x: 1220, y: 460, w: 320, h: 380 }
  },
  'moot-square': {
    board: { x: 660, y: 380, w: 260, h: 260 },
    smith: { x: 980, y: 420, w: 210, h: 390 },
    'inn-door': { x: 60, y: 330, w: 260, h: 420 },
    'toll-door': { x: 370, y: 360, w: 210, h: 360 },
    'bell-door': { x: 1240, y: 300, w: 150, h: 430 },
    'ice-gate': { x: 1420, y: 330, w: 170, h: 460 }
  },
  inn: {
    innkeeper: { x: 200, y: 330, w: 230, h: 450 },
    'guest-book': { x: 520, y: 500, w: 220, h: 130 },
    boots: { x: 830, y: 640, w: 200, h: 130 },
    candles: { x: 1110, y: 300, w: 200, h: 170 },
    out: { x: 1370, y: 230, w: 200, h: 540 }
  },
  'toll-house': {
    assessor: { x: 840, y: 280, w: 240, h: 470 },
    survey: { x: 540, y: 500, w: 240, h: 130 },
    'glass-case': { x: 150, y: 380, w: 260, h: 220 },
    out: { x: 1330, y: 230, w: 220, h: 540 }
  },
  'bell-house': {
    'bell-keeper': { x: 480, y: 320, w: 230, h: 470 },
    bell: { x: 820, y: 60, w: 340, h: 330 },
    rope: { x: 930, y: 400, w: 120, h: 370 },
    out: { x: 1320, y: 230, w: 220, h: 540 }
  },
  'river-ice': {
    ice: { x: 560, y: 420, w: 480, h: 200 },
    'fire-near': { x: 60, y: 440, w: 160, h: 160 },
    'pitch-near': { x: 60, y: 620, w: 160, h: 160 },
    'candles-near': { x: 250, y: 620, w: 160, h: 160 },
    'fire-far': { x: 1190, y: 440, w: 160, h: 160 },
    'pitch-far': { x: 1190, y: 620, w: 160, h: 160 },
    'candles-far': { x: 1380, y: 620, w: 160, h: 160 },
    walk: { x: 600, y: 660, w: 400, h: 180 },
    bank: { x: 1380, y: 200, w: 200, h: 380 }
  },
  'wolf-ice': {
    wolf: { x: 600, y: 300, w: 420, h: 400 },
    way: { x: 1240, y: 220, w: 320, h: 520 }
  },
  'dam-foot': {
    plaque: { x: 130, y: 360, w: 260, h: 220 },
    ladder: { x: 440, y: 120, w: 150, h: 640 },
    lintel: { x: 860, y: 160, w: 480, h: 110 },
    wave: { x: 700, y: 360, w: 130, h: 160 },
    tower: { x: 1370, y: 290, w: 130, h: 160 },
    key: { x: 1370, y: 500, w: 130, h: 160 },
    door: { x: 880, y: 300, w: 440, h: 480 }
  },
  'dam-crown': {
    stand: { x: 640, y: 560, w: 240, h: 270 },
    'stake-1': { x: 180, y: 340, w: 120, h: 280 },
    'stake-2': { x: 940, y: 330, w: 120, h: 230 },
    'stake-3': { x: 1300, y: 340, w: 120, h: 280 },
    'field-book': { x: 440, y: 680, w: 150, h: 120 },
    'black-lake': { x: 420, y: 80, w: 760, h: 200 },
    down: { x: 40, y: 700, w: 220, h: 170 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = NORTH_SHAPES;
const got = (item: string): Cond => ({ any: [{ has: item }, { used: item }] });
const notTaken = (item: string): Cond => ({ not: got(item) });
const zero = (...flags: string[]): Effect[] => flags.map((f) => ({ set: f, to: 0 }));
const all = (...cs: Cond[]): Cond => ({ all: cs });
const not = (c: Cond): Cond => ({ not: c });
const eq = (flag: string, n: number): Cond => ({ flag, eq: n });

// ── Chapter 14: from cairn to cairn ────────────────────────────────────────────────────────────────

/** The way each cairn points: a pointed stone to the rock, a flat one to the pine, none at all with the wind (the gap). */
const CAIRN_WAYS = ['rock', 'pine', 'gap'] as const;
const LOST: Rule = { then: [...zero('cairn'), { go: 'way-hut' }] };
function landmark(id: (typeof CAIRN_WAYS)[number]): Hotspot {
  const n = CAIRN_WAYS.indexOf(id);
  const last = n === CAIRN_WAYS.length - 1;
  // A landmark stays where it is (checker rule P17), as does the way back below.
  return { id, shape: S.snowfield[id], timeless: true, on: { use: [{ when: eq('cairn', n), then: last ? [...zero('cairn'), { go: 'overlook' }] : [{ set: 'cairn', to: n + 1 }] }, LOST] } };
}

// ── Chapter 16: the crossing ───────────────────────────────────────────────────────────────────────

const LOADS = ['fire', 'pitch', 'candles'] as const;
type Load = (typeof LOADS)[number];
/** What may not stand together unwatched once `gone` has left bank `side`: the embers beside anything that burns or melts. */
const unsafe = (side: 0 | 1, gone?: Load): Cond =>
  gone === 'fire'
    ? { any: [] }
    : all(eq('fire-over', side), { any: LOADS.filter((l) => l !== 'fire' && l !== gone).map((l) => eq(`${l}-over`, side)) });
/** A load on one bank of the river: taken across with you, if you stand there and nothing unsafe stays behind. */
function load(l: Load, side: 0 | 1): Hotspot {
  const over = 1 - side;
  const id = `${l}-${side === 0 ? 'near' : 'far'}` as const;
  const move: Rule = { then: [{ set: `${l}-over`, to: over }, { set: 'self-over', to: over }] };
  return {
    id,
    shape: S['river-ice'][id],
    visible: eq(`${l}-over`, side),
    on: { use: [{ when: eq('self-over', over) }, ...(l === 'fire' ? [] : [{ when: unsafe(side, l) }]), move] }
  };
}
const ALL_OVER: Cond = all(eq('self-over', 1), ...LOADS.map((l) => eq(`${l}-over`, 1)));

// ── Chapter 17: the signs on the door, the stakes ──────────────────────────────────────────────────

const SIGNS = ['wave', 'tower', 'key'] as const;
function sign(id: (typeof SIGNS)[number]): Hotspot {
  const n = SIGNS.indexOf(id);
  // Pressed in its turn it stays in; out of turn all three spring out again. The sign itself never changes.
  return { id, shape: S['dam-foot'][id], timeless: true, on: { use: [{ when: eq('signs', n), then: [{ set: 'signs', to: n + 1 }] }, { when: { flag: 'signs', gte: n + 1 } }, ...(n > 0 ? [{ then: zero('signs') }] : [])] } };
}
/** A stake on the crown, sighted with the glass from one of the two stands. */
function stake(n: 1 | 2 | 3, stand: 0 | 1): Hotspot {
  const f = `sight-${n}`;
  return {
    id: `stake-${n}`,
    shape: S['dam-crown'][`stake-${n}`],
    timeless: true,
    items: { 'sighting-glass': [{ when: { flag: f } }, { when: eq('stand', stand), then: [{ set: f, to: 1 }] }, {}] }
  };
}
const SIGHTED: Cond = all({ flag: 'sight-1' }, { flag: 'sight-2' }, { flag: 'sight-3' });

type Part = Pick<Adventure, 'scenes' | 'items' | 'clues' | 'combinations' | 'deductions' | 'dialogues' | 'goals' | 'chapters'> &
  Required<Pick<Adventure, 'duels'>> & { flags: Adventure['flags']; endings: Adventure['endings'] };

const LAKE_CLOSED: Cond = eq('choice', 1);

export const NORTH: Part = {
  flags: {
    // Chapter 14.
    cairn: { max: 2 },
    'north-reached': { max: 1 },
    // Chapter 15: what the sled carries.
    'pitch-loaded': { max: 1 },
    'candles-loaded': { max: 1 },
    'ice-gate-open': { max: 1 },
    // Chapter 16: which bank each load and you are on; the wolf.
    'fire-over': { max: 1 },
    'pitch-over': { max: 1 },
    'candles-over': { max: 1 },
    'self-over': { max: 1 },
    'wolf-fear': { max: 3 },
    frost: { max: 4 },
    'wolf-step': { max: 3 },
    'wolf-gone': { max: 1 },
    'dam-reached': { max: 1 },
    // Chapter 17.
    stand: { max: 1 },
    'sight-1': { max: 1 },
    'sight-2': { max: 1 },
    'sight-3': { max: 1 },
    signs: { max: 3 },
    'dam-entered': { max: 1 }
  },
  items: [{ id: 'frames' }, { id: 'straps' }, { id: 'snowshoes' }, { id: 'sighting-glass' }, { id: 'ice-key' }, { id: 'fire-pot' }, { id: 'pitch' }, { id: 'candles' }, { id: 'torch' }],
  clues: [
    { id: 'commission' },
    { id: 'cairn-rule' },
    { id: 'water-charter' },
    { id: 'assessor-early' },
    { id: 'survey-written' },
    { id: 'sham-survey' },
    { id: 'night-bell' },
    { id: 'ember-rule' },
    { id: 'wolf-ways' },
    { id: 'old-marks' },
    { id: 'stakes-now' },
    { id: 'dam-moving' }
  ],
  scenes: [
    // ── Chapter 14: the pass ────────────────────────────────────────────────────────────────────────
    {
      id: 'way-hut',
      region: 'pass',
      timeless: true,
      // How the first valley was left, in one glance back; later only the hut.
      onEnter: [{ when: all(not({ visited: 'snowfield' }), LAKE_CLOSED) }, { when: not({ visited: 'snowfield' }) }, {}],
      hotspots: [
        { id: 'letter', shape: S['way-hut'].letter, on: { examine: [{ then: [{ learn: 'commission' }] }] } },
        { id: 'wall', shape: S['way-hut'].wall, on: { examine: [{ then: [{ learn: 'cairn-rule' }] }] } },
        { id: 'frames', shape: S['way-hut'].frames, visible: notTaken('frames'), on: { take: [{ then: [{ give: 'frames' }] }] } },
        { id: 'chest', shape: S['way-hut'].chest, on: { examine: [{ when: notTaken('straps') }, {}], take: [{ when: notTaken('straps'), then: [{ give: 'straps' }] }, {}] } },
        { id: 'door', shape: S['way-hut'].door, on: { use: [{ when: all({ has: 'snowshoes' }, { knows: 'commission' }), then: [{ go: 'snowfield' }] }, { when: { has: 'snowshoes' } }, {}] } }
      ]
    },
    {
      id: 'snowfield',
      region: 'pass',
      // White in every direction, whichever cairn you stand at.
      timeless: true,
      map: false,
      onEnter: [{}],
      hotspots: [
        { id: 'cairn', shape: S.snowfield.cairn, on: { examine: [0, 1, 2].map((n) => ({ when: eq('cairn', n) })) } },
        { id: 'streamer', shape: S.snowfield.streamer, on: { examine: [{}] } },
        landmark('pine'),
        landmark('rock'),
        landmark('gap'),
        { id: 'back', shape: S.snowfield.back, timeless: true, on: { use: [LOST] } }
      ]
    },
    {
      id: 'overlook',
      region: 'pass',
      timeless: true,
      onEnter: [{}],
      hotspots: [
        { id: 'valley', shape: S.overlook.valley, on: { examine: [{}] } },
        { id: 'dam', shape: S.overlook.dam, on: { examine: [{}] } },
        { id: 'track', shape: S.overlook.track, on: { use: [{ then: [{ take: 'snowshoes' }, { set: 'north-reached', to: 1 }, { go: 'moot-square' }] }] } }
      ]
    },
    // ── Chapter 15: the winter village ──────────────────────────────────────────────────────────────
    {
      id: 'moot-square',
      region: 'winter-village',
      timeless: true,
      onEnter: [{ when: not({ visited: 'inn' }) }, {}],
      hotspots: [
        { id: 'board', shape: S['moot-square'].board, on: { examine: [{ then: [{ learn: 'water-charter' }] }] } },
        {
          id: 'smith',
          shape: S['moot-square'].smith,
          timeless: true,
          on: { talk: [{ when: not({ has: 'ice-key' }) }, { when: not({ flag: 'pitch-loaded' }), then: [{ set: 'pitch-loaded', to: 1 }] }, {}] }
        },
        { id: 'inn-door', shape: S['moot-square']['inn-door'], on: { use: [{ then: [{ go: 'inn' }] }] } },
        { id: 'toll-door', shape: S['moot-square']['toll-door'], on: { use: [{ then: [{ go: 'toll-house' }] }] } },
        { id: 'bell-door', shape: S['moot-square']['bell-door'], on: { use: [{ then: [{ go: 'bell-house' }] }] } },
        {
          id: 'ice-gate',
          shape: S['moot-square']['ice-gate'],
          on: { use: [{}] },
          items: {
            'ice-key': [
              { when: all({ flag: 'pitch-loaded' }, { flag: 'candles-loaded' }, { has: 'sighting-glass' }), then: [{ take: 'ice-key' }, { set: 'ice-gate-open', to: 1 }, { go: 'river-ice' }] },
              { when: { has: 'sighting-glass' } },
              {}
            ]
          }
        }
      ]
    },
    {
      id: 'inn',
      region: 'winter-village',
      timeless: true,
      onEnter: [{}],
      hotspots: [
        { id: 'innkeeper', shape: S.inn.innkeeper, on: { talk: [{ then: [{ dialogue: 'innkeeper' }] }] } },
        { id: 'guest-book', shape: S.inn['guest-book'], on: { examine: [{ then: [{ learn: 'assessor-early' }] }] } },
        { id: 'boots', shape: S.inn.boots, on: { examine: [{}] } },
        // A few candles out of a full box leave the box as described (checker rule P17).
        { id: 'candles', shape: S.inn.candles, timeless: true, on: { take: [{ when: not({ has: 'ice-key' }) }, { when: not({ flag: 'candles-loaded' }), then: [{ set: 'candles-loaded', to: 1 }] }, {}] } },
        { id: 'out', shape: S.inn.out, on: { use: [{ then: [{ go: 'moot-square' }] }] } }
      ]
    },
    {
      id: 'toll-house',
      region: 'winter-village',
      timeless: true,
      onEnter: [{}],
      hotspots: [
        { id: 'assessor', shape: S['toll-house'].assessor, on: { talk: [{ then: [{ dialogue: 'assessor' }] }] } },
        { id: 'survey', shape: S['toll-house'].survey, on: { examine: [{ then: [{ learn: 'survey-written' }] }] } },
        { id: 'glass-case', shape: S['toll-house']['glass-case'], on: { examine: [{ when: notTaken('sighting-glass') }, {}], take: [{ when: notTaken('sighting-glass'), then: [{ give: 'sighting-glass' }] }, {}] } },
        { id: 'out', shape: S['toll-house'].out, on: { use: [{ then: [{ go: 'moot-square' }] }] } }
      ]
    },
    {
      id: 'bell-house',
      region: 'winter-village',
      timeless: true,
      onEnter: [{}],
      hotspots: [
        { id: 'bell-keeper', shape: S['bell-house']['bell-keeper'], on: { talk: [{ then: [{ dialogue: 'bell-keeper' }] }] } },
        { id: 'bell', shape: S['bell-house'].bell, on: { examine: [{}] } },
        { id: 'rope', shape: S['bell-house'].rope, on: { use: [{}] } },
        { id: 'out', shape: S['bell-house'].out, on: { use: [{ then: [{ go: 'moot-square' }] }] } }
      ]
    },
    // ── Chapter 16: the ice road ────────────────────────────────────────────────────────────────────
    {
      id: 'river-ice',
      region: 'ice-road',
      timeless: true,
      onEnter: [{}],
      hotspots: [
        { id: 'ice', shape: S['river-ice'].ice, items: { gaff: [{}] } },
        load('fire', 0),
        load('pitch', 0),
        load('candles', 0),
        load('fire', 1),
        load('pitch', 1),
        load('candles', 1),
        {
          id: 'walk',
          shape: S['river-ice'].walk,
          timeless: true,
          on: {
            use: [
              { when: { any: [all(eq('self-over', 0), unsafe(0)), all(eq('self-over', 1), unsafe(1))] } },
              { when: eq('self-over', 0), then: [{ set: 'self-over', to: 1 }] },
              { then: [{ set: 'self-over', to: 0 }] }
            ]
          }
        },
        {
          id: 'bank',
          shape: S['river-ice'].bank,
          on: { use: [{ when: ALL_OVER, then: [{ give: 'fire-pot' }, { give: 'pitch' }, { give: 'candles' }, ...zero('fire-over', 'pitch-over', 'candles-over', 'self-over'), { go: 'wolf-ice' }] }, {}] }
        }
      ]
    },
    {
      id: 'wolf-ice',
      region: 'ice-road',
      desc: [{ when: not({ flag: 'wolf-gone' }) }, {}],
      map: false,
      onEnter: [{}],
      hotspots: [
        { id: 'wolf', shape: S['wolf-ice'].wolf, visible: not({ flag: 'wolf-gone' }), on: { examine: [{ then: [{ learn: 'wolf-ways' }] }] } },
        { id: 'way', shape: S['wolf-ice'].way, on: { use: [{ when: { flag: 'wolf-gone' }, then: [{ take: 'torch' }, { set: 'dam-reached', to: 1 }, ...zero('wolf-fear', 'frost', 'wolf-step'), { go: 'dam-foot' }] }, {}] } }
      ]
    },
    // ── Chapter 17: the dam of ice ──────────────────────────────────────────────────────────────────
    {
      id: 'dam-foot',
      region: 'ice-dam',
      timeless: true,
      onEnter: [{ when: not({ visited: 'dam-crown' }) }, {}],
      hotspots: [
        // In the dam's shadow: read by candlelight.
        { id: 'plaque', shape: S['dam-foot'].plaque, on: { examine: [{ when: { knows: 'old-marks' } }, {}] }, items: { candles: [{ then: [{ learn: 'old-marks' }] }] } },
        { id: 'ladder', shape: S['dam-foot'].ladder, on: { use: [{ then: [{ go: 'dam-crown' }] }] } },
        { id: 'lintel', shape: S['dam-foot'].lintel, on: { examine: [{ then: [{ learn: 'old-order' }] }] } },
        sign('wave'),
        sign('tower'),
        sign('key'),
        {
          id: 'door',
          shape: S['dam-foot'].door,
          on: {
            examine: [{ when: not({ flag: 'signs', gte: 3 }) }, {}],
            use: [{ when: all(eq('signs', 3), { knows: 'dam-moving' }), then: [...zero('signs', 'stand', 'sight-1', 'sight-2', 'sight-3'), { set: 'dam-entered', to: 1 }] }, { when: eq('signs', 3) }, {}]
          }
        }
      ]
    },
    {
      id: 'dam-crown',
      region: 'ice-dam',
      timeless: true,
      onEnter: [{}],
      hotspots: [
        // The tripod: at the near end of the crown or at the far one.
        { id: 'stand', shape: S['dam-crown'].stand, on: { examine: [0, 1].map((n) => ({ when: eq('stand', n) })), use: [{ when: { flag: 'stand' }, then: zero('stand') }, { then: [{ set: 'stand', to: 1 }] }] } },
        stake(1, 0),
        stake(2, 1),
        stake(3, 1),
        { id: 'field-book', shape: S['dam-crown']['field-book'], on: { examine: [{ when: SIGHTED, then: [{ learn: 'stakes-now' }] }, {}] } },
        { id: 'black-lake', shape: S['dam-crown']['black-lake'], on: { examine: [{}] } },
        { id: 'down', shape: S['dam-crown'].down, on: { use: [{ then: [{ go: 'dam-foot' }] }] } }
      ]
    }
  ],
  combinations: [
    { items: ['frames', 'straps'], rules: [{ then: [{ take: 'frames' }, { take: 'straps' }, { give: 'snowshoes' }] }] },
    // The embers stay in the pot; the pitch burns on the gaff's end.
    { items: ['fire-pot', 'pitch'], rules: [{ then: [{ take: 'pitch' }, { give: 'torch' }] }] }
  ],
  deductions: [
    { clues: ['survey-written', 'assessor-early'], rules: [{ then: [{ learn: 'sham-survey' }] }] },
    { clues: ['old-marks', 'stakes-now'], rules: [{ then: [{ learn: 'dam-moving' }] }] }
  ],
  dialogues: [
    {
      id: 'innkeeper',
      nodes: [
        { id: 'hello', options: [{ id: 'singing', next: 'singing' }, { id: 'assessor', next: 'assessor' }, { id: 'bye', next: null }] },
        { id: 'singing', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'assessor', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
      ]
    },
    {
      id: 'assessor',
      nodes: [
        { id: 'hello', options: [{ id: 'work', next: 'work' }, { id: 'climb', next: 'climb' }, { id: 'bye', next: null }] },
        { id: 'work', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'climb', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
      ]
    },
    {
      id: 'bell-keeper',
      nodes: [
        {
          id: 'hello',
          options: [
            { id: 'bell', next: 'bell', then: [{ learn: 'night-bell' }] },
            { id: 'gate', when: not({ knows: 'sham-survey' }), next: 'gate' },
            // P2: the conclusion told to her earns the key, the embers and a warning.
            { id: 'sham', when: all({ knows: 'sham-survey' }, notTaken('ice-key')), next: 'sham', then: [{ give: 'ice-key' }, { learn: 'ember-rule' }] },
            { id: 'bye', next: null }
          ]
        },
        { id: 'bell', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'gate', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'sham', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
      ]
    }
  ],
  goals: [
    { id: 'snow-ready', active: { visited: 'way-hut' }, done: got('snowshoes') },
    { id: 'cross-snow', active: got('snowshoes'), done: { visited: 'overlook' } },
    { id: 'go-village', active: { visited: 'overlook' }, done: { flag: 'north-reached' } },
    { id: 'read-survey', active: { visited: 'moot-square' }, done: { knows: 'sham-survey' } },
    { id: 'win-bell', active: { knows: 'sham-survey' }, done: got('ice-key') },
    { id: 'load-sled', active: got('ice-key'), done: { flag: 'ice-gate-open' } },
    { id: 'cross-ice', active: { visited: 'river-ice' }, done: { visited: 'wolf-ice' } },
    { id: 'beat-wolf', active: { visited: 'wolf-ice' }, done: { flag: 'wolf-gone' } },
    { id: 'reach-dam', active: { flag: 'wolf-gone' }, done: { flag: 'dam-reached' } },
    { id: 'measure-dam', active: { visited: 'dam-foot' }, done: { knows: 'dam-moving' } },
    { id: 'open-dam', active: { visited: 'dam-foot' }, done: { flag: 'dam-entered' } }
  ],
  chapters: [
    { id: 'pass', done: { flag: 'north-reached' } },
    { id: 'winter-village', done: { flag: 'ice-gate-open' } },
    { id: 'ice-road', done: { flag: 'dam-reached' } },
    { id: 'ice-dam', done: { flag: 'dam-entered' } }
  ],
  // Provisional: the season goes on behind the dam's door (chapter 18) with a migration.
  endings: [{ id: 'dam-end', when: { flag: 'dam-entered' } }],
  duels: [
    {
      id: 'wolf',
      scene: 'wolf-ice',
      foe: 'wolf-fear',
      self: 'frost',
      step: 'wolf-step',
      // It circles, breathes frost, springs, and lands: only as it lands is it open to the fire.
      intents: [{ id: 'circle', hits: 0, guard: true }, { id: 'breathe', hits: 1, guard: true }, { id: 'spring', hits: 2, guard: true }, { id: 'land', hits: 0 }],
      moves: [
        { id: 'thrust', damage: 1, item: 'torch' },
        { id: 'turn-away', damage: 0, blocks: ['breathe'] },
        { id: 'step-aside', damage: 0, blocks: ['spring'] }
      ],
      won: [{ set: 'wolf-gone', to: 1 }]
    }
  ]
};
