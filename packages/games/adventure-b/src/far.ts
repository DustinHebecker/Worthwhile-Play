import type { Cond, Dialogue, Goal, Scene, Shape, TimeRoom } from '@wp/adventure-engine';

/**
 * Adventure B, chapter 10 (docs/design/adventures.md § 10.2): *the far-future station*, era `far` (the latest era),
 * region `far`.
 *
 * Ilo opens the fold where the second traveller's trail ends (end of chapter 9), and stepping into it carries the
 * technician to the station far in the future — the station of layer B, carried out of its time when the calibration
 * failed and kept ever since by Ilo, old and slow now. Roots come through the grating, the hydroponics' beans have grown
 * wild through half the decks, and in the calibration bay, by the rusted rig, sits the chief, old, kind and tired.
 *
 * - **Calibration bay, far future** (`far-bay`, hub): the older chief (dialogue `chief-far`) and old Ilo, dim and slow
 *   (dialogue `ilo-far`; its cell is failing). The links read every earlier chapter's facts (T7): the wild beds grew from
 *   the beans the restarted chiller kept (`far-beans`, the hydroponics solved in chapter 9), her chart quotes the brig's
 *   log (`far-log`), the ninth pylon still stands in the heart (`far-ninth`), the rig's switch still bears the mark you saw
 *   that night (`far-night`).
 * - **Wild garden** (`far-garden`, time room, **hasten, then hold or slow**, `needs: { powers: 2 }`): a fresh cell lies in
 *   a thicket of bean vines. The vines wither only when hastened through their seasons (rest states; a hastened beat
 *   passes two of them, so the withered one is never where a hastened beat ends), and grow back within two beats;
 *   reaching in, gripping and pulling the cell out takes three. Hasten them past their withering, let them go round to
 *   it, and keep them there with hold or slow.
 * - **Broken ring** (`far-ring`, time room, **hold + rewind**, `needs: { powers: 2 }`): the ring's gravity failed; her
 *   chart of the folds drifts towards a breach. A tumbling panel crosses your throw three beats in four; hooking the
 *   chart and reeling it in need the panel clear twice running, and the chart has drifted off by then. Hold the panel
 *   clear and rewind the chart back within reach. The clue `tide-chart`: the folds spring from the heart, where the
 *   anchor's line still runs, unbroken across the ages.
 * - Deduction: the founders' interlock would have cut the line (`line-kept`, chapter 6) + the line still holds across
 *   the ages (`tide-chart`) ⇒ she chose the harm that can be undone (`undoable`). Told to the chief (P2), she lays her worn
 *   tuner against yours: the two tuners in tune give **capacity 4** (the story's fourth slot).
 * - **The heart** (`far-heart`, time room, real time, **four effects at once**, `needs: { powers: 3, capacity: 4 }`):
 *   the fold's tide swells and ebbs through the anchor's core. Hold the tide at slack, slow the iris that closes behind
 *   you, slow the coil's heat while you stand in the core, and hasten the reading prism through its three stages — four
 *   effects at once (with three, no way: exhaustive search). The prism shows the line and the beat where the two layers
 *   part (`tide-read`); solving sets the far era's fact `far-steady`, ends the chapter, and the fold carries both of them back
 *   to the station now, each in their own layer (chapter 11, `layers.ts`).
 *
 * Forward causality (T7): the far future is the latest era, so it may read every earlier fact.
 */

/** Hotspot shapes in scene units (1600 × 900); the art draws its objects at the same places. */
export const FAR_SHAPES = {
  'far-bay': {
    chief: { x: 760, y: 420, w: 220, h: 320 },
    lens: { x: 1060, y: 160, w: 170, h: 180 },
    rig: { x: 420, y: 110, w: 320, h: 520 },
    roots: { x: 40, y: 640, w: 360, h: 220 },
    'garden-door': { x: 20, y: 240, w: 220, h: 400 },
    'ring-door': { x: 1260, y: 260, w: 200, h: 420 },
    'heart-door': { x: 1010, y: 520, w: 220, h: 300 }
  },
  'far-garden': {
    beds: { x: 40, y: 80, w: 460, h: 480 },
    vines: { x: 620, y: 120, w: 520, h: 460 },
    cell: { x: 760, y: 600, w: 260, h: 180 },
    out: { x: 20, y: 700, w: 200, h: 180 }
  },
  'far-ring': {
    window: { x: 260, y: 90, w: 820, h: 240 },
    panel: { x: 560, y: 380, w: 300, h: 300 },
    chart: { x: 980, y: 420, w: 260, h: 220 },
    out: { x: 20, y: 700, w: 200, h: 180 }
  },
  'far-heart': {
    tide: { x: 560, y: 60, w: 480, h: 220 },
    iris: { x: 80, y: 260, w: 280, h: 420 },
    coil: { x: 600, y: 320, w: 400, h: 300 },
    prism: { x: 1120, y: 300, w: 220, h: 260 },
    path: { x: 380, y: 660, w: 700, h: 180 },
    back: { x: 20, y: 720, w: 180, h: 160 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = FAR_SHAPES;
const stay = (states: readonly string[]): Record<string, string> => Object.fromEntries(states.map((st) => [st, st]));
const loop = (states: readonly string[]): Record<string, string> => Object.fromEntries(states.map((st, i) => [st, states[(i + 1) % states.length] as string]));
const is = (obj: string, ...states: string[]): Cond => ({ any: states.map((st) => ({ obj, is: st })) });
const FOUR: Cond = { flag: 'capacity', gte: 4 };

const VINES = ['thicket', 'flowering', 'seeding', 'withered', 'sprouting'] as const;
const REACH = ['back', 'reaching', 'gripping', 'pulled'] as const;

/**
 * The wild garden: hasten the vines past their withering, bring them back to it and keep them there while you reach in,
 * grip and pull.
 *
 * Why two powers (P15): unhastened the thicket never withers (rest states); a hastened beat passes two seasons and never
 * ends on the withered one, and the withered vines grow back within two beats, while reaching in takes three — so hasten
 * alone never gets the cell out, and a second power (hold or slow) has to keep them withered once they fall back into it.
 */
export const FAR_GARDEN: TimeRoom = {
  id: 'far-garden',
  scene: 'far-garden',
  needs: { powers: 2 },
  objects: [
    // You, reaching into the vines (not marked).
    { id: 'reach', hs: 'cell', states: REACH, next: stay(REACH) },
    // The bean vines: their seasons pass only while hastened; withered, they grow back. Marked for hold, slow and hasten
    // (not for rewind: a rewindable thing that runs in a circle at several speeds has too many pasts to check).
    { id: 'vines', hs: 'vines', states: VINES, next: loop(VINES), every: 4, rest: ['thicket', 'flowering', 'seeding'], holdable: true, scalable: true }
  ],
  // Vines that are not withered close round your arm: you let go.
  rules: [{ when: { all: [is('reach', 'reaching', 'gripping'), { not: { obj: 'vines', is: 'withered' } }] }, then: [{ obj: 'reach', to: 'back' }] }],
  stages: [{ goal: { obj: 'reach', is: 'pulled' }, solved: [{ give: 'battery' }, { go: 'far-bay' }] }]
};

const CHART = ['near', 'mid', 'far', 'breach', 'hooked', 'caught'] as const;
const PANEL = ['across', 'turning', 'clear', 'back'] as const;
const clear: Cond = { obj: 'panel', is: 'clear' };

/**
 * The broken ring: hold the tumbling panel clear and rewind her drifting chart back within reach; hook it and reel it in.
 *
 * Why both powers (P15): hooking and reeling need the panel clear two beats running, and it is clear one beat in four;
 * by the time it is, the chart has drifted off and only a rewind brings it back (it drifts on whenever it is not hooked).
 */
export const FAR_RING: TimeRoom = {
  id: 'far-ring',
  scene: 'far-ring',
  needs: { powers: 2 },
  objects: [
    // Her chart, drifting towards the breach, a stage every two beats. Marked for rewind only.
    { id: 'chart', hs: 'chart', states: CHART, next: { near: 'mid', mid: 'far', far: 'breach', breach: 'breach', hooked: 'hooked', caught: 'caught' }, every: 4, rewindable: true },
    // A loose wall panel tumbling across your throw. Marked for hold only.
    { id: 'panel', hs: 'panel', states: PANEL, next: loop(PANEL), holdable: true }
  ],
  // The panel knocks the hook loose: the chart drifts again.
  rules: [{ when: { all: [{ obj: 'chart', is: 'hooked' }, { not: clear }] }, then: [{ obj: 'chart', to: 'mid' }] }],
  stages: [{ entry: { chart: 'near', panel: 'across' }, goal: { obj: 'chart', is: 'caught' }, failure: { obj: 'chart', is: 'breach' }, solved: [{ give: 'chart' }, { learn: 'tide-chart' }, { go: 'far-bay' }] }]
};

const WALK = ['door', 'path', 'core'] as const;
const IRIS = ['open', 'wide', 'narrowing', 'narrow', 'closing', 'shut'] as const;
const TIDE = ['slack', 'rising', 'full', 'ebbing'] as const;
const inCore: Cond = { obj: 'walker', is: 'core' };

/**
 * The heart: hold the tide at slack, slow the iris, slow the coil's heat, hasten the prism — four effects at once.
 *
 * Why four at once (P15/P16): the prism grows only hastened (rest states), only at slack tide (slack lasts one beat) and
 * only while you stand in the core, three stages; the coil's heat rises while you stand there and bursts on its second
 * rise unless slowed; and the iris behind you shuts before the prism has grown unless it is slowed from early on. A
 * failure (the heat burst, or the iris shut with you inside) stops the prism.
 */
export const FAR_HEART: TimeRoom = {
  id: 'far-heart',
  scene: 'far-heart',
  needs: { powers: 3, capacity: 4 },
  realtime: true,
  objects: [
    // The fold's tide through the core: slack, rising, full, ebbing, a beat each. Marked for hold only.
    { id: 'flow', hs: 'tide', states: TIDE, next: loop(TIDE), holdable: true },
    // The coil's heat while you stand in the core. Marked for slow and hasten.
    { id: 'heat', hs: 'coil', states: ['cool', 'warm', 'burst'], next: { cool: 'warm', warm: 'burst', burst: 'burst' }, scalable: true, trigger: inCore },
    // The iris behind you, closing from the moment you come in. Marked for slow and hasten.
    { id: 'iris', hs: 'iris', states: IRIS, next: { open: 'wide', wide: 'narrowing', narrowing: 'narrow', narrow: 'closing', closing: 'shut', shut: 'shut' }, scalable: true },
    // The reading prism: it grows only hastened, at slack tide, with you in the core. Marked for slow and hasten.
    {
      id: 'prism',
      hs: 'prism',
      states: ['seed', 'budding', 'growing', 'formed'],
      next: { seed: 'budding', budding: 'growing', growing: 'formed', formed: 'formed' },
      every: 8,
      rest: ['seed', 'budding', 'growing'],
      scalable: true,
      trigger: { all: [{ obj: 'flow', is: 'slack' }, inCore, { not: { obj: 'heat', is: 'burst' } }, { not: { obj: 'iris', is: 'shut' } }] }
    },
    // You, on the path into the core (not marked).
    { id: 'walker', hs: 'path', states: WALK, next: stay(WALK) }
  ],
  stages: [
    {
      goal: { obj: 'prism', is: 'formed' },
      failure: { any: [{ obj: 'heat', is: 'burst' }, { all: [{ obj: 'iris', is: 'shut' }, { not: { obj: 'walker', is: 'door' } }] }] },
      solved: [{ learn: 'tide-read' }, { set: 'far-steady', to: 1 }, { travelEra: 'now', at: 'seam' }]
    }
  ]
};

export const FAR_SCENES: readonly Scene[] = [
  {
    id: 'far-bay',
    region: 'far',
    era: 'far',
    location: 'bay',
    // Its description names nothing that changes here (checker rule P18).
    timeless: true,
    onEnter: [{ when: { not: { visited: 'far-garden' } } }, { when: { not: { room: 'far-garden' } } }, { when: { not: { room: 'far-ring' } } }, {}],
    hotspots: [
      // Her chart shown to her: she points at the line it quotes from the brig's log (T7).
      { id: 'chief', shape: S['far-bay'].chief, on: { talk: [{ then: [{ dialogue: 'chief-far' }] }] }, items: { chart: [{ when: { link: 'far-log' } }] } },
      {
        id: 'lens',
        shape: S['far-bay'].lens,
        // Dim before the fresh cell, clear after (checker rule P17).
        on: { examine: [{ when: { not: { flag: 'ilo-lit' } } }, {}], talk: [{ when: { not: { flag: 'ilo-lit' } }, then: [{ dialogue: 'ilo-far' }] }, { then: [{ dialogue: 'ilo-far' }] }] },
        // The fresh cell wakes old Ilo; then it can open the ring.
        items: { battery: [{ then: [{ take: 'battery' }, { set: 'ilo-lit', to: 1 }] }] }
      },
      // The rig's switch still bears the tuner's mark you saw that night (T7).
      { id: 'rig', shape: S['far-bay'].rig, on: { examine: [{ when: { link: 'far-night' } }] } },
      { id: 'roots', shape: S['far-bay'].roots, on: { examine: [{}] } },
      { id: 'garden-door', shape: S['far-bay']['garden-door'], on: { use: [{ when: { room: 'far-garden' } }, { when: { link: 'far-beans' }, then: [{ go: 'far-garden' }] }] } },
      { id: 'ring-door', shape: S['far-bay']['ring-door'], on: { use: [{ when: { room: 'far-ring' } }, { when: { flag: 'ilo-lit' }, then: [{ go: 'far-ring' }] }, {}] } },
      // The heart lies under the ninth pylon, which still stands (T7); its door answers only two tuners in tune.
      { id: 'heart-door', shape: S['far-bay']['heart-door'], on: { use: [{ when: { all: [FOUR, { link: 'far-ninth' }] }, then: [{ go: 'far-heart' }] }, {}] } }
    ]
  },
  {
    id: 'far-garden',
    region: 'far',
    era: 'far',
    // Chapters are one way and a solved room stays behind: no map travel into or out of a room scene.
    map: false,
    timeless: true,
    hotspots: [
      // The wild beds grew from the beans the restarted chiller kept alive (T7).
      { id: 'beds', shape: S['far-garden'].beds, on: { examine: [{ when: { link: 'far-beans' } }] } },
      { id: 'vines', shape: S['far-garden'].vines },
      {
        id: 'cell',
        shape: S['far-garden'].cell,
        // Reaching in, gripping, pulling: right in every state (checker rule P17).
        timeless: true,
        on: {
          use: [
            { when: { all: [{ obj: 'reach', is: 'back' }, { obj: 'vines', is: 'withered' }] }, then: [{ obj: 'reach', to: 'reaching' }] },
            { when: { obj: 'reach', is: 'reaching' }, then: [{ obj: 'reach', to: 'gripping' }] },
            {}
          ],
          take: [{ when: { obj: 'reach', is: 'gripping' }, then: [{ obj: 'reach', to: 'pulled' }] }, {}]
        }
      },
      { id: 'out', shape: S['far-garden'].out, on: { use: [{ then: [{ go: 'far-bay' }] }] } }
    ]
  },
  {
    id: 'far-ring',
    region: 'far',
    era: 'far',
    map: false,
    timeless: true,
    hotspots: [
      { id: 'window', shape: S['far-ring'].window, on: { examine: [{}] } },
      { id: 'panel', shape: S['far-ring'].panel },
      {
        id: 'chart',
        shape: S['far-ring'].chart,
        timeless: true,
        on: {
          use: [
            { when: { all: [{ obj: 'chart', is: 'near' }, clear] }, then: [{ obj: 'chart', to: 'hooked' }] },
            { when: { all: [{ obj: 'chart', is: 'hooked' }, clear] }, then: [{ obj: 'chart', to: 'caught' }] },
            {}
          ]
        }
      },
      { id: 'out', shape: S['far-ring'].out, on: { use: [{ then: [{ go: 'far-bay' }] }] } }
    ]
  },
  {
    id: 'far-heart',
    region: 'far',
    era: 'far',
    map: false,
    timeless: true,
    hotspots: [
      { id: 'tide', shape: S['far-heart'].tide },
      { id: 'iris', shape: S['far-heart'].iris },
      { id: 'coil', shape: S['far-heart'].coil },
      { id: 'prism', shape: S['far-heart'].prism },
      {
        id: 'path',
        shape: S['far-heart'].path,
        // Along the path and into the core: right in every state (checker rule P17).
        timeless: true,
        on: {
          use: [
            { when: { all: [{ obj: 'walker', is: 'door' }, { not: { obj: 'iris', is: 'shut' } }] }, then: [{ obj: 'walker', to: 'path' }] },
            { when: { all: [{ obj: 'walker', is: 'path' }, { obj: 'flow', is: 'slack' }] }, then: [{ obj: 'walker', to: 'core' }] },
            {}
          ]
        }
      },
      { id: 'back', shape: S['far-heart'].back, on: { use: [{ then: [{ go: 'far-bay' }] }] } }
    ]
  }
];

/** The chief, forty years older: who she is, the founders' interlock (once you know its note), and why (P2). */
export const CHIEF_FAR: Dialogue = {
  id: 'chief-far',
  nodes: [
    {
      id: 'hello',
      options: [
        { id: 'you', next: 'you' },
        { id: 'line', when: { knows: 'line-kept' }, next: 'line' },
        // P2: the deduced answer becomes something to tell her; she lays her tuner against yours (capacity 4, T5).
        { id: 'why', when: { all: [{ knows: 'undoable' }, { flag: 'capacity', lte: 3 }] }, next: 'why', then: [{ set: 'capacity', to: 4 }] },
        { id: 'bye', next: null }
      ]
    },
    { id: 'you', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
    { id: 'line', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
    { id: 'why', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
  ]
};

/** Old Ilo: how long it has kept the station, and the chief. */
export const ILO_FAR: Dialogue = {
  id: 'ilo-far',
  nodes: [
    {
      id: 'hello',
      options: [
        { id: 'years', next: 'years' },
        { id: 'chief', next: 'chief' },
        { id: 'bye', next: null }
      ]
    },
    { id: 'years', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
    { id: 'chief', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
  ]
};

export const FAR_GOALS: readonly Goal[] = [
  { id: 'far-cell', active: { visited: 'far-bay' }, done: { room: 'far-garden' } },
  { id: 'far-ilo', active: { room: 'far-garden' }, done: { flag: 'ilo-lit' } },
  { id: 'far-chart', active: { flag: 'ilo-lit' }, done: { room: 'far-ring' } },
  { id: 'far-why', active: { room: 'far-ring' }, done: FOUR },
  { id: 'far-read', active: FOUR, done: { flag: 'far-steady' } }
];
