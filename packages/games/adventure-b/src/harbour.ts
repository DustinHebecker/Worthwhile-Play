import type { Cond, Dialogue, Goal, Scene, Shape, TimeRoom } from '@wp/adventure-engine';

/**
 * Adventure B, chapter 3 (docs/design/adventures.md § 10.2): *the harbour town*, era `harbour`, region `harbour`.
 *
 * When the new stone stands in the circle (end of chapter 2), the fold carries the technician on, centuries later, to
 * the quay of a harbour town below the same hill (story travel). Since the night the circle flickered, the harbour's
 * slow things have stalled: the tide has stood at low water for days and fog lies on the bar. A new brig waits in the
 * basin for the spring tide. The people here speak an old form of your language: dialogue is spoken again.
 *
 * - **Quay** (`quay`, hub): the harbour master tells of the stalled tide and lends her spyglass. Through it, the circle
 *   on the hill — whole, the stone you raised among the others (the derived link `circle-whole`, forward causality T7)
 *   — makes the tuner's lens flare: **hasten** is unsealed (the story grants it; capacity stays 1). She also asks for
 *   help with the brig's last cargo. Deduction: the lock-keeper's board (the gates open only at level water; opening
 *   them and three heaves on the capstan take a ship through) + what hasten does ⇒ hasten the stalled tide, slow it
 *   before it comes level. Told the plan (P2), the harbour master sends for the lock-keeper: the lock opens.
 * - **Crane yard** (`yard`, time room, hold + rewind, § 9.7 example 6): as you come in, the last crate slips off the
 *   hook at the brig's hatch and falls to the quay; the crash brings the crew, who swing the second crane's arm across
 *   to pick it up. Roll the cask onto the fallen crate and rewind the crate to the hook — the cask rides with it (rule
 *   T4 riding, `restsOn`) and the crew take it aboard. Once the arm swings, it stands where the hook hung: a rewind
 *   into the hook is refused (`blocked.into`). Hold the arm before it moves (hold-only), rewind the crate (rewind-only).
 * - **Lock** (`lock`, time room, hasten + slow): the tide outside rests at low water (a rest state: only hasten moves
 *   it). Hastened, it races (a stage and a third per beat) and overshoots level into high water; level is where the
 *   gates open, and opening them plus three heaves take four beats, while level lasts three at normal speed. Hasten it
 *   until it rises, release, slow it by the time it comes level. High water presses the gates shut: the harmless
 *   failure (Reset room). Solving raises the capacity to 2 (the story: the shear runs strong around the open lock).
 * - **Harbour wall** (`wall`, time room, real-time, hasten + hold/slow, capacity 2): the brig waits below the wall for
 *   the signal gun, the harbour's sign that the bar is clear; the gunner has lit the fuse. The fog on the bar only moves
 *   while hastened; the fuse burns down before three hastened beats are over. Hasten the fog and slow (or hold) the
 *   fuse at once. A shot into fog sends the brig back to her anchor (harmless failure; the gunner reloads). The fuse is
 *   marked for hold and slow, not rewind; the fog for slow and hasten. Solving sets the harbour fact `brig-sailed`.
 *
 * The chapter ends on the wall (a natural stopping point); then the fold carries the technician forward to the
 * station, changed by what was done here and on the hill (story travel, chapter 4 in `now.ts`).
 */

/** Hotspot shapes in scene units (1600 × 900); the art draws its objects at the same places. */
export const HARBOUR_SHAPES = {
  quay: {
    hill: { x: 60, y: 40, w: 440, h: 200 },
    board: { x: 330, y: 330, w: 220, h: 240 },
    master: { x: 700, y: 380, w: 200, h: 380 },
    'yard-path': { x: 20, y: 660, w: 280, h: 220 },
    'lock-path': { x: 1060, y: 560, w: 300, h: 220 },
    'wall-path': { x: 1260, y: 160, w: 320, h: 260 }
  },
  yard: {
    arm: { x: 300, y: 60, w: 620, h: 190 },
    hatch: { x: 1020, y: 70, w: 300, h: 160 },
    crate: { x: 1020, y: 270, w: 280, h: 560 },
    cask: { x: 620, y: 650, w: 260, h: 200 },
    out: { x: 20, y: 680, w: 200, h: 190 }
  },
  lock: {
    brig: { x: 200, y: 110, w: 560, h: 500 },
    gate: { x: 820, y: 240, w: 220, h: 480 },
    sea: { x: 1100, y: 300, w: 480, h: 420 },
    capstan: { x: 300, y: 680, w: 280, h: 190 },
    out: { x: 20, y: 690, w: 200, h: 180 }
  },
  wall: {
    brig: { x: 160, y: 140, w: 420, h: 340 },
    gun: { x: 740, y: 340, w: 340, h: 200 },
    fuse: { x: 500, y: 570, w: 460, h: 150 },
    bar: { x: 1120, y: 110, w: 460, h: 380 },
    steps: { x: 20, y: 700, w: 220, h: 180 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const got = (item: string): Cond => ({ any: [{ has: item }, { used: item }] });
const stay = (states: readonly string[]): Record<string, string> => Object.fromEntries(states.map((st) => [st, st]));
const S = HARBOUR_SHAPES;

const CASK = ['quay', 'crate', 'aboard'] as const;

/** The crane yard: hold the second crane's arm, load the cask onto the fallen crate, rewind the crate to the hook. */
export const YARD: TimeRoom = {
  id: 'yard',
  scene: 'yard',
  // What the checker proves (P15/P16): no way round with fewer distinct powers or less capacity.
  needs: { powers: 2 },
  objects: [
    // The crew swing it across once the crate is down. Marked for hold only.
    { id: 'arm', hs: 'arm', states: ['away', 'swinging', 'across'], next: { away: 'swinging', swinging: 'across', across: 'across' }, holdable: true, trigger: { obj: 'crate', is: 'ground' } },
    // Rolled onto the fallen crate, the cask rides with it (rule T4): a rewind lifts it too.
    { id: 'cask', hs: 'cask', states: CASK, next: stay(CASK), restsOn: { crate: 'crate' } },
    // It slips off the hook as you come in. Marked for rewind only; once the arm moves, the hook's place is taken.
    {
      id: 'crate',
      hs: 'crate',
      states: ['hook', 'falling', 'ground'],
      next: { hook: 'falling', falling: 'ground', ground: 'ground' },
      rewindable: true,
      blocked: [{ power: 'rewind', into: ['hook'], when: { not: { obj: 'arm', is: 'away' } } }]
    }
  ],
  // At the hatch the crew take the cask aboard.
  rules: [{ when: { all: [{ obj: 'crate', is: 'hook' }, { obj: 'cask', is: 'crate' }] }, then: [{ obj: 'cask', to: 'aboard' }] }],
  stages: [{ goal: { obj: 'cask', is: 'aboard' }, failure: { obj: 'arm', is: 'across' }, solved: [{ go: 'quay' }] }]
};

const TIDE = ['low', 'flooding', 'rising', 'level', 'high'] as const;
const BRIG = ['basin', 'in-gate', 'through', 'out'] as const;

/** The lock: hasten the stalled tide, slow it (by the time it comes level), open the gates and heave the brig through. */
export const LOCK: TimeRoom = {
  id: 'lock',
  scene: 'lock',
  // What the checker proves (P15/P16): no way round with fewer distinct powers or less capacity.
  needs: { powers: 2 },
  objects: [
    { id: 'brig', hs: 'brig', states: BRIG, next: stay(BRIG) },
    { id: 'gate', hs: 'gate', states: ['shut', 'open'], next: stay(['shut', 'open']) },
    // Six sub-steps per stage: three beats at normal speed, six slowed, a stage and a third per beat hastened. Low
    // water rests (it has stalled since the fold); high water stays. Marked for slow and hasten only.
    { id: 'tide', hs: 'sea', states: TIDE, next: { low: 'flooding', flooding: 'rising', rising: 'level', level: 'high', high: 'high' }, every: 6, rest: ['low'], scalable: true }
  ],
  // Off level, the water pushes the gates shut, and the current pushes the brig back into the basin.
  rules: [
    { when: { all: [{ any: [{ obj: 'brig', is: 'in-gate' }, { obj: 'brig', is: 'through' }] }, { not: { obj: 'tide', is: 'level' } }] }, then: [{ obj: 'brig', to: 'basin' }] },
    { when: { all: [{ obj: 'gate', is: 'open' }, { not: { obj: 'tide', is: 'level' } }] }, then: [{ obj: 'gate', to: 'shut' }] }
  ],
  stages: [
    {
      goal: { obj: 'brig', is: 'out' },
      failure: { obj: 'tide', is: 'high' },
      // The story raises the capacity (rule T5): two effects at once from here on.
      solved: [{ set: 'capacity', to: 2 }, { go: 'quay' }]
    }
  ]
};

const FOG = ['thick', 'thinning', 'clearing', 'clear'] as const;
const SHIP = ['waiting', 'sailing', 'back'] as const;

/** The harbour wall: hasten the fog off the bar while slowing (or holding) the fuse of the signal gun (capacity 2). */
export const WALL: TimeRoom = {
  id: 'wall',
  scene: 'wall',
  // What the checker proves (P15/P16): no way round with fewer distinct powers or less capacity.
  needs: { powers: 2, capacity: 2 },
  realtime: true,
  objects: [
    // The fog has lain still on the bar since the fold: it moves only while hastened. Marked for slow and hasten.
    { id: 'fog', hs: 'bar', states: FOG, next: { thick: 'thinning', thinning: 'clearing', clearing: 'clear', clear: 'clear' }, every: 8, rest: ['thick', 'thinning', 'clearing'], scalable: true },
    // Lit by the gunner; it fires the gun after two beats at normal speed. Marked for hold and slow (not rewind).
    { id: 'fuse', hs: 'fuse', states: ['long', 'short', 'fired'], next: { long: 'short', short: 'fired', fired: 'fired' }, holdable: true, scalable: true },
    // The brig below the wall (not marked: there are people aboard).
    { id: 'ship', hs: 'brig', states: SHIP, next: stay(SHIP) }
  ],
  rules: [
    { when: { all: [{ obj: 'fuse', is: 'fired' }, { obj: 'fog', is: 'clear' }, { obj: 'ship', is: 'waiting' }] }, then: [{ obj: 'ship', to: 'sailing' }] },
    { when: { all: [{ obj: 'fuse', is: 'fired' }, { not: { obj: 'fog', is: 'clear' } }, { obj: 'ship', is: 'waiting' }] }, then: [{ obj: 'ship', to: 'back' }] }
  ],
  stages: [
    {
      goal: { obj: 'ship', is: 'sailing' },
      failure: { obj: 'ship', is: 'back' },
      // The chapter turn: the fold carries the technician forward, back to the station's calibration bay (chapter 4).
      solved: [{ set: 'brig-sailed', to: 1 }, { travelEra: 'now', at: 'bay' }]
    }
  ]
};

export const HARBOUR_SCENES: readonly Scene[] = [
  {
    id: 'quay',
    region: 'harbour',
    // Its description names nothing that changes here (checker rule P18).
    timeless: true,
    era: 'harbour',
    location: 'quay',
    onEnter: [{ when: { not: { visited: 'yard' } } }, {}],
    hotspots: [
      {
        id: 'hill',
        shape: S.quay.hill,
        // Seen with the naked eye, the hill stays as described (checker rule P17).
        timeless: true,
        // The circle raised in the Bronze Age still stands (forward causality): the sight unseals hasten.
        items: { spyglass: [{ when: { link: 'circle-whole' }, then: [{ take: 'spyglass' }, { learn: 'hasten-rule' }, { set: 'p-hasten', to: 1 }] }] }
      },
      { id: 'board', shape: S.quay.board, on: { examine: [{ then: [{ learn: 'lock-board' }] }] } },
      { id: 'master', shape: S.quay.master, on: { talk: [{ then: [{ dialogue: 'master' }] }] } },
      {
        id: 'yard-path',
        shape: S.quay['yard-path'],
        on: { use: [{ when: { room: 'yard' } }, { when: { knows: 'brig-cargo' }, then: [{ go: 'yard' }] }, {}] }
      },
      {
        id: 'lock-path',
        shape: S.quay['lock-path'],
        on: {
          use: [
            { when: { room: 'lock' } },
            { when: { all: [{ room: 'yard' }, { flag: 'lock-ready' }] }, then: [{ go: 'lock' }] },
            { when: { flag: 'lock-ready' } },
            {}
          ]
        }
      },
      { id: 'wall-path', shape: S.quay['wall-path'], on: { use: [{ when: { room: 'lock' }, then: [{ go: 'wall' }] }, {}] } }
    ]
  },
  {
    id: 'yard',
    region: 'harbour',
    // The description follows what changes here (checker rule P18).
    desc: [{ when: { obj: 'cask', is: 'quay' } }, {}],
    era: 'harbour',
    location: 'yard',
    // Chapters are one way and a solved room stays behind: no map travel into or out of a room scene.
    map: false,
    hotspots: [
      { id: 'arm', shape: S.yard.arm },
      { id: 'hatch', shape: S.yard.hatch },
      { id: 'crate', shape: S.yard.crate },
      {
        id: 'cask',
        shape: S.yard.cask,
        // Its weight and shape, right wherever it lies (checker rule P17).
        timeless: true,
        on: {
          use: [
            { when: { all: [{ obj: 'cask', is: 'quay' }, { obj: 'crate', is: 'ground' }] }, then: [{ obj: 'cask', to: 'crate' }] },
            { when: { obj: 'cask', is: 'quay' } },
            {}
          ]
        }
      },
      { id: 'out', shape: S.yard.out, on: { use: [{ then: [{ go: 'quay' }] }] } }
    ]
  },
  {
    id: 'lock',
    region: 'harbour',
    // The description follows what changes here (checker rule P18).
    desc: [{ when: { obj: 'gate', is: 'shut' } }, { when: { obj: 'brig', is: 'basin' } }, {}],
    era: 'harbour',
    location: 'lock',
    // Chapters are one way and a solved room stays behind: no map travel into or out of a room scene.
    map: false,
    hotspots: [
      { id: 'brig', shape: S.lock.brig },
      {
        id: 'gate',
        shape: S.lock.gate,
        // How the gates work, right in every state (checker rule P17).
        timeless: true,
        on: {
          use: [
            { when: { all: [{ obj: 'gate', is: 'shut' }, { obj: 'tide', is: 'level' }] }, then: [{ obj: 'gate', to: 'open' }] },
            { when: { obj: 'gate', is: 'shut' } },
            {}
          ]
        }
      },
      { id: 'sea', shape: S.lock.sea },
      {
        id: 'capstan',
        shape: S.lock.capstan,
        // What the capstan does, right in every state (checker rule P17).
        timeless: true,
        on: {
          use: [
            { when: { all: [{ obj: 'brig', is: 'basin' }, { obj: 'gate', is: 'open' }] }, then: [{ obj: 'brig', to: 'in-gate' }] },
            { when: { obj: 'brig', is: 'in-gate' }, then: [{ obj: 'brig', to: 'through' }] },
            { when: { obj: 'brig', is: 'through' }, then: [{ obj: 'brig', to: 'out' }] },
            {}
          ]
        }
      },
      { id: 'out', shape: S.lock.out, on: { use: [{ then: [{ go: 'quay' }] }] } }
    ]
  },
  {
    id: 'wall',
    region: 'harbour',
    era: 'harbour',
    location: 'wall',
    // Chapters are one way and a solved room stays behind: no map travel into or out of a room scene.
    map: false,
    hotspots: [
      { id: 'brig', shape: S.wall.brig },
      { id: 'gun', shape: S.wall.gun },
      { id: 'fuse', shape: S.wall.fuse },
      { id: 'bar', shape: S.wall.bar },
      { id: 'steps', shape: S.wall.steps, on: { use: [{ then: [{ go: 'quay' }] }] } }
    ]
  }
];

export const MASTER: Dialogue = {
  id: 'master',
  nodes: [
    {
      id: 'hello',
      options: [
        { id: 'tide', when: { not: got('spyglass') }, next: 'tide', then: [{ learn: 'tide-stalled' }, { give: 'spyglass' }] },
        { id: 'brig', next: 'brig', then: [{ learn: 'brig-cargo' }] },
        // P2: the deduced plan becomes a topic.
        { id: 'plan', when: { all: [{ knows: 'tide-plan' }, { not: { flag: 'lock-ready' } }] }, next: 'plan', then: [{ set: 'lock-ready', to: 1 }] },
        { id: 'gun', when: { room: 'lock' }, next: 'gun', then: [{ learn: 'gun-custom' }] },
        { id: 'bye', next: null }
      ]
    },
    { id: 'tide', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
    { id: 'brig', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
    { id: 'plan', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
    { id: 'gun', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
  ]
};

const there: Cond = { visited: 'quay' };
export const HARBOUR_GOALS: readonly Goal[] = [
  { id: 'meet-master', active: there, done: { knows: 'tide-stalled' } },
  { id: 'unseal-hasten', active: got('spyglass'), done: { flag: 'p-hasten' } },
  { id: 'load-brig', active: { knows: 'brig-cargo' }, done: { room: 'yard' } },
  { id: 'lock-plan', active: { flag: 'p-hasten' }, done: { flag: 'lock-ready' } },
  { id: 'pass-lock', active: { flag: 'lock-ready' }, done: { room: 'lock' } },
  { id: 'fire-gun', active: { room: 'lock' }, done: { flag: 'brig-sailed' } }
];
