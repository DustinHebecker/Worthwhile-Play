import type { Dialogue, Goal, Scene, Shape, TimeRoom } from '@wp/adventure-engine';
import { all, any, at, chain, echoOf, loop, not, stay } from './layers';

/**
 * Adventure B, chapter 12 (docs/design/adventures.md § 10.2): *converging the layers*, in the station `now`, region
 * `joint`: the anchor under the ninth pylon, where both layers hang on one line.
 *
 * - **The anchor, twice** (`joint`, hub): the older chief stands beside the technician, half see-through. The coupling rod
 *   saved in chapter 11 ties the layers together (`tied`): from now on they no longer drift. Three rings turn round the
 *   line, each on its own beat (`ring-marks`); the chief knows what a tuner's tricks cost (`her-beat`: a held beat makes a
 *   thing one beat late, a rewound one two). **Deduction**: the two ⇒ which ring needs what (`ring-plan`).
 * - **Catwalk, in step** (`in-step`, time room, **hold + slow at once**, `needs: { powers: 2, capacity: 2 }`): you walk in
 *   your layer, she in hers, always one plank behind you. The steam crosses your planks, a swinging arm hers. Whoever is
 *   hit, both start over: you are walking for two.
 * - **Three rings** (`three-rings`, time room, **hold + rewind**, `needs: { powers: 2 }`): bring your ring, hers and the
 *   founders' to the mark on the same beat. Hers is a beat early and takes only hold; the founders' is two beats early
 *   and takes only rewind. New: a power used for what it *costs* — delays added up.
 * - **The splice** (`splice`, time room, real time, **all four powers, four effects at once**, `needs: { powers: 4,
 *   capacity: 4 }`): close the tie round the line in both layers. It closes only hastened, only while the pull is slack in
 *   her layer and, a beat later, in yours, and only round a whole strand; the strand parts under the pull, where no hold
 *   grips it, so it has to be rewound once the pull is slack and then held; and closing it strikes a spark that has to be
 *   slowed. Solving sets the station fact `layers-one` (the two layers of the night are one, clue `one-night`) and ends
 *   the chapter.
 */

/** Hotspot shapes in scene units (1600 × 900); the art draws its objects at the same places. */
export const JOINT_SHAPES = {
  joint: {
    anchor: { x: 620, y: 120, w: 340, h: 420 },
    rings: { x: 180, y: 120, w: 360, h: 300 },
    chief: { x: 1000, y: 340, w: 210, h: 420 },
    catwalk: { x: 20, y: 500, w: 250, h: 330 },
    'ring-stair': { x: 330, y: 540, w: 230, h: 280 },
    'splice-way': { x: 1290, y: 240, w: 280, h: 540 }
  },
  'in-step': {
    steam: { x: 340, y: 90, w: 380, h: 240 },
    arm: { x: 880, y: 90, w: 400, h: 240 },
    walk: { x: 160, y: 360, w: 1240, h: 150 },
    her: { x: 160, y: 560, w: 1240, h: 130 },
    out: { x: 20, y: 730, w: 180, h: 150 }
  },
  'three-rings': {
    'ring-a': { x: 100, y: 220, w: 420, h: 420 },
    'ring-b': { x: 590, y: 220, w: 420, h: 420 },
    'ring-c': { x: 1080, y: 220, w: 420, h: 420 },
    out: { x: 20, y: 720, w: 180, h: 160 }
  },
  splice: {
    'pull-a': { x: 140, y: 120, w: 260, h: 380 },
    'pull-b': { x: 1200, y: 120, w: 260, h: 380 },
    strand: { x: 880, y: 160, w: 260, h: 380 },
    tie: { x: 520, y: 220, w: 300, h: 340 },
    spark: { x: 560, y: 610, w: 260, h: 170 },
    out: { x: 20, y: 720, w: 180, h: 160 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = JOINT_SHAPES;
const YOU = ['start', 'first', 'second', 'third', 'end'] as const;
const planks = [0, 1, 2, 3] as const;

/**
 * The catwalk in both layers: you lead, she follows one plank behind.
 *
 * Why both at once (P15/P16): your three planks take three beats without a blast, but the steam blasts one beat in three,
 * so it must be slowed; her first and second need the arm away for two beats, and it is away one beat in four, so it
 * must be held — while you are already on yours.
 */
export const IN_STEP: TimeRoom = {
  id: 'in-step',
  scene: 'in-step',
  needs: { powers: 2, capacity: 2 },
  objects: [
    // The swinging arm over her planks. Marked for hold.
    { id: 'arm-b', hs: 'arm', states: ['across', 'swinging', 'away', 'returning'], next: loop(['across', 'swinging', 'away', 'returning']), holdable: true },
    // The chief, one plank behind you (not marked).
    { id: 'she-b', hs: 'her', states: YOU, next: chain(YOU), trigger: any(...planks.map((i) => all(at('she-b', YOU[i]), at('you-a', ...YOU.slice(Math.min(i + 2, 4)))))) },
    // The steam over your planks. Marked for slow and hasten.
    { id: 'steam-a', hs: 'steam', states: ['calm', 'hiss', 'blast'], next: loop(['calm', 'hiss', 'blast']), scalable: true },
    // You (not marked).
    { id: 'you-a', hs: 'walk', states: YOU, next: stay(YOU) }
  ],
  // The blast on any of your planks, the arm on her first and second: both of you step back to the start.
  rules: [
    {
      when: any(all(at('you-a', 'first', 'second', 'third'), at('steam-a', 'blast')), all(at('she-b', 'first', 'second'), not(at('arm-b', 'away')))),
      then: [{ obj: 'you-a', to: 'start' }, { obj: 'she-b', to: 'start' }]
    }
  ],
  stages: [{ goal: at('she-b', 'end'), solved: [{ go: 'joint' }] }]
};

const HEADINGS = ['mark', 'past', 'far', 'near'] as const;

/**
 * Three rings, a beat apart each: bring them to the mark together.
 *
 * Why both powers (P15): the rings turn alike, so left alone they never meet; hers can only be held (a beat late per held
 * beat), the founders' only rewound (a beat late per frame, and one for the rewinding itself).
 */
export const THREE_RINGS: TimeRoom = {
  id: 'three-rings',
  scene: 'three-rings',
  needs: { powers: 2 },
  objects: [
    // Your ring (not marked: it keeps the time).
    { id: 'ring-a', hs: 'ring-a', states: HEADINGS, next: loop(HEADINGS) },
    // Her ring, a beat early. Marked for hold.
    { id: 'ring-b', hs: 'ring-b', states: HEADINGS, next: loop(HEADINGS), holdable: true },
    // The founders' ring, two beats early. Marked for rewind.
    { id: 'ring-c', hs: 'ring-c', states: HEADINGS, next: loop(HEADINGS), rewindable: true }
  ],
  stages: [{ entry: { 'ring-a': 'past', 'ring-b': 'far', 'ring-c': 'near' }, goal: all(at('ring-a', 'mark'), at('ring-b', 'mark'), at('ring-c', 'mark')), solved: [{ go: 'joint' }] }]
};

const PULL = ['slack', 'rising', 'full', 'ebbing'] as const;
const TIE = ['open', 'closing', 'nearly', 'closed'] as const;
const STRAND = ['whole', 'parted'] as const;
const SPARK = ['dark', 'glowing', 'arc'] as const;
const slackBoth = all(at('pull-a', 'easy'), at('pull-b', 'slack'));

/**
 * The splice: all four powers, four effects at once, in both layers.
 *
 * Why (P15/P16): the tie closes only hastened, in three stages, and starts over when the pull comes back in either layer
 * or the strand is not whole; slack lasts one beat, so her pull is held (yours follows a beat later); the strand parts
 * within the first beat and refuses every hold while your side still pulls, so it is rewound at slack and held then;
 * and the spark, rising while the tie closes, arcs on its second rise unless slowed.
 */
export const SPLICE: TimeRoom = {
  id: 'splice',
  scene: 'splice',
  needs: { powers: 4, capacity: 4 },
  realtime: true,
  objects: [
    // The pull in your layer: a beat behind hers (not marked).
    echoOf('pull-a', 'pull-a', 'easy', 'pulling', at('pull-b', 'slack')),
    // The pull in her layer. Marked for hold.
    { id: 'pull-b', hs: 'pull-b', states: PULL, next: loop(PULL), holdable: true },
    // The spark, while the tie closes. Marked for slow and hasten.
    { id: 'spark', hs: 'spark', states: SPARK, next: chain(SPARK), scalable: true, trigger: all(slackBoth, at('strand-b', 'whole')) },
    // The strand of the line in her layer: under the pull it parts within a beat. Marked for hold and rewind.
    { id: 'strand-b', hs: 'strand', states: STRAND, next: chain(STRAND), holdable: true, rewindable: true, blocked: [{ power: 'hold', when: at('pull-a', 'pulling') }] },
    // The tie round the line. Marked for slow and hasten.
    { id: 'tie', hs: 'tie', states: TIE, next: chain(TIE), every: 8, rest: ['open', 'closing', 'nearly'], scalable: true, trigger: all(slackBoth, at('strand-b', 'whole'), not(at('spark', 'arc'))) }
  ],
  rules: [{ when: all(any(at('pull-a', 'pulling'), not(at('strand-b', 'whole'))), at('tie', 'closing', 'nearly')), then: [{ obj: 'tie', to: 'open' }] }],
  stages: [
    {
      entry: { 'pull-a': 'pulling', 'pull-b': 'rising' },
      goal: at('tie', 'closed'),
      failure: at('spark', 'arc'),
      solved: [{ learn: 'one-night' }, { set: 'layers-one', to: 1 }, { go: 'last-bay' }]
    }
  ]
};

export const JOINT_SCENES: readonly Scene[] = [
  {
    id: 'joint',
    region: 'joint',
    era: 'now',
    timeless: true,
    onEnter: [{ when: { not: { visited: 'in-step' } } }, { when: { not: { room: 'in-step' } } }, { when: { not: { room: 'three-rings' } } }, {}],
    hotspots: [
      {
        id: 'anchor',
        shape: S.joint.anchor,
        // The two halves of the line, apart and then tied (checker rule P17).
        on: { examine: [{ when: { not: { flag: 'tied' } } }, {}] },
        items: { coupling: [{ then: [{ take: 'coupling' }, { set: 'tied', to: 1 }] }] }
      },
      { id: 'rings', shape: S.joint.rings, on: { examine: [{ then: [{ learn: 'ring-marks' }] }] } },
      { id: 'chief', shape: S.joint.chief, on: { talk: [{ then: [{ dialogue: 'chief-joint' }] }] } },
      { id: 'catwalk', shape: S.joint.catwalk, on: { use: [{ when: { room: 'in-step' } }, { when: { flag: 'tied' }, then: [{ go: 'in-step' }] }, {}] } },
      { id: 'ring-stair', shape: S.joint['ring-stair'], on: { use: [{ when: { room: 'three-rings' } }, { when: { all: [{ room: 'in-step' }, { knows: 'ring-plan' }] }, then: [{ go: 'three-rings' }] }, {}] } },
      { id: 'splice-way', shape: S.joint['splice-way'], on: { use: [{ when: { room: 'three-rings' }, then: [{ go: 'splice' }] }, {}] } }
    ]
  },
  {
    id: 'in-step',
    region: 'joint',
    era: 'now',
    map: false,
    timeless: true,
    hotspots: [
      { id: 'steam', shape: S['in-step'].steam },
      { id: 'arm', shape: S['in-step'].arm },
      { id: 'her', shape: S['in-step'].her },
      { id: 'walk', shape: S['in-step'].walk, timeless: true, on: { use: [...planks.map((i) => ({ when: at('you-a', YOU[i]), then: [{ obj: 'you-a', to: YOU[i + 1] as string }] })), {}] } },
      { id: 'out', shape: S['in-step'].out, on: { use: [{ then: [{ go: 'joint' }] }] } }
    ]
  },
  {
    id: 'three-rings',
    region: 'joint',
    era: 'now',
    map: false,
    timeless: true,
    hotspots: [
      { id: 'ring-a', shape: S['three-rings']['ring-a'] },
      { id: 'ring-b', shape: S['three-rings']['ring-b'] },
      { id: 'ring-c', shape: S['three-rings']['ring-c'] },
      { id: 'out', shape: S['three-rings'].out, on: { use: [{ then: [{ go: 'joint' }] }] } }
    ]
  },
  {
    id: 'splice',
    region: 'joint',
    era: 'now',
    map: false,
    timeless: true,
    hotspots: [
      { id: 'pull-a', shape: S.splice['pull-a'] },
      { id: 'pull-b', shape: S.splice['pull-b'] },
      { id: 'strand', shape: S.splice.strand },
      { id: 'tie', shape: S.splice.tie },
      { id: 'spark', shape: S.splice.spark },
      { id: 'out', shape: S.splice.out, on: { use: [{ then: [{ go: 'joint' }] }] } }
    ]
  }
];

const back = (id: string) => ({ id, options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] });

/** The older chief at the anchor: how the layers meet, what a tuner's tricks cost in beats, and what becomes of her. */
export const CHIEF_JOINT: Dialogue = {
  id: 'chief-joint',
  nodes: [
    {
      id: 'hello',
      options: [
        { id: 'how', next: 'how' },
        { id: 'beats', next: 'beats', then: [{ learn: 'her-beat' }] },
        { id: 'after', next: 'after' },
        { id: 'bye', next: null }
      ]
    },
    back('how'),
    back('beats'),
    back('after')
  ]
};

export const JOINT_GOALS: readonly Goal[] = [
  { id: 'joint-tie', active: { visited: 'joint' }, done: { flag: 'tied' } },
  { id: 'joint-walk', active: { flag: 'tied' }, done: { room: 'in-step' } },
  { id: 'joint-rings', active: { room: 'in-step' }, done: { room: 'three-rings' } },
  { id: 'joint-splice', active: { room: 'three-rings' }, done: { flag: 'layers-one' } }
];
