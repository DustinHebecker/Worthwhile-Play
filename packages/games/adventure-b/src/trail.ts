import type { Cond, Dialogue, Goal, Scene, Shape, TimeRoom } from '@wp/adventure-engine';

/**
 * Adventure B, chapter 9 (docs/design/adventures.md § 10.2): *the second traveller's trail*, back in the station `now`,
 * region `keel`.
 *
 * When the grove holds the hill (end of chapter 8), the air over the circle folds and shows the station's spine with a
 * trail of small diamonds on its girders. The fold carries the technician along that trail into the station now, to the
 * **keel gallery** under the anchor ring — sealed since the accident, its hatch now open. Every frame bears a small
 * diamond, worn soft like the cap. The trail leads to three hatches, and behind each the other traveller left her
 * effects in place: things still held by **another tuner**, a worn diamond glinting on them. Her effects take none of
 * the technician's capacity, but while one lies on a thing, the technician's tuner cannot reach it (rule T1: one effect
 * per object; the device says so in words). They fade, or come and go, on their own — read and worked around. Modelled
 * without engine changes: her effect is an unmarked time object (its hotspot is the glint) whose state stops the other
 * object's process (`trigger`) and refuses the technician's powers on it (`blocked`).
 *
 * - **Keel gallery** (`keel`, hub): Ilo answers from a speaker (dialogue `ilo-keel`). Reads the earlier chapters' facts
 *   (T7): the ninth pylon's core shows your diamond (link `ninth-mark`) and beside it a second, worn one; the anchor's
 *   gauge stands steady over a hill that never slid (link `grove-steady`); Ilo's archive copy of the brig's log has the
 *   line it never had (link `log-kept`); and Ilo hears what you saw at the switch that night (link `night-witness`).
 * - **Cargo spur** (`spur`, time room, **hold + rewind**, `needs: { powers: 2 }`): the chief's tuner cradle lies in an
 *   alcove behind a blast hatch. Her hold keeps the hatch open — two beats more, too short to go in, take the cradle and
 *   come out (passing the doorway takes two moves each way). Once her hold fades, the hatch starts closing in the same
 *   beat, so there is never a moment to hold it open yourself: let it shut, rewind it open (it no longer bears her
 *   effect), then hold it — taking her effect over.
 * - **Hydroponics** (`hydro`, time room, **hold + hasten**, `needs: { powers: 2, capacity: 2 }`): the chiller failed in
 *   the fold, and Ilo's backup node lies frozen in the frost trap. Ice melts only while hastened (a rest process); while
 *   it melts, its water floods the node's tray unless the drain is open at every beat. Her hold keeps the drain open for
 *   one more beat; the drain cycles (open one beat in four) once it fades. Hasten the ice and hold the drain open.
 * - **Relay bay** (`relay`, time room, real time, **hold + slow + hasten at once**, `needs: { powers: 3, capacity: 3 }`):
 *   at the relays' heart the fold into the other layer opens one beat in four; through it her recorder plays, so slowly
 *   that only a hastened reel speaks — and only while the fold stays open (when it closes, the recording starts over).
 *   The relay's hum rises while the fold is open and trips the breaker on its second step unless slowed. Her echo grips
 *   the fold every third beat: it stops it where it is and refuses your hold then. Hold the fold open, slow the hum,
 *   hasten the reel — three effects at once.
 *
 * Deductions: the worn cap's nick fits the catch of the chief's cradle (`cap-seat`, a combination) + the one frame Ilo's
 * backup kept of the night: the hand at the switch, old, with the chief's ring and a worn tuner (`worn-frame`) ⇒ the
 * worn tuner is the chief's own, carried for years (`chief-tuner`); + her older voice on the recorder (`older-voice`) ⇒
 * the second traveller is the chief, many years older (`traveller`). Told to Ilo (P2), Ilo opens the fold at the end of
 * the gallery where her trail ends; stepping into it sets the station fact `trail-done`, ends the chapter and carries the
 * technician to the far-future station (chapter 10, `far.ts`).
 *
 * Forward causality (T7): the station now is the latest era, so it may read every earlier fact.
 */

/** Hotspot shapes in scene units (1600 × 900); the art draws its objects at the same places. */
export const TRAIL_SHAPES = {
  keel: {
    marks: { x: 150, y: 90, w: 440, h: 190 },
    pylon: { x: 650, y: 60, w: 300, h: 600 },
    speaker: { x: 1010, y: 110, w: 150, h: 160 },
    gauge: { x: 1190, y: 560, w: 150, h: 170 },
    shimmer: { x: 290, y: 400, w: 300, h: 360 },
    'spur-hatch': { x: 20, y: 320, w: 220, h: 440 },
    'hydro-door': { x: 990, y: 360, w: 180, h: 380 },
    'relay-door': { x: 1370, y: 260, w: 210, h: 480 }
  },
  spur: {
    racks: { x: 40, y: 80, w: 420, h: 520 },
    glint: { x: 560, y: 100, w: 130, h: 130 },
    hatch: { x: 720, y: 80, w: 420, h: 300 },
    alcove: { x: 720, y: 400, w: 420, h: 420 },
    cradle: { x: 1190, y: 420, w: 260, h: 220 },
    out: { x: 20, y: 700, w: 200, h: 180 }
  },
  hydro: {
    racks: { x: 40, y: 70, w: 480, h: 520 },
    ice: { x: 600, y: 260, w: 380, h: 400 },
    glint: { x: 1010, y: 520, w: 120, h: 120 },
    drain: { x: 1150, y: 640, w: 380, h: 200 },
    out: { x: 20, y: 700, w: 200, h: 180 }
  },
  relay: {
    relay: { x: 70, y: 150, w: 330, h: 520 },
    fold: { x: 470, y: 100, w: 520, h: 480 },
    glint: { x: 1030, y: 100, w: 130, h: 130 },
    reel: { x: 1060, y: 330, w: 260, h: 220 },
    back: { x: 20, y: 700, w: 200, h: 180 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = TRAIL_SHAPES;
const stay = (states: readonly string[]): Record<string, string> => Object.fromEntries(states.map((st) => [st, st]));
const loop = (states: readonly string[]): Record<string, string> => Object.fromEntries(states.map((st, i) => [st, states[(i + 1) % states.length] as string]));
const is = (obj: string, ...states: string[]): Cond => ({ any: states.map((st) => ({ obj, is: st })) });
const FADING = ['two', 'one', 'faded'] as const;
const fading = { two: 'one', one: 'faded', faded: 'faded' };

const FETCHER = ['outside', 'in-door', 'inside', 'laden', 'out-door', 'out'] as const;
const hatchOpen: Cond = { obj: 'hatch', is: 'open' };

/**
 * The cargo spur: her fading hold on the hatch is two beats too short; let the hatch shut, rewind it open and hold it.
 *
 * Why both powers (P15): passing the doorway takes two moves, during which the hatch must stay open; once her hold has
 * faded the hatch starts closing at once, so hold alone finds it never open and free, and a rewound hatch closes again in
 * the next beat (the doorway pushes you back, harmlessly).
 */
export const SPUR: TimeRoom = {
  id: 'spur',
  scene: 'spur',
  needs: { powers: 2 },
  objects: [
    // Her hold on the hatch, fading (not marked: her tuner's effect, not a thing your tuner reaches).
    { id: 'echo-hatch', hs: 'glint', states: FADING, next: fading },
    // You, at the hatch (not marked).
    { id: 'fetcher', hs: 'alcove', states: FETCHER, next: stay(FETCHER) },
    // The blast hatch: it closes once her hold has faded. Marked for hold and rewind; while her hold lies on it, yours
    // cannot reach it (the device says so).
    {
      id: 'hatch',
      hs: 'hatch',
      states: ['open', 'closing', 'shut'],
      next: { open: 'closing', closing: 'shut', shut: 'shut' },
      holdable: true,
      rewindable: true,
      trigger: { obj: 'echo-hatch', is: 'faded' },
      blocked: [{ when: { not: { obj: 'echo-hatch', is: 'faded' } } }]
    }
  ],
  rules: [
    // A hatch that is no longer open pushes you back out of the doorway (harmless, rule T8).
    { when: { all: [{ obj: 'fetcher', is: 'in-door' }, { not: hatchOpen }] }, then: [{ obj: 'fetcher', to: 'outside' }] },
    { when: { all: [{ obj: 'fetcher', is: 'out-door' }, { not: hatchOpen }] }, then: [{ obj: 'fetcher', to: 'laden' }] }
  ],
  stages: [
    {
      entry: { 'echo-hatch': 'two' },
      goal: { obj: 'fetcher', is: 'out' },
      failure: { all: [{ obj: 'hatch', is: 'shut' }, is('fetcher', 'inside', 'laden')] },
      solved: [{ give: 'cradle' }, { go: 'keel' }]
    }
  ]
};

const ICE = ['frozen', 'thawing', 'slush', 'free', 'soaked'] as const;
const DRAIN = ['open', 'closing', 'shut', 'opening'] as const;

/**
 * Hydroponics: the ice melts only while hastened, and its water needs the drain open at every beat it runs.
 *
 * Why both powers and both at once (P15/P16): melting takes two beats of water (thawing, slush) before the node is free,
 * the drain is open one beat in four, and her hold keeps it open only one more beat; so the drain must be held open while
 * the ice is hastened.
 */
export const HYDRO: TimeRoom = {
  id: 'hydro',
  scene: 'hydro',
  needs: { powers: 2, capacity: 2 },
  objects: [
    // The tray's drain: open, closing, shut, opening. Marked for hold only; while her hold lies on it, yours cannot.
    { id: 'drain', hs: 'drain', states: DRAIN, next: loop(DRAIN), holdable: true, trigger: { obj: 'echo-drain', is: 'faded' }, blocked: [{ when: { not: { obj: 'echo-drain', is: 'faded' } } }] },
    // Her hold on the drain, fading (not marked).
    { id: 'echo-drain', hs: 'glint', states: ['one', 'faded'], next: { one: 'faded', faded: 'faded' } },
    // The frost trap's ice round the node: it melts only while hastened. Marked for slow and hasten.
    { id: 'ice', hs: 'ice', states: ICE, next: { frozen: 'thawing', thawing: 'slush', slush: 'free', free: 'free', soaked: 'soaked' }, every: 8, rest: ['frozen', 'thawing', 'slush'], scalable: true }
  ],
  // Meltwater with the drain not open floods the node's tray.
  rules: [{ when: { all: [is('ice', 'thawing', 'slush'), { not: { obj: 'drain', is: 'open' } }] }, then: [{ obj: 'ice', to: 'soaked' }] }],
  stages: [{ goal: { obj: 'ice', is: 'free' }, failure: { obj: 'ice', is: 'soaked' }, solved: [{ give: 'node' }, { go: 'keel' }] }]
};

const FOLD = ['closed', 'opening', 'open', 'closing'] as const;
const GRIP = ['far', 'near', 'grips'] as const;
const foldOpen: Cond = { obj: 'fold', is: 'open' };
const burst: Cond = { obj: 'hum', is: 'burst' };

/**
 * The relay bay: hold the fold open, slow the hum, hasten the reel — three effects at once; her echo grips the fold every
 * third beat.
 *
 * Why three powers at once (P15/P16): the reel speaks only hastened (a rest process) and only through an open fold, and
 * it needs three open beats in a row (a closing fold starts the recording over); left alone the fold is open at most two
 * beats in a row (one, or two when her grip catches it open), so it must be held; and three open beats trip the relay on
 * the second unless its hum is slowed.
 */
export const RELAY: TimeRoom = {
  id: 'relay',
  scene: 'relay',
  needs: { powers: 3, capacity: 3 },
  realtime: true,
  objects: [
    // The fold into the other layer: it opens one beat in four. Marked for hold; while her echo grips it, yours cannot.
    { id: 'fold', hs: 'fold', states: FOLD, next: loop(FOLD), holdable: true, trigger: { all: [{ not: { obj: 'grip-fold', is: 'grips' } }, { not: burst }] }, blocked: [{ when: { obj: 'grip-fold', is: 'grips' } }] },
    // Her echo, one beat ahead: it grips the fold every third beat (not marked).
    { id: 'grip-fold', hs: 'glint', states: GRIP, next: loop(GRIP) },
    // The relay's hum, rising while the fold is open. Marked for slow and hasten.
    { id: 'hum', hs: 'relay', states: ['quiet', 'whine', 'burst'], next: { quiet: 'whine', whine: 'burst', burst: 'burst' }, scalable: true, trigger: foldOpen },
    // Her recorder's reel, beyond the fold: it speaks only hastened, and only while the fold is open. Marked for slow and hasten.
    { id: 'reel', hs: 'reel', states: ['still', 'first', 'second', 'played'], next: { still: 'first', first: 'second', second: 'played', played: 'played' }, every: 8, rest: ['still', 'first', 'second'], scalable: true, trigger: { all: [foldOpen, { not: burst }] } }
  ],
  rules: [
    // The breaker trips: the fold snaps shut and stays shut.
    { when: { all: [burst, { not: { obj: 'fold', is: 'closed' } }] }, then: [{ obj: 'fold', to: 'closed' }] },
    // A fold that is not open cuts the recording off: it starts over; the hum dies down.
    { when: { all: [{ not: foldOpen }, is('reel', 'first', 'second')] }, then: [{ obj: 'reel', to: 'still' }] },
    { when: { all: [{ not: foldOpen }, { obj: 'hum', is: 'whine' }] }, then: [{ obj: 'hum', to: 'quiet' }] }
  ],
  stages: [{ goal: { obj: 'reel', is: 'played' }, failure: burst, solved: [{ learn: 'older-voice' }, { go: 'keel' }] }]
};

export const TRAIL_SCENES: readonly Scene[] = [
  {
    id: 'keel',
    region: 'keel',
    era: 'now',
    // Its description names nothing that changes here (checker rule P18).
    timeless: true,
    onEnter: [{ when: { not: { visited: 'spur' } } }, { when: { not: { room: 'spur' } } }, { when: { not: { room: 'hydro' } } }, { when: { not: { room: 'relay' } } }, {}],
    hotspots: [
      { id: 'marks', shape: S.keel.marks, on: { examine: [{}] } },
      // The ninth core: your diamond from the founding (T7), and a second, worn one beside it.
      { id: 'pylon', shape: S.keel.pylon, on: { examine: [{ when: { link: 'ninth-mark' } }] } },
      {
        id: 'speaker',
        shape: S.keel.speaker,
        on: { talk: [{ then: [{ dialogue: 'ilo-keel' }] }] },
        items: { node: [{ then: [{ take: 'node' }, { learn: 'worn-frame' }] }], cradle: [{}] }
      },
      // The anchor's line, steady over a hill that never slid (T7).
      { id: 'gauge', shape: S.keel.gauge, on: { examine: [{ when: { link: 'grove-steady' } }] } },
      {
        id: 'shimmer',
        shape: S.keel.shimmer,
        // Where her trail ends: a fold that stays shut until Ilo opens it; the description is right before and after.
        timeless: true,
        on: { examine: [{}], use: [{ when: { flag: 'ilo-knows' }, then: [{ set: 'trail-done', to: 1 }, { travelEra: 'far', at: 'far-bay' }] }, {}] }
      },
      { id: 'spur-hatch', shape: S.keel['spur-hatch'], on: { use: [{ when: { room: 'spur' } }, { then: [{ go: 'spur' }] }] } },
      { id: 'hydro-door', shape: S.keel['hydro-door'], on: { use: [{ when: { room: 'hydro' } }, { when: { room: 'spur' }, then: [{ go: 'hydro' }] }, {}] } },
      { id: 'relay-door', shape: S.keel['relay-door'], on: { use: [{ when: { room: 'relay' } }, { when: { room: 'hydro' }, then: [{ go: 'relay' }] }, {}] } }
    ]
  },
  {
    id: 'spur',
    region: 'keel',
    era: 'now',
    // Chapters are one way and a solved room stays behind: no map travel into or out of a room scene.
    map: false,
    // Its description names nothing that changes here (checker rule P18; the hatch is the time panel's).
    timeless: true,
    hotspots: [
      { id: 'racks', shape: S.spur.racks, on: { examine: [{}] } },
      { id: 'glint', shape: S.spur.glint },
      { id: 'hatch', shape: S.spur.hatch },
      {
        id: 'alcove',
        shape: S.spur.alcove,
        // The way through the doorway, right in every state; where you are shows in the room (checker rule P17).
        timeless: true,
        on: {
          use: [
            { when: { all: [{ obj: 'fetcher', is: 'outside' }, hatchOpen] }, then: [{ obj: 'fetcher', to: 'in-door' }] },
            { when: { obj: 'fetcher', is: 'in-door' }, then: [{ obj: 'fetcher', to: 'inside' }] },
            { when: { all: [{ obj: 'fetcher', is: 'laden' }, hatchOpen] }, then: [{ obj: 'fetcher', to: 'out-door' }] },
            { when: { obj: 'fetcher', is: 'out-door' }, then: [{ obj: 'fetcher', to: 'out' }] },
            {}
          ]
        }
      },
      {
        id: 'cradle',
        shape: S.spur.cradle,
        // Right before and after it is taken (checker rule P17).
        timeless: true,
        on: { take: [{ when: { obj: 'fetcher', is: 'inside' }, then: [{ obj: 'fetcher', to: 'laden' }] }, { when: { obj: 'fetcher', is: 'outside' } }, {}] }
      },
      { id: 'out', shape: S.spur.out, on: { use: [{ then: [{ go: 'keel' }] }] } }
    ]
  },
  {
    id: 'hydro',
    region: 'keel',
    era: 'now',
    map: false,
    timeless: true,
    hotspots: [
      { id: 'racks', shape: S.hydro.racks, on: { examine: [{}] } },
      { id: 'ice', shape: S.hydro.ice },
      { id: 'glint', shape: S.hydro.glint },
      { id: 'drain', shape: S.hydro.drain },
      { id: 'out', shape: S.hydro.out, on: { use: [{ then: [{ go: 'keel' }] }] } }
    ]
  },
  {
    id: 'relay',
    region: 'keel',
    era: 'now',
    map: false,
    timeless: true,
    hotspots: [
      { id: 'relay', shape: S.relay.relay },
      { id: 'fold', shape: S.relay.fold },
      { id: 'glint', shape: S.relay.glint },
      { id: 'reel', shape: S.relay.reel },
      { id: 'back', shape: S.relay.back, on: { use: [{ then: [{ go: 'keel' }] }] } }
    ]
  }
];

/** Ilo in the keel gallery: what the gallery is, the log's new line, what you saw that night; then who she is (P2). */
export const ILO_KEEL: Dialogue = {
  id: 'ilo-keel',
  nodes: [
    {
      id: 'hello',
      options: [
        { id: 'gallery', next: 'gallery' },
        { id: 'log', when: { link: 'log-kept' }, next: 'log' },
        { id: 'night', when: { link: 'night-witness' }, next: 'night' },
        // P2: the deduced answer becomes something to tell Ilo; Ilo opens the fold where her trail ends.
        { id: 'older', when: { all: [{ knows: 'traveller' }, { not: { flag: 'ilo-knows' } }] }, next: 'older', then: [{ set: 'ilo-knows', to: 1 }] },
        { id: 'bye', next: null }
      ]
    },
    { id: 'gallery', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
    { id: 'log', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
    { id: 'night', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
    { id: 'older', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
  ]
};

export const TRAIL_GOALS: readonly Goal[] = [
  { id: 'trail-cradle', active: { visited: 'keel' }, done: { room: 'spur' } },
  { id: 'trail-node', active: { room: 'spur' }, done: { knows: 'worn-frame' } },
  { id: 'trail-voice', active: { room: 'hydro' }, done: { room: 'relay' } },
  { id: 'trail-who', active: { room: 'relay' }, done: { knows: 'traveller' } },
  { id: 'trail-tell', active: { knows: 'traveller' }, done: { flag: 'trail-done' } }
];
