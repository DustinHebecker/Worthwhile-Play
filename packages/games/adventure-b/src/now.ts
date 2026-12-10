import type { Cond, Dialogue, Goal, Scene, Shape, TimeRoom } from '@wp/adventure-engine';

/**
 * Adventure B, chapter 4 (docs/design/adventures.md § 10.2): *the station now, changed by what you did*, era `now`.
 *
 * When the brig crosses the bar (end of chapter 3), the fold carries the technician forward to the station's
 * calibration bay — the room of chapter 1, now changed (forward causality, T7). Every light burns steady; the bulkhead
 * that was jammed opens, because the spine beyond has been steady ever since the founders tuned the station's anchor to
 * the stone circle on the hill (derived link `circle-stands`: the stone raised in chapter 2); the calibration log reaches
 * back further, to the station's founding charter, which quotes the log of the brig that crossed the bar (derived link
 * `brig-log`: the brig sailed in chapter 3). The chapter-1 scenes are reused (the bay with new rules behind links and
 * flags); the new places form region `spine`: one hub and three time rooms, one way like chapters 2–3.
 *
 * - **Spine** (`spine`, hub): the anchor ring — nine pylons copied from the hill circle; set into the ninth, a core of the
 *   youngest stone, the one you raised (its service port opens once the lift's cage is braked and no longer draws on the
 *   anchor). Ilo tells the way to the shear core, whose recorder holds the night of the failed calibration. **Deduction**: the founding charter (bay log) + the anchor's stone ⇒ the tuner opens its seals at the
 *   circle's shear; hold it to the ninth pylon. Doing so grants **capacity 3** (the story's third slot).
 * - **Stores** (`stores`, time room, **hold + slow**, capacity 2 needed): the sorting belt carries the last resin
 *   canister past the hoist towards the recycler's hopper. The hook has to be lowered and latched while the canister is
 *   under it (two actions; it stays one beat at normal speed), and the hoist trolley shuttles along its rail: hold the
 *   trolley over the belt and slow the canister, both at once (with one effect it cannot be done: tested by exhaustive
 *   search). The canister in the hopper is the harmless failure.
 * - **Core lift** (`lift`, time room, **hold or rewind + hasten**): the cage's brake failed in the fold; it sinks away
 *   from the landing. Pour the resin into the brake shoe while the cage is level, hasten the resin until it is hard
 *   (rest states: it would take hours), and keep the cage level meanwhile — hold it, or rewind it back up once the resin
 *   is hard. Hastened too long, the resin crumbles (rewind it back to hard). The sunk cage is the harmless failure.
 * - **Shear core** (`shear`, time room, real time, **hold + slow + hasten at once, capacity 3**): the recorder sits in
 *   the heart of the turning core ring, behind a port that lines up once per turn; getting through the port takes two
 *   moves and its hatch opens only for a charged recorder cell; the cell charges (only hastened, a rest process)
 *   from the anchor's line (`circle-stands`) through a contact on the ring and loses its charge whenever the port turns
 *   off the contact; the housing's shield lowers from the moment you step in. Hold the ring, slow the shield, hasten the
 *   cell — three effects at once — then crawl through. With two, the shield always shuts first (tested by exhaustive
 *   search). Solving sets the station fact `recorder-woken`.
 *
 * The chapter ends in the core: the recorder plays the night of the failed calibration, and the fold opens onto it —
 * the turn into chapter 5 (`night.ts`, era `calibration`).
 */

/** Hotspot shapes in scene units (1600 × 900); the art draws its objects at the same places. */
export const NOW_SHAPES = {
  spine: {
    bulkhead: { x: 20, y: 300, w: 200, h: 420 },
    'stores-door': { x: 260, y: 380, w: 210, h: 340 },
    anchor: { x: 560, y: 180, w: 480, h: 560 },
    case: { x: 1080, y: 520, w: 200, h: 220 },
    speaker: { x: 1120, y: 140, w: 150, h: 160 },
    'lift-door': { x: 1360, y: 260, w: 220, h: 480 }
  },
  stores: {
    trolley: { x: 300, y: 40, w: 760, h: 170 },
    hook: { x: 560, y: 220, w: 220, h: 250 },
    canister: { x: 200, y: 500, w: 1040, h: 220 },
    hopper: { x: 1270, y: 420, w: 310, h: 440 },
    out: { x: 20, y: 700, w: 200, h: 180 }
  },
  lift: {
    cage: { x: 560, y: 120, w: 440, h: 680 },
    rail: { x: 1040, y: 300, w: 200, h: 300 },
    shaft: { x: 1300, y: 120, w: 260, h: 520 },
    back: { x: 20, y: 700, w: 200, h: 180 }
  },
  shear: {
    shield: { x: 420, y: 40, w: 260, h: 560 },
    ring: { x: 880, y: 40, w: 600, h: 240 },
    port: { x: 720, y: 300, w: 220, h: 240 },
    cell: { x: 1000, y: 320, w: 220, h: 220 },
    back: { x: 20, y: 700, w: 200, h: 180 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const stay = (states: readonly string[]): Record<string, string> => Object.fromEntries(states.map((st) => [st, st]));
const loop = (states: readonly string[]): Record<string, string> => Object.fromEntries(states.map((st, i) => [st, states[(i + 1) % states.length] as string]));
const S = NOW_SHAPES;
/** Capacity 3, the story's third slot (granted at the anchor). */
export const THREE: Cond = { flag: 'capacity', gte: 3 };

const TROLLEY = ['over', 'leaving', 'away', 'returning'] as const;
const CANISTER = ['rack', 'belt', 'under', 'chute', 'hopper', 'hooked', 'lifted'] as const;

/** The stores: hold the hoist trolley over the belt and slow the canister, lower the hook, latch it, crank it up. */
export const STORES: TimeRoom = {
  id: 'stores',
  scene: 'stores',
  // What the checker proves (P15/P16): no way round with fewer distinct powers or less capacity.
  needs: { powers: 2, capacity: 2 },
  objects: [
    // The last canister of sealing resin, carried by the sorting belt towards the recycler. Marked for slow and hasten.
    {
      id: 'canister',
      hs: 'canister',
      states: CANISTER,
      next: { rack: 'belt', belt: 'under', under: 'chute', chute: 'hopper', hopper: 'hopper', hooked: 'hooked', lifted: 'lifted' },
      scalable: true
    },
    // The hook on its chain (not marked: you work it by hand).
    { id: 'hook', hs: 'hook', states: ['up', 'on'], next: stay(['up', 'on']) },
    // The hoist trolley shuttles along its rail, over the belt one beat in four. Marked for hold only.
    { id: 'trolley', hs: 'trolley', states: TROLLEY, next: loop(TROLLEY), holdable: true }
  ],
  rules: [
    // The canister moves on from under the hook, or the trolley moves off: the hook slips off its eye.
    {
      when: { all: [{ obj: 'hook', is: 'on' }, { any: [{ not: { obj: 'trolley', is: 'over' } }, { not: { any: [{ obj: 'canister', is: 'under' }, { obj: 'canister', is: 'hooked' }] } }] }] },
      then: [{ obj: 'hook', to: 'up' }]
    },
    // The trolley drags a hooked canister off the belt: it drops into the chute.
    { when: { all: [{ obj: 'canister', is: 'hooked' }, { not: { obj: 'trolley', is: 'over' } }] }, then: [{ obj: 'canister', to: 'chute' }, { obj: 'hook', to: 'up' }] }
  ],
  stages: [{ goal: { obj: 'canister', is: 'lifted' }, failure: { obj: 'canister', is: 'hopper' }, solved: [{ give: 'resin' }, { go: 'spine' }] }]
};

const CAGE = ['landing', 'sinking', 'foot', 'braked'] as const;
const RESIN = ['none', 'wet', 'tacky', 'hard', 'crumbled'] as const;

/** The core lift: pour the resin into the brake shoe while the cage is level, hasten it hard, keep the cage level. */
export const LIFT: TimeRoom = {
  id: 'lift',
  scene: 'lift',
  // What the checker proves (P15/P16): no way round with fewer distinct powers or less capacity.
  needs: { powers: 2 },
  objects: [
    // The brakeless cage sinks away from the landing. Marked for hold and rewind.
    { id: 'cage', hs: 'cage', states: CAGE, next: { landing: 'sinking', sinking: 'foot', foot: 'foot', braked: 'braked' }, holdable: true, rewindable: true },
    // Poured into the brake shoe, it would take hours to set (rest states): hastened, a stage per beat, and on past hard
    // until it crumbles. Marked for slow, hasten and rewind.
    { id: 'resin', hs: 'rail', states: RESIN, next: { none: 'none', wet: 'tacky', tacky: 'hard', hard: 'crumbled', crumbled: 'crumbled' }, every: 8, rest: ['wet', 'tacky', 'hard'], scalable: true, rewindable: true }
  ],
  // Hard resin in the shoe of a level cage: the brake holds.
  rules: [{ when: { all: [{ obj: 'cage', is: 'landing' }, { obj: 'resin', is: 'hard' }] }, then: [{ obj: 'cage', to: 'braked' }] }],
  stages: [{ goal: { obj: 'cage', is: 'braked' }, failure: { obj: 'cage', is: 'foot' }, solved: [{ take: 'resin' }, { go: 'spine' }] }]
};

const RING = ['aligned', 'turning', 'away', 'returning'] as const;
const CELL = ['flat', 'low', 'half', 'full'] as const;
const SHIELD = ['open', 'lowering', 'low', 'shut'] as const;
const TECH = ['gantry', 'port', 'through'] as const;
const aligned: Cond = { obj: 'port-ring', is: 'aligned' };

/** The shear core: hold the ring at the port, slow the shield, hasten the recorder's cell, crawl through (capacity 3). */
export const SHEAR: TimeRoom = {
  id: 'shear',
  scene: 'shear',
  // What the checker proves (P15/P16): no way round with fewer distinct powers or less capacity.
  needs: { powers: 3, capacity: 3 },
  realtime: true,
  objects: [
    // The recorder's cell charges from the anchor's line — only because the anchor is whole (the stone you raised) —
    // and only while hastened (rest states). Marked for slow and hasten.
    { id: 'cell', hs: 'cell', states: CELL, next: { flat: 'low', low: 'half', half: 'full', full: 'full' }, every: 8, rest: ['flat', 'low', 'half'], scalable: true, trigger: { link: 'circle-stands' } },
    // The core ring turns; its port lines up with the gantry (and the cell's contact) one beat in four. Marked for hold.
    { id: 'port-ring', hs: 'ring', states: RING, next: loop(RING), holdable: true },
    // The housing's shield lowers from the moment you step in: shut after four and a half beats. Marked for slow and hasten.
    { id: 'shield', hs: 'shield', states: SHIELD, next: { open: 'lowering', lowering: 'low', low: 'shut', shut: 'shut' }, every: 3, scalable: true },
    // You (not marked).
    { id: 'tech', hs: 'port', states: TECH, next: stay(TECH) }
  ],
  rules: [
    // Off the contact, the charge slips away.
    { when: { all: [{ not: aligned }, { any: [{ obj: 'cell', is: 'low' }, { obj: 'cell', is: 'half' }] }] }, then: [{ obj: 'cell', to: 'flat' }] },
    // Halfway through, a turning ring or the shield coming down pushes you back out onto the gantry (harmless).
    { when: { all: [{ obj: 'tech', is: 'port' }, { any: [{ not: aligned }, { obj: 'shield', is: 'shut' }] }] }, then: [{ obj: 'tech', to: 'gantry' }] }
  ],
  stages: [
    {
      goal: { obj: 'tech', is: 'through' },
      failure: { all: [{ obj: 'shield', is: 'shut' }, { not: { obj: 'tech', is: 'through' } }] },
      // The chapter turn: the recorder plays the night, and the fold opens onto it (story travel to an earlier era).
      solved: [{ set: 'recorder-woken', to: 1 }, { learn: 'night-record' }, { travelEra: 'calibration', at: 'night-bay' }]
    }
  ]
};

export const NOW_SCENES: readonly Scene[] = [
  {
    id: 'spine',
    region: 'spine',
    // Its description names nothing that changes here (checker rule P18).
    timeless: true,
    era: 'now',
    onEnter: [{ when: { not: { knows: 'core-way' } } }, {}],
    hotspots: [
      { id: 'bulkhead', shape: S.spine.bulkhead, on: { use: [{ then: [{ go: 'bay' }] }] } },
      {
        id: 'stores-door',
        shape: S.spine['stores-door'],
        on: { use: [{ when: { room: 'stores' } }, { when: { knows: 'core-way' }, then: [{ go: 'stores' }] }, {}] }
      },
      {
        id: 'anchor',
        shape: S.spine.anchor,
        // The examine texts read the circle and the lift; the third slot shows on the tuner (checker rule P17).
        timeless: true,
        // The anchor copies the circle the stone you raised made whole (forward causality, T7). The ninth pylon's service
        // port opens once the lift no longer draws on the anchor (its cage braked).
        on: { examine: [{ when: { all: [{ link: 'circle-stands' }, { room: 'lift' }] }, then: [{ learn: 'anchor-stone' }] }, { when: { link: 'circle-stands' } }] },
        items: {
          tuner: [
            { when: THREE },
            { when: { all: [{ knows: 'third-slot' }, { link: 'circle-stands' }] }, then: [{ set: 'capacity', to: 3 }] },
            {}
          ]
        }
      },
      // The brig's own logbook, the founders' relic (it exists because the brig crossed the bar).
      { id: 'case', shape: S.spine.case, on: { examine: [{ when: { link: 'brig-log' } }] } },
      { id: 'speaker', shape: S.spine.speaker, on: { talk: [{ then: [{ dialogue: 'ilo-now' }] }] } },
      {
        id: 'lift-door',
        shape: S.spine['lift-door'],
        on: {
          use: [
            { when: { all: [{ room: 'lift' }, THREE] }, then: [{ go: 'shear' }] },
            { when: { room: 'lift' } },
            { when: { has: 'resin' }, then: [{ go: 'lift' }] },
            {}
          ]
        }
      }
    ]
  },
  {
    id: 'stores',
    region: 'spine',
    // Its description names nothing that changes here (checker rule P18).
    timeless: true,
    era: 'now',
    // Chapters are one way and a solved room stays behind: no map travel into or out of a room scene.
    map: false,
    hotspots: [
      { id: 'trolley', shape: S.stores.trolley },
      {
        id: 'hook',
        shape: S.stores.hook,
        // What the hook and winch do, right in every state (checker rule P17).
        timeless: true,
        on: {
          use: [
            { when: { all: [{ obj: 'hook', is: 'up' }, { obj: 'trolley', is: 'over' }, { obj: 'canister', is: 'under' }] }, then: [{ obj: 'hook', to: 'on' }] },
            { when: { all: [{ obj: 'hook', is: 'on' }, { obj: 'canister', is: 'under' }] }, then: [{ obj: 'canister', to: 'hooked' }] },
            { when: { obj: 'canister', is: 'hooked' }, then: [{ obj: 'canister', to: 'lifted' }] },
            { when: { not: { obj: 'trolley', is: 'over' } } },
            {}
          ]
        }
      },
      { id: 'canister', shape: S.stores.canister },
      { id: 'hopper', shape: S.stores.hopper },
      { id: 'out', shape: S.stores.out, on: { use: [{ then: [{ go: 'spine' }] }] } }
    ]
  },
  {
    id: 'lift',
    region: 'spine',
    // The description follows what changes here (checker rule P18).
    desc: [{ when: { obj: 'resin', is: 'none' } }, {}],
    era: 'now',
    // Chapters are one way and a solved room stays behind: no map travel into or out of a room scene.
    map: false,
    hotspots: [
      { id: 'cage', shape: S.lift.cage },
      {
        id: 'rail',
        shape: S.lift.rail,
        // What the resin would do, right before and after (checker rule P17).
        timeless: true,
        items: {
          resin: [
            { when: { all: [{ obj: 'resin', is: 'none' }, { obj: 'cage', is: 'landing' }] }, then: [{ obj: 'resin', to: 'wet' }] },
            { when: { obj: 'resin', is: 'none' } },
            {}
          ]
        }
      },
      { id: 'shaft', shape: S.lift.shaft },
      { id: 'back', shape: S.lift.back, on: { use: [{ then: [{ go: 'spine' }] }] } }
    ]
  },
  {
    id: 'shear',
    region: 'spine',
    // Its description names nothing that changes here (checker rule P18).
    timeless: true,
    era: 'now',
    // Chapters are one way and a solved room stays behind: no map travel into or out of a room scene.
    map: false,
    hotspots: [
      { id: 'ring', shape: S.shear.ring },
      { id: 'cell', shape: S.shear.cell },
      { id: 'shield', shape: S.shear.shield },
      {
        id: 'port',
        shape: S.shear.port,
        // How the port works, right in every state (checker rule P17).
        timeless: true,
        on: {
          use: [
            { when: { all: [{ obj: 'tech', is: 'gantry' }, aligned, { obj: 'cell', is: 'full' }, { not: { obj: 'shield', is: 'shut' } }] }, then: [{ obj: 'tech', to: 'port' }] },
            { when: { obj: 'tech', is: 'port' }, then: [{ obj: 'tech', to: 'through' }] },
            { when: { obj: 'shield', is: 'shut' } },
            { when: { not: { obj: 'cell', is: 'full' } } },
            {}
          ]
        }
      },
      { id: 'back', shape: S.shear.back, on: { use: [{ then: [{ go: 'spine' }] }] } }
    ]
  }
];

/** Ilo in the changed station (the bay's console, the ring's speaker and the spine's speaker in chapter 4). */
export const ILO_NOW: Dialogue = {
  id: 'ilo-now',
  nodes: [
    {
      id: 'hello',
      options: [
        { id: 'changed', next: 'changed' },
        { id: 'core', when: { in: 'spine' }, next: 'core', then: [{ learn: 'core-way' }] },
        { id: 'bye', next: null }
      ]
    },
    { id: 'changed', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
    { id: 'core', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
  ]
};

export const NOW_GOALS: readonly Goal[] = [
  { id: 'pass-bulkhead', active: { flag: 'brig-sailed' }, done: { visited: 'spine' } },
  { id: 'ask-core', active: { visited: 'spine' }, done: { knows: 'core-way' } },
  { id: 'fetch-resin', active: { knows: 'core-way' }, done: { room: 'stores' } },
  { id: 'brake-cage', active: { room: 'stores' }, done: { room: 'lift' } },
  { id: 'third-slot', active: { room: 'lift' }, done: THREE },
  { id: 'wake-recorder', active: { all: [{ room: 'lift' }, THREE] }, done: { flag: 'recorder-woken' } }
];
