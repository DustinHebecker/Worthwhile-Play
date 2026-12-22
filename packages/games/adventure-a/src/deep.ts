import type { Adventure, Cond, Effect, Hotspot, Rule, Shape } from '@wp/adventure-engine';

/**
 * Adventure A, second season, chapters 18–21 (docs/design/adventures.md § 10.5): inside the dam of ice, from the warm
 * gallery to the hall of the first keepers. Merged into `ADVENTURE_A` by `structure.ts`.
 *
 * - Chapter 18 (`thaw`): somebody has led a warm spring into the dam (`guild-pipe`, the lead seal). A plug of ice melts
 *   under exactly four measures; the troughs hold five and three. Less freezes again, more wakes the pillar that carries
 *   the roof; then the water runs away and nothing is lost.
 * - Chapter 19 (`winding`): three stones on ropes, three winches; each winch raises its stone by two notches and lowers
 *   the next by one. They stand as a stair and must stand as a stair two notches higher. The hall's counterweight sweeps
 *   from winch to winch, and whoever is under it cannot pull (puzzle enemy, P1).
 * - Chapter 20 (`ice-names`): four moments frozen in the ice; the candle in each tells their order. In order, they wake
 *   the echo of Marit Holm, seat four of the drowned council, who carried the names of the drowned to the older water.
 * - Chapter 21 (`first-hall`): the first keepers' carvings read by what is known. **Deduction**: the water tells its
 *   stories back, and the bell calls the listeners home (`bell-why`). Under the ice floor a figure does the opposite of
 *   everything you do; it is led onto the thin ice by walking away from it (puzzle enemy, P1).
 *
 * Every chapter is entered one way and its exit puts its chapter-local flags back to rest.
 */

export const DEEP_SHAPES = {
  'warm-gallery': {
    pipe: { x: 560, y: 90, w: 560, h: 140 },
    seal: { x: 1040, y: 250, w: 130, h: 130 },
    pillar: { x: 640, y: 270, w: 240, h: 500 },
    chalk: { x: 160, y: 260, w: 320, h: 220 },
    steps: { x: 1240, y: 380, w: 320, h: 440 }
  },
  'melt-chamber': {
    'tap-great': { x: 170, y: 120, w: 170, h: 170 },
    'tap-small': { x: 640, y: 160, w: 150, h: 150 },
    'great-trough': { x: 90, y: 340, w: 400, h: 330 },
    'small-trough': { x: 580, y: 400, w: 280, h: 260 },
    drain: { x: 640, y: 700, w: 170, h: 150 },
    gate: { x: 900, y: 420, w: 150, h: 200 },
    plug: { x: 1100, y: 240, w: 300, h: 500 },
    passage: { x: 1420, y: 260, w: 170, h: 480 },
    back: { x: 20, y: 720, w: 220, h: 160 }
  },
  'winding-hall': {
    plate: { x: 40, y: 180, w: 220, h: 200 },
    'stone-1': { x: 320, y: 120, w: 170, h: 400 },
    'stone-2': { x: 620, y: 120, w: 170, h: 400 },
    'stone-3': { x: 920, y: 120, w: 170, h: 400 },
    'winch-1': { x: 320, y: 590, w: 170, h: 200 },
    'winch-2': { x: 620, y: 590, w: 170, h: 200 },
    'winch-3': { x: 920, y: 590, w: 170, h: 200 },
    weight: { x: 500, y: 20, w: 420, h: 110 },
    brake: { x: 60, y: 520, w: 180, h: 260 },
    grille: { x: 1240, y: 220, w: 300, h: 560 }
  },
  'ice-wall': {
    council: { x: 60, y: 160, w: 270, h: 380 },
    boat: { x: 360, y: 160, w: 270, h: 380 },
    pass: { x: 660, y: 160, w: 270, h: 380 },
    water: { x: 960, y: 160, w: 270, h: 380 },
    marit: { x: 660, y: 560, w: 230, h: 320 },
    way: { x: 1310, y: 260, w: 250, h: 520 }
  },
  'first-hall': {
    'panel-tell': { x: 120, y: 160, w: 420, h: 330 },
    'panel-call': { x: 640, y: 160, w: 420, h: 330 },
    'floor-stair': { x: 1160, y: 440, w: 380, h: 380 }
  },
  'mirror-ice': {
    figure: { x: 540, y: 310, w: 520, h: 260 },
    place: { x: 680, y: 585, w: 460, h: 155 },
    'to-wall': { x: 660, y: 170, w: 280, h: 120 },
    'to-wave': { x: 230, y: 360, w: 170, h: 220 },
    'to-key': { x: 1370, y: 360, w: 180, h: 220 },
    'to-door': { x: 660, y: 760, w: 280, h: 120 },
    'thin-ice': { x: 440, y: 580, w: 220, h: 160 },
    'far-arch': { x: 1140, y: 60, w: 260, h: 220 },
    back: { x: 30, y: 700, w: 220, h: 170 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = DEEP_SHAPES;
const got = (item: string): Cond => ({ any: [{ has: item }, { used: item }] });
const notTaken = (item: string): Cond => ({ not: got(item) });
const zero = (...flags: string[]): Effect[] => flags.map((f) => ({ set: f, to: 0 }));
const all = (...cs: Cond[]): Cond => ({ all: cs });
const any = (...cs: Cond[]): Cond => ({ any: cs });
const not = (c: Cond): Cond => ({ not: c });
const eq = (flag: string, n: number): Cond => ({ flag, eq: n });
const upTo = (n: number): number[] => Array.from({ length: n + 1 }, (_, i) => i);

// ── Chapter 18: the two troughs ────────────────────────────────────────────────────────────────────

const GREAT = 5;
const SMALL = 3;
/** Pouring `from` into `to` until one is empty or the other full: one rule for each amount that runs over. */
function pour(from: 'great' | 'small', to: 'great' | 'small'): Rule[] {
  const [capF, capT] = from === 'great' ? [GREAT, SMALL] : [SMALL, GREAT];
  return [1, 2, 3].map((k) => ({
    when: any(...upTo(capF).flatMap((f) => upTo(capT).filter((t) => Math.min(f, capT - t) === k).map((t) => all(eq(from, f), eq(to, t))))),
    then: [{ add: from, by: -k }, { add: to, by: k }]
  }));
}

// ── Chapter 19: the three stones ───────────────────────────────────────────────────────────────────

const TOP = 4;
/** The stair they stand in when you come, and the one they must stand in: each two notches higher. */
export const STAIR_START = [0, 1, 2] as const;
export const STAIR_GOAL = [2, 3, 4] as const;
const stairAt = (h: readonly number[]): Effect[] => h.map((to, i) => ({ set: `stone-${i + 1}`, to }));
const STAIR_DONE: Cond = all(...STAIR_GOAL.map((n, i) => eq(`stone-${i + 1}`, n)));
/** Winch n raises stone n by two and lowers the next by one; the counterweight hangs over one winch and moves on. */
function winch(n: 1 | 2 | 3): Hotspot {
  const over = n - 1;
  const next = (n % 3) + 1;
  const can = all({ flag: `stone-${n}`, lte: TOP - 2 }, { flag: `stone-${next}`, gte: 1 });
  const free = [0, 1, 2].filter((p) => p !== over);
  return {
    id: `winch-${n}`,
    shape: S['winding-hall'][`winch-${n}`],
    timeless: true,
    on: {
      use: [
        { when: eq('sweep', over) },
        { when: not(can) },
        ...free.map((p, i): Rule => ({ ...(i === 0 ? { when: eq('sweep', p) } : {}), then: [{ add: `stone-${n}`, by: 2 }, { add: `stone-${next}`, by: -1 }, { set: 'sweep', to: (p + 1) % 3 }] }))
      ]
    }
  };
}

// ── Chapter 20: four moments in the ice ────────────────────────────────────────────────────────────

/** In the order in which they happened, as the candle burns down. */
export const MOMENTS = ['council', 'boat', 'pass', 'water'] as const;
function moment(id: (typeof MOMENTS)[number]): Hotspot {
  const n = MOMENTS.indexOf(id);
  const light: Rule[] = [{ when: eq('moments', n), then: [{ set: 'moments', to: n + 1 }] }, { when: { flag: 'moments', gte: n + 1 } }, ...(n > 0 ? [{ then: zero('moments') }] : [])];
  return {
    id,
    shape: S['ice-wall'][id],
    timeless: true,
    items: { candles: light, ...(id === 'water' ? { magnifier: [{ then: [{ learn: 'drowned-list' }] }] } : {}) }
  };
}

// ── Chapter 21: the figure under the ice ───────────────────────────────────────────────────────────

type Tile = readonly [number, number];
/** A floor of three by three slabs: x from the wave's side to the key's, y from the door to the far wall. */
export const FLOOR = { you: [2, 0], it: [0, 2], pillar: [0, 1], thin: [0, 0] } as const satisfies Record<string, Tile>;
const DIRS = { 'to-wave': [-1, 0], 'to-key': [1, 0], 'to-wall': [0, 1], 'to-door': [0, -1] } as const satisfies Record<string, Tile>;
type Dir = keyof typeof DIRS;
const same = (a: Tile, b: Tile): boolean => a[0] === b[0] && a[1] === b[1];
const moved = (p: Tile, dx: number, dy: number): Tile => {
  const q: Tile = [Math.min(2, Math.max(0, p[0] + dx)), Math.min(2, Math.max(0, p[1] + dy))];
  return same(q, FLOOR.pillar) ? p : q;
};
type Outcome = 'thin' | 'meet' | 'you-stuck' | 'it-stuck' | 'both-stuck' | 'step';
/** What a step of yours does: the figure takes the opposite one; walls and the pillar stop either of you. */
function outcome(you: Tile, it: Tile, d: Dir): { readonly kind: Outcome; readonly you: Tile; readonly it: Tile } {
  const [dx, dy] = DIRS[d];
  const a = moved(you, dx, dy);
  const b = moved(it, -dx, -dy);
  if (same(a, b) || (same(a, it) && same(b, you))) return { kind: 'meet', you: FLOOR.you, it: FLOOR.it };
  if (same(b, FLOOR.thin)) return { kind: 'thin', you: a, it: b };
  const kind = same(a, you) ? (same(b, it) ? 'both-stuck' : 'you-stuck') : same(b, it) ? 'it-stuck' : 'step';
  return { kind, you: a, it: b };
}
/** Every pair of places the two can come to (the rest needs no rule: the checker would find it could never fire). */
function pairs(): (readonly [Tile, Tile])[] {
  const seen: (readonly [Tile, Tile])[] = [[FLOOR.you, FLOOR.it]];
  for (let i = 0; i < seen.length; i++) {
    const [you, it] = seen[i] as readonly [Tile, Tile];
    for (const d of Object.keys(DIRS) as Dir[]) {
      const o = outcome(you, it, d);
      if (o.kind !== 'thin' && !seen.some(([a, b]) => same(a, o.you) && same(b, o.it))) seen.push([o.you, o.it]);
    }
  }
  return seen;
}
const PAIRS = pairs();
const placed = (you: Tile, it: Tile): Effect[] => [{ set: 'you-x', to: you[0] }, { set: 'you-y', to: you[1] }, { set: 'it-x', to: it[0] }, { set: 'it-y', to: it[1] }];
const isAt = (who: 'you' | 'it', t: Tile): Cond => all(eq(`${who}-x`, t[0]), eq(`${who}-y`, t[1]));
function stepTo(d: Dir): Hotspot {
  const [dx, dy] = DIRS[d];
  const go = (who: 'you' | 'it', k: number): Effect[] => [...(dx !== 0 ? [{ add: `${who}-x`, by: dx * k }] : []), ...(dy !== 0 ? [{ add: `${who}-y`, by: dy * k }] : [])];
  const then: Record<Outcome, Effect[]> = {
    thin: [...go('you', 1), { set: 'mirror-gone', to: 1 }],
    meet: placed(FLOOR.you, FLOOR.it),
    'you-stuck': go('it', -1),
    'it-stuck': go('you', 1),
    'both-stuck': [],
    step: [...go('you', 1), ...go('it', -1)]
  };
  const rules = (['thin', 'meet', 'you-stuck', 'it-stuck', 'both-stuck', 'step'] as const).flatMap((kind): Rule[] => {
    const pre = PAIRS.filter(([a, b]) => outcome(a, b, d).kind === kind);
    return pre.length === 0 ? [] : [{ when: any(...pre.map(([a, b]) => all(isAt('you', a), isAt('it', b)))), then: then[kind] }];
  });
  return { id: d, shape: S['mirror-ice'][d], visible: not({ flag: 'mirror-gone' }), timeless: true, on: { use: rules } };
}
const TILES: readonly Tile[] = [0, 1, 2].flatMap((y) => [0, 1, 2].map((x): Tile => [x, y])).filter((t) => !same(t, FLOOR.pillar));
/** Where one of the two stands, one text per slab. */
const places = (who: 'you' | 'it'): Rule[] => TILES.filter((t) => PAIRS.some((p) => same(p[who === 'you' ? 0 : 1], t))).map((t) => ({ when: isAt(who, t) }));

type Part = Pick<Adventure, 'scenes' | 'items' | 'clues' | 'combinations' | 'deductions' | 'dialogues' | 'goals' | 'chapters'> & { flags: Adventure['flags']; endings: Adventure['endings'] };

export const DEEP: Part = {
  flags: {
    // Chapter 18.
    great: { max: GREAT },
    small: { max: SMALL },
    'plug-open': { max: 1 },
    'thaw-passed': { max: 1 },
    // Chapter 19.
    'stone-1': { max: TOP },
    'stone-2': { max: TOP },
    'stone-3': { max: TOP },
    sweep: { max: 2 },
    'winding-passed': { max: 1 },
    // Chapter 20.
    moments: { max: MOMENTS.length },
    'names-passed': { max: 1 },
    // Chapter 21.
    'you-x': { max: 2 },
    'you-y': { max: 2 },
    'it-x': { max: 2 },
    'it-y': { max: 2 },
    'mirror-gone': { max: 1 },
    'lake-reached': { max: 1 }
  },
  items: [{ id: 'lead-seal' }],
  clues: [{ id: 'guild-pipe' }, { id: 'four-measures' }, { id: 'stair-rule' }, { id: 'drowned-list' }, { id: 'marit-holm' }, { id: 'names-kept' }, { id: 'sign-tell' }, { id: 'sign-call' }, { id: 'bell-why' }],
  scenes: [
    // ── Chapter 18: the warm gallery ────────────────────────────────────────────────────────────────
    {
      id: 'warm-gallery',
      region: 'thaw',
      timeless: true,
      onEnter: [{ when: not({ visited: 'melt-chamber' }) }, {}],
      hotspots: [
        { id: 'pipe', shape: S['warm-gallery'].pipe, on: { examine: [{ then: [{ learn: 'guild-pipe' }] }] } },
        { id: 'seal', shape: S['warm-gallery'].seal, visible: notTaken('lead-seal'), on: { take: [{ then: [{ give: 'lead-seal' }] }] } },
        { id: 'pillar', shape: S['warm-gallery'].pillar, on: { examine: [{}] } },
        { id: 'chalk', shape: S['warm-gallery'].chalk, on: { examine: [{ then: [{ learn: 'four-measures' }] }] } },
        // Nobody goes on without the proof (it is needed at the moot, chapter 24).
        { id: 'steps', shape: S['warm-gallery'].steps, on: { use: [{ when: got('lead-seal'), then: [{ go: 'melt-chamber' }] }, {}] } }
      ]
    },
    {
      id: 'melt-chamber',
      region: 'thaw',
      timeless: true,
      onEnter: [{}],
      hotspots: [
        { id: 'tap-great', shape: S['melt-chamber']['tap-great'], timeless: true, on: { use: [{ when: not(eq('great', GREAT)), then: [{ set: 'great', to: GREAT }] }, {}] } },
        { id: 'tap-small', shape: S['melt-chamber']['tap-small'], timeless: true, on: { use: [{ when: not(eq('small', SMALL)), then: [{ set: 'small', to: SMALL }] }, {}] } },
        { id: 'great-trough', shape: S['melt-chamber']['great-trough'], on: { examine: upTo(GREAT).map((n) => ({ when: eq('great', n) })), use: [...pour('great', 'small'), {}] } },
        { id: 'small-trough', shape: S['melt-chamber']['small-trough'], on: { examine: upTo(SMALL).map((n) => ({ when: eq('small', n) })), use: [...pour('small', 'great'), {}] } },
        { id: 'drain', shape: S['melt-chamber'].drain, timeless: true, on: { use: [{ when: { flag: 'small' }, then: zero('small') }, {}] } },
        {
          id: 'gate',
          shape: S['melt-chamber'].gate,
          timeless: true,
          visible: not({ flag: 'plug-open' }),
          on: { use: [{ when: eq('great', 4), then: [...zero('great'), { set: 'plug-open', to: 1 }] }, { when: eq('great', GREAT), then: zero('great') }, { when: { flag: 'great' }, then: zero('great') }, {}] }
        },
        { id: 'plug', shape: S['melt-chamber'].plug, visible: not({ flag: 'plug-open' }), on: { examine: [{}] } },
        {
          id: 'passage',
          shape: S['melt-chamber'].passage,
          visible: { flag: 'plug-open' },
          on: { use: [{ then: [...zero('great', 'small'), ...stairAt(STAIR_START), { set: 'thaw-passed', to: 1 }, { go: 'winding-hall' }] }] }
        },
        { id: 'back', shape: S['melt-chamber'].back, on: { use: [{ then: [{ go: 'warm-gallery' }] }] } }
      ]
    },
    // ── Chapter 19: the winding hall ────────────────────────────────────────────────────────────────
    {
      id: 'winding-hall',
      region: 'winding',
      timeless: true,
      onEnter: [{}],
      hotspots: [
        { id: 'plate', shape: S['winding-hall'].plate, on: { examine: [{ then: [{ learn: 'stair-rule' }] }] } },
        ...([1, 2, 3] as const).map((n): Hotspot => ({ id: `stone-${n}`, shape: S['winding-hall'][`stone-${n}`], on: { examine: upTo(TOP).map((h) => ({ when: eq(`stone-${n}`, h) })) } })),
        winch(1),
        winch(2),
        winch(3),
        { id: 'weight', shape: S['winding-hall'].weight, on: { examine: [0, 1, 2].map((p) => ({ when: eq('sweep', p) })), use: [0, 1, 2].map((p) => ({ when: eq('sweep', p), then: [{ set: 'sweep', to: (p + 1) % 3 }] })) } },
        { id: 'brake', shape: S['winding-hall'].brake, timeless: true, on: { use: [{ then: stairAt(STAIR_START) }] } },
        { id: 'grille', shape: S['winding-hall'].grille, on: { examine: [{ when: STAIR_DONE }, {}], use: [{ when: STAIR_DONE, then: [...zero('stone-1', 'stone-2', 'stone-3', 'sweep'), { set: 'winding-passed', to: 1 }, { go: 'ice-wall' }] }, {}] } }
      ]
    },
    // ── Chapter 20: the names in the ice ────────────────────────────────────────────────────────────
    {
      id: 'ice-wall',
      region: 'ice-names',
      desc: [{ when: not(eq('moments', MOMENTS.length)) }, {}],
      onEnter: [{}],
      hotspots: [
        ...MOMENTS.map(moment),
        { id: 'marit', shape: S['ice-wall'].marit, visible: eq('moments', MOMENTS.length), on: { talk: [{ then: [{ dialogue: 'marit' }] }] } },
        { id: 'way', shape: S['ice-wall'].way, on: { use: [{ when: { knows: 'names-kept' }, then: [...zero('moments'), { set: 'names-passed', to: 1 }, { go: 'first-hall' }] }, {}] } }
      ]
    },
    // ── Chapter 21: the hall of the first keepers ───────────────────────────────────────────────────
    {
      id: 'first-hall',
      region: 'first-hall',
      timeless: true,
      onEnter: [{ when: not({ visited: 'mirror-ice' }) }, {}],
      hotspots: [
        { id: 'panel-tell', shape: S['first-hall']['panel-tell'], on: { examine: [{ then: [{ learn: 'sign-tell' }] }] } },
        { id: 'panel-call', shape: S['first-hall']['panel-call'], on: { examine: [{ then: [{ learn: 'sign-call' }] }] } },
        { id: 'floor-stair', shape: S['first-hall']['floor-stair'], timeless: true, on: { use: [{ when: { knows: 'bell-why' }, then: [...placed(FLOOR.you, FLOOR.it), { go: 'mirror-ice' }] }, {}] } }
      ]
    },
    {
      id: 'mirror-ice',
      region: 'first-hall',
      desc: [{ when: not({ flag: 'mirror-gone' }) }, {}],
      map: false,
      onEnter: [{}],
      hotspots: [
        { id: 'figure', shape: S['mirror-ice'].figure, visible: not({ flag: 'mirror-gone' }), on: { examine: places('it') } },
        { id: 'place', shape: S['mirror-ice'].place, visible: not({ flag: 'mirror-gone' }), on: { examine: places('you') } },
        stepTo('to-wave'),
        stepTo('to-key'),
        stepTo('to-wall'),
        stepTo('to-door'),
        { id: 'thin-ice', shape: S['mirror-ice']['thin-ice'], on: { examine: [{ when: not({ flag: 'mirror-gone' }) }, {}] } },
        { id: 'far-arch', shape: S['mirror-ice']['far-arch'], on: { use: [{ when: { flag: 'mirror-gone' }, then: [...zero('you-x', 'you-y', 'it-x', 'it-y'), { set: 'lake-reached', to: 1 }] }, {}] } },
        { id: 'back', shape: S['mirror-ice'].back, visible: not({ flag: 'mirror-gone' }), on: { use: [{ then: [{ go: 'first-hall' }] }] } }
      ]
    }
  ],
  combinations: [],
  deductions: [{ clues: ['sign-tell', 'sign-call'], rules: [{ then: [{ learn: 'bell-why' }] }] }],
  dialogues: [
    {
      id: 'marit',
      nodes: [
        {
          id: 'hello',
          options: [
            { id: 'who', next: 'who', then: [{ learn: 'marit-holm' }] },
            { id: 'names', when: { knows: 'drowned-list' }, next: 'names', then: [{ learn: 'names-kept' }] },
            { id: 'pipe', when: { knows: 'guild-pipe' }, next: 'pipe' },
            { id: 'bye', next: null }
          ]
        },
        { id: 'who', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'names', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'pipe', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
      ]
    }
  ],
  goals: [
    { id: 'find-warmth', active: { visited: 'warm-gallery' }, done: { knows: 'guild-pipe' } },
    { id: 'melt-plug', active: { knows: 'guild-pipe' }, done: { flag: 'thaw-passed' } },
    { id: 'raise-stair', active: { visited: 'winding-hall' }, done: { flag: 'winding-passed' } },
    { id: 'wake-moments', active: { visited: 'ice-wall' }, done: any(eq('moments', MOMENTS.length), { flag: 'names-passed' }) },
    { id: 'hear-marit', active: eq('moments', MOMENTS.length), done: { flag: 'names-passed' } },
    { id: 'read-carvings', active: { visited: 'first-hall' }, done: { knows: 'bell-why' } },
    { id: 'lose-figure', active: { knows: 'bell-why' }, done: { flag: 'lake-reached' } }
  ],
  chapters: [
    { id: 'thaw', done: { flag: 'thaw-passed' } },
    { id: 'winding', done: { flag: 'winding-passed' } },
    { id: 'ice-names', done: { flag: 'names-passed' } },
    { id: 'first-hall', done: { flag: 'lake-reached' } }
  ],
  // Provisional: the season goes on at the singing lake (chapter 22) with a migration.
  endings: [{ id: 'lake-end', when: { flag: 'lake-reached' } }]
};
