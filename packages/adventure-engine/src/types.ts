/**
 * Content and state model of the adventure engine (docs/design/adventures.md § 3, § 5; ADR 0014).
 *
 * Content is declarative data: ids, conditions and effects, no functions and no user-visible strings.
 * Every text an adventure shows has a key derived from the structure (see `text.ts`), so the
 * complete key set of an adventure is known without running it.
 */

/** Lower-case letters, digits and hyphens; starts with a letter or digit (keeps derived text keys unambiguous). */
export type Id = string;

// ── Conditions and effects ──────────────────────────────────────────────────────────────────────

export type Cond =
  | { readonly all: readonly Cond[] }
  | { readonly any: readonly Cond[] }
  | { readonly not: Cond }
  /** Bounded integer flag; without `eq`/`gte`/`lte` it means "flag ≠ 0". */
  | { readonly flag: Id; readonly eq?: number; readonly gte?: number; readonly lte?: number }
  | { readonly has: Id }
  | { readonly used: Id }
  | { readonly knows: Id }
  | { readonly visited: Id }
  | { readonly in: Id }
  | { readonly goal: Id }
  /** A time object of the room in progress is in the named state (false outside its room). */
  | { readonly obj: Id; readonly is: Id }
  /** At least `stages` stages of a time room are solved (default: all of them). */
  | { readonly room: Id; readonly stages?: number }
  /** A derived era fact (see `EraLink`): its `when` holds and the current era is its era or a later one. */
  | { readonly link: Id };

export type Effect =
  | { readonly set: Id; readonly to: number }
  | { readonly add: Id; readonly by: number }
  /** Puts an item into the inventory (no-op if it is already held or was used up). */
  | { readonly give: Id }
  /** Uses an item up: it leaves the inventory for good. */
  | { readonly take: Id }
  | { readonly learn: Id }
  | { readonly go: Id }
  | { readonly dialogue: Id }
  /** Lets the water of a network settle (see `Network`). */
  | { readonly flow: Id }
  /** Plays one turn of a fight with the given move (see `Duel`). */
  | { readonly duel: Id; readonly move: Id }
  /** You go to a place of a pursuit's plan, and whoever follows you takes one step after you (see `Pursuit`). */
  | { readonly pursue: Id; readonly to: Id }
  /** Puts a time object of the room in progress into a state (no-op outside its room). Only inside time rooms. */
  | ObjEffect
  /**
   * Story travel (design § 9.1, § 9.6): moves the player to the same location in another era — or to `at`, a scene
   * of that era. The only way to change eras (map travel and `go` stay within one era).
   */
  | { readonly travelEra: Id; readonly at?: Id };

export interface ObjEffect {
  readonly obj: Id;
  readonly to: Id;
}

/** Effects apply in order when `when` holds (or is absent). Its text key is derived from its position. */
export interface Rule {
  readonly when?: Cond;
  readonly then?: readonly Effect[];
}

// ── Structure ───────────────────────────────────────────────────────────────────────────────────

export type Verb = 'examine' | 'take' | 'use' | 'talk';
export const VERBS: readonly Verb[] = ['examine', 'take', 'use', 'talk'];

/** Scene coordinates: a 1600 × 900 view box. */
export type Shape = { readonly x: number; readonly y: number; readonly w: number; readonly h: number } | { readonly points: readonly (readonly [number, number])[] };

export interface Hotspot {
  readonly id: Id;
  readonly shape: Shape;
  readonly visible?: Cond;
  /** Verb interactions; `examine` without rules shows the hotspot's description. First matching rule wins. */
  readonly on?: Partial<Readonly<Record<Verb, readonly Rule[]>>>;
  /** Using an inventory item on this hotspot, by item id. */
  readonly items?: Readonly<Record<Id, readonly Rule[]>>;
  /** Showing a known clue to this hotspot (usually a person), by clue id. */
  readonly clues?: Readonly<Record<Id, readonly Rule[]>>;
  /**
   * The hotspot's examine text is right in every state, although its own rules change the world (checker rule P17,
   * design § 8.3): e.g. a hearth that lights a lamp stays the same hearth. Content metadata for the checker only.
   */
  readonly timeless?: true;
}

/** A variant of a scene's description (text `scene.<id>.desc.<n>`): shown while `when` holds. */
export interface SceneDesc {
  readonly when?: Cond;
}

export interface Scene {
  readonly id: Id;
  readonly region: Id;
  /** Hotspots in authored reading order (hotspot list, Tab order). */
  readonly hotspots: readonly Hotspot[];
  /**
   * Conditional descriptions (design § 8.3, checker rule P18): the first variant whose `when` holds is the scene's
   * description (`scene.<id>.desc.<n>`); without variants, or when none holds, it is `scene.<id>.desc`.
   */
  readonly desc?: readonly SceneDesc[];
  /**
   * The scene's description is right in every state, although things change in the scene (checker rule P18): it
   * describes nothing that changes. Content metadata for the checker only.
   */
  readonly timeless?: true;
  /** Rules tried when the scene is entered (first matching rule wins). */
  readonly onEnter?: readonly Rule[];
  /** Whether the map may travel to and from this scene once visited (default true). */
  readonly map?: boolean;
  /**
   * Everything in this picture has to be seen at once (a street plan, a table that is laid): on a phone it is drawn as
   * narrow as its places allow instead of 640 px wide, and a place's actions open below it, as in time rooms.
   */
  readonly whole?: true;
  /** Adventures with eras: the era this scene belongs to (required there, forbidden elsewhere). */
  readonly era?: Id;
  /** The place this scene shows; the same location in other eras is another scene (`(location, era) → scene`). */
  readonly location?: Id;
}

export interface Item {
  readonly id: Id;
}

export interface Clue {
  readonly id: Id;
}

/** Unordered pair of items. */
export interface Combination {
  readonly items: readonly [Id, Id];
  readonly rules: readonly Rule[];
}

/** Two clues that together yield a conclusion (a clue learned by the rules' effects). */
export interface Deduction {
  readonly clues: readonly [Id, Id];
  readonly rules: readonly Rule[];
}

export interface DialogueOption {
  readonly id: Id;
  readonly when?: Cond;
  readonly then?: readonly Effect[];
  /** Next node, or `null` to end the conversation. */
  readonly next: Id | null;
}

export interface DialogueNode {
  readonly id: Id;
  readonly options: readonly DialogueOption[];
}

export interface Dialogue {
  readonly id: Id;
  /** The first node is where the conversation starts. */
  readonly nodes: readonly DialogueNode[];
}

/** A milestone that drives the journal's open questions and the hints (three tiers each). */
export interface Goal {
  readonly id: Id;
  readonly active: Cond;
  readonly done: Cond;
}

/** Chapters end in order when their `done` condition holds; each end is a natural stopping point. */
export interface Chapter {
  readonly id: Id;
  readonly done: Cond;
}

/**
 * A system of basins joined by sluices (design § 3.6, mechanism `network`). Basin levels and sluice states
 * are ordinary flags, so conditions, saves and the checker need nothing new. `{ flow: id }` lets the water
 * settle: while some open sluice (flag ≠ 0) has water above it (`from` > 0) and room below it (`to` < its
 * max), the first such sluice in declaration order moves one unit from `from` to `to`. Water only runs
 * downhill along sluices, and the sluices must not form a cycle, so settling always ends.
 */
export interface Network {
  readonly id: Id;
  /** Flags holding the basins' levels; a basin's capacity is its flag's max. */
  readonly basins: readonly Id[];
  readonly sluices: readonly { readonly flag: Id; readonly from: Id; readonly to: Id }[];
}

/**
 * Somebody who follows you across a plan, turn by turn (Adventure C, docs/design/adventure-c.md § 4, chapter 7). Both
 * positions are ordinary flags (index into `places`), so conditions, saves and the checker need nothing new.
 * `{ pursue: id, to }` puts you at `to`; then, if more than `keeps` ways lie between you, the follower goes one way
 * along the shortest route to you (between equally short ones: to the place listed first). No dice, no clock. Whether
 * a step is allowed (a neighbouring place, not the one the follower stands in) is up to the rules that use the effect.
 */
export interface Pursuit {
  readonly id: Id;
  readonly places: readonly Id[];
  /** Which places are neighbours (both directions). Every place can be reached from every other. */
  readonly ways: readonly (readonly [Id, Id])[];
  /** Flag: where you are. */
  readonly self: Id;
  /** Flag: where the follower is. */
  readonly foe: Id;
  /** The follower comes no closer than this many ways. */
  readonly keeps: number;
  /** The follower's hotspot. Its `examine` rules say where the follower stands (by the flag `foe`); a step shows that line. */
  readonly shown: { readonly scene: Id; readonly hs: Id };
}

/**
 * A turn-based fight (design § 10.4, mechanism `duel`): no dice and no reaction time. The foe follows a cycle
 * of telegraphed intents; each turn the player's move and the foe's current intent resolve, then the next
 * intent is announced (text `duel.<id>.intent.<intent>`). Wounds are flags counting up from 0: the foe is
 * beaten when `foe` reaches its max (`duel.<id>.won`, then `won` effects); the player is worn out when `self`
 * reaches its max (`duel.<id>.lost`): the fight starts over (wounds and `step` back to 0) — no death.
 * Several fights in one scene are phases: the first one whose foe still stands, in declaration order, is fought.
 */
export interface Duel {
  readonly id: Id;
  /** The scene where the fight takes place (its status shows there). */
  readonly scene: Id;
  /** Flag: wounds dealt to the foe; its max is the foe's health. */
  readonly foe: Id;
  /** Flag: wounds the player has taken; its max is the player's stamina. */
  readonly self: Id;
  /** Flag: position in the intent cycle (max ≥ intents − 1). */
  readonly step: Id;
  /** The foe's cycle: how hard it hits this turn, and whether it guards (then strikes do nothing). */
  readonly intents: readonly { readonly id: Id; readonly hits: number; readonly guard?: boolean }[];
  /**
   * The player's moves: wounds dealt (if `item`, only while it is held), intents fully blocked. `on`: the move lands
   * only on these intents — the answer to one question and no other (left out: on every intent that is not guarded).
   */
  readonly moves: readonly { readonly id: Id; readonly damage: number; readonly item?: Id; readonly blocks?: readonly Id[]; readonly on?: readonly Id[] }[];
  /** Fought with words: the status counts the other's doubts and the player's composure instead of strength. */
  readonly talk?: true;
  /** Applied once when the foe is beaten. */
  readonly won?: readonly Effect[];
}

// ── Time rooms (Adventure B, design § 9) ──────────────────────────────────────────────────────────

/** The device's powers (§ 9.4): effects that last until they are released (a rewind also ends where the memory ends). */
export type Power = 'hold' | 'slow' | 'hasten' | 'rewind';
export const POWERS: readonly Power[] = ['hold', 'slow', 'hasten', 'rewind'];
/** The effect on a time object. All but `rewind` occupy one unit of capacity (rule T5). */
export type TimeEffect = Power;

/**
 * A time object (§ 9.4): a small deterministic process on one hotspot of its room's scene. Its state in a save
 * is one integer, the *position* `stateIndex × 4 × every + phase`. Time runs in ticks, four to a beat; each tick a
 * running object takes the sub-steps of its scale (held 0, slow 1, normal 2, hastened 8) and moves to `next[state]`
 * after `4 × every` of them. Rewound, it runs backwards through the states it was in, one per beat.
 * In a `rest` state the object only moves on while hastened (a grown vine stays a vine, hastened it withers).
 */
export interface TimeObject {
  /** Unique across the adventure (conditions and actions name it without the room). */
  readonly id: Id;
  /** Its hotspot in the room's scene (marked in the picture when the object reacts to a power, rule T1). */
  readonly hs: Id;
  /** Named states (text `obj.<id>.<state>`); the first is the default entry state. */
  readonly states: readonly Id[];
  /** Transition table: every state → its successor (total and deterministic; a state may lead to itself). */
  readonly next: Readonly<Record<Id, Id>>;
  /** How long a state lasts, in half beats at normal speed (default 2: one transition per beat). */
  readonly every?: number;
  /** States where the process waits unless hastened. */
  readonly rest?: readonly Id[];
  /** Marks (rule T1): which powers reach it. An object without marks is part of the room but never affected. */
  readonly holdable?: boolean;
  /** Reached by `slow` and `hasten` — or by one of them only, where the other would be no use (one tap then does it). */
  readonly scalable?: boolean | 'slow' | 'hasten';
  readonly rewindable?: boolean;
  /** The process runs only while this holds (e.g. the shutter closes once the plate is released). */
  readonly trigger?: Cond;
  /**
   * Rules T4/T8: a power (or any power) refused while `when` holds — "a rewind into solid stone", "that would
   * crush you". `into` (rewind only): the entry refuses only rewinds whose target state is one of these ("the jib
   * now swings where the hook was": back to the hook is refused, back to mid-fall is not). The first match shows
   * `obj.<id>.blocked.<n>` and changes nothing; a rewind that comes to such a state stops before it.
   */
  readonly blocked?: readonly TimeBlock[];
  /**
   * Rule T4 *riding*: in these states the object is a **loose thing resting on** another object of the room (state →
   * host), e.g. `{ 'on-crate': 'crate' }`. Its place is then its host's place: it moves with every move of the
   * host — rewound, falling by its own process, set by a rule — while its own state stays (one integer per
   * object, nothing is copied). A loose thing carries no marks (powers reach the host, never what lies on it),
   * lies still in a resting state (`next` leads to itself) and leaves its host only through rules.
   */
  readonly restsOn?: Readonly<Record<Id, Id>>;
}

/** A refused use of a power on a time object (rules T4/T8); see `TimeObject.blocked`. */
export interface TimeBlock {
  readonly power?: Power;
  readonly when?: Cond;
  /** Rewind only: refuse only rewinds into one of these states. */
  readonly into?: readonly Id[];
}

/**
 * What solving a room should take (content metadata for the checker, design § 9.8 *Powers and capacity*; engine and
 * saves ignore it). The checker reports an error when a stage can be solved with fewer distinct powers (P15) or
 * with less capacity (P16) than declared, from any context in which the room is entered.
 */
export interface TimeNeeds {
  /** Distinct powers (hold, slow, hasten, rewind) every solution must use (1…the powers the device has). */
  readonly powers?: number;
  /** Lasting effects every solution must have active at once (1…the capacity flag's max). */
  readonly capacity?: number;
}

/** One task of a room (§ 9.2). Stage n + 1 starts in the same room once stage n is solved; solved stages never reset. */
export interface TimeStage {
  /** Entry state of the room's objects for this stage (objects not listed start in their first state). */
  readonly entry?: Readonly<Record<Id, Id>>;
  readonly goal: Cond;
  /** Harmless failure (§ 9.2): when it starts to hold, `room.<id>.failed.<n>` is shown; Reset room fixes it. */
  readonly failure?: Cond;
  /** Applied to the global state once, when the stage is solved (`room.<id>.solved.<n>` is shown). */
  readonly solved?: readonly Effect[];
  /** Overrides the room's `needs`, field by field, for this stage (e.g. `{ powers: 1 }` for an introductory stage). */
  readonly needs?: TimeNeeds;
}

/** A rule inside a room (step 3 of a beat): whenever `when` holds, objects change state; repeated until settled. */
export interface TimeRule {
  readonly when: Cond;
  readonly then: readonly ObjEffect[];
}

/** A closed, resettable time puzzle bound to one scene (§ 9.2). */
export interface TimeRoom {
  readonly id: Id;
  readonly scene: Id;
  readonly objects: readonly TimeObject[];
  readonly rules?: readonly TimeRule[];
  readonly stages: readonly TimeStage[];
  /** Milliseconds per beat at normal tempo while the room's time runs (default 1400; presentation only). */
  readonly beatMs?: number;
  /** What every stage's solutions must take (checker only; a stage's own `needs` overrides it field by field). */
  readonly needs?: TimeNeeds;
}

export interface TimeContent {
  /** Flag: how many lasting effects may be active at once (rule T5; the story raises it). */
  readonly capacity: Id;
  /** Flag per power: the power can be used while it is ≠ 0 (granted by the story). */
  readonly powers: Readonly<Partial<Record<Power, Id>>>;
  readonly rooms: readonly TimeRoom[];
}

// ── Eras (Adventure B, design § 9.1, § 9.6) ─────────────────────────────────────────────────────

/** An era of the adventure's places (text `era.<id>.name`). `Adventure.eras` lists them earliest first. */
export interface Era {
  readonly id: Id;
}

/**
 * A derived era fact (forward causality, rule T7): "a seedling planted in the earlier era ⇒ its roots have cracked
 * the floor in the later one". `{ link: id }` holds while `when` holds and the current era is `era` or later.
 * `when` may only read facts of earlier eras: era flags, time rooms in scenes of earlier eras, earlier links.
 */
export interface EraLink {
  readonly id: Id;
  readonly era: Id;
  readonly when: Cond;
}

/**
 * Who the player is passing for (Adventure C, docs/design/adventure-c.md § 2.1): the first one whose `when` holds stands in
 * the scene header in words (text `guise.<id>.name`). Display only: rules read the same flags and items themselves.
 */
export interface Guise {
  readonly id: Id;
  readonly when: Cond;
}

export interface Ending {
  readonly id: Id;
  readonly when: Cond;
}

export interface Adventure {
  readonly id: Id;
  readonly contentVersion: number;
  readonly start: { readonly scene: Id; readonly items?: readonly Id[]; readonly flags?: Readonly<Record<Id, number>> };
  /**
   * Flags are integers 0…max (0 = initial). `era`: the flag is a fact of that era's world (a planted seedling) —
   * only that era's content may set it, and only content of that era or later ones may read it (§ 9.6).
   */
  readonly flags: Readonly<Record<Id, { readonly max: number; readonly era?: Id }>>;
  readonly scenes: readonly Scene[];
  readonly items: readonly Item[];
  readonly clues: readonly Clue[];
  readonly combinations: readonly Combination[];
  readonly deductions: readonly Deduction[];
  readonly dialogues: readonly Dialogue[];
  readonly goals: readonly Goal[];
  readonly chapters: readonly Chapter[];
  /** The first chapter is a prologue: progress labels call it the prologue and number the chapters after it from 1. */
  readonly prologue?: boolean;
  /**
   * The adventure is written to its end: its endings are real endings. Without it, an ending is the provisional end of
   * the chapters so far (a later release carries the save on), and progress labels say so instead of "Finished".
   */
  readonly complete?: boolean;
  readonly endings: readonly Ending[];
  readonly networks?: readonly Network[];
  readonly duels?: readonly Duel[];
  readonly pursuits?: readonly Pursuit[];
  /** Adventure C: the covers, in order of precedence. */
  readonly guises?: readonly Guise[];
  /** Adventure B: time rooms and the device (design § 9). */
  readonly time?: TimeContent;
  /** Adventure B: the eras, earliest first (design § 9.6). Without them nothing about eras applies. */
  readonly eras?: readonly Era[];
  /**
   * The most story travels between eras the shortest solution may take (design § 9.1; checker only). Default
   * MAX_ERA_TRAVELS (4); a long adventure with one era change per chapter turn declares its own.
   */
  readonly maxEraTravels?: number;
  /** Derived era facts (§ 9.6, T7). */
  readonly links?: readonly EraLink[];
}

// ── Actions ─────────────────────────────────────────────────────────────────────────────────────

export type Action =
  | { readonly a: Verb; readonly hs: Id }
  | { readonly a: 'useItem'; readonly item: Id; readonly hs: Id }
  | { readonly a: 'present'; readonly clue: Id; readonly hs: Id }
  | { readonly a: 'combine'; readonly x: Id; readonly y: Id }
  | { readonly a: 'deduce'; readonly x: Id; readonly y: Id }
  | { readonly a: 'choose'; readonly option: Id }
  | { readonly a: 'travel'; readonly scene: Id }
  | { readonly a: 'select'; readonly item: Id | null }
  | { readonly a: 'hint'; readonly goal: Id }
  /** One move in the fight of the current scene (while the foe stands). */
  | { readonly a: 'fight'; readonly move: Id }
  /** Time rooms: put a power on a time object, in place of the one on it (free: no time passes). */
  | { readonly a: 'power'; readonly power: Power; readonly obj: Id }
  /** Ends the effect on a time object (free: no time passes). */
  | { readonly a: 'release'; readonly obj: Id }
  /** Lets `beats` beats pass (1–24): time step by step. */
  | { readonly a: 'wait'; readonly beats: number }
  /** Lets one tick (a quarter of a beat) pass: what the running clock of the view sends. */
  | { readonly a: 'tick' }
  /** Restores the room's entry state of the current stage (free). */
  | { readonly a: 'resetRoom' };

// ── State ───────────────────────────────────────────────────────────────────────────────────────

export interface AdventureState {
  /** Engine state format version. */
  v: 1;
  /** `contentVersion` of the adventure the state was written with. */
  content: number;
  seed: number;
  scene: Id;
  selected: Id | null;
  /** Non-zero flags only. */
  flags: Record<Id, number>;
  /** Inventory in pickup order. */
  items: Id[];
  /** Items used up (they never come back). */
  used: Id[];
  clues: Id[];
  visited: Id[];
  goalsDone: Id[];
  dialogue: { id: Id; node: Id } | null;
  /** Hint tiers revealed per goal (1–3); shown only in the end summary. */
  hints: Record<Id, number>;
  /** Index of the current chapter (= number of finished chapters). */
  chapter: number;
  /** Text keys of the last outcomes, newest last (display only). */
  log: string[];
  actions: number;
  ended: Id | null;
  /** Adventure B only (present when the adventure has time rooms; older saves may lack it). */
  time?: TimeState;
}

/** Time-room progress (design § 5.1, § 9). */
export interface TimeState {
  /** Solved stages per room (non-zero only). */
  stages: Record<Id, number>;
  /** The room in progress: only while its scene is the current scene and its current stage is unsolved. */
  room: RoomRun | null;
}

export interface RoomRun {
  id: Id;
  /** Ticks since the stage started (display only; never read by rules). */
  ticks: number;
  /** Ticks until your hands are free again (a physical action takes a beat, 0–4). */
  busy: number;
  /** Position per object: `stateIndex × 4 × every + phase`. */
  objects: Record<Id, number>;
  /** The effect per object (rewinds aside, at most as many as the capacity). */
  effects: Record<Id, TimeEffect>;
  /** Per rewindable object: the indexes of its last states, oldest first, the current one last (≤ 24). */
  history: Record<Id, number[]>;
}

// ── Outcomes ────────────────────────────────────────────────────────────────────────────────────

export type RefusalReason =
  | 'invalid'
  | 'ended'
  | 'in-dialogue'
  | 'not-here'
  | 'not-held'
  | 'not-known'
  | 'nothing-happens'
  | 'no-combination'
  | 'no-connection'
  | 'not-reachable'
  | 'no-hint'
  /** Time rooms: the power is not granted yet. */
  | 'no-power'
  /** The object does not react to this power (rule T1). */
  | 'not-marked'
  /** This very power is already on the object. */
  | 'busy'
  /** All capacity is in use (rule T5). */
  | 'capacity'
  /** Rewinding further than the device remembers (rule T4). */
  | 'beyond-memory';

export type GameEvent =
  | { readonly type: 'gained'; readonly item: Id }
  | { readonly type: 'used'; readonly item: Id }
  | { readonly type: 'learned'; readonly clue: Id }
  | { readonly type: 'moved'; readonly scene: Id }
  | { readonly type: 'dialogue'; readonly id: Id; readonly node: Id | null }
  | { readonly type: 'goal'; readonly goal: Id }
  | { readonly type: 'chapter'; readonly chapter: Id }
  | { readonly type: 'ended'; readonly ending: Id }
  | { readonly type: 'room'; readonly room: Id; readonly stage: number; readonly outcome: 'solved' | 'failed' }
  /** Story travel arrived in another era. */
  | { readonly type: 'era'; readonly era: Id };

export type Outcome =
  | { readonly ok: true; readonly text: readonly string[]; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly reason: RefusalReason };

export interface StepResult {
  readonly state: AdventureState;
  readonly out: Outcome;
}
