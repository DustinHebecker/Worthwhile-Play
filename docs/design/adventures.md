# Adventure engine and the two original adventures — design

Status: **Owner decisions recorded (2026-10-14, 2026-11-23, 2026-12-06)**; engine core (E1) in progress. This is the leading design document for roadmap milestone M8. It consolidates the adventure workstream's first draft and the orchestrator's draft (formerly `docs/design/adventure.md`, Q1–Q11), and records the owner's answers (section 0). Numbers marked *(calibrate)* are first estimates; the vertical slices confirm or correct them.

Scope:

- `packages/adventure-engine` (`@wp/adventure-engine`): shared, deterministic point-and-click engine (scenes, hotspots, inventory, items, combinations, dialogue, clues, flags/state, puzzle mechanisms, scene transitions, save/load, read-aloud/audio hooks, localization) and its **content checker**.
- Adventure A, game id **`adventure-a`** (`packages/games/adventure-a`): original historical dark-fantasy exploration.
- Adventure B, game id **`temporal-adventure`** (`packages/games/temporal-adventure`, the spec's example URL): original science-fiction adventure with time manipulation as the central puzzle system.

Binding inputs: implementation brief ("Point-and-click adventure framework", "Adventure A", "Adventure B", "Intellectual-property rule", "Universal resumability", "Localization", "Accessibility", "Testing philosophy", "Definition of Done"); ADR 0002 (GameModule contract), 0006 (roles), 0009 (precedent: engine owned by its workstream), 0011 (per-locale content with `preload`).

**IP rule.** King's Quest VIII and TimeShift describe desired high-level experiences only: A takes "a mysterious, interconnected world explored region by region, with natural pauses between regions"; B takes "time manipulation as the core verb set". Nothing else is taken — no names, story, characters, places, lore, maps, art, sound, music, dialogue, items or layouts. Section 12 lists what we avoid in particular. All titles and names below are **working titles**; final titles come after a name/trademark check (Q9).

---

## 0. Owner decisions (2026-10-14)

| # | Topic | Decision | Consequence in this design |
|---|---|---|---|
| Q1 | Art | Start with **code-drawn vector graphics** (SVG); the owner reviews them. A later switch to agent-generated images may become necessary → **art layer must be swappable**. | § 7: `ArtProvider` interface; hotspot geometry lives in the structure, never in the art. |
| Q2 | Length | **≈ 3 h per adventure**, expandable later; **natural pauses** between regions/worlds. | § 10: 4–5 chapters per adventure, one region each, chapter screen as stopping point. |
| Q3 | Order | **A first**, B reuses the proven engine. | § 11 increments. |
| Q4 | Sound | **Silent + optional read-aloud** (speech synthesis). Generated ambience/effects later as an option, **off by default**. No recorded voice or music. | § 7.3. |
| Q5 | Stories | A: **historical fantasy** with **a village, an underworld**, etc. B: **sci-fi, preferably a (space) station**, **few long-term time travels**, **many short time effects** during play (delay, slow down, reverse); a **historical location on Earth** would be interesting. | § 10.1 premise A, § 10.2 premise B (two options for the Earth location, one open point). |
| Q6 | Hints | **Three tiers per goal, always available**, counted **only in the end summary**. | § 6.3. |
| Q7 | Time in B | Like classic point-and-click: **moving between environments, time does not run**. **Big time jumps happen through the story.** Short time manipulations happen **inside environments** (a room is a sub-minigame where time runs depending on your actions, in different directions and speeds). On failure: **reset, or leave and re-enter**, until the goal is reached; then the goal is saved and the room shows its finished state or a new task. | § 9: *time rooms* — closed, resettable puzzles; global time stands still; eras change only via story beats. |
| Q8 | Ownership | The **adventure workstream owns the engine and both adventures**; the orchestrator reviews PRs. | ADR 0014 (with E0) + CLAUDE.md role line, like ADR 0009. |
| Q9 | Ids/names | **Neutral ids now** (`adventure-a`, `temporal-adventure`), titles later after a name check. | Package dirs = ids (CLAUDE.md convention). |
| Q10 | Delivery | **Bundled and precached** at first; separate download later only if too large. | Per-locale text chunks via ADR 0011; budgets § 4.2. |
| Q11 | Failure | **No death, no dead ends**, proven by a content checker. | § 8.3. |

Follow-up decisions (2026-11-23, owner in this session):

| # | Topic | Decision | Consequence |
|---|---|---|---|
| E1 | Start | **Go** for the engine core (E1). | § 11. |
| O2 | Time inside rooms | **Short scenarios may run in real time**, as long as they can be restarted at any moment — a restart is effectively a pause, nothing is lost. | § 9.3: rooms may be `realtime`; the simulation stays beat-based, a clock only dispatches beats; pause, restart and single-step are always available. |
| O1 | Earth locations in B | **Both**: an 18th-century harbour town **and** a Bronze-Age site. No strong focus on clocks or calendars; instead **physical cause and effect**, e.g. something falls down, you need to get something up, so you place it on the fallen thing and run time backwards to carry it up. | § 9.7 and § 10.2. |

Play-test decisions (2026-12-06, owner in this session, after playing chapters 1–2):

| # | Topic | Decision | Consequence |
|---|---|---|---|
| P1 | Enemies | **Both kinds**: enemies met as **puzzles** (outwitted by observation, items, timing) **and** enemies to **fight**. Fights are turn-based (no reaction time, no reflex focus), with weapons as items. | A new design section (combat) before chapter 4; no death stays (a lost fight sends you back to its start, nothing is lost); fights must stay solvable by reasoning and be checked like every other mechanism. |
| P2 | Connecting and showing clues | Connecting two clues in the journal and then showing the result to a person was hard to discover. **In conversations, a new topic appears by itself** once the matching clues are known; connecting in the journal stays for real deduction puzzles (such as the index cards of chapter 3). | Chapter 1's warden gets a topic for the two accounts of the flood night; the view already announces new clues ("New in the journal") and clears marks after each connection. |
| T | Title of B | **Title of B: Against the Stream of Time / Gegen den Strom der Zeit (owner 2026-12-08)**, replacing the working title *The Folded Station*. | Catalogue title and every in-game mention in 16 locales; ids, keys, saves and the package name (`adventure-b`) unchanged. |

Remaining open points: see section 13.

---

## 1. Goals, non-goals and honesty

Goals, in priority order:

1. **Thinking is the progress mechanism**: observing, deducing, combining, planning and — in B — causal/temporal reasoning. Never reflexes, grinding, luck or pixel hunting.
2. **Fair and provably completable**: every adventure is machine-checked to be winnable, free of dead ends from every reachable state, and fair (clues obtainable before they are needed).
3. **Closable at every action, resumable exactly**: saves are plain JSON logical state written after every action; logic never depends on wall-clock time.
4. **One engine, two adventures**: B adds a time module, not a second engine.
5. **Fully playable as text**: screen reader + keyboard can finish both adventures (tested end to end).
6. **Finite and calm**: an ending, chapters with natural stopping points, no reason to return once finished.

Non-goals: combat (danger is solved by thinking), death or game-over, real-time sequences, collectibles for their own sake, completion percentages, achievements, procedural stories, LLM-driven characters, recorded voice/music, a generic undo, an in-app editor.

**Honest claims** (product rule): the catalogue text says "an adventure to explore and puzzle through — practice in noticing details and reasoning about causes; active leisure", never "improves your brain". Metadata: A `skills: ['deduction', 'spatial', 'planning']`, B `['systems', 'planning', 'deduction', 'hypothesis']`; `typicalMinutes: [15, 45]` per sitting; the rules text states the total length (≈ 3 h).

---

## 2. Player experience and core loop

```text
LOOK    read the scene (picture + text), examine hotspots                 never costs anything
THINK   journal: open questions, clues, people, places, conversation log  never costs anything
ACT     examine · take · use · use item on · combine items · deduce (clue + clue) · talk/present · go
        B, inside time rooms: apply a time power to a marked object · wait · reset room
RESULT  the world answers with text (+ picture change); clues land in the journal
```

- **Select-then-act**: tapping a hotspot opens a small menu with only the verbs that apply now (*Examine*, *Take*, *Use*, *Talk*, *Go*) and, when an item is selected, *Use ⟨item⟩ here* first. No verb bar, no exhaustive "use X on Y" matrices.
- **Refusals explain** ("The rope is too short to reach the ledge.") or use a varied generic line; trying never costs anything.
- **No pixel hunting**: a *Show interactive places* toggle outlines every visible hotspot; the hotspot list (§ 6) always lists them.
- **Map travel** between visited places — no walking chores.
- **Chapters** (Q2): each region ends with a calm chapter screen ("Chapter 2 complete — continue or stop here"); continuing is a button, never automatic. `finished({ outcome: 'completed', stats })` fires once at the true ending; stats are factual (hints used, optional discoveries found, actions), never a grade.

---

## 3. Engine model (`@wp/adventure-engine`)

### 3.1 Layers and key rule

```text
packages/adventure-engine/src/
  content/     content types (Adventure, Scene, Hotspot, Item, Dialogue, Clue, Mechanism, TimeRoom…)  data only
  logic/       conditions, effects, step(), available(), refusals, goals/hints, journal               pure
  mechanisms/  reusable puzzle widgets: rules + solver + text description per kind                    pure
  time/        time rooms, time objects, powers, histories, eras (Adventure B)                        pure
  state/       AdventureState, isValidState(), migrations, canonicalJson, stateHash                  pure
  check/       static checks, independent interpreter, state-space explorer, report            tests only
  view/        scene renderer + ArtProvider, hotspot list, menus, inventory, dialogue, journal,
               map, hints, chapter screen, read-aloud                                                 DOM
  define.ts    defineAdventureGame(structure, content, art) → GameModule
```

Depends only on `@wp/game-core` and `@wp/ui`; no third-party dependencies. Each adventure is a normal game package; `defineAdventureGame` returns a standard `GameModule` (with ADR 0011 `preload`), so shell, persistence, contract suite and e2e helper need no adventure-specific changes.

**Key rule: `available(content, state)` is the single source of truth** for what the player can do. The view renders exactly these actions; the checker and the fuzzers explore exactly these actions. What the checker can solve, the UI can solve.

### 3.2 Content model: structure (no strings) + text (per locale)

```ts
interface Adventure {
  id: string; contentVersion: number;
  start: { scene: SceneId; era?: EraId; items?: ItemId[]; flags?: Record<FlagId, number> };
  flags: Record<FlagId, { max: number }>;               // bounded integers, 0 = initial
  scenes: Scene[]; items: Item[]; combinations: Combination[];
  clues: Clue[]; deductions: Deduction[]; dialogues: Dialogue[];
  mechanisms: MechanismDef[]; goals: Goal[]; chapters: Chapter[]; endings: Ending[];
  time?: TimeContent;                                    // Adventure B only (§ 9)
}
interface Scene {
  id: SceneId; region: RegionId; art: ArtRef;            // art is resolved by the ArtProvider (§ 7)
  hotspots: Hotspot[];                                   // exits are hotspots with a `go` effect
  variants?: { when: Cond; art?: ArtRef }[];             // state-dependent picture
  onEnter?: Rule[]; timeRoom?: TimeRoomId;               // B: entering starts the room puzzle
}
interface Hotspot {
  id: HotspotId; order: number;                          // authored reading order (hotspot list, Tab)
  shape: Rect | Polygon;                                 // scene units, viewBox 1600 × 900
  visible?: Cond; interactions: Interaction[];
}
interface Interaction { verb: 'examine' | 'take' | 'use' | 'talk' | { item: ItemId }; rules: Rule[] }
interface Rule { when?: Cond; then: Effect[]; text: TextId }   // first matching rule wins, else refusal
```

**Text ids are derived from the structure** (`scene.<id>.desc`, `hs.<scene>.<hs>.name|desc|<verb>.<n>`, `item.<id>.name|desc`, `clue.<id>`, `dlg.<id>.<node>`, `goal.<id>.title|hint.1-3`, …). The checker derives the complete key set, so a missing translation is a test failure. The structure never contains user-visible strings.

### 3.3 Conditions and effects — a small closed language

Puzzle logic is **data, not code**, so the checker can explore it and translators never touch it.

```ts
type Cond =
  | { all: Cond[] } | { any: Cond[] } | { not: Cond }
  | { flag: FlagId; eq?: number; gte?: number; lte?: number }
  | { has: ItemId } | { used: ItemId } | { knows: ClueId } | { visited: SceneId } | { in: SceneId } | { goal: GoalId }
  | { mech: MechId; solved: true }                                    // with the first mechanism
  | { era: EraId } | { room: TimeRoomId; solved: true };              // B

type Effect =
  | { set: FlagId; to: number } | { add: FlagId; by: number }        // clamped to the declared range
  | { give: ItemId } | { take: ItemId } | { learn: ClueId }
  | { go: SceneId } | { dialogue: DialogueId }
  | { travel: EraId } | { grantPower: PowerId };                      // B: story-driven only
```

Goals, chapter ends and endings are not effects: they are conditions (`Goal.done`, `Chapter.done`, `Ending.when`) checked after every successful action, so content cannot forget to fire them. A goal stays done once its condition held.

No arithmetic beyond bounded add, no loops, no string flags. Anything richer is a **mechanism** (§ 3.6).

### 3.4 Actions and `step`

```ts
type Action =
  | { a: 'examine' | 'take' | 'use' | 'talk'; hs: HotspotId }
  | { a: 'useItem'; item: ItemId; hs: HotspotId } | { a: 'combine'; x: ItemId; y: ItemId }
  | { a: 'deduce'; x: ClueId; y: ClueId } | { a: 'present'; clue: ClueId; hs: HotspotId }
  | { a: 'choose'; option: string } | { a: 'travel'; scene: SceneId }  // travel = map; exits are hotspots with `go`
  | { a: 'select'; item: ItemId | null } | { a: 'hint'; goal: GoalId }
  | { a: 'mech'; mech: MechId; move: MechMove }
  | { a: 'power'; power: PowerId; obj: ObjId; k?: number } | { a: 'release'; obj: ObjId }   // B, in rooms
  | { a: 'wait'; beats: number } | { a: 'resetRoom' };                                     // B, in rooms

step(content, state, action): { state: AdventureState; out: Outcome }   // pure, never throws
// Outcome = { ok: true; text: TextId[]; events: GameEvent[] } | { ok: false; reason: RefusalReason }
// Implemented in E1 (packages/adventure-engine/src): compile() indexes and checks authored content
// (throws on invalid content); step/available/initialState/holds; isValidAdventureState; stateHash.
```

Order inside `step`: validate against `available` (invalid → refusal, **state unchanged**) → effects of the first matching rule in order → `onEnter` rules of a newly entered scene → B: time-room step (§ 9.3) → goal/chapter/ending evaluation. The view renders the outcome, then calls `requestSave()`; `finished` fires exactly once at an ending.

### 3.5 Items, dialogue, clues and deductions

- **Items** exist exactly once: in the world, in the inventory (ordered by pickup, stable for screen readers) or consumed. No weight or slot limit. Item states (lamp lit) are flags `item.<id>.*`.
- **Combinations** are explicit and unordered (`x+y ≡ y+x`, property-tested); anything not listed refuses politely.
- **Topic-based dialogue** rather than deep trees: talking opens topics; options can *ask about* known clues or *present* items/clues ("show the torn ledger"). What you know changes what you can ask — this is how NPC clue chains work. Every line stays readable in the journal's conversation log (last 50 lines).
- **Clues** are first-class journal entries grouped by person, place and question. **Deductions** combine two clues into a conclusion (*the keeper's two shifts* + *the ledger's dates* → *nobody watched the gate on the flood night*); wrong pairs say "these do not connect", without penalty. This keeps NPC chains genuinely deductive and language-independent.

### 3.6 Mechanisms (reusable puzzle widgets)

Puzzles that do not fit flags are typed mechanisms with pure rules, an independent solver and an accessible text description:

| Kind | Rules | Solver | Planned use |
|---|---|---|---|
| `rings` | concentric rings of symbols, rotate one ring (some coupled) | BFS | locks, star charts |
| `network` | sluices on a directed graph of basins with integer levels | BFS | A: sluice works |
| `balance` | known and unknown weights on a beam | exhaustive (≤ 8) | weighing deductions |
| `sequence` | arrange/press k elements under stated rules | constraint enumeration | inscriptions, rites |
| `beam` | rotate mirrors on a small grid to light targets | BFS | A: beacons / lenses |
| `tiles` | slide/rotate tiles to complete a path | bounded BFS | reliefs, circuits |

- State: a small integer vector in `state.mech[id]`; moves are data; `solved` is a pure predicate; solving fires effects once. Every mechanism offers **reset** and has no losing state, so it cannot create a dead end.
- **Fair-clue rule**: a mechanism declares `needs: ClueId[]`; the checker proves those clues are obtainable before the mechanism is required (guessing stays possible, never necessary).
- Seeded puzzle parameters (e.g. a lock order drawn from the seed) are **not used in v1** — fixed puzzles keep hints and translations simple. The state reserves `params` so they can be added later; the checker would then verify every parameter value.
- Kinds are built when the first chapter needs them, not all upfront.

### 3.7 Goals, hints, journal

`Goal { id, chapter, active: Cond, done: Cond }` in story order. The journal shows open questions (active goals), clues, people, places and the conversation log; on resume a short "previously" recap (current goal + last three outcomes) appears.

---

## 4. Localization and text

### 4.1 Where text lives (ADR 0011)

| Namespace | Content | Loaded |
|---|---|---|
| `metadata.messages` | `title`, `tagline`, `rules`, verbs, panel labels, generic refusals, chapter screen, summary | with the catalogue (small, ~80 keys, 16 locales) |
| `src/content/<locale>.ts` | all scene/hotspot/item/clue/dialogue/goal/hint texts | per locale through `preload` → `createLocaleContent` (ADR 0011) |
| `src/glossary.ts` | fixed names of people and places per locale + translator notes | bundled (small) |

Saves contain ids only, so a game continues in another language. The UI language selects the content language (adventure text is UI-language text, not learning content).

### 4.2 Text volume and budgets *(calibrate)*

Per adventure (≈ 3 h): 25–32 scenes, ~170 hotspots, ~30 items, ~60 clues. English words: **target 10–12 k, hard cap 14 k** (asserted by a test on the `en` catalogue; for Adventure A extended to 13 chapters by the owner on 2026-12-06 the cap is 18 k, ≈ 1.4 k words per chapter as in chapters 1–7) — between the leaner first draft (7 k) and the orchestrator's estimate (17–18 k); the slice A1 calibrates words per minute of play. Means to stay lean: show rather than tell (pictorial clues), short looks, few but meaningful NPC lines, hints per goal rather than per state.

Sizes (calibration from Deep Read, ADR 0011): ~12 k words ≈ 75 kB raw / ~25 kB gzip for `en`, up to ~2.3× for Hindi. Budgets (CI-checked in the adventure's tests): engine + view ≤ 70 kB gzip; game code + structure + art ≤ 250 kB gzip; each locale chunk ≤ 80 kB gzip (else split per chapter). All locales of one adventure ≈ 1.5–2 MB raw precached — acceptable for Q10.

Translation load: ~24 k words × 15 locales ≈ 360 k words, AI-assisted per existing policy, flagged for native review (risk, § 14).

### 4.3 Writing rules (translation-safe; reviewed, partly checked)

1. **No concatenated sentences** ("You use {item} on {target}") — cases, gender and word order differ (de/ru/pl/uk cases, ar/hi agreement). Each response is an authored full sentence; generic refusals contain no item names.
2. **Protagonist without fixed name, gender or portrait**; second person in present tense or impersonal forms (past-tense second person is gendered in ru/pl/uk/hi; Arabic second person is gendered). Translator notes where ambiguity remains.
3. **No language-dependent puzzles**: no wordplay, rhymes, anagrams, letter counts, alphabetical order. Inscriptions use an invented pictogram set; numbers as digits or tally marks. Puzzle logic never depends on translated strings.
4. **RTL**: scene pictures are **not mirrored** (they depict a world and spatial puzzles depend on them); only panels mirror. Texts refer to landmarks ("the door beneath the bell"), not left/right.
5. Names come from `glossary.ts`, invented to be pronounceable in all scripts.
6. Every placeholder appears in every locale (existing audit).

---

## 5. State, saves, determinism

### 5.1 State shape (plain JSON)

```ts
interface AdventureState {
  v: number;                           // engine state version (= metadata.stateVersion)
  content: number;                     // contentVersion the save was written with
  seed: number; params: Record<string, number>;      // params unused in v1 (§ 3.6)
  scene: SceneId; selected: ItemId | null;
  flags: Record<FlagId, number>;       // non-zero only
  items: ItemId[]; consumed: ItemId[]; clues: ClueId[]; visited: SceneId[]; goalsDone: GoalId[];
  mech: Record<MechId, number[]>; openMech: MechId | null;
  dialogue: { id: DialogueId; node: string } | null;
  hints: Record<GoalId, 1 | 2 | 3>;    // tiers revealed — only shown in the end summary
  log: LogLine[];                      // last 50 outcome/dialogue lines (display only)
  actions: number; recent: Action[];   // action count + last 200 actions (bug reports)
  chapter: ChapterId; ended: EndingId | null;
  time?: {                             // Adventure B only
    era: EraId; powers: PowerId[]; roomsSolved: TimeRoomId[];
    room: null | {                     // present only while inside a time room
      id: TimeRoomId; stage: number; beat: number;
      objects: Record<ObjId, number>;  // integer state per time object
      effects: { obj: ObjId; power: 'hold' | 'slow' | 'fast' }[];
      history: Record<ObjId, number[]>;// ≤ 24 entries each
    };
  };
}
```

Size: ≤ 12 kB (A), ≤ 16 kB (B), hard caps on every array, asserted. Resuming restores exactly the open dialogue node, the open mechanism, the selected item and an in-progress time room.

### 5.2 Versioning and content updates

- `stateVersion` + `migrateState` as usual (ADR 0002).
- **Content ids are append-only** (never renamed, removed or repurposed after release). *Deliberate exceptions so far*: content version 4 removed the items `plan-top` and `plan-bottom` (the torn plan became a single read at the desk, so no optional item survives a chapter); the 3 → 4 migration turns held or used halves into the known clue. Such a removal needs an owner-visible reason, a migration and fixtures — it is not a precedent for casual renames. Incompatible content changes ship pure `contentMigrations[from]`; migration fixtures from every released content version are tested. `isValidState` checks structure against the bundled structure (every id known, flags in range, items unique, arrays within caps, room consistent) — synchronous, never throws, fuzzed by the contract suite.

### 5.3 Determinism and properties (fast-check over random `available()` walks)

| # | Property |
|---|---|
| P1 | Same content + seed + actions ⇒ same `stateHash` (FNV-1a over canonical JSON, as in the strategy engine). |
| P2 | `step` never mutates its inputs. |
| P3 | For any prefix: `restore(JSON round-trip)` then the rest ⇒ same hash as uninterrupted. |
| P4 | Any action, also invalid/random, returns an outcome and never throws; a refusal leaves the state unchanged. |
| P5 | Every reachable state passes `isValidState`; `isValidState(junk)` never throws. |
| P6 | Item conservation: each item is in exactly one place (world, inventory, consumed). |
| P7 | `combine` and `deduce` are symmetric. |
| P8 | Selecting an item and revealing a hint never change the world (only `hints`, `log`, `selected`, `actions`). Examining may: noticing a detail can teach a clue. |
| P9 | B: a held object's state is unchanged by any number of beats. |
| P10 | B: for an isolated object, `fast` for 1 beat ≡ normal for 4; `slow` for 2 ≡ normal for 1. |
| P11 | B: if nothing acted on X for k ≤ 24 beats, `rewind(X, k)` restores X's exact state k beats ago and changes nothing else. |
| P12 | B: leaving a room or `resetRoom` restores the room's entry state (stage kept); global state is untouched by room-internal actions until the room is solved. |
| P13 | B: no action in era *e* changes anything derived for an earlier era. |
| P14 | Bounds: every array within its cap; serialized size ≤ 32 kB. |
| P15 | B (checker): a time-room stage that declares `needs.powers: n` cannot be solved with fewer than *n* distinct powers, from any context it is entered in. |
| P16 | B (checker): a time-room stage that declares `needs.capacity: n` cannot be solved with capacity *n* − 1, from any context it is entered in. |

No `Math.random`, no `Date`, no floats in logic.

---

## 6. Controls and accessibility

- **Dual representation**: every scene renders the picture *and* a structured text view (scene description, hotspot list in authored order, exits, selected item, time-object states). The list alone suffices to finish the adventure; e2e plays the slices keyboard-only through it.
- **Pointer and touch**: a tap on a hotspot opens its name and verbs as a popover *on the picture*, beside the place (below or above, whichever has room; on top of it when neither has), so playing on the picture never needs scrolling to a menu (owner feedback 2026-12-01). The popover stays small: clues to present open as a second step with *Back*. The outcome of the last action, then the conversation or the inventory, sit directly below the picture. A tap beside every place, a second tap, *Close* or Esc closes it; a tap never acts directly (no accidental actions, no hover dependence); no drag-only interactions. **Keyboard**: Tab/Shift+Tab through hotspots in reading order, arrows move spatially, Enter opens verbs, `I`/`J`/`M`/`H` inventory/journal/map/hints, `R` reveal, Esc closes; shortcuts listed in help, never required.
- **Targets ≥ 44 CSS px**: the scene renders at ≥ 640 CSS px width (narrower viewports pan, as Relay Command's map); hence padded hit areas ≥ 110 × 110 scene units and non-overlapping — enforced by the checker.
- **Screen readers**: `aria-live` announces each outcome once; the picture is `role="img"` labelled with the scene description; dialogue options are a real list; mechanisms render their text description as labelled controls ("Ring 2 of 3: shows the heron pictogram. Turn forward / back").
- **No colour-only information**: states are named in text and drawn with shape/pattern changes; time powers use distinct glyphs (hold ‖, slow ◁, fast ≫, rewind ↺) plus words; eras have a badge with name and glyph.
- **Reduced motion**: no animated transitions; state changes are instant swaps with a brief outline highlight; real-time rooms in B start in single-step mode (§ 9.3).
- **Honest limitation** (spec): spatial puzzles (sightlines, beams) are described on a small labelled grid — operable without sight, but harder. The rules text says so.

### 6.3 Hints (Q6)

Per active goal three tiers — (1) where to look, (2) which rule/mechanism matters, (3) the concrete next step — always available, no cost, no timer, no confirmation shaming. The hint panel offers the earliest active goals. Hints used are recorded and shown **only in the end summary**. The checker verifies that every reachable non-final state has an active goal with hints and that tier 3 names an action on a shortest path to that goal.

---

## 7. Art, read-aloud and audio

### 7.1 Code-drawn vector dioramas (Q1)

Each scene is SVG built from TypeScript data: 3–5 depth layers of flat shapes, a restricted palette per region/era (tokens, so high-contrast/forced-colour themes work), procedural detail (hatching, stone/wood patterns, fog bands, light shafts) from a shared primitive kit (`arch`, `stair`, `column`, `waterPlane`, `gear`, `lever`, `door`, `tree`, `ruinWall`, `console`, `pipe`, `fogBand`, `figure`, …). Style for A: silhouettes, fog, candle-light gradients; for B: clean technical line art that shows process states clearly. Budget ≤ 400 nodes per scene, ~6–12 kB gzip; at most one blur layer, dropped under reduced motion. Motion only illustrates logical state changes; logic never waits for animation.

### 7.2 Swappable art layer

```ts
interface ArtProvider {
  render(ref: ArtRef, view: SceneView): SVGElement | HTMLElement;   // SceneView: scene id, variant, era, room stage, object states
}
```

- **Hotspot geometry, reading order and all logic live in the structure**, never in the art. The renderer draws the art, then overlays focusable hotspot shapes from the structure. Replacing the art therefore touches no logic, no saves and no texts.
- v1: `svgArtProvider` (code-drawn). A later `imageArtProvider` would map `ArtRef` → raster image plus per-state overlays; the checker keeps validating hotspot geometry against the 1600 × 900 viewBox. Prerequisites for raster art: **licence/provenance review** of generated images (`docs/third-party.md`), precache globs for `webp`/`avif` (orchestrator, PWA config) and the budget check (Q10's separate download if too large).
- The owner reviews the art at the A1 slice; if it does not reach the bar, the provider switch is the fallback.

### 7.3 Read-aloud and audio (Q4)

- v1 is silent. **Read aloud** (optional toggle): outcome texts and scene descriptions are spoken through browser speech synthesis in the UI locale, best effort (voices vary by device), stopped on `pause()`/`dispose()`; same approach as Memory.
- The engine emits `cue` events (door, water, ambience per region); later an optional Web-Audio adapter can synthesise ambience/effects in code (no files, no licences), **off by default**, with volume control. No puzzle depends on sound; every cue has a text/visual equivalent.

---

## 8. Test strategy

### 8.1 Unit (TDD)

Condition operators, every effect kind and range clamp, rule order and refusals, combinations, dialogue conditions, deductions, goals/hints, chapter ends, `onEnter`, each mechanism kind, B: every time-object process kind, scales, hold rigidity, rewind and history truncation, capacity, room reset/leave, stages, story era travel, derivations.

### 8.2 Property tests

P1–P14 (§ 5.3) on fixture adventures and on the real adventures.

### 8.3 Content checker (`@wp/adventure-engine/check`, runs as a test per adventure)

**Static**: referential integrity and uniqueness; every derived text key in all 16 locales with matching placeholders and no unused keys; word cap; every hotspot named and described; every item obtainable and used (unless marked keepsake); flags written and read; hit areas inside the viewBox, ≥ 110 units, non-overlapping; mechanism and time-room definitions total and consistent; dialogue nodes reachable with an exit path.

*Implemented in E2 (`packages/adventure-engine/src/check`): static checks, completability, every ending reachable, no dead ends (with the shortest path into one), coverage of scenes, items, clues and every rule/option/chapter text, an open goal in every non-dialogue state, state budget. Planned with A1: fair clues (needs mechanisms) and tier-3 hint correctness (needs hint targets).*

**Dynamic** — breadth-first over the abstract state (scene, era, flags, items, clues, mechanism-solved bits, rooms-solved bits); mechanism internals and time-room internals are replaced by their own solvers' verdicts:

1. **Completable**: an ending is reachable from the start.
2. **No dead ends**: from every reachable state an ending is reachable (reverse reachability). A failure prints the shortest path into the dead end.
3. **Coverage**: every scene, interaction, item, clue, deduction, mechanism, time room and optional discovery is reachable.
4. **Fair clues**: a mechanism's `needs` are obtainable before its solution is required.
5. **Hint correctness** (§ 6.3).
6. **Time rooms** (B): each room is solvable from its entry state for every global context in which it can be entered; every in-room state can still reach the goal or reset (reset always exists).
7. **Metrics** for review (not pass/fail): shortest solution per chapter, open goals over time, B: the fewest distinct powers and the smallest capacity that solve each room stage (`minPowers`, `minCapacity`; pass/fail only where content declares `needs`, P15/P16 — § 9.8).
8. **Budgets**: ≤ 2 M abstract states per adventure, ≤ 200 k per time room — exceeding fails; it also signals a puzzle too complex to understand.

**Independence** (spec: no generator validating itself): the checker uses its own minimal interpreter (`check/interpret.ts`) that does not import `logic/`; a property test asserts both agree on `available()` and resulting abstract states for random walks; the checker's shortest solution is replayed through the real `step`; a hand-written golden walkthrough is replayed (end hash pinned). Each mechanism solver is cross-checked against an exhaustive oracle.

### 8.4 Contract, E2E, mutation, size

- `runGameContract` per adventure (16 locales with `preload`, resume, pause, reset, dispose, junk rejection).
- `e2e/games/<id>.spec.ts`: the slice played keyboard-only through the hotspot list and once by pointer; `expectResumeAfterReload` mid-dialogue, mid-mechanism, with a selected item and (B) mid-time-room; phone and desktop viewports; offline continuation in a second locale; Arabic RTL smoke; reduced motion. Full playthroughs run on demand/nightly if they exceed the CI budget.
- Stryker on `adventure-engine/src/{logic,mechanisms,time,state}` and `check/`, target ≥ 75 % (repo break threshold 65 %); views excluded.
- Chunk budgets (§ 4.2) asserted from the build output.

---

## 9. Time model (Adventure B) — time rooms

Owner decision Q7 shapes the model: **outside time rooms, time does not run**; **eras change only through story beats**; **short time manipulations are closed puzzles inside rooms**, resettable until solved.

### 9.1 Three levels of time

| Level | What | Who controls it |
|---|---|---|
| **Global** | no running time; navigating, talking, examining, inventory, journal never advance anything | — |
| **Era** (long-term travel) | 2–3 eras of the same places; travel happens **only through story beats** (`travel` effect at chapter turns), at most ~4 times per playthrough by default; a long adventure with one era change per chapter turn declares its own limit (`Adventure.maxEraTravels`, 1–32, checker only — owner 2026-12-08: Adventure B gets ≥ 13 chapters) | story |
| **Room** (short-term) | inside a *time room*, time objects run in **beats**; the player holds, slows, hastens and rewinds marked objects | player |

### 9.2 Time rooms

- A scene may declare a `timeRoom`. Entering it starts the room from its **entry state** (or resumes the saved in-progress room). Inside, the room is a self-contained minigame: time objects, marked hotspots, a goal condition, optionally several **stages** (stage 2 is a new task in the same room after stage 1 is solved).
- **Failure is harmless**: e.g. the shutter closed before you got through. The room says so and offers **Reset room**; **leaving and re-entering** resets it too (owner Q7). There is no harm to the player and no global consequence.
- **Solving** sets the room's solved bit (and stage), applies its effects to the global state (items, clues, flags, opened exits) and from then on the room shows its **finished state** or its next stage. Solved stages never reset.
- This is not a generic undo: reset only affects the current room's time objects, and rewind (below) is a puzzle power under explicit rules.

### 9.3 Beats inside rooms

- Time inside a room is an integer **beat** counter that advances **only through the player's actions**: physical actions (take, use, use item, power) cost 1 beat; `wait(n)` costs n (1 ≤ n ≤ 24); examining, reading, journal, inventory, hints and releasing a power cost 0. Reading is never under pressure.
- **Real-time rooms** (owner O2): a short room may be marked `realtime`. Its simulation is still the same deterministic beat simulation; a clock merely dispatches `wait(1)` at the room's tempo (default 2 beats per second) while the room is *running*. Player actions are applied between two beats, so the logic and the save only ever see beats. Rules that keep this fair and compatible with "never require timers for correctness":
  - a real-time room is **paused on entry**, after a reload, on `pause()`/`visibilitychange` and while a menu or the journal is open; *Start*, *Pause*, *Restart* and *Step* (exactly one beat) are always available, plus a slower tempo (½×);
  - every real-time room is **solvable in step mode** (the checker explores the room by beats, so it never assumes reaction speed); *Step* is the default under reduced motion and in text mode;
  - failing costs nothing: *Restart* resets the room to its entry state, exactly like leaving and re-entering;
  - rooms stay short (≤ 60 beats on the shortest solution, checked).
- Rooms without `realtime` advance only through actions; they offer an optional *Let time run* button with the same clock (off by default).
- Integer scales, sub-steps per beat: **held 0, slow 1, normal 2, fast 8** (slow ×½, fast ×4); no floats, so `fast(1) ≡ normal(4)` exactly.
- Fixed order within one beat: (1) apply the action (effects, powers, releases) → (2) advance every non-held time object in id order by its sub-steps → (3) evaluate room rules to a bounded fixpoint (≤ 8 rounds; content that does not settle fails the checker) → (4) check room goal / failure → (5) push rewindable objects' states to their history.

### 9.4 Time objects and powers

```ts
interface TimeObject {
  id: ObjId; hs: HotspotId;                         // its hotspot, marked with a visible glyph
  process: 'cycle' | 'counter' | 'mover' | 'door' | 'growth' | 'reaction';
  states: string[];                                 // named states → text + picture
  next: TransitionTable;                            // state × sub-step → state; deterministic, total
  rest?: number[];                                  // resting states (targets of hasten/rewind)
  holdable: boolean; scalable: boolean; rewindable: boolean;
  trigger?: Cond;                                   // e.g. starts closing when the plate is released
}
```

Powers are granted by the story one at a time (hold → slow → hasten → rewind; combined in the last chapters). The **device rules** are shown in-game on one card and are the only time rules:

| # | Rule |
|---|---|
| T1 | Only **marked** objects react (glyph + the word "marked" in the description). People and you are never affected. |
| T2 | **Hold** (pause/delay): the object's process stops and it becomes rigid — a held piston blocks, a held door stays open. You can still take its loose parts or place things on it. |
| T3 | **Slow / Hasten**: the object runs at ½× / 4× (some objects say "up to 16×"). |
| T4 | **Rewind k**: the object returns to the exact state it had k beats ago, within what the device remembers *in this room* (24 beats, shown as a row of frames). A broken object can be rewound to whole if it broke within memory. Loose things resting on it ride along; items you carry are never pulled back. A rewind into a place where something solid now is, is refused. *(As built: § 9.8, Riding.)* |
| T5 | **Capacity**: at most N effects at once (N = 1 at first, 2 later, 3 in the last chapter, granted by the story; no recharge, no cost). Releasing is free. |
| T6 | **Locality**: powers work only inside time rooms; leaving a room ends its effects and clears its memory. |
| T7 | **Eras**: changes flow only **forward** in time: what was done in an earlier era shows in later ones, never the reverse. You carry items and knowledge across eras. |
| T8 | **Safety**: you are never harmed; an action that would harm you is refused with the reason. |

T5 is a puzzle constraint (like a boat's capacity in River Crossing), not an energy system.

### 9.5 Rewind representation

Per-object state ring: each rewindable object keeps its last **24** integer states (one per beat), pushed in step 5, cleared on leaving/reset. Rewind k sets the state to `history[now − k]` and truncates the ring there. Exact, O(1), bounded (≤ 12 rewindable objects × 24 ints per room). Rejected alternatives: global per-beat snapshots (a generic undo in disguise, large saves); event log with inverse transitions (merges like "intact + impact → broken" are not invertible).

### 9.6 Eras and forward causality (few, story-driven)

- A location may exist in 2–3 eras; `(location, era) → scene`. The story moves the player between eras at chapter turns; the player cannot travel freely (Q5/Q7: "few long-term time travels").
- Era links are **derived facts**: a later-era condition is computed from stored facts of earlier eras (`planted seedling in era 1` ⇒ `root bridge in era 3`). The validator rejects backward links and cycles and any link that could remove the player's location or an anchored item. Because travel is story-driven, the checker can enumerate the few era transitions exhaustively.
- Information travel (observe an event in the past, use the knowledge later) is ordinary `learn`.
- As built (T1b): § 9.8, *Eras*.

### 9.7 Example time-room puzzles (original, illustrative)

1. **Fan duct (hold)**: a marked fan cycles through 4 phases, one beat each; only phase 2 leaves a gap. Hold it at phase 2 → crawl through. Held at 0 it blocks; release, wait, hold again.
2. **Security shutter (slow)**: releasing a pressure plate starts a shutter that closes in 2 beats; you need 3 actions (step off, take the sample, pass). Slow it → 4 beats. Failure → reset room.
3. **Battery and vine (hasten + rewind)**: a cell charges over 6 phases — hasten to charged. A seedling grows seed → sprout → vine (rest) → withered (rest): hastening twice overshoots; rewind returns it to *vine*.
4. **Projector lens (targeted rewind)**: rewinding the shattered lens makes it whole; rewinding the projector housing would also re-lock its cover (its history contains *locked*). Teaches: choose the target.
5. **Era link (story travel)**: in the earlier era, plant a seedling in the planter (room stage); after the story jump, its roots have cracked a sealed floor → new route.
6. **Crate lift (rewind, owner example)**: a crate has just fallen from a quay crane's hook to the ground. The cargo you need is down here, the hatch you need is up there. Put the cargo on the fallen crate, then rewind the crate: it rises back to the hook — carrying what lies on it (rule T4: rewinding moves an object back along its own path; loose things resting on it ride along unless they are anchored).
7. **Combined (late chapter, spec example)**: rewind the broken lift mechanism to intact → hold it at the top (slot 1) → take the counterweight block from the rigid cage → hasten the resin vat until it sets into a wedge (slot 2) → wedge under the rails → release the hold → the cage stops level with the gallery.

### 9.8 As built: T1 core (engine + checker), T1b eras, T1c riding and T2 views, 2026-12

Concrete decisions where § 9.1–9.5 left room (`packages/adventure-engine/src/{types,time,cond,engine,compile,state,text}.ts`, checker `src/check/{interpret,explore,index}.ts`; fixture `test/station.ts` = examples 1–3 of § 9.7):

- **Content**: `Adventure.time = { capacity: FlagId, powers: { hold?, slow?, hasten?, rewind?: FlagId }, rooms: TimeRoom[] }`. A power is granted while its flag ≠ 0; capacity is the value of its flag (the story raises it with ordinary effects). `TimeRoom { id, scene, objects, rules?, stages }`; one room per scene. `TimeStage { entry?: { obj: state }, goal: Cond, failure?: Cond, solved?: Effect[] }`. `TimeRule { when: Cond, then: { obj, to }[] }`.
- **Time objects**: `TimeObject { id, hs, states: StateId[], next: { state: state } (total, one successor each), every? (sub-steps per transition, default 2 = one step per beat at normal speed, 1–16), rest?, holdable?, scalable?, rewindable?, trigger?, blocked? }`. Object ids are unique across the adventure, one object per hotspot of the room's scene. Objects without marks are ordinary room parts (a pressure plate, "you are in the duct"); powers never reach them (T1).
- **Rest states**: a rest state stops the process at slow and normal speed; only `hasten` moves it on (a grown vine stays a vine; hastened, it withers — example 3). A state whose successor is itself stops for good.
- **Trigger**: the process runs only while its condition holds, evaluated when the object's turn comes in step 2 (id order).
- **Conditions/effects**: `{ obj, is }` (false outside the object's room), `{ room, stages? }` (at least that many stages solved; default all). `{ obj, to }` is the only effect that changes a room, and only physical actions (take, use, use item) and room rules may use it. **Rules of hotspots in a time-room scene may only change that room's objects or leave (`go`)**; every global change comes from a stage's `solved` effects — this is what makes P12 hold by construction. Examine/talk/present cost no beat and cannot change objects ("reading is never under pressure").
- **State** (`v: 1` unchanged): optional `time: { stages: { room: solved }, room: null | { id, beat, objects: { obj: position }, effects: { obj: 'hold'|'slow'|'hasten' }, history: { obj: position[] } } }`. A position is one integer, `stateIndex × every + phase`. `time` exists only in adventures with time rooms (Adventure A's states and hashes are unchanged); saves without it stay valid and the engine starts the scene's room on the next action (`normalizeTime`). `isValidState` checks every part (ids, ranges, marks, capacity, ring shape, the ring ending at the current position, the run belonging to the current scene and an unsolved stage).
- **Beats** follow § 9.3 exactly: (1) action → (2) advance non-held objects in id order by 0/1/2/8 sub-steps → (3) room rules, every matching rule in order, repeated until nothing changes (≤ 8 rounds) → (4) goal, else failure → (5) history. Costs: take/use/use item/power 1, wait 1–24, everything else 0 (release, reset, examine, talk, present, combine, hints). Beats pass only while the room the action started in is still running (an action that leaves or re-enters costs none). A `wait(n)` ends early when the stage is solved.
- **Entering** a room scene starts the current stage's entry state (entry positions, then room rules, then the first history frame); leaving (any scene change) clears the run — effects and memory end (T6). **Reset room** restarts the current stage. **Solving** increments the stage, shows `room.<id>.solved.<n>`, applies `solved` effects, then starts the next stage in place (or leaves the room in its finished state: no powers, no waiting). Goals are checked after beats only (not at entry).
- **Failure** shows `room.<id>.failed.<n>` (+ event `room … failed`) when the failure condition *starts* to hold; the room is not frozen — reset and leaving stay available, nothing global changes.
- **Powers**: hold/slow/hasten are lasting effects (one per object; another power on a held object is refused `busy`; release first). Rewind is instantaneous and needs no capacity. Refusals (state unchanged): `not-here` (no such object in the room in progress / hotspot hidden), `no-power`, `not-marked`, `busy`, `capacity` (T5), `beyond-memory` (T4). `blocked` entries (T4 "solid in the way", T8 "that would harm you") are not refusals: the first matching one shows `obj.<id>.blocked.<n>`, costs no beat and changes nothing else.
- **Rewind memory — deviation from § 9.5**: a frame is recorded at the end of a beat **only when the object's position changed** (≤ 24 frames, the current one last); rewind k returns to the exact position *k frames (changes) ago*, cuts the ring there, and the rewound object does not advance in that beat (so P11 holds exactly). Reason: with one frame per beat the ring remembers how long an object rested in each state, and the checker's state space exploded (the battery-and-vine room alone exceeded 50 000 states); with frames per change the whole fixture adventure has 636 states. For the player it reads better too ("back to when it was a vine"), and a held object no longer uses up memory.
- **Text keys**: `room.<room>.solved.<n>`, `room.<room>.failed.<n>` (stages with a failure), `obj.<obj>.<state>`, `obj.<obj>.blocked.<n>`; shared refusal texts `adv.refuse.{no-power,not-marked,busy,capacity,beyond-memory}` in 16 locales.
- **Checker**: the independent interpreter runs rooms itself (abstract state = engine state without `beat`, rings included), so completability and no-dead-ends cover every in-room state. Per room stage, from every entry state the exploration reaches (targets of Reset room, i.e. every global context), a beat-weighted shortest path (Dial) must solve the stage: unsolvable → error with the path into the room; more than **60 beats** → error; metric `rooms['<room>/<stage>']`. Coverage: every `obj.<obj>.<state>` must be the state at the end of some beat, every blocked text must fire, every solved/failed text must show. Room rules that still change after 8 rounds are an error. Device flags count as read.
- **Eras (T1b)** — fixture `test/eras.ts` = example 5 of § 9.7 (one hall *now* and in the *past*; plant and hasten a seedling in the past's planter room, travel back, its roots have cracked the floor now: a new route to the vault):
  - **Content**: `Adventure.eras?: { id }[]`, earliest first (story order is free: Adventure B starts in the latest era). With eras every scene declares a known `era`, and optionally a `location`; `(location, era) → scene` is unique (compile). Without eras, scenes may declare neither, and nothing below applies (Adventure A is untouched).
  - **Current era = the current scene's era** (derived, not stored): no new state field, `v: 1` and every existing save and hash unchanged (tested on Adventure A and the station fixture).
  - **Story travel**: effect `{ travelEra: era, at?: scene }` → the current scene's location in that era, or `at` (a scene of that era); the arrival runs like `go` (room entry, onEnter) and reports event `{ type: 'era', era }`. It is the *only* way to change eras: map travel needs the same region **and** era; `go` from content whose place is known may not change the era; dialogue options may not travel (like `go`); inside a time room's hotspots only objects change (as before) — a solved stage may travel. Compile requires a target: without `at`, the content's scene must be known (hotspot, onEnter, room, fight) and have its location in the target era; combinations/deductions need `at`. Travel to the current era is an error. Not restricted to chapter turns: the checker limits how often it happens instead.
  - **Era facts**: a flag may declare `era` — a fact of that era's world (*planted*). It is set only by content of that era (its scenes' rules, its rooms' solved effects, its fights); combinations, deductions and dialogue options cannot set it (their place is unknown). Device, fight and network flags cannot be era facts. A time room's solved stages are facts of its scene's era. Plain flags (story, device, knowledge) are not era facts and are not checked.
  - **Derived links (T7)**: `Adventure.links?: { id, era, when }[]`; condition `{ link: id }` holds while the current era is `era` or later **and** `when` holds. `when` may read only facts of *strictly earlier* eras — era flags, time rooms of earlier-era scenes, links of earlier eras (with all/any/not); anything else, a fact of the same or a later era, or an unknown id is rejected (*backward link*); links that reference each other in a cycle are rejected too (the strict order already excludes them; the cycle gets its own message). A link is only a condition — it never moves the player, takes an item or changes a time object — so **no link can remove the player's location or an anchored item** (by construction; there is nothing to check).
  - **Forward causality, static**: content whose era is known (a scene's rules and visibility, its rooms' goals/rules/triggers/blocked conditions) may read era flags, rooms and links of its own or earlier eras only; reading a later era's fact is a compile error.
  - **Checker**: the independent interpreter implements links, travel (scene search by location and era) and the era boundary of the map itself; engine ≡ interpreter on every reachable fixture state and on random walks. Metric `eraTravels` (era changes on the shortest solution; only for adventures with eras); more than **4** is an error (§ 9.1). **P13** (dynamic, for content without a place — combinations, deductions, dialogues, goals, chapters, endings): in every reachable state, a copy with the facts of later eras reset (later era flags, solved stages of later-era rooms) must offer the same moves, firing the same texts, leading to the same states (later facts set aside; a move that arrives in a later era is compared by its existence only). Open goals (hints) are not compared.
  - **View**: the era badge below the scene name — `⧖` + `Era: <name>` (`era`, glyph `aria-hidden`; text key `era.<id>.name`, in `textKeys`; interface text `adv.era` in 16 locales); a story travel announces the new era first, before the arrival's text.
- **Riding (T1c, rule T4)** — fixture `test/crane.ts` = example 6 of § 9.7 (*crate lift*: take the cargo in the yard; on the quay a crate slips off the crane's hook — hook → falling → ground; put the cargo on the fallen crate, rewind the crate to the hook; the crane's jib swings over the hook's place every other two beats):
  - **Representation: relative place.** `TimeObject.restsOn?: { state: host }` — in those states the object is a **loose thing resting on** another object of the same room (`load: { crate: 'crate' }`). Its place then *is* its host's place, so it moves with **every** move of the host — rewound, falling by its own process, set by a rule — while its own position stays as it is. Nothing is copied or recomputed: one integer per object as before, no new state field (`v: 1`, saves and hashes unchanged), and engine and interpreter needed no riding code at all (both change only the rewound object; the tests check that this *is* riding: in every reachable state, a rewind keeps every rider on its host and leaves items, used items and flags alone). Absolute places with a host-to-rider mapping were rejected: redundant states ("cargo on the ground" vs "cargo on the crate on the ground") and the engine would have to keep them in step. Goals say where the cargo is through the host: `all [crate is hook, load is crate]`.
  - **Following the host's own process too** (decided): a resting thing has no place of its own, so when the rewound crate falls again, the cargo falls with it (tested). Leaving the host is content's business (a hotspot or room rule sets another state); *anchored* things are simply objects without `restsOn`.
  - **Compile**: resting states are known states; the host is another object of the same room; a loose thing **lies still while it rests** (its `next` leads to itself in a resting state — it may move in other states, e.g. a rolling ball); a loose thing **carries no marks** (powers reach its host, never what lies on it: rule T1 stays simple, and a rider cannot be rewound off its host); no circles (chains are fine: a box on the cargo on the crate). `CompiledObject.on` holds the host per state index.
  - **Items you carry are never pulled back**: rooms change only their own objects (T1), so an inventory item placed in a room is a room-local loose thing: a hotspot rule with the item (`useItem cargo` on the crate) sets `load: crate`; the item stays in the inventory while the room runs (Reset room takes the load off the crate, the item stays with you); the stage's `solved` effects hand it over (`take: cargo`). A rewind never touches the inventory, used items or flags (tested on every reachable rewind). Moving items into and out of rooms during a run (room-scoped item loans that Reset room gives back) is not built: it would be the first global change inside a room and break P12's construction.
  - **"Solid in the way"**: a `blocked` entry may name `into: state[]` (rewind only): it refuses only rewinds whose **target** state is one of them, while `when` holds (`crate: { power: 'rewind', into: ['hook'], when: { obj: 'jib', is: 'over' } }` — back to mid-fall is fine, back to the hook is not while the jib is there). Like every `blocked` entry it shows `obj.<id>.blocked.<n>`, costs no beat and changes nothing else. Compile: `into` only with `power: 'rewind'`, at least one state, known states. Engine and interpreter evaluate it against the target frame independently.
  - **View**: a loose thing's row says what it rests on — `time-rests-<obj>`, "Resting on Crate: moves with it" (`adv.time.restsOn`) — and its host's row lists what it carries — `time-carries-<host>-<obj>`, "Carries Cargo: it rides along" (`adv.time.carries`), next to the rewind frames; the state in words stays the content's (`obj.load.crate` = "on the crate"). Two interface texts in 16 locales.
  - **Checker**: nothing new; the fixture passes with 23 states, shortest solution 5 actions, `lift/0` 5 beats; the refusal text fires on the way (coverage).
- **Powers and capacity (T1d, P15/P16)** — the checker part of "later rooms need ≥ 2 distinct powers" (§ 11, B2–B6):
  - **Content**: `needs?: { powers?: n, capacity?: n }` on a `TimeRoom` (applies to every stage) and on a `TimeStage` (overrides the room's, field by field: an introductory stage says `{ powers: 1 }` and keeps the room's capacity). Metadata for the checker only — engine, view and saves ignore it (`v: 1`, hashes unchanged). Compile: `powers` an integer 1…the number of powers in `time.powers`, `capacity` an integer 1…the capacity flag's max.
  - **Metrics** per `room/stage` (only for adventures with time rooms), each the *fewest over the contexts* the stage is entered in (the entry states of § 8.3.6): `minPowers` — the smallest set of powers with which the stage is solvable, found by leaving out the moves of every other power in the exploration's in-room graph (smallest sets first, ≤ 16 searches per entry; exact: a path that applies the set *U* is allowed under *U*, so this is the fewest power kinds any solving path applies; releases, waits and *blocked* uses change nothing and do not count). `minCapacity` — the same with lasting powers (hold, slow, hasten) allowed only while fewer than *k* effects are active (rewind needs none, so a rewind-only room has 0). Both need **no new states**. `minCapacity` is exact only while no condition reads the capacity flag; otherwise it is left out (P16 still runs).
  - **P15**: a stage declaring `powers: n` that is solvable with fewer is an error, naming the powers that suffice and the shortest way into the room (`… can be solved with 1 distinct power(s) (hold), fewer than its needs.powers 2 (P15); entered by: …`).
  - **P16**: a stage declaring `capacity: n` is **explored again** with the interpreter: from every entry context, with the capacity flag set to *n* − 1 and the room restarted under it (so even content that reads the flag gets an exact entry), within the room and stage; a reachable goal is an error (`… can still be solved with capacity 1, below its needs.capacity 2 (P16); entered by: …`). Contexts that differ only in capacity share their states; more than the room budget (`CheckOptions.roomBudget`, default 200 000 per stage, § 8.3) is an error (*not proven*), never a pass. Tests check that this re-exploration and `minCapacity` agree on every fixture stage and capacity.
  - **Cost**: on Adventure B's chapters 1–3 as drafted (eight rooms, 4 170 states) the metrics add ≈ 13 ms; declaring the measured needs on every room re-explores 716 extra states in total (largest room 352). Adventure A has no rooms.
  - **Adventure B now** (nothing declared yet): duct and lab need 1 power and capacity 1 each — fine for chapter 1; later chapters' rooms declare `needs` once they combine powers.
- **Real-time rooms (T2)**: `TimeRoom.realtime?: boolean` (compile rejects anything else). Engine, saves and checker ignore it: it only tells the view to offer its clock.
- **Views (T2, `src/view/view.ts`)**: in a room in progress (not during a conversation) a *time device* panel sits below the outcome: `Beat: n`, `Effects in use: used of max` (once a lasting power is granted), one row per time object on a visible place in declaration order (`time-obj-<obj>`, a labelled group: name, state in words `obj.<obj>.<state>`, ◆ + "marked" or "not marked", the active effect as glyph + word — hold ‖, slow ◁, hasten ≫, rewind ↺). A marked object gets a button per **granted** lasting power (`time-<power>-<obj>`; powers not yet granted are not shown, so the panel never spoils the story); a refused one (`not-marked`, `capacity`) stays focusable with `aria-disabled`, a dashed border and the reason in words, and pressing it shows the full refusal text. An object under an effect shows `time-release-<obj>` instead. With rewind granted, a rewindable object lists its frames newest first (`time-rewind-<obj>-<k>`, "Back k: <state>"); before its first change it says nothing is remembered yet. Waiting: `time-wait-1` and a chooser 2–24 (`time-wait-count`, `time-wait`). `time-reset` is always there; while the stage's failure holds it moves to the top, prominent, under "Nothing is lost" (`time-failed`). Solved and failed texts appear in the outcome area like every other text. The picture repeats the marks as decoration (`mark-<obj>`, `aria-hidden`). The **clock** (`clock`, only in real-time rooms) dispatches `wait(1)` every 500 ms (½×: 1000 ms) through an injectable `Scheduler`; it is paused on entry, after a reload, by `pause()`, a hidden page, Step, Reset room, a solved or failed stage and whenever a menu, popover, panel or conversation is open (a tick then stops it instead of acting); a clock beat without text keeps the last outcome visible. Start/Pause (one control), Step (exactly one beat), tempo normal/½× (`aria-pressed`); under reduced motion Step comes first and is the main control. Focus stays on the pressed control or moves to its replacement (power ↔ release, a frame rewound away → wait). Interface texts `adv.time.*` in 16 locales.
- **Deferred**: travel restricted to chapter turns (any rule may travel; the checker's limit of 4 era changes on the shortest solution stands in for it); era-anchored *items* (an item travels with the player; only flags and rooms are era facts); P13 for open goals/hints (journal, not world); the optional *Let time run* clock for rooms without `realtime`; room-scoped item loans (an item that leaves the inventory while it lies in a room and comes back on Reset room; see *Riding*); Step as the default in a dedicated text-only mode (there is none yet: the panel is the same in both).


---

## 10. The two adventures

Common: unnamed, ungendered protagonist; no combat; eerie and melancholic, no gore (≈ 12+); 4–5 chapters ≈ one region each, ≈ 35–45 min per chapter, chapter screen between them (Q2); optional discoveries add understanding, shown without counters during play and as a number in the summary only.

### 10.1 Adventure A — historical dark fantasy: *The Drowned Archive* (working title)

- **Setting**: a fictional valley in a pre-industrial, historical-feeling world. A century ago the valley was flooded on purpose to bury a monastery-library and the lower town. A dry summer lowers the reservoir, exposing terraces, sluice works, the archive's upper floors — and the way down into the **Undercroft**, the drowned under-city beneath the lake, where the town's echoes linger (the *underworld* of Q5: a place of memories, not a realm of the dead from any reference).
- **Protagonist**: a surveyor's apprentice sent to map the exposed ruins before the water returns (no fighter, no chosen one).
- **Core mystery**: who ordered the flooding, and why the sluice keepers' families still guard a gate that no longer holds water. Two endings in the last chapter (restore the water balance or let the lowest district drown to save the archive's heart), both reachable, neither "bad".
- **Chapters / regions and puzzle styles**:
  1. *Lakeside village* (prologue + chapter 1) — dialogue clue chains, testimony, item combinations.
  2. *Sluice works* — systems (`network`): basin levels change what is reachable in three places at once.
  3. *The archive* — deduction: catalogue and shelf-mark system from damaged index cards (pictograms).
  4. *The Undercroft* (underworld) — spatial: sightlines, reliefs (`beam`/`tiles`), echoes that replay a past night as clues.
  5. *The counterweight heart* (finale) — combines levels, light and the archive's knowledge.
- **Sample puzzles**: (1) *Draining order* — open/close sluices so the reading room drains without flooding the stair needed later; gate pictograms explained by a keeper's tally board in the village. (2) *Shelf marks* — infer the numbering rule from three partial index cards, find the book whose mark was scratched out. (3) *Three towers* — bearings from three bell towers (three scenes) intersect at the buried vault.
- **Scope**: 26–30 scenes, 20–24 puzzles (≈ 6 inventory/combination, 5 environmental/causal, 4–5 mechanisms, 3–4 dialogue/deduction, 2–3 cross-region), 3–5 optional discoveries, 10–12 k words, ≈ 3 h.

### 10.2 Adventure B — temporal science fiction: *Against the Stream of Time*

- **Setting**: a research station in orbit, built to study "time shear". A failed calibration left it folded across eras of its own history. Around three story jumps lead to a **historical location on Earth** connected to the station's origin (open point O1):
  - **an 18th-century harbour town** (fictional): quays, cranes, warehouses, a shipyard, tides — and
  - **a Bronze-Age site** (fictional): a hill settlement with a stone circle, a quarry and a log causeway.
  Owner decision O1: both, without a strong focus on clocks or calendars. The time rooms are about **physical cause and effect**: falling, rolling, floating, burning, growing, breaking — and using those motions backwards and forwards. Example: a crate falls from a crane; you place the cargo you need upstairs on the fallen crate and run time backwards, so the crate carries it up.
- **Eras** (story-driven): *Station now* (damaged, dim) → *Bronze-Age site* → *harbour town* → *Station now* (changed by what you did). Forward causality only (T7): what you leave in the Bronze Age (a moved stone, a planted grove) is still there for the harbour town and the station.
- **Protagonist**: the station's maintenance technician, who wakes holding the calibration device ("the tuner", generic working name).
- **Core mystery**: why the safety interlock failed — a design flaw nobody reported, or deliberate? Answered by what you observe in the past, not told.
- **Chapters**: (1) station, *hold* and *slow* introduced in short rooms; (2) Bronze-Age site, *rewind* (falling and rolling stones, a log raft on the river); (3) harbour town, *hasten* and combinations (cranes, tides, ropes, a burning fuse); (4) station now, combined rooms with capacity 2–3; ~~(5) finale~~ — *superseded (owner 2026-12-08): at least 13 chapters, see* Arc for chapters 5–13 *below*.
- **Scope**: ~7–8 locations × 1–3 eras ≈ 22–28 scenes, ~20–24 puzzles of which ~14–16 time rooms (many short time effects, Q5), 10–12 k words, ≈ 3 h.
- **As built (B1, chapter 1, era *Station now*, `packages/games/adventure-b`)**: region `station`, four scenes. *Calibration bay* (start): the technician wakes with the tuner; **Ilo**, the station's caretaker system (console, later a speaker), tells of the failed time-shear calibration and the tuner's sealed modes; a deduction (calibration log 2, 4, 6 → 11 against the rig's plate "never above 8") gives the last safe setting 6, which becomes a topic with Ilo (P2) and unseals **hold** (capacity 1); a driver from the tool locker opens the vent grille; the bulkhead is jammed. *Vent duct* (time room `duct`, hold): two marked fans, each a rotor with one gap (near fan 4 phases, far fan 3, one per beat); passing a gap takes two actions, and a fan that turns meanwhile pushes you back (harmless); hold the near fan at its gap, crawl through, release it, wait for the far fan, hold it, crawl through. *Outer ring*: the long window shows the same corridor folded in beside it, years ago, lit and crewed (the story beat); the chief's key card from her jacket, put in the tuner dock, unseals **slow**. *Shear lab* (time room `lab`, slow, real-time): stepping off the plate starts the shutter (shut after 3 beats); unclamping, taking the calibration core and ducking out take 4 actions; slowed it gives the time; a shut shutter is the harmless failure (Reset room); the shutter is marked for slow only, so hold is refused as not marked. Back in the ring the core goes into the dock: the safety interlock was switched off by hand. Chapter end and slice ending. 35-action golden walkthrough (shortest 26), checker clean in 16 locales: 1 424 states, rooms duct 8 and lab 5 beats; ≈ 1 870 English words.
- **As built (B2, chapter 2, era *Bronze Age*, `packages/games/adventure-b/src/bronze.ts`)**: the end of chapter 1 is now the chapter turn — the core's record (the interlock switched off by hand), then the fold pulls the technician far back (story travel `{ travelEra: 'bronze', at: 'hill' }`; eras `bronze`, `now`, earliest first; chapter-1 scenes are era `now`). Region `site`, four scenes, one way (no map travel back across the era; the three room scenes are off the map). *Hill settlement* (hub): one stone of the circle cracked the night the fold touched the hill, and the people are raising a new one; nobody shares a language, so the **elder** is answered with gestures (dialogue options are gestures). Shown the tuner, she gives a chip of the cracked stone; combined with the tuner its shear unseals **rewind** (the story grants it; capacity stays 1). Her painted hide (pictographs: packing stones beyond a crack in the quarry; the long beam at the river bend, the current's arrow crossed by a hand — the water will not carry it back up; a boulder on a rope pulling a stone upright) plus what rewind does is the **deduction** (let the raft drift to the beam, load it, rewind the raft upstream); scratched into the earth for the elder (P2), the plan sends her people to the landing and opens the river. *Quarry* (time room `quarry`, rewind): a cut slab tied at the brink; freed, it lies across the fresh crack for one beat, then tips in and cracks; it can only be freed from the top and crossed from the foot, so by the time you are down it has cracked — rewind it one change back and walk over (the slab is marked for rewind only; climbing down first leaves the stake out of reach, climbing back up is allowed). *River bend* (time room `river`, rewind): the people push the raft off; it drifts landing → midstream → bend (brushing the bank where the beam lies) → rapids → broken; load the beam at the bend, then rewind the raft upstream to the landing, beam and all — the loaded beam **rests on the raft** (engine riding T1c, `restsOn: { loaded: 'raft' }`); a room rule pulls it ashore at the landing (`raft landing ∧ beam loaded ⇒ beam ashore`); a broken raft rewinds whole. *Stone circle* (time room `circle`, hold + rewind, capacity 1): the new stone's rope runs over a frame of beams to a boulder chocked up the slope; knocked free, the boulder rolls past the pit (where it would tamp the packing), then hauls the stone upright (rope taut), then rolls on down the hill and the stone leans and falls (the harmless failure: the people lever it back; Reset room). Packing goes in only around a standing stone, so the boulder always passes the pit too early: hold the stone (the one unit of capacity), tip in the packing, rewind the boulder back to the pit — rewind needs no capacity. The stone is marked for hold only, the boulder for rewind only. Solving sets the era fact `stone-raised` (era `bronze`); the derived link **`circle-stands`** (era `now`) holds from then on — the seed for chapter 4 (*station now, changed*), read by nothing yet. Chapter end (`site`) and, for now, the ending `circle-end` on the crest; the ending text points to a harbour centuries later. Content version 2 with migration 1 → 2: a save that ended chapter 1 (`slice-end`) continues on the hill, every other v1 save is kept as it is — tested against two real v1 saves generated by the chapter-1 code before the change (`test/fixtures`). 62-action golden walkthrough (shortest 49) with pinned end hash; checker clean in 16 locales: 1 962 states (chapters 1–2), rooms duct 8, lab 5, quarry 4, river 4, circle 4 beats, 1 era travel, P13 clean; ≈ 2 180 English words for chapter 2 (≈ 4 080 in all). Code-drawn art in `art-bronze.ts` (earth, grass, stone, timber, river; states by shape and position; marks left to the view; ≤ 70 elements per state).
- **As built (B3, chapter 3, era *harbour town*, `packages/games/adventure-b/src/harbour.ts`)**: the end of chapter 2 is now the chapter turn — the circle's solved stage travels on (`{ travelEra: 'harbour', at: 'quay' }`; eras `bronze`, `harbour`, `now`, earliest first). Region `harbour`, four scenes, one way (the three room scenes are off the map). Since the night the circle flickered the harbour's slow things have stalled: the tide stands at low water, fog lies on the bar; a new brig waits in the walled basin. People speak again (an old form of the language), so the **harbour master** is a spoken dialogue. *Quay* (hub): asked about the tide she lends her spyglass; used on the hill above the town, it shows the circle **whole, the raised stone among the others** — the derived link **`circle-whole`** (era `harbour`, `when: stone-raised`; forward causality T7, read here for the first time) — and the sight unseals **hasten** (the story grants it; capacity stays 1). **Deduction**: the lock-keeper's board (the gates open only when the water outside is level with the basin; opening them and three heaves on the capstan take a ship through) + what hasten does ⇒ hasten the stalled tide until it rises, then slow it by the time it comes level; told to the harbour master (P2) it opens the lock, once the brig's last cask is aboard. *Crane yard* (time room `yard`, **hold + rewind**, § 9.7 example 6 as content): as you come in, the last crate slips off the hook at the brig's hatch (hook → falling → quay); the crash brings the crew, who swing the second crane's arm across to the hook's place. Roll the cask into the fallen crate (it **rides** on it, `restsOn: { crate: 'crate' }`) and rewind the crate two changes to the hook, where the crew take it aboard; once the arm has moved, a rewind into the hook is refused in words (`blocked: [{ power: 'rewind', into: ['hook'], when: not arm away }]`), so the arm (hold only) must be held before it swings; the crate is rewind only; the arm across is the harmless failure. *Lock* (time room `lock`, **hasten + slow**): the tide outside (`every: 6`, low water a **rest** state, high water final) does not move unless hastened; hastened it races a stage and a third per beat and overshoots level into high water (the failure: the sea presses the gates shut; Reset room); level lasts three beats at normal speed, but opening the gates and three heaves need it for four (a brig between the gates when the water is off level is pushed back into the basin), so it is slowed by the time it comes level; the tide is marked for slow and hasten, not hold. Solving raises the **capacity to 2** (story: the shear runs strong around the open lock; the tuner's display shows two slots). *Harbour wall* (time room `wall`, **hasten + hold/slow, capacity 2**, real time): the gunner has lit the fuse of the signal gun, the harbour's sign to a waiting ship that the bar is clear; the fog on the bar (rest in every state but *clear*) only moves while hastened and needs three hastened beats, the fuse fires after two: with one unit of capacity there is no way (checked by hand: hastening alone lets the gun fire into fog, holding alone moves nothing), with two it is hasten the fog and slow or hold the fuse at once. A shot into fog sends the brig back to her anchor (harmless failure; the gunner cuts a new fuse); the fuse is marked for hold and slow, not rewind (a rewound fuse would be a capacity-free way round). Solving sets the harbour fact **`brig-sailed`** (era `harbour`); chapter end (`harbour`) and, for now, the ending `harbour-end` on the wall, pointing to the station, changed. Content version 3 with migration 2 → 3: a save that ended chapter 2 (`circle-end`) continues on the quay with exactly the progress a new playthrough has at the turn, every other v2 save is kept as it is — tested against two real v2 saves generated by the chapter-2 code before the change (`test/fixtures/v2-*`, one at `circle-end`, one mid-river after a rewind) and the v1 → v3 chain. 95-action golden walkthrough (shortest 78) with pinned end hash; checker clean in 16 locales: 4 170 states (chapters 1–3), rooms duct 8, lab 5, quarry 4, river 4, circle 4, yard 4, lock 8, wall 3 beats, 2 era travels, P13 clean; every chapter-3 room needs two distinct powers on its walkthrough (tested; the checker metric is still deferred); ≈ 2 300 English words for chapter 3. Code-drawn art in `art-harbour.ts` (stone quays, tarred timber, rope, brass, slate water; crate height, arm angle, tide height against gauge rungs, gates shut or swung back, brig position, fuse length, fog bank by puffs and opacity; held things get a dashed brace ring; ≤ 70 elements per state).
- **As built (B4, chapter 4, era *Station now, changed*, `packages/games/adventure-b/src/now.ts`)**: the end of chapter 3 is now the chapter turn — the wall's solved stage sets `brig-sailed` and travels on (`{ travelEra: 'now', at: 'bay' }`): back to the chapter-1 **calibration bay, reused** with new rules behind the past acts (decided: the bay is reused because a place the player knows shows the change best; the new places are new scenes). Changed by what you did (forward causality T7, all read through **real links**): every light burns and the fold's ghost is gone; the bulkhead that was jammed in chapter 1 opens (`door` rule `{ not: { link: 'circle-stands' } }` → jammed, else → spine: the founders tuned the station's anchor to the hill circle, whole because the stone was raised); the calibration log reaches back to the **founding charter**, which quotes the log of the brig that crossed the bar (new derived link **`brig-log`**, era `now`, `when: brig-sailed`; without it the log shows chapter 1's text); Ilo (new dialogue `ilo-now`, also on the ring's speaker) remembers a station that was always steady — *you remember it differently; I believe you*. The arrival text is told once (plain flag `now-back`). Region `spine`, one way (the three room scenes are off the map; the bay is reachable back through the bulkhead; the chapter-1 scenes stay reachable but harmless). *Spine* (hub): the **anchor ring**, nine pylons copied stone for stone from the hill circle; the ninth, pale, holds a core drilled from the youngest stone — the one you raised; its service port opens once the core lift is braked (it no longer draws on the anchor) — which also keeps the anchor clues out of the first two rooms' state space; a glass case holds the brig's logbook (relic, `brig-log`). **Deduction**: the founding charter (the device flared at the circle, the shear's root) + the anchor's stone ⇒ the tuner opens its seals at the circle's shear (the chip: rewind; the sight: hasten); held to the ninth pylon (`useItem tuner` with `{ knows: 'third-slot' }` and `{ link: 'circle-stands' }`) it opens a **third slot: capacity 3** — granted here, after the lift and before the core (the core's door waits for it). *Stores* (time room `stores`, **hold + slow, capacity 2 needed**): the sorting belt carries the last resin canister past the hoist towards the recycler's hopper; lowering the hook and latching it take two actions while the canister is under it (one beat at normal speed), and the hoist trolley shuttles along its rail (over the belt one beat in four) — hold the trolley, slow the canister, both at once, then crank it up; a hook whose canister or trolley moves on slips off (room rule); the canister in the hopper is the harmless failure. With one effect it is unsolvable (**tested by exhaustive search of the room**). A first version also marked the canister for rewind (with `blocked` while the hopper's lid was shut): the rewind rings made the room 3 112 states and the chapter > 70 000 checker states, so rewind was dropped there (151 room states). *Core lift* (time room `lift`, **hold or rewind + hasten**): the brakeless cage sinks from the landing; resin poured into the brake shoe sets only while hastened (rest states, `every: 8`, one stage per hastened beat) and crumbles past hard (rewind it back); the brake holds when the resin is hard and the cage level (room rule) — hold the cage and hasten the resin (two effects), or pour, hasten and rewind the sinking cage to the landing as the resin comes hard (the shortest, 3 beats); a sunk cage is the harmless failure. *Shear core* (time room `shear`, real time, **hold + slow + hasten at once, capacity 3**): the recorder sits in the heart of the turning core ring, behind a port that lines up with the gantry one beat in four (as you come in); the port's hatch opens only for a charged recorder cell and crossing takes two moves (a turning ring or the shield pushes you back out, harmless); the cell charges only hastened (rest states) and only from the anchor's line (`trigger: { link: 'circle-stands' }` — a third link-dependent puzzle) and its charge slips away whenever the port turns off the contact (room rule); the housing's shield lowers from the moment you step in (`every: 3`, shut after four and a half beats at normal speed). Hold the ring as you come in, slow the shield, hasten the cell three beats, crawl through twice: **three effects at once**; with two the shield always shuts first (exhaustive search: unsolvable at capacity 2; the cases are argued in `now.ts`); an earlier draft let you wait in the port while the cell charged — found by search, closed by opening the hatch only for a full cell. Solving sets the station fact **`recorder-woken`** (era `now`); chapter end (`changed`) and, for now, the ending `station-end` (the recorder replays the night of the failed calibration, a hand reaches for the interlock, the fold opens onto that night — pointing to the finale). Content version 4 with migration 3 → 4: a save that ended chapter 3 (`harbour-end`) continues in the bay with exactly the progress a new playthrough has at the turn (the arrival flag included); every other v3 save is kept as it is — tested against two real v3 saves generated by the chapter-3 code before the change (`test/fixtures/v3-*`: one at `harbour-end`, one mid-yard with the arm held and the cask in the crate) and the v1 → v4 and v2 → v4 chains. 125-action golden walkthrough (shortest 104) with pinned end hash; checker clean in 16 locales: 9 610 states (chapters 1–4), rooms duct 8, lab 5, quarry 4, river 4, circle 4, yard 4, lock 8, wall 3, stores 6, lift 3, shear 6 beats, 3 era travels, P13 clean; every chapter-4 room needs two distinct powers on its walkthrough and the shear core three effects at once (tested; the checker metric is being added separately); ≈ 2 300 English words for chapter 4. Code-drawn art in `art-now.ts` (the chapter-1 station style, lit: the trolley's place on its rail and the swing of its hook, the canister along the belt, on the hook, under the shut hopper lid; the cage's height and the resin as a wet bead, a tacky one, a hard block or crumbs; the port's place on the turning ring, the cell's charge bars, the shield's height, your place; the ninth pylon's stone glows once the third slot is open; held things get a dashed brace ring; ≤ 70 elements per state) and the bay's changed state in `art.ts` (all lights, no ghost rig, the bulkhead open, the charter on the log screen).
- **As built (B5, chapter 5, era *the calibration night*, `packages/games/adventure-b/src/night.ts`)**: the end of chapter 4 is now the chapter turn — the shear core's solved stage sets `recorder-woken`, learns the recording (clue `night-record`) and travels **back** (`{ travelEra: 'calibration', at: 'night-bay' }`; eras `bronze`, `harbour`, `calibration`, `now`, earliest first): the recorder plays the night of the failed calibration, a hand reaches for the interlock, the fold opens onto that night — and the technician stands in it, hours before chapter 1. **The chapter-1 places are revisited as new scenes of the same locations** in the new era (`location`: `bay`, `duct`, `ring`, `lab`, plus `rig`, the inside of the calibration rig): whole, lit, before the accident, with **new elements** that the solutions use (the interlock's key switch on the rig's base, the rig's service hatch, the chief and her tuner, young Ilo, the spare key, a frosted cover, a floor grate in the duct, a coolant vent). The `now` scenes stay as they were (other era, not reachable from the night; they come back with the later chapters). Everything matches the recording except **four deviations**, which are the chapter's point (not a loop: a second actor, one beat ahead): the live log's clock reads one beat more than the recording's stamp for the same setting; the vent grille stands open with its four screws in a row (shut in the recording); the interlock's spare key lies under a frosted cover in the lab (a bare bench in the recording); and, inside the rig, the switch flips with **no hand** on it — a tuner's diamond glowing on its cap — one beat before the chief's hand reaches it **to switch it back on** (the core's record of chapter 1, "switched off by hand", misread the hand). Region `night`, one way (room scenes off the map; the bay and the ring are linked by the map). *Bay that night* (hub): the chief leads the run (spoken dialogue `chief`: who, the run and its interlock "designed by the founders"); young Ilo (`ilo-night`: your voice is in its records "from a day that has not come"; once the clock is read, a topic about its one-beat "fault"). **Deduction**: the recording + the clock ⇒ `beat-early` (the recording runs one beat behind this night; watch the interlock one beat before the recorded moment); the open grille is followed only once it is made (which also keeps the rooms' entry contexts to one each). *Vent duct that night* (time room `night-duct`, **hold + rewind**, `needs: { powers: 2 }`): the draught rolls a small brass thing to the floor grate (gone after two beats); getting past the fan takes longer (wait for the gap, hold, crawl twice) — so rewind the brass thing two changes back onto the floor and take it: the worn **lens cap** of a third tuner (clue `second-tuner`). *Outer ring that night* (non-room): your reflection moves a beat late; the chief's jacket on its hook (tomorrow caught on a loose panel). *Shear lab that night* (time room `night-lab`, **slow + hasten at once, capacity 2**): the run's heat shutter comes down from the moment you step in; the frost on the cover thaws only hastened (rest states); lifting the cover, taking the **spare key** and ducking out take three actions — hasten the frost and slow the shutter at once. The chief, with the cap and the key shown (P2: topic `layer`), takes the key back for the anchor vault and unlocks the rig's hatch — which opens only with the anchor tuned to the circle (new derived link **`night-anchor`**, era `calibration`, `when: stone-raised`; T7). *Inside the rig* (time room `night-rig`, real time, **hold + slow + hasten at once, capacity 3**): the sight glass clears only hastened (four hastened beats, rest states); whenever the inner ring's gap turns away (every other beat) the half-cleared glass frosts again, so the ring must be held; the coolant vent puffs every third beat (hastened, too: four steps of a three-step cycle) and frosts a glass that is not yet clear, so it must be slowed (a puff every sixth beat). With two effects it is impossible whatever the timing (argued at the room, **proven by P16**); the shortest is 6 beats. Solving shows the switch flipping and sets the calibration-era fact **`night-seen`**; the derived link **`night-witness`** (era `now`, read by nothing yet) carries it to the later chapters. Chapter end (`night`) and, for now, the ending `night-end` (in the glare of the fold, a figure across the rig with a tuner like yours, one beat ahead). A first draft gave the rig a deadline object (the run climbing to the moment, the hand as the harmless failure) and a two-step crawl: the room had > 6 000 states and the checker took 78 s; without the timer and with a one-step crawl the room has 720 states (the capacity proof never needed the deadline) — the shortest-solution text tells the moment instead. Content version 5 with migration 4 → 5: a save that ended chapter 4 (`station-end`) continues in the bay that night with exactly the progress a new playthrough has at the turn (the recording learned); every other v4 save is kept as it is — tested against two real v4 saves generated by the chapter-4 code before the change (`test/fixtures/v4-*`: one at `station-end`, one mid-stores with the trolley held and the canister slowed) and the v1/v2/v3 chains. 161-action golden walkthrough (shortest 128) with pinned end hash; checker clean in 16 locales: **11 894 states** (chapters 1–5, from 9 610), rooms duct 8, lab 5, quarry 4, river 4, circle 4, yard 4, lock 8, wall 3, stores 6, lift 3, shear 6, night-duct 7, night-lab 5, night-rig 6 beats, **4 era travels** (the checker's limit, § 9.1 — chapter 6 needs it raised), P13/P15/P16 clean (`minPowers` night-duct 2, night-lab 2, night-rig 3); the whole-adventure checker test takes ≈ 32 s locally (17 s before; budget 180 s), the two new exhaustive room searches ≈ 1 s and 3.5 s (own budgets 120 s); ≈ 2 400 English words for chapter 5. Code-drawn art in `art-night.ts` (the chapter-1 places whole and lit: the fan's gap, the cap on the floor, rolling, gone through the grate, in your hand; your light along the duct; the frost on the cover by crystals, the cover over the key or lifted off, the key gone; the shutter's height; the inner ring's gap at the glass or turned away, the vent's puff by size, the frost on the sight glass by height, the switch flipped with a tuner's mark once solved; the rig hatch open once the chief unlocked it; held things get a dashed brace ring; ≤ 57 elements per state).
- **As built (B6, chapter 6, era *the founding*, `packages/games/adventure-b/src/founding.ts`)**: the end of chapter 5 is now the chapter turn — the rig's solved stage sets `night-seen` and travels on (`{ travelEra: 'founding', at: 'found-spine' }`; eras `bronze`, `harbour`, `founding`, `calibration`, `now`, earliest first): the run jumps to 11, the fold opens white (the figure across the rig, one beat ahead, is now the first line of the arrival), and it carries the technician further back, to the station's spine as an open frame of girders under the stars. `ADVENTURE_B.maxEraTravels = 14` (one story travel per chapter turn of the 13 planned chapters plus a little room; T1e) — the shortest solution now has **5 era travels**. Region `founding`, five scenes, one way (the three room scenes are off the map; the hub and the workshop are linked by the map). *The spine, being built* (`found-spine`, hub, the spine's location in another era): the anchor ring half built — eight pylons round the coil, each with a grey stone core; the ninth pylon hangs lashed in the gantry above its empty socket; the founders' **engineer** (spoken dialogue `engineer`: who; what the ninth pylon needs — clue `founders-plan`, which also opens the workshop). The chalk note on the first pylon says the anchor is tuned to the hill circle *as the brig's log advises* — the stranger whose device flared at the circle (the technician's own chapter-3 sight): new derived link **`log-arrived`** (era `founding`, `when: brig-sailed ∧ circle-whole`). *Founders' workshop* (`workshop`, non-room): the bench with **the tuner itself**, new, three new lens caps by the lathe (the worn cap from chapter 5 fits their pattern, yet the founders made one tuner only — a text, no state) and the interlock's design note: *above 8 the interlock cuts the anchor's line; the station lets go of its place in time* (clue `interlock-note`); the founding charter, copied from the brig's own log, names **two strangers** with brass devices (clue `two-strangers`; the archive copy of chapter 4 names one); the crates of stone cores — the ninth drilled from the youngest stone, the one you raised (new derived link **`stone-cores`**, era `founding`, `when: stone-raised`). **Deduction**: the design note + what you saw at the switch (chapter 5's `marked-switch`) ⇒ `line-kept`: fired at 11, the interlock would not have stopped the run but cut the anchor's line — whoever switched it off a beat early kept the line whole (this resolves the chief's "cuts the run before any harm" of chapter 5; *why* stays for chapter 10). Told to the engineer with the charter read (P2: topic `line`), he trusts you (`trusted`): *you are the second stranger to ask about that note; the other came yesterday, gave no name and went out by no door* (clue `other-stranger` — the first trace of the second traveller, nothing about who) and lets you take the ninth core (item `ninth-core`). Gating the rooms behind the topic keeps every room to one entry context. *On the gantry* (time room `hoist`, **hold + rewind, riding**, `needs: { powers: 2 }`): as you come in, the lift's pallet slips its brake and drops from the pylon head to the floor (top → slipping → floor); the collar at the head, fresh from the forge, takes a core only while it is not yet cold (glowing → hot → warm → cold, a shrink fit) — load the core on the fallen pallet (it **rests on** it, `restsOn: { pallet: 'pallet' }`), rewind the pallet two changes up (the core rides along and drops into the collar, room rule), with the collar **held** hot meanwhile; release it and it cools and grips. The collar cold with no core in it is the harmless failure. Rewind alone is always a beat too late (the pallet lands after two beats, the collar is cold after three); hold alone never lifts the core (P15). *At the socket* (time room `raise`, **hold + slow at once, capacity 2**): the pylon swings on the crane's hook over its socket one beat in four; two turns of the winch lower its foot, and a swing off the socket lifts a half-lowered foot back out, so the pylon must be **held** over the socket (at the earliest by the second beat's action, for the third and fourth); the grout sets after two beats at normal speed and is still soft at the fourth only if **slowed** from the first beat and kept slowed (released before the hold, it sets by then) — both at once, proven by P16; set grout with the foot out is the harmless failure. *At the pylon's foot* (time room `wedge`, real time, **hold + slow + hasten at once, capacity 3**): wet oak wedges swell tight only hastened (rest states, four hastened beats); a lean of the pylon on its guy lines (every other beat) or a strike of the founders' drop hammer at the eighth pylon (every third beat; hastened too: four steps of a three-step cycle per beat) shakes them loose — hold the pylon plumb, slow the hammer, hasten the wedges (with two effects impossible, P16). Solving locks the ninth pylon and the tuner's diamond glows on its core (clue `your-mark`): the founding fact **`ninth-set`** (era `founding`); the derived link **`ninth-mark`** (era `now`, read by nothing yet) carries it to chapter 9. Chapter end (`founding`) and, for now, the ending `founding-end` (the engineer chalks a ninth line on his slate and a tenth for the stranger who came before you; the fold shimmers over a harbour you know, many years on — pointing to chapter 7). The `now` and night scenes stay as they were (other eras, unreachable from the founding): a revisit of the chapter-1/4/5 rooms did not fit this era — the founding's spine is itself the revisit (the spine's location, under construction). Content version 6 with migration 5 → 6: a save that ended chapter 5 (`night-end`) continues at the anchor ring with exactly the progress a new playthrough has at the turn; every other v5 save is kept as it is — tested against two real v5 saves generated by the chapter-5 code before the change (`test/fixtures/v5-*`: one at `night-end`, one mid-lab that night with the frost hastened and the shutter slowed, the tuner selected, a hint used) and the v1–v4 chains. 197-action golden walkthrough (shortest 159) with pinned end hash; checker clean in 16 locales: **13 942 states** (chapters 1–6, from 11 894), rooms duct 8, lab 5, quarry 4, river 4, circle 4, yard 4, lock 8, wall 3, stores 6, lift 3, shear 6, night-duct 7, night-lab 5, night-rig 6, hoist 5, raise 4, wedge 6 beats, **5 era travels** (limit 14), P13/P15/P16 clean (`minPowers` hoist 2, raise 2, wedge 3); the whole-adventure checker test takes ≈ 44 s locally (≈ 32–35 s for chapters 1–5; budget 180 s), the new exhaustive room searches ≈ 1 s (raise) and 4–5 s (wedge), both with their own budgets (120 s); ≈ 2 300 English words for chapter 6. Code-drawn art in `art-founding.ts` (open girder frame under the stars, lamps on wires, raw steel, grey stone cores, forge-red iron, wet oak: the ninth pylon open, cored or standing; the workshop door shut or lit; the crate's core taken; the pallet's height on its rails, the core in your arms, on the pallet or in the collar, the collar's gap closing as it cools; the hanging pylon's place over or beside the socket and its foot's height, the grout rippled, dull or cracked; the pylon plumb or leaning with its guy lines, the hammer's height and its strike, the wedges' height as they swell flush, your diamond on the core; held things get a dashed brace ring; ≤ 37 elements per state).

#### Arc for chapters 5–13 (owner 2026-12-08)

Owner decisions: at least 13 chapters (like A, § 10.3); **no real time loop**; old rooms stay reachable and may gain new elements for later solutions; Earth eras stay at the harbour town and the Bronze-Age site (O1) but may be revisited at other times; station eras: founding, calibration night, now, far future.

**Premise.** At the end of chapter 4 the story looks closed: the recorder replays the calibration night, a hand reaches for the interlock, the fold opens onto that night — as if the technician had always been part of it. Chapter 5 breaks the loop with **small deviations**: the night the technician walks runs **one beat ahead** of the night the station's instruments recorded. There are **two fold layers** of the same history — layer A, the recorded one, and layer B, the lived one — and a **second traveller** acts in layer B, one beat ahead. That traveller is **the chief, many years older**, from the far-future station: when the calibration failed, the station (in layer B) was carried into a far future, and she stayed with it, kept by Ilo; she learned to travel the folds with the station's tuner — the same tuner, worn smooth (hence a third copy of the one tuner in the night: the young chief's, yours, hers). She switched off the interlock one beat early **on purpose and kindly**: the founders' interlock, fired at setting 11, would have cut the anchor's line and torn the station out of history altogether (crew unharmed but stranded beyond reach); the fold was the harm that could be undone. The remaining chapters follow her trail, find out why, and undo the fold **forward** — never by changing an outcome already played (T7: the calibration still fails, the past's played acts stay). All non-violent, no death; every chapter one-way with a chapter turn and a content migration, like chapters 2–5.

Eras, earliest first, once complete: `bronze`, `bronze-late`, `harbour`, `harbour-late`, `founding`, `calibration`, `now`, `far`. Capacity: 3 from chapter 4; **4** from chapter 10. ~~**Engine wish**: the checker's limit of 4 era travels on the shortest solution (§ 9.1, reached by chapter 5) has to grow with the chapters~~ — done (T1e: `Adventure.maxEraTravels`; Adventure B declares 14 since chapter 6).

| Ch. | Era / place | New mechanic or twist | Deviation(s) revealed | Connection (links/facts, forward only) | Powers / capacity |
|---|---|---|---|---|---|
| 5 | *The calibration night* — the chapter-1 bay, duct, ring and lab, hours before the accident; inside the rig | revisited rooms with new elements; the night *looks* like the recording | the clock one beat ahead; the grille open, screws in a row; the spare key in the lab; the switch flips with no hand, a tuner's mark on it, the chief's hand comes to switch it **on** | reads `stone-raised` (link `night-anchor`: the hatch opens because the anchor is tuned to the circle); sets `night-seen` (link `night-witness`, era `now`) | hold + rewind; slow + hasten (cap 2); hold + slow + hasten at once (cap 3) — **built (B5)** |
| 6 | *The founding* (`founding`) — the spine and anchor ring under construction, the founders' workshop | building with time: the ninth pylon's core hoisted (riding on a rewound pallet into a hot collar held hot), the pylon set (held over the socket while the grout is slowed) and wedged (three effects at once); the tuner itself on the founders' bench | the founding charter in the workshop names **two** strangers at the harbour, the archive copy (chapter 4) only one; the founders' interlock design note ("cuts the anchor's line above 8"), deduced together with the switch seen in chapter 5; the engineer: *another stranger asked about that note a day before you and went out by no door*; the worn cap fits the bench's caps, though only one tuner was made | the anchor is tuned to the circle because the brig's log tells of the stranger's device flaring at it (the technician's own chapter-3 sight: link `log-arrived` reads `brig-sailed` and `circle-whole`); the ninth core exists because the stone was raised (link `stone-cores`); a founding fact (`ninth-set`: the ninth pylon set with your diamond on its core) shows in `now` through link `ninth-mark` (for chapter 9); chapter 7 (`harbour-late`, an earlier era) can read no founding fact — it reads `brig-sailed` and the player's knowledge (`two-strangers`, `other-stranger`) | all four powers (hold + rewind; hold + slow, cap 2; hold + slow + hasten, cap 3) — **built (B6)** |
| 7 | *The harbour, decades later* (`harbour-late`) — the brig's return, old and patched; the harbour master's successor | floating and sinking: the old hull, the tide and the lock again, rewind + hasten (wrecked → whole) | the brig's original log has a line the station's copy lacks: "a second stranger came one tide earlier, with a worn device" | the brig exists to return only because it sailed (`brig-sailed`); a fact here (the log saved from the water) becomes the archive copy's missing line in `now` | cap 3 |
| 8 | *The hill, generations later* (`bronze-late`) — the circle overgrown, a grove, the grandchildren's grandchildren | growth: trees and roots over generations (hasten/rewind of a grove, § 9.7 example 5 in content) | the people remember **two** strangers: one who raised the stone, one who came the day before and scratched a diamond on it; the scratch is there | the raised stone (`stone-raised`) still stands; the grove planted here (era fact) holds the hill steady for the founders | cap 3 |
| 9 | *The second traveller's trail* — back in the station `now`, through the folds she left | her effects still in place: objects already held or slowed by **another** tuner (occupying no slot of yours, but blocking) — read and worked around | her identity, gradually: the worn cap fits the chief's tuner; Ilo's blank record of the night; the chief's voice, older, on the recorder of layer B | reads `night-witness` (the night seen) and the founding/harbour/hill facts of chapters 6–8 | cap 3 (engine wish: pre-set foreign effects, or modelled as rest states) |
| 10 | *The far-future station* (`far`) — decayed and overgrown, the hydroponics gone wild, kept by an old Ilo; where the folds originate | the fold's source: a slow "tide" of time in the station's heart; the older chief met, kind and tired; **capacity 4** granted | why she switched it off: the founders' interlock would have torn the station from history; the fold was the undoable harm | the far future exists as it does because of the facts of chapters 5–9 (links from every earlier era) | cap 4 |
| 11 | *The layers drift apart* — the station `now` in two layers side by side | **combined rooms across two layers**: the same room in layer A and B, a change in B shows in A one beat later | the deviations grow (a door open in one layer, shut in the other) | layer facts of B read in A only forward (one beat later); engine wish: cross-scene rooms or two-scene stages | cap 4 |
| 12 | *Converging the layers* — anchor, rig and core ring of both layers | the hardest rooms: all powers, four effects at once, two layers | the layers' beat difference shrinks to zero as you work | converging sets the fact that the finale reads | cap 4 |
| 13 | *Finale: the night resolved without harm* — the rig, now and far future | the founders' interlock re-tuned (with both chiefs and Ilo) so that an overload **folds gently and closes**, instead of cutting the anchor; nothing of the played night is changed, the fold is healed forward | the last deviation closes: recording and night agree from here on | endings `steady-end` (stay in the station now, steady and whole) and `keeper-end` (go with the older chief and Ilo to keep the folds closed); **extension option**: a new shimmer over the harbour or the hill, a later chapter continues from either ending with a content migration (like A's guild letter) | cap 4 |

---

## 11. Increments (one PR each, small, against `main`)

| # | Increment | Acceptance | Size |
|---|---|---|---|
| **E0** | This document + **ADR 0014** *Adventure engine API and ownership* (Proposed) + CLAUDE.md role line + ROADMAP M8 status; delete the superseded `docs/design/adventure.md` | docs review | S |
| **E1** | Engine core: content types, conditions/effects, `step`, `available`, items/combinations, dialogue, clues/deductions, goals/hints, chapters/endings, state + `isValidState` + hash; 3-scene fixture adventure (`defineAdventureGame` with `preload` moves to E3, where the view exists) | unit suite; P1–P8, P14; mutation ≥ 75 %; fixture walkthrough — **done**: 249 tests, mutation score 94.6 % | M |
| **E2** | Checker: static checks, independent interpreter, BFS explorer (completable, no dead ends, coverage, fair clues, hints, budgets, metrics) | broken-fixture suite (one per failure reason); interpreter cross-check property; shortest-path replay — **done**: `checkAdventure` (`@wp/adventure-engine/check`); interpreter ≡ engine on 300 random adventures per run; Stryker 91.7 %. Fair-clue and hint-correctness checks need mechanisms/hint targets and follow with A1 | M |
| **E3** | View kit: renderer + `ArtProvider` + primitive kit, hotspot list, verb menu, inventory, dialogue, journal, map, hints, chapter screen, summary, read-aloud | jsdom view tests; roles/labels/focus order; target-size rule — **done**: `defineAdventureGame`, `createAdventureView`, `ArtProvider` + `plainArt`, shared interface texts in 16 locales (`withAdventureMessages`); `runGameContract` passes on the fixture; the fixture is played to its ending through the text view. Deferred to A1: the art primitive kit (built with the first real scenes), the I/J/M/H shortcuts and arrow-key moves between places | M |
| **A1** | **Vertical slice of A**: 2–3 village scenes (pickup, combination, use-on, dialogue clue, one deduction, one small mechanism, transition), 16 locales, registry line + dependency, rules text | contract; checker green; golden walkthrough; e2e keyboard + pointer + resume (mid-dialogue, mid-mechanism) + offline locale; budgets; **owner reviews art** — **done (prologue)**: `packages/games/adventure-a`, three scenes (jetty, square, hut), 15-action solution, checker clean in 16 locales (576 states), code-drawn art, e2e desktop + Pixel 7 incl. keyboard-only playthrough, reload mid-dialogue, RTL; engine fixes M1 (content migrations), L3, L4. Not yet in the slice: a mechanism widget (first needed by chapter 1, the sluices) and an offline-locale e2e | M–L |
| A2–A5 | Chapters 1–4 of A (mechanism kinds added as needed, at most one new kind per PR) | checker incl. cross-region puzzles; walkthrough extended | L each |
| | ↳ **A2 done (chapter 1, *The keepers' shore*)**: region `shore`, six scenes (landing, lane, boathouse, bell tower, gatehouse, sluice gate); two testimonies of the flood night that cannot both be true (deduction, presented to the warden), the keepers' bell call deduced from carved marks, one tool from two parts serving twice (lever, rake). 44-action golden walkthrough, checker clean in 16 locales; content version 2 with a migration (saves that ended with the prologue continue on the far shore). Engine: map travel stays within a region; the checker compares state collections as sets (prologue + chapter 1: 4 938 states instead of > 200 000). Chapter 1 is shorter than the § 10 target (≈ 15–25 min, not 35–45); the sluice works (chapter 2) bring the first mechanism (`network`) | | |
| | ↳ **A3 done (chapter 2, *The sluice works*)**: region `works`, five scenes (hall, keepers' lodge, wheel gallery, gauge room, archive stair). First mechanism kind **`network`** in the engine: basins and sluices are flags, the effect `{ flow }` settles the water (first open sluice in declaration order moves one unit downhill until none can; acyclic graphs only, checked by `compile`); the checker's interpreter implements it independently (property-tested against the engine). Puzzle: three creature wheels (the tally board's heron, fish, frog) drain the reading room; the wrong order floods the stair, the keepers' wheel resets (no losing state). The torn plan (two halves → combination) is the fair clue; gauges show each level in words. Content version 3 with migration 2 → 3 (the reading room starts full; chapter-1-ended saves continue at the open gate), tested against real v2 saves kept as fixtures. 61-action golden walkthrough (shortest 58: the plan is optional); 65 443 checker states | | |
| | ↳ **A4 done (chapter 3, *The archive*)**: region `archive`, four scenes (reading room, archivist's cell, catalogue, stacks). Deduction from three faded index cards (read with a magnifier; one shelf mark scraped off): subject → creature section, year → shelf; the night ledger (unstuck with blotting paper) names the council's order and the way down to the Undercroft. The chapter-1 rake reaches the archivist's keys (cross-chapter item). **Chapters are one way** (no way back out of the works or the archive) and optional leftovers no longer survive a chapter (the keepers' plan is read at the desk; content v4 migrates the old plan halves into the known clue): prologue to chapter 3 = 34 843 checker states (chapter 2 alone had needed 65 443). Migration 3 → 4 tested against real v3 saves | | |
| A6 | Finale, endings, summary, hint review, polish → Adventure A complete | full walkthrough; metrics reviewed; mutation re-run | M |
| T1 | Time module: time rooms, beats, objects, scales, powers, capacity, history/rewind, reset/leave, stages, story eras + derivations; checker extension | P9–P13; unit per rule T1–T8; broken time fixtures; room budgets — **T1 core done** (§ 9.8): time rooms end to end in engine and independent interpreter (beats, scales, triggers, rest states, room rules, hold/slow/hasten/rewind, capacity, reset/leave, stages, harmless failure, blocked powers), checker per-stage solvability and ≤ 60-beat check from every entry context; three-room fixture (fan duct, shutter, battery and vine) passes the checker with 636 states; 133 new tests (`test/time.test.ts`: per device rule, P9–P12, saves and validation, compile errors, engine ≡ interpreter on random walks and every reachable fixture state, broken checker fixtures); adventure-engine suite 527 tests; Stryker on the new engine code (time.ts, room parts of cond/engine/state) 92.4 %, on the new interpreter/checker/compile code ≈ 88 % (run stopped at 72 % of its mutants). **T1b done** (§ 9.8, *Eras*): eras with `(location, era) → scene`, the era derived from the scene (no new state; Adventure A's saves and hashes unchanged), story travel `{ travelEra, at? }` as the only way across eras (map and `go` stay within one), era flags, derived links `{ link }` with backward links and cycles rejected by compile, static forward-causality reads; checker: interpreter support, `eraTravels` metric (> 4 = error), dynamic P13 over every reachable state; fixture `test/eras.ts` (§ 9.7 example 5: 24 states, shortest solution 6 actions, 2 era travels); 39 tests (`test/eras.test.ts`: travel, map boundary, links, saves, compile errors, engine ≡ interpreter on every reachable state and random walks, checker metrics and broken P13/travel fixtures); adventure-engine suite 598 tests; Stryker on the changed lines 84.4 % (compile 92.4 %, cond 95 %, engine 86.5 %, checker/interpreter 71.6 %, mostly equivalent optional-chaining and message-formatting mutants; the P13 arrival branch and the 4-travel boundary were covered afterwards) | M–L |
| T2 | Time views: device panel, effect glyphs, rewind frames, room restart, era badge, real-time clock with start/pause/step/tempo | view tests; reduced motion; keyboard rewind — **done** (§ 9.8; the era badge with T1b: glyph ⧖ + `Era: <name>` below the scene name, story travel announced, `adv.era` in 16 locales, 5 jsdom tests in `test/era-view.test.ts`): device panel with states in words, mark/effect glyphs plus words, granted powers with refusals explained, release, capacity, rewind frames newest first, wait 1–24, Reset room (prominent after a failure), real-time clock (`TimeRoom.realtime`) with Start/Pause/Step/½× tempo, paused on entry/reload/hidden page/open menus, Step first under reduced motion, injectable scheduler; 33 `adv.time.*` texts in 16 locales; 26 jsdom tests (`test/time-view.test.ts`) | M |
| T1c | Rule T4 riding (§ 9.7 example 6, crate lift) and "solid in the way" | engine ≡ interpreter; checker; view; mutation — **done** (§ 9.8, *Riding*): rule T4 riding as relative places (`TimeObject.restsOn`, loose things lie still, carry no marks, no circles) and rewinds refused by their target state (`blocked.into`); crate-lift fixture `test/crane.ts` (§ 9.7 example 6; 23 states, 5 actions); 44 tests (`test/riding.test.ts`, `test/riding-view.test.ts`); two `adv.time.*` texts in 16 locales; Stryker on the changed lines: time.ts 100 %, engine.ts 96 % (the one survivor is an older line in the range), interpret.ts 100 %, compile.ts 95.5 % (survivors: older lines in the ranges and one equivalent initial path) | S |
| T1d | Checker: powers and capacity per room stage | P15/P16; metrics; mutation — **done** (§ 9.8, *Powers and capacity*): `needs: { powers?, capacity? }` on rooms and stages (content metadata, compile-bounded); metrics `minPowers`, `minCapacity` per `room/stage` from the exploration's in-room graph (no new states); P15 error when a declared stage is solvable with fewer distinct powers; P16 error when it is still solvable after exploring again at capacity *n* − 1; twin-fan fixture `test/twin.ts`; 30 tests (`test/needs.test.ts`: declared/undeclared, blocked powers, riding, failure states, stage overrides, several entry contexts, room budget, compile bounds, an independent (state, powers used) oracle, re-exploration ≡ metric on every fixture stage and capacity); Stryker on the changed lines 91 % (check/index.ts 90 %, compile.ts 95 %; survivors: equivalent optional chaining and index comparisons, the order of equal-size power sets, and older lines of the room check in the ranges) | S |
| T1e | Checker: era-travel limit per adventure (`Adventure.maxEraTravels`, default 4) | compile bounds 1–32; limit above and below the default — **done** (§ 9.1) | S |
| B1 | Vertical slice of B: 2–3 station scenes with hold and slow rooms | as A1, plus e2e reload mid-room — **done (chapter 1)**: `packages/games/adventure-b`, bay, vent duct (hold room), outer ring, shear lab (slow room, real-time) — see § 10.2 as built; texts in 16 locales (en/de by hand, the rest AI-assisted); code-drawn station art (rotor gaps, shutter heights, plate, clamp and your position by shape; marks and effects drawn once by the view; ≤ 90 elements per state); 35 unit/contract/art tests; e2e desktop + Pixel 7 (tapping through both rooms with a reload mid-duct that resumes exactly, a failure and Reset room, keyboard-only bay and duct, Arabic RTL). Registry line and app dependency left to the orchestrator | M–L |
| B2–B13 | Chapters of B (owner 2026-12-08: at least 13; § 10.2 *Arc for chapters 5–13*) | checker: later rooms need ≥ 2 distinct powers | L each |
| | ↳ **B2 done (chapter 2, *the Bronze-Age site*)**: see § 10.2 as built — hill settlement, quarry (rewind), river bend (rewind, the beam rides on the raft — T1c), stone circle (hold + rewind); rewind granted by the story; one deduction; story travel at the chapter turn and the era fact `stone-raised` with the derived link `circle-stands` for chapter 4; content v2 with a migration tested against real v1 saves; texts in 16 locales (en/de by hand, the rest AI-assisted); 53 unit/contract/art/migration tests; e2e (desktop + Pixel 7): the chapter turn, and chapter 2 tapped from an injected chapter-start save with rewinds and a reload mid-river. Registry line and app dependency left to the orchestrator. Engine wishes (not made): a `chapter`-turn helper that applies the chapter's exit effects in migrations | | |
| | ↳ **B3 done (chapter 3, *the harbour town*)**: see § 10.2 as built — quay (hub), crane yard (hold + rewind, the cask rides on the crate — T1c, rewind refused into the hook once the arm swings — `blocked.into`), lock (hasten + slow; the stalled tide as a rest state), harbour wall (hasten + hold/slow with capacity 2, real time); hasten granted by the story through the derived link `circle-whole` (the circle raised in chapter 2 seen from the harbour); one deduction told as a topic (P2); capacity 2 granted by the lock; story travel at the chapter turn and the harbour fact `brig-sailed`; content v3 with a migration tested against real v2 saves (and the v1 chain); texts in 16 locales (en/de by hand, the rest AI-assisted); 70 unit/contract/art/migration tests in the package (17 new); e2e (desktop + Pixel 7): the chapter turn, and chapter 3 tapped from an injected chapter-start save with a reload mid-yard that resumes exactly. Registry line and app dependency already in place; the engine is unchanged. Engine wishes (not made): the checker's "≥ 2 distinct powers" metric per room (here tested by hand on the walkthrough); a capacity-per-room check that proves a room unsolvable below its intended capacity (the wall's need for two effects is argued and tested on concrete attempts) | | |
| | ↳ **B4 done (chapter 4, *the station now, changed*)**: see § 10.2 as built — the chapter-1 bay reused and changed through links (the bulkhead opens: `circle-stands`; the log's founding charter quotes the brig's log: new link `brig-log`), spine (hub; the anchor ring copied from the hill circle), stores (hold + slow at once, capacity 2, unsolvable with one effect by exhaustive search), core lift (hold or rewind + hasten), shear core (hold + slow + hasten at once, capacity 3 granted at the anchor's ninth pylon after a deduction, unsolvable with two effects by exhaustive search; real time); the station fact `recorder-woken`; content v4 with a migration tested against real v3 saves (and the v1/v2 chains); texts in 16 locales (en/de by hand, the rest AI-assisted); 89 unit/contract/art/migration tests in the package (19 new); e2e (desktop + Pixel 7): the chapter turn back to the station, and chapter 4 tapped from an injected chapter-start save with a reload mid-stores (both effects) that resumes exactly. The engine is unchanged. Engine wishes (not made): the checker's "≥ 2 distinct powers" and "needs capacity N" metrics per room (tested here by hand and by exhaustive room search); a `chapter`-turn helper for migrations (still wished) | | |
| | ↳ **B5 done (chapter 5, *the calibration night*)**: see § 10.2 as built — the chapter turn travels back to the calibration night (new era `calibration`); the chapter-1 places revisited as new scenes of the same locations, whole and with new elements; four deviations from the recording (the clock a beat ahead, the open grille, the spare key, the switch flipping with no hand) and one deduction from them; vent duct (hold + rewind), shear lab (slow + hasten at once, capacity 2), inside the rig (hold + slow + hasten at once, capacity 3, real time); every room declares `needs`, proven by P15/P16; the chief (P2 topic) opens the rig only with the anchor tuned (link `night-anchor`); the calibration fact `night-seen` and link `night-witness` for later; content v5 with a migration tested against real v4 saves (and the v1–v3 chains); texts in 16 locales (en/de by hand, the rest AI-assisted); 107 unit/contract/art/migration tests in the package (18 new); e2e (desktop + Pixel 7): chapter 5 tapped from an injected chapter-start save with a reload mid-lab (both effects) that resumes exactly. The engine is unchanged. Engine wishes (not made): the era-travel limit of 4 (reached here) must grow for chapters 6–13; cross-layer rooms (chapter 11); pre-set foreign effects (chapter 9); a `chapter`-turn helper for migrations (still wished) | | |
| | ↳ **B6 done (chapter 6, *the founding*)**: see § 10.2 as built — the chapter turn travels back to the founding (new era `founding`, between the harbour and the calibration night; `maxEraTravels` 14, 5 era travels on the shortest solution); the spine under construction (hub) and the founders' workshop (the tuner itself, the interlock's design note, the charter naming two strangers); one deduction (the note + the switch seen in chapter 5) told to the engineer (P2), who mentions another stranger a day earlier; gantry (hold + rewind, the core rides on the rewound pallet — T1c), socket (hold + slow at once, capacity 2), pylon's foot (hold + slow + hasten at once, capacity 3, real time); every room declares `needs`, proven by P15/P16; links `log-arrived` and `stone-cores` read, the founding fact `ninth-set` and link `ninth-mark` for chapter 9; content v6 with a migration tested against real v5 saves (and the v1–v4 chains); texts in 16 locales (en/de by hand, the rest AI-assisted); 126 unit/contract/art/migration tests in the package (19 new); e2e (desktop + Pixel 7): chapter 6 tapped from an injected chapter-start save with a reload at the socket (both effects) that resumes exactly. The engine is unchanged. Engine wishes (not made): cross-layer rooms (chapter 11); pre-set foreign effects (chapter 9); a `chapter`-turn helper for migrations (still wished) | | |
| B7 | Chapter 7, *the harbour, decades later* (planned) | as B5 | L |
| B8 | Chapter 8, *the hill, generations later* (planned) | as B5 | L |
| B9 | Chapter 9, *the second traveller's trail* (planned) | as B5; foreign effects | L |
| B10 | Chapter 10, *the far-future station* (planned; capacity 4) | as B5 | L |
| B11 | Chapter 11, *the layers drift apart* (planned; cross-layer rooms) | as B5; engine support first | L |
| B12 | Chapter 12, *converging the layers* (planned) | as B5 | L |
| B13 | Chapter 13, *finale* (planned; two endings, extension option) | full walkthrough; metrics reviewed; mutation re-run | M–L |
| X1 | *Optional*: Web-Audio ambience/effects in code, off by default | no puzzle depends on it; pause/dispose stop sound | S |

Every PR: tests in the same change, `pnpm check`, `pnpm build && pnpm e2e` (and `pnpm coverage` per the orchestrator's review gate), merged by the orchestrator after review with green CI.

Agent use (≤ 4 concurrent): engine/checker in this session; view kit and A1 content can run in parallel after E1; an independent QA agent reviews checker tests, mutation report and e2e per PR; translations as a batch task per chapter.

---

### 10.3 Adventure A, extended (owner 2026-12-06: about 13 chapters instead of 5; quality kept)

Prologue and chapters 1–3 as built (A1–A4). The rest, working titles; each chapter is one region, entered one way:

| Ch. | Region | Core | Enemies (P1) |
|---|---|---|---|
| 4 | *The Undercroft* — the drowned lower town | echoes replay the flood night; sightlines | **puzzle**: the Drowned Watch patrols; pass by reading its pattern |
| 5 | *The foundry* | bells and moulds; items | **fight**: the silt hound (first fight, the keepers' gaff as weapon) |
| 6 | *The council chamber* | who in the council gave the order (dialogue topics, P2): the First Councillor put the motion and cast the deciding vote; his name was removed everywhere | **puzzle**: the clerk's shade guards the records — answered, not fought (its three questions are answered by showing clues, in order) |
| 7 | *The canals* | a boat through a lock, a second `network` (the spill takes only what the lock holds: shut the upper paddle first; the lake intake resets) | **fight**: eels under the boat, open only as they rise (punt pole) |
| 8 | *The old shafts* | an older site below the town: three turning relief stones (wave, tower, key) ordered by a carving | **puzzle**: a blind guardian that hears every step — a pebble down a side shaft turns its head |
| 9 | *The echo halls* | three mirrors carry lake light to a crystal; lit, the council session replays (P2 topics) and gives the motive (the town's charter held the valley's water rights) | **fight**: the council's warden-shade, with the crystal lens |
| 10 | *The wall of names* | a charcoal rubbing of the chiselled seat shows the compass rose of the Surveyors' Guild: the First Councillor was Tobias Venn, founder of the player's own guild | — |
| 11 | *The heart of the dam* | the lens lights the counterweight chamber; weights with one, two, three notches balance a load of three | **fight**: the dam's guardian in two phases (two duels in one scene: stone shell with the gaff, core with the lens) |
| 12 | *The decision* | Venn's echo by the great sluice; close it (the lake comes home, the archive sleeps) or keep it open (the archive's heart stays readable, the low meadows flood each spring); the town's charter leaves with the player either way | — |
| 13 | *Epilogue* | the village at dawn, changed by the choice; the charter goes to the keepers (why they kept the gate). **Extension point**: the guild's letter calls the apprentice to another valley; a later chapter continues from either ending (`restored-end`, `opened-end`) with a content migration, as every chapter so far | — |

### 10.4 Encounters and fights (P1)

- **Puzzle encounters** use what exists (flags, rules, mechanisms): an enemy's pattern is observable, and passing it is a puzzle with a reset, never a reflex test.
- **Fights** are a mechanism kind **`duel`** (engine): a foe with health, the player's stamina and a *cycle of telegraphed intents* (e.g. "it crouches to spring" → a heavy blow next). Each turn the player picks a move (strike with a held weapon, block, dodge, use an item); the move and the foe's current intent resolve deterministically (no dice), then the foe's next intent is shown. Health and stamina are flags. Winning is reading the cycle and planning; losing restarts the fight from its start (no death, nothing lost). The checker explores fights like every mechanism (bounded integers), and the interpreter resolves turns independently.
- **Balance rule (no button-mashing):** striking every turn must lose. A foe is open only on some intents (the others `guard`), and its hits over one cycle must exceed what the player can take before the foe falls to strikes alone. Each adventure pins this with a test, and the checker's shortest solution shows there is no shortcut past the intended number of cycles (found in A6: the first draft of the silt hound fell to three strikes in a row).

## 12. Intellectual-property guardrails

Deliberately avoided because they are characteristic of the references: masks or mask fragments as quest structure; a lone knight or kingdom-saving hero; townsfolk turned to stone; restoring a sun or a sun temple; a realm of the dead modelled on the reference's world; named realms/dimensions; armour or power suits granting time powers; an authoritarian alternate-history regime or occupied city; shooting or combat framing; any names, items, creatures or level layouts from either game. Each content PR is checked against this list; no reference title appears in shipped text.

---

## 13. Open points (none blocks E0–E3)

| # | Point | Options | Recommendation |
|---|---|---|---|
| O1 | Historical Earth location in B | — | **decided 2026-11-23**: harbour town and Bronze-Age site, physical cause and effect (§ 0) |
| O2 | "Time runs" inside rooms | — | **decided 2026-11-23**: real time allowed in short, restartable rooms (§ 9.3) |
| O3 | Final titles | after premise lock-in and name check | B **decided 2026-12-08**: *Against the Stream of Time* (§ 0); A before it leaves "preview" |

---

## 14. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Text volume (~24 k words × 16 locales) dominates effort; AI translation of narrative can read flat | word cap test, writing rules (§ 4.3), glossary, chapter-wise translation, native review listed in the ROADMAP |
| Code-drawn art misses the atmosphere | owner review at A1; swappable `ArtProvider` (§ 7.2) with licence-reviewed raster art as fallback |
| Checker state explosion | abstract states (collections as sets; clues no rule reads left out of the identity), one-way chapters with normalised exits, solver verdicts for mechanisms and rooms, closed time rooms, budgets that double as complexity limits |
| Fair-but-obscure "adventure logic" | fair-clue rule, explaining refusals, deductions, three-tier hints, owner play-tests per chapter, metrics |
| Rewind perceived as undo / time rules arbitrary | eight rules on one card, marked objects only, room-local, one power introduced per chapter |
| Mobile usability with many hotspots | 640 px minimum scene width with pan, hotspot list as primary phone input, target-size check |
| Save compatibility across content updates | append-only ids, `contentVersion`, content migrations with fixtures |
| Engine API churn between A and B | B's needs designed now (§ 9), `time` reserved in state, API in ADR 0014 |
| IP proximity | § 12 checklist, name check (O3) |
