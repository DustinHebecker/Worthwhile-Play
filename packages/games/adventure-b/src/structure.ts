import type { Adventure, Cond, Shape, TimeRoom } from '@wp/adventure-engine';
import { BRONZE_GOALS, BRONZE_SCENES, CIRCLE, ELDER, QUARRY, RIVER } from './bronze';
import { BRONZE_LATE_GOALS, BRONZE_LATE_SCENES, CIRCLE_LATE, KEEPER, QUARRY_LATE, RIVER_LATE } from './bronze-late';
import { ENGINEER, FOUNDING_GOALS, FOUNDING_SCENES, HOIST, RAISE, WEDGE } from './founding';
import { HARBOUR_GOALS, HARBOUR_SCENES, LOCK, MASTER, WALL, YARD } from './harbour';
import { HARBOUR_LATE_GOALS, HARBOUR_LATE_SCENES, LATE_LOCK, LATE_WALL, LATE_YARD, SUCCESSOR } from './harbour-late';
import { CHIEF, ILO_NIGHT, NIGHT_DUCT, NIGHT_GOALS, NIGHT_LAB, NIGHT_RIG, NIGHT_SCENES } from './night';
import { ILO_NOW, LIFT, NOW_GOALS, NOW_SCENES, SHEAR, STORES } from './now';
import { CHIEF_FAR, FAR_GARDEN, FAR_GOALS, FAR_HEART, FAR_RING, FAR_SCENES, ILO_FAR } from './far';
import { FINALE_GOALS, FINALE_SCENES, LAST_RUN, RETUNE, TWO_CHIEFS } from './finale';
import { CHIEF_JOINT, IN_STEP, JOINT_GOALS, JOINT_SCENES, SPLICE, THREE_RINGS } from './joint';
import { CHIEF_SEAM, LAYERS_GOALS, LAYERS_SCENES, TWIN_DOORS, TWIN_LAB, TWIN_TANK } from './layers';
import { HYDRO, ILO_KEEL, RELAY, SPUR, TRAIL_GOALS, TRAIL_SCENES } from './trail';

/**
 * Adventure B (docs/design/adventures.md § 10.2): *Against the Stream of Time* (owner 2026-12-08; German: *Gegen den Strom
 * der Zeit*), temporal science fiction.
 *
 * Slice B1, chapter 1 (era "Station now"), region `station`: the maintenance technician wakes in the calibration
 * bay of a damaged research station, the tuner (the calibration device) in hand. The time-shear calibration has
 * failed; the station lies folded across its own history.
 *
 * - **Calibration bay** (`bay`): the station's caretaker system, Ilo, explains what happened and that the tuner sealed
 *   its modes. A small deduction unseals the first power: the calibration log climbs 2, 4, 6 and jumps to 11; the
 *   rig is rated to 8 at most; so 6 was the last safe setting — once both are known, telling Ilo becomes a topic (P2)
 *   and hold is unsealed (capacity 1). A driver from the tool locker opens the vent grille; the bulkhead is jammed.
 * - **Vent duct** (`duct`, time room, *hold*): two marked fans turn at different paces (4 and 3 phases, one per
 *   beat); a fan can only be passed through its gap, and squeezing through takes two actions — if the fan turns
 *   meanwhile, its draft pushes you back. Hold the near fan at its gap, crawl through, **release** it (capacity 1),
 *   wait for the far fan's gap, hold it, crawl through. Solving leads into the outer ring; there is no way back.
 *   Ilo rides along in the tuner and guides the duct in character (entry text, the push-back, past the held fan).
 * - **Outer ring** (`ring`): through the long window the same corridor repeats, newer and lit — the fold, the chief
 *   among the crew; the notice board holds her run plan ("interlock on"); Ilo explains the lab, its blank record of the
 *   night, its doubts and the missing chief. Slow is earned (revised after the owner's playtest, 2026-12-08): the
 *   chief's recorder (slowed, the shutter takes twice as long) + the lab door's port (three beats, four moves) ⇒
 *   `slow-plan`; only then does her key card, in the tuner dock, unseal *slow*.
 * - **Shear lab** (`lab`, time room, *slow*, real-time): you stand on the plate that holds the lab's shutter open.
 *   Stepping off starts it down (shut after three beats); unclamping and taking the calibration core and getting
 *   out takes four actions. Slowed (½×), the shutter gives you the time. A shut shutter is a harmless failure
 *   (Reset room). The shutter is not marked for hold, so the device explains why hold does not reach it.
 * - Back in the ring, the core goes into the dock: its record shows the safety interlock was switched off by hand.
 *   The first chapter (and the slice) ends there.
 *
 * Chapter 2 (the Bronze-Age site) is in `bronze.ts`, chapter 3 (the harbour town, hasten and combinations) in
 * `harbour.ts`, chapter 4 (the station now, changed by what you did) in `now.ts`, chapter 5 (the calibration night, the
 * same places hours before the accident) in `night.ts`, chapter 6 (the founding: the anchor ring under construction, the ninth pylon set with the tuner) in
 * `founding.ts`, chapter 7 (the harbour, decades later: the old brig's log saved, the brig docked) in `harbour-late.ts`, chapter 8 (the hill, generations later: a grove grown to hold it) in `bronze-late.ts`, chapter 9 (back in the station now: the second traveller's trail through the keel gallery) in `trail.ts`, chapter 10 (the far-future station: the older chief, capacity 4) in `far.ts`, chapter 11 (the station now, twice: the layers drift apart) in `layers.ts`, chapter 12 (the anchor: the layers converge) in `joint.ts`, chapter 13 (the finale, two endings) in `finale.ts`; this file joins them into one adventure. Chapter 4 begins back in this file's calibration bay: its rules behind `brig-sailed` and the derived links
 * show the changed station (the bulkhead opens, the log reaches back to the founding charter, Ilo knows a new history).
 *
 * Structure only: every text lives in `content/<locale>.ts` under keys derived from these ids.
 */

/** Hotspot shapes in scene units (1600 × 900); the art draws its objects at the same places. */
export const SHAPES = {
  bay: {
    console: { x: 1060, y: 330, w: 260, h: 320 },
    rig: { x: 520, y: 130, w: 420, h: 540 },
    log: { x: 150, y: 210, w: 250, h: 190 },
    locker: { x: 150, y: 450, w: 200, h: 330 },
    door: { x: 1380, y: 170, w: 200, h: 400 },
    grille: { x: 1380, y: 620, w: 190, h: 170 }
  },
  duct: {
    back: { x: 20, y: 250, w: 190, h: 340 },
    'fan-a': { x: 420, y: 160, w: 280, h: 520 },
    'fan-b': { x: 920, y: 180, w: 260, h: 480 },
    crawl: { x: 1310, y: 190, w: 270, h: 460 }
  },
  ring: {
    window: { x: 250, y: 110, w: 900, h: 250 },
    board: { x: 330, y: 410, w: 250, h: 180 },
    speaker: { x: 1220, y: 150, w: 150, h: 170 },
    jacket: { x: 70, y: 380, w: 200, h: 330 },
    dock: { x: 690, y: 500, w: 260, h: 200 },
    'lab-door': { x: 1390, y: 330, w: 190, h: 460 }
  },
  lab: {
    plate: { x: 160, y: 680, w: 340, h: 170 },
    core: { x: 640, y: 360, w: 280, h: 300 },
    shutter: { x: 1170, y: 90, w: 360, h: 340 },
    doorway: { x: 1170, y: 450, w: 360, h: 400 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const got = (item: string): Cond => ({ any: [{ has: item }, { used: item }] });
const notTaken = (item: string): Cond => ({ not: got(item) });
const crawler = (...states: string[]): Cond => ({ any: states.map((is) => ({ obj: 'crawler', is })) });
const loop = (states: readonly string[]): Record<string, string> => Object.fromEntries(states.map((st, i) => [st, states[(i + 1) % states.length] as string]));
const stay = (states: readonly string[]): Record<string, string> => Object.fromEntries(states.map((st) => [st, st]));
/** Each fan is a rotor with one blade missing: the gap. It turns a quarter (near fan) or a third (far fan) per beat. */
const FAN_A = ['top', 'falling', 'open', 'rising'] as const;
const FAN_B = ['falling', 'open', 'high'] as const;
const CRAWLER = ['mouth', 'in-a', 'middle', 'in-b', 'end', 'pushed-a', 'pushed-b'] as const;

/** The vent duct: hold one fan at its gap, crawl through, release it, hold the other (capacity 1). */
export const DUCT: TimeRoom = {
  id: 'duct',
  scene: 'duct',
  objects: [
    { id: 'fan-a', hs: 'fan-a', states: FAN_A, next: loop(FAN_A), holdable: true },
    { id: 'fan-b', hs: 'fan-b', states: FAN_B, next: loop(FAN_B), holdable: true },
    // You, in the duct (not marked: the device never reaches people).
    { id: 'crawler', hs: 'crawl', states: CRAWLER, next: stay(CRAWLER) }
  ],
  rules: [
    // Halfway through a fan that turns, its draft pushes you back (harmless).
    { when: { all: [{ obj: 'crawler', is: 'in-a' }, { not: { obj: 'fan-a', is: 'open' } }] }, then: [{ obj: 'crawler', to: 'pushed-a' }] },
    { when: { all: [{ obj: 'crawler', is: 'in-b' }, { not: { obj: 'fan-b', is: 'open' } }] }, then: [{ obj: 'crawler', to: 'pushed-b' }] }
  ],
  stages: [{ goal: { obj: 'crawler', is: 'end' }, solved: [{ go: 'ring' }] }]
};

const SHUTTER = ['open', 'lowering', 'low', 'shut'] as const;

/** The shear lab: slow the shutter, step off the plate, free and take the core, get out under the shutter. */
export const LAB: TimeRoom = {
  id: 'lab',
  scene: 'lab',
  realtime: true,
  objects: [
    { id: 'plate', hs: 'plate', states: ['pressed', 'free'], next: stay(['pressed', 'free']) },
    { id: 'core', hs: 'core', states: ['clamped', 'loose', 'carried'], next: stay(['clamped', 'loose', 'carried']) },
    // Marked for slow only: hold does not reach it (the device says so).
    { id: 'shutter', hs: 'shutter', states: SHUTTER, next: { open: 'lowering', lowering: 'low', low: 'shut', shut: 'shut' }, scalable: true, trigger: { obj: 'plate', is: 'free' } },
    { id: 'you', hs: 'doorway', states: ['inside', 'out'], next: stay(['inside', 'out']) }
  ],
  stages: [
    {
      goal: { obj: 'you', is: 'out' },
      failure: { all: [{ obj: 'shutter', is: 'shut' }, { obj: 'you', is: 'inside' }] },
      solved: [{ give: 'core' }, { go: 'ring' }]
    }
  ]
};

export const ADVENTURE_B: Adventure = {
  id: 'adventure-b',
  contentVersion: 12,
  // One story travel per chapter turn of the planned 13 chapters (owner 2026-12-08), plus a little room (§ 9.1).
  maxEraTravels: 14,
  start: { scene: 'bay', items: ['tuner'] },
  flags: {
    'grille-open': { max: 1 },
    'p-hold': { max: 1 },
    'p-slow': { max: 1 },
    // Raised by the story (rule T5): 1 in chapter 1, more in later chapters (4 from chapter 10).
    capacity: { max: 4 },
    'core-read': { max: 1 },
    // Chapter 2 (the Bronze-Age site).
    'p-rewind': { max: 1 },
    'raft-ready': { max: 1 },
    // A fact of the Bronze-Age world (forward causality, T7): the new stone stands in the circle.
    'stone-raised': { max: 1, era: 'bronze' },
    // Chapter 3 (the harbour town).
    'p-hasten': { max: 1 },
    'lock-ready': { max: 1 },
    // A fact of the harbour's world: the brig crossed the bar.
    'brig-sailed': { max: 1, era: 'harbour' },
    // Chapter 4 (the station now, changed): the arrival in the bay has been told.
    'now-back': { max: 1 },
    // A fact of the station's world: the core's recorder is awake.
    'recorder-woken': { max: 1, era: 'now' },
    // Chapter 5 (the calibration night): the chief has opened the rig's service hatch.
    'rig-open': { max: 1 },
    // A fact of the calibration night: you saw the interlock switch flip before the hand reached it.
    'night-seen': { max: 1, era: 'calibration' },
    // Chapter 6 (the founding): the engineer trusts you (you know what the interlock is for).
    trusted: { max: 1 },
    // A fact of the founding: the ninth pylon is wedged, its core marked with your tuner's diamond.
    'ninth-set': { max: 1, era: 'founding' },
    // Chapter 7 (the harbour, decades later): the harbour master lets you down to the brig (the plan told).
    'wall-ready': { max: 1 },
    // Facts of the harbour decades later: the brig's log saved from the water; the brig home in the dock.
    'log-saved': { max: 1, era: 'harbour-late' },
    'brig-home': { max: 1, era: 'harbour-late' },
    // A fact of the hill generations later (chapter 8): the grove's roots bind the slope under the circle.
    'grove-grown': { max: 1, era: 'bronze-late' },
    // Chapter 9 (the second traveller's trail): Ilo knows who she is and opens the fold where her trail ends.
    'ilo-knows': { max: 1 },
    // A fact of the station now: you stepped into the fold at the end of her trail.
    'trail-done': { max: 1, era: 'now' },
    // Chapter 10 (the far-future station): old Ilo woken by a fresh cell.
    'ilo-lit': { max: 1 },
    // A fact of the far future: the heart's tide steadied and read.
    'far-steady': { max: 1, era: 'far' },
    // Chapter 11 (the layers drift apart): the plan told to the chief; a fact of the station now: across the seam.
    'seam-plan': { max: 1 },
    'seam-crossed': { max: 1, era: 'now' },
    // Chapter 12 (converging the layers): the coupling rod set; a fact: the two layers are one.
    tied: { max: 1 },
    'layers-one': { max: 1, era: 'now' },
    // Chapter 13 (the finale): both chiefs agree to the setting; a fact: the fold is healed; the choice.
    agreed: { max: 1 },
    healed: { max: 1, era: 'now' },
    stayed: { max: 1 },
    went: { max: 1 }
  },
  // Earliest first; the story visits them as now → Bronze Age → harbour → (chapter 4) now, changed → (chapter 5) the
  // calibration night, hours before chapter 1 → (chapter 6) the founding of the station → (chapter 7) the harbour,
  // decades after the brig first sailed (before the founding) → (chapter 8) the hill, generations after the stone was
  // raised (before the harbour town).
  eras: [{ id: 'bronze' }, { id: 'bronze-late' }, { id: 'harbour' }, { id: 'harbour-late' }, { id: 'founding' }, { id: 'calibration' }, { id: 'now' }, { id: 'far' }],
  links: [
    // Chapter 4 (station now, changed): the stone raised in the Bronze Age still stands, so the founders copied a whole
    // circle into the station's anchor — the spine is steady, the bulkhead opens, the ninth pylon holds the stone's core.
    { id: 'circle-stands', era: 'now', when: { flag: 'stone-raised' } },
    // Chapter 4: the brig crossed the bar, so her log reached the founders — the station's charter quotes it.
    { id: 'brig-log', era: 'now', when: { flag: 'brig-sailed' } },
    // Read in the harbour: through the spyglass the circle on the hill is whole, and the sight unseals hasten.
    { id: 'circle-whole', era: 'harbour', when: { flag: 'stone-raised' } },
    // Chapter 5 (the calibration night): the anchor is tuned to the whole circle, so the rig's service hatch can open.
    { id: 'night-anchor', era: 'calibration', when: { flag: 'stone-raised' } },
    // Back in the station: what you saw that night (read in chapter 9, told to Ilo).
    { id: 'night-witness', era: 'now', when: { flag: 'night-seen' } },
    // Chapter 6 (the founding): the brig crossed the bar and her log tells of the stranger's device flaring at the whole
    // circle (the sight of chapter 3), so the founders have her log — and tuned the anchor to the circle.
    { id: 'log-arrived', era: 'founding', when: { all: [{ flag: 'brig-sailed' }, { link: 'circle-whole' }] } },
    // Chapter 6: the stone raised in the Bronze Age stands, so the ninth core could be drilled from it.
    { id: 'stone-cores', era: 'founding', when: { flag: 'stone-raised' } },
    // Back in the station: the ninth pylon set with your mark (read in chapter 9, at the pylon's foot in the keel gallery).
    { id: 'ninth-mark', era: 'now', when: { flag: 'ninth-set' } },
    // Chapter 7 (the harbour, decades later): the brig comes home, old and patched, only because she once crossed the bar.
    { id: 'brig-returns', era: 'harbour-late', when: { flag: 'brig-sailed' } },
    // Back in the station: the log saved from the water, with the line the archive copy lacked (read in chapter 9 by Ilo).
    { id: 'log-kept', era: 'now', when: { flag: 'log-saved' } },
    // Chapter 8 (the hill, generations later): the stone you raised still stands, overgrown, the diamond cut into it.
    { id: 'stone-stands', era: 'bronze-late', when: { flag: 'stone-raised' } },
    // The grove's roots hold the hill steady for the founders, who tune the anchor to its circle (read in chapter 9 by the
    // anchor's gauge in the keel gallery).
    { id: 'grove-steady', era: 'founding', when: { flag: 'grove-grown' } },
    // Chapter 10 (the far future): the wild garden grew from the beans the restarted chiller kept alive (chapter 9).
    { id: 'far-beans', era: 'far', when: { room: 'hydro' } },
    // Her chart quotes the line of the brig's log you saved (chapter 7).
    { id: 'far-log', era: 'far', when: { flag: 'log-saved' } },
    // The ninth pylon, set at the founding, still stands over the heart (chapter 6).
    { id: 'far-ninth', era: 'far', when: { flag: 'ninth-set' } },
    // The rig's switch still bears the tuner's mark you saw that night (chapter 5).
    { id: 'far-night', era: 'far', when: { flag: 'night-seen' } }
  ],
  items: [{ id: 'tuner' }, { id: 'driver' }, { id: 'card' }, { id: 'core' }, { id: 'shard' }, { id: 'packers' }, { id: 'spyglass' }, { id: 'resin' }, { id: 'cap' }, { id: 'spare' }, { id: 'ninth-core' }, { id: 'log' }, { id: 'basket' }, { id: 'acorns' }, { id: 'cradle' }, { id: 'node' }, { id: 'battery' }, { id: 'chart' }, { id: 'coupling' }, { id: 'seal-key' }],
  clues: [
    { id: 'tuner-sealed' },
    { id: 'duct-way' },
    { id: 'log-steps' },
    { id: 'rig-limit' },
    { id: 'safe-setting' },
    { id: 'chief-card' },
    { id: 'core-record' },
    { id: 'circle-shear' },
    { id: 'cracked' },
    { id: 'elder-circle' },
    { id: 'rewind-rule' },
    { id: 'hide-signs' },
    { id: 'raft-plan' },
    { id: 'tide-stalled' },
    { id: 'brig-cargo' },
    { id: 'hasten-rule' },
    { id: 'lock-board' },
    { id: 'tide-plan' },
    { id: 'gun-custom' },
    { id: 'founding' },
    { id: 'core-way' },
    { id: 'anchor-stone' },
    { id: 'third-slot' },
    { id: 'night-record' },
    { id: 'night-clock' },
    { id: 'beat-early' },
    { id: 'second-tuner' },
    { id: 'spare-key' },
    { id: 'marked-switch' },
    { id: 'founders-plan' },
    { id: 'interlock-note' },
    { id: 'two-strangers' },
    { id: 'line-kept' },
    { id: 'other-stranger' },
    { id: 'your-mark' },
    { id: 'stern-locker' },
    { id: 'mend-plan' },
    { id: 'second-line' },
    // Chapter 1, revised after the owner's playtest (content version 8): the slow deduction in the outer ring.
    { id: 'chief-voice' },
    { id: 'lab-timing' },
    { id: 'slow-plan' },
    // Chapter 8 (the hill, generations later).
    { id: 'hill-strangers' },
    { id: 'diamond-scratch' },
    { id: 'raiser' },
    // Chapter 9 (the second traveller's trail).
    { id: 'cap-seat' },
    { id: 'worn-frame' },
    { id: 'chief-tuner' },
    { id: 'older-voice' },
    { id: 'traveller' },
    // Chapter 10 (the far-future station).
    { id: 'tide-chart' },
    { id: 'undoable' },
    { id: 'tide-read' },
    // Chapters 11 to 13 (the layers, the anchor, the finale).
    { id: 'drift-clock' },
    { id: 'in-step' },
    { id: 'founders-key' },
    { id: 'ring-marks' },
    { id: 'her-beat' },
    { id: 'ring-plan' },
    { id: 'one-night' },
    { id: 'fold-setting' }
  ],
  scenes: [
    {
      id: 'bay',
      region: 'station',
      // The description follows what changes here (checker rule P18).
      desc: [{ when: { not: { flag: 'now-back' } } }, {}],
      era: 'now',
      onEnter: [
        { when: { not: { visited: 'duct' } } },
        { when: { not: { flag: 'brig-sailed' } } },
        // Chapter 4: the fold sets you down here, in the changed station (told once).
        { when: { not: { flag: 'now-back' } }, then: [{ set: 'now-back', to: 1 }] },
        {}
      ],
      hotspots: [
        { id: 'console', shape: SHAPES.bay.console, on: { talk: [{ when: { not: { flag: 'brig-sailed' } }, then: [{ dialogue: 'ilo' }] }, { then: [{ dialogue: 'ilo-now' }] }] } },
        { id: 'rig', shape: SHAPES.bay.rig, on: { examine: [{ then: [{ learn: 'rig-limit' }] }] } },
        // Once the brig has sailed, the log reaches back to the founding charter, which quotes her log (T7).
        { id: 'log', shape: SHAPES.bay.log, on: { examine: [{ when: { not: { link: 'brig-log' } }, then: [{ learn: 'log-steps' }] }, { then: [{ learn: 'founding' }] }] } },
        { id: 'locker', shape: SHAPES.bay.locker, on: { examine: [{ when: notTaken('driver') }, {}], use: [{ when: notTaken('driver'), then: [{ give: 'driver' }] }, {}] } },
        // Jammed in chapter 1; with the circle whole, the anchor keeps the spine steady and the frame is straight (T7).
        { id: 'door', shape: SHAPES.bay.door, on: { use: [{ when: { not: { link: 'circle-stands' } } }, { then: [{ go: 'spine' }] }] } },
        {
          id: 'grille',
          shape: SHAPES.bay.grille,
          on: {
            examine: [{ when: { not: { flag: 'grille-open' } } }, {}],
            use: [
              { when: { all: [{ flag: 'grille-open' }, { flag: 'p-hold' }] }, then: [{ go: 'duct' }] },
              { when: { flag: 'grille-open' } },
              {}
            ]
          },
          items: { driver: [{ then: [{ take: 'driver' }, { set: 'grille-open', to: 1 }] }], tuner: [{}] }
        }
      ]
    },
    {
      id: 'duct',
      region: 'station',
      // Its description names nothing that changes here (checker rule P18).
      timeless: true,
      era: 'now',
      // Ilo, through the tuner, says what the device does here and which fan to watch (every entry while the room is
      // unsolved: it is the advice); once crossed (the map in chapter 4), a plain line.
      onEnter: [{ when: { not: { room: 'duct' } } }, {}],
      hotspots: [
        { id: 'back', shape: SHAPES.duct.back, on: { use: [{ then: [{ go: 'bay' }] }] } },
        { id: 'fan-a', shape: SHAPES.duct['fan-a'] },
        { id: 'fan-b', shape: SHAPES.duct['fan-b'] },
        {
          id: 'crawl',
          shape: SHAPES.duct.crawl,
          // The way on, right in every state; where you are shows in the room (checker rule P17).
          timeless: true,
          on: {
            use: [
              { when: { all: [crawler('mouth', 'pushed-a'), { obj: 'fan-a', is: 'open' }] }, then: [{ obj: 'crawler', to: 'in-a' }] },
              { when: crawler('in-a'), then: [{ obj: 'crawler', to: 'middle' }] },
              { when: { all: [crawler('middle', 'pushed-b'), { obj: 'fan-b', is: 'open' }] }, then: [{ obj: 'crawler', to: 'in-b' }] },
              { when: crawler('in-b'), then: [{ obj: 'crawler', to: 'end' }] },
              { when: crawler('mouth', 'pushed-a') },
              {}
            ]
          }
        }
      ]
    },
    {
      id: 'ring',
      region: 'station',
      // Its description names nothing that changes here (checker rule P18).
      timeless: true,
      era: 'now',
      // Arrival from the duct; back from the lab with the core; otherwise (the map in chapter 4) the ring, steady now.
      onEnter: [{ when: { not: { room: 'lab' } } }, { when: { has: 'core' } }, {}],
      hotspots: [
        // Story only, so it learns nothing (an optional clue would multiply every later chapter's states for the checker).
        // The fold, looked at: the same corridor years ago, the chief among the crew; gone in chapter 4.
        { id: 'window', shape: SHAPES.ring.window, on: { examine: [{ when: { not: { flag: 'brig-sailed' } } }, {}] } },
        // The chief's plan for the run: "never above 8, interlock on" (the core's record contradicts it).
        { id: 'board', shape: SHAPES.ring.board, on: { examine: [{}] } },
        { id: 'speaker', shape: SHAPES.ring.speaker, on: { talk: [{ when: { not: { flag: 'brig-sailed' } }, then: [{ dialogue: 'ilo' }] }, { then: [{ dialogue: 'ilo-now' }] }] } },
        // Her recorder (what slow does to the shutter) and her key card; the jacket stays once the card is taken.
        { id: 'jacket', shape: SHAPES.ring.jacket, timeless: true, on: { examine: [{ then: [{ learn: 'chief-voice' }] }], take: [{ when: notTaken('card'), then: [{ give: 'card' }] }, {}] } },
        {
          id: 'dock',
          shape: SHAPES.ring.dock,
          // The cradle and its slot, right before and after (checker rule P17).
          timeless: true,
          items: {
            // Earned: Ilo opens a seal with the chief's card only for a reason — what the lab needs (the deduction).
            card: [{ when: { knows: 'slow-plan' }, then: [{ take: 'card' }, { set: 'p-slow', to: 1 }] }, {}],
            // The chapter turn: the record, then the fold pulls you far back (story travel, the only way across eras).
            // What Ilo would have told in the bay is noted by now even if nobody asked: otherwise "Ask Ilo" would stay open in
            // the journal for good (and two optional clues would multiply every later chapter's states for the checker).
            core: [{ then: [{ take: 'core' }, { learn: 'tuner-sealed' }, { learn: 'duct-way' }, { learn: 'core-record' }, { set: 'core-read', to: 1 }, { travelEra: 'bronze', at: 'hill' }] }],
            tuner: [{ when: { flag: 'p-slow' } }, {}]
          }
        },
        {
          id: 'lab-door',
          shape: SHAPES.ring['lab-door'],
          on: {
            // Through its port: the shutter's stencil (three beats) against the four moves the core takes.
            examine: [{ then: [{ learn: 'lab-timing' }] }],
            use: [{ when: { room: 'lab' } }, { when: { flag: 'p-slow' }, then: [{ go: 'lab' }] }, {}]
          }
        }
      ]
    },
    {
      id: 'lab',
      region: 'station',
      // The description follows what changes here (checker rule P18).
      desc: [{ when: { all: [{ not: { obj: 'core', is: 'carried' } }, { not: got('core') }] } }, {}],
      era: 'now',
      hotspots: [
        { id: 'plate', shape: SHAPES.lab.plate, timeless: true, on: { use: [{ when: { obj: 'plate', is: 'pressed' }, then: [{ obj: 'plate', to: 'free' }] }, {}] } },
        {
          id: 'core',
          shape: SHAPES.lab.core,
          on: {
            examine: [{ when: { not: { obj: 'core', is: 'carried' } } }, {}],
            use: [{ when: { all: [{ obj: 'plate', is: 'free' }, { obj: 'core', is: 'clamped' }] }, then: [{ obj: 'core', to: 'loose' }] }, { when: { obj: 'core', is: 'clamped' } }, {}],
            take: [{ when: { obj: 'core', is: 'loose' }, then: [{ obj: 'core', to: 'carried' }] }, { when: { obj: 'core', is: 'clamped' } }, {}]
          }
        },
        { id: 'shutter', shape: SHAPES.lab.shutter },
        {
          id: 'doorway',
          shape: SHAPES.lab.doorway,
          // The way out, right in every state (checker rule P17).
          timeless: true,
          on: {
            use: [
              { when: { all: [{ obj: 'core', is: 'carried' }, { not: { obj: 'shutter', is: 'shut' } }] }, then: [{ obj: 'you', to: 'out' }] },
              { when: { obj: 'shutter', is: 'shut' } },
              {}
            ]
          }
        }
      ]
    },
    ...BRONZE_SCENES,
    ...HARBOUR_SCENES,
    ...NOW_SCENES,
    ...NIGHT_SCENES,
    ...FOUNDING_SCENES,
    ...HARBOUR_LATE_SCENES,
    ...BRONZE_LATE_SCENES,
    ...TRAIL_SCENES,
    ...FAR_SCENES,
    ...LAYERS_SCENES,
    ...JOINT_SCENES,
    ...FINALE_SCENES
  ],
  // Held to the tuner, the cracked stone's shear unseals rewind (the story grants it, rule T5's capacity stays 1).
  combinations: [
    { items: ['tuner', 'shard'], rules: [{ then: [{ take: 'shard' }, { set: 'p-rewind', to: 1 }, { learn: 'rewind-rule' }] }] },
    // Chapter 9: the worn cap's nick fits the catch of the chief's cradle — years of being put back into this one.
    { items: ['cap', 'cradle'], rules: [{ then: [{ learn: 'cap-seat' }] }] }
  ],
  deductions: [
    { clues: ['log-steps', 'rig-limit'], rules: [{ then: [{ learn: 'safe-setting' }] }] },
    // Chapter 1, the ring: three beats are one too few for four moves; slowed, the shutter takes twice as long.
    { clues: ['lab-timing', 'chief-voice'], rules: [{ then: [{ learn: 'slow-plan' }] }] },
    { clues: ['hide-signs', 'rewind-rule'], rules: [{ then: [{ learn: 'raft-plan' }] }] },
    { clues: ['lock-board', 'hasten-rule'], rules: [{ then: [{ learn: 'tide-plan' }] }] },
    { clues: ['founding', 'anchor-stone'], rules: [{ then: [{ learn: 'third-slot' }] }] },
    // Chapter 5: the recording runs one beat behind this night.
    { clues: ['night-record', 'night-clock'], rules: [{ then: [{ learn: 'beat-early' }] }] },
    // Chapter 6: the founders' design note + what you saw at the switch — fired at 11, it would have cut the anchor's line.
    { clues: ['interlock-note', 'marked-switch'], rules: [{ then: [{ learn: 'line-kept' }] }] },
    // Chapter 7: the log in the stern locker, and she must stay whole + what rewind does ⇒ break her open with the years,
    // take the log, rewind her whole.
    { clues: ['stern-locker', 'rewind-rule'], rules: [{ then: [{ learn: 'mend-plan' }] }] },
    // Chapter 8: two strangers with the diamond + the scratch cut before the stone stood ⇒ you are the one who raised it.
    { clues: ['hill-strangers', 'diamond-scratch'], rules: [{ then: [{ learn: 'raiser' }] }] },
    // Chapter 9: the cap seated in her cradle for years + the old hand with her ring at the switch ⇒ the worn tuner is hers;
    // + her older voice on the recorder ⇒ the second traveller is the chief, many years older.
    { clues: ['cap-seat', 'worn-frame'], rules: [{ then: [{ learn: 'chief-tuner' }] }] },
    { clues: ['chief-tuner', 'older-voice'], rules: [{ then: [{ learn: 'traveller' }] }] },
    // Chapter 10: fired, the interlock would have cut the line + the line still holds across the ages ⇒ she chose the harm
    // that can be undone.
    { clues: ['line-kept', 'tide-chart'], rules: [{ then: [{ learn: 'undoable' }] }] },
    // Chapter 11: the layers drift + one line runs through both ⇒ tie them at the anchor and walk them into step.
    { clues: ['drift-clock', 'tide-read'], rules: [{ then: [{ learn: 'in-step' }] }] },
    // Chapter 12: how early each ring is + what a held and a rewound beat cost ⇒ which ring needs what.
    { clues: ['ring-marks', 'her-beat'], rules: [{ then: [{ learn: 'ring-plan' }] }] },
    // Chapter 13: the interlock cuts the line above 8 + the founders' key has a second side, *fold* ⇒ the gentle setting.
    { clues: ['interlock-note', 'founders-key'], rules: [{ then: [{ learn: 'fold-setting' }] }] }
  ],
  dialogues: [
    {
      id: 'ilo',
      nodes: [
        {
          id: 'hello',
          options: [
            { id: 'what', next: 'what', then: [{ learn: 'tuner-sealed' }] },
            { id: 'out', when: { in: 'bay' }, next: 'out', then: [{ learn: 'duct-way' }] },
            // Owner decision P2: once the safe setting is deduced, telling Ilo becomes a topic.
            { id: 'setting', when: { all: [{ knows: 'safe-setting' }, { not: { flag: 'p-hold' } }] }, next: 'setting', then: [{ set: 'p-hold', to: 1 }, { set: 'capacity', to: 1 }] },
            { id: 'lab', when: { in: 'ring' }, next: 'lab', then: [{ learn: 'chief-card' }] },
            // The ring's story: Ilo's doubts about the fold, and the chief it cannot find.
            { id: 'fold', when: { in: 'ring' }, next: 'fold' },
            { id: 'chief', when: { in: 'ring' }, next: 'chief' },
            { id: 'bye', next: null }
          ]
        },
        { id: 'what', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'out', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'setting', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'lab', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'fold', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'chief', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
      ]
    },
    ELDER,
    MASTER,
    ILO_NOW,
    ILO_NIGHT,
    CHIEF,
    ENGINEER,
    SUCCESSOR,
    KEEPER,
    ILO_KEEL,
    CHIEF_FAR,
    ILO_FAR,
    CHIEF_SEAM,
    CHIEF_JOINT,
    TWO_CHIEFS
  ],
  goals: [
    { id: 'ask-ilo', active: { not: { knows: 'tuner-sealed' } }, done: { knows: 'tuner-sealed' } },
    { id: 'unseal-hold', active: { knows: 'tuner-sealed' }, done: { flag: 'p-hold' } },
    { id: 'open-grille', active: { any: [{ knows: 'duct-way' }, { flag: 'p-hold' }] }, done: { flag: 'grille-open' } },
    { id: 'cross-duct', active: { all: [{ flag: 'grille-open' }, { flag: 'p-hold' }] }, done: { room: 'duct' } },
    { id: 'unseal-slow', active: { room: 'duct' }, done: { flag: 'p-slow' } },
    { id: 'get-core', active: { flag: 'p-slow' }, done: { room: 'lab' } },
    { id: 'read-core', active: { room: 'lab' }, done: { flag: 'core-read' } },
    ...BRONZE_GOALS,
    ...HARBOUR_GOALS,
    ...NOW_GOALS,
    ...NIGHT_GOALS,
    ...FOUNDING_GOALS,
    ...HARBOUR_LATE_GOALS,
    ...BRONZE_LATE_GOALS,
    ...TRAIL_GOALS,
    ...FAR_GOALS,
    ...LAYERS_GOALS,
    ...JOINT_GOALS,
    ...FINALE_GOALS
  ],
  chapters: [
    { id: 'station', done: { flag: 'core-read' } },
    { id: 'site', done: { flag: 'stone-raised' } },
    { id: 'harbour', done: { flag: 'brig-sailed' } },
    { id: 'changed', done: { flag: 'recorder-woken' } },
    { id: 'night', done: { flag: 'night-seen' } },
    { id: 'founding', done: { flag: 'ninth-set' } },
    { id: 'harbour-late', done: { flag: 'brig-home' } },
    { id: 'grove', done: { flag: 'grove-grown' } },
    { id: 'trail', done: { flag: 'trail-done' } },
    { id: 'far', done: { flag: 'far-steady' } },
    { id: 'layers', done: { flag: 'seam-crossed' } },
    { id: 'joint', done: { flag: 'layers-one' } },
    { id: 'last', done: { flag: 'healed' } }
  ],
  // The whole story is told: reaching an ending finishes the adventure. Extension option (§ 10.2): a later chapter could
  // continue from either ending with a content migration.
  complete: true,
  endings: [
    { id: 'steady-end', when: { flag: 'stayed' } },
    { id: 'keeper-end', when: { flag: 'went' } }
  ],
  time: {
    capacity: 'capacity',
    powers: { hold: 'p-hold', slow: 'p-slow', hasten: 'p-hasten', rewind: 'p-rewind' },
    rooms: [DUCT, LAB, QUARRY, RIVER, CIRCLE, YARD, LOCK, WALL, STORES, LIFT, SHEAR, NIGHT_DUCT, NIGHT_LAB, NIGHT_RIG, HOIST, RAISE, WEDGE, LATE_WALL, LATE_YARD, LATE_LOCK, QUARRY_LATE, RIVER_LATE, CIRCLE_LATE, SPUR, HYDRO, RELAY, FAR_GARDEN, FAR_RING, FAR_HEART, TWIN_LAB, TWIN_TANK, TWIN_DOORS, IN_STEP, THREE_RINGS, SPLICE, RETUNE, LAST_RUN]
  }
};
