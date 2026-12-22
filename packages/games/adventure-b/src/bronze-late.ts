import type { Cond, Dialogue, Goal, Scene, Shape, TimeRoom } from '@wp/adventure-engine';

/**
 * Adventure B, chapter 8 (docs/design/adventures.md § 10.2): *the hill, generations later*, era `bronze-late` (after the
 * Bronze-Age site of chapter 2, before the harbour town), region `site-late`.
 *
 * When the brig settles on the keel blocks (end of chapter 7), the green hill above the harbour shimmers like a fold, and
 * the fold carries the technician back to the hill of chapter 2 — generations after the stone was raised. The places of
 * chapter 2 are revisited as scenes of the same locations in this era, changed and with new elements: the circle is
 * overgrown, an oak grows out of the quarry's cleft beside the slab you crossed, willow stakes stand along the river
 * bend where the beam lay, and the slope under the circle is slipping. The elder's people are the grandchildren's
 * grandchildren; there is still no shared language.
 *
 * - **Hill** (`hill-late`, hub): the keeper of the stones answers gestures. The story post shows **two** strangers with
 *   the tuner's diamond: one came the day before and cut the diamond into the stone where it lay; the other raised it
 *   (clue `hill-strangers`). The stone you raised still stands (link `stone-stands`), and the scratch is there: it runs on
 *   under the packing stones at its foot, so it was cut before the stone stood (clue `diamond-scratch`). **Deduction**:
 *   the two clues ⇒ you are the one who raised it, not the one who cut the mark (`raiser`). Shown to the keeper (P2:
 *   you act out the raising), she trusts you with the hill's seed basket.
 * - **Quarry** (`quarry-late`, time room, **hasten + rewind**, `needs: { powers: 2 }`): an oak sapling grows out of the
 *   cleft beside the old slab; above, the last old oak of the hill leans over the brink and drops its acorns into the
 *   cleft. Put the basket in the sapling's fork and hasten its generations: the growing oak lifts the basket up under the
 *   old oak's boughs, where it fills; hastened on, the oak grows old and falls, and the acorns spill into the cleft. Take
 *   its years back with rewind: it shrinks to a sapling and brings the full basket down within reach. New: growth as a
 *   lift — a loose thing rides its host *forward*, carried up by the host's own growth (every earlier rider moved by a
 *   rewind: raft, crate, pallet), and the same host brings it down again when its years are taken back.
 * - **River bend** (`river-late`, time room, **hold + rewind**, `needs: { powers: 2 }`): the river is eating the hill's
 *   foot. The keeper's people have driven willow stakes along the bend: rooted, they make a living fence, and a flood
 *   leaves its silt behind it; two floods' silt build the bank. But unrooted stakes are torn out by a flood, and willows
 *   grown tall and top-heavy topple in one and tear the bank. One flood comes; take it back after it has passed and it
 *   comes again — its silt stays (rewind as a replay: a process run twice to add up its effect). Meanwhile hold the
 *   willows at the age where they are rooted but still low (hold keeps a living thing at an age).
 * - **Slope below the circle** (`circle-late`, time room, real time, **hold + slow + hasten at once**, `needs: { powers: 3,
 *   capacity: 3 }`): the slope creeps towards its slide; plant the acorns and hasten the grove through generations until
 *   its roots bind the slope. But nothing grows in winter: hold the year in a growing season (a season as the condition
 *   another object's growth needs), slow the slope (marked for slow and hasten only: nothing holds a hillside) and hasten
 *   the grove, all three at once. Solving sets the era fact `grove-grown`; the link `grove-steady` carries it on (the
 *   hill stands steady for the founders; read in chapter 9 by the anchor's gauge). The chapter ends there: the air over the
 *   circle folds and carries the technician along a trail of small diamonds into the station now (chapter 9, `trail.ts`).
 *
 * Forward causality (T7): the hill generations later lies before the harbour town, so nothing here reads a fact of the
 * harbour, the harbour decades later, the founding, the calibration night or the station now; it reads `stone-raised`
 * (link `stone-stands`) and what the technician knows and carries.
 */

/** Hotspot shapes in scene units (1600 × 900); the art draws its objects at the same places. */
export const BRONZE_LATE_SHAPES = {
  'hill-late': {
    stones: { x: 900, y: 60, w: 560, h: 240 },
    post: { x: 120, y: 300, w: 220, h: 340 },
    keeper: { x: 560, y: 400, w: 220, h: 340 },
    slope: { x: 900, y: 330, w: 420, h: 220 },
    'quarry-path': { x: 20, y: 690, w: 300, h: 190 },
    'river-path': { x: 1280, y: 620, w: 300, h: 260 },
    'circle-path': { x: 1340, y: 330, w: 240, h: 250 }
  },
  'quarry-late': {
    'old-oak': { x: 40, y: 40, w: 520, h: 260 },
    oak: { x: 620, y: 140, w: 360, h: 560 },
    basket: { x: 700, y: 560, w: 200, h: 150 },
    slab: { x: 980, y: 700, w: 560, h: 150 },
    out: { x: 20, y: 690, w: 200, h: 180 }
  },
  'river-late': {
    water: { x: 640, y: 160, w: 940, h: 340 },
    withies: { x: 360, y: 420, w: 560, h: 200 },
    bank: { x: 220, y: 640, w: 800, h: 220 },
    landing: { x: 40, y: 120, w: 330, h: 200 },
    out: { x: 20, y: 680, w: 180, h: 190 }
  },
  'circle-late': {
    year: { x: 40, y: 40, w: 300, h: 260 },
    stones: { x: 500, y: 40, w: 640, h: 230 },
    grove: { x: 380, y: 360, w: 700, h: 300 },
    slope: { x: 1120, y: 320, w: 460, h: 520 },
    down: { x: 20, y: 700, w: 200, h: 180 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = BRONZE_LATE_SHAPES;
const stay = (states: readonly string[]): Record<string, string> => Object.fromEntries(states.map((st) => [st, st]));
const loop = (states: readonly string[]): Record<string, string> => Object.fromEntries(states.map((st, i) => [st, states[(i + 1) % states.length] as string]));
const is = (obj: string, ...states: string[]): Cond => ({ any: states.map((st) => ({ obj, is: st })) });
const got = (item: string): Cond => ({ any: [{ has: item }, { used: item }] });

const OAK = ['sapling', 'young', 'tall', 'old', 'fallen'] as const;
const SEED_BASKET = ['ground', 'fork', 'full', 'spilled', 'carried'] as const;

/**
 * The quarry, generations later: the oak's growth lifts the basket to the old oak's acorns; its years taken back bring
 * it down.
 *
 * Why both powers (P15): the oak grows only while hastened (every stage rests, one a hastened beat), so without hasten
 * the basket never rises; once it is full up there, only a rewind brings it within reach — hastened on, the oak grows old
 * and falls, and the acorns spill into the cleft (the harmless failure).
 */
export const QUARRY_LATE: TimeRoom = {
  id: 'quarry-late',
  scene: 'quarry-late',
  needs: { powers: 2 },
  objects: [
    // The oak in the cleft: generations go by only while hastened. Marked for slow, hasten and rewind.
    { id: 'oak', hs: 'oak', states: OAK, next: { sapling: 'young', young: 'tall', tall: 'old', old: 'fallen', fallen: 'fallen' }, every: 8, rest: ['sapling', 'young', 'tall', 'old'], scalable: true, rewindable: true },
    // The keeper's seed basket: in the fork it rides on the oak, up and down (rule T4; not marked).
    { id: 'seed-basket', hs: 'basket', states: SEED_BASKET, next: stay(SEED_BASKET), restsOn: { fork: 'oak', full: 'oak' } }
  ],
  rules: [
    // Lifted under the old oak's boughs, the basket catches the falling acorns.
    { when: { all: [{ obj: 'oak', is: 'tall' }, { obj: 'seed-basket', is: 'fork' }] }, then: [{ obj: 'seed-basket', to: 'full' }] },
    // The oak falls with the basket in its fork: the acorns spill into the cleft.
    { when: { all: [{ obj: 'oak', is: 'fallen' }, is('seed-basket', 'fork', 'full')] }, then: [{ obj: 'seed-basket', to: 'spilled' }] }
  ],
  stages: [
    {
      goal: { obj: 'seed-basket', is: 'carried' },
      failure: { obj: 'seed-basket', is: 'spilled' },
      solved: [{ take: 'basket' }, { give: 'acorns' }, { go: 'hill-late' }]
    }
  ]
};

const WITHIES = ['cuttings', 'rooted', 'thicket', 'tall'] as const;
const BEND_FLOOD = ['low', 'rising', 'flood', 'ebbing', 'spent'] as const;
const BANK = ['cut', 'silting', 'silted', 'building', 'built', 'washed'] as const;
const flood: Cond = { obj: 'bend-flood', is: 'flood' };
const rooted = is('withies', 'rooted', 'thicket');

/**
 * The river bend, generations later: two floods' silt behind a living willow fence build the bank — the one flood taken
 * back and let come again, the willows held at the age where they root but stay low.
 *
 * Why both powers (P15): only one flood comes (it is spent afterwards), and one flood's silt is half a bank; a rewind
 * brings it back. Left alone, the willows grow tall in three beats, and the next flood can come no sooner than the fourth,
 * so they topple in it and tear the bank — unless held while still low.
 */
export const RIVER_LATE: TimeRoom = {
  id: 'river-late',
  scene: 'river-late',
  needs: { powers: 2 },
  objects: [
    // The bank at the bend (not marked): silt settles behind the rooted fence once a flood has passed.
    { id: 'bank', hs: 'bank', states: BANK, next: stay(BANK) },
    // The year's flood: low water, rising, the flood, ebbing, spent. Marked for rewind only.
    { id: 'bend-flood', hs: 'water', states: BEND_FLOOD, next: { low: 'rising', rising: 'flood', flood: 'ebbing', ebbing: 'spent', spent: 'spent' }, rewindable: true },
    // The willow stakes, a year a beat in the bend's fold: rooted, a low thicket, then tall. Marked for hold only.
    { id: 'withies', hs: 'withies', states: WITHIES, next: { cuttings: 'rooted', rooted: 'thicket', thicket: 'tall', tall: 'tall' }, holdable: true }
  ],
  rules: [
    // A flood tears out stakes that have not rooted, or topples top-heavy willows: the bank is washed away.
    { when: { all: [flood, is('withies', 'cuttings', 'tall'), is('bank', 'cut', 'silted')] }, then: [{ obj: 'bank', to: 'washed' }] },
    // A flood through a rooted fence leaves its silt behind it.
    { when: { all: [flood, rooted, { obj: 'bank', is: 'cut' }] }, then: [{ obj: 'bank', to: 'silting' }] },
    { when: { all: [flood, rooted, { obj: 'bank', is: 'silted' }] }, then: [{ obj: 'bank', to: 'building' }] },
    // Once the flood has gone down, the silt settles.
    { when: { all: [{ not: flood }, { obj: 'bank', is: 'silting' }] }, then: [{ obj: 'bank', to: 'silted' }] },
    { when: { all: [{ not: flood }, { obj: 'bank', is: 'building' }] }, then: [{ obj: 'bank', to: 'built' }] }
  ],
  stages: [{ goal: { obj: 'bank', is: 'built' }, failure: { obj: 'bank', is: 'washed' }, solved: [{ go: 'hill-late' }] }]
};

const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
const GROVE = ['bare', 'seeded', 'seedlings', 'saplings', 'wood'] as const;
const SLIP = ['creeping', 'slumping', 'sliding', 'slid', 'bound'] as const;

/**
 * The slope below the circle: plant the acorns, hasten the grove through generations until its roots bind the slope —
 * with the year held in a growing season (nothing grows in winter) and the slope slowed, all three at once.
 *
 * Why three powers, three at once (P15/P16): the grove grows only while hastened and not in winter; at normal speed the
 * slope slides in four beats, sooner than planting and three hastened growing beats allow, so it must be slowed from the
 * start; and the slowed slope still slides before a grove whose growth stops for a winter, so the year must be held.
 */
export const CIRCLE_LATE: TimeRoom = {
  id: 'circle-late',
  scene: 'circle-late',
  needs: { powers: 3, capacity: 3 },
  realtime: true,
  objects: [
    // The grove: generations go by only while hastened, and only while the year is not in winter. Marked for slow and hasten.
    { id: 'grove', hs: 'grove', states: GROVE, next: { bare: 'bare', seeded: 'seedlings', seedlings: 'saplings', saplings: 'wood', wood: 'wood' }, every: 8, rest: ['seeded', 'seedlings', 'saplings'], scalable: true, trigger: { not: { obj: 'seasons', is: 'winter' } } },
    // The year on the hill, a season every two beats. Marked for hold only.
    { id: 'seasons', hs: 'year', states: SEASONS, next: loop(SEASONS), every: 4, holdable: true },
    // The slope under the circle, creeping towards its slide. Marked for slow and hasten (nothing holds a hillside).
    { id: 'slip', hs: 'slope', states: SLIP, next: { creeping: 'slumping', slumping: 'sliding', sliding: 'slid', slid: 'slid', bound: 'bound' }, scalable: true }
  ],
  rules: [
    // The grown wood's roots bind the slope.
    { when: { all: [{ obj: 'grove', is: 'wood' }, is('slip', 'creeping', 'slumping', 'sliding')] }, then: [{ obj: 'slip', to: 'bound' }] }
  ],
  stages: [
    {
      entry: { seasons: 'summer' },
      goal: { obj: 'slip', is: 'bound' },
      failure: { obj: 'slip', is: 'slid' },
      solved: [{ take: 'acorns' }, { set: 'grove-grown', to: 1 }, { travelEra: 'now', at: 'keel' }]
    }
  ]
};

export const BRONZE_LATE_SCENES: readonly Scene[] = [
  {
    id: 'hill-late',
    region: 'site-late',
    era: 'bronze-late',
    location: 'hill',
    onEnter: [{ when: { not: { visited: 'quarry-late' } } }, { when: { not: { room: 'quarry-late' } } }, { when: { not: { room: 'river-late' } } }, {}],
    hotspots: [
      // The stone you raised still stands (T7), and the diamond is cut into it below the packing line.
      { id: 'stones', shape: S['hill-late'].stones, on: { examine: [{ when: { link: 'stone-stands' }, then: [{ learn: 'diamond-scratch' }] }] } },
      { id: 'post', shape: S['hill-late'].post, on: { examine: [{ then: [{ learn: 'hill-strangers' }] }] } },
      { id: 'keeper', shape: S['hill-late'].keeper, on: { talk: [{ then: [{ dialogue: 'keeper' }] }] }, items: { cap: [{}] } },
      { id: 'slope', shape: S['hill-late'].slope },
      {
        id: 'quarry-path',
        shape: S['hill-late']['quarry-path'],
        on: { use: [{ when: { room: 'quarry-late' } }, { when: { has: 'basket' }, then: [{ go: 'quarry-late' }] }, {}] }
      },
      {
        id: 'river-path',
        shape: S['hill-late']['river-path'],
        on: { use: [{ when: { room: 'river-late' } }, { when: { room: 'quarry-late' }, then: [{ go: 'river-late' }] }, {}] }
      },
      {
        id: 'circle-path',
        shape: S['hill-late']['circle-path'],
        on: { use: [{ when: { room: 'river-late' }, then: [{ go: 'circle-late' }] }, {}] }
      }
    ]
  },
  {
    id: 'quarry-late',
    region: 'site-late',
    era: 'bronze-late',
    location: 'quarry',
    // Chapters are one way and a solved room stays behind: no map travel into or out of a room scene.
    map: false,
    // Its description names nothing that changes here (checker rule P18; the oak's growth is the time panel's).
    timeless: true,
    hotspots: [
      { id: 'old-oak', shape: S['quarry-late']['old-oak'] },
      { id: 'oak', shape: S['quarry-late'].oak },
      {
        id: 'basket',
        shape: S['quarry-late'].basket,
        // What the basket is and how it rides: right in every state (checker rule P17).
        timeless: true,
        items: { basket: [{ when: { all: [{ obj: 'seed-basket', is: 'ground' }, { obj: 'oak', is: 'sapling' }] }, then: [{ obj: 'seed-basket', to: 'fork' }] }, { when: { obj: 'seed-basket', is: 'ground' } }, {}] },
        on: { take: [{ when: { all: [{ obj: 'seed-basket', is: 'full' }, { obj: 'oak', is: 'sapling' }] }, then: [{ obj: 'seed-basket', to: 'carried' }] }, { when: { obj: 'seed-basket', is: 'full' } }, {}] }
      },
      { id: 'slab', shape: S['quarry-late'].slab },
      { id: 'out', shape: S['quarry-late'].out, on: { use: [{ then: [{ go: 'hill-late' }] }] } }
    ]
  },
  {
    id: 'river-late',
    region: 'site-late',
    era: 'bronze-late',
    location: 'river',
    map: false,
    hotspots: [
      { id: 'water', shape: S['river-late'].water },
      { id: 'withies', shape: S['river-late'].withies },
      { id: 'bank', shape: S['river-late'].bank },
      { id: 'landing', shape: S['river-late'].landing },
      { id: 'out', shape: S['river-late'].out, on: { use: [{ then: [{ go: 'hill-late' }] }] } }
    ]
  },
  {
    id: 'circle-late',
    region: 'site-late',
    era: 'bronze-late',
    location: 'circle',
    map: false,
    // Its description names nothing that changes here (checker rule P18): the grove has its own examine variants.
    timeless: true,
    hotspots: [
      { id: 'year', shape: S['circle-late'].year },
      { id: 'stones', shape: S['circle-late'].stones },
      {
        id: 'grove',
        shape: S['circle-late'].grove,
        // Bare turf, then acorns in the ground (checker rule P17).
        on: { examine: [{ when: { obj: 'grove', is: 'bare' } }, {}] },
        items: { acorns: [{ when: { obj: 'grove', is: 'bare' }, then: [{ obj: 'grove', to: 'seeded' }] }, {}] }
      },
      { id: 'slope', shape: S['circle-late'].slope },
      { id: 'down', shape: S['circle-late'].down, on: { use: [{ then: [{ go: 'hill-late' }] }] } }
    ]
  }
];

/** The keeper of the stones, generations after the elder: answered with gestures, like her ancestor. */
export const KEEPER: Dialogue = {
  id: 'keeper',
  nodes: [
    {
      id: 'hello',
      options: [
        { id: 'tuner', next: 'tuner' },
        { id: 'hill', next: 'hill' },
        // P2: the deduced answer becomes something to show her (you act out the raising).
        { id: 'raised', when: { all: [{ knows: 'raiser' }, { not: got('basket') }] }, next: 'raised', then: [{ give: 'basket' }] },
        { id: 'bye', next: null }
      ]
    },
    { id: 'tuner', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
    { id: 'hill', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
    { id: 'raised', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
  ]
};

export const BRONZE_LATE_GOALS: readonly Goal[] = [
  { id: 'hill-ask', active: { visited: 'hill-late' }, done: { knows: 'hill-strangers' } },
  { id: 'hill-which', active: { knows: 'hill-strangers' }, done: got('basket') },
  { id: 'fetch-acorns', active: got('basket'), done: { room: 'quarry-late' } },
  { id: 'build-bank', active: { room: 'quarry-late' }, done: { room: 'river-late' } },
  { id: 'grow-grove', active: { room: 'river-late' }, done: { flag: 'grove-grown' } }
];
