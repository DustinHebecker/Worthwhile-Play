import type { Cond, Dialogue, Goal, Scene, Shape, TimeRoom } from '@wp/adventure-engine';

/**
 * Adventure B, chapter 2 (docs/design/adventures.md § 10.2): *the Bronze-Age site*, era `bronze`, region `site`.
 *
 * At the end of chapter 1 the core in the tuner dock shows that the interlock was switched off by hand; the fold then
 * pulls the technician (story travel) far back, to a hill settlement with a stone circle, a quarry and a river. One
 * stone of the circle cracked on the night the fold touched the hill; the people are about to raise a new one. They
 * speak no language you know: everything goes by gestures, pictographs and watching.
 *
 * - **Hill settlement** (`hill`, hub): the elder answers gestures. Shown the tuner, she gives you a chip of the cracked
 *   stone; held to the tuner, its shear unseals **rewind** (the story grants it). Her painted hide shows the plan in
 *   pictures: packing stones beyond a cleft in the quarry, the long beam for the lifting frame lying at the river bend
 *   below the landing (and the current will not carry it up), a boulder on a rope pulling the new stone upright.
 *   Deduction: the hide + what rewind does ⇒ let the raft drift down to the beam, load it, rewind the raft upstream.
 *   Shown that plan (scratched into the earth), the elder sends her people to push the raft off: the river opens.
 * - **Quarry** (`quarry`, time room, rewind): a cut slab rests at the brink of the slope, tied to a stake. Freed, it
 *   slides, lies across the fresh cleft in the quarry floor for one beat, then tips in and cracks. You can only free it
 *   from the top and only cross from the foot: by the time you are down, it has cracked. Rewind it to where it lay
 *   across, and walk over. The slab is marked for rewind only.
 * - **River bend** (`river`, time room, rewind): the people push the raft off at the landing; the current carries it
 *   past the bend where the beam lies, on to the rapids, where it breaks apart. Roll the beam onto the raft as it
 *   brushes the bank, then rewind the raft: it goes back up the river, beam and all (the loaded beam rests on the raft,
 *   rule T4), and the people at the landing pull it ashore. Rewinding the broken raft makes it whole again.
 * - **Stone circle** (`circle`, time room, hold + rewind, capacity 1): the new stone lies by its pit; its rope runs over
 *   the frame to a boulder (the rammer) chocked up the slope. Knocked free, the rammer rolls past the pit (where it
 *   would tamp the packing), then pulls the rope taut and hauls the stone upright, then rolls on down the hill and the
 *   stone starts to lean. Packing goes in only around a standing stone, so the rammer always passes too early: hold the
 *   stone upright (the one effect capacity allows), put in the packing, and rewind the rammer back up to the pit —
 *   rewind needs no capacity. It tamps the packing; the stone stands. That sets the Bronze-Age fact `stone-raised`.
 *
 * Forward causality (T7): the derived link `circle-whole` (era `harbour`) holds once the stone was raised — chapter 3
 * reads it — and `circle-stands` (era `now`) shapes the changed station of chapter 4. The chapter ends on the crest (a natural
 * stopping point); then the fold carries the technician on to the harbour town (story travel, chapter 3).
 */

/** Hotspot shapes in scene units (1600 × 900); the art draws its objects at the same places. */
export const BRONZE_SHAPES = {
  hill: {
    'circle-path': { x: 900, y: 60, w: 560, h: 260 },
    hide: { x: 120, y: 300, w: 290, h: 300 },
    elder: { x: 620, y: 400, w: 220, h: 340 },
    'quarry-path': { x: 20, y: 690, w: 300, h: 190 },
    'river-path': { x: 1280, y: 620, w: 300, h: 260 }
  },
  quarry: {
    out: { x: 20, y: 30, w: 200, h: 170 },
    stake: { x: 40, y: 230, w: 170, h: 150 },
    slab: { points: [[230, 170], [470, 170], [1180, 560], [1180, 800], [960, 800], [230, 330]] },
    slope: { points: [[230, 360], [930, 810], [930, 880], [230, 880]] },
    stack: { x: 1240, y: 540, w: 320, h: 220 }
  },
  river: {
    landing: { x: 60, y: 120, w: 330, h: 200 },
    raft: { points: [[400, 170], [720, 250], [1040, 400], [1570, 440], [1570, 690], [1180, 690], [920, 660], [640, 560], [400, 340]] },
    beam: { x: 480, y: 700, w: 440, h: 140 },
    back: { x: 20, y: 680, w: 200, h: 190 }
  },
  circle: {
    stone: { points: [[420, 520], [740, 520], [740, 220], [920, 220], [920, 590], [420, 640]] },
    pit: { x: 640, y: 650, w: 330, h: 110 },
    chock: { x: 1180, y: 300, w: 160, h: 130 },
    rammer: { points: [[1360, 190], [1560, 190], [1560, 880], [1200, 880], [1000, 640], [1000, 560], [1360, 440]] },
    down: { x: 20, y: 700, w: 200, h: 180 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const got = (item: string): Cond => ({ any: [{ has: item }, { used: item }] });
const stay = (states: readonly string[]): Record<string, string> => Object.fromEntries(states.map((st) => [st, st]));
const S = BRONZE_SHAPES;

/** The quarry: free the slab from the top, climb down, rewind it to where it lay across the cleft, cross. */
export const QUARRY: TimeRoom = {
  id: 'quarry',
  scene: 'quarry',
  objects: [
    { id: 'stake', hs: 'stake', states: ['tied', 'free'], next: stay(['tied', 'free']) },
    // Freed, it slides down and lies across the cleft for one beat, then tips in and cracks. Marked for rewind only.
    { id: 'slab', hs: 'slab', states: ['brink', 'across', 'cracked'], next: { brink: 'across', across: 'cracked', cracked: 'cracked' }, rewindable: true, trigger: { obj: 'stake', is: 'free' } },
    // You, on the quarry's slope (not marked: the device never reaches people).
    { id: 'climber', hs: 'slope', states: ['top', 'foot', 'over'], next: stay(['top', 'foot', 'over']) }
  ],
  stages: [{ goal: { obj: 'climber', is: 'over' }, solved: [{ give: 'packers' }, { go: 'hill' }] }]
};

const RAFT = ['landing', 'midstream', 'bend', 'rapids', 'broken'] as const;

/** The river bend: the raft drifts past the beam; load it as it brushes the bank, then rewind the raft upstream. */
export const RIVER: TimeRoom = {
  id: 'river',
  scene: 'river',
  objects: [
    { id: 'raft', hs: 'raft', states: RAFT, next: { landing: 'midstream', midstream: 'bend', bend: 'rapids', rapids: 'broken', broken: 'broken' }, rewindable: true },
    // Loaded, the beam is lashed to the raft and rides with it (rule T4): a rewind brings it back up too.
    { id: 'beam', hs: 'beam', states: ['bank', 'loaded', 'ashore'], next: stay(['bank', 'loaded', 'ashore']), restsOn: { loaded: 'raft' } }
  ],
  // At the landing the people pull the beam ashore.
  rules: [{ when: { all: [{ obj: 'raft', is: 'landing' }, { obj: 'beam', is: 'loaded' }] }, then: [{ obj: 'beam', to: 'ashore' }] }],
  stages: [{ goal: { obj: 'beam', is: 'ashore' }, solved: [{ go: 'hill' }] }]
};

const RAMMER = ['chocked', 'at-pit', 'taut', 'below'] as const;
const STONE = ['lying', 'upright', 'leaning', 'down', 'set'] as const;

/** The stone circle: hold the hauled-up stone, pack its pit, rewind the rammer back up to tamp the packing. */
export const CIRCLE: TimeRoom = {
  id: 'circle',
  scene: 'circle',
  // What the checker proves (P15/P16): no way round with fewer distinct powers or less capacity.
  needs: { powers: 2 },
  objects: [
    { id: 'chock', hs: 'chock', states: ['in', 'out'], next: stay(['in', 'out']) },
    { id: 'pit', hs: 'pit', states: ['open', 'filled', 'packed'], next: stay(['open', 'filled', 'packed']) },
    // The rolling boulder: past the pit, then the rope taut (hauling the stone up), then on down the hill.
    { id: 'rammer', hs: 'rammer', states: RAMMER, next: { chocked: 'at-pit', 'at-pit': 'taut', taut: 'below', below: 'below' }, rewindable: true, trigger: { obj: 'chock', is: 'out' } },
    // The new stone: hauled upright, it leans and falls back unless something holds it. Marked for hold only.
    { id: 'stone', hs: 'stone', states: STONE, next: { lying: 'lying', upright: 'leaning', leaning: 'down', down: 'down', set: 'set' }, holdable: true }
  ],
  rules: [
    { when: { all: [{ obj: 'rammer', is: 'taut' }, { obj: 'stone', is: 'lying' }] }, then: [{ obj: 'stone', to: 'upright' }] },
    {
      when: { all: [{ obj: 'rammer', is: 'at-pit' }, { obj: 'pit', is: 'filled' }, { obj: 'stone', is: 'upright' }] },
      then: [{ obj: 'pit', to: 'packed' }, { obj: 'stone', to: 'set' }]
    }
  ],
  stages: [
    {
      goal: { obj: 'stone', is: 'set' },
      failure: { obj: 'stone', is: 'down' },
      // The chapter turn: the fold carries the technician on, centuries later, to the harbour below the hill.
      solved: [{ take: 'packers' }, { set: 'stone-raised', to: 1 }, { travelEra: 'harbour', at: 'quay' }]
    }
  ]
};

export const BRONZE_SCENES: readonly Scene[] = [
  {
    id: 'hill',
    region: 'site',
    era: 'bronze',
    location: 'hill',
    onEnter: [{ when: { not: { any: [{ visited: 'quarry' }, { visited: 'river' }] } } }, {}],
    hotspots: [
      {
        id: 'circle-path',
        shape: S.hill['circle-path'],
        on: {
          examine: [{ then: [{ learn: 'circle-shear' }] }],
          use: [{ when: { all: [{ room: 'quarry' }, { room: 'river' }] }, then: [{ go: 'circle' }] }, {}]
        }
      },
      { id: 'hide', shape: S.hill.hide, on: { examine: [{ then: [{ learn: 'hide-signs' }] }] } },
      { id: 'elder', shape: S.hill.elder, on: { talk: [{ then: [{ dialogue: 'elder' }] }] } },
      {
        id: 'quarry-path',
        shape: S.hill['quarry-path'],
        on: { use: [{ when: { room: 'quarry' } }, { when: { flag: 'p-rewind' }, then: [{ go: 'quarry' }] }, {}] }
      },
      {
        id: 'river-path',
        shape: S.hill['river-path'],
        on: { use: [{ when: { room: 'river' } }, { when: { flag: 'raft-ready' }, then: [{ go: 'river' }] }, {}] }
      }
    ]
  },
  {
    id: 'quarry',
    region: 'site',
    // The description follows what changes here (checker rule P18).
    desc: [{ when: { obj: 'climber', is: 'top' } }, {}],
    era: 'bronze',
    location: 'quarry',
    // Chapters are one way and a solved room stays behind: no map travel into or out of a room scene.
    map: false,
    hotspots: [
      { id: 'out', shape: S.quarry.out, on: { use: [{ then: [{ go: 'hill' }] }] } },
      {
        id: 'stake',
        shape: S.quarry.stake,
        on: {
          examine: [{ when: { obj: 'stake', is: 'tied' } }, {}],
          use: [
            { when: { all: [{ obj: 'climber', is: 'top' }, { obj: 'stake', is: 'tied' }] }, then: [{ obj: 'stake', to: 'free' }] },
            { when: { obj: 'stake', is: 'tied' } },
            {}
          ]
        }
      },
      {
        id: 'slab',
        shape: S.quarry.slab,
        on: {
          use: [
            { when: { all: [{ obj: 'climber', is: 'foot' }, { obj: 'slab', is: 'across' }] }, then: [{ obj: 'climber', to: 'over' }] },
            { when: { obj: 'slab', is: 'cracked' } },
            {}
          ]
        }
      },
      {
        id: 'slope',
        shape: S.quarry.slope,
        // The way between top and foot, right wherever you stand (checker rule P17).
        timeless: true,
        on: {
          use: [
            { when: { obj: 'climber', is: 'top' }, then: [{ obj: 'climber', to: 'foot' }] },
            { when: { obj: 'climber', is: 'foot' }, then: [{ obj: 'climber', to: 'top' }] }
          ]
        }
      },
      { id: 'stack', shape: S.quarry.stack }
    ]
  },
  {
    id: 'river',
    region: 'site',
    // The description follows what changes here (checker rule P18).
    desc: [{ when: { obj: 'beam', is: 'bank' } }, {}],
    era: 'bronze',
    location: 'river',
    // Chapters are one way and a solved room stays behind: no map travel into or out of a room scene.
    map: false,
    hotspots: [
      { id: 'landing', shape: S.river.landing },
      { id: 'raft', shape: S.river.raft },
      {
        id: 'beam',
        shape: S.river.beam,
        // Its size and weight, right on the bank or on the raft (checker rule P17).
        timeless: true,
        on: {
          use: [
            { when: { all: [{ obj: 'beam', is: 'bank' }, { obj: 'raft', is: 'bend' }] }, then: [{ obj: 'beam', to: 'loaded' }] },
            { when: { obj: 'beam', is: 'bank' } },
            {}
          ]
        }
      },
      { id: 'back', shape: S.river.back, on: { use: [{ then: [{ go: 'hill' }] }] } }
    ]
  },
  {
    id: 'circle',
    region: 'site',
    // The description follows what changes here (checker rule P18).
    desc: [{ when: { obj: 'chock', is: 'in' } }, {}],
    era: 'bronze',
    location: 'circle',
    // Chapters are one way and a solved room stays behind: no map travel into or out of a room scene.
    map: false,
    hotspots: [
      { id: 'stone', shape: S.circle.stone },
      {
        id: 'pit',
        shape: S.circle.pit,
        // What the pit is for, right in every state (checker rule P17).
        timeless: true,
        items: {
          packers: [
            { when: { all: [{ obj: 'pit', is: 'open' }, { obj: 'stone', is: 'upright' }] }, then: [{ obj: 'pit', to: 'filled' }] },
            { when: { obj: 'pit', is: 'open' } },
            {}
          ]
        }
      },
      {
        id: 'chock',
        shape: S.circle.chock,
        on: { examine: [{ when: { obj: 'chock', is: 'in' } }, {}], use: [{ when: { obj: 'chock', is: 'in' }, then: [{ obj: 'chock', to: 'out' }] }, {}] }
      },
      { id: 'rammer', shape: S.circle.rammer, on: { use: [{ when: { obj: 'rammer', is: 'chocked' } }, {}] } },
      { id: 'down', shape: S.circle.down, on: { use: [{ then: [{ go: 'hill' }] }] } }
    ]
  }
];

export const ELDER: Dialogue = {
  id: 'elder',
  nodes: [
    {
      id: 'hello',
      options: [
        { id: 'tuner', when: { not: got('shard') }, next: 'tuner', then: [{ give: 'shard' }, { learn: 'cracked' }] },
        { id: 'circle', next: 'circle', then: [{ learn: 'elder-circle' }] },
        // P2: the deduced plan becomes something to show her (scratched into the earth: no words needed).
        { id: 'plan', when: { all: [{ knows: 'raft-plan' }, { not: { flag: 'raft-ready' } }] }, next: 'plan', then: [{ set: 'raft-ready', to: 1 }] },
        { id: 'bye', next: null }
      ]
    },
    { id: 'tuner', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
    { id: 'circle', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
    { id: 'plan', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
  ]
};

const there: Cond = { visited: 'hill' };
export const BRONZE_GOALS: readonly Goal[] = [
  { id: 'greet-elder', active: there, done: { knows: 'cracked' } },
  { id: 'unseal-rewind', active: got('shard'), done: { flag: 'p-rewind' } },
  { id: 'get-packers', active: { flag: 'p-rewind' }, done: { room: 'quarry' } },
  { id: 'beam-plan', active: { flag: 'p-rewind' }, done: { flag: 'raft-ready' } },
  { id: 'fetch-beam', active: { flag: 'raft-ready' }, done: { room: 'river' } },
  { id: 'raise-stone', active: { all: [{ room: 'quarry' }, { room: 'river' }] }, done: { flag: 'stone-raised' } }
];
