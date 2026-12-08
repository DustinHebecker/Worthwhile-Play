import type { Cond, Dialogue, Goal, Scene, Shape, TimeRoom } from '@wp/adventure-engine';

/**
 * Adventure B, chapter 6 (docs/design/adventures.md § 10.2): *the founding*, era `founding` (after the harbour town,
 * before the calibration night).
 *
 * When the switch flips inside the rig (end of chapter 5), the run jumps to 11 and the fold carries the technician back
 * again, past the night, to the station's founding: the spine is an open frame, the anchor ring stands half built —
 * eight pylons of nine — and the founders work by lamplight. They have read the brig's log (link `log-arrived`: the brig
 * crossed the bar and the stranger's device flared at the sight of the whole circle — the technician's own sight of
 * chapter 3), so they tuned the anchor to the hill circle; the stone cores came from the hill (link `stone-cores`: the
 * stone raised in chapter 2 stands, so the ninth core is drilled from it).
 *
 * - **Spine under construction** (`found-spine`, hub, the spine's location in another era): the anchor ring with eight
 *   pylons; the ninth pylon's frame and gantry; the founders' engineer (a spoken dialogue: who, the ninth pylon).
 * - **Founders' workshop** (`workshop`, non-room): the bench with **the tuner itself**, new, beside the interlock's design
 *   note — "above 8, the interlock cuts the anchor's line" (clue); the lens caps from the bench's lathe have the pattern of
 *   the worn cap found in chapter 5, though the founders have made one tuner only; the founding charter, read from the
 *   brig's original log, names **two** strangers (the archive copy of chapter 4 names one); the crates of stone cores.
 *   **Deduction**: the design note + what you saw at the switch (chapter 5's clue `marked-switch`) ⇒ fired at 11, the
 *   interlock would not have stopped the run, it would have cut the anchor's line: whoever switched it off a beat early
 *   kept the line whole. Told to the engineer (P2, with the charter read), he trusts you: you are the second stranger to
 *   ask about that note — the other came a day earlier, gave no name and left by no door (first clue to the second
 *   traveller, identity kept back). He lets you take the ninth core.
 * - **Hoist** (`hoist`, time room, **hold + rewind**, riding): the gantry's pallet slips off its brake and drops from the
 *   pylon head to the floor as you come in; the collar at the pylon head, fresh from the forge, takes the core only
 *   while it is hot (a shrink fit: once cold it grips, and nothing more goes in). Put the core on the fallen pallet — it
 *   **rests on** the pallet (`restsOn`) — and rewind the pallet up to the head: the core rides along and drops into the
 *   collar; the collar must be held hot meanwhile (marked for hold only), then released to cool and grip. Hold alone
 *   cannot lift the core, rewind alone comes too late (P15). The collar cooled empty is the harmless failure.
 * - **Raising** (`raise`, time room, **hold + slow at once, capacity 2**): the pylon hangs from the founders' crane and
 *   swings over its socket one beat in four; lowering its foot into the socket takes two turns of the winch while it
 *   stays over the socket (it swings the foot back out otherwise), and the grout in the socket must still be soft:
 *   it sets after two beats. Slow the grout, then hold the pylon as it swings over the socket — both at once (P16).
 * - **Wedging** (`wedge`, time room, real time, **hold + slow + hasten at once, capacity 3**): the pylon stands in its
 *   socket, still swaying on its guy lines; wet oak wedges driven round its foot swell tight only hastened (rest states,
 *   four hastened beats); while they swell, a sway off plumb (every other beat) or a strike of the founders' drop hammer
 *   at the eighth pylon (every third beat) shakes them loose. Hold the pylon plumb, slow the hammer, hasten the wedges.
 *   Solving locks the ninth pylon; the tuner's diamond glows on its core — the founding fact `ninth-set` (era
 *   `founding`), carried to the station's present by the link `ninth-mark` (read by nothing yet; for chapter 9).
 *
 * The chapter ends at the locked ninth pylon (for now the ending `founding-end`, pointing to chapter 7).
 */

/** Hotspot shapes in scene units (1600 × 900); the art draws its objects at the same places. */
export const FOUNDING_SHAPES = {
  'found-spine': {
    'workshop-door': { x: 20, y: 300, w: 200, h: 420 },
    anchor: { x: 300, y: 160, w: 620, h: 580 },
    engineer: { x: 960, y: 330, w: 130, h: 440 },
    ninth: { x: 1160, y: 90, w: 300, h: 680 }
  },
  workshop: {
    door: { x: 20, y: 320, w: 170, h: 420 },
    charter: { x: 240, y: 120, w: 320, h: 260 },
    bench: { x: 520, y: 430, w: 560, h: 260 },
    crates: { x: 1150, y: 520, w: 380, h: 300 }
  },
  hoist: {
    collar: { x: 880, y: 50, w: 320, h: 190 },
    pallet: { x: 560, y: 150, w: 300, h: 660 },
    core: { x: 200, y: 560, w: 250, h: 240 },
    back: { x: 20, y: 700, w: 160, h: 180 }
  },
  raise: {
    pylon: { x: 520, y: 40, w: 480, h: 600 },
    socket: { x: 560, y: 690, w: 400, h: 170 },
    winch: { x: 1180, y: 380, w: 300, h: 360 },
    back: { x: 20, y: 700, w: 160, h: 180 }
  },
  wedge: {
    hammer: { x: 1180, y: 80, w: 340, h: 600 },
    pylon: { x: 620, y: 40, w: 360, h: 640 },
    wedges: { x: 560, y: 690, w: 480, h: 170 },
    back: { x: 20, y: 700, w: 160, h: 180 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = FOUNDING_SHAPES;
const stay = (states: readonly string[]): Record<string, string> => Object.fromEntries(states.map((st) => [st, st]));
const loop = (states: readonly string[]): Record<string, string> => Object.fromEntries(states.map((st, i) => [st, states[(i + 1) % states.length] as string]));
const has = (obj: string, ...states: string[]): Cond => ({ any: states.map((is) => ({ obj, is })) });
const got = (item: string): Cond => ({ any: [{ has: item }, { used: item }] });

const PALLET = ['top', 'slipping', 'floor'] as const;
const HOIST_CORE = ['carried', 'pallet', 'seated'] as const;
const COLLAR = ['glowing', 'hot', 'warm', 'cold'] as const;

/**
 * The hoist: the pallet drops as you come in; load the core on it and rewind it to the pylon head (the core rides
 * along); the collar takes the core only while it is not yet cold — hold it hot, then let it cool and grip.
 *
 * Why both powers (P15): the pallet reaches the floor after two beats and the core can go on it only then, so the
 * earliest it can be back at the head is the fourth beat; the collar is cold after three. Rewind alone (the collar is
 * marked for hold only) is always too late; hold alone never brings the pallet back up (it is marked for rewind only).
 */
export const HOIST: TimeRoom = {
  id: 'hoist',
  scene: 'hoist',
  needs: { powers: 2 },
  objects: [
    // The gantry's pallet, slipping off its brake: head of the pylon → slipping → floor. Marked for rewind only.
    { id: 'pallet', hs: 'pallet', states: PALLET, next: { top: 'slipping', slipping: 'floor', floor: 'floor' }, rewindable: true },
    // The ninth core: in your arms, resting on the pallet (it rides along, rule T4), or seated in the collar. Not marked.
    { id: 'hoist-core', hs: 'core', states: HOIST_CORE, next: stay(HOIST_CORE), restsOn: { pallet: 'pallet' } },
    // The collar at the pylon head, fresh from the forge: it cools from glowing to cold. Marked for hold only.
    { id: 'collar', hs: 'collar', states: COLLAR, next: { glowing: 'hot', hot: 'warm', warm: 'cold', cold: 'cold' }, holdable: true }
  ],
  rules: [
    // At the head, the core drops into a collar that is still hot enough to take it.
    { when: { all: [{ obj: 'pallet', is: 'top' }, { obj: 'hoist-core', is: 'pallet' }, { not: { obj: 'collar', is: 'cold' } }] }, then: [{ obj: 'hoist-core', to: 'seated' }] }
  ],
  stages: [
    {
      goal: { all: [{ obj: 'hoist-core', is: 'seated' }, { obj: 'collar', is: 'cold' }] },
      failure: { all: [{ obj: 'collar', is: 'cold' }, { not: { obj: 'hoist-core', is: 'seated' } }] },
      solved: [{ take: 'ninth-core' }, { go: 'found-spine' }]
    }
  ]
};

const SWING = ['over', 'drifting', 'away', 'returning'] as const;
const GROUT = ['wet', 'stiff', 'hard'] as const;
const FOOT = ['hanging', 'lowered', 'seated'] as const;
const overSocket: Cond = { obj: 'swing', is: 'over' };
const soft: Cond = { not: { obj: 'grout', is: 'hard' } };

/**
 * The raising: slow the grout, hold the hanging pylon over its socket, wind its foot down twice.
 *
 * Why both at once (P16): the pylon is over the socket at the end of the first beat and then not again before the
 * fifth; lowering takes two turns, so it must be held there — at the earliest by the second beat's action — and stay
 * held for the third and fourth. The grout is hard after two beats at normal speed; slowed from the first beat it is
 * still soft at the fourth, but released before the hold it sets by the fourth again. So slow (from the first beat)
 * and hold (from the second) run together; with one effect it cannot be done.
 */
export const RAISE: TimeRoom = {
  id: 'raise',
  scene: 'raise',
  needs: { powers: 2, capacity: 2 },
  objects: [
    // The pylon on the crane's hook, swinging over the socket one beat in four. Marked for hold only.
    { id: 'swing', hs: 'pylon', states: SWING, next: loop(SWING), holdable: true },
    // The grout bed in the socket, setting. Marked for slow and hasten.
    { id: 'grout', hs: 'socket', states: GROUT, next: { wet: 'stiff', stiff: 'hard', hard: 'hard' }, scalable: true },
    // The pylon's foot on the winch (not marked).
    { id: 'foot', hs: 'winch', states: FOOT, next: stay(FOOT) }
  ],
  rules: [
    // A swing off the socket lifts the half-lowered foot back out (harmless).
    { when: { all: [{ obj: 'foot', is: 'lowered' }, { not: overSocket }] }, then: [{ obj: 'foot', to: 'hanging' }] }
  ],
  stages: [
    {
      entry: { swing: 'returning' },
      goal: { obj: 'foot', is: 'seated' },
      failure: { all: [{ obj: 'grout', is: 'hard' }, { not: { obj: 'foot', is: 'seated' } }] },
      solved: [{ go: 'found-spine' }]
    }
  ]
};

const WEDGES = ['loose', 'snug', 'firm', 'tight', 'locked'] as const;
const SWAY = ['plumb', 'leaning'] as const;
const HAMMER = ['raised', 'falling', 'strike'] as const;
const swelling: Cond = has('wedges', 'snug', 'firm', 'tight');

/**
 * The wedging: hold the pylon plumb, slow the drop hammer, hasten the wedges — three effects at once.
 *
 * Why two effects never do (P16 proves it): the wedges need four hastened beats in a row (they rest otherwise), and
 * they are shaken loose at the end of any of the first three if the pylon leans or the hammer strikes. The pylon leans
 * every other beat — only hold keeps it plumb; the hammer strikes every third beat (hastened too: four steps of a
 * three-step cycle per beat) — only slow (a strike every sixth beat, lasting two) leaves three quiet beats in a row.
 */
export const WEDGE: TimeRoom = {
  id: 'wedge',
  scene: 'wedge',
  needs: { powers: 3, capacity: 3 },
  realtime: true,
  objects: [
    // Wet oak wedges round the pylon's foot: they would take days to swell (rest states). Marked for slow and hasten.
    { id: 'wedges', hs: 'wedges', states: WEDGES, next: { loose: 'snug', snug: 'firm', firm: 'tight', tight: 'locked', locked: 'locked' }, every: 8, rest: ['loose', 'snug', 'firm', 'tight'], scalable: true },
    // The pylon, standing in its socket, swaying on its guy lines. Marked for hold only.
    { id: 'sway', hs: 'pylon', states: SWAY, next: loop(SWAY), holdable: true },
    // The founders' drop hammer at the eighth pylon. Marked for slow and hasten.
    { id: 'hammer', hs: 'hammer', states: HAMMER, next: loop(HAMMER), scalable: true }
  ],
  rules: [
    // A lean or a strike shakes swelling wedges loose again.
    { when: { all: [swelling, { any: [{ obj: 'sway', is: 'leaning' }, { obj: 'hammer', is: 'strike' }] }] }, then: [{ obj: 'wedges', to: 'loose' }] }
  ],
  stages: [
    {
      entry: { sway: 'leaning' },
      goal: { obj: 'wedges', is: 'locked' },
      solved: [{ learn: 'your-mark' }, { set: 'ninth-set', to: 1 }]
    }
  ]
};

export const FOUNDING_SCENES: readonly Scene[] = [
  {
    id: 'found-spine',
    region: 'founding',
    era: 'founding',
    location: 'spine',
    onEnter: [{ when: { not: { visited: 'workshop' } } }, { when: { not: { room: 'hoist' } } }, { when: { not: { room: 'raise' } } }, {}],
    hotspots: [
      { id: 'engineer', shape: S['found-spine'].engineer, on: { talk: [{ then: [{ dialogue: 'engineer' }] }] } },
      // The anchor is tuned to the hill circle because the brig's log tells of the stranger's device flaring at it (T7).
      { id: 'anchor', shape: S['found-spine'].anchor, on: { examine: [{ when: { link: 'log-arrived' } }] } },
      {
        id: 'workshop-door',
        shape: S['found-spine']['workshop-door'],
        on: { use: [{ when: { knows: 'founders-plan' }, then: [{ go: 'workshop' }] }, {}] }
      },
      {
        id: 'ninth',
        shape: S['found-spine'].ninth,
        on: {
          use: [
            { when: { room: 'raise' }, then: [{ go: 'wedge' }] },
            { when: { room: 'hoist' }, then: [{ go: 'raise' }] },
            { when: { has: 'ninth-core' }, then: [{ go: 'hoist' }] },
            {}
          ]
        }
      }
    ]
  },
  {
    id: 'workshop',
    region: 'founding',
    era: 'founding',
    location: 'workshop',
    hotspots: [
      { id: 'door', shape: S.workshop.door, on: { use: [{ then: [{ go: 'found-spine' }] }] } },
      // Copied from the brig's original log (it reached the founders because she crossed the bar, T7).
      { id: 'charter', shape: S.workshop.charter, on: { examine: [{ when: { link: 'log-arrived' }, then: [{ learn: 'two-strangers' }] }] } },
      {
        id: 'bench',
        shape: S.workshop.bench,
        on: { examine: [{ then: [{ learn: 'interlock-note' }] }] },
        items: { cap: [{}], tuner: [{}] }
      },
      {
        id: 'crates',
        shape: S.workshop.crates,
        on: {
          // The cores were drilled from the circle on the hill; the ninth from the stone you raised (T7).
          take: [
            { when: { all: [{ flag: 'trusted' }, { link: 'stone-cores' }, { not: got('ninth-core') }] }, then: [{ give: 'ninth-core' }] },
            { when: got('ninth-core') },
            {}
          ]
        }
      }
    ]
  },
  {
    id: 'hoist',
    region: 'founding',
    era: 'founding',
    location: 'hoist',
    // Chapters are one way and a solved room stays behind: no map travel into or out of a room scene.
    map: false,
    hotspots: [
      { id: 'collar', shape: S.hoist.collar },
      {
        id: 'pallet',
        shape: S.hoist.pallet,
        items: {
          'ninth-core': [
            { when: { all: [{ obj: 'pallet', is: 'floor' }, { obj: 'hoist-core', is: 'carried' }] }, then: [{ obj: 'hoist-core', to: 'pallet' }] },
            { when: { obj: 'hoist-core', is: 'carried' } },
            {}
          ]
        }
      },
      { id: 'core', shape: S.hoist.core },
      { id: 'back', shape: S.hoist.back, on: { use: [{ then: [{ go: 'found-spine' }] }] } }
    ]
  },
  {
    id: 'raise',
    region: 'founding',
    era: 'founding',
    location: 'raise',
    map: false,
    hotspots: [
      { id: 'pylon', shape: S.raise.pylon },
      { id: 'socket', shape: S.raise.socket },
      {
        id: 'winch',
        shape: S.raise.winch,
        on: {
          use: [
            { when: { all: [{ obj: 'foot', is: 'hanging' }, overSocket, soft] }, then: [{ obj: 'foot', to: 'lowered' }] },
            { when: { all: [{ obj: 'foot', is: 'lowered' }, overSocket, soft] }, then: [{ obj: 'foot', to: 'seated' }] },
            { when: { obj: 'grout', is: 'hard' } },
            {}
          ]
        }
      },
      { id: 'back', shape: S.raise.back, on: { use: [{ then: [{ go: 'found-spine' }] }] } }
    ]
  },
  {
    id: 'wedge',
    region: 'founding',
    era: 'founding',
    location: 'wedge',
    map: false,
    hotspots: [
      { id: 'hammer', shape: S.wedge.hammer },
      { id: 'pylon', shape: S.wedge.pylon },
      { id: 'wedges', shape: S.wedge.wedges },
      { id: 'back', shape: S.wedge.back, on: { use: [{ then: [{ go: 'found-spine' }] }] } }
    ]
  }
];

/** The founders' engineer, at the anchor ring (a spoken dialogue). Told what the interlock is for (P2), he trusts you. */
export const ENGINEER: Dialogue = {
  id: 'engineer',
  nodes: [
    {
      id: 'hello',
      options: [
        { id: 'who', next: 'who' },
        { id: 'ninth', next: 'ninth', then: [{ learn: 'founders-plan' }] },
        {
          id: 'line',
          when: { all: [{ knows: 'line-kept' }, { knows: 'two-strangers' }, { not: { flag: 'trusted' } }] },
          next: 'line',
          then: [{ set: 'trusted', to: 1 }, { learn: 'other-stranger' }]
        },
        { id: 'bye', next: null }
      ]
    },
    { id: 'who', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
    { id: 'ninth', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
    { id: 'line', options: [{ id: 'bye', next: null }] }
  ]
};

export const FOUNDING_GOALS: readonly Goal[] = [
  { id: 'found-ask', active: { visited: 'found-spine' }, done: { knows: 'founders-plan' } },
  { id: 'found-trust', active: { knows: 'founders-plan' }, done: { flag: 'trusted' } },
  { id: 'seat-core', active: { flag: 'trusted' }, done: { room: 'hoist' } },
  { id: 'raise-pylon', active: { room: 'hoist' }, done: { room: 'raise' } },
  { id: 'wedge-pylon', active: { room: 'raise' }, done: { flag: 'ninth-set' } }
];
