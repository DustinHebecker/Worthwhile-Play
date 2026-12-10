import type { Cond, Dialogue, Goal, Scene, Shape, TimeRoom } from '@wp/adventure-engine';

/**
 * Adventure B, chapter 7 (docs/design/adventures.md § 10.2): *the harbour, decades later*, era `harbour-late` (after the
 * harbour town of chapter 3, before the founding), region `harbour-late`.
 *
 * When the wedges lock at the ninth pylon (end of chapter 6), the fold carries the technician back to the harbour town,
 * decades after the brig first crossed the bar. The places of chapter 3 are revisited as scenes of the same locations
 * in this era, changed and with new elements: the crane yard is a shipwrights' yard with an iron slewing crane, the lock
 * has a dry dock beside it, and under the harbour wall lies the old brig. She came home in last night's gale — old and
 * patched, the same brig (link `brig-returns`: she exists to return only because she sailed) — and struck the rocks at
 * the wall's foot. The harbour master now is the boy who served the signal gun that day.
 *
 * - **Quay** (`late-quay`, hub): the harbour master (a spoken dialogue): who he is; the brig — her log lies in the stern
 *   locker, the flood will drown it, and she is not to be broken: she must come off whole and lie in the dock (clue
 *   `stern-locker`). **Deduction**: the stern locker + what rewind does (chapter 2's clue `rewind-rule`) ⇒ let the years
 *   split the stern open, take the log, rewind the stern whole: what you carry is never pulled back (`mend-plan`). Told
 *   to him (P2), he lets you down to the brig. With the log in hand, he reads it with you: it has a line the station's
 *   copy lacks — "a second stranger came one tide earlier, with a worn device" (clue `second-line`).
 * - **Below the wall** (`late-wall`, time room, real time, **hasten + slow at once, then rewind**, `needs: { powers: 3,
 *   capacity: 2 }`): the stern's old timbers change only while hastened through the years (every stage rests) — rotting,
 *   then split, the locker open; hastened one beat further they fall apart and the log goes into the sea. The flood
 *   creeps up into the stern and soaks the log in three beats; slowed, it gives the time to prise the log loose and take
 *   it. Then rewind the stern to whole: the log in your arms stays (rule T4). New: destruction as the means and
 *   restoration after — the rewind repairs a break you made on purpose, and the thing taken out is not pulled back in.
 *   Solving gives the log and sets the harbour-late fact `log-saved`; the link `log-kept` carries it to the station's
 *   present (read by nothing yet: the archive copy's missing line, for chapter 9).
 * - **Shipwrights' yard** (`late-yard`, time room, **slow, then hold**, `needs: { powers: 2 }`): the slewing crane's
 *   governor is broken and its jib slews round on its own, two headings with every move — always past the lighter that
 *   will carry the keel block to the dock, never over it at the end of a beat (the lighter lies at an odd heading; hasten
 *   runs eight headings a beat, which is two again). Slowed, it turns one heading a beat and stops over the lighter; then
 *   release the slow and hold it there for the two turns of the winch. New: slow used to *land on* a state the normal
 *   pace skips, not to buy time.
 * - **Lock and dry dock** (`late-lock`, time room, **hold + rewind**, `needs: { powers: 2 }`): the brig, warped to the
 *   lock on the morning's low water, lies on the mud outside the dock and settles deeper with every beat; held, she
 *   stops settling. The flood lifts her, and at high water the capstan heaves her over the sill into the dock — but the
 *   ebb would carry her straight back out (the harmless failure). Rewind the tide to low water: the dock drains back,
 *   and she settles on the keel blocks, still inside. New: rewind the cause, keep the effect — the object you rewind is
 *   not the one you need moved, and going back takes a path that going on does not.
 *   Solving sets the harbour-late fact `brig-home` and ends the chapter: the green hill shimmers like a fold, and the
 *   fold carries the technician back to it, generations after the stone was raised (chapter 8, story travel).
 *
 * Forward causality (T7): the harbour-late era lies before the founding, so nothing here reads the founding, the
 * calibration night or the station now; it reads `brig-sailed` (link `brig-returns`), the harbour's sight of the circle
 * (link `circle-whole`) and what the technician knows (clues and items).
 */

/** Hotspot shapes in scene units (1600 × 900); the art draws its objects at the same places. */
export const HARBOUR_LATE_SHAPES = {
  'late-quay': {
    hill: { x: 60, y: 40, w: 440, h: 200 },
    master: { x: 700, y: 380, w: 200, h: 380 },
    brig: { x: 1180, y: 300, w: 400, h: 220 },
    'yard-path': { x: 20, y: 660, w: 280, h: 220 },
    'lock-path': { x: 1060, y: 600, w: 300, h: 200 },
    'wall-path': { x: 1260, y: 60, w: 320, h: 220 }
  },
  'late-wall': {
    stern: { x: 560, y: 260, w: 520, h: 360 },
    locker: { x: 660, y: 640, w: 300, h: 150 },
    water: { x: 1120, y: 560, w: 460, h: 300 },
    steps: { x: 20, y: 700, w: 220, h: 180 }
  },
  'late-yard': {
    jib: { x: 420, y: 40, w: 760, h: 300 },
    winch: { x: 680, y: 420, w: 240, h: 260 },
    lighter: { x: 1100, y: 600, w: 460, h: 200 },
    out: { x: 20, y: 680, w: 200, h: 190 }
  },
  'late-lock': {
    brig: { x: 900, y: 200, w: 560, h: 360 },
    sea: { x: 1100, y: 600, w: 480, h: 260 },
    dock: { x: 240, y: 420, w: 560, h: 340 },
    capstan: { x: 300, y: 260, w: 220, h: 150 },
    out: { x: 20, y: 700, w: 200, h: 170 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = HARBOUR_LATE_SHAPES;
const stay = (states: readonly string[]): Record<string, string> => Object.fromEntries(states.map((st) => [st, st]));
const loop = (states: readonly string[]): Record<string, string> => Object.fromEntries(states.map((st, i) => [st, states[(i + 1) % states.length] as string]));
const got = (item: string): Cond => ({ any: [{ has: item }, { used: item }] });

const STERN = ['whole', 'rotting', 'split', 'broken'] as const;
const FLOOD = ['dry', 'creeping', 'rising', 'locker', 'over'] as const;
const LOG_BOX = ['shut', 'loose', 'carried', 'soaked', 'lost'] as const;
const box = (...states: string[]): Cond => ({ any: states.map((is) => ({ obj: 'log-box', is })) });

/**
 * Below the harbour wall: hasten the stern's timbers until they split, slow the creeping flood meanwhile, prise the log
 * out and take it, then rewind the stern whole (the log in your arms stays, rule T4).
 *
 * Why three powers, two at once (P15/P16): the stern moves only while hastened (two beats to split, a third beat hastened
 * breaks it); prising the log loose and taking it are two more actions. The flood reaches the locker at
 * the end of the third beat at normal speed, so the log is soaked before it is out — unless the flood is slowed by the
 * time the stern splits, which needs the slow and the hasten together in the second beat. The goal wants the stern
 * whole again, and only rewind brings a split stern back.
 */
export const LATE_WALL: TimeRoom = {
  id: 'late-wall',
  scene: 'late-wall',
  needs: { powers: 3, capacity: 2 },
  realtime: true,
  objects: [
    // The old stern timbers: years go by only while hastened (every state rests), one stage a hastened beat. Marked for
    // slow, hasten and rewind. (Resting stages keep its remembered positions few: one per stage.)
    { id: 'stern', hs: 'stern', states: STERN, next: { whole: 'rotting', rotting: 'split', split: 'broken', broken: 'broken' }, every: 8, rest: ['whole', 'rotting', 'split'], scalable: true, rewindable: true },
    // The flood, creeping into the stern: one stage a beat. Marked for slow and hasten (nothing holds the sea).
    { id: 'flood', hs: 'water', states: FLOOD, next: { dry: 'creeping', creeping: 'rising', rising: 'locker', locker: 'over', over: 'over' }, scalable: true },
    // The log in its oilcloth, in the stern locker (not marked).
    { id: 'log-box', hs: 'locker', states: LOG_BOX, next: stay(LOG_BOX) }
  ],
  rules: [
    // The water reaches the locker before the log is out: it soaks through.
    { when: { all: [box('shut', 'loose'), { any: [{ obj: 'flood', is: 'locker' }, { obj: 'flood', is: 'over' }] }] }, then: [{ obj: 'log-box', to: 'soaked' }] },
    // The stern falls apart with the log still in it: the log drops into the sea among the rocks.
    { when: { all: [box('shut', 'loose'), { obj: 'stern', is: 'broken' }] }, then: [{ obj: 'log-box', to: 'lost' }] }
  ],
  stages: [
    {
      goal: { all: [{ obj: 'log-box', is: 'carried' }, { obj: 'stern', is: 'whole' }] },
      failure: box('soaked', 'lost'),
      solved: [{ give: 'log' }, { set: 'log-saved', to: 1 }, { go: 'late-quay' }]
    }
  ]
};

/** The jib's headings, in the order it slews: the lighter lies at an odd heading (index 3). */
const JIB = ['sheds', 'stacks', 'slip', 'lighter', 'gate', 'basin'] as const;
const BLOCK = ['hanging', 'lowered', 'landed'] as const;
const overLighter: Cond = { obj: 'jib', is: 'lighter' };

/**
 * The shipwrights' yard: the crane's jib slews round on its own, two headings a beat (`every: 1`); hastened, eight —
 * two again in a round of six. So at the end of a beat it is never over the lighter (an odd heading) unless it has been
 * slowed. Slow it until it stops over the lighter, then release the slow and hold it there for two turns of the winch.
 *
 * Why both powers (P15): hold alone (or with hasten) only ever finds the jib at an even heading; slow alone finds it over
 * the lighter for one beat, but lowering the block and setting it down are two actions, and the jib moves on between.
 */
export const LATE_YARD: TimeRoom = {
  id: 'late-yard',
  scene: 'late-yard',
  needs: { powers: 2 },
  objects: [
    // The slewing jib, its governor broken. Marked for hold, slow and hasten.
    { id: 'jib', hs: 'jib', states: JIB, next: loop(JIB), every: 1, holdable: true, scalable: true },
    // The keel block on the crane's hook (not marked).
    { id: 'block', hs: 'winch', states: BLOCK, next: stay(BLOCK) }
  ],
  rules: [
    // A half-lowered block swung away from the lighter: the shipwrights haul it back up (harmless).
    { when: { all: [{ obj: 'block', is: 'lowered' }, { not: overLighter }] }, then: [{ obj: 'block', to: 'hanging' }] }
  ],
  stages: [{ goal: { obj: 'block', is: 'landed' }, solved: [{ go: 'late-quay' }] }]
};

const LATE_TIDE = ['low', 'flooding', 'high', 'ebbing', 'ebbed'] as const;
const OLD_BRIG = ['mud', 'settling', 'sunk', 'afloat', 'docked', 'blocks', 'stranded'] as const;
const brigIs = (...states: string[]): Cond => ({ any: states.map((is) => ({ obj: 'old-brig', is })) });

/**
 * The lock and its dry dock: hold the brig so she stops settling into the mud, let the flood lift her, heave her over the
 * sill into the dock at high water, then rewind the tide to low water — the dock drains, and she settles on the blocks.
 *
 * Why both powers (P15): without the hold she has sunk too deep in the mud before high water (two beats against four);
 * the tide is marked for rewind only, so it cannot be held at high water, and going on, the ebb carries her back out over
 * the sill (the harmless failure). Only taking the flood back leaves her in the dock.
 */
export const LATE_LOCK: TimeRoom = {
  id: 'late-lock',
  scene: 'late-lock',
  needs: { powers: 2 },
  objects: [
    // The brig on the mud outside the dock, settling; in the dock she floats or rests on the blocks. Marked for hold only.
    { id: 'old-brig', hs: 'brig', states: OLD_BRIG, next: { mud: 'settling', settling: 'sunk', sunk: 'sunk', afloat: 'afloat', docked: 'docked', blocks: 'blocks', stranded: 'stranded' }, holdable: true },
    // The tide outside the lock, coming in: two beats a stage. Marked for rewind only.
    { id: 'late-tide', hs: 'sea', states: LATE_TIDE, next: { low: 'flooding', flooding: 'high', high: 'ebbing', ebbing: 'ebbed', ebbed: 'ebbed' }, every: 4, rewindable: true }
  ],
  rules: [
    // High water lifts her off the mud, if she has not settled too deep.
    { when: { all: [{ obj: 'late-tide', is: 'high' }, brigIs('mud', 'settling')] }, then: [{ obj: 'old-brig', to: 'afloat' }] },
    // Off high water, a floating brig outside the dock grounds on the mud again (held, she settles no further).
    { when: { all: [{ any: [{ obj: 'late-tide', is: 'low' }, { obj: 'late-tide', is: 'flooding' }] }, brigIs('afloat')] }, then: [{ obj: 'old-brig', to: 'mud' }] },
    // The ebb carries a floating brig back out over the sill, onto the mud: the harmless failure.
    { when: { all: [{ any: [{ obj: 'late-tide', is: 'ebbing' }, { obj: 'late-tide', is: 'ebbed' }] }, brigIs('afloat', 'docked')] }, then: [{ obj: 'old-brig', to: 'stranded' }] },
    // Low water in the dock with her inside: she settles on the keel blocks.
    { when: { all: [{ obj: 'late-tide', is: 'low' }, brigIs('docked')] }, then: [{ obj: 'old-brig', to: 'blocks' }] }
  ],
  stages: [
    {
      goal: { obj: 'old-brig', is: 'blocks' },
      failure: brigIs('sunk', 'stranded'),
      // The chapter turn: the green hill shimmers like a fold, and the fold carries the technician back to it, generations
      // after the stone was raised (chapter 8).
      solved: [{ set: 'brig-home', to: 1 }, { travelEra: 'bronze-late', at: 'hill-late' }]
    }
  ]
};

export const HARBOUR_LATE_SCENES: readonly Scene[] = [
  {
    id: 'late-quay',
    region: 'harbour-late',
    era: 'harbour-late',
    location: 'quay',
    onEnter: [{ when: { not: { visited: 'late-wall' } } }, { when: { not: { room: 'late-wall' } } }, { when: { not: { room: 'late-yard' } } }, {}],
    hotspots: [
      // The circle on the hill still stands (the harbour's sight of chapter 3, T7).
      { id: 'hill', shape: S['late-quay'].hill, on: { examine: [{ when: { link: 'circle-whole' } }] } },
      { id: 'master', shape: S['late-quay'].master, on: { talk: [{ then: [{ dialogue: 'successor' }] }] }, items: { cap: [{}] } },
      // She came home only because she once sailed (link brig-returns).
      { id: 'brig', shape: S['late-quay'].brig, on: { examine: [{ when: { link: 'brig-returns' } }] } },
      {
        id: 'wall-path',
        shape: S['late-quay']['wall-path'],
        on: { use: [{ when: { room: 'late-wall' } }, { when: { flag: 'wall-ready' }, then: [{ go: 'late-wall' }] }, {}] }
      },
      {
        id: 'yard-path',
        shape: S['late-quay']['yard-path'],
        on: { use: [{ when: { room: 'late-yard' } }, { when: { knows: 'second-line' }, then: [{ go: 'late-yard' }] }, {}] }
      },
      {
        id: 'lock-path',
        shape: S['late-quay']['lock-path'],
        on: { use: [{ when: { room: 'late-yard' }, then: [{ go: 'late-lock' }] }, {}] }
      }
    ]
  },
  {
    id: 'late-wall',
    region: 'harbour-late',
    // Its description names nothing that changes here (checker rule P18).
    timeless: true,
    era: 'harbour-late',
    location: 'wall',
    // Chapters are one way and a solved room stays behind: no map travel into or out of a room scene.
    map: false,
    hotspots: [
      { id: 'stern', shape: S['late-wall'].stern },
      { id: 'water', shape: S['late-wall'].water },
      {
        id: 'locker',
        shape: S['late-wall'].locker,
        on: {
          examine: [{ when: { not: box('carried', 'lost') } }, {}],
          use: [{ when: { all: [{ obj: 'log-box', is: 'shut' }, { obj: 'stern', is: 'split' }] }, then: [{ obj: 'log-box', to: 'loose' }] }, { when: { obj: 'log-box', is: 'shut' } }, {}],
          take: [{ when: { obj: 'log-box', is: 'loose' }, then: [{ obj: 'log-box', to: 'carried' }] }, { when: { obj: 'log-box', is: 'shut' } }, {}]
        }
      },
      { id: 'steps', shape: S['late-wall'].steps, on: { use: [{ then: [{ go: 'late-quay' }] }] } }
    ]
  },
  {
    id: 'late-yard',
    region: 'harbour-late',
    // The description follows what changes here (checker rule P18).
    desc: [{ when: { obj: 'block', is: 'hanging' } }, {}],
    era: 'harbour-late',
    location: 'yard',
    map: false,
    hotspots: [
      { id: 'jib', shape: S['late-yard'].jib },
      {
        id: 'winch',
        shape: S['late-yard'].winch,
        // What the winch does, right in every state (checker rule P17).
        timeless: true,
        on: {
          use: [
            { when: { all: [{ obj: 'block', is: 'hanging' }, overLighter] }, then: [{ obj: 'block', to: 'lowered' }] },
            { when: { all: [{ obj: 'block', is: 'lowered' }, overLighter] }, then: [{ obj: 'block', to: 'landed' }] },
            {}
          ]
        }
      },
      { id: 'lighter', shape: S['late-yard'].lighter },
      { id: 'out', shape: S['late-yard'].out, on: { use: [{ then: [{ go: 'late-quay' }] }] } }
    ]
  },
  {
    id: 'late-lock',
    region: 'harbour-late',
    // The description follows what changes here (checker rule P18).
    desc: [{ when: { all: [{ not: { flag: 'brig-home' } }, { not: { any: [{ obj: 'old-brig', is: 'docked' }, { obj: 'old-brig', is: 'blocks' }] } }] } }, {}],
    era: 'harbour-late',
    location: 'lock',
    map: false,
    hotspots: [
      { id: 'brig', shape: S['late-lock'].brig },
      { id: 'sea', shape: S['late-lock'].sea },
      { id: 'dock', shape: S['late-lock'].dock },
      {
        id: 'capstan',
        shape: S['late-lock'].capstan,
        // What the capstan does, right in every state (checker rule P17).
        timeless: true,
        on: { use: [{ when: brigIs('afloat'), then: [{ obj: 'old-brig', to: 'docked' }] }, { when: brigIs('docked', 'blocks') }, {}] }
      },
      { id: 'out', shape: S['late-lock'].out, on: { use: [{ then: [{ go: 'late-quay' }] }] } }
    ]
  }
];

/** The harbour master, decades later: the boy who served the signal gun the day the brig first crossed the bar. */
export const SUCCESSOR: Dialogue = {
  id: 'successor',
  nodes: [
    {
      id: 'hello',
      options: [
        { id: 'who', next: 'who' },
        { id: 'brig', when: { link: 'brig-returns' }, next: 'brig', then: [{ learn: 'stern-locker' }] },
        // P2: the deduced way to take the log without breaking her becomes a topic.
        { id: 'mend', when: { all: [{ knows: 'mend-plan' }, { not: { flag: 'wall-ready' } }] }, next: 'mend', then: [{ set: 'wall-ready', to: 1 }] },
        { id: 'log', when: { has: 'log' }, next: 'log', then: [{ take: 'log' }, { learn: 'second-line' }] },
        { id: 'bye', next: null }
      ]
    },
    { id: 'who', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
    { id: 'brig', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
    { id: 'mend', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
    { id: 'log', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
  ]
};

export const HARBOUR_LATE_GOALS: readonly Goal[] = [
  { id: 'late-ask', active: { visited: 'late-quay' }, done: { knows: 'stern-locker' } },
  { id: 'late-plan', active: { knows: 'stern-locker' }, done: { flag: 'wall-ready' } },
  { id: 'save-log', active: { flag: 'wall-ready' }, done: { room: 'late-wall' } },
  { id: 'read-log', active: got('log'), done: { knows: 'second-line' } },
  { id: 'set-block', active: { knows: 'second-line' }, done: { room: 'late-yard' } },
  { id: 'dock-brig', active: { room: 'late-yard' }, done: { flag: 'brig-home' } }
];
