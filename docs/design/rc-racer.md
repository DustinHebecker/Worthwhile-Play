# RC-Racer — design

Status: R0–R8 merged (#168, #169, #172–#175, #177), public as a preview (owner, 2026-12-23); R9–R11 in review. Package `packages/games/rc-racer`, game id `rc-racer`.
Decision record: `docs/adr/0022-rc-racing.md` (Accepted).

## 0. Owner decisions so far (quoted)

- 2026-12-23, idea: "Dieser soll ein 3D Rennspiel erstellen. Idee, kleine ferngesteuerte Autos die in verschiedenen Umgebungen für rennen gefahren werden (Garten, Baustelle, Kinderzimmer, Straße, Dachboden, Feld, Bad, Fabrik, etc.) es sind verschiedene Autos zur Auswahl mit jeweils leicht anderem Fahrverhalten."
- 2026-12-23: "Grafik selbst erzeugt keine externen Grafiken. Name RC-Racer. Es gibt rennen mit Booster im Mario cart style (schneller, springen, öl, Rakete, etc) mit etwas mehr Realismus als Mario Kart. Autos können modifiziert werden. Verschiedene Perspektiven möglich."

Transcript events (this session, for verification): idea — the orchestrator's brief; graphics/name/boosters/mods/
perspectives — `d2154e62-17d3-8faa-8401-cc86518e3daf` (07:04:33Z); R0 answers — `8bcf0567-aa39-4abb-8f42-fbb0ef2504d0`
(07:11:41Z); "Du musst nicht jede Kleinigkeit nachfragen. Versuche möglichst autonom zu arbeiten" —
`9df56d6c-88ff-8f60-8f88-83fc5698c29f` (07:12:38Z).

- 2026-12-23, answers to the R0 questions: name "RC-Racer behalten"; booster pickups "Beides als Einstellung" (fixed
  visible pads as the default, seeded random with equal odds selectable); after R2 "Booster zuerst"; first environment
  "Kinderzimmer".

Name check (web search, not a trademark search): no registration found for "RC Racer", but it is the name of a Disney
roller coaster in Toy Story Land (Paris, Hong Kong) and of the app *Nikko RC Racer*. The term is descriptive; risk is
confusion rather than infringement. A DPMA/EUIPO search before a wider launch is advisable. Genre references
(Micro Machines, Re-Volt, Mario Kart) are used only for the general idea: no names, tracks, car designs, item names or
looks, art, sounds, UI or layouts are copied.

## 1. Concept and scope

Toy-scale remote-controlled cars race through everyday places. Every environment is data (track, surfaces, obstacles,
landmark props), not code. Several cars with slightly different handling, cars can be modified (tuning parts that trade
one property against another), boosters on the track in race mode, several camera perspectives. Everything that ships is
available from the start: no currency, no unlocks, no grind, no rewards outside a race. A race ends with results and
"Another race" / "Change settings"; nothing auto-starts.

Honest wording: "active leisure; practice of spatial planning and reaction". No claims about brain training.

## 2. Vehicle model (`src/physics.ts`, pure)

Planar rigid body per car: position (x, y) in metres, heading `h`, world velocity (vx, vy), yaw rate `w`. A later
increment adds a vertical component (`z`, `vz`) for jumps and ramps; the car is airborne while `z > 0` (no steering,
no grip, gravity 9.81 m/s², landing at z = 0).

Each fixed tick (60 Hz, `DT = 1/60 s`):

1. Split velocity into forward `vf` and sideways `vl` parts (heading frame).
2. Throttle: `vf += accel · throttle · max(0, 1 − vf/top) · dt` — top speed is reached asymptotically and is the real
   top speed (rolling resistance applies only while coasting).
3. Brake: decelerates to zero, then reverses slowly (≤ 35 % of top speed). Throttle while rolling backwards brakes first.
4. Grip: `vl −= vl · min(1, grip · surfaceGrip · dt)`; low grip slides (drift), high grip follows the nose.
5. Steering: a target yaw rate `−steer · steerRate · authority`, with authority 0 at standstill (no turning on the spot),
   full at `turnSpeed`, reduced towards top speed (`highSpeedSteer`), mirrored when reversing. The yaw rate follows the
   target with `steerResponse` (1/s).
6. Movement with collisions: sub-steps so one sub-step moves at most ¼ of the car radius; after each sub-step the car
   circle is pushed out of any wall segment and the normal velocity is reflected (restitution 0.25, tangential friction
   0.85). Because a car can never move more than ¼ radius between checks, it cannot tunnel through a wall at any speed
   (property-tested up to 40 m/s, 5× top speed).

Car–car contact (R2): circle–circle push-apart with a symmetric impulse; same sub-steps.

**Determinism.** Fixed timestep, no `Math.random()`, inputs per tick. `Math.cos/sin/atan2` are implementation-defined
across engines, so a save is exact on the same browser and plausible elsewhere — fine for saves. Ghost/replay sharing
across devices is not planned; if it ever is, the model would need own polynomial trig or fixed-point.

## 3. Cars and modifications (`src/cars.ts`)

Base cars (all available from the start; colour is never the only distinction — each has its own silhouette):

| Car (working id) | Character | Top speed | Accel | Grip | Steer | Shape cue |
|---|---|---|---|---|---|---|
| buggy | all-rounder | 7.0 m/s | 9 | 9.6 | 3.6 | roll bar, open cockpit |
| racer | fast, slides | 7.6 | 8.5 | 9.0 | 3.9 | flat body, rear wing |
| truck | nimble, grips | 6.0 | 9.8 | 10.8 | 3.8 | big wheels, tall body |

(Values since R2: retuned so the reference driver's best laps on the kids' room track are 6.23 / 6.47 / 6.55 s —
truck / buggy / racer, −3 % … +2 % of the mean; `balance.slow.test.ts` now enforces ±5 %.)

Balance target: lap times of all cars within about ±5 % on every shipped track with the reference driver (a slow test).
Spike measurement on the test loop: 6.7 / 7.3 / 7.8 s (truck / buggy / racer), ±8 %. Kids' room track (R1): best laps
6.1 / 6.6 / 7.0 s, ±7 %; `balance.slow.test.ts` guards ±12 % until the cars are tuned against computer opponents (R2).

**Modifications (owner: "Autos können modifiziert werden").** Parts are side-grades, not upgrades: each slot offers
2–3 options that trade one property for another, so no setup is strictly best. Product rules (orchestrator): every part
is available from the start; no currency, no unlocking, no grind, no collecting; each part is a setting with its
trade-off explained in words (e.g. tyres: grip vs. speed).

| Slot | Options (draft) | Effect |
|---|---|---|
| Tyres | road / all-terrain / spikes | grip on smooth floors vs. grass, gravel, carpet; small top-speed cost off-road tyres |
| Motor | torque / balanced / high-rev | accel ↔ top speed |
| Battery | light / large | weight (accel, jump distance) ↔ booster duration |
| Suspension | low / high | high-speed stability ↔ bumps, ramps and landings |
| Body shell | per car, colours and patterns | look only |

The effective spec is `base ⊕ mods`, every parameter clamped to a documented range; a property test checks that every
combination stays drivable (completes a lap with the reference driver) and within ±10 % lap time of the base car.
Setups are per-device preferences (not game state); the race state stores the effective setup so a save is
self-contained. As built (§21): settings on the host's start screen (ADR 0017), three of the parts above.

## 4. Tracks and environments as data (`src/track.ts`, `src/tracks/`)

```ts
interface TrackDef {
  id: string;                 // e.g. 'kids-room-1'
  points: [number, number][]; // closed centreline control points, metres, driving order
  width: number;              // wall to wall, m
  gates: number;              // checkpoint gates per lap, gate 0 = start/finish
  // later: surfaces (ranges of the centreline or polygons: carpet, tiles, grass, gravel, puddle),
  //        obstacles (static circles/boxes on the road), ramps (z profile along a range), booster pads,
  //        open sections (no wall: boundary = environment edge), props (render-only landmark list)
}
```

`compileTrack` turns it into: centreline samples (Catmull-Rom, pure arithmetic — identical on every engine), tangents,
left/right wall polylines, wall segments, gate segments and the start pose. Validation tests run over every shipped
track: no corner tighter than 0.75 × width (offset walls cannot fold), no wall point closer than ½ width to any part of
the centreline (no other part of the track runs through a wall), the reference driver completes laps with every car.

**Building a track.** Hand-placed control points rarely pass the validation. Tracks are built from straights and arcs
(radius ≥ 1.25 m, a short straight between two arcs that bend opposite ways), the two remaining straights solved for
closure, the result resampled every 0.4 m into control points (a small script, kept outside the repository; the
coordinates are data in `src/environments/`). This guarantees the validation by construction.

Environment = track(s) + surface palette + landmark props (procedural low-poly in code: a bed, building blocks, a rug,
a cushion fort in the kids' room; flower pots, a hose and a watering can in the garden; pallets, a cable drum and a
wheelbarrow on the building site; …) + one twist (carpet vs. tiles, puddles, gravel, ramps, conveyor belts in the
factory). Scale is real: a 1:10 RC car is ~0.35 m long, a room is 4–6 m.

Surfaces (data): `{ grip, drag, speed }` multipliers (spike: one default surface).

## 5. Race rules (`src/rules.ts`, pure)

- Phases: `ready` → (player presses start) `countdown` (3 s of simulation ticks, not a timer) → `running` → `finished`.
- Gates must be passed in order; a gate counts only when the car's motion crosses it in the driving direction
  (`crossesForward`). Crossing gate 0 with all other gates passed completes a lap. Reversing over the line and back
  does not count (tested).
- Modes: time trial (R1), race against computer cars with laps and positions (R2). Laps 3 / 5 / 8 (default 5; a kids'
  room lap takes 6–7 s).
- A safety cap of 60 minutes ends a race that nobody finishes.
- **Race mode (R2)**: 1–3 computer cars. Starting grid in two columns behind the line, rows 0.55 m apart; the player
  starts in the middle of the field (slot ⌊n/2⌋) — neither pole nor last. Standings: finished cars by finishing tick,
  then the rest by progress (laps × gates + gates this lap + fraction to the next gate). **The race ends when the
  player crosses the line after the last lap**: places are taken from the standings at that moment, so nobody waits
  for computer cars. Computer cars that finish earlier roll on calmly (they stop counting laps).

## 6. Boosters (owner: "Booster im Mario cart style … mit etwas mehr Realismus")

Physical, not cartoon: every effect acts through the vehicle model, nothing teleports or shrinks cars.

| Booster (working name) | Effect |
|---|---|
| Turbo | 1.5 s of extra thrust up to 130 % top speed; grip unchanged, so corners get harder |
| Spring | a hop (~0.25 m high): clears oil, small obstacles; no steering in the air, landing straight |
| Oil | a slick dropped behind: grip × 0.2 for cars crossing it, for about 1 s |
| Rocket | flies straight ahead along the car's heading, bounces off walls once, hits the first car in its path: that car spins (yaw impulse) and loses most speed; no homing |
| Spikes, bumper, fan, tape | added in R18, see §31 |

Product rules (orchestrator, 2026-12-23, binding for this design):
- **What you see is what you get.** Boosters are visible, fixed pads or pickups with a known, shown effect. No item box
  with hidden contents, no roulette: that would be a variable-ratio reward, which the product rules exclude.
- Same rules for the player and the computer drivers; no item reward outside the race; no catch-up luck.
- No opponent attacks that frustrate through chance. The rocket (asked for by the owner) is deterministic and visible:
  it flies straight from a pad's known position, can be seen and dodged, and obeys the same physics for everyone.
- Nothing looks like or is named after Mario Kart (no mushrooms, shells, bananas; own names and shapes).
- **Random pickups (owner Q2 "Beides als Einstellung"; orchestrator decision 2026-12-23, 08:10Z, after verifying the
  owner event; amended 2026-12-24, see §31):** allowed as a race setting under these conditions — since R18 it is the default,
  "fixed visible pads" stays a setting;
  the draw comes from the race seed (rng state in the race state); equal odds for every position and gap, the same
  rules for player and computer drivers; the drawn booster is shown and named at once; no roulette animation that
  builds suspense around the draw; no meta reward (nothing is collected or unlocked). This is game chance like dice or
  dealing cards, not a variable-ratio reward loop.
- Boosters are off in time trial and can be switched off for plain races.

## 7. AI drivers (`src/ai.ts`, pure)

Pure pursuit towards a look-ahead point on the centreline plus a speed target from the upcoming curvature
(`v = √(a_lat / κ)`, a_lat scaled by the car's grip). Deterministic, sees only what a player sees, obeys the same physics
and inputs. Each computer driver has its own line, a sideways offset of up to ±0.15 m drawn from the race seed, and a
car model drawn from the seed. Difficulty (R2) changes only pace (fraction of the car's top speed on straights) and
corner speed (fraction of the grip-limited speed):

| Difficulty (label en/de) | pace | corner speed |
|---|---|---|
| easy (Relaxed / Gemütlich) | 0.75 | 0.65 |
| medium (Steady / Solide) | 0.85 | 0.76 |
| hard (Quick / Flott) | 1.00 | 1.05 |

Reference driver (balance tests): 0.95 / 0.90. Measured solo best laps (buggy): 7.05 / 6.73 / 6.25 s. **No catch-up**:
computer cars never get extra grip, speed or luck when they or the player trail. Car-to-car contact is a circle impulse
with equal masses and restitution 0.3 inside the shared sub-steps (no tunnelling between cars, property-tested).

## 8. Camera, rendering, perspectives (`src/render3d.ts`)

three.js r188 (MIT), WebGL2. Procedural low-poly geometry and flat Lambert materials, no textures, models, fonts or
HDRIs. Rendering interpolates the car pose between the previous and current tick (`alpha = acc / DT`).

Perspectives (owner: "Verschiedene Perspektiven möglich"), switchable during the race (key `C`, a button), remembered
per device:

1. **Chase** — behind and above the car (default).
2. **High chase** — farther and higher; also the reduced-motion default.
3. **Overhead** — top-down, rotates with the car or north-up (setting); easiest to read on small screens.
4. **On-board** — bumper camera at toy height, the world looks huge.
5. **Driver's stand** — a fixed point beside the track, the camera turns to follow the car, like holding a real remote
   control. Steering stays car-relative (left = car's left); an optional "screen-relative steering" assist can come later.

Reduced motion: no speed-dependent field of view, no camera shake, slower camera follow, high chase as default (a calm
camera is the default with reduced motion — orchestrator rule).
Portrait screens use a higher camera so the road fills the view.

## 9. Controls and assists

- Keyboard: arrows / WASD (steer, throttle, brake/reverse), Space = booster, C = camera, P / Esc = pause.
- Touch: steering pad (left/right, ≥ 44 px, thumb zone) on one side, throttle and brake on the other; sides swap in
  RTL and by setting; booster button. Gamepad optional (later).
- Assists (settings): auto-throttle (the car accelerates by itself, the player steers and brakes), steering assist
  (nudges towards the racing line), brake assist (brakes before walls), race speed (75 / 100 %).

## 10. Save and resume

Race state is plain JSON (`RaceState`, version 2 since R2): version, seed, track, laps, mode, difficulty, phase,
countdown, tick, auto-throttle and `cars` (car 0 = the player): model, body (position, heading, velocity, yaw rate),
gate and lap progress, lap end ticks, line offset. Computer drivers need no further state (their input is a pure
function of the race state). Later: boosters held, items on the track, rng state. `migrateState` turns an R1 save
(version 1, one `player`) into a version-2 time trial. Saved on pause, on host pause / hidden page, at every gate and lap, and throttled (≥ 2 s)
while driving. `restore` never changes the state; a restored race starts paused with a "ready — continue" overlay.
`isValidState` checks types, ranges, phase/countdown consistency, track bounds, laps vs. lap ends and never throws.

## 11. Performance budget

- Target: 60 fps on a Pixel 7-class phone at quality "auto"; simulation ≤ 1 ms per tick for 6 cars.
- Quality settings: resolution scale (0.6 / 1.0 of device pixels, DPR capped at 2), shadows on/off.
- **Phone default (orchestrator: SwiftShader numbers are not representative):** "automatic" starts with the light preset
  (0.6 resolution, no shadows) on touch devices and with the high preset elsewhere; slow first seconds drop to light.
  A measurement on a real phone GPU is still open: this container has no GPU; to be done on the preview deployment.
- Rendering pauses when the page is hidden or the game is paused; the simulation never depends on frame rate.
- **Spike measurement (headless Chromium, SwiftShader software rendering — not a GPU, so absolute numbers are a lower
  bound):** desktop 1280×720 full quality 19 fps; Pixel 7 emulation full quality (DPR 2, shadows) 11 fps; Pixel 7
  emulation low quality (0.6 resolution, no shadows) **48 fps with the CPU throttled 4×**. The simulation held 60 ticks/s
  in every run; CPU time to submit a frame ≈ 0.5–1 ms. Real-GPU measurements on a phone are still needed.
- Bundle: three.js + spike code ≈ **554 kB minified / 139 kB gzip**, only in the game's lazy chunk. Precached by the PWA
  like every game (offline).

## 12. Test strategy

- Physics: acceleration to (not beyond) top speed, braking then reversing, no turning at standstill, steering sign
  forward/reverse, grip ranking, non-finite input ignored, heading bounded; walls: push-out, reflection, sub-step bound
  (property), no tunnelling at any speed and angle (property), random driving inside a box (property).
- Rules: countdown flow, laps with the reference driver for every car, gate order (no skipping), determinism (property),
  validity and staying on the track under random input (property), `isValidState` junk table.
- Tracks: validation over every shipped track (§4).
- `runGameContract`, a jsdom view test (DOM, controls, live region; WebGL mocked), e2e with `expectResumeAfterReload`
  (WebGL via SwiftShader in headless Chromium) plus a check that the restored lap/gate counters match.
- Slow tests (`*.slow.test.ts`): balance (lap-time spread), modification combinations, AI strength.

## 13. Increments

- **R0** (this): design, ADR draft, spike (one car, test track, renderer, measurements).
- **R1** (done, see §15): Kids' room environment with one track, time trial, 3 cars, chase/high/overhead cameras,
  keyboard + touch, pause/save/resume, contract test and e2e, en + de as a preview.
- **R2** (done, see §16): computer opponents, race mode with positions, car–car contact.
- **R3** (done, see §17): boosters (fixed pads by default, fair random draw as an option), jumps (z axis).
- **R4** (done, see §18): garden and bathroom, five new surfaces, track choice. Order after R3 (orchestrator,
  2026-12-23): environments before modifications, languages before leaving the preview.
- **R5** (done, see §19): building site, street and attic; ramps and narrowings as track data.
- **R6** (done, see §20): field and factory; conveyor belts. All eight places of the owner's first message exist now.
- **R7** (done, see §21): garage with tyres, gearing and weight.
- **R9** (see §23): full screen, touch driving. **R10** (see §24): tyres. **R11** (see §25): graphics.
- **R8** (done, see §22): all 16 languages; letter keys on every keyboard layout.
- **Before leaving the preview**: frame rate on real phones; a native reader's look at the translations.
- **Later, optional**: on-board and driver's-stand cameras; suspension and body colours (§3).

## 14. Owner answers (2026-12-23)

- Q1 name: keep "RC-Racer".
- Q2 booster pickups: both, as a race setting — fixed visible pads (default; each pad always gives its shown booster) or
  a seeded random pick with equal odds for every position (no catch-up); conditions in §6 (orchestrator decision).
- Q3 order: boosters (R3) before modifications (R4).
- Q4 first environment: kids' room.

## 15. R1 as built (2026-12-23)

- **Environment as data** (`src/environments/`): area, colours, tracks, props. Kids' room: 9.4 × 6.4 m playroom, parquet,
  a rug (carpet patch over the chicane), bed, bookshelf, toy box, building blocks, balls, a toy drum. Room walls are
  single planes facing inwards, so a camera behind the car outside the room is never blocked. Tests: tracks inside the
  area, every prop off the road and its barrier, props inside the area, surfaces have colours.
- **Surfaces**: `floor` (reference) and `carpet` (speed × 0.82, drag 1.4/s, grip × 1.1); the HUD says "Carpet: slower"
  while on it (text, not only the colour of the rug).
- **Start screen** (ADR 0017): car (radio, with a one-line character), laps 3/5/8, auto-throttle. `settingsOf` returns
  all three; "Another race" repeats them. Start on the start screen goes straight to the countdown (`begin`).
- **In-game display options** (device preferences, not state): view (behind / high / from above; C or the button;
  reduced motion defaults to high) and graphics (automatic / high / light; automatic starts light on touch devices and
  drops to light elsewhere when the first two seconds of driving average under ~45 fps).
- **Loop**: rAF with an accumulator, at most 0.1 s per frame (a stalled tab never fast-forwards), stops when paused,
  finished, hidden or without WebGL. Saves: Start, every gate, every 2 s of driving, pause, finish.
- **Pause**: P / Esc / the button / host pause / hidden page. Resume only by the player (Continue, P, Enter on the stage);
  host `resume()` never restarts the race. A restored running race shows "Your race was saved here".
- **Finish**: results panel with total time and the lap list (best lap marked with ★ and the word "best"), polite
  announcements for start, every lap, final lap and finish; `finished({ outcome: 'completed', stats: { timeMs, bestLapMs } })`
  once, not again after restoring a finished race.
- **Touch**: steering ◀ ▶ on the inline-start side (arrows keep their physical order in RTL), ▲ ▼ on the inline-end side,
  64 px (48 px with a fine pointer), pointer capture so a thumb sliding off still releases cleanly.
- **No WebGL**: a translated message instead of the stage; nothing crashes (jsdom contract tests run this path).
- **Bundle**: game chunk 572 kB / 144 kB gzip, lazily loaded; the shell does not contain three.js.
- **Tests**: 60 unit/property/view/contract tests + 1 slow balance test; e2e (desktop + Pixel 7): resume after reload
  while paused mid-race, WebGL renders, auto-throttle drives, hidden page pauses.

## 16. R2 as built (2026-12-23)

- **Start screen**: mode (race / time trial), computer cars 1–3 and their skill (shown only for races), car, laps,
  auto-throttle; `settingsOf` returns what applies. Default: a race against 3 computer cars, skill "Steady".
- **Start/finish line moved** 1.6 m into the long straight (the control-point list starts there), so the grid has a
  straight run-up; the track itself is unchanged.
- **HUD**: "Position 2/4" as text; lap announcements add the position. **Results**: "Place 2 of 4" and the standings
  ("You (Buggy) — 0:31.20", "Computer 2 (Racer) — still on lap 3"), plus the lap list; `finished` stats add `place` and
  `cars`.
- **Renderer**: every car drawn and interpolated; computer cars in their own colours (purple, teal, orange), told
  apart by model shape; the camera follows the player.
- **Tests**: car contact (momentum, restitution, no pass-through head-on at any speed), grid (on the road, no overlaps,
  player slot), seeded lines and models, standings and progress, the race ends with the player, random-input property
  over a 4-car race (valid, on the road, no overlaps), migration v1 → v2; slow: computer cars finish on every skill and
  quicker skills are quicker on average; e2e: a race against three
  computer cars resumes exactly after a reload.

## 17. R3 as built (2026-12-23): boosters

- **Pads as data** (`TrackDef.pads`: centreline sample, sideways offset, booster). Kids' room: three rows of three pads,
  three different boosters per row, so the line a driver takes picks the booster. A pad is a flat hexagon with the
  booster's symbol above it, built from primitives and told apart by shape: turbo = double arrow, spring = coil,
  oil = drop, rocket = rocket; a random pad shows a neutral diamond. A used pad shows only its hexagon and refills
  after 4 s.
- **Pickup**: a car on the ground without a booster that drives over a filled pad takes one (one booster at a time).
  Fixed: the shown booster. Random (opt-in race setting): one of the four with equal odds, drawn from the race's
  PRNG (state `rng`), named at once in the HUD and the live region; no roulette animation, nothing collected.
- **Use**: Space or the ✦ button (shown in races with boosters; its label names the held booster).
- **Effects through the vehicle model** (`boosters.ts`): turbo — 1.5 s of +7 m/s² thrust up to 130 % top speed, the
  same grip (corners get harder); spring — upward speed 2.2 m/s (apex ≈ 0.25 m, ≈ 0.45 s in the air), no steering or
  grip in the air, flies over oil and other cars; oil — a 0.22 m puddle dropped behind, lasting 20 s; crossing it
  leaves 1 s at 20 % grip; rocket — 10 m/s plus the car's speed, straight from the car's centre (so a car with its nose
  against a barrier never puts it behind the wall), bounces off one wall and breaks at the next,
  1.5 s at most, never hits its own car in the first 20 ticks; a hit car spins for 0.75 s and keeps 30 % of its speed.
  Rockets are sub-stepped (no tunnelling, property-tested).
- **Computer drivers** (`wantsBoost`): turbo when the next 2 m are nearly straight; spring just before oil; oil when a
  car is within 2.5 m behind; rocket when a car is 0.3–6 m ahead within ±12°. Same pads, same rules.
- **Race setting** "Boosters": fixed pads (default) / random / off; time trials have none.
- **State version 3**: per car `boost` (held, turbo, z, vz, slick, spin); race `pickups`, `pads` (refill ticks),
  `oil`, `rockets`, `rng`. `migrateState` from version 2 adds boosters-off fields (the race continues exactly as it
  was), from version 1 as before (R1 layout).
  `metadata.stateVersion` must rise with `STATE_VERSION`: the host only migrates when it does (`test/saves.test.ts` loads
  saves of every version through the host's own `interpretSave`).
- **Tests**: effects, the jump arc, use rules, rocket flight/bounce/expiry/no tunnelling, hits and immunity, oil,
  pads on the road, pickup and refill, a fair and reproducible random draw (400 seeds, every car index), boosters off
  in time trials, spring over oil, a rocket hit in a race, computer decisions, a full 4-car race with boosters stays
  valid (property), migration v2 → v3 and junk booster fields. e2e (held back until the registration): a pad gives a
  booster, Space uses it, the race resumes exactly.

## 18. R4 as built (2026-12-23): garden and bathroom

- **Surfaces** (`SURFACES`): floor (reference), carpet (slower, a little more grip), grass (speed × 0.8, drag 1.8,
  grip × 0.85), gravel (grip × 0.65: slides), tiles (grip × 0.72, full speed: fast but slippery), water — a puddle
  (grip × 0.4, speed × 0.72). The HUD names every surface but the plain floor, with how it drives ("Gravel: slides").
- **Garden** (open air, 10.5 × 10.2 m): lawn as the base surface, a paved patio along the start straight (fast), a gravel
  path over the right-hand bends; flower bed and flowers, pots, a tree, watering can, hose reel, fence, ball, bucket;
  wooden track border. The ground reaches far beyond the area, so the horizon is soft.
- **Bathroom** (7.0 × 5.9 m, track width 0.9 m): tiles as the base surface, a bath mat over the chicane (grips), two
  puddles; bathtub, toilet, towels, bottles, rubber ducks.
- **Track choice** on the start screen (radio: kids' room / garden / bathroom); `settingsOf` returns it (not for saves
  on the hidden R1 layout).
- **Computer drivers** scale their corner speed with the ground's grip too. Difficulty values widened (medium
  0.85 / 0.76, hard 1.00 / 1.05): in traffic, cars of one skill hold each other up, so the in-race spread is about 5 %
  (solo laps about 10 %); the slow test checks the order on every track.
- **Tests**: surfaces drive as described; every environment has a twist (a surface other than the floor) and ≥ 6 pads on
  the road; a straight run-up behind every start line; props off the road and inside the area for all environments;
  balance ±5 % and difficulty order on every track (slow); view: track choice and surface names; e2e: the bathroom
  resumes exactly and names its tiles.

## 19. R5 as built (2026-12-23): building site, street, attic

Owner: "mach weiter mit den nächsten Umgebungen". Each place adds something beyond its surface.

- **Building site** (open air, 10.4 × 10.2 m, road 1.1 m): sand as the base (speed × 0.7, the slowest surface), plywood on
  the start straight and around the ramp (fast), gravel in the inner bend; a **ramp** on the long left straight. Pallet
  with bricks, pipes, cable drum, digger, mixer, cones, a heap of sand.
- **Street** (open air, 10.8 × 11.2 m, road 1.2 m): asphalt, wet leaves on the far side (grip × 0.55), a puddle, and three
  **narrowings** made of kerb stones. What stands beside it is full size: a parked car, a house front, a lamp post, bins.
- **Attic** (7.2 × 8.6 m, road 1.0 m): floorboards, dust in two bends (grip × 0.75), two **beams** that narrow the far
  straight one after the other. Trunk, boxes, rolled carpet, lamp, picture frame, chair. A first layout with bends of
  1.15 m radius had every car scraping along the barrier and favoured the truck by 8 %; the shipped one has bends of at
  least 1.35 m and longer straights (−3 % … +3 %).
- **Narrowings** (`TrackDef.narrows`): blocks that reach from one barrier into the road, tapered at 45° so a car slides
  along them; they are ordinary wall faces, so cars and rockets collide with them as with any barrier. They leave the
  widest car on the outermost computer line room to pass (tested).
- **Ramps** (`TrackDef.ramps`): across the whole road. A car on the ground that crosses the top edge in the driving
  direction at 1.5 m/s or more takes off at 26 % of its speed (at most the spring's 2.2 m/s) and flies by the rules of
  the spring: no steering, over oil and other cars. At least 2.5 m without a bend follow every ramp (tested).
- **Drawing**: the ground lies 6 mm lower now. On open-air tracks the road, one millimetre above a very large ground, was
  hidden at some angles (it showed where road and ground differ in colour).
- **No new state**: a jump uses the height the spring already had, so the save format stays at version 3.
- **Standings on the grid**: before the first crossing, cars rank by their distance to the line. Until now the display
  said "Position 1/4" during the countdown although two cars stood in front.
- **Tests**: outlines and faces of narrowings, ramp edge and slope, take-off and landing, no take-off when slow, backwards
  or in the air, no car ever inside a narrowing (property), the reference driver laps every track, whole booster races
  valid at every tick on every track (slow); e2e: a building-site race resumes exactly.

## 20. R6 as built (2026-12-23): field and factory

With these two, every place the owner named in the first message has a track (garden, building site, kids' room, street,
attic, field, bathroom, factory).

- **Field** (open air, 12.8 × 12.4 m, road 1.2 m): the longest and fastest track. A dry field path (nearly as good as a
  floor), mud in two places (grip × 0.5, speed × 0.74), two straw-bale narrowings, and a bump on the long left straight
  that works like the ramp. Maize, scarecrow, tractor, round bales.
- **Factory** (11.6 × 10.0 m, road 1.1 m): smooth concrete with two **conveyor belts**, one along the start straight
  (1.5 m/s forwards), one across the right-hand straight (1 m/s to the inside). Press, robot arm, gear wheels, barrels,
  crates, pipe, switch cabinet.
- **Conveyor belts** (`TrackDef.belts`: rectangle and velocity) are moving ground: a car on the ground drives relative to
  the belt, so grip and rolling resistance act against the belt, not the floor. Along it a car gets faster than it could
  alone (by at most the belt's speed); across it the car is pulled sideways; a car in the air is not. The arrows on the
  belt show the direction by shape and run with the race clock; with reduced motion they stand still. No new state.
- **Balance** (best laps of the reference driver, deviation from the mean): field −0.9 % … +1.0 %, factory −0.9 % … +1.9 %.
- **Tests**: a belt acts exactly inside its rectangle, speeds a car up by at most its own speed, pulls standing cars but
  not flying ones; narrowings and slopes on a slanted road; the field's bales are solid; all suites of §18/§19 run over the
  new tracks too; e2e: the factory names its belt and resumes exactly.

## 21. R7 as built (2026-12-23): garage

Owner: "Autos können modifiziert werden." Three parts with three options each, chosen on the start screen (compact
selects under the car), for races and time trials. All options are there from the start: nothing is earned, bought,
unlocked or collected.

| Part | Option | Gives | Costs |
|---|---|---|---|
| Tyres | Road | grip × 1.12 on floor, carpet, tiles | grip × 0.88, speed × 0.97 on loose ground |
| | Off-road | grip × 1.15, speed × 1.05 on loose ground (never above the floor's) | grip × 0.9 on hard ground |
| Gearing | Short | acceleration × 1.17 | top speed × 0.92 |
| | Long | top speed × 1.08 | acceleration × 0.89 |
| Weight | Light | acceleration × 1.06, steering response × 1.04 | grip × 0.92, mass 0.65: gives way in contact |
| | Heavy | grip × 1.08, mass 1.6: pushes others aside | acceleration × 0.95, steering response × 0.97 |

- **Puddles** are as slippery for all tyres. Contact now conserves momentum for unequal masses (`collideCars`).
- **Computer cars keep standard parts** (the hint says so), so the opponents a player knows stay the same.
- **Weight is a game model, not physics**: with real tyres, friction acceleration hardly depends on mass. Without the
  grip difference, "light" was quicker on every track in the time trial, so it would have been the only sensible choice.
- **Balance** (reference driver, 3-lap time trial, all 27 combinations × 3 cars × 8 tracks): −4.7 % … +7.3 % of the
  standard car's time; every changed car loses time on at least one track and every single part wins on at least one.
  The reference driver is not a person: which parts suit a player best can differ.
- **Look**: off-road tyres are larger and blocky, road tyres smooth with a bright rim, a light car has a flatter
  chassis, a heavy one steel ballast on its flanks. Gearing is not visible. The driving radius does not change.
- **State version 4**: race `mods`. Saves of versions 1–3 continue with standard parts, exactly as they were.
- **Tests**: `garage.test.ts` (trade-offs, momentum and energy as a property, parts in a race, junk values),
  `garage-*.slow.test.ts` (the balance statement above, ±10 % limit), saves of every version through the host's loading
  path; e2e: chosen parts are fitted and survive a reload.

## 22. R8 as built (2026-12-23): all 16 languages

- **Texts**: `src/locales/<locale>.ts`, one file per locale, typed against the English keys (118 each). Placeholders, key
  names and the numbers in "3 laps" and "2 cars" were compared with the English by script. The translations were written by
  the agent and **not checked by native speakers**.
- **Letter keys on every layout** (`keyOf`, on top of the shared `shortcutKey`): on Cyrillic, Arabic, Korean or Hindi layouts and with an active input method,
  WASD, P and C did nothing, because the browser reports another `key`. There the physical key counts now; on Latin
  layouts (AZERTY, QWERTZ) still the label. Shortcuts with Ctrl, Cmd or Alt are left to the browser.
- **Layout check** (Chromium, 412 and 320 px wide, all 16 locales: start screen, race, pause): nothing overflows or is cut
  off, no console errors. In Arabic the panels mirror; the steering arrows keep pointing where they steer.
- The game stays a preview (`status: 'preview'`; taken off on 2026-12-27, after the four places of R29 and R30).

## 23. R9 as built (2026-12-23): full screen and touch driving

Owner, 2026-12-23: "Die Touchscreen Steuerung ist miserable, kann man nicht widescreen, folbild machen ? … Linke Seite
Bildschirm links fahren, rechte rechts und unten bremsen. Gas kommt automatisch."

- **The picture is the control** (`src/touch.ts`): left half steers left, right half right, the bottom fifth (at least 56 px)
  brakes and, held at a standstill, reverses; throttle is automatic. The last finger steers, so changing thumbs never cancels
  out; one thumb can brake while the other steers. The five round buttons are gone; only the booster has one, above the
  right thumb. Sides are physical in every language. Marks for the zones show during the countdown and under a finger.
- **Mouse**: the same zones drive while the button is down. A driving key ends touch driving (tablet with a keyboard).
- **Steering wheel** (`steerTowards`): 0.16 s to full lock, 0.09 s back, for keys and fingers. Taps are small corrections.
- **Full screen** (`src/fullscreen.ts`): on touch devices a race fills the screen from the start; the browser's own full
  screen with landscape lock where it exists, else (iPhone) the stage covers the page and upright phones get a hint to turn.
  Upright play stays possible. The choice is remembered; button or F toggles it. In full screen the pause panel holds view,
  graphics and the way out, so the game can be left at any moment.
- **Camera follows by time, not by frame**: it lagged behind at low frame rates and was stiffer on 120 Hz displays.
- **Tests**: zones, fingers, wheel (property), view (touch, mouse, keys, full screen), e2e with two real touches on the phone
  profile. Not tested on a real phone: full screen and lock differ by browser there.
- **Start by touch** (owner after testing on a phone, 2026-12-24: "der Countdown ist viel zu kurz, man wechselt von hochkant in
  Panorama und es geht quasi sofort los"): the race fills the screen and waits with the controls shown; the countdown begins
  with a tap there. Continuing after a pause counts down three seconds, too. With a keyboard nothing changed.

## 24. R10 as built (2026-12-23): tyres

Owner, 2026-12-23: "Physik dir Reifen Reibung auch verbessern."

- **Before**: sideways speed was faded out by a rate. Braking took 0.37 s from 5 m/s on parquet and in a puddle alike.
- **Now** (`drive`): two axles. Tyres push sideways by their slip angle, most at 0.16 rad, 82 % of that when sliding
  (`tyreCurve`). Engine, brakes and cornering share one grip per axle (friction ellipse); accelerating and braking shift
  weight. Four force steps per tick. From 5 m/s a buggy now stops in 0.47 s on a floor, 0.55 s on grass, 1.15 s in water.
- **Cars**: `grip` is now m/s². Buggy: mostly rear drive. Racer: rear drive, slides most. Truck: four-wheel drive.
- **Aids**: less steering angle at speed, front wheels turn into a slide, a slip clutch leaves grip for the bend. No car spins
  round under full power on any surface (tested).
- **Barriers**: friction by pressure (Coulomb). Before, a car touching a barrier lost 15 % of its speed every tick and all but
  stuck to it. A nose that hits a barrier is turned along the track, so a bump never leaves a car facing the wrong way.
- **Automatic throttle minds the bend** (`autoPedals`, touch and the setting): it lifts with the wheel turned and drags the
  brakes a little when far too fast. It does not replace the brake: braking well is about 10 % quicker.
- **Two-thumb test driver**: only left, right or nothing, 0.2 s late, never brakes. It brings every car round every track.
- **Retuned**: cars within ±2.5 % of each other per track; hard computer drivers use 0.96 of the corner grip. Parts (replaces the
  numbers in §21): short × 1.12 / 0.95, long × 0.9 / 1.08; light grip × 0.985, acceleration × 1.08, response × 1.18; heavy
  × 1.035, × 0.83, × 0.84. All 27 combinations: −6.0 % … +7.3 %. Tyres decide by ground (±4–5 %); gearing and weight change the
  reference driver's time by about 1 % at most and are a matter of taste and contact.
- **Saves**: format unchanged (version 4). A race under way goes on with the new handling.

## 25. R11 as built (2026-12-23): graphics

Owner, 2026-12-23: "Die Grafik ist zu simplistisch, es sollte aufwendiger sein." Still everything made in code, no files.

- **Materials** (`gfx/textures.ts`, pure): 24 seamless textures from noise and patterns (parquet, lawn, asphalt, paving, gravel,
  brick, leaves …) with bumps, laid on in world size. They are factors on the environment's colours.
- **Shapes** (`gfx/batch.ts`): rounded boxes, turned shapes, clumps, bodies through cross-sections. Everything that stands still
  becomes one mesh per material, so draw calls stayed at about 80 (light) and 140 (high).
- **Cars** (`gfx/car.ts`): buggy with roll cage, driver, wing and aerial; coupé with canopy and rear wing; pick-up with light bar
  and big tyres; start numbers. Wheels roll and steer, bodies lean and dive. Fitted tyres and weight show.
- **Places**: about 40–110 props each instead of 12–33, grass and leaves on the ground, trees, houses or fields around the
  open-air tracks, windows and skirting indoors. The road stands out: worn lanes, mown stripes on the lawn, barriers in two
  colours, a banner over the start line.
- **Light**: sky or room is also what shiny things mirror; soft shadows follow the player; filmic tone mapping.
- **Traces** (`gfx/effects.ts`): tyre marks where tyres slide, ruts in soft ground, dust, spray, turbo and rocket flames.
- **Reduced motion**: no particles, no leaning, symbols and belts stand still.
- **Two levels**: high; light for touch devices (no bumps or shadows, less scenery, 0.75 of the resolution). Automatic graphics
  judges every 1.5 s from the countdown on and steps down below 45 frames per second, at last to half the resolution.
- **Size**: the game's file grew to 212 kB gzip. Triangles per frame: 80–150 thousand (light), 140–410 thousand (high).
- **Not measured**: frame rate on real phones. The container only has software rendering.
- **Tests** (`gfx.test.ts`): textures reproducible and seamless, shapes face outwards, cars stand on their wheels, props at their
  place, budgets for triangles and materials, traces; automatic graphics in `view.test.ts`.

## 26. R12 as built (2026-12-24): makeshift tracks, kids' room first

Owner after testing on a phone, 2026-12-24: the kids' room track "ist sehr schmal und kurz, und erinnert eher an eine Rennstrecke.
Ich hatte eher an eine makeshift Strecke gedacht, also passend zur Umgebung Fahrbahn Begrenzungen und Hindernisse. Z.b. für das
Kinderzimmer Rampen aus Büchern, Begrenzungen aus Büchern, Spielzeug, Kisten etc. Fahren unterm Bett übern Schreibtisch und ein
Hindernis aus nem Kuscheltier zum umfahren. Entsprechend leicht gedrosselte Geschwindigkeit. Bei den anderen Strecken entsprechend
passend zu ihrer Umgebung vergleichbares."

- **New kids' room** (`kids-room-2`): road 1.8 m wide instead of 1.0, lap 64 m instead of 20 (about 14 s instead of 5), room and
  furniture larger to match. Over a jump of books, under the bed, round a plush bear, up books onto the desk, over it and down
  the other side, twice across the rug.
- **Height** (`TrackDef.profile`): corner points (sample, metres), straight in between, the same across the road. The track never
  crosses itself seen from above, so everything else stays two-dimensional. Gravity pulls along slopes; ground that falls away
  by more than 5 cm in a tick leaves the car in the air at the height it had; a step cannot be climbed.
- **Obstacles** (`TrackDef.obstacles`): octagons with walls. Cars glance off them (`Segment.round`) instead of being turned along
  the track, which would hold them there.
- **Driving line** (`CompiledTrack.path`): computer drivers follow a smooth line that cuts corners and passes obstacles on their
  wider side. On a wide road that is 3 s a lap quicker than the centreline.
- **Pace** (`TrackDef.pace` 0.82): top speeds on this track are 18 % lower, for everyone alike. Grip and acceleration stay.
- **Looks** (`Environment.makeshift`, `gfx/makeshift.ts`): the bare floor is the road. Rows of things from a weighted list line it;
  what a car touches is still the smooth wall behind their inner faces. Pieces of tape mark the start and the direction, a string of
  pennants hangs over the line. Ramps stand on piles of books.
- **Passages** (`makeshift.covers`): what the road runs under turns to glass while it hides the car, in every view.
- **Old layout**: `kids-room-1` is `legacy` in `environments/old/`. Saves made there resume; compared with the previous version,
  races saved on all eight first tracks ran on for 25 s with identical states.
- **Triangles**: things along the road are grouped in 6 m squares, so only those in view are drawn; simple shapes in light graphics.
  Whole place about 120 thousand (light), 160 thousand (high). Not measured on a phone.
- **Tests**: `makeshift.test.ts` checks height, slopes, falling, obstacles (property), driving line and, for every makeshift place,
  width, length, headroom, slopes, room beside obstacles and rows without gaps.
- The other seven places follow in the same way.

## 27. R13 as built (2026-12-24): makeshift tracks everywhere

Owner, 2026-12-24: "Bei den anderen Strecken entsprechend passend zu ihrer Umgebung vergleichbares." The other seven places in the
way of §26. Each has something to climb or jump off, to pass under and to drive around, and a border of its own things.

| Place | Over | Under | Around | Border |
| --- | --- | --- | --- | --- |
| Garden | plank on the patio, bridge over the pond | garden table | gnome | stones, pots, logs, bricks |
| Bathroom | bath boards | wash stand | rubber duck | towels, bottles, paper rolls, sponges |
| Building site | stack of pallets, off its edge | scaffold | mortar bucket | bricks, sacks, slabs, planks, cones |
| Street | kerb, off its edge | parked car | football | boxes, kerb stones, cans, crates |
| Attic | old books, sea chest | dining table | globe | boxes, suitcases, books, baskets |
| Field | board, row of bales | hay wagon | big pumpkin | straw, logs, stones, pumpkins |
| Factory | loading ramp, off its edge, metal sheet | machine | drum | crates, drums, pipes |

- **Size**: laps of 54–71 m, road 1.7–1.9 m wide, pace 0.80–0.88. The reference driver needs 12–16 s a lap and touches nothing.
- **Special ground stays**: gravel, puddles, bath mat, sand and plywood, wet leaves, dust, mud, two conveyor belts. Kerb stones that
  narrow the road (street, attic, field) are gone with the old layouts; obstacles take their part.
- **Shared parts** (`environments/things.ts`): fences, table legs, rows, and groups of props taken from the first layouts, moved and
  scaled. Seven new shapes: bottle, paper roll, towels, flower pot, sack, suitcase, pumpkin.
- **Retuned for longer straights**: truck top speed 6.0 → 6.2 m/s; short gearing × 1.15 / 0.972, long × 0.86 / 1.028 (were
  × 1.12 / 0.95 and × 0.9 / 1.08). Before, long gearing was quicker on every track, for the truck by 2.4 % on average.
- **Old layouts**: all eight are `legacy` in `environments/old/`; saved races resume there. A truck or changed gearing in such a race
  drives with the new values.
- **Size of the file**: 233 kB gzip (was 212).

## 28. R14 as built (2026-12-24): softer to drive, a calm finish, map and booster pictures

Owner after testing on a phone, 2026-12-24, points 1–5, 8 and 10 of twelve: "Beim lenken und bremsen gleichzeitig sollte man leicht
driften und nicht stehen bleiben." "Beim berühren von Bande und Hindernissen wird das Fahrzeug stark ausgebremst, der Effekt sollte
etwas schwächer sein." "Die Steuerung/Lenkung ist sehr hart, ggf. Kann man das etwas moderieren." "Auch der Untergrund sollte einen
Effekt auf das Fahrverhalten haben." "Das Ende von rennen wirkt sehr abrupt, vll sollte das Fahrzeug langsam Computer gesteuert weiter
fahren während die Statistiken eingeblendet werden." "Während des rennen sollte man auf einer Mini map die Strecke und andere Fahrer
sehen." "Gesammelte Gimmicks sollten als Bild angezeigt werden, damit man weiß was man hat."

- **Drift** (`wantsDrift`, `DRIFT`): brake and at least 30 % steering above 1.3 m/s make a slide. The tail comes out to about 24° at
  full lock and is held there, the motor keeps the car rolling. From 5 m/s a buggy turns 110° in 0.7 s and leaves with 2.9 m/s;
  before, it stood still after 0.4 s. The brake alone stops as before. For the player only; computer drivers do not use it.
- **Barriers**: friction halved (`WALL_FRICTION` 0.35).
- **Steering**: full lock takes 0.24 s instead of 0.16 and the first part of the way gives less (`steerCurve`). The view turns into
  a bend a little later than the car. A slower wheel (0.30 s) made the two-thumb test driver bump twice as often.
- **Ground**: loose kinds hold less than before (gravel 0.55, leaves 0.46, mud 0.42, dust 0.66). New `rough`: bumps push the nose to and fro
  and rock the body, hard on gravel, not at all on floor, tiles and carpet.
- **Finish** (`cruise`): the news first, the results 1.6 s later beside the car, which the computer drives on calmly for 20 s. The
  others finish and the table follows. View only: the saved race stays as it was at the line.
- **Map** (`minimap.ts`): course, start line, the player as an arrow, the others as numbered dots. North stays up. Decoration for
  screen readers; the position is in the HUD as text.
- **Boosters** (`icons.ts`): one drawing each, in the HUD beside the name and on the button.
- **Tests**: the two-thumb driver uses the new wheel and steers out of turns a little earlier, as a person would. The garage rule
  "no choice is quicker on every track" now means noticeably quicker (more than half a per cent).

## 29. R15 as built (2026-12-24): adventure tracks, falls and roll-overs

Owner, 2026-12-24, points 9 and 11 of twelve: "Die Strecken wirken alle sehr ähnlich, ich würde mir stärkere Anpassungen an das Thema
der Strecke wünschen. Z.b. auf der Baustelle einen Bagger befahren, ggf. Ist die Schaufel eine Steilkurve und über Rampen wird auf das
Dach gesprungen. Mir fehlt hier einfach noch mehr Kreativität und abendteuer über einfache Rampen und Hindernisse hinaus." "Mir fehlt
noch die Möglichkeit umzukippen, aus Versehen die Strecke zu verlassen oder in einen Abgrund zu stürzen etc. das wäre durchaus okay,
man wird dann wieder auf die Strecke gesetzt."

| Place | The adventure | Where one can fall |
| --- | --- | --- |
| Kids' room | wooden railway on a viaduct that crosses the road, desk, leap onto the bed, down a slide as a banked bend | railway, desk edge |
| Garden | planks through the pond, greenhouse, wheelbarrow tray as a banked bend, leap over the brook, bridge through the tree | planks, brook, tree bridge |
| Bathroom | ramp of towels up to the rim of the full bath, round the wash basin as a banked bend, tunnel of a paper roll | rim, on both sides |
| Building site | up onto the digger, down its boom, round the bucket as a banked bend, leap onto the hut roof, pipe, beam over the excavation | boom, roof, beam |
| Street | through a parked car and later under it, skate bowl, leap over road works | road works |
| Attic | roof beams high above the floor, leap onto the wardrobe, down over the furniture, carpet | beams, wardrobe |
| Field | through a tractor, a brook crossed four ways, bowl of straw, hay wagon | brook, wagon |
| Factory | cat walk over a vat with a gap, sheet-metal coil as a banked bend, press, two belts, loading ramp | cat walk |

- **Tracks from drawings** (`plan.ts`): corners with radii, everything else at places named as points of the plan. The result is plain
  track data, rounded to millimetres. A radius that does not fit is an error.
- **Roads that cross** (`layered`): each car looks only at the stretch round its own next gate (`windows`), for walls, height, ground
  and position. Cars, oil and rockets on different levels do not touch.
- **Banked bends** (`banks`): the outer edge is raised. The slope pulls inwards, so the bend can be driven faster than a flat one.
- **Edges and gaps** (`open`, `pits`): without a barrier on one or both sides, or without road. Beside a level open stretch the car
  rolls on slow ground for a metre before it is lost.
- **Falls** (`mishap.ts`): fall, 0.9 s out, then the car stands on the road a little behind, with a run-up before a gap, never past the
  next gate, and rolls off again. Other cars pass through it for 1.25 s. After two falls at the same gate it is set down behind the
  gap, so nobody gets stuck. Costs about three seconds; nothing is lost otherwise.
- **Roll-overs**: a hard landing sideways or a hard knock from the side. 1.1 s on the roof, then on the wheels again.
- **Steps are walls from below**: whoever drives at a deck backwards is turned round as at a barrier. On crossing tracks, backing up
  for more than three gates counts as lost, too.
- **Computer drivers** follow the same rules and fall now and then, mostly when pushed.
- **Behind the finish line** cars keep to the road: on tracks with edges they are driven round by the easy driver.
- **Retuned**: truck top speed 6.2 → 6.35 m/s; heavy car grip × 1.045, motor × 0.9; short gearing × 1.16 / 0.975;
  road tyres × 1.13 / 0.87, off-road tyres × 0.89 / 1.15 (hard / loose ground).
- **Old layouts**: the eight of §26 and §27 are `legacy` in `environments/old/second.ts`, equal to a millimetre; saved races resume
  there. Save format unchanged (version 4, new fields optional).
- **Quicker rules**: each car is checked only against walls it can reach in this step; a tick with four cars takes 0.1–0.4 ms
  in the test container instead of up to 1.5.
- **Tests**: `mishap.test.ts` with a property over all tracks (whatever the player did, the computer gets the car on within ten
  seconds); every prop is checked against the road it stands on, passes over or lies beside.
- **Not checked**: frame rate on real phones; whether the falls are too frequent for beginners. If so, edges can get a low rail on "easy".

## 30. R17 as built (2026-12-24): start menu with pictures, own races

Owner, 2026-12-24, points 6 and 7 of twelve: "Es sollte historische Statistiken zu eigenen rennen geben." "Es sollten nicht alle
Einstellungen im Startmenü sein, sondern Unterseiten zu z.b. Fahrzeug Modifizierung und Spieleinstellungen geben. Primär sollte nur
die Streckenauswahl mit Vorschaubild und Spielmodus sein."

- **Menu in the game** (`menu.ts`): the opt-out of ADR 0017 (`setupInGame: true`, `settings: []`), agreed with the orchestrator on
  2026-12-24. First page: mode and the eight tracks as cards; "Start" and a short summary of the rest stay at the bottom edge.
  Behind buttons: car and parts; settings (opponents, drivers, boosters, laps, throttle, view, graphics, full screen); my races.
- **Plain form controls**: radio groups, so arrows choose and Enter starts; Escape or "Back" returns to the button one came from.
- **Pictures** (`preview.ts`): a small model of each place, drawn as SVG from the track and prop data of the race itself. No files. They
  appear one after the other, so the menu is there at once. Nothing of the 3D scene is built before a race starts.
- **Choices** (`setup.ts`) are remembered on the device. The menu always holds a valid race in the phase `ready`, so the save format is
  unchanged; a save in that phase opens the menu again. A running or finished race resumes as before.
- **By touch** Start fills the screen first; the race then waits for a tap, as before.
- **After a race**: "Same race again" (same choices, next seed) and "Choose a track" stand in the results, also in full screen. The
  host's "Another round" opens the menu with everything chosen, one press from the start.
- **Own races** (`stats.ts`): per track finished races, first places, best lap with its car; the latest 20 one by one. The results name
  the best lap before. Only races driven to the end count. No goals, medals or streaks. Stored on this device, can be deleted there.
- **New layouts** count as new tracks: their times cannot be compared.

## 31. R18 as built (2026-12-24): eight boosters, drawn at random

Owner, 2026-12-24, point 12 of twelve: "Ggf. Müssen die Gimmicks auch noch optimiert werden, also mit Zufalls Auswahl, mehr Optionen etc."

| New booster | Effect | Computer drivers use it |
| --- | --- | --- |
| Spikes | 5 s: grip × 1.3, loose and wet ground drives like a floor, oil does nothing | on slippery ground, before a tight bend |
| Bumper | foam ring, 10 s at most: takes one rocket, puddle or strip | when a car is within 4 m behind |
| Fan | gust: pushes cars within 1.7 m away (up to 3.5 m/s, heavy ones less), clears oil and tape | when a car is within 0.9 m |
| Tape | sticky strip behind the car: the first car to cross keeps 45 % of its speed, half top speed for 0.8 s; the strip is gone | like oil |

- **Random is the default** (orchestrator's conditions, 2026-12-24): each of the eight has the same chance, whoever drives over the pad and
  wherever it lies in the race; no help for those behind; the drawn booster is shown and named at once, without any animation around
  the draw; nothing is collected or unlocked. The pads show a neutral diamond. "Fixed pads" and "Off" stay in the settings.
- **Fixed pads** on the adventure tracks include the new four; each row still offers three different ones.
- **What acts on the car** stands in the HUD with picture and name (`effectsOf`), also when somebody else caused it.
- **HUD**: what comes and goes (held booster, effects, ground) stands beside the map; before, the map covered the name of the ground.
- **What the boosters do** is listed with their pictures in the settings.
- **Pictures and symbols**: tyre with studs, foam ring, propeller, roll of tape. Own shapes, told apart without colour.
- **Save format** unchanged: the new timers and `tape` are optional. A race saved with random boosters goes on with all eight.
- **Tests**: every effect, the fan across two levels, the fair draw (800 seeds, both cars), computer decisions, whole races with four cars
  at every tick.

## 32. R20 as built (2026-12-24): sound

Owner, 2026-12-24: "Ergänze bitte noch audio".

- **All computed** with Web Audio, like the graphics: no recordings, no library, nothing to license or download.
- **What is heard**: the player's motor (see §33) and the others' by distance and side; wheels by kind of ground; tyres sliding on hard ground; countdown, laps, finish; pick-up and use of each of the
  eight boosters; rocket hit, oil, tape, bumper; walls, cars, landings, falls, being set back, rolling over.
- **Each place** has a soft ambience: a clock, birds, drops in the bath, a far hammer, passing traffic, old beams, crickets, a press. Bathroom
  and factory echo.
- **From the states alone** (`sound.ts`, pure): `soundsBetween` compares two ticks, `frameOf` describes what lasts. Rules and saves
  know nothing of sound. `audio.ts` makes it audible.
- **Never needed**: everything that can be heard can also be seen or read.
- **Off, quiet, normal (default), loud**: in the settings, on the button under the picture and in the pause; M silences everything and
  brings it back.
  Remembered on the device.
- **Only after a press**: the audio context is made when the player starts or continues a race, never while the sound is off. A pause, a
  hidden page and the menu silence it; it is closed with the game.
- **Checked** by rendering 24 s races on all eight places in Chromium: no sample clipped, even loudness.

## 33. R21 as built (2026-12-24): a motor like an RC car's, background music

Owner after listening to a sample, 2026-12-24: "Das Motorengeräusch klingt eher noch einer Drohne als nach einen RC Auto. Bitte
nachbessern. Eine Option für Hintergrundmusik wäre auch gut."

- **Why it was a drone**: four steady low tones (50–280 Hz) of almost the same pitch, beating against each other.
- **The motor now**: plastic gear teeth meeting (165 Hz to about 2.5 kHz, rough partials), the brushed motor behind it, and above all the
  rattle of the gears, noise that follows the pitch. Everything flutters with the wheels and wavers on the uneven way.
- **Load is heard**: under power the pitch runs ahead of the car and howls, off the throttle only the gears whirr. Standing still it is
  silent, as electric cars are.
- **Four gear ratios** far enough apart that no two cars beat; the others are mostly rattle in the distance.
- **Measured** on the same race in the kids' room: share below 300 Hz 48 % → 7 %, between 1 and 4 kHz 7 % → 60 %, noise about ten times as much
  (spectral flatness 0.02 → 0.22).
- **Music** (`music.ts`, pure): composed here, nothing recorded or quoted. Each place has a style (tempo, key, chords, bass, groove); each race
  draws its own tune from its number. Two bars of groove, then parts of eight bars in the form A A B A – C A –, so it comes back and
  also leaves room.
- **Off by default**; quiet, normal, loud in the settings, on a button of its own under the picture and in the pause. It works without the sounds
  as well. Choosing it in the menu plays five seconds of the chosen place.
- **Tests**: every bar is reproducible, in key and in range (property); the tune meets the chord on strong beats; music ends with the place and
  the pause; M silences and restores both.
- **Not checked**: how it sounds to a person; only levels and spectra were measured.

## 34. R22 as built (2026-12-25): eight places that each drive differently

Owner, 2026-12-25: "Ich finde trotz individueller Strecken Themen sind die Strecken noch sehr gleichartig. … Ich möchte, dass jede Strecke
sich neu anfühlt und nicht nur eine Neuauflage einer anderen im neuen Design ist." In particular: the digger could not be recognised and
its bucket, attached to it, should be the banked bend; the tracks were cramped; the kids' room had an unexplained banked bend; the bathroom
did not look like one and could work with water; not every place needs an obstacle in another skin; the width may vary; hidden short cuts with
a higher risk.

**What was wrong**: every layout followed one recipe (constant width of 1.7–1.9 m, one bank, one gap, one thing to drive round, the same rows of
small things on both sides). New scenery on the same recipe drives the same.

| Place | Shape | Only here | Width, m | Hidden short cut and its risk |
| --- | --- | --- | --- | --- |
| Kids' room | figure of eight with a crossroads on the play carpet | two toy trains that cross four times; a mattress that throws cars up | 2.4–3.4 | under the bed: narrow, dusty, boxes |
| Garden | wide curves over a lawn, no barrier at all | sprinkler, hedgehog, hose, molehills; long grass beside the path | 2.8–4.6 | stepping stones over the pond |
| Bathroom | a round through shower, bathtub, round toilet and wash basin | running water: the tub is a gutter with a current and a whirl at its drain | 2.6–4.8 | the rim of the tub, two cars wide |
| Building site | round and under one digger | between its crawlers, then the inside of its bucket: the only banked bend of all; swinging load; container roofs | 2.2–4.4 | a girder over the excavation |
| Street | blocks, a square with steps, a half-pipe | three cars that drive their round, over the crossing and round the roundabout with the race | 2.6–4.6 | over the island, jumping its fountain |
| Attic | a snail twice round the chimney, 2.2 m up | a beam without sides, the pendulum of a clock | 1.6–2.6 | a plank that ends in mid-air |
| Field | the longest straight, then a maize maze | tractor with trailer, a leap over the ditch at full speed | 2.4–5.6 | two trodden paths with mud and roots |
| Factory | a loop with a turntable for a corner | two belts side by side, with and against; the turntable; presses in time | 2.6–4.8 | the stamping mill, one press as wide as the way |

- **Track system** (all optional data; the earlier layouts are untouched and drive exactly as before): `widths`, `bowls` (gutters), `flows` and
  `whirls` (moving ground), `kick` (springs), `movers`, `verge`, `crossing`, `ways`.
- **Another way round** is a complete track of its own that shares the ground until it leaves (`layTrack` makes it from the corners that differ).
  Gates keep their numbers, so laps, places and saves need nothing new but `way` in the car. Barriers are taken away where two roads share the
  ground. Whoever falls off starts again before the fork. Measured with the reference driver, everything moving, a short cut gains about 0.3–1.8 s of
  a lap of 15–26 s when it goes well; in the bathroom, on the street and in the attic the quick driver even loses up to 1.2 s, because it does not
  brake before the landing.
- **Honest about them**: the track choice says that there are hidden short cuts; the mini map does not show them. Computer drivers do not take them on
  purpose. They only use them if they slide into one.
- **What moves follows the race clock** (`movers.ts`, pure): nothing about it is saved, a resumed race goes on exactly, and everybody can learn
  the rhythm. Nothing crushes: things push, and a pinned car is let through. Computer drivers look ahead, go past on the side with room, else
  brake.
- **Computer drivers on the new tracks only** (`paced`): they count the ground into their pace, look further ahead the faster they go, take back the
  wheel in time, back off from what they stand against, and turn round where they face the wrong way. On the earlier layouts they drive bit for bit as
  before, so races saved there go on unchanged.
- **Levels stay apart**: easy takes 9–16 % longer than hard on every track. The slow test asks for at least 7 %, and for medium at least 1.5 % away
  from both. Wide roads had nearly closed the gap, because the drivers wove on them.
- **Ground notice**: the usual ground of a track is named for the first five seconds, afterwards only where it changes or beside the road.
- **No waiting games**: a train is over a crossing within two seconds, presses leave a way open beside them; only the short cut through the mill has to
  be timed.
- **Pictures for the track choice** draw turned and leaning things, the bucket, toilet and basin, and what moves; the digger is recognisable there too.
- **Saves**: races on the layouts of 2026-12-24 resume there (`environments/old/third/`). New layouts count as new tracks in the statistics.
- **Tests**: a prop may stand on no road and on no other way (turned and leaning things by their real outline); no two places share their special
  features; what moves never pushes a car through a barrier; every short cut can be driven by every car.
- **Found on the way**: a press could push a car through a barrier (barriers now have the last word); on tracks without anything to fall from, a car
  that backed out of its stretch could leave the world; a fall right before the finish line could repeat for ever; oil dropped on a wide verge made the
  saved race invalid.
- **Not checked**: frame rate on real phones. The kids' room and the field are the heaviest.

## 35. R24 as built (2026-12-25): cutting, stronger boosters, catching up

Owner, 2026-12-25: "Wenn ich z.b. im Kinderzimmer vor der Steilkurve abkürze, wird das Fahrzeug wieder neu eingesetzt, warum, sollte das nicht
jetzt erlaubt sein?" and "Das Sprung Gimmick bietet aktuell keinen relevanten Vorteil. Ziele weit vor einem können quasi nicht angegriffen werden.
Wenn man einmal einen Rückstand hat ist aufholen sehr schwer".

**Measured first** (a driver exactly as quick as the computer cars, `medium`, boosters used soon and sensibly): the spring was worth 0.03 s at its
best, spikes 0.2 s, the turbo 0.4–0.7 s on most tracks. Computer drivers never made a mistake, so nobody as quick as they are could make up for one.

| Still gains a place in 5 laps when, after lap 1, … | before | now |
| --- | --- | --- |
| 3 s behind the last car, random boosters | 23 % | 65 % |
| 6 s behind, random boosters | 2 % | 42 % |
| 3 s behind, no boosters | 10 % | 46 % |
| 6 s behind, no boosters | 2 % | 15 % |

(48 races each, six per track: about ±7 points. The player is hit by about 0.4 rockets in a race of three laps.)

All of it holds on the tracks since R22 only (`paced`). It never depends on the place in the race: §6 "no catch-up" stands.

- **Coming down further on** (`landsAhead`, `goesOnAhead`): whoever leaves the road and touches it, or its verge, again up to 20 m further on goes on
  there; the gates in between count as passed. Never over the start line, not before it has been crossed once, and not half a lap at the crossroads.
  Everybody else is set back as before, but sooner (0.6 instead of 0.9 s) and quicker (3.5 m/s).
- **How much a cut saves** (search: at every place of the lap five steering angles, three lengths, with and without a spring): at most 2.4 s with a
  spring; most tries lose time. Without one there are cuts in two places only: across the railway in the kids' room (1.7 s; a train comes every 14.5 s)
  and in the garden (1.0 s). The hidden short cuts save up to 1.8 s. The figures contain up to about 1 s of luck with moving things.
- **Spring**: 0.6 m high and a push forwards; above 0.25 m a car passes over barriers, not over solid things on the road. Places end at an invisible
  wall 1.5 m behind the verge.
- **Rocket**: follows the driving line for 5 s (about 60 m) and turns towards the first car within 2.5 m. It takes the way it is fired on, flies over
  gaps and does not leave the road at open edges. Warning in words and sound about two seconds before it arrives (`rocketComing`); bumper, a leap in
  time or another car in between help. After a hit nobody is hit again for 1.5 s (`safe`).
- **Turbo**: 2.5 s, 135 % top speed, a little more grip. **Fan**: also pushes its own car.
- **Slipstream** (`draftBehind`): up to 12 % more top speed close behind a quick car; by distance and direction only. Streaks of air and a word show it.
- **Mistakes**: computer drivers brake too early now and then (per lap 1.4 / 1 / 0.6 on easy / medium / hard), drawn from the seed.
- **Saves**: version 5 with a migration from 4 (new optional fields: `safe`, `seeks`, `way` of a rocket). 100 races on all 25 earlier layouts end in the
  same states as on `main`. A race saved on a track of R22 goes on under the new rules.
- **Tests**: `chase.test.ts`, `chase.slow.test.ts` (the table above, at least 50 % and 25 %). The two-thumb test takes the middle one of eight laps now:
  with three laps a single mishap decided it.
- **Not checked**: how it feels to people; frame rate on real phones; the 14 machine-drafted translations.

## 36. R25 as built (2026-12-25): nothing that moves hides the car

Seen on the live site: the load that swings on the building site stood between the camera and the car and filled half the picture.

- **Measured** (three rays from the camera to the car, every tenth of a second over two laps, on the road and on the short cut, both following
  cameras): the car is hidden for 0–2 % of the time, never longer than 0.4 s, mostly by moving things (tractor, presses, pendulum). The water in the
  bathtub counted 14 %; that was put down to clear water, but it was not clear (corrected in §37).
- **Moving things** turn as clear as glass while they are between the camera and the car or the metre of road ahead of it, or less than 0.35 m from
  the camera (`between`, `createMovers().clear`); their shadow stays. Resting things are left as they are.
- **Found on the live site, fixed here**: whoever leapt from a raised road far beyond the end of its stretch (from the bed in the kids' room to the bend
  behind it) was taken for lost in mid-air, because the ground there still counted as high as the bed (`whereIs`). On the tracks since R22 it is the
  ground of the place now. In the search of §35 this gives 11 more cuts in about 10,000 tries; the best cuts are the same.

## 37. R27 as built (2026-12-25): the way out of the bathtub, pictures that explain themselves

Owner, 2026-12-25: "Alles läuft flüssig. Beim Verlassen der Badewanne muss man gegen eine Wand fahren, das scheint ein Glitch zu sein. Die Icons der
Gimmicks sind nicht selbsterklärend (teilweise weiß ich bis jetzt nicht was Zahnrad und Propeller machen)".

- **The wall** was the underside of the tub, drawn from rim to rim instead of along its round: a grey lid over the whole tub that came down to the
  road at its end. Only the picture was wrong, nothing stopped a car. The underside follows the surface now.
- **Water** in the tub hid the car up to its aerial. It is shallower (to the axles) and clear now.
- **Found by a new test** that looks along every road and every other way at the height of a car's roof and of the camera: the boxes under the bed were
  drawn on the mattress, so one ran into invisible boxes on the short cut below; on the building site a concrete barrier spanned the mouth of the girder.
- **Boosters**: spikes are a car's wheel with rim and tread (it was taken for a cog), the fan stands on a foot and blows a car away; the same as
  figures on the pads. While a booster is held, its effect stands beside its name in a few words ("Spikes – grip on any ground"), in all 16 languages.
- **Not checked**: the short texts by native speakers (14 of 16 machine-drafted).

## 38. R28 as built (2026-12-25): the camera stays out of the road

Seen while checking §37 on the live site, the other half of the owner's "wall" at the end of the bathtub: when the car dropped 0.66 m onto the mat,
the camera, still above the tub, sank with it into the end of the tub, and for a moment the picture was all white.

- **Measured** (the camera's path behind the reference driver, one lap on the road and one on the short cut of every track): it was inside the road on
  five tracks, up to 0.3 s a lap: tub, containers, ditch in the field, bed, plank in the attic. Now never.
- **The camera** keeps its usual height above the road under itself, not only above the car's (`roadUnder`), and is at least 0.35 m above it.

## 39. R29 as built (2026-12-27): tree house and car park

Owner, 2026-12-27: "Mach mir noch 2-3 Vorschläge zu weiteren Karten. Ich hätte gerne noch etwas aufwendiger es mit viel drunter/drüber, Besonderheiten,
versteckten Abkürzungen, etc", and on the proposals: "Setzt 1-2 um und ergänze ein Parkhaus und einen Skatepark. Beide sollten Sprungelemente
enthalten. Im Parkhaus fahrende Autos, ein Unfall mit brennenden Autos, mülltonnen, etc. Im Skatepark, Rampen, half pipes, ggf. Ein looping etc."
Four new places in two parts; this is the first. The eight others stay as they are.

- **Tree house** (175 m, 33–39 s a lap): over roots, under the house and under the bridge to the old oak, one and a half times round its trunk up to
  2.8 m, over a rope bridge that sways, through the tree house, down a slide (a gutter with bends), over a brook, past a tyre on a rope. The road
  passes over itself in four places. Three risks: through the hollow oak, over a branch without edges, off the balcony onto a trampoline.
- **Car park** (167 m, 28–34 s a lap): over a car trailer, in at the bottom between two cars that drive their round, up the winding ramp (one and a
  half turns, 3 m) onto the roof, past an accident whose cars burn, a leap of 1.5 m down over the light well, then a car that pulls out of its bay, a
  dustbin that rolls about and two shutters that take turns. Three risks: under a lorry, off the roof a bay earlier (a longer leap), through a gap in the railing.
  The accident is between toy cars; nobody is in or near them.
- **New in the rules**: hanging bridges (`sways`: they lean by the race clock and push cars to the side that is down). A car that flies into another
  way has passed the gate at its mouth. Things on the shared part of another way stand exactly where the road has them (they were up to 10 cm off, and a
  computer driver could stand in front of one for ever). Nothing new is saved; races on older layouts go on bit for bit (100 races on 25 layouts).
- **New in the picture**: flames and smoke (`fires`; gentle, still with reduced motion), rope rails, trunks, toadstools, dustbins. **The map** in the
  corner shows a road in storeys from below upwards, each lighter and with an edge of its own.
- **Measured**: every short cut is 1–9 % of a lap quicker for whoever masters it; easy/medium/hard 118/107/98 s and 102/94/90 s for three laps; the
  car is hidden behind something for 0–1.4 % of the time, never longer than 0.3 s; nobody stuck in 1,880 random drives (a search that did find the
  driver mentioned above). Load per frame, light graphics: 186,000 and 195,000 triangles (building site 134,000, garden 186,000); high: 459,000 and 397,000 (358,000 and 551,000).
- **Not checked**: frame rate on real phones; how hard the sway feels; the names in 14 machine-drafted translations.

## 40. R30 as built (2026-12-27): skate park with a looping, kitchen

The second part of the wish in §39.

- **Skate park** (146 m, 26–32 s a lap): a launcher and the looping right after the start, up onto a deck of planks, a leap from its higher to its lower
  half, down into a half-pipe where a skateboard swings from side to side, over bumps, twice under the deck, off a box. Two risks: down a rail as narrow
  as a car, through a concrete pipe. Whoever leaps far enough with a spring can also pass the looping.
- **Kitchen** (174 m, 30–37 s a lap): up over open drawers onto the worktop (2.2 m), across a gas hob whose burners light two at a time, over a toaster that
  throws up its slices and any car on it, up on cookery books to the hanging shelf (3.3 m), down through the sink with its whirl, down an ironing board,
  back under the worktop and between the legs of the table, where a robot sweeps. Three risks: along a rolling pin, down the drain, through the freezer.
- **Looping** (`loops.ts`, pure): the road is a height field, so a car in the loop is not on it; it rides a screw, once round and one lane to the left. The
  lane in is the right half of the road, the lane out the left one, with one barrier from the left edge to the middle to the right edge between them.
  Speed follows from energy (v² = v₀² − 2gz). A launcher at the foot gives every car at least the speed that carries it over the top, as on toy tracks:
  nobody can be too slow, fall out or get stuck. Quicker cars are round sooner. In the loop nothing on the road touches a car. Who leaps over the way in
  and comes down in the blind end behind it is set back to the run-up.
- **View**: the camera stands beside the loop while the car is in it and follows again when it is out; the loop turns to glass where it would hide the
  car. With reduced motion the camera stays behind the loop and does not move.
- **By the beat of the race clock** (no luck, the same after a save): springs that work only for a share of a period (`every`), ground that is there only for a
  share of it (a soft mover with `press`). The burners show by their flames, not only by colour; on them rubber sticks a little (as slow as carpet).
- **Saves**: version 6 adds `loop` to a car (`{ k, a, v, o }`, absent outside a loop); version 5 and older go on exactly. A half-set or impossible one is refused.
- **Another way** now also counts the gates at its mouth as passed when a car comes onto it behind them.
- **On phones** the state of the race lies over the arrows that show where to steer in the first seconds; they half covered the held booster.
- **Measured**: easy/medium/hard 97/88/82 s and 110/101/92 s for three laps; nobody stuck in 4,400 random drives (which first showed two cars waiting for a
  gate behind the loop for ever, see `mishaps`); the car hidden 0 % (kitchen) and at most 0.2 s at the foot of the loop (skate park). Load, light graphics:
  154,000 and 119,000 triangles a frame, high 342,000 and 271,000.
- **Found in the running app**: the barrier between the lanes was only drawn, so one could drive past the loop on the left (tracks with other ways took over only
  the outer barriers); now a test drives straight on from everywhere. Once the lawn showed through the road for one frame; the ground of a place gives way in depth now.
- **Not checked**: the looping on people prone to motion sickness; frame rate on real phones; the 14 machine-drafted translations.

## 41. R31 as built (2026-12-28): seen in time, a drift that goes on, a rider in the half-pipe

Owner, 2026-12-28: "Das Parkhaus ist grundlegend gut, aber einige Hindernisse kommen nach Kurven wo man eigentlich kaum darauf reagieren
kann. Der Spieler sollte immer die möglichkeit haben mit normalen Reflexen auf Hindernisse zu reagieren." "Auch beim driften wird zu stark
gebremst, die Idee ist, driften wird getriggert durch kurzes bremsen in einer Kurve und dauert so lange wie gelenkt wird +0.5 Sekunden,
sodass man z.b. auch die Lenkrichtung beim driften ändern kann bzw. durch tippen den Kurvenradius beeinflussen kann." "Die Rutsche beim
Baumhaus sollte einen Rand haben." "Das Skateboard im Skatepark sieht aus wie ein hoverboard und hat keinen Fahrer".

- **The rule**: whatever stands or moves in the way can be seen for at least 1.05 s before a car driven by the hard computer driver is there:
  up to 0.7 s to notice something unexpected, the rest to steer a metre aside or brake. `test/sight.ts` drives every way of every track,
  looks through the game's own camera (field of view, everything that hides something, covers that turn to glass) and sends each moving
  thing across at 16 moments of its round; `test/sight.slow.test.ts` holds all twelve tracks to it on a phone held sideways, the car park
  also upright. Before: 0–0.4 s for the car that pulls out, 1.0 s for the dustbin after the leap, 0.4 s for the trains.
- **The camera looks into the bend** (`gfx/camera.ts`, `gazeOf`): towards where the car will be in 1.2 s, 70 % of the way there, 40° at the
  most; not while a car is turned round. An upright phone gets a wider field of view (`fieldOf`: 48° across, 88° upright at the most; it was 28°).
- **Car park**: the car pulls out later on the middle floor, with nothing parked before it; the rolling dustbin is on the roof, on the
  outside of the way; the shutters stand before the ramp, striped, seen from the bend on; two dustbins stand beside the road instead of on it;
  the moving cars go straight on where the course turns off, instead of round the same bend.
- **Elsewhere** only things that move were moved: trains cross further from the bends (and more slowly), the cars of the roundabout keep to its far
  side (and are slower; a house that hid them is shorter), the tractor turns later, the robot goes to and fro, ducks, hedgehog and skater
  are further from the bend before them. Roads, gates and widths are the same, so the ids of the tracks stay and saved races go on.
- **Drift** (`drift.ts`): brake and 30 % steering start it; it lasts while the car is steered by 10 % or more, and 30 ticks longer. The way the car
  goes and where its nose points are guided instead of left to the tyres: so taps make one long, wide drift, the tail swings over with the steering, and
  nobody spins. It keeps 77 % of the top speed at full lock (a buggy 5.4 m/s; it fell to 3 m/s). The brake held on makes it tighter and slower,
  down to 2.4 m/s; the brake alone ends it. Player only, as before. The earlier layouts keep the old slide.
- **Saves**: version 7 adds `drift` (ticks left, 1–30) to the player's car.
- **Slide**: a yellow edge 24 cm high along both sides. The road was closed there before, one just could not see it.
- **Skater**: a rider with helmet and pads on a board with axles, wheels and turned-up ends, who leans with the half-pipe (`tips`, `steepness`).
- **Full screen** (owner, 2026-12-28: "Racer und fly nur auf Touch geräten im Vollbildmodus"): leaving it by the button counts for the race under way;
  for good it is chosen in the menu (`fill-screen`; the old `fullscreen`, which one tap could switch off for ever, is not read any more).
- **Found in review** (orchestrator; `test/fair.test.ts`, checked on every way of every track): driving backwards into the end of a short cut counted all
  gates of the lap as passed (a lap of 11 s in the car park, possible since §40). Now only a gate at the mouth of the way counts (`CompiledWay.mouth`: where its
  line leaves the road), one a tick; and nobody who has driven backwards "goes on ahead" over gates still to come. A car lost beside the line was set
  down behind it, outside the stretch that counts for it, for ever; now before it. Nor is a car set down right before a gap, or beyond the reach of its
  next gate. Computer drivers crosswise before a thing go past it on the side where a car fits through.
- **Not checked**: people prone to motion sickness with the view that turns into bends; real phones; the 14 machine-drafted translations of the hint.
  Upright, things that come from the side (trains, the roundabout's cars) are seen later than the rule asks: the picture is too narrow; the start
  screen asks to turn the phone.

## 42. R32 as built (2027-01-01): a real land, and the first five places on it

Owner, 2027-01-01: "Die Strecken erinnern weiterhin sehr stark an Gokart Rennstrecken wo jedes Stück Fläche für die Strecke genutzt wird und
es viele enge 90 und 180° Kurven gibt. Auch fühlt sich die vertikale in wenige Ebenen unterteilt an. Ich möchte, dass die Karten weitläufiger
sein, sich natürlicher anfühlen und nur ein Teil der Karte <40% durch die Strecke genutzt wird. … vertikal wünsche ich mir mehr Abwechslung,
hügel, Schlaglöcher, Unebenheiten, schrägen etc. Bezüglich der Flächennutzung kannst du 2 passende Karten auswählen bei denen die Begrenzung
nicht gilt und das heutige Format beibehalten. Mehr Variation in der vertikalen sollte aber auch dort eingebaut werden."

**Before**, measured: the road with a metre on both sides took 52–84 % of a place, 26–43 % of a lap ran in bends tighter than 4 m, and most
places had three heights with ramps in between. The two that keep their format are the **car park** and the **skate park**: both are dense and made of storeys
in real life, too. The other ten are laid out anew, in two parts; this is the first.

- **The land** (`land.ts`, pure): a place is described by rolling ground, hills and hollows, dykes, level yards, brooks and ponds, and compiled to one grid
  of heights (0.2 m), read as a smooth surface (quadratic B-spline), so that it has no edges to trip over. Roads are laid into it: level or leaning across, with a slope
  on both sides until the land is as it was. Cars, things, movers and the picture all use this one surface.
- **On the road** (`track.ts`): waves across it (`humps`), kickers that are steepest at the lip (`leaps`), washboard (`ripples`), potholes and single bumps (`dents`), leaning bends
  (`banks`) and bridges (an arch, or heights along their length). Tracks without `land` are compiled as before, bit for bit.
- **Free lines** (`plan.ts`, `free`): a cubic B-spline through the land instead of straights joined by arcs. Places on it can be given in metres from the start.
  Another way leaves and meets the road at the road's own height and width.
- **Driving**: a car is pulled down a slope and held back on the way up, leaves the ground where it falls away under it (a crest, a lip), and lands on the
  slope that is there. Beside the road the land goes on: slower, rougher, but open up to the verge (6.5 m), and cutting a bend is allowed
  as far as 32 m of road; gates reach as far as the verge. A car is set back from deep water (over 22 cm), from off a high bridge or from too far out. A ford is only slow.
  Trees, stones and houses stand in the way. Bridges with a railing have a barrier where the railing is, and no barrier stands where nothing is to be seen.
- **Nobody gets caught** out there: a slow car with its foot down always gets up a slope, forwards or in reverse (loose ground in a hollow held it for ever), and one that meets a tree or
  the end of a railing head-on slips past it towards the road (`slipsPast`; with the automatic throttle one would have to find the brake first). Computer drivers go round trees and houses and look behind them; where a house or a fence lies between them and the road, or they stand against something out there, they are taken back (the player never is, except out of a corner).
- **Cars**: on wide tracks top speed decided too much (racer −8 %, truck +9 % of the mean lap). On uneven ground out on the land the truck is now 6.5 % quicker (half of it on road tyres) and the racer 5 % slower (`footing`),
  and a strong motor or a short gear holds on better uphill: −3.7 … +4.4 %.
- **Three places laid out anew**

  | Place | Area | Lap | Road + 1 m | Bends < 4 m | Height | Climb per lap | Lap times |
  | --- | --- | --- | --- | --- | --- | --- | --- |
  | Garden | 80 × 60 m | 202 m | 26 % | 1 % | −0.5 … 3.6 m | 7.7 m | 33–40 s |
  | Field | 100 × 70 m | 254 m | 24 % | 0 % | −1.1 … 4.1 m | 13.7 m | 37–45 s |
  | Tree house | 92 × 74 m | 342 m | 27 % | 0 % | −1.0 … 6.7 m | 14.8 m | 54–66 s |
  | Car park (format kept) | 37 × 23 m | 166 m | 77 % | 37 % | −0.8 … 3.3 m | 6.1 m | 29–33 s |
  | Skate park (format kept) | 36 × 27 m | 146 m | 67 % | 29 % | −0.5 … 1.9 m | 5.5 m | 28–32 s |

  The same measures for the layouts before (`-4`) and now (`-5`). *Level*: share of the lap from which the road neither rises nor falls by 4 cm within the next 12 m; *crests and dips*: turns
  between up and down of at least 10 cm; light graphics at 860 × 390 at five places of the lap; time for one step with four cars on the build machine.

  | Place | Road + 1 m | Bends < 4 m | Sloping > 3 % | Level | Crests and dips | Climb | Triangles, thousand | Draw calls | Step, ms |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | Garden | 57 → 26 % | 39 → 1 % | 0 → 48 % | 100 → 6 % | 0 → 18 | 0 → 7 m | 177–189 → 113–162 | 92–129 → 131–212 | 0.38 → 0.41 |
  | Field | 60 → 24 % | 27 → 0 % | 5 → 67 % | 84 → 8 % | 4 → 26 | 1 → 13 m | 194–261 → 113–177 | 113–132 → 162–217 | 0.38 → 0.38 |
  | Tree house | 62 → 27 % | 43 → 0 % | 34 → 66 % | 41 → 2 % | 10 → 30 | 4 → 15 m | 169–204 → 136–166 | 107–178 → 187–221 | 0.38 → 0.53 |
  | Car park | 77 % | 37 % | 33 → 63 % | 36 → 0 % | 4 → 10 | 4 → 6 m | 169–195 → 109–162 | 93–205 → 116–254 | 0.38 → 0.53 |
  | Skate park | 67 % | 29 % | 19 → 43 % | 32 → 0 % | 14 → 22 | 3 → 6 m | 149–157 → 99–114 | 113–174 → 137–222 | 0.37 → 0.30 |

  While they were being built the owner added what they should be (2027-01-01): "Garten trotzdem nicht nur Wiese sondern z.b. durch einen
  geräteschuppen, Treibhaus, Zaun fahren etc. Kompost, Sitzecke, Terrasse etc. könnten weitere Elemente sein." "Baumhaus könnte ein riesen
  Baumhaus über einen Jungle sein. Mit unterkünften, etc." "Ein Feld wie ein realistisches Maisfeld mit Bauernhof, Traktor etc."

  *Garden*: from the terrace before the house through the tool shed, past the seat by the pond, under a rose arch, over the hill, a humpback bridge, through the gate in the
  fence, over what fell off the compost, through the greenhouse. Other ways: a plank over pond and brook; a hole in the orchard's fence and over the hillock behind it.
  *Field*: from the farmyard through the barn, past silos and pasture over long waves, where the tractor crosses; a ford, the windmill's hill, maize higher than a car can
  see, a sunken lane, hay bales. Other ways: down the bed of the brook; a narrow lane through the maize.
  *Tree house*: from a camp up a ramp on stilts to a village square five metres up, a rope bridge, right through a giant's trunk, over planks to the lookout (6.3 m), off its
  edge onto the slide, home through the jungle, twice over the river and under the village. Fifteen huts. Other ways: a bare log past the lookout; off the slide on a branch of its own and through a hollow tree.
- **Buildings one drives through** (`environments/halls.ts`): two walls a car bounces off, a roof that turns to glass while it hides the car; panes of a greenhouse one always sees through (`panes`).
  Things up in the trees have their true height (`high`). New shapes: maize in rows, palm, fern, cow.
- **Car park**: the floor sinks into a basement, the roof is wavy, the middle floor slopes; speed bumps, a drain, potholes. **Skate park**: mounds of grass, a pump track of growing waves, a hollow
  under the deck, a wavy deck, leaning bends.
- **Ids**: the new layouts end in `-5`. The `-4` layouts stay for saved races (`environments/old/fourth/`), which go on exactly as they were: the same hash over 100 races on the 25 older layouts.
- **Found on the way**: the edge between two decks pulled a car down instead of letting it fly on as it came (`bridgeSlope`: an edge is no slope); two short cuts whose mouths lay a metre and more under the rope bridge and the slide; another that crossed the brook beside its bridge; computer drivers who drifted into the maize without meaning to; barriers on two other ways that nobody could see; the four just named under “nobody gets caught”.
  Held by `test/land.test.ts`; 17,400 computer cars put down anywhere on or beside the road: nobody stuck for good. Of 100 long drives with a clumsy thumb that never looks where it pushes, two stood against the garden fence until it steered away. Beside the way up to a bridge the land under the car counts, not the slope of the bridge.
- **Picture**: the land is drawn in squares of 12 m, only those in view (light graphics 113,000–180,000 triangles a frame; the kitchen had 154,000); long bridges go into the squares, too; its points near a road lie exactly on the road's edge, so that grass never pokes through. New shapes: fir, rock, reeds. Compiling a wide place takes about twice as long as the kitchen (0.5–0.6 s against 0.3 s on the build machine).
  The picture of a place in the menu and the small map show hills as light and shade.
- **Camera**: the view kept to the ground under the car, also over a gap two metres deep: it tipped down and the car slid to the upper edge (on the layouts before as well). More than 35 cm up it now goes up with the car (`viewFloor`).
- **Tests**: `test/ground.test.ts` holds the land by itself, without any place; `test/bed.test.ts` and `test/offroad.test.ts` lay a road and drive on a small level meadow (`test/meadow.ts`) on which everything can be worked out by hand.
- **Not checked**: frame rate on real phones; whether the longer laps (up to a minute) feel right; people prone to motion sickness on the waves.

## 43. R33 as built (2027-01-01): tame short cuts, a greenhouse with walls, a field of maize

Owner, 2027-01-01, after driving garden and field: "1. Die Abkürzung sind teilweise extrem, sodass man zu erhebliche Vorsprünge erhält. 2. Das Treibhaus ist
auf beiden Seiten offen, so funktioniert kein Treibhaus. Nimm das gleiche Treibhaus setze wände auf beide Seiten, eine mit offener tür und eine mit einer
kaputten Scheibe in der Ecke, sodass man durchfahren kann, aber auf beiden Seiten quasi eine Fahrbahnverengung hat. 3. Das feld wirkt zu ähnlich wie der
Garten. Heuballen sind super, Flusslauf auch, aber so viel freie Wiese eine quasi identische Terrasse gehören da nicht rein. Eine Scheune kann realistischer
werden (2 Stockwerke, Stroh und heuballen, hüner, Leiter, Durchfahrt, ggf. optionale Rampe.), das Maisfeld sollte 50% oder mehr der Karte ausmachen. Variationen
sind trotzdem möglich (Strecke geht durch ein Erdloch ggf. mit dazugehörigem Tier, Bodenbeschaffenheit, gelände, Stoppelfeld, Mähdrescher der fährt,
vereinzelter Baum im Feld, etc )." And: "sonst sind die änderungen schon viel besser als vorher".

- **Short cuts.** Measured with the same driver (medium) on the road and on each way: what one way saves per lap.

  | Place | Lap by road | Way 1 | Way 2 |
  | --- | --- | --- | --- |
  | Garden before (`-5`) | 32.8 s | 3.2 s | 3.5 s (together a fifth of the lap) |
  | Garden now (`-6`) | 37.2 s | 1.5 s, 4.1 % | 0.8 s, 2.1 % |
  | Field before (`-5`) | 36.9 s | 2.1 s | 1.2 s |
  | Field now (`-6`) | 56.8 s | 0.8 s, 1.4 % | 1.0 s, 1.8 % |

  On a place laid out from now on a way saves at most 5 % of a lap and all of them together at most 7 % (`test/ways.slow.test.ts`, `TAMED`). They still pay, but a race is not won by knowing them.
  Straight across country was measured, too: from every tenth metre of the lap to every bend within 40 m. In the field one line through the maize saved 2.3 s; maize is now a ground of its own (`maize`: half the speed, heavy going),
  and that line saves 1.1 s at best, with a driver who hits it exactly.
- **Garden.** The greenhouse has a wall at each end (`hall`, `ends`): in one the pane in the corner is broken, in the other the door stands open, 2.7 and 2.3 m wide on a road of 3; the line between them leads across the house.
  The pond lies inside the right-hand bend, so that the plank over it cuts a bend and not a whole hill. Edges of beds, flat stones and lavender line the road, puddles stand in its potholes, splinters, a football and a gnome lie about.
- **Field.** 100 × 70 m, 348 m a lap, 50.4 % of it under maize (`MAIZE`, held by a test), 18 % road. No meadow and no terrace. In order: farmyard, barn, stubble with long waves, the harvester at work beside the track, washboard, ruts, the brook's ford,
  the brow by the windmill, mud, the fox's earth under the one old tree, round bales on the track, pumpkins, a plank bridge. Grass grows between the ruts (`crown`): a track through the fields is not one brown sheet.
  Other ways: up the ramp to the hay loft and out of its door (2.2 m up); where the deer go through the maize and the brook.
- **The fox's earth.** It was first built as a badger's sett five metres wide. Owner, 2027-01-01: "nur weil ich insgesamt breitere Strecken wollte, heißt das nicht, dass es nicht auch mal eine Verengung geben kann. … das ist ja eine
  riesen höle, ich dachte eher an so etwas wie einen Fuchsbau. Also etwas kleines dunkles enges wo man durch kann oder muss." Now a passage of 11 m, 1.6 m wide and 1.2 m high, dark in its middle, with the fox before it; the road narrows from 3 to 1.5 m. One can also
  plough round it through the maize. The high and the overhead camera see through the mound (a cover), the one behind the car drives in. Four cars get through without a jam (2.0–3.8 s in six races). *For every place to come: wide on the whole, but with narrow spots on purpose.*
- **Barn** (`environments/barn.ts`): two storeys, posts and beams, the loft with its railing, a ladder, hay and straw, bales, sacks, milk churns, hens on the floor and on the bales, folded gates, the beam with its pulley. The road runs through its right half, the ramp climbs in its left.
- **New pieces.** Shapes `hen`, `fox`, `burrow`, `stubble` (`gfx/farm.ts`); a mass of maize drawn as one green sheet with blades round it (`crop`), rows of single plants only along the track; `lining` and `puddles` for the edges of a road; square patches of ground.
  A road high above a wall does not know it (`tops`): the loft's door opens over the barn's own wall.
- **Light graphics** (860 × 390, eleven places of the lap): garden 95,000–134,000 triangles, field 80,000–145,000, at most 305 draw calls. What stands 28 m away is no longer drawn there, blades, bales and pumpkins are simpler, a large place has a slightly wider grid.
- **Leaning against something** (`slidesOn`, `TrackDef.slides`, both new layouts): a slow car with its foot down slides along whatever it touches before its nose, however slanting, on the road as well as beside it; before, only out on the land and only head-on.
  Found with a clumsy driver who only steers and never brakes: it had stood for good in the nook of the barn's gate and at a bale. Eight long drives now: none stands. The three round bales on the track are 9 m apart instead of 5, and the fox keeps beside the road.
- **Saves.** `garden-5` and `field-5` stay for saved races (`environments/old/fifth/`). Three hashes over 100 races each on the 25, 5 and 5 layouts before are the same as before this change.
- **Checked**: 16,800 computer cars put down anywhere on or beside the two roads: one crept on a steep side of a hill for more than a quarter of a minute (the hill is flatter now), none of the last 10,600.
- **Not checked**: frame rate on real phones; whether the field's lap of nearly a minute feels right; the tree house is unchanged (its second way saves 3.6–5 %) until the owner has driven it.

## 44. R34 as built (2027-01-01): a village in the trees one drives through

Owner, 2027-01-01, after driving the tree house: "Ich würde erwarten, dass man auch in das ein oder andere Haus rein kann/muss. Du hast als Abfahrt weiterhin eine
Rutsche, aber ich denke die Bewohner eines Baumdorfs haben keine Kinderrutsche. Überlege dir hier etwas anderes, ggf. schrittweise auf niedrigere Ebenen springen oder
Rampen herrunter fahren. Gerade im Baumhaus bzw. oben fehlen mir noch mehr Details die es belebter aussehen lassen. Vll auch ein flaschenzug-Aufzug? Was haben echte
Baumdörfer sonst noch ?"

- **Two houses on the road** (`longhouse` in `environments/village.ts`): the longhouse on the village square (hammocks, mats, a drum, a bench with people on it) and the kitchen on the lookout (a hearth on a slab of clay with a pot, shelves, herbs, a table).
  The road narrows from 3.2 to 2.2 m in their doors. Their roofs turn to glass while they hide the car; windows are open, one looks out over the jungle.
- **Three leaps instead of the slide**: from the lookout (6.3 m) to terraces at 5.05, 3.85 and 2.45 m, each with a low kick at its edge, then a ramp to the ground. Every terrace is long enough to land on and has its own life: a market stall; a hut, washing and a
  carpenter's bench; a rack of fish and somebody with a rod.
- **What real villages in trees have** (looked up: the Korowai in Papua, a village in Costa Rica, the former one in the Hambach forest): hearths on clay, a kitchen for all, rain barrels under the eaves, ladders, hanging walkways between the trees, hoists, hammocks, boxes of herbs. All of that is there, and
  a look-out above the lookout, strings of lanterns, parrots, baskets of fruit. 21 people sit, work and wave (plain figures in shirts and straw hats, of no particular people).
- **Things on ropes** (`Makeshift.rides`, `createRides`): a hoist with a pulley and a counterweight right of the ramp, a basket on a line between square and great tree, somebody who rides down a line to the camp. Drawn by the race clock, outside the rules; with reduced motion they hang still.
  The hoist does not carry cars: one would have to wait for it.
- **Other ways**: over a bare log past the lookout to the first terrace (saves 0.7 s, 1.2 %); from the second terrace down a narrow ramp over the river and through a hollow tree (1.8 s, 3.0 %; before 2.2–2.7 s). Tamed like those of §43.
- **New shapes** (`gfx/village.ts`): `person`, `sitter`, `hammock`, `parrot`.
- **Measured**: lap 342 m, 54–65 s; light graphics 81,000–144,000 triangles at eighteen places of the lap. 5,000 computer cars put down anywhere: nobody stuck. Four long drives with a clumsy driver: none stands.
- **Saves**: `tree-house-5` stays for saved races; the three hashes over 100 races on the 35 older layouts are the same.
- **Not checked**: frame rate on real phones; whether the third leap, in a bend, is easy enough on a touch screen.

## 45. R35 as built (2027-01-01): building site, town and kids' room laid out wide

Second part of the wish of 2027-01-01 (§42: wide places, flat bends, less than 40 % of the ground under the road), with what the owner said of the first part in mind: things to drive through, tame short cuts, and "nur weil ich insgesamt breitere Strecken wollte, heißt das
nicht, dass es nicht auch mal eine Verengung geben kann". Bathroom, attic, factory and kitchen follow in §46.

| Place | Layout | Size | Lap | Ground under the road | Heights |
| --- | --- | --- | --- | --- | --- |
| Building site | `building-site-5` | 92 × 66 m | 312 m, 52–62 s | 17 % | −2.6 to 2.7 m |
| Street | `street-5` | 92 × 68 m | 240 m, 39–46 s | 14 % | −0.5 to 2.6 m |
| Kids' room | `kids-room-5` | 72 × 50 m | 175 m, 31–38 s | 18 % | 0 to 3.0 m |

- **Building site**: past the offices and over heaps of gravel, up an earth ramp onto the first floor of a shell of concrete, out over the scaffold and off its end into the pit; through a sewer pipe, up again, through an open container, between the crawlers of a digger, home under the scaffold.
  A dumper and a load on the crane cross the road. Narrow on purpose: pipe, container, digger. Other ways: a steel girder across the pit (3.1 %), over the heap of spoil (2.5 %).
- **Street**: a town on a hill. The main street with shops, a tram line, road works, cobbles up to the market, an archway under a house, a long flight of steps down to the harbour, an underpass, the park, a car wash and a petrol station. Narrow: archway, underpass, car wash. Other ways: a steep alley (3.5 %), over a barge in the harbour
  basin (2.4 %). All names on signs are left out; cars and shops are of no brand.
- **Kids' room**: over the play mat, where the wooden railway crosses, right through the doll's house, over blankets and cushions, up a heap of books onto the bed, whose mattress throws every car up, off its foot onto a pillow and home through a tunnel of cloth. Narrow: doll's house, cloth tunnel, and under the bed, where it is dark.
  Other ways: under the bed (3.1 %), through a cardboard castle and over a long-haired rug (2.2 %). The main road lies on the carpet as a grey runner; the way under the bed is not marked, so nobody takes the one for the other.
- **Cars of a kind** (`balance.slow`): on wide places with flat bends top speed counts for more, so the truck fell behind by up to 7 %. Gravel, long-haired rugs and a few sharper bends where they fit bring all three back within 5 %. For the same reason a short gear lost everywhere (`garage-*.slow`): on uneven ground
  it now pulls 2 % faster and a long one 1.5 % slower (`pull` in `garage.ts`), on layouts since R33 only; older ones drive as they did. A race saved on `garden-6`, `field-6` or `tree-house-6` with one of these gears goes on with the new value.
- **Edges where the ground goes on beside a raised road**: on the bed one drove off the blanket onto the mattress and fell through it. The blanket is rolled up along both sides now, and the steps to the harbour have walls.
- **The notice on the ground** says only how it drives where it is something else (`unnamed`): a rug that drives like grass is no grass.
- **Shared parts**: `site-things.ts`, `town-things.ts`, `room-things.ts` build the things from the shapes there are; the plain figures of §44 get a helmet.
- **Measured**: light graphics at most 120,000, 138,000 and 143,000 triangles. Computer cars put down anywhere (1,485, 816 and 12,426 starts): all find back, but for a single one at the castle gate that could not be repeated.
- **Saves**: `building-site-4`, `street-4` and `kids-room-4` stay for saved races; the hashes over 100 races on all older layouts are the same.
- **Not checked**: frame rate on real phones.

## 46. R36 as built (2027-01-02): bathroom, attic, factory and kitchen laid out wide

The last four places of the wish of 2027-01-01. With them every place but car park and skate park (the owner's two exceptions) lies on a land of its own with room around the road.

| Place | Layout | Size | Lap | Ground under the road | Heights |
| --- | --- | --- | --- | --- | --- |
| Bathroom | `bathroom-5` | 76 × 52 m | 230 m, 39–46 s | 22 % | −0.3 to 3.1 m |
| Attic | `attic-5` | 80 × 44 m | 272 m, 47–57 s | 27 % | −0.3 to 3.2 m |
| Factory | `factory-5` | 84 × 56 m | 305 m, 50–60 s | 25 % | −0.7 to 3.2 m |
| Kitchen | `kitchen-5` | 80 × 54 m | 286 m, 48–58 s | 23 % | −0.2 to 3.7 m |

No two have the same plan: the bathroom winds into the room and back, the attic lies in three rows, the factory winds inwards like a snail and out again, the kitchen has two floors.

- **Bathroom**: past the washing machine, through the flooded tray of the shower under two jets, over the folds of the bath mat, up a board onto the rim of a tub on feet and down into it, with the current past the ducks, up its far end and off onto a heap of towels, round the toilet, home under the wash stand through a slit in its curtain (2.3 m).
  Coloured towels hang over both ends of the tub, so the slope is seen, white on white (the owner, 2026-12-25: "Beim Verlassen der Badewanne muss man gegen eine Wand fahren"). Other ways: under the tub over drifts of fluff (2.4 %), through a laundry basket that has fallen over (2.9 %).
- **Attic**: over furniture under dust sheets, round by the leak in the roof, over nuts laid out to dry, through a wardrobe between the coats (2.4 m), up a heap of suitcases onto the tie beam, past the pendulum of a clock, off the end of the beam onto mattresses, back over rolled-up carpets and sawdust.
  Other ways: through a den of blankets with a string of lights (1.3 %), through the chimney, black with soot (3.5 %).
- **Factory**: over heaps of gravel, sand and earth, through a tunnel oven with glowing bars (2.5 m), between racks as high as houses, on a belt past four robots (a second one runs against it), a turntable, up a conveyor onto the catwalk, off its end into foam, under three presses in time, through the loading dock. A crane carries a coil to and fro above.
  Other ways: through a concrete pipe (2.3 %), through the stamping mill, where one press fills the whole way (3.2 %).
- **Kitchen**: over open drawers onto the worktop, across a hob whose burners light in turn, over a toaster that throws up its slices and every car on it, through the sink with its whirl, down an ironing board; then over spilled flour, through a cereal box (2.9 m), under the table where a robot sweeps, round the dresser. A cat sleeps on its cushion.
  Other ways: along a rolling pin that bridges the corner of the worktop (2.2 %), through the mouse's home in the plinth of the dresser (4.1 %).
- **Parts on the wide places** (`onWide` in `garage.ts`, replaces the `pull` of §45): with all twelve places new, most of the ground is loose and bends are few, so tyres for loose ground and long gears won nearly everywhere. On layouts since R33 tyres for loose ground are 3.8 % slower there than before and road tyres 2.5 % quicker (half of it for the truck, whose own tyres
  are fat already); short gears lose 1.4 % less, long ones win 1 % less on any ground, a light car 0.3 %. No part is now better by more than 1.5 % over all places, and each still has places it suits. Standard parts, computer cars and all older layouts drive as before; a saved race on a newer layout with other parts goes on with the new values.
- **New shapes** (`gfx/rooms.ts`): `tub` (sloping at both ends, `TUB_INSIDE` tells the road where), `curtain`, `cat`. Things of the places in `bath-things.ts`, `attic-things.ts`, `factory-things.ts`, `kitchen-things.ts`.
- **Straight edges for what has been laid** (`LAID` in `render3d.ts`): asphalt, tiles, boards, rugs and concrete end in a line, in every place; only loose ground frays. Cobbles in the town and play gravel in the kids' room are not named as a track of earth and gravel any more.
- **The hay loft of `field-6`** has its rails now: they were drawn up in the plan, but the rule for the main road opened them again, and a car fell through the floor beside the way. Only the edge of that one way changed, so a race saved on `field-6` goes on.
- **Edges**: the sides of the tub, rails on the catwalk, rulers along the worktop. Only the tie beam in the attic and the rolling pin have none.
- **Belts on the land** lie a little above the road, which itself lies above the ground there; before they would have been under it.
- **Measured**: light graphics at most 102,000, 82,000, 86,000 and 92,000 triangles at ten places of each lap. Computer cars put down anywhere (about 2,000 starts a place): all find back.
- **Saves**: `bathroom-4`, `attic-4`, `factory-4` and `kitchen-4` stay for saved races; the hashes over 100 races on all older layouts are the same.
- **Not checked**: frame rate on real phones.
- **Catching up, measured again** (`chase.slow`, three seeds a place): every race now goes to its end, one lap in the field and three to catch up; five laps of a wide place had been cut off after four minutes. A place is gained in 27 of 36 races from 3 s behind and in 27 of 36 from 6 s behind (about ±7 points; 26 and 25 with five laps cut off). Not evenly: in the skate park in none of six, in the car park in three of six.
- **Tests on slow machines**: laps of the wide places take longer, so `chase.slow` and `garage-*.slow` have a test for each track, and the garage a file for each car. What lies far along a lap is reached in the browser by way of a save (`driveOnFrom`), not by driving there.
