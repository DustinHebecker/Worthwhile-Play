import type { Cond, Dialogue, Goal, Scene, Shape, TimeObject, TimeRoom } from '@wp/adventure-engine';

/**
 * Adventure B, chapter 11 (docs/design/adventures.md § 10.2): *the layers drift apart*, back in the station `now`,
 * region `seam`.
 *
 * With the heart read (end of chapter 10) the older chief and the technician go back together, each in their own layer:
 * the outer ring now stands twice, layer beside layer, with a seam a beat wide between them. What happens to a thing in
 * her layer shows in the technician's a beat later, and the layers drift a little further apart with every beat.
 *
 * New mechanic, **two layers in one room**, modelled without engine changes: her thing (`…-b`) is an ordinary time
 * object, your copy of it (`…-a`, made by `echoOf`) is an object that turns over whenever it differs from what hers was
 * a beat ago — objects advance in the order of their ids, and `…-a` sorts first. The tuner reaches through the seam to
 * her things; most copies carry no mark, because a copy only follows.
 *
 * - **Outer ring, twice** (`seam`, hub): the chief through the seam (dialogue `chief-seam`: the rule of the beat), two
 *   clocks a hair further apart at every look (`drift-clock`), Ilo answering from both layers. **Deduction**: the drift +
 *   the prism's reading (`tide-read`, chapter 10) ⇒ nothing ties the layers but the anchor's line: tie them there and
 *   walk them into step (`in-step`). Told to the chief (P2), she comes to the seam doors.
 * - **Shear lab, twice** (`twin-lab`, time room, **hasten + hold**, `needs: { powers: 2 }`): the anchor's
 *   coupling rod is falling in her layer; once it breaks there, it lies in shards in yours a beat later. Its clamp in
 *   your layer has rusted shut and loosens only hastened, and only round a whole rod. Save the rod in her layer, open
 *   the clamp in yours.
 * - **Ballast tank, twice** (`twin-tank`, time room, **two holds**, `needs: { powers: 1 }`): one body of water
 *   swings between the layers — when it stands high in hers, it is low in yours. High water lifts her to the top hatch,
 *   which she pushes open; it falls shut as soon as she sinks, and yours follows a beat later. You need her hatch open
 *   while *your* water is high: hold her hatch, then the water. On the ledge lies the founders' key (`founders-key`): one
 *   side marked *cut*, the other *fold*.
 * - **Seam doors** (`twin-doors`, time room, **hold, slow as a help**, `needs: { powers: 1 }`): both doors open
 *   at once let the layers rush together and throw you back; yours stands ajar only for the beat after hers was open.
 *   Hold yours once hers has shut, and slow the seam's edge, which frays while your door is ajar. Crossing sets the
 *   station fact `seam-crossed` and ends the chapter.
 *
 * Forward causality (T7): the station now may not read the far future's facts; it reads what the technician knows.
 */

/** Hotspot shapes in scene units (1600 × 900); the art draws its objects at the same places. */
export const LAYERS_SHAPES = {
  seam: {
    clocks: { x: 640, y: 90, w: 320, h: 190 },
    window: { x: 180, y: 90, w: 380, h: 230 },
    chief: { x: 860, y: 360, w: 210, h: 400 },
    speaker: { x: 1050, y: 110, w: 160, h: 170 },
    'lab-door': { x: 20, y: 380, w: 200, h: 400 },
    'tank-hatch': { x: 330, y: 560, w: 260, h: 240 },
    'seam-doors': { x: 1300, y: 230, w: 270, h: 540 }
  },
  'twin-lab': {
    'rod-b': { x: 980, y: 200, w: 340, h: 460 },
    'rod-a': { x: 300, y: 220, w: 300, h: 180 },
    clamp: { x: 280, y: 430, w: 340, h: 240 },
    out: { x: 20, y: 700, w: 200, h: 180 }
  },
  'twin-tank': {
    water: { x: 640, y: 480, w: 300, h: 330 },
    'hatch-a': { x: 180, y: 60, w: 340, h: 130 },
    'hatch-b': { x: 1060, y: 60, w: 340, h: 130 },
    raft: { x: 240, y: 420, w: 320, h: 260 },
    out: { x: 20, y: 720, w: 180, h: 160 }
  },
  'twin-doors': {
    'door-a': { x: 260, y: 160, w: 320, h: 480 },
    'door-b': { x: 1000, y: 160, w: 320, h: 480 },
    edge: { x: 660, y: 100, w: 250, h: 330 },
    way: { x: 620, y: 520, w: 330, h: 270 },
    out: { x: 20, y: 700, w: 200, h: 180 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = LAYERS_SHAPES;
export const stay = (states: readonly string[]): Record<string, string> => Object.fromEntries(states.map((st) => [st, st]));
export const loop = (states: readonly string[]): Record<string, string> => Object.fromEntries(states.map((st, i) => [st, states[(i + 1) % states.length] as string]));
/** Each state leads to the next, the last one to itself. */
export const chain = (states: readonly string[]): Record<string, string> => Object.fromEntries(states.map((st, i) => [st, states[Math.min(i + 1, states.length - 1)] as string]));
export const at = (obj: string, ...states: string[]): Cond => (states.length === 1 ? { obj, is: states[0] as string } : { any: states.map((st) => ({ obj, is: st })) });
export const not = (c: Cond): Cond => ({ not: c });
export const all = (...cs: Cond[]): Cond => ({ all: cs });
export const any = (...cs: Cond[]): Cond => ({ any: cs });

/**
 * Your layer's copy of a thing in hers: in state `on` where `src` held a beat ago, else `off`. Its `id` must sort before
 * the ids `src` reads (objects advance in id order, so it still sees their state of the last beat): name it `…-a`.
 */
export const echoOf = (id: string, hs: string, on: string, off: string, src: Cond): TimeObject => ({
  id,
  hs,
  states: [on, off],
  next: { [on]: off, [off]: on },
  trigger: any(all(at(id, on), not(src)), all(at(id, off), src))
});

const ROD = ['falling', 'broken'] as const;
const CLAMP = ['rusted', 'loosening', 'loose', 'free'] as const;

/**
 * The shear lab in both layers: keep the rod from breaking in her layer, loosen the clamp in yours.
 *
 * Why two powers (P15): the clamp loosens only hastened (rest states), and starts over as soon as your rod lies in
 * shards — which it does a beat after hers has broken; hers is falling when you come in, so it must be held. (Rewind mends: her
 * rod taken back into the air and held makes yours whole again.)
 */
export const TWIN_LAB: TimeRoom = {
  id: 'twin-lab',
  scene: 'twin-lab',
  needs: { powers: 2 },
  objects: [
    // The rusted clamp round your rod. Marked for hasten.
    { id: 'clamp-a', hs: 'clamp', states: CLAMP, next: chain(CLAMP), every: 8, rest: ['rusted', 'loosening', 'loose'], scalable: 'hasten', trigger: at('rod-a', 'whole') },
    // Your rod: what hers was a beat ago (not marked).
    echoOf('rod-a', 'rod-a', 'whole', 'shards', not(at('rod-b', 'broken'))),
    // Her rod, falling off its shelf. Marked for hold and rewind.
    { id: 'rod-b', hs: 'rod-b', states: ROD, next: chain(ROD), holdable: true, rewindable: true }
  ],
  rules: [{ when: all(at('rod-a', 'shards'), at('clamp-a', 'loosening', 'loose')), then: [{ obj: 'clamp-a', to: 'rusted' }] }],
  stages: [{ goal: all(at('clamp-a', 'free'), at('rod-a', 'whole')), solved: [{ give: 'coupling' }, { go: 'seam' }] }]
};

const WATER = ['hers', 'to-you', 'yours', 'to-her'] as const;
const RIDER = ['deck', 'raft', 'ledge', 'out'] as const;

/**
 * The ballast tank in both layers: hold the hatch she pushed open at her high water, and the water at yours.
 *
 * Why hold (the only power that reaches anything here): her hatch falls shut the beat after her water sinks, yours a beat
 * later, long before your water is high; and climbing onto the ledge and out takes two moves at high water, which lasts one
 * beat. Both held at once is the calm way; one after the other also works for a quick climber.
 */
export const TWIN_TANK: TimeRoom = {
  id: 'twin-tank',
  scene: 'twin-tank',
  needs: { powers: 1 },
  objects: [
    // One body of water, swinging between the layers. Marked for hold.
    { id: 'ballast', hs: 'water', states: WATER, next: loop(WATER), holdable: true },
    // Your top hatch: what hers was a beat ago (not marked).
    echoOf('hatch-a', 'hatch-a', 'shut', 'open', at('hatch-b', 'shut')),
    // Her top hatch: she pushes it open when her water is high; it falls shut as she sinks. Marked for hold.
    { id: 'hatch-b', hs: 'hatch-b', states: ['shut', 'open'], next: { shut: 'shut', open: 'shut' }, holdable: true },
    // You, on the tank's floor, on the raft, on the ledge, out (not marked).
    { id: 'rider', hs: 'raft', states: RIDER, next: stay(RIDER) }
  ],
  rules: [
    { when: all(at('ballast', 'hers'), at('hatch-b', 'shut')), then: [{ obj: 'hatch-b', to: 'open' }] },
    // The water falls away under the ledge: you slide back onto the raft (harmless).
    { when: all(at('rider', 'ledge'), not(at('ballast', 'yours'))), then: [{ obj: 'rider', to: 'raft' }] }
  ],
  stages: [{ entry: { ballast: 'to-you' }, goal: at('rider', 'out'), solved: [{ give: 'seal-key' }, { learn: 'founders-key' }, { go: 'seam' }] }]
};

const DOOR_B = ['shut', 'still', 'opening', 'open'] as const;
const EDGE = ['whole', 'fraying', 'torn'] as const;
const GOER = ['here', 'seam', 'through'] as const;
const passable = all(at('door-a', 'ajar'), not(at('door-b', 'open')), not(at('edge', 'torn')));

/**
 * The seam doors: yours ajar while hers is shut, held for two moves, the seam's edge slowed.
 *
 * Why a power at all (P15): your door stands ajar for one beat only (the beat after hers was open), and crossing takes two
 * moves. Held, it stays; while it is ajar the edge frays and tears unless it is slowed or you go at once.
 */
export const TWIN_DOORS: TimeRoom = {
  id: 'twin-doors',
  scene: 'twin-doors',
  needs: { powers: 1 },
  objects: [
    // Your door: ajar where hers was open a beat ago. Marked for hold (this copy is a real door too).
    { ...echoOf('door-a', 'door-a', 'closed', 'ajar', not(at('door-b', 'open'))), holdable: true },
    // Her door, on its own rhythm (not marked: she works it).
    { id: 'door-b', hs: 'door-b', states: DOOR_B, next: loop(DOOR_B) },
    // The seam's edge: it frays while your door is ajar. Marked for slow.
    { id: 'edge', hs: 'edge', states: EDGE, next: chain(EDGE), scalable: 'slow', trigger: at('door-a', 'ajar') },
    // You (not marked).
    { id: 'goer', hs: 'way', states: GOER, next: stay(GOER) }
  ],
  rules: [
    // Both doors open, yours shut, or the edge torn: the seam throws you back (harmless).
    { when: all(at('goer', 'seam'), any(at('door-a', 'closed'), at('door-b', 'open'), at('edge', 'torn'))), then: [{ obj: 'goer', to: 'here' }] },
    // Behind a closed door the edge mends.
    { when: all(at('door-a', 'closed'), at('edge', 'fraying')), then: [{ obj: 'edge', to: 'whole' }] }
  ],
  stages: [{ goal: at('goer', 'through'), failure: at('edge', 'torn'), solved: [{ set: 'seam-crossed', to: 1 }, { go: 'joint' }] }]
};

export const LAYERS_SCENES: readonly Scene[] = [
  {
    id: 'seam',
    region: 'seam',
    era: 'now',
    timeless: true,
    onEnter: [{ when: { not: { visited: 'twin-lab' } } }, { when: { not: { room: 'twin-lab' } } }, { when: { not: { room: 'twin-tank' } } }, {}],
    hotspots: [
      { id: 'clocks', shape: S.seam.clocks, on: { examine: [{ then: [{ learn: 'drift-clock' }] }] } },
      { id: 'window', shape: S.seam.window, on: { examine: [{}] } },
      { id: 'chief', shape: S.seam.chief, on: { talk: [{ then: [{ dialogue: 'chief-seam' }] }] } },
      { id: 'speaker', shape: S.seam.speaker, on: { talk: [{}] } },
      { id: 'lab-door', shape: S.seam['lab-door'], on: { use: [{ when: { room: 'twin-lab' } }, { then: [{ go: 'twin-lab' }] }] } },
      { id: 'tank-hatch', shape: S.seam['tank-hatch'], on: { use: [{ when: { room: 'twin-tank' } }, { when: { room: 'twin-lab' }, then: [{ go: 'twin-tank' }] }, {}] } },
      { id: 'seam-doors', shape: S.seam['seam-doors'], on: { use: [{ when: { all: [{ room: 'twin-tank' }, { flag: 'seam-plan' }] }, then: [{ go: 'twin-doors' }] }, {}] } }
    ]
  },
  {
    id: 'twin-lab',
    region: 'seam',
    era: 'now',
    map: false,
    timeless: true,
    hotspots: [
      { id: 'rod-b', shape: S['twin-lab']['rod-b'] },
      { id: 'rod-a', shape: S['twin-lab']['rod-a'] },
      { id: 'clamp', shape: S['twin-lab'].clamp },
      { id: 'out', shape: S['twin-lab'].out, on: { use: [{ then: [{ go: 'seam' }] }] } }
    ]
  },
  {
    id: 'twin-tank',
    region: 'seam',
    era: 'now',
    map: false,
    timeless: true,
    hotspots: [
      { id: 'water', shape: S['twin-tank'].water },
      { id: 'hatch-a', shape: S['twin-tank']['hatch-a'] },
      { id: 'hatch-b', shape: S['twin-tank']['hatch-b'] },
      {
        id: 'raft',
        shape: S['twin-tank'].raft,
        // The raft and the way up: right in every state (checker rule P17).
        timeless: true,
        on: {
          use: [
            { when: all(at('rider', 'deck'), at('ballast', 'hers')), then: [{ obj: 'rider', to: 'raft' }] },
            { when: all(at('rider', 'raft'), at('ballast', 'yours')), then: [{ obj: 'rider', to: 'ledge' }] },
            { when: all(at('rider', 'ledge'), at('hatch-a', 'open')), then: [{ obj: 'rider', to: 'out' }] },
            { when: at('rider', 'deck') },
            {}
          ]
        }
      },
      { id: 'out', shape: S['twin-tank'].out, on: { use: [{ then: [{ go: 'seam' }] }] } }
    ]
  },
  {
    id: 'twin-doors',
    region: 'seam',
    era: 'now',
    map: false,
    timeless: true,
    hotspots: [
      { id: 'door-a', shape: S['twin-doors']['door-a'] },
      { id: 'door-b', shape: S['twin-doors']['door-b'] },
      { id: 'edge', shape: S['twin-doors'].edge },
      {
        id: 'way',
        shape: S['twin-doors'].way,
        timeless: true,
        on: {
          use: [
            { when: all(at('goer', 'here'), passable), then: [{ obj: 'goer', to: 'seam' }] },
            { when: all(at('goer', 'seam'), passable), then: [{ obj: 'goer', to: 'through' }] },
            {}
          ]
        }
      },
      { id: 'out', shape: S['twin-doors'].out, on: { use: [{ then: [{ go: 'seam' }] }] } }
    ]
  }
];

const back = (id: string) => ({ id, options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] });

/** The older chief through the seam: the rule of the beat, how she came along; then the plan (P2). */
export const CHIEF_SEAM: Dialogue = {
  id: 'chief-seam',
  nodes: [
    {
      id: 'hello',
      options: [
        { id: 'rule', next: 'rule' },
        { id: 'here', next: 'here' },
        { id: 'tie', when: { all: [{ knows: 'in-step' }, { not: { flag: 'seam-plan' } }] }, next: 'tie', then: [{ set: 'seam-plan', to: 1 }] },
        { id: 'bye', next: null }
      ]
    },
    back('rule'),
    back('here'),
    back('tie')
  ]
};

export const LAYERS_GOALS: readonly Goal[] = [
  { id: 'seam-rod', active: { visited: 'seam' }, done: { room: 'twin-lab' } },
  { id: 'seam-key', active: { room: 'twin-lab' }, done: { room: 'twin-tank' } },
  { id: 'seam-why', active: { visited: 'seam' }, done: { flag: 'seam-plan' } },
  { id: 'seam-cross', active: { all: [{ room: 'twin-tank' }, { flag: 'seam-plan' }] }, done: { flag: 'seam-crossed' } }
];
