import type { Cond, Dialogue, Goal, Scene, Shape, TimeRoom } from '@wp/adventure-engine';

/**
 * Adventure B, chapter 5 (docs/design/adventures.md § 10.2): *the calibration night*, era `calibration` (earlier than
 * `now`, later than the harbour).
 *
 * When the recorder wakes (end of chapter 4) it plays the night of the failed calibration, and the fold opens onto that
 * night: story travel to the calibration bay, hours before chapter 1 — the same places, before the accident (bay, vent
 * duct, outer ring, shear lab: new scenes of the same locations in the new era, with new elements). Everything matches
 * the recording, except for small **deviations**, and they are the chapter's point: this is not a closed loop, someone
 * else is here, one beat ahead of the recording (a second fold layer).
 *
 * - **Calibration bay, that night** (`night-bay`, hub): lit and whole; the run climbs (setting 2). The chief leads the
 *   run (a spoken dialogue); young Ilo at the console. Deviations: the live log's clock reads one beat later than the
 *   recording's stamp for the same setting (clue); the vent grille stands open, its screws in a row on the floor (the
 *   recording shows it shut). **Deduction**: the recording + the clock ⇒ the recording runs one beat behind this night,
 *   so what it shows at the hand happened a beat earlier here: watch the interlock one beat before the recorded moment.
 *   New elements: the interlock's key switch on the rig's base, the rig's service hatch into its inner ring.
 * - **Vent duct, that night** (`night-duct`, time room, **hold + rewind**): beyond the fan, the draught rolls a small
 *   brass thing towards the floor grate (gone in two beats); getting past the fan takes longer (hold it at its gap), so
 *   the brass thing has dropped by then: rewind it and pick it up — a tuner's lens cap, not yours. Hold and rewind are
 *   both needed (P15); rewind needs no capacity.
 * - **Outer ring, that night** (`night-ring`): the long window shows the hull and the stars — and your reflection,
 *   one beat late; the chief's jacket on its hook (the one you will find caught on a loose panel); the lab door.
 * - **Shear lab, that night** (`night-lab`, time room, **slow + hasten, capacity 2**): the run's heat shutter comes down
 *   from the moment you step in (shut after three beats); on the bench, under a frosted glass cover, lies the
 *   interlock's spare key — where the recording shows a bare bench. The frost thaws only hastened (rest states, two
 *   hastened beats); lifting the cover, taking the key and ducking out take three more actions: slow the shutter and
 *   hasten the frost at once (with one effect, no way — P16).
 * - The chief, shown the deduction, the cap and the key (P2: a topic), takes the spare key back for the anchor vault and
 *   opens the rig's service hatch (only because the anchor is tuned to the circle: link `night-anchor`, T7).
 * - **Inside the rig** (`night-rig`, time room, real time, **hold + slow + hasten at once, capacity 3**): the interlock
 *   switch is seen through a frosted sight glass. The glass clears only hastened (four hastened beats); whenever the
 *   inner ring's gap turns away it frosts again (the run's warmth reaches it only through the gap), so the ring must be
 *   held; the coolant vent puffs every third beat and frosts a glass that is not yet clear, so it must be slowed — three
 *   effects at once (with two, never: argued at the room, proven by P16). Through the cleared glass you watch: at
 *   setting 6 the switch flips with no hand on it — a tuner's mark glows on its cap — and only a beat later the chief's
 *   hand reaches it, to switch it back on. A glass frosted again is harmless (keep trying or reset the room). Solving
 *   sets the calibration-era fact `night-seen`.
 *
 * The chapter ends inside the rig: the run jumps to 11, the fold opens white, and it carries the technician further back,
 * to the station's founding (the chapter turn into chapter 6, `founding.ts`, era `founding`).
 */

/** Hotspot shapes in scene units (1600 × 900); the art draws its objects at the same places. */
export const NIGHT_SHAPES = {
  'night-bay': {
    // The chapter-1 bay's places (the same room, hours before the accident), and two new ones.
    console: { x: 1060, y: 330, w: 260, h: 320 },
    rig: { x: 520, y: 130, w: 420, h: 540 },
    log: { x: 150, y: 210, w: 250, h: 190 },
    locker: { x: 150, y: 450, w: 200, h: 330 },
    door: { x: 1380, y: 170, w: 200, h: 400 },
    grille: { x: 1380, y: 620, w: 190, h: 170 },
    interlock: { x: 398, y: 430, w: 116, h: 210 },
    chief: { x: 945, y: 330, w: 110, h: 440 }
  },
  'night-duct': {
    back: { x: 20, y: 250, w: 190, h: 340 },
    fan: { x: 420, y: 160, w: 280, h: 520 },
    lens: { x: 760, y: 540, w: 520, h: 160 },
    crawl: { x: 1310, y: 190, w: 270, h: 460 }
  },
  'night-ring': {
    window: { x: 250, y: 110, w: 900, h: 250 },
    jacket: { x: 70, y: 380, w: 200, h: 330 },
    'lab-door': { x: 1390, y: 330, w: 190, h: 460 }
  },
  'night-lab': {
    cover: { x: 140, y: 470, w: 300, h: 200 },
    key: { x: 450, y: 560, w: 150, h: 120 },
    core: { x: 640, y: 360, w: 280, h: 300 },
    shutter: { x: 1170, y: 90, w: 360, h: 340 },
    doorway: { x: 1170, y: 450, w: 360, h: 400 }
  },
  'night-rig': {
    vent: { x: 100, y: 80, w: 280, h: 240 },
    inner: { x: 500, y: 100, w: 520, h: 560 },
    glass: { x: 1100, y: 180, w: 320, h: 300 },
    dial: { x: 1100, y: 540, w: 320, h: 200 },
    back: { x: 20, y: 700, w: 200, h: 180 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = NIGHT_SHAPES;
const stay = (states: readonly string[]): Record<string, string> => Object.fromEntries(states.map((st) => [st, st]));
const loop = (states: readonly string[]): Record<string, string> => Object.fromEntries(states.map((st, i) => [st, states[(i + 1) % states.length] as string]));
const has = (obj: string, ...states: string[]): Cond => ({ any: states.map((is) => ({ obj, is })) });

const FAN = ['top', 'falling', 'open', 'rising'] as const;
const LENS = ['floor', 'rolling', 'grate', 'taken'] as const;
const CRAWLER = ['mouth', 'in-fan', 'past', 'pushed'] as const;

/** The vent duct that night: hold the fan at its gap to get past; the cap has dropped by then — rewind it. */
export const NIGHT_DUCT: TimeRoom = {
  id: 'night-duct',
  scene: 'night-duct',
  // What the checker proves (P15): neither hold alone (the cap drops first) nor rewind alone (the fan) will do.
  needs: { powers: 2 },
  objects: [
    // The fan, a beat ahead of the run's cooling: one gap among its blades. Marked for hold only.
    { id: 'night-fan', hs: 'fan', states: FAN, next: loop(FAN), holdable: true },
    // A small brass thing on the duct floor beyond the fan; the draught rolls it to the floor grate. Marked for rewind.
    { id: 'lens', hs: 'lens', states: LENS, next: { floor: 'rolling', rolling: 'grate', grate: 'grate', taken: 'taken' }, rewindable: true },
    // You (not marked).
    { id: 'night-crawler', hs: 'crawl', states: CRAWLER, next: stay(CRAWLER) }
  ],
  // Halfway through a fan that turns, its draught pushes you back (harmless).
  rules: [{ when: { all: [{ obj: 'night-crawler', is: 'in-fan' }, { not: { obj: 'night-fan', is: 'open' } }] }, then: [{ obj: 'night-crawler', to: 'pushed' }] }],
  stages: [{ goal: { obj: 'lens', is: 'taken' }, solved: [{ give: 'cap' }, { learn: 'second-tuner' }, { go: 'night-ring' }] }]
};

const SHUTTER = ['open', 'lowering', 'low', 'shut'] as const;
const FROST = ['iced', 'thawing', 'clear'] as const;

/** The shear lab that night: slow the heat shutter, hasten the frost off the cover, take the spare key, duck out. */
export const NIGHT_LAB: TimeRoom = {
  id: 'night-lab',
  scene: 'night-lab',
  // What the checker proves (P15/P16): slow and hasten, both at once.
  needs: { powers: 2, capacity: 2 },
  objects: [
    // The frost on the bench's glass cover: on its own it would take hours to thaw (rest states). Marked for slow and hasten.
    { id: 'frost', hs: 'cover', states: FROST, next: { iced: 'thawing', thawing: 'clear', clear: 'clear' }, every: 8, rest: ['iced', 'thawing'], scalable: true },
    // The run's heat shutter over the doorway, coming down from the moment you step in. Marked for slow and hasten.
    { id: 'night-shutter', hs: 'shutter', states: SHUTTER, next: { open: 'lowering', lowering: 'low', low: 'shut', shut: 'shut' }, scalable: true },
    // The spare key under the cover (not marked).
    { id: 'spare-key', hs: 'key', states: ['covered', 'bared', 'carried'], next: stay(['covered', 'bared', 'carried']) },
    // You (not marked).
    { id: 'lab-you', hs: 'doorway', states: ['inside', 'out'], next: stay(['inside', 'out']) }
  ],
  stages: [
    {
      goal: { obj: 'lab-you', is: 'out' },
      failure: { all: [{ obj: 'night-shutter', is: 'shut' }, { obj: 'lab-you', is: 'inside' }] },
      solved: [{ give: 'spare' }, { learn: 'spare-key' }, { go: 'night-ring' }]
    }
  ]
};

const INNER = ['aligned', 'away'] as const;
const VENT = ['still', 'filling', 'puff'] as const;
const GLASS = ['frosted', 'misted', 'thin', 'thinner', 'clear'] as const;
const clearing: Cond = has('glass', 'misted', 'thin', 'thinner');

/**
 * Inside the rig: hold the inner ring at its gap, slow the coolant vent, hasten the frost off the sight glass — three
 * effects at once — and watch the interlock through the cleared glass at setting 6.
 *
 * Why two effects never do (P16 proves it): the glass needs four hastened beats in a row (it rests otherwise). During
 * them the inner ring must stay at its gap (off the gap the half-cleared glass frosts again; the gap lines up every
 * other beat) — only hold does that; and the vent puffs every third beat at normal speed (and at hastened speed too, at the
 * end of every beat: four steps of a three-step cycle), so four beats in a row always contain a puff before the glass is
 * clear — only slow (a puff every sixth beat, lasting two) leaves room. Hold the ring, slow the vent, hasten the glass.
 */
export const NIGHT_RIG: TimeRoom = {
  id: 'night-rig',
  scene: 'night-rig',
  // What the checker proves (P15/P16): three distinct powers, three effects at once.
  needs: { powers: 3, capacity: 3 },
  realtime: true,
  objects: [
    // The sight glass of the interlock housing, frosted by the coolant: it clears only hastened. Marked for slow and hasten.
    { id: 'glass', hs: 'glass', states: GLASS, next: { frosted: 'misted', misted: 'thin', thin: 'thinner', thinner: 'clear', clear: 'clear' }, every: 8, rest: ['frosted', 'misted', 'thin', 'thinner'], scalable: true },
    // The rig's inner ring turns; its gap lines up with the hatch every other beat. Marked for hold only.
    { id: 'inner', hs: 'inner', states: INNER, next: loop(INNER), holdable: true },
    // The coolant vent breathes every third beat. Marked for slow and hasten.
    { id: 'vent', hs: 'vent', states: VENT, next: loop(VENT), scalable: true }
  ],
  rules: [
    // A puff of coolant frosts a glass that is not yet clear; so does the cold whenever the gap turns away.
    { when: { all: [clearing, { any: [{ obj: 'vent', is: 'puff' }, { not: { obj: 'inner', is: 'aligned' } }] }] }, then: [{ obj: 'glass', to: 'frosted' }] }
  ],
  stages: [
    {
      goal: { obj: 'glass', is: 'clear' },
      solved: [{ learn: 'marked-switch' }, { set: 'night-seen', to: 1 }, { travelEra: 'founding', at: 'found-spine' }]
    }
  ]
};

export const NIGHT_SCENES: readonly Scene[] = [
  {
    id: 'night-bay',
    region: 'night',
    era: 'calibration',
    location: 'bay',
    onEnter: [{ when: { not: { visited: 'night-duct' } } }, {}],
    hotspots: [
      { id: 'console', shape: S['night-bay'].console, on: { talk: [{ then: [{ dialogue: 'ilo-night' }] }] } },
      { id: 'chief', shape: S['night-bay'].chief, on: { talk: [{ then: [{ dialogue: 'chief' }] }] } },
      {
        id: 'rig',
        shape: S['night-bay'].rig,
        on: {
          // The rig's base carries stones of the circle on the hill (the anchor tuned to it, T7).
          examine: [{ when: { link: 'night-anchor' } }],
          use: [{ when: { all: [{ flag: 'rig-open' }, { link: 'night-anchor' }] }, then: [{ go: 'night-rig' }] }, {}]
        }
      },
      { id: 'log', shape: S['night-bay'].log, on: { examine: [{ then: [{ learn: 'night-clock' }] }] } },
      { id: 'interlock', shape: S['night-bay'].interlock, on: { examine: [{}] } },
      { id: 'locker', shape: S['night-bay'].locker, on: { use: [{}] } },
      { id: 'door', shape: S['night-bay'].door, on: { use: [{}] } },
      {
        id: 'grille',
        shape: S['night-bay'].grille,
        // Followed once you know the recording misses something (this also keeps the rooms' entry contexts few).
        on: { use: [{ when: { room: 'night-duct' } }, { when: { knows: 'beat-early' }, then: [{ go: 'night-duct' }] }, {}] }
      }
    ]
  },
  {
    id: 'night-duct',
    region: 'night',
    // The description follows what changes here (checker rule P18).
    desc: [{ when: { any: [{ obj: 'lens', is: 'floor' }, { obj: 'lens', is: 'rolling' }] } }, {}],
    era: 'calibration',
    location: 'duct',
    // Chapters are one way and a solved room stays behind: no map travel into or out of a room scene.
    map: false,
    hotspots: [
      { id: 'back', shape: S['night-duct'].back, on: { use: [{ then: [{ go: 'night-bay' }] }] } },
      { id: 'fan', shape: S['night-duct'].fan },
      {
        id: 'lens',
        shape: S['night-duct'].lens,
        on: {
          take: [
            { when: { all: [{ obj: 'night-crawler', is: 'past' }, has('lens', 'floor', 'rolling')] }, then: [{ obj: 'lens', to: 'taken' }] },
            { when: { obj: 'lens', is: 'grate' } },
            {}
          ]
        }
      },
      {
        id: 'crawl',
        shape: S['night-duct'].crawl,
        // The way on, right in every state; where you are shows in the room (checker rule P17).
        timeless: true,
        on: {
          use: [
            { when: { all: [has('night-crawler', 'mouth', 'pushed'), { obj: 'night-fan', is: 'open' }] }, then: [{ obj: 'night-crawler', to: 'in-fan' }] },
            { when: { obj: 'night-crawler', is: 'in-fan' }, then: [{ obj: 'night-crawler', to: 'past' }] },
            { when: has('night-crawler', 'mouth', 'pushed') },
            {}
          ]
        }
      }
    ]
  },
  {
    id: 'night-ring',
    region: 'night',
    era: 'calibration',
    location: 'ring',
    onEnter: [{ when: { not: { room: 'night-lab' } } }, {}],
    hotspots: [
      { id: 'window', shape: S['night-ring'].window, on: { examine: [{}] } },
      { id: 'jacket', shape: S['night-ring'].jacket, on: { examine: [{}] } },
      { id: 'lab-door', shape: S['night-ring']['lab-door'], on: { use: [{ when: { room: 'night-lab' } }, { then: [{ go: 'night-lab' }] }] } }
    ]
  },
  {
    id: 'night-lab',
    region: 'night',
    // The description follows what changes here (checker rule P18).
    desc: [{ when: { obj: 'spare-key', is: 'covered' } }, { when: { obj: 'spare-key', is: 'bared' } }, {}],
    era: 'calibration',
    location: 'lab',
    map: false,
    hotspots: [
      {
        id: 'cover',
        shape: S['night-lab'].cover,
        on: {
          examine: [{ when: { obj: 'spare-key', is: 'covered' } }, {}],
          use: [
            { when: { all: [{ obj: 'frost', is: 'clear' }, { obj: 'spare-key', is: 'covered' }] }, then: [{ obj: 'spare-key', to: 'bared' }] },
            { when: { obj: 'spare-key', is: 'covered' } },
            {}
          ]
        }
      },
      {
        id: 'key',
        shape: S['night-lab'].key,
        on: {
          examine: [{ when: { obj: 'spare-key', is: 'covered' } }, { when: { obj: 'spare-key', is: 'bared' } }, {}],
          take: [{ when: { obj: 'spare-key', is: 'bared' }, then: [{ obj: 'spare-key', to: 'carried' }] }, { when: { obj: 'spare-key', is: 'covered' } }, {}]
        }
      },
      { id: 'core', shape: S['night-lab'].core, on: { examine: [{}] } },
      { id: 'shutter', shape: S['night-lab'].shutter },
      {
        id: 'doorway',
        shape: S['night-lab'].doorway,
        on: {
          use: [
            { when: { all: [{ obj: 'spare-key', is: 'carried' }, { not: { obj: 'night-shutter', is: 'shut' } }] }, then: [{ obj: 'lab-you', to: 'out' }] },
            { when: { obj: 'night-shutter', is: 'shut' } },
            {}
          ]
        }
      }
    ]
  },
  {
    id: 'night-rig',
    region: 'night',
    era: 'calibration',
    location: 'rig',
    map: false,
    hotspots: [
      { id: 'vent', shape: S['night-rig'].vent },
      { id: 'inner', shape: S['night-rig'].inner },
      { id: 'glass', shape: S['night-rig'].glass },
      { id: 'dial', shape: S['night-rig'].dial, on: { examine: [{}] } },
      { id: 'back', shape: S['night-rig'].back, on: { use: [{ then: [{ go: 'night-bay' }] }] } }
    ]
  }
];

/** Ilo, that night: the station's caretaker system, at the bay's console (it has never met you). */
export const ILO_NIGHT: Dialogue = {
  id: 'ilo-night',
  nodes: [
    {
      id: 'hello',
      options: [
        { id: 'who', next: 'who' },
        { id: 'clock', when: { knows: 'night-clock' }, next: 'clock' },
        { id: 'bye', next: null }
      ]
    },
    { id: 'who', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
    { id: 'clock', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
  ]
};

/** The chief, leading the run (a spoken dialogue). Told what the deviations mean (P2), she opens the rig. */
export const CHIEF: Dialogue = {
  id: 'chief',
  nodes: [
    {
      id: 'hello',
      options: [
        { id: 'who', next: 'who' },
        { id: 'run', next: 'run' },
        {
          id: 'layer',
          when: { all: [{ knows: 'second-tuner' }, { has: 'cap' }, { has: 'spare' }, { not: { flag: 'rig-open' } }] },
          next: 'layer',
          then: [{ take: 'spare' }, { set: 'rig-open', to: 1 }]
        },
        { id: 'bye', next: null }
      ]
    },
    { id: 'who', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
    { id: 'run', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
    { id: 'layer', options: [{ id: 'bye', next: null }] }
  ]
};

export const NIGHT_GOALS: readonly Goal[] = [
  { id: 'night-compare', active: { visited: 'night-bay' }, done: { knows: 'beat-early' } },
  { id: 'night-follow', active: { knows: 'beat-early' }, done: { room: 'night-duct' } },
  { id: 'search-lab', active: { room: 'night-duct' }, done: { room: 'night-lab' } },
  { id: 'tell-chief', active: { room: 'night-lab' }, done: { flag: 'rig-open' } },
  { id: 'watch-interlock', active: { flag: 'rig-open' }, done: { flag: 'night-seen' } }
];
