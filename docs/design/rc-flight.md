# RC Flyer — design

Status: P0 (concept, flight model, flyable prototype) in review (#192); P1 (timed mode, three aircraft, gamepad, menu) built on top. Package `packages/games/rc-flight`, game id `rc-flight`.
Decision record: `docs/adr/0023-rc-flight.md` (Proposed).

## 0. Owner decisions so far (quoted)

- 2026-12-24, idea: "Starte einen neuen Kontext für eine RC Flugzeug Simulation. Modi are free to fly, stunt, race, timed.
  Strecken sind Fabrik Hallen, brücken, Hochhausschluchten, +7 weitere. Sei kreativ. Design kann am RC Racer angelehnt sein"
- 2026-12-24, title: "Rc flyer" (chosen from RC-Flieger / RC Flyer, Foamwing, Balsa & Breeze), then "Weiter". Used in every language.

Name check (web search, not a legal or trademark search): no game with exactly this name was found. The term is descriptive and the
field is crowded with similar names (RC Plane 3, RC-AirSim, Real RC Flight Simulator), so confusion is the main risk.

## 1. Concept

Small foam model aircraft (span about 1.2 m, 40–60 km/h) fly through places that are large for them. Everything ships available from the
start; a flight ends when the player ends it (or a course is flown) and nothing starts by itself. Active leisure: practice of spatial
orientation and planning. A game with a simplified flight model, not pilot training. The picture is needed to fly: not playable
without sight, and the stage's label says so.

What sets it apart from other flying games is the pilot on the ground: one can fly the way models are really flown, from outside, with
left and right swapped when the aircraft comes towards one. That is hard, so the view from behind is the default.

## 2. Modes

| Mode | What it is | Ends |
| --- | --- | --- |
| Free flight (P0) | no goal, no clock, touch-and-go landings if one likes | when the player ends it |
| Timed (P1) | gates in order, alone; own best time per place and aircraft | last gate |
| Race (P2) | the same gates against 1–3 computer pilots, laps | player crosses the line |
| Stunt (P2) | figures are recognised, named and scored | after the chosen time or by the player |

**Gates** are flown through in order. Shape tells them apart, never colour alone: next gate = thick hoop with dark points under red balloons, the one
after = thin plain hoop; an arrow at the edge of the picture and the distance in metres point to a gate out of view. A missed gate stays the next one;
there is no penalty beside the time lost.

**Stunt scoring** must be explainable. A figure is recognised from the attitude's history (accumulated roll and pitch angle, height,
heading before and after). The result line names it and gives its reasons, for example "Loop: 10 for the figure, +4 round, +3 ended at
the same height". Low or through a bridge adds a named bonus. No multipliers, no chains, nothing is lost by stopping; the third time
the same figure counts less, and the display says so.

## 3. Ten places

| Place | Task of its own | Air |
| --- | --- | --- |
| Bridges (P0) | arches, a steel cage, hanging cables over a river | light wind, gusts |
| Factory halls | tight, indoors: gantry crane that moves, roof trusses, pipes, doors between two halls | none |
| High-rise canyon | height and corners: footbridges, washing lines, roof gardens | gusts along streets, down-draught at façades |
| Lighthouse cliff | gliding along the edge; the light turns | strong lift in front of the cliff |
| Palm house | glass roof, walkways, hanging plants, a fountain | warm lift over the beds |
| Container port | lanes between stacks; cranes move boxes and change the way | sea breeze |
| Fairground, closed | through the turning big wheel, along the roller coaster | light |
| Show cave | darkness with islands of light, narrow passages | none |
| Castle ruin | gateways, towers, a spiral round the keep; mist on the ground | swirls behind walls |
| Winter slope | cable-car cabins in motion, a slope that changes every height | snow drift, down the slope |

Everything is at toy scale and invented: no real buildings, skylines or layouts, no airliner shapes, no people in danger, nothing burns
or collapses. In the canyon a crash is a foam model bouncing off a wall. Moving things follow the flight's clock, so a save restores them.

## 4. Flight model (`physics.ts`, pure)

Six degrees of freedom at 60 Hz with two force steps per tick. World: x east, y north, z up; attitude as a quaternion.

- **Lift** `wing · V² · CL(α)`, linear in the angle of attack α up to the stall, then falling to that of a flat plate; it stands on the
  airflow, not on the wing. **Drag** `cd0 + k · CL² +` a large part when stalled. **Side force** by sideslip. **Thrust** falls with airspeed.
- **Controls** ask for a rate of rotation, scaled by airspeed squared (and a little propeller wash): slow means soft. Rates follow within
  about 0.1 s instead of through moments of inertia — the main simplification.
- **Tail** turns the nose into the airflow, **dihedral** rights a sideslip, a stalled wing drops on the lower side.
- **Wind** is data of the place; gusts are sines whose phases come from the seed and whose time is the flight's clock.
- Trainer: stall 6.3 m/s, cruise 11 m/s. Aircraft are data (`planes.ts`), see §13.

**Help** (`assisted`) moves the same control surfaces a player has; there is no second flight model.

| Level | Stick means | Let go |
| --- | --- | --- |
| Steady (default) | bank up to 49°, climb up to 29°; rounds out above the ground | flies level |
| Helped | rates; loops and rolls possible | rights itself |
| Manual | control surfaces, can stall | nothing helps |

The first two coordinate bends, keep clear of the stall and hold airspeed. Throttle at zero means motor off in every level, for landing.

## 5. Contact (`contact.ts`, `solids.ts`)

Places consist of boxes, balls, bars and walls with arched openings, with a signed distance; the same data is drawn. Seven points on
fuselage and wing are checked in each force step (at most 0.2 m apart), against solids found through a ground-plan index. Slow touches
glance off; the wheels roll, brake and steer. Harder ones are a mishap: 1.4 s of harmless tumbling, then the model is held for a second
where the way was free about two seconds earlier and thrown again. A second mishap within 8 s starts from the field, so nobody gets
stuck. Beyond the edge or the ceiling the aircraft flies back by itself and the display says so.

## 6. Cameras

Behind (default), on board, pilot on the ground (zooms with distance). From behind the horizon always stays level, and the camera is
pulled in when something would hide the aircraft. Nothing shakes. On board the horizon rolls; with reduced motion it stays level, the
view from behind is farther away and slower, propeller and ripples stand still. A dark spot marks the point straight below the aircraft.

## 7. Controls

- **Touch**: as on a real transmitter. Right thumb anywhere on the right half: fly. Left thumb: up and down the throttle lever, which
  stays, sideways the rudder. Quiet zone in the middle, gentle at first. Landscape and full screen; waits for a tap, then 3-2-1.
- **Keyboard**: arrows, W/S throttle, A/D rudder, C view, P or Escape pause, F full screen; letters work on every layout.
- **Mouse**: like one thumb. **Gamepad**: P1. **Inverted pitch**: a setting; default is up = climb.

## 8. Save format

`FlightState` version 2 (version 1 had no gates and no running clock; `migrateState` goes on with it as a free flight): seed, place, mode, aircraft, help, phase (`ready`, `held`, `flying`, `tumble`, `finished`), timer, clock, body
(position, velocity, attitude, rates), throttle lever, ground contact, the last free spots, counts. Saved on pause, hidden page, after a
mishap or landing and every 2 s. A restored flight is identical and paused; continuing counts down three seconds. Exact on the same
browser engine, plausible elsewhere (`Math.sin` differs), as for RC-Racer.

## 9. Graphics and performance

three.js 0.188.0, everything made in code. Static things become one mesh per material. Two levels; touch devices start light (no shadows
or bumps, 0.75 of the resolution, pixel ratio capped at 2). Automatic graphics steps down below 45 frames per second.
**Not measured: frame rate on real phones.** The container has software rendering only.

## 10. Tests

Exact tests for wing, airflow, controls, distances, sticks; properties for rotation, energy without thrust, and any input (valid state,
inside the area, no wing inside a solid); every place must have its passages open and its throw free; drawn shapes must lie on their
solids; saves go through `interpretSave`; view tests with a stand-in renderer. The e2e spec waits in the PR until registration.

## 11. Increments

P0 this. P1 one complete place: timed mode, three aircraft, gamepad, menu with pictures. P2 race and stunt. P3 the other nine places,
factory halls and high-rise canyon first (named by the owner). P4 tuning, statistics, sound with levels including off, all 16 languages.

**Sound (P4)**: each aircraft its own: the trainer a soft low hum that follows throttle and airspeed, the glider only wind. Rushing air and
gusts carry more information than a motor. A drone-like whine was rejected for RC-Racer and is avoided here.

## 12. Code that could serve RC-Racer too

`gfx/textures.ts`, `gfx/sky.ts` and `fullscreen.ts` are unchanged copies from RC-Racer; `gfx/batch.ts` has one addition (texture scale).
Alike but not equal: renderer set-up (materials, sky, quality steps), `keyOf`, automatic graphics. A shared package is the
orchestrator's decision; until then the copies stay in files of their own.

## 13. P1 as built (2026-12-24)

| Aircraft | Character | Stall | Cruise | Bank with help | Course, computer pilot |
| --- | --- | --- | --- | --- | --- |
| Trainer | high wing, rights itself | 6.3 m/s | 11 m/s | 49° | 60 s |
| Aerobat | low symmetric wing, strong motor, does not right itself | 6.4 | 13.5 | 60° | 48 s |
| Glider | span 2 m, small motor, sinks little | 5.0 | 9 | 43° | 68 s |

- **Times are kept per place and aircraft**, so no aircraft is the only sensible choice. Only flights through every gate count. The clock
  starts with the throw and runs on during mishaps, which cost about 2.4 s and the way back.
- **Course** (`course.ts`): gates with place, direction and radius; one counts when the middle of the aircraft goes through in its direction.
  Between them runs a line whose bends are as round as circles. Trees keep away from it.
- **Computer pilot** (`pilot.ts`): follows the line with the steady help and a player's sticks. In P1 it only tests courses (every aircraft,
  no mishap) and will fly the races of P2.
- **After the last gate** the time stands alone for 1.6 s, then results beside the aircraft, which circles over the field for 25 s.
- **Menu**: mode and place with a picture drawn from the place's own data; aircraft and settings on pages of their own.
- **Gamepad**: right stick flies, left stick moves the lever and the rudder, upper button changes the view; losing it pauses. Tested with
  made-up gamepad data only, not with a real one.
- **Tests per course**: room along the line, no bend tighter than 9 m, hoops touch nothing solid, flown by every aircraft.
