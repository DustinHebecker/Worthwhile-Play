# 0014 — Adventure engine (`@wp/adventure-engine`): declarative content, checker-proven completability

Status: Accepted (2026-11-23, with engine increment E1; proposed 2026-10-14). Design and owner decisions: [docs/design/adventures.md](../design/adventures.md).

## Context
The spec requires reusable point-and-click infrastructure (scenes, hotspots, inventory, items, dialogue, flags, puzzle state, transitions, save/load, audio, localization) for at least two substantial original adventures, the second built around time manipulation. Every game must be closable at any moment and resumable; the owner requires no death and no dead ends, proven by a content checker (Q11), and decided that the adventure workstream owns the engine and both adventures (Q8).

## Decision
- New package `packages/adventure-engine` (`@wp/adventure-engine`), depending only on `@wp/game-core` and `@wp/ui`, no third-party dependencies. Games (`adventure-a`, `temporal-adventure`) depend on it; it never imports games. **Owned by the adventure workstream** (deviation from ADR 0006's default, like ADR 0009); API changes amend this ADR.
- **Content is declarative data**: structure (ids, geometry, conditions, effects, mechanisms, time rooms) without strings, plus per-locale text chunks (ADR 0011 `preload`). Conditions and effects form a small closed language (bounded integer flags, items, clues, scenes); anything richer is a typed mechanism with its own solver.
- **Pure core API** (implemented in E1; inputs never mutated):

```ts
compile(adventure: Adventure): Compiled                     // indexes content; throws on invalid authored content
initialState(c: Compiled, seed): AdventureState             // enters the start scene
available(c, state): Action[]                               // single source of truth: view, checker, fuzzers
step(c, state, action): { state, out }                      // never throws; refusals (enum reason) leave the state unchanged
holds(cond, state): boolean · activeGoals(c, state) · visibleHotspots(c, state)
isValidAdventureState(c, value): value is AdventureState    // untrusted saves; never throws
isActionShape(value): value is Action                       // untrusted actions; never throws
canonicalJson(value) · stateHash(state)                     // FNV-1a over canonical JSON
textKeys(adventure): string[]                               // every derived text key (translation completeness)
```

  Content checker (E2, subpath `@wp/adventure-engine/check`, test-time only):

```ts
checkAdventure(adventure, { texts?, budget? }): { errors, warnings, metrics }
explore(c, budget) · canFinish(exploration) · pathTo(exploration, i)   // BFS over abstract states
moves(c, abstractState) · startState(c) · abstractOf(state) · keyOf(abstractState)  // independent interpreter
```

  View kit (E3):

```ts
defineAdventureGame({ metadata, adventure, art, content, speech? }): GameModule<AdventureState>
                                         // compile once; isValidState = isValidAdventureState; preload = content.preload
createAdventureView(context, { compiled, art, texts, speech? }): GameInstance<AdventureState>
ArtProvider { render(scene, state): SVGElement } · plainArt   // swappable art (owner decision Q1)
ADVENTURE_UI_MESSAGES · withAdventureMessages(own)            // shared interface texts, 16 locales
```

  `metadata.stateVersion` equals the adventure's `contentVersion`, so a content change that breaks saves also
  bumps the version the host uses for `migrateState`.
- **Talks and guises** (2026-12, for Adventure C, additive): a duel's move may name the intents it lands on (`moves[].on`), a duel fought with words (`talk`) counts doubts and composure instead of strength, and `Adventure.guises` names who the player is passing for (first match, shown in the scene header; text `guise.<id>.name`). The checker reports a guise that never shows.
- **Pursuits** (2026-12, for Adventure C chapter 7, additive; accepted 2026-12-23 after orchestrator review of #170): `Adventure.pursuits` declares a plan of places and ways; the effect `{ pursue, to }` puts the player at a place, then the follower goes one way along the shortest route unless near enough (`keeps`), with ties going to the place listed first. Both positions are ordinary flags, so saves, conditions and the state budget need nothing new. `compile` refuses plans that are not connected or whose flags do not fit; a step shows the matching `examine` line of the follower's hotspot, so the chase is playable without the picture; the checker's interpreter takes the step independently (property-tested against the engine on random plans).
- **Whole pictures** (2026-12, for Adventure C, additive; accepted 2026-12-23 after orchestrator review of #171): `Scene.whole` marks a scene in which everything has to be seen at once (a street plan, a table that is laid). On a narrow screen it is drawn like a time room: as narrow as its places allow (44 px targets) instead of at least 640 px, with a place's actions as a sheet below the picture. Presentation only: saves, rules and the checker do not know it; scenes without it, and so Adventures A and B, are unchanged.
- **State** is plain JSON of logical state (ids only, bounded arrays), saved after every action; content ids are append-only, with `contentVersion` and pure content migrations.
- **Content checker** (test-time only) with its own minimal interpreter: completable, no dead ends from any reachable state, coverage, fair clues, hint correctness, translation completeness, hit-area sizes, state-space budgets.
- **Time (Adventure B)**: no running global time; eras change only through story beats; short time manipulations (hold, slow, hasten, rewind) happen in closed, resettable *time rooms*. Rewind uses per-object memories of the last 24 states and is not a generic undo.
- **Running time in time rooms** (amended 2026-12-22, owner decision P3; until then beats advanced only through player actions): inside a room time runs in integer ticks (four to a beat), fed by a clock in the view as ordinary `tick` actions; powers act at once, cost no time and last until released (rewind included), only moves of the hands take a beat. The state stays plain integers, so saves, determinism and the checker are unaffected in kind: the checker walks beat by beat, which proves every room solvable without reaction speed. Time stands still on entry, can be paused, stepped and slowed, and Reset room is always available. API: `tick`, `wait { beats }`, `power { power, obj }`, `RoomRun { ticks, busy, history: state indexes }`, `TimeRoom.beatMs`, `TimeObject.scalable: boolean | 'slow' | 'hasten'`; removed: `TimeRoom.realtime`, `power.k`. The view blends the pictures of neighbouring states (`view/motion.ts`); art providers stay state-based.
- **Art** is resolved through a swappable `ArtProvider`; hotspot geometry and all logic live in the structure, so replacing code-drawn SVG with other art touches no logic or saves.

## Consequences
+ Both adventures share one tested core; completability and fairness are proven per content change, so "close at any time" can never strand a player.
+ Texts load per locale; saves survive language switches and content updates.
− Content authors work within a constrained data language; unusual puzzles need a new mechanism kind (with solver) in the engine.
− The checker adds CI time; state-space budgets constrain puzzle complexity (intended).
