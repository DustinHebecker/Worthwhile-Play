import type { Adventure, Cond, Effect, Hotspot, Rule, Shape } from '@wp/adventure-engine';
import { LATE, LATE_SHAPES } from './late';
import { NORTH } from './north';
import { DEEP } from './deep';
import { FINALE } from './finale';

/**
 * Adventure A (docs/design/adventures.md § 10.1): a lakeside valley below a reservoir that has sunk low for
 * the first time in a century.
 *
 * - Prologue (increment A1), region `village`: the jetty, the village square, the ferry keeper's hut.
 * - Chapter 2 (increment A3), region `works`: inside the dam — the hall, the keepers' lodge, the wheel gallery,
 *   the gauge room and the archive stair. The first mechanism (`network`): three sluices, marked with the tally
 *   board's creatures, drain the flooded reading room; opened in the wrong order they flood the stair down to
 *   the archive (the keepers' wheel resets the water: no losing state). The keepers' plan in the lodge tells
 *   which creature opens which channel. Each chapter's way in is one way (the state space stays per chapter).
 * - Chapter 3 (increment A4), region `archive`: the drowned library — the reading room, the archivist's cell, the
 *   catalogue and the stacks. Deduction: three faded index cards (read with a magnifier), one with its shelf mark
 *   scratched out; the other two give the rule (subject → creature section, year → shelf). The flood-night
 *   ledger found that way names who gave the order and shows the way down to the Undercroft. The rake from
 *   chapter 1 reaches the archivist's keys.
 * - Chapter 4 (increment A5), region `undercroft`: the drowned lower town below the archive. The Drowned Watch
 *   (two lanterns sweeping the street on cycles of three and two) is passed by watching, not fighting; the echo
 *   of the night keeper opens conversation topics as clues are known (P2); the keepers' gaff, the first weapon,
 *   lies in his house. The chapter ends at the foundry gate.
 * - Chapter 5 (increment A6), region `foundry`: the master of works' foundry. The first fight (mechanism `duel`):
 *   the silt hound guards the casting pit; it telegraphs every move, and reading its cycle — strike while it
 *   growls, brace for the lunge, step aside from the snap, wait while it sinks — wins it. The key to the
 *   master's strongbox hides in the mould of the dam bell (the tower-and-key seal from chapter 4); his letter
 *   shows the way to the council chamber.
 * - Chapter 6 (increment A7), region `council`: the drowned council chamber. The clerk's shade guards the records
 *   and is answered, not fought (P1): its three questions — who called the session, what was decided, whose
 *   hand carried it out — are answered by showing clues from the journal. Two deductions (the cut-out vote page
 *   and the prised-off name plate, then the ballot slips) show that the deciding vote came from a councillor
 *   whose name was removed everywhere; told that, the shade unchains the water-gate to the canals, which the
 *   gaff turns.
 * - Chapter 7 (increment A8), region `canals`: the canals below the old town. The second mechanism `network`: a
 *   lock between the canal head and the lower reach, whose spill basin takes only two of the three units of
 *   water — the upper paddle has to be shut before the boat goes in, or the lock never runs low (the lake intake
 *   in the lock chamber resets the water: no losing state). The lock keeper's echo opens topics (P2). The
 *   second fight (`duel`): eels under the boat, open only when they rise to bite; the punt pole is the weapon.
 *   The wreck of the First Councillor's boat shows where he went: into the old shafts.
 * - Chapter 1 (increment A2), region `shore`: the far shore where the sluice keepers lived — the landing, the
 *   lane, the boathouse, the bell tower, the gatehouse and the gate to the sluice works. Testimony chains
 *   (two accounts of the flood night that cannot both be true), a bell call deduced from carved marks, and a
 *   tool built from two parts that serves twice (lever and rake).
 *
 * The puzzles are language-independent where possible (pictograms, notches, marks, cause and effect).
 * Structure only: every text lives in `content/<locale>.ts` under keys derived from these ids.
 */

/** Hotspot shapes in scene units (1600 × 900); the art draws its objects at the same places. */
const EARLY_SHAPES = {
  jetty: {
    keeper: { x: 1080, y: 380, w: 150, h: 300 },
    lamp: { x: 300, y: 250, w: 130, h: 200 },
    boat: { x: 620, y: 600, w: 380, h: 170 },
    lock: { x: 1010, y: 610, w: 120, h: 120 },
    path: { x: 1400, y: 470, w: 200, h: 260 }
  },
  square: {
    board: { x: 640, y: 300, w: 300, h: 260 },
    well: { x: 1060, y: 480, w: 230, h: 230 },
    door: { x: 180, y: 330, w: 190, h: 330 },
    path: { x: 1400, y: 560, w: 200, h: 260 }
  },
  hut: {
    flask: { x: 980, y: 260, w: 130, h: 160 },
    hearth: { x: 520, y: 430, w: 380, h: 300 },
    door: { x: 1330, y: 280, w: 200, h: 420 }
  },
  landing: {
    keeper: { x: 200, y: 360, w: 150, h: 310 },
    wreck: { x: 700, y: 600, w: 460, h: 190 },
    steps: { x: 1360, y: 300, w: 220, h: 420 }
  },
  lane: {
    boathouse: { x: 60, y: 330, w: 210, h: 330 },
    mender: { x: 440, y: 400, w: 160, h: 300 },
    memorial: { x: 700, y: 500, w: 170, h: 210 },
    tower: { x: 1000, y: 280, w: 180, h: 330 },
    gatehouse: { x: 1380, y: 460, w: 200, h: 300 },
    steps: { x: 620, y: 750, w: 360, h: 140 }
  },
  boathouse: {
    rope: { x: 240, y: 540, w: 220, h: 160 },
    pole: { x: 700, y: 200, w: 130, h: 540 },
    'rake-head': { x: 980, y: 580, w: 220, h: 140 },
    door: { x: 1350, y: 280, w: 200, h: 420 }
  },
  tower: {
    marks: { x: 180, y: 360, w: 240, h: 320 },
    bell: { x: 620, y: 110, w: 360, h: 360 },
    door: { x: 1250, y: 300, w: 200, h: 420 }
  },
  gatehouse: {
    lane: { x: 30, y: 470, w: 220, h: 300 },
    shutter: { x: 640, y: 250, w: 300, h: 260 },
    warden: { x: 640, y: 230, w: 300, h: 300 },
    gate: { x: 1350, y: 420, w: 220, h: 320 }
  },
  gate: {
    back: { x: 40, y: 520, w: 220, h: 300 },
    gate: { x: 560, y: 170, w: 480, h: 580 },
    passage: { x: 600, y: 230, w: 400, h: 520 }
  },
  hall: {
    out: { x: 40, y: 360, w: 220, h: 420 },
    plaque: { x: 660, y: 220, w: 280, h: 200 },
    lodge: { x: 380, y: 360, w: 200, h: 360 },
    gallery: { x: 1060, y: 340, w: 230, h: 380 },
    stair: { x: 1340, y: 420, w: 230, h: 360 }
  },
  lodge: {
    desk: { x: 220, y: 480, w: 360, h: 220 },
    coat: { x: 720, y: 220, w: 170, h: 380 },
    crank: { x: 1000, y: 300, w: 180, h: 160 },
    'oil-can': { x: 1060, y: 560, w: 150, h: 160 },
    door: { x: 1350, y: 280, w: 200, h: 440 }
  },
  gallery: {
    heron: { x: 200, y: 380, w: 240, h: 300 },
    fish: { x: 560, y: 380, w: 240, h: 300 },
    frog: { x: 920, y: 380, w: 240, h: 300 },
    wheel: { x: 1240, y: 300, w: 260, h: 380 },
    hall: { x: 40, y: 700, w: 300, h: 180 },
    gauges: { x: 1300, y: 720, w: 280, h: 160 }
  },
  gauges: {
    room: { x: 260, y: 200, w: 200, h: 500 },
    stair: { x: 700, y: 200, w: 200, h: 500 },
    sump: { x: 1140, y: 200, w: 200, h: 500 },
    gallery: { x: 40, y: 720, w: 300, h: 160 }
  },
  stair: {
    shaft: { x: 520, y: 200, w: 560, h: 600 },
    hall: { x: 40, y: 400, w: 220, h: 400 }
  },
  'reading-room': {
    desk: { x: 520, y: 520, w: 380, h: 200 },
    catalogue: { x: 80, y: 300, w: 240, h: 420 },
    cell: { x: 1020, y: 360, w: 180, h: 340 },
    gate: { x: 1300, y: 240, w: 260, h: 500 }
  },
  cell: {
    keys: { x: 640, y: 160, w: 200, h: 200 },
    chest: { x: 260, y: 540, w: 300, h: 180 },
    door: { x: 1340, y: 300, w: 200, h: 420 }
  },
  catalogue: {
    sluice: { x: 280, y: 300, w: 260, h: 220 },
    town: { x: 670, y: 300, w: 260, h: 220 },
    scratched: { x: 1060, y: 300, w: 260, h: 220 },
    back: { x: 40, y: 700, w: 320, h: 180 }
  },
  stacks: {
    heron: { x: 140, y: 200, w: 300, h: 520 },
    fish: { x: 540, y: 200, w: 300, h: 520 },
    frog: { x: 940, y: 200, w: 300, h: 520 },
    trapdoor: { x: 150, y: 730, w: 300, h: 150 },
    back: { x: 1330, y: 220, w: 230, h: 360 }
  },
  'stair-foot': {
    street: { x: 1280, y: 300, w: 280, h: 460 },
    plaque: { x: 560, y: 260, w: 260, h: 220 }
  },
  street: {
    doorway: { x: 120, y: 300, w: 240, h: 440 },
    'lantern-a': { x: 560, y: 160, w: 180, h: 220 },
    'lantern-b': { x: 900, y: 200, w: 180, h: 220 },
    house: { x: 1300, y: 300, w: 260, h: 440 },
    back: { x: 600, y: 760, w: 400, h: 130 }
  },
  house: {
    echo: { x: 640, y: 260, w: 220, h: 420 },
    gaff: { x: 1060, y: 220, w: 140, h: 520 },
    hearth: { x: 200, y: 420, w: 320, h: 300 },
    door: { x: 1350, y: 300, w: 200, h: 420 },
    square: { x: 40, y: 740, w: 320, h: 140 }
  },
  'old-square': {
    bell: { x: 600, y: 200, w: 360, h: 380 },
    gate: { x: 1220, y: 260, w: 320, h: 480 },
    house: { x: 40, y: 360, w: 240, h: 380 }
  },
  'foundry-hall': {
    furnace: { x: 560, y: 200, w: 420, h: 480 },
    office: { x: 100, y: 300, w: 220, h: 420 },
    pit: { x: 1260, y: 520, w: 300, h: 300 }
  },
  office: {
    moulds: { x: 220, y: 220, w: 520, h: 420 },
    desk: { x: 900, y: 480, w: 380, h: 220 },
    door: { x: 1360, y: 280, w: 200, h: 420 }
  },
  'casting-pit': {
    hound: { x: 600, y: 380, w: 420, h: 300 },
    strongbox: { x: 1180, y: 600, w: 260, h: 200 },
    stairs: { x: 60, y: 260, w: 240, h: 460 }
  },
  antechamber: {
    board: { x: 260, y: 220, w: 360, h: 300 },
    coats: { x: 1180, y: 240, w: 240, h: 460 },
    doors: { x: 680, y: 200, w: 380, h: 560 }
  },
  chamber: {
    table: { x: 420, y: 520, w: 760, h: 240 },
    minutes: { x: 80, y: 380, w: 220, h: 360 },
    clerk: { x: 1240, y: 260, w: 200, h: 440 },
    records: { x: 1440, y: 220, w: 140, h: 500 },
    antechamber: { x: 620, y: 120, w: 360, h: 300 }
  },
  records: {
    slips: { x: 640, y: 440, w: 300, h: 220 },
    'water-gate': { x: 1120, y: 200, w: 400, h: 560 },
    door: { x: 80, y: 240, w: 220, h: 480 }
  },
  quay: {
    boat: { x: 520, y: 620, w: 520, h: 180 },
    pole: { x: 1060, y: 520, w: 120, h: 300 },
    'fill-paddle': { x: 160, y: 300, w: 220, h: 360 },
    gauge: { x: 1240, y: 300, w: 120, h: 400 },
    lock: { x: 1380, y: 360, w: 200, h: 380 }
  },
  'lock-chamber': {
    'empty-paddle': { x: 1180, y: 300, w: 200, h: 340 },
    weir: { x: 1400, y: 180, w: 180, h: 260 },
    intake: { x: 60, y: 160, w: 220, h: 260 },
    marks: { x: 420, y: 220, w: 260, h: 220 },
    echo: { x: 760, y: 300, w: 200, h: 400 },
    'upper-gate': { x: 40, y: 460, w: 300, h: 360 },
    'lower-gate': { x: 1060, y: 640, w: 500, h: 220 }
  },
  reach: {
    eels: { x: 560, y: 560, w: 520, h: 240 },
    wreck: { x: 160, y: 520, w: 320, h: 220 },
    tunnel: { x: 1200, y: 240, w: 360, h: 460 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

/** Hotspot shapes of every scene (chapters 8–13 in `late.ts`). */
export const SHAPES = { ...EARLY_SHAPES, ...LATE_SHAPES };

const notTaken = (item: string): Cond => ({ not: { any: [{ has: item }, { used: item }] } });
const got = (item: string): Cond => ({ any: [{ has: item }, { used: item }] });
/** Waiting in the doorway, you watch both lanterns: their rounds go into the journal. */
const WATCHED: readonly Effect[] = [{ learn: 'watch-a' }, { learn: 'watch-b' }];

/**
 * A sluice wheel in the gallery: turning it toggles its sluice and lets the water settle. `ready` is the
 * repair it needs first (the heron wheel lacks its crank, the frog wheel is rusted fast).
 */
function wheel(creature: 'heron' | 'fish' | 'frog', ready: Cond | undefined, items: Readonly<Record<string, readonly Rule[]>>): Hotspot {
  const open = `${creature}-open`;
  const turn = [
    { when: { flag: open }, then: [{ set: open, to: 0 }, { flow: 'works' }] },
    { then: [{ set: open, to: 1 }, { flow: 'works' }] }
  ] as const;
  // Looking at it tells what keeps it from turning, else whether its sluice is open (checker rule P17).
  const looks = [{ when: { flag: open } }, {}];
  return {
    id: creature,
    shape: SHAPES.gallery[creature],
    on: { examine: ready ? [{ when: { not: ready } }, ...looks] : looks, use: ready ? [{ when: { not: ready } }, ...turn] : turn },
    items
  };
}

/**
 * An index card in the catalogue: faded, readable only through the magnifier. Reading it puts the card's
 * content in the journal.
 */
function card(id: 'sluice' | 'town' | 'scratched'): Hotspot {
  return { id, shape: SHAPES.catalogue[id], on: { examine: [{ when: { has: 'magnifier' }, then: [{ learn: `card-${id}` }] }, {}] } };
}

/**
 * A lantern of the Drowned Watch: looking at it tells where in its sweep it is (one text per position) and
 * notes its sweep in the journal.
 */
function lantern(id: 'lantern-a' | 'lantern-b', clue: string, last: number): Hotspot {
  return {
    id,
    shape: SHAPES.street[id],
    on: { examine: Array.from({ length: last + 1 }, (_, n) => ({ when: { flag: id, eq: n }, then: [{ learn: clue }] })) }
  };
}

/** A gauge column: what it shows depends on its basin's level (one text per level, 0…max). */
function gauge(id: 'room' | 'stair' | 'sump', basin: string, max: number): Hotspot {
  return {
    id,
    shape: SHAPES.gauges[id],
    on: { examine: Array.from({ length: max + 1 }, (_, n) => ({ when: { flag: basin, eq: n } })) }
  };
}

/** Every water flag of the canals back at rest (chapter 7's intake starts from here; so does the chapter exit). */
const CANAL_REST: readonly Effect[] = ['canal-head', 'lock-water', 'reach-water', 'canal-spill', 'fill-open', 'empty-open', 'weir-open'].map((f) => ({ set: f, to: 0 }));

/** A paddle (small sluice) of the canals: using it opens or shuts it, then the water settles. */
function paddle(id: 'fill' | 'empty' | 'weir', shape: Shape): Hotspot {
  const open = `${id}-open`;
  return {
    id: id === 'weir' ? 'weir' : `${id}-paddle`,
    shape,
    // What it does, not where it stands: right in every state (checker rule P17).
    timeless: true,
    on: {
      use: [
        { when: { flag: open }, then: [{ set: open, to: 0 }, { flow: 'canals' }] },
        { then: [{ set: open, to: 1 }, { flow: 'canals' }] }
      ]
    }
  };
}

/** Prologue to chapter 7; `ADVENTURE_A` below adds chapters 8–13 from `late.ts`. */
const EARLY: Adventure = {
  id: 'adventure-a',
  contentVersion: 11,
  // The reading room has stood full since the flood (chapter 2's network starts here).
  start: { scene: 'jetty', flags: { room: 3 } },
  flags: {
    'chain-open': { max: 1 },
    'keeper-ready': { max: 1 },
    crossed: { max: 1 },
    'tower-open': { max: 1 },
    'bell-rope': { max: 1 },
    'warden-called': { max: 1 },
    'warden-trusts': { max: 1 },
    'gate-open': { max: 1 },
    // Chapter 2: basins (levels) and sluices of the works, and the wheels' repairs.
    room: { max: 3 },
    'stair-water': { max: 2 },
    sump: { max: 1 },
    spill: { max: 2 },
    'heron-open': { max: 1 },
    'fish-open': { max: 1 },
    'frog-open': { max: 1 },
    'heron-crank': { max: 1 },
    'frog-free': { max: 1 },
    descended: { max: 1 },
    // Chapter 3.
    'stacks-open': { max: 1 },
    undercroft: { max: 1 },
    // Chapter 4: the two lanterns of the Drowned Watch (positions in their sweep), the foundry gate.
    'lantern-a': { max: 2 },
    'lantern-b': { max: 1 },
    'street-crossed': { max: 1 },
    'gate-levered': { max: 1 },
    'foundry-open': { max: 1 },
    // Chapter 5: the silt hound (wounds dealt, wounds taken, place in its cycle), the strongbox, the way on.
    'hound-wounds': { max: 3 },
    fatigue: { max: 4 },
    'hound-step': { max: 3 },
    'hound-gone': { max: 1 },
    'box-open': { max: 1 },
    'furnace-open': { max: 1 },
    // Chapter 6: the clerk's questions answered so far, the records, the shade's account, the water-gate.
    'clerk-q': { max: 3 },
    'records-open': { max: 1 },
    'clerk-told': { max: 1 },
    'canal-gate': { max: 1 },
    // Chapter 7: the canal network (levels and paddles), the eels (wounds, chill, cycle), the way on.
    'canal-head': { max: 3 },
    'lock-water': { max: 2 },
    'reach-water': { max: 2 },
    'canal-spill': { max: 2 },
    'fill-open': { max: 1 },
    'empty-open': { max: 1 },
    'weir-open': { max: 1 },
    'eel-wounds': { max: 2 },
    chill: { max: 3 },
    'eel-step': { max: 2 },
    'eels-gone': { max: 1 },
    'shafts-reached': { max: 1 }
  },
  items: [{ id: 'lamp' }, { id: 'oil' }, { id: 'lamp-filled' }, { id: 'lamp-lit' }, { id: 'rope' }, { id: 'pole' }, { id: 'rake-head' }, { id: 'rake' }, { id: 'gate-key' }, { id: 'crank' }, { id: 'oil-can' }, { id: 'magnifier' }, { id: 'stacks-key' }, { id: 'blotter' }, { id: 'ledger' }, { id: 'gaff' }, { id: 'box-key' }, { id: 'punt-pole' }],
  clues: [
    { id: 'ferry-rule' },
    { id: 'fog-fear' },
    { id: 'heron-notches' },
    { id: 'chain-code' },
    { id: 'bell-call' },
    { id: 'bell-marks' },
    { id: 'call-pattern' },
    { id: 'mender-story' },
    { id: 'warden-story' },
    { id: 'key-lost' },
    { id: 'night-contradiction' },
    { id: 'plaque-warning' },
    { id: 'sluice-plan' },
    { id: 'card-sluice' },
    { id: 'card-town' },
    { id: 'card-scratched' },
    { id: 'section-heron' },
    { id: 'shelf-four' },
    { id: 'ledger-mark' },
    { id: 'ledger-entry' },
    { id: 'watch-a' },
    { id: 'watch-b' },
    { id: 'watch-gap' },
    { id: 'master-seal' },
    { id: 'foundry-bar' },
    { id: 'hound-ways' },
    { id: 'bell-mould' },
    { id: 'furnace-way' },
    { id: 'summons' },
    { id: 'seat-plates' },
    { id: 'minutes-gap' },
    { id: 'first-councillor' },
    { id: 'vote-tally' },
    { id: 'nameless-vote' },
    { id: 'lock-rule' },
    { id: 'eel-ways' },
    { id: 'councillor-route' }
  ],
  scenes: [
    {
      id: 'jetty',
      region: 'village',
      // The description follows what changes here (checker rule P18).
      desc: [{ when: { not: { flag: 'chain-open' } } }, {}],
      onEnter: [{ when: { not: { visited: 'square' } } }, {}],
      hotspots: [
        {
          id: 'keeper',
          shape: SHAPES.jetty.keeper,
          // She keeps watching the fog, lamp or not (checker rule P17).
          timeless: true,
          on: { talk: [{ then: [{ dialogue: 'keeper' }] }] },
          items: {
            'lamp-lit': [{ then: [{ take: 'lamp-lit' }, { set: 'keeper-ready', to: 1 }] }],
            lamp: [{}],
            'lamp-filled': [{}]
          }
        },
        { id: 'lamp', shape: SHAPES.jetty.lamp, visible: notTaken('lamp'), on: { take: [{ then: [{ give: 'lamp' }] }] } },
        {
          id: 'boat',
          shape: SHAPES.jetty.boat,
          on: {
            use: [
              { when: { all: [{ flag: 'chain-open' }, { flag: 'keeper-ready' }] }, then: [{ set: 'crossed', to: 1 }, { go: 'landing' }] },
              { when: { flag: 'chain-open' } },
              {}
            ]
          }
        },
        {
          id: 'lock',
          shape: SHAPES.jetty.lock,
          visible: { not: { flag: 'chain-open' } },
          on: { use: [{ when: { knows: 'chain-code' }, then: [{ set: 'chain-open', to: 1 }] }, {}] }
        },
        { id: 'path', shape: SHAPES.jetty.path, on: { use: [{ then: [{ go: 'square' }] }] } }
      ]
    },
    {
      id: 'square',
      region: 'village',
      hotspots: [
        { id: 'board', shape: SHAPES.square.board, on: { examine: [{ then: [{ learn: 'heron-notches' }] }] } },
        { id: 'well', shape: SHAPES.square.well, on: { use: [{}] } },
        { id: 'door', shape: SHAPES.square.door, on: { use: [{ then: [{ go: 'hut' }] }] } },
        { id: 'path', shape: SHAPES.square.path, on: { use: [{ then: [{ go: 'jetty' }] }] } }
      ]
    },
    {
      id: 'hut',
      region: 'village',
      // Its description names nothing that changes here (checker rule P18).
      timeless: true,
      hotspots: [
        { id: 'flask', shape: SHAPES.hut.flask, visible: notTaken('oil'), on: { take: [{ then: [{ give: 'oil' }] }] } },
        {
          id: 'hearth',
          shape: SHAPES.hut.hearth,
          // Lighting the lamp leaves the embers as they were (checker rule P17).
          timeless: true,
          items: { 'lamp-filled': [{ then: [{ take: 'lamp-filled' }, { give: 'lamp-lit' }] }], lamp: [{}], oil: [{}] }
        },
        { id: 'door', shape: SHAPES.hut.door, on: { use: [{ then: [{ go: 'square' }] }] } }
      ]
    },
    // ── Chapter 1: the keepers' shore ─────────────────────────────────────────────────────────────
    {
      id: 'landing',
      region: 'shore',
      // Its description names nothing that changes here (checker rule P18).
      timeless: true,
      onEnter: [{ when: { not: { visited: 'lane' } } }, {}],
      hotspots: [
        { id: 'keeper', shape: SHAPES.landing.keeper, on: { talk: [{}] } },
        {
          id: 'wreck',
          shape: SHAPES.landing.wreck,
          visible: notTaken('gate-key'),
          items: { rake: [{ then: [{ give: 'gate-key' }] }], pole: [{}], 'rake-head': [{}], rope: [{}] }
        },
        { id: 'steps', shape: SHAPES.landing.steps, on: { use: [{ then: [{ go: 'lane' }] }] } }
      ]
    },
    {
      id: 'lane',
      region: 'shore',
      // Its description names nothing that changes here (checker rule P18).
      timeless: true,
      hotspots: [
        { id: 'mender', shape: SHAPES.lane.mender, on: { talk: [{ then: [{ dialogue: 'mender' }] }] }, clues: { 'warden-story': [{}], 'night-contradiction': [{}] } },
        { id: 'memorial', shape: SHAPES.lane.memorial },
        { id: 'boathouse', shape: SHAPES.lane.boathouse, on: { use: [{ then: [{ go: 'boathouse' }] }] } },
        {
          id: 'tower',
          shape: SHAPES.lane.tower,
          on: {
            examine: [{ when: { not: { flag: 'tower-open' } } }, {}],
            use: [{ when: { flag: 'tower-open' }, then: [{ go: 'tower' }] }, {}]
          },
          // Two parts, one tool, two uses: the bare pole or the finished rake levers the jammed beam.
          items: {
            pole: [{ when: { flag: 'tower-open' } }, { then: [{ set: 'tower-open', to: 1 }] }],
            rake: [{ when: { flag: 'tower-open' } }, { then: [{ set: 'tower-open', to: 1 }] }],
            rope: [{}]
          }
        },
        { id: 'gatehouse', shape: SHAPES.lane.gatehouse, on: { use: [{ then: [{ go: 'gatehouse' }] }] } },
        { id: 'steps', shape: SHAPES.lane.steps, on: { use: [{ then: [{ go: 'landing' }] }] } }
      ]
    },
    {
      id: 'boathouse',
      region: 'shore',
      // The description follows what changes here (checker rule P18).
      desc: [{ when: { not: { all: [got('rope'), { any: [got('pole'), got('rake')] }, { any: [got('rake-head'), got('rake')] }] } } }, {}],
      hotspots: [
        { id: 'rope', shape: SHAPES.boathouse.rope, visible: notTaken('rope'), on: { take: [{ then: [{ give: 'rope' }] }] } },
        { id: 'pole', shape: SHAPES.boathouse.pole, visible: { all: [notTaken('pole'), notTaken('rake')] }, on: { take: [{ then: [{ give: 'pole' }] }] } },
        { id: 'rake-head', shape: SHAPES.boathouse['rake-head'], visible: { all: [notTaken('rake-head'), notTaken('rake')] }, on: { take: [{ then: [{ give: 'rake-head' }] }] } },
        { id: 'door', shape: SHAPES.boathouse.door, on: { use: [{ then: [{ go: 'lane' }] }] } }
      ]
    },
    {
      id: 'tower',
      region: 'shore',
      // Its description names nothing that changes here (checker rule P18).
      timeless: true,
      hotspots: [
        { id: 'marks', shape: SHAPES.tower.marks, on: { examine: [{ then: [{ learn: 'bell-marks' }] }] } },
        {
          id: 'bell',
          shape: SHAPES.tower.bell,
          on: {
            // Whether the bell has answered shows at the gatehouse; here, only whether it has a rope (checker rule P17).
            examine: [{ when: { not: { flag: 'bell-rope' } } }, { when: { not: { flag: 'warden-called' } } }, {}],
            use: [
              { when: { not: { flag: 'bell-rope' } } },
              { when: { flag: 'warden-called' } },
              { when: { knows: 'call-pattern' }, then: [{ set: 'warden-called', to: 1 }] },
              {}
            ]
          },
          items: { rope: [{ then: [{ take: 'rope' }, { set: 'bell-rope', to: 1 }] }] }
        },
        { id: 'door', shape: SHAPES.tower.door, on: { use: [{ then: [{ go: 'lane' }] }] } }
      ]
    },
    {
      id: 'gatehouse',
      region: 'shore',
      // Its description names nothing that changes here (checker rule P18).
      timeless: true,
      hotspots: [
        { id: 'shutter', shape: SHAPES.gatehouse.shutter, visible: { not: { flag: 'warden-called' } }, on: { use: [{}], talk: [{}] } },
        {
          id: 'warden',
          shape: SHAPES.gatehouse.warden,
          visible: { flag: 'warden-called' },
          // Trusting you changes his mind, not how he looks (checker rule P17).
          timeless: true,
          on: { talk: [{ then: [{ dialogue: 'warden' }] }] },
          clues: { 'night-contradiction': [{ when: { not: { flag: 'warden-trusts' } }, then: [{ set: 'warden-trusts', to: 1 }] }, {}], 'mender-story': [{}] }
        },
        { id: 'gate', shape: SHAPES.gatehouse.gate, on: { use: [{ then: [{ go: 'gate' }] }] } },
        { id: 'lane', shape: SHAPES.gatehouse.lane, on: { use: [{ then: [{ go: 'lane' }] }] } }
      ]
    },
    {
      id: 'gate',
      region: 'shore',
      // Its description names nothing that changes here (checker rule P18).
      timeless: true,
      hotspots: [
        {
          id: 'gate',
          shape: SHAPES.gate.gate,
          visible: { not: { flag: 'gate-open' } },
          on: { use: [{ when: { has: 'gate-key' } }, {}] },
          items: { 'gate-key': [{ when: { flag: 'warden-trusts' }, then: [{ take: 'gate-key' }, { set: 'gate-open', to: 1 }] }, {}] }
        },
        { id: 'back', shape: SHAPES.gate.back, on: { use: [{ then: [{ go: 'gatehouse' }] }] } },
        { id: 'passage', shape: SHAPES.gate.passage, visible: { flag: 'gate-open' }, on: { use: [{ then: [{ go: 'hall' }] }] } }
      ]
    },
    // ── Chapter 2: the sluice works ───────────────────────────────────────────────────────────────
    {
      id: 'hall',
      region: 'works',
      onEnter: [{ when: { not: { visited: 'gallery' } } }, {}],
      hotspots: [
        { id: 'plaque', shape: SHAPES.hall.plaque, on: { examine: [{ then: [{ learn: 'plaque-warning' }] }] } },
        { id: 'lodge', shape: SHAPES.hall.lodge, on: { use: [{ then: [{ go: 'lodge' }] }] } },
        { id: 'gallery', shape: SHAPES.hall.gallery, on: { use: [{ then: [{ go: 'gallery' }] }] } },
        {
          id: 'stair',
          shape: SHAPES.hall.stair,
          on: { use: [{ then: [{ go: 'stair' }] }] }
        }
      ]
    },
    {
      id: 'lodge',
      region: 'works',
      // The description follows what changes here (checker rule P18).
      desc: [{ when: { not: { all: [got('crank'), got('oil-can')] } } }, {}],
      hotspots: [
        // The keepers' plan is read where it lies (content version 4; it used to be two halves to carry and join).
        { id: 'desk', shape: SHAPES.lodge.desk, on: { use: [{ when: { not: { knows: 'sluice-plan' } }, then: [{ learn: 'sluice-plan' }] }, {}] } },
        { id: 'coat', shape: SHAPES.lodge.coat },
        { id: 'crank', shape: SHAPES.lodge.crank, visible: notTaken('crank'), on: { take: [{ then: [{ give: 'crank' }] }] } },
        { id: 'oil-can', shape: SHAPES.lodge['oil-can'], visible: notTaken('oil-can'), on: { take: [{ then: [{ give: 'oil-can' }] }] } },
        { id: 'door', shape: SHAPES.lodge.door, on: { use: [{ then: [{ go: 'hall' }] }] } }
      ]
    },
    {
      id: 'gallery',
      region: 'works',
      // Its description names nothing that changes here (checker rule P18).
      timeless: true,
      hotspots: [
        wheel('heron', { flag: 'heron-crank' }, { crank: [{ then: [{ take: 'crank' }, { set: 'heron-crank', to: 1 }] }] }),
        wheel('fish', undefined, {}),
        wheel('frog', { flag: 'frog-free' }, { 'oil-can': [{ when: { flag: 'frog-free' } }, { then: [{ set: 'frog-free', to: 1 }] }] }),
        {
          id: 'wheel',
          shape: SHAPES.gallery.wheel,
          // What it does, right in every state (checker rule P17).
          timeless: true,
          // The keepers' wheel shuts every sluice and lets the old channels refill the reading room: a reset.
          on: {
            use: [
              {
                then: [
                  { set: 'heron-open', to: 0 },
                  { set: 'fish-open', to: 0 },
                  { set: 'frog-open', to: 0 },
                  { set: 'room', to: 3 },
                  { set: 'stair-water', to: 0 },
                  { set: 'sump', to: 0 },
                  { set: 'spill', to: 0 }
                ]
              }
            ]
          }
        },
        { id: 'gauges', shape: SHAPES.gallery.gauges, on: { use: [{ then: [{ go: 'gauges' }] }] } },
        { id: 'hall', shape: SHAPES.gallery.hall, on: { use: [{ then: [{ go: 'hall' }] }] } }
      ]
    },
    {
      id: 'gauges',
      region: 'works',
      hotspots: [
        gauge('room', 'room', 3),
        gauge('stair', 'stair-water', 2),
        gauge('sump', 'sump', 1),
        { id: 'gallery', shape: SHAPES.gauges.gallery, on: { use: [{ then: [{ go: 'gallery' }] }] } }
      ]
    },
    {
      id: 'stair',
      region: 'works',
      hotspots: [
        {
          id: 'shaft',
          shape: SHAPES.stair.shaft,
          on: {
            use: [
              { when: { flag: 'stair-water' } },
              { when: { flag: 'room' } },
              // Leaving the works settles its wheels (they no longer matter): one state, not one per wheel position.
              {
                then: [
                  { set: 'descended', to: 1 },
                  { set: 'heron-open', to: 0 },
                  { set: 'fish-open', to: 0 },
                  { set: 'frog-open', to: 0 },
                  { go: 'reading-room' }
                ]
              }
            ]
          }
        },
        { id: 'hall', shape: SHAPES.stair.hall, on: { use: [{ then: [{ go: 'hall' }] }] } }
      ]
    },
    // ── Chapter 3: the archive (one way in: the stair from the works) ─────────────────────────────
    {
      id: 'reading-room',
      region: 'archive',
      // The description follows what changes here (checker rule P18).
      desc: [{ when: { not: { flag: 'stacks-open' } } }, {}],
      onEnter: [{ when: { not: { visited: 'catalogue' } } }, {}],
      hotspots: [
        { id: 'desk', shape: SHAPES['reading-room'].desk, on: { examine: [{ when: notTaken('magnifier') }, {}], use: [{ when: notTaken('magnifier'), then: [{ give: 'magnifier' }] }, {}] } },
        { id: 'catalogue', shape: SHAPES['reading-room'].catalogue, on: { use: [{ then: [{ go: 'catalogue' }] }] } },
        { id: 'cell', shape: SHAPES['reading-room'].cell, on: { use: [{ then: [{ go: 'cell' }] }] } },
        {
          id: 'gate',
          shape: SHAPES['reading-room'].gate,
          on: { examine: [{ when: { not: { flag: 'stacks-open' } } }, {}], use: [{ when: { flag: 'stacks-open' }, then: [{ go: 'stacks' }] }, {}] },
          items: { 'stacks-key': [{ then: [{ take: 'stacks-key' }, { set: 'stacks-open', to: 1 }, { go: 'stacks' }] }] }
        }
      ]
    },
    {
      id: 'cell',
      region: 'archive',
      // Its description names nothing that changes here (checker rule P18).
      timeless: true,
      hotspots: [
        {
          id: 'keys',
          shape: SHAPES.cell.keys,
          visible: { all: [notTaken('stacks-key'), { not: { flag: 'stacks-open' } }] },
          on: { take: [{}] },
          // The rake from the keepers' shore reaches over the flooded floor.
          items: { rake: [{ then: [{ give: 'stacks-key' }] }] }
        },
        { id: 'chest', shape: SHAPES.cell.chest, timeless: true, on: { use: [{ when: notTaken('blotter'), then: [{ give: 'blotter' }] }, {}] } },
        { id: 'door', shape: SHAPES.cell.door, on: { use: [{ then: [{ go: 'reading-room' }] }] } }
      ]
    },
    {
      id: 'catalogue',
      region: 'archive',
      hotspots: [
        card('sluice'),
        card('town'),
        card('scratched'),
        { id: 'back', shape: SHAPES.catalogue.back, on: { use: [{ then: [{ go: 'reading-room' }] }] } }
      ]
    },
    {
      id: 'stacks',
      region: 'archive',
      // Its description names nothing that changes here (checker rule P18).
      timeless: true,
      hotspots: [
        { id: 'heron', shape: SHAPES.stacks.heron, timeless: true, on: { use: [{ when: { all: [{ knows: 'ledger-mark' }, notTaken('ledger')] }, then: [{ give: 'ledger' }] }, { when: got('ledger') }, {}] } },
        { id: 'fish', shape: SHAPES.stacks.fish, on: { use: [{}] } },
        { id: 'frog', shape: SHAPES.stacks.frog, on: { use: [{}] } },
        { id: 'trapdoor', shape: SHAPES.stacks.trapdoor, visible: { knows: 'ledger-entry' }, on: { use: [{ then: [{ set: 'undercroft', to: 1 }, { go: 'stair-foot' }] }] } },
        { id: 'back', shape: SHAPES.stacks.back, on: { use: [{ then: [{ go: 'reading-room' }] }] } }
      ]
    },
    // ── Chapter 4: the Undercroft (one way in: the trapdoor) ──────────────────────────────────────
    {
      id: 'stair-foot',
      region: 'undercroft',
      onEnter: [{ when: { not: { visited: 'street' } } }, {}],
      hotspots: [
        { id: 'plaque', shape: SHAPES['stair-foot'].plaque },
        { id: 'street', shape: SHAPES['stair-foot'].street, on: { use: [{ then: [{ go: 'street' }] }] } }
      ]
    },
    {
      id: 'street',
      region: 'undercroft',
      // Its description names nothing that changes here (checker rule P18).
      timeless: true,
      hotspots: [
        // Waiting in the doorway lets both lanterns sweep on: A over three places, B over two.
        {
          id: 'doorway',
          shape: SHAPES.street.doorway,
          // The lanterns' positions are told by the lanterns themselves (checker rule P17).
          timeless: true,
          on: {
            use: [
              { when: { all: [{ flag: 'lantern-a', eq: 2 }, { flag: 'lantern-b', eq: 1 }] }, then: [{ set: 'lantern-a', to: 0 }, { set: 'lantern-b', to: 0 }, ...WATCHED] },
              { when: { flag: 'lantern-a', eq: 2 }, then: [{ set: 'lantern-a', to: 0 }, { set: 'lantern-b', to: 1 }, ...WATCHED] },
              { when: { flag: 'lantern-b', eq: 1 }, then: [{ add: 'lantern-a', by: 1 }, { set: 'lantern-b', to: 0 }, ...WATCHED] },
              { then: [{ add: 'lantern-a', by: 1 }, { set: 'lantern-b', to: 1 }, ...WATCHED] }
            ]
          }
        },
        lantern('lantern-a', 'watch-a', 2),
        lantern('lantern-b', 'watch-b', 1),
        {
          id: 'house',
          shape: SHAPES.street.house,
          timeless: true,
          on: {
            use: [
              // Across only while both lanterns look away: A at its far end, B turned to the water.
              { when: { flag: 'street-crossed' }, then: [{ go: 'house' }] },
              { when: { all: [{ flag: 'lantern-a', eq: 2 }, { flag: 'lantern-b', eq: 1 }] }, then: [{ set: 'street-crossed', to: 1 }, { go: 'house' }] },
              {}
            ]
          }
        },
        { id: 'back', shape: SHAPES.street.back, on: { use: [{ then: [{ go: 'stair-foot' }] }] } }
      ]
    },
    {
      id: 'house',
      region: 'undercroft',
      // Its description names nothing that changes here (checker rule P18).
      timeless: true,
      onEnter: [{ when: { not: { visited: 'old-square' } } }, {}],
      hotspots: [
        { id: 'echo', shape: SHAPES.house.echo, on: { talk: [{ then: [{ dialogue: 'echo' }] }] } },
        { id: 'gaff', shape: SHAPES.house.gaff, visible: notTaken('gaff'), on: { take: [{ then: [{ give: 'gaff' }] }] } },
        { id: 'hearth', shape: SHAPES.house.hearth },
        { id: 'door', shape: SHAPES.house.door, on: { use: [{ then: [{ go: 'street' }] }] } },
        { id: 'square', shape: SHAPES.house.square, on: { use: [{ then: [{ go: 'old-square' }] }] } }
      ]
    },
    {
      id: 'old-square',
      region: 'undercroft',
      // Its description names nothing that changes here (checker rule P18).
      timeless: true,
      hotspots: [
        { id: 'bell', shape: SHAPES['old-square'].bell },
        {
          id: 'gate',
          shape: SHAPES['old-square'].gate,
          // Through the gate the Watch is left behind: its lanterns no longer matter (one state per chapter end).
          on: {
            examine: [{ when: { not: { flag: 'gate-levered' } } }, {}],
            use: [
              { when: { flag: 'gate-levered' }, then: [{ set: 'foundry-open', to: 1 }, { set: 'lantern-a', to: 0 }, { set: 'lantern-b', to: 0 }, { go: 'foundry-hall' }] },
              { when: { knows: 'foundry-bar' } },
              {}
            ]
          },
          items: {
            gaff: [{ when: { knows: 'foundry-bar' }, then: [{ set: 'gate-levered', to: 1 }] }, {}]
          }
        },
        { id: 'house', shape: SHAPES['old-square'].house, on: { use: [{ then: [{ go: 'house' }] }] } }
      ]
    },
    // ── Chapter 5: the foundry (one way in: the gate from the old square) ───────────────────────────
    {
      id: 'foundry-hall',
      region: 'foundry',
      onEnter: [{ when: { not: { visited: 'casting-pit' } } }, {}],
      hotspots: [
        {
          id: 'furnace',
          shape: SHAPES['foundry-hall'].furnace,
          on: {
            use: [
              {
                when: { knows: 'furnace-way' },
                // Chapter exit: the fight's counters go back to rest (the hound is gone for good).
                then: [{ set: 'furnace-open', to: 1 }, { set: 'fatigue', to: 0 }, { set: 'hound-wounds', to: 0 }, { set: 'hound-step', to: 0 }, { go: 'antechamber' }]
              },
              {}
            ]
          }
        },
        { id: 'office', shape: SHAPES['foundry-hall'].office, on: { use: [{ then: [{ go: 'office' }] }] } },
        { id: 'pit', shape: SHAPES['foundry-hall'].pit, on: { use: [{ then: [{ go: 'casting-pit' }] }] } }
      ]
    },
    {
      id: 'office',
      region: 'foundry',
      // Its description names nothing that changes here (checker rule P18).
      timeless: true,
      hotspots: [
        {
          id: 'moulds',
          shape: SHAPES.office.moulds,
          // Reading the dam bell's mould stays true once its key is taken (checker rule P17).
          timeless: true,
          on: {
            examine: [{ then: [{ learn: 'bell-mould' }] }],
            // The master's seal (chapter 4) tells which mould is the dam bell's: the key is hidden in it.
            use: [{ when: notTaken('box-key'), then: [{ give: 'box-key' }] }, {}]
          }
        },
        { id: 'desk', shape: SHAPES.office.desk, on: { examine: [{ then: [{ learn: 'hound-ways' }] }] } },
        { id: 'door', shape: SHAPES.office.door, on: { use: [{ then: [{ go: 'foundry-hall' }] }] } }
      ]
    },
    {
      id: 'casting-pit',
      region: 'foundry',
      // The description follows what changes here (checker rule P18).
      desc: [{ when: { not: { flag: 'hound-gone' } } }, { when: { not: { flag: 'box-open' } } }, {}],
      hotspots: [
        {
          id: 'hound',
          shape: SHAPES['casting-pit'].hound,
          visible: { not: { flag: 'hound-gone' } },
          // The moves are in the fight panel (the duel below); looking at the hound tells its habits.
          on: { examine: [{ then: [{ learn: 'hound-ways' }] }] }
        },
        {
          id: 'strongbox',
          shape: SHAPES['casting-pit'].strongbox,
          on: { examine: [{ when: { not: { flag: 'box-open' } } }, {}], use: [{ when: { flag: 'hound-gone' } }, {}] },
          items: { 'box-key': [{ when: { not: { flag: 'hound-gone' } } }, { then: [{ take: 'box-key' }, { set: 'box-open', to: 1 }, { learn: 'furnace-way' }] }] }
        },
        { id: 'stairs', shape: SHAPES['casting-pit'].stairs, on: { use: [{ then: [{ go: 'foundry-hall' }] }] } }
      ]
    },
    // ── Chapter 6: the council chamber (one way in: the passage behind the great furnace) ────────────────
    {
      id: 'antechamber',
      region: 'council',
      onEnter: [{ when: { not: { visited: 'chamber' } } }, {}],
      hotspots: [
        { id: 'board', shape: SHAPES.antechamber.board, on: { examine: [{ then: [{ learn: 'summons' }] }] } },
        { id: 'coats', shape: SHAPES.antechamber.coats },
        { id: 'doors', shape: SHAPES.antechamber.doors, on: { use: [{ then: [{ go: 'chamber' }] }] } }
      ]
    },
    {
      id: 'chamber',
      region: 'council',
      // Its description names nothing that changes here (checker rule P18).
      timeless: true,
      onEnter: [{ when: { not: { flag: 'clerk-q' } } }, {}],
      hotspots: [
        { id: 'table', shape: SHAPES.chamber.table, on: { examine: [{ then: [{ learn: 'seat-plates' }] }] } },
        { id: 'minutes', shape: SHAPES.chamber.minutes, on: { examine: [{ then: [{ learn: 'minutes-gap' }] }] } },
        {
          id: 'clerk',
          shape: SHAPES.chamber.clerk,
          on: {
            // Looking at the shade repeats its current question (one text per question, then its thanks).
            examine: [0, 1, 2, 3].map((n) => ({ when: { flag: 'clerk-q', eq: n } })),
            talk: [{ then: [{ dialogue: 'clerk' }] }]
          },
          // Owner decision P1: the shade is answered, not fought. Each answer is a clue shown to it, in order;
          // a known answer shown too early or again is turned away with a word on what it asks now.
          clues: {
            summons: [{ when: { flag: 'clerk-q', eq: 0 }, then: [{ set: 'clerk-q', to: 1 }] }, {}],
            'ledger-entry': [{ when: { flag: 'clerk-q', eq: 1 }, then: [{ set: 'clerk-q', to: 2 }] }, { when: { flag: 'clerk-q', eq: 0 } }, {}],
            'master-seal': [{ when: { flag: 'clerk-q', eq: 2 }, then: [{ set: 'clerk-q', to: 3 }, { set: 'records-open', to: 1 }] }, { when: { flag: 'clerk-q', lte: 1 } }, {}]
          }
        },
        { id: 'records', shape: SHAPES.chamber.records, on: { use: [{ when: { flag: 'records-open' }, then: [{ go: 'records' }] }, {}] } },
        { id: 'antechamber', shape: SHAPES.chamber.antechamber, on: { use: [{ then: [{ go: 'antechamber' }] }] } }
      ]
    },
    {
      id: 'records',
      region: 'council',
      hotspots: [
        { id: 'slips', shape: SHAPES.records.slips, on: { examine: [{ then: [{ learn: 'vote-tally' }] }] } },
        {
          id: 'water-gate',
          shape: SHAPES.records['water-gate'],
          on: { use: [{ when: { not: { flag: 'clerk-told' } } }, {}] },
          // The shade unchains it; the wheel is rusted stiff, and the gaff's hook gives the leverage.
          items: {
            // The canal beyond starts with its head basin full (chapter 7's network).
            gaff: [{ when: { flag: 'clerk-told' }, then: [{ set: 'canal-gate', to: 1 }, { set: 'canal-head', to: 3 }, { go: 'quay' }] }, {}]
          }
        },
        { id: 'door', shape: SHAPES.records.door, on: { use: [{ then: [{ go: 'chamber' }] }] } }
      ]
    },
    // ── Chapter 7: the canals (one way in: the water-gate of the records room) ────────────────────────
    {
      id: 'quay',
      region: 'canals',
      // Its description names nothing that changes here (checker rule P18).
      timeless: true,
      onEnter: [{ when: { not: { visited: 'lock-chamber' } } }, {}],
      hotspots: [
        { id: 'boat', shape: SHAPES.quay.boat },
        { id: 'pole', shape: SHAPES.quay.pole, visible: notTaken('punt-pole'), on: { take: [{ then: [{ give: 'punt-pole' }] }] } },
        paddle('fill', SHAPES.quay['fill-paddle']),
        // The gauge post shows the water in the lock (one text per level).
        { id: 'gauge', shape: SHAPES.quay.gauge, on: { examine: [0, 1, 2].map((n) => ({ when: { flag: 'lock-water', eq: n } })) } },
        {
          id: 'lock',
          shape: SHAPES.quay.lock,
          on: {
            use: [
              { when: { not: { has: 'punt-pole' } } },
              { when: { flag: 'lock-water', eq: 2 }, then: [{ go: 'lock-chamber' }] },
              {}
            ]
          }
        }
      ]
    },
    {
      id: 'lock-chamber',
      region: 'canals',
      // Its description names nothing that changes here (checker rule P18).
      timeless: true,
      hotspots: [
        paddle('empty', SHAPES['lock-chamber']['empty-paddle']),
        paddle('weir', SHAPES['lock-chamber'].weir),
        // The lake intake: the keepers' way to start over (no losing state, as in chapter 2).
        { id: 'intake', shape: SHAPES['lock-chamber'].intake, timeless: true, on: { use: [{ then: [...CANAL_REST, { set: 'canal-head', to: 1 }, { set: 'lock-water', to: 2 }] }] } },
        { id: 'marks', shape: SHAPES['lock-chamber'].marks, on: { examine: [{ then: [{ learn: 'lock-rule' }] }] } },
        { id: 'echo', shape: SHAPES['lock-chamber'].echo, on: { talk: [{ then: [{ dialogue: 'lockkeeper' }] }] } },
        {
          id: 'upper-gate',
          shape: SHAPES['lock-chamber']['upper-gate'],
          on: { use: [{ when: { flag: 'lock-water', eq: 2 }, then: [{ go: 'quay' }] }, {}] }
        },
        {
          id: 'lower-gate',
          shape: SHAPES['lock-chamber']['lower-gate'],
          on: {
            use: [
              { when: { all: [{ flag: 'lock-water', eq: 0 }, { flag: 'reach-water', eq: 0 }] }, then: [{ go: 'reach' }] },
              { when: { not: { flag: 'lock-water', eq: 0 } } },
              {}
            ]
          }
        }
      ]
    },
    {
      id: 'reach',
      region: 'canals',
      // Its description names nothing that changes here (checker rule P18).
      timeless: true,
      onEnter: [{ when: { not: { flag: 'eels-gone' } } }, {}],
      hotspots: [
        { id: 'eels', shape: SHAPES.reach.eels, visible: { not: { flag: 'eels-gone' } }, on: { examine: [{ then: [{ learn: 'eel-ways' }] }] } },
        { id: 'wreck', shape: SHAPES.reach.wreck, on: { examine: [{ then: [{ learn: 'councillor-route' }] }] } },
        {
          id: 'tunnel',
          shape: SHAPES.reach.tunnel,
          // Chapter exit: the canal's water and the fight's counters go back to rest.
          on: { use: [{ when: { flag: 'eels-gone' }, then: [{ set: 'shafts-reached', to: 1 }, ...CANAL_REST, { set: 'eel-wounds', to: 0 }, { set: 'chill', to: 0 }, { set: 'eel-step', to: 0 }, { go: 'shaft-mouth' }] }, {}] }
        }
      ]
    }
  ],
  combinations: [
    { items: ['lamp', 'oil'], rules: [{ then: [{ take: 'lamp' }, { take: 'oil' }, { give: 'lamp-filled' }] }] },
    { items: ['pole', 'rake-head'], rules: [{ then: [{ take: 'pole' }, { take: 'rake-head' }, { give: 'rake' }] }] },
    // The blotter lifts the stuck pages apart; the ledger stays readable in the journal.
    { items: ['ledger', 'blotter'], rules: [{ then: [{ take: 'blotter' }, { learn: 'ledger-entry' }] }] }
  ],
  deductions: [
    { clues: ['ferry-rule', 'heron-notches'], rules: [{ then: [{ learn: 'chain-code' }] }] },
    { clues: ['bell-call', 'bell-marks'], rules: [{ then: [{ learn: 'call-pattern' }] }] },
    { clues: ['mender-story', 'warden-story'], rules: [{ then: [{ learn: 'night-contradiction' }] }] },
    { clues: ['card-scratched', 'card-sluice'], rules: [{ then: [{ learn: 'section-heron' }] }] },
    { clues: ['card-scratched', 'card-town'], rules: [{ then: [{ learn: 'shelf-four' }] }] },
    { clues: ['section-heron', 'shelf-four'], rules: [{ then: [{ learn: 'ledger-mark' }] }] },
    { clues: ['watch-a', 'watch-b'], rules: [{ then: [{ learn: 'watch-gap' }] }] },
    { clues: ['minutes-gap', 'seat-plates'], rules: [{ then: [{ learn: 'first-councillor' }] }] },
    { clues: ['first-councillor', 'vote-tally'], rules: [{ then: [{ learn: 'nameless-vote' }] }] }
  ],
  dialogues: [
    {
      id: 'keeper',
      nodes: [
        {
          id: 'hello',
          options: [
            { id: 'crossing', next: 'crossing', then: [{ learn: 'ferry-rule' }, { learn: 'fog-fear' }] },
            { id: 'archive', next: 'archive' },
            { id: 'bye', next: null }
          ]
        },
        { id: 'crossing', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'archive', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
      ]
    },
    {
      id: 'mender',
      nodes: [
        {
          id: 'hello',
          options: [
            { id: 'bell', next: 'bell', then: [{ learn: 'bell-call' }] },
            { id: 'night', next: 'night', then: [{ learn: 'mender-story' }] },
            { id: 'bye', next: null }
          ]
        },
        { id: 'bell', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'night', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
      ]
    },
    {
      id: 'warden',
      nodes: [
        {
          id: 'hello',
          options: [
            { id: 'gate', next: 'gate', then: [{ learn: 'warden-story' }, { learn: 'key-lost' }] },
            { id: 'keepers', next: 'keepers' },
            // Owner decision P2: once both accounts of the flood night are known, they become a topic.
            {
              id: 'accounts',
              when: { all: [{ knows: 'mender-story' }, { knows: 'warden-story' }, { not: { flag: 'warden-trusts' } }] },
              next: 'accounts',
              then: [{ learn: 'night-contradiction' }, { set: 'warden-trusts', to: 1 }]
            },
            { id: 'bye', next: null }
          ]
        },
        { id: 'gate', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'keepers', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'accounts', options: [{ id: 'bye', next: null }] }
      ]
    },
    {
      id: 'echo',
      nodes: [
        {
          id: 'hello',
          options: [
            { id: 'night', next: 'night' },
            // Topics open as the matching clues are known (P2).
            { id: 'order', when: { knows: 'ledger-entry' }, next: 'order', then: [{ learn: 'master-seal' }] },
            { id: 'grandson', when: { knows: 'mender-story' }, next: 'grandson' },
            { id: 'foundry', when: { knows: 'master-seal' }, next: 'foundry', then: [{ learn: 'foundry-bar' }] },
            { id: 'bye', next: null }
          ]
        },
        { id: 'night', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'order', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'grandson', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'foundry', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
      ]
    },
    {
      id: 'clerk',
      nodes: [
        {
          id: 'hello',
          options: [
            { id: 'who', next: 'who' },
            { id: 'night', when: { knows: 'ledger-entry' }, next: 'night' },
            // P2: the conclusion of the chapter becomes the topic that moves the shade.
            { id: 'vote', when: { all: [{ knows: 'nameless-vote' }, { not: { flag: 'clerk-told' } }] }, next: 'vote', then: [{ set: 'clerk-told', to: 1 }] },
            { id: 'bye', next: null }
          ]
        },
        { id: 'who', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'night', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'vote', options: [{ id: 'bye', next: null }] }
      ]
    },
    {
      id: 'lockkeeper',
      nodes: [
        {
          id: 'hello',
          options: [
            { id: 'lock', next: 'lock', then: [{ learn: 'lock-rule' }] },
            { id: 'eels', next: 'eels', then: [{ learn: 'eel-ways' }] },
            // P2: what chapter 6 revealed opens the keeper's memory of that night.
            { id: 'councillor', when: { knows: 'nameless-vote' }, next: 'councillor' },
            { id: 'bye', next: null }
          ]
        },
        { id: 'lock', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'eels', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'councillor', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
      ]
    }
  ],
  goals: [
    { id: 'ask-keeper', active: { not: { knows: 'ferry-rule' } }, done: { knows: 'ferry-rule' } },
    { id: 'open-lock', active: { knows: 'ferry-rule' }, done: { flag: 'chain-open' } },
    { id: 'light-lamp', active: { knows: 'fog-fear' }, done: { flag: 'keeper-ready' } },
    { id: 'cross', active: { all: [{ flag: 'chain-open' }, { flag: 'keeper-ready' }] }, done: { flag: 'crossed' } },
    { id: 'find-warden', active: { flag: 'crossed' }, done: { flag: 'warden-called' } },
    { id: 'open-tower', active: { knows: 'bell-call' }, done: { flag: 'tower-open' } },
    { id: 'ask-warden', active: { flag: 'warden-called' }, done: { knows: 'warden-story' } },
    { id: 'find-key', active: { knows: 'key-lost' }, done: got('gate-key') },
    { id: 'win-warden', active: { knows: 'warden-story' }, done: { flag: 'warden-trusts' } },
    { id: 'open-gate', active: { all: [{ flag: 'warden-trusts' }, got('gate-key')] }, done: { flag: 'gate-open' } },
    { id: 'enter-works', active: { flag: 'gate-open' }, done: { visited: 'gallery' } },
    { id: 'read-plan', active: { visited: 'gallery' }, done: { knows: 'sluice-plan' } },
    { id: 'fix-wheels', active: { visited: 'gallery' }, done: { all: [{ flag: 'heron-crank' }, { flag: 'frog-free' }] } },
    { id: 'drain-room', active: { visited: 'gallery' }, done: { all: [{ flag: 'room', eq: 0 }, { flag: 'stair-water', eq: 0 }] } },
    { id: 'descend', active: { goal: 'drain-room' }, done: { flag: 'descended' } },
    { id: 'enter-stacks', active: { flag: 'descended' }, done: { flag: 'stacks-open' } },
    { id: 'read-cards', active: { flag: 'descended' }, done: { knows: 'ledger-mark' } },
    { id: 'find-ledger', active: { all: [{ knows: 'ledger-mark' }, { flag: 'stacks-open' }] }, done: got('ledger') },
    { id: 'read-ledger', active: got('ledger'), done: { knows: 'ledger-entry' } },
    { id: 'go-down', active: { knows: 'ledger-entry' }, done: { flag: 'undercroft' } },
    { id: 'pass-watch', active: { flag: 'undercroft' }, done: { flag: 'street-crossed' } },
    { id: 'hear-echo', active: { flag: 'street-crossed' }, done: { knows: 'foundry-bar' } },
    { id: 'find-gaff', active: { knows: 'foundry-bar' }, done: got('gaff') },
    { id: 'open-foundry', active: { all: [{ knows: 'foundry-bar' }, got('gaff')] }, done: { flag: 'foundry-open' } },
    { id: 'beat-hound', active: { flag: 'foundry-open' }, done: { flag: 'hound-gone' } },
    { id: 'find-box-key', active: { flag: 'foundry-open' }, done: got('box-key') },
    { id: 'open-box', active: { all: [{ flag: 'hound-gone' }, got('box-key')] }, done: { flag: 'box-open' } },
    { id: 'go-on', active: { knows: 'furnace-way' }, done: { flag: 'furnace-open' } },
    { id: 'answer-clerk', active: { visited: 'antechamber' }, done: { flag: 'records-open' } },
    { id: 'find-vote', active: { flag: 'records-open' }, done: { knows: 'vote-tally' } },
    { id: 'name-voter', active: { knows: 'vote-tally' }, done: { knows: 'nameless-vote' } },
    { id: 'tell-clerk', active: { knows: 'nameless-vote' }, done: { flag: 'clerk-told' } },
    { id: 'follow', active: { flag: 'clerk-told' }, done: { flag: 'canal-gate' } },
    { id: 'enter-lock', active: { visited: 'quay' }, done: { visited: 'lock-chamber' } },
    { id: 'lower-lock', active: { visited: 'lock-chamber' }, done: { visited: 'reach' } },
    { id: 'beat-eels', active: { visited: 'reach' }, done: { flag: 'eels-gone' } },
    { id: 'go-shafts', active: { flag: 'eels-gone' }, done: { flag: 'shafts-reached' } }
  ],
  chapters: [
    { id: 'prologue', done: { flag: 'crossed' } },
    { id: 'shore', done: { flag: 'gate-open' } },
    { id: 'works', done: { flag: 'descended' } },
    { id: 'archive', done: { flag: 'undercroft' } },
    { id: 'undercroft', done: { flag: 'foundry-open' } },
    { id: 'foundry', done: { flag: 'furnace-open' } },
    { id: 'council', done: { flag: 'canal-gate' } },
    { id: 'canals', done: { flag: 'shafts-reached' } }
  ],
  endings: [],
  duels: [
    {
      id: 'hound',
      scene: 'casting-pit',
      foe: 'hound-wounds',
      self: 'fatigue',
      step: 'hound-step',
      // It growls (open to a strike), lunges (hard), snaps (quick), sinks into the silt. Only the growl leaves it
      // open: in motion or under the silt a strike finds nothing, so trading blows wears the player out first
      // (three strikes in a row take 3 of 4 strength and the next lunge ends the fight; the checker's shortest
      // solution proves no shortcut past the three full cycles).
      intents: [{ id: 'growl', hits: 0 }, { id: 'lunge', hits: 2, guard: true }, { id: 'snap', hits: 1, guard: true }, { id: 'sink', hits: 0, guard: true }],
      moves: [
        { id: 'strike', damage: 1, item: 'gaff' },
        { id: 'brace', damage: 0, blocks: ['lunge'] },
        { id: 'sidestep', damage: 0, blocks: ['snap'] }
      ],
      won: [{ set: 'hound-gone', to: 1 }]
    },
    {
      id: 'eels',
      scene: 'reach',
      foe: 'eel-wounds',
      self: 'chill',
      step: 'eel-step',
      // They circle under the boat, rise to bite (the only moment a jab finds them), and drag at the pole.
      // Jabbing every turn: one wound, then the drag tips the boat and the cold wins (balance rule, § 10.4).
      intents: [{ id: 'circle', hits: 0, guard: true }, { id: 'rise', hits: 1 }, { id: 'drag', hits: 2, guard: true }],
      moves: [
        { id: 'jab', damage: 1, item: 'punt-pole' },
        { id: 'brace', damage: 0, blocks: ['drag'] }
      ],
      won: [{ set: 'eels-gone', to: 1 }]
    }
  ],
  networks: [
    {
      id: 'canals',
      basins: ['canal-head', 'lock-water', 'reach-water', 'canal-spill'],
      sluices: [
        { flag: 'fill-open', from: 'canal-head', to: 'lock-water' },
        { flag: 'empty-open', from: 'lock-water', to: 'reach-water' },
        { flag: 'weir-open', from: 'reach-water', to: 'canal-spill' }
      ]
    },
    {
      id: 'works',
      basins: ['room', 'stair-water', 'sump', 'spill'],
      // Declaration order is the order in which open sluices take water (design § 3.6).
      sluices: [
        { flag: 'heron-open', from: 'room', to: 'stair-water' },
        { flag: 'fish-open', from: 'stair-water', to: 'spill' },
        { flag: 'frog-open', from: 'room', to: 'sump' }
      ]
    }
  ]
};

export const ADVENTURE_A: Adventure = {
  ...EARLY,
  flags: { ...EARLY.flags, ...LATE.flags, ...NORTH.flags, ...DEEP.flags, ...FINALE.flags },
  items: [...EARLY.items, ...LATE.items, ...NORTH.items, ...DEEP.items, ...FINALE.items],
  clues: [...EARLY.clues, ...LATE.clues, ...NORTH.clues, ...DEEP.clues, ...FINALE.clues],
  scenes: [...EARLY.scenes, ...LATE.scenes, ...NORTH.scenes, ...DEEP.scenes, ...FINALE.scenes],
  combinations: [...EARLY.combinations, ...LATE.combinations, ...NORTH.combinations, ...DEEP.combinations, ...FINALE.combinations],
  deductions: [...EARLY.deductions, ...LATE.deductions, ...NORTH.deductions, ...DEEP.deductions, ...FINALE.deductions],
  dialogues: [...EARLY.dialogues, ...LATE.dialogues, ...NORTH.dialogues, ...DEEP.dialogues, ...FINALE.dialogues],
  goals: [...EARLY.goals, ...LATE.goals, ...NORTH.goals, ...DEEP.goals, ...FINALE.goals],
  chapters: [...EARLY.chapters, ...LATE.chapters, ...NORTH.chapters, ...DEEP.chapters, ...FINALE.chapters],
  // The first chapter is the prologue (progress labels: "Prologue", then "Chapter 1" …).
  prologue: true,
  // Written to its end: both seasons, and the two ways the second can end.
  complete: true,
  endings: FINALE.endings,
  duels: [...(EARLY.duels ?? []), ...LATE.duels, ...NORTH.duels, ...FINALE.duels]
};
