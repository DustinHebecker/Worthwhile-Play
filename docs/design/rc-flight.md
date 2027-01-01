# RC Flyer — design

Status: released (preview badge removed on 2026-12-30 by the owner), in all 16 languages. P0 (concept, flight model, flyable prototype) done (#192); P1 (timed mode, three aircraft, gamepad, menu) done (#193); P2 (race, stunt flying) done (#194); sound done (#195). Package `packages/games/rc-flight`, game id `rc-flight`.
Decision record: `docs/adr/0023-rc-flight.md`.

## 0. Owner decisions so far (quoted)

- 2026-12-24, idea: "Starte einen neuen Kontext für eine RC Flugzeug Simulation. Modi are free to fly, stunt, race, timed.
  Strecken sind Fabrik Hallen, brücken, Hochhausschluchten, +7 weitere. Sei kreativ. Design kann am RC Racer angelehnt sein"
- 2026-12-24, title: "Rc flyer" (chosen from RC-Flieger / RC Flyer, Foamwing, Balsa & Breeze), then "Weiter". Used in every language.

Name check (web search, not a legal or trademark search): no game with exactly this name was found. The term is descriptive and the
field is crowded with similar names (RC Plane 3, RC-AirSim, Real RC Flight Simulator), so confusion is the main risk.

- 2026-12-25, after testing on a phone: "Die Steuerung ist schon ganz gut, aber die Winkel sind beschränkt, gerade für den Kunstflug wäre es ja
  wichtig, dass auch Sturzflug und Denkrechtes steigen möglich sind. Auch Loopings und rollen sollte möglich sein." "Es sollte ein Karte mit
  einem Flugzeugträger geben. Erweiterte die Brückenkarte gerne noch etwas. Z.b. mit etwas gebauten im Hinterland, einem Zug der regelmäßig
  über eine Brücke fährt und ähnliches"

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

All places are 380 to 430 m long (section 28). Everything is at toy scale and invented: no real buildings, skylines or layouts, no airliner shapes, no people in danger, nothing burns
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
| Steady (default) | bank up to 54–72° by aircraft, climb and dive up to 49°; rounds out above the ground | flies level |
| Helped (default for stunts) | rates; everything possible | rights itself; holds a steep climb or dive, see §16 |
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

`FlightState` version 3 (1: no gates, no running clock; 2: one aircraft, no figures; `migrateState` goes on with both as they were): seed, place, mode, aircraft, help, phase (`ready`, `held`, `flying`, `tumble`, `finished`), timer, clock, body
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

Textures, sky, batching and full screen are in `packages/scene3d` and serve both games (ADR 0023). Alike but not equal, and therefore
still in each game: renderer set-up (materials, sky, quality steps), `keyOf`, automatic graphics.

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

## 14. P2 as built (2026-12-24)

**Race**
- 1–3 computer pilots, same aircraft type for everybody, same gates as the timed flight, once through. It ends when the player is through the
  last gate; the others fly on behind the results and the table follows.
- Computer pilots get the steady help and a player's sticks (`flyTo`), see the same wind and have mishaps by the same rules. Skill changes only
  the speed they hold (0.84 / 0.93 / 1.02 of the cruising speed); their line lies up to 0.8 m beside the course, drawn from the seed.
  No catching up by gifts.
- **Nobody gets stuck.** Aiming at a point of the line fails when it lies inside the tightest bend: the aircraft circles round it for ever
  (2 of 675 pilots, found in review). After 11 s without a gate the pilot therefore flies an approach (`homeIn`): round a free circle that leads
  into the gate's axis, then through. The course round the circle leads onto it from everywhere. Measured afterwards: 1 041 pilots in 347 races
  and 1 095 starts from random places, headings and banks, none stuck; the slowest needed 50 s to its next gate.
- Aircraft do not touch each other. At this scale contact would mostly be bad luck.
- After two mishaps before the same gate an aircraft is set down half-way to it, the player's too, so that nobody gets stuck.
- Of a race only the time is kept; it counts together with timed flights.
- The first gate moved 7 m towards the start, so that four aircraft reach it. `PlaceDef.edition` is part of the key of best times: those from
  before are not compared any more. Number and order of the gates are unchanged, so saved timed flights go on.

**Stunt flying** (`figures.ts`)
- Two minutes. Between two moments of calm flight (0.3 s nearly level) the turning is summed up: nose-up angle and roll angle. What comes near
  to whole or half turns and was upside down is a figure. A bend is none.

| Figure | Points | For it |
| --- | --- | --- |
| Loop / outside loop | 10 / 16 | +6 per further one |
| Roll | 6 | +4 per further one |
| Half loop up with half roll; half roll and half loop down | 12 | |
| Inverted flight from 2 s | 4 | +2 per second, 8 at most |
| Low pass under 2 m from 2 s | 3 | +1 per second, 8 at most |
| Through or under a bridge | 8 | |

- Kept height (3 m) and direction (23°) give 3 points each. From its third time a figure counts half.
- The line in the picture, the live region and the results name the figure and every part of its points. Nothing is multiplied, nothing
  taken away; a mishap ends only the figure under way.
- Stunt flying has its own choice of help, "Helped" or "Manual" (§16).
- **Help page** in the menu of stunt flying: every figure with a drawing of its way, its points and how to fly it. The recipes for the six figures
  in the air are flown by tests as they are written there.
- Measured from the height and heading of the throw if a figure begins right after it (at first from height 0, so that a half loop down
  counted as one up).
- **Limits**: a roll to one side and back without a calm moment in between cancels out; stall turns and spins are not known.

**Tests**: figures by numbers and flown by hand, bends and waves give none, points never fall (property); start line, ranking, set-down, race flown
to the end; all pilots come home with every aircraft at every skill, and quicker skills are quicker (slow test).

## 15. Sound as built (2026-12-25)

- **All computed** with Web Audio, no recordings. `sound.ts` (pure) tells from two ticks what happened and how propellers and air sound;
  `audio.ts` makes it audible. Rules and saves know nothing of it.
- **Not a drone.** A propeller is noise that swells with every blade, with a soft hum under it, one per aircraft, wavering a little. Trainer: slow
  soft flutter. Aerobat: growls when it pulls. Glider: mostly wind, a whistle, a whispering propeller. With the lever at zero the propeller
  is silent in every aircraft.
- **Air tells something**: louder and brighter with speed, louder close to a wall, a shudder in a stall.
- **Others** are heard by side and distance, higher when coming and lower when going. In the view of the pilot on the ground the ears stand there, too.
- **Events**: countdown, throw, gate, last gate, figure, landing, edge of the area, the three kinds of mishap. Hollow foam, nothing bursts.
- **Never needed**: each has its text or picture.
- **Off, quiet, normal (default), loud**: settings, a button under the picture and in the pause, M switches off and back. Only made after a press,
  silent in menu, pause and on a hidden page, suspended then to save the battery.
- **Measured** on rendered flights in Chromium: no sample clipped (highest peak 0.64 at "loud"); spectral flatness 0.43–0.81 for the ears with the
  aircraft (RC-Racer's rejected motor: 0.02).
- **Not checked**: how it sounds to a person and on a phone's speaker.

## 16. Steep flight as built (2026-12-25)

- **Why it felt limited**: the default help "Steady" stopped at 49° bank and 29° climb and allows no figure, in stunt flying too, unless one
  followed a hint in the menu.
- **Stunt flying** never uses "Steady" any more; its help is remembered on its own. In every mode the help can be changed in flight (H, a button
  under the picture and in the pause).
- **"Steady"** goes further: about 50° up and down, 54° (glider) to 72° (aerobat) of bank. Near the stall a climb flattens by itself.
- **"Helped"** holds its line when the stick is let go with the nose steeper than 50°, and finds the vertical when it is close to it. Up it does so
  while there is speed (the aerobat climbs vertically as long as one likes), down while there is height: `canDive` reckons the height a pull-out
  needs and starts it in time. It minds ground and water, not trees or bridges. The player's stick always comes first.
- **Computer pilots** still bank to eight tenths of what the help allows, about as before.
- The ceiling of the bridges is 80 m instead of 50.
- **Tests**: vertical climb and dive for every aircraft, pull-out over water from 30 to 70 m, rolling while climbing vertically, help per mode and
  in flight.

## 17. Behind the bridges as built (2026-12-25)

The owner: "Erweiterte die Brückenkarte gerne noch etwas. Z.b. mit etwas gebauten im Hinterland, einem Zug der regelmäßig über eine Brücke fährt
und ähnliches".

- **Place**: a village with a church, fields, a farm with barn and silo, roads between the bridges, a station. The stone bridge carries a railway
  that comes out of a tunnel and vanishes in another. All own design.
- **The train**, a small steam engine with three coaches, crosses every 46 s, once each way; the first about ten seconds after the throw. It
  whistles before the viaduct, is heard from near and can be hit. A **balloon** rises and sinks behind the village, a **motor boat** circles on the river.
- **Movers** (`PlaceDef.movers`) are a function of the flight's clock and nothing else. So a saved flight finds the train where it was, the pause stops
  it, it waits for the first throw, and the save format is unchanged.
- **Setting back** looks four seconds ahead: if anything that moves would come near the free spot or the first way from it, the aircraft starts up to
  20 m higher, else at the field.
- **Decks** (`Thing.deck`) are boxes one can land on: the roads of all three bridges and the platform.
- **Strips** are flat things on the ground (roads, fields, rails), `soft` things are only drawn (smoke, windows).
- **Course, edition 3**: the gate at the viaduct lies above the train, its neighbours moved a little. Same number and order, so old saves stay valid.
  Best times of edition 2 are kept but not compared.
- The assistance does not mind the train, as it does not mind trees.
- **Tests**: `movers.test.ts` (timetable, hits, whistle, nobody set back in front of the train, landing on a bridge); a real save of the published
  version 3 at a spot where a house stands now loads and flies its race to the end.

## 18. Aircraft carrier as built (2026-12-25)

The owner: "Es sollte ein Karte mit einem Flugzeugträger geben." It comes in addition to the ten places planned first.

- **Place**: an old ship at anchor, kept as a museum: dressed with small flags, unarmed, three covered propeller aircraft on deck. Rocky islets, a
  lighthouse, buoys; a tug and two sailing boats go round, the antenna on the mast turns. Own design after no real ship, without name or number.
- **Landing**: the flight starts on the deck, into the wind. Rings with a cross mark where to land; form, not colour, tells where. In stunt flying a deck
  landing gives 10 points and 4, 7 or 10 more inside the three rings. In every mode the text under the picture says how far one stands from the middle.
  Proven by tests for every aircraft: with "Steady" by steering at the rings with the motor off, with "Helped" as the help page says.
- A deck's top is ground for contact: hard landings are judged like those on a field (3 m/s), its edges stay solid.
- **Ways through**: the hall under the deck, open from bow to stern and at the sides, and an arch of rock. Both count as fly-throughs; the
  figure is called so now instead of "Through the bridge".
- **Course**: 12 gates, through the arch and once through the whole hall. All computer pilots come home with every aircraft at every skill (slow test).
- `PlaceDef` got `sea` (open water to the horizon), `target` (the rings) and `sock` (where the wind sock stands). The save format is unchanged; the new figure
  `deck` and the reason `centre` are additions.
- **Not checked**: how hard the landing feels on a phone; frame rate there.

## 19. Six aircraft, and help that comes with them (2026-12-25)

The owner: "Der Default für die Steuerung sollte auch vom Flugzeug abhängen und das höhenruder standardmäßig invertiert." and "ich hatte nur nicht gesehen,
dass es verschiedene Einstellungen gibt".

| New aircraft | Character | Cruise | Help it comes with |
| --- | --- | --- | --- |
| Biplane | two short wings with struts and wires; slow, very nimble, small loops | 10 m/s | Helped |
| Flying wing | swept, no tail, propeller behind; the fastest, hardly any rudder | 14 | Helped |
| Seaplane | high wing on two floats; lands on water and takes off from it | 10.5 | Steady |

Trainer and glider come with "Steady", the aerobat with "Helped".

- **Help per aircraft** (`PlaneSpec.help`, `Setup.assists`): the player's own choice counts more and is remembered for each aircraft. Stunt flying keeps its one
  choice. A help other than "Steady" chosen before this change counts for all aircraft.
- **Elevator**: stick down climbs, as on a real transmitter, for thumbs, keys and gamepad. Whoever chose the other way before keeps it.
- **To be seen**: help is on the menu's first page with a sentence on what it means. The panel before the throw and the pause show help and
  elevator as buttons that change them. The throttle bar has its name above it.
- **Floats** (`PlaneSpec.floats`): water carries them, with the same limits for a hard landing as wheels on land. Water brakes a fast float more than a slow one.
- Slow course checks are one file per place (`race-<place>.slow.test.ts`), so that they run side by side; a test makes sure none is missing.

## 20. Factory halls as built (2026-12-25)

- **Place**: two large halls of brick and steel with a yard between them. The big one (100 × 56 m, 22 m to the roof, 28 below its raised middle) has columns in
  two rows, trusses, a crane that goes up and down, presses and tanks at the sides, and a hole in the roof to climb out of. The long one (130 × 44 m) has
  shelves and a small truck that drives round. Doors at the ends and towards the yard, all with yellow frames. Outside a chimney, round tanks, silos, wagons.
- One can land on the roofs. Inside there is no wind (`PlaceDef.shelter`). The course of 12 gates leads through both halls and ends above the roof.
- **A gate inside a hall** cannot be reached from above. A computer pilot that missed one flies to the last gate before it that can (`entryOf`) and follows the line
  through the door from there.
- **Speed**: a tick with four aircraft took 0.50 ms with 1,350 things, now 0.16 ms: things are sorted by their extent instead of a ball around them, decks are looked
  up by their edges.
- Pictures of places in the menu are images made once, not hundreds of live SVG parts.
- `PlaceDef` got `green` (where grass grows), `shelter`, `round` (circle after the last gate where the start is too tight).

## 21. High-rise canyon as built (2026-12-25)

- **Place**: an invented town. Three avenues and three streets between 23 houses of 24 to 66 m, and more of them in the haze. Footbridges of glass, an elevated railway that
  passes every 38 s, a house over a street, a building site one flies through between the floors, its crane turning, an alley with washing lines,
  roof gardens. Four small cars, an airship, a cradle for cleaning windows. Nobody is to be seen but the pilot in the park.
- **A roof with rings** to land on. The figure is called "Spot landing" now, as it counts here and on the aircraft carrier.
- **Wind**: along the avenues a little stronger, in the streets across less than half, free above the roofs.
- **Course**: 13 gates round eight corners, rising from 8 to 38 m.
- **Lost computer pilots**: between houses hardly a gate can be reached from outside. One that has lost its way and would have to go back more than two gates is
  set down on the way to its gate (`stranded`), as after two mishaps.

## 22. Twelve aircraft: jets, passenger aircraft, flying boats (2026-12-25)

The owner: "Die Flugzeugvorschläge finde ich gut, ergänze bitte noch eine F22, F35b/C, A320, A380, v22, cl 415, Dornier do X, xfv 1". This first half flies like
the others; the ones that hover (after F-35B, V-22 and XFV-1) need an addition to the flight model and follow.

| Aircraft | After | Character | Cruise | Help |
| --- | --- | --- | --- | --- |
| `stealth` | F-22 | two jets, steers with its blast, stalls late | 14 m/s | Helped |
| `deckjet` (until 2026-12-25, section 29) | F-35C | one jet, broad wing, slow enough for a deck | 12.5 | Helped |
| `twinjet` | A320 | calm, heavy | 11.2 | Steady |
| `jumbo` | A380 | two decks, four engines, slow in bends | 10.4 | Steady |
| `scooper` | CL-415 | boat hull, two propellers, lands on water | 10 | Steady |
| `flyingboat` | Do X | twelve propellers, lands on water, the slowest | 9.4 | Steady |

- **Model aircraft after types, not copies**: unarmed, without emblems, liveries or makers' names; the game calls them by names of its own.
- **Names** (2026-12-25): the owner was asked whether the aircraft keep names of our own or get the real type names, and answered "Andere Typnamen". Read as: no real type names, but
  designations that sound like a type, made up by us. This reading is ours; the owner can correct it. The nine after real types keep their describing word and get a number of one series,
  WPF for "Worthwhile Play Flyer"; the first six stay as they are.

  | Aircraft | Designation |
  | --- | --- |
  | `stealth` | WPF 73 |
  | `deckjet` | WPF 56 |
  | `liftjet` | WPF 43 |
  | `twinjet` | WPF 230 |
  | `jumbo` | WPF 610 |
  | `scooper` | WPF 28 |
  | `flyingboat` | WPF 912 |
  | `tiltrotor` | WPF 36 |
  | `tailsitter` | WPF 11 |

  Web search before choosing: PJ-2 (flying boat of the US Coast Guard), DT-5 (Douglas), GB-12 (glide bomb) and HT-1 (several aircraft) exist, TJ-7 is close to JJ-7 and J-7, RCF stands in the
  article numbers of a maker of foam model aircraft. For WPF, alone and with these numbers, no aircraft, drone or maker of models was found; one airliner had it in its registration
  (Z-WPF). A web search, not a trademark search.
- **Passenger aircraft are not offered in the high-rise canyon** (`PlaneSpec.notAt`), because of the pictures it would bring to mind. The menu says so; the player's choice comes back at the
  next place.
- **Shapes are data** (`airframes.ts`): hull sections, surfaces with their moving parts, engines, propellers. 3D model and menu picture come from it.
- All courses are flown by computer pilots with every aircraft offered there, without a mishap.
- **The edge of the area** (found in review: the stealth jet did not come back): the way back is flown with 64° of bank at most and without throttle while it is fast, and fast aircraft are
  turned round up to a second earlier. Checked for every aircraft, side and speed at every place.

## 23. Fifteen aircraft: three that hover, and a tank (2026-12-25, state version 4)

| Aircraft | After | Character | Cruise | Help |
| --- | --- | --- | --- | --- |
| `liftjet` | F-35B | turns its nozzle down | 13 m/s | Helped |
| `tiltrotor` | V-22 | turns both rotors up | 10.5 | Steady |
| `tailsitter` | XFV-1 | stands on its tail, all of it turns | 12.5 | Helped |

- **One button** on the picture (key E, the lower gamepad button) switches between hovering and flying forward. It is there only for aircraft that have such a device; its label says what it
  does next.
- **While hovering** (`hover.ts`) the thrust carries the aircraft. The stick moves it ahead, back and sideways, the rudder turns it, the throttle climbs or sinks: its middle holds the height and
  is marked on the lever. The sink speed is limited to what the wheels bear. All three helps hover alike: without a controller no model aircraft of this kind stays in the air either.
- **The change** takes under two seconds up; doors and flaps brake meanwhile, so that they stand still within 15 to 25 m. Down, `tilt` goes only as far as the wing already carries, so little height is lost.
- **At the edge** it flies back forwards. After a mishap it starts in forward flight. No stall warning and no low pass while hovering.
- **Computer pilots never hover**; they fly these three like any other.
- **The tank** of `scooper` (after the CL-415): it fills in two seconds of skimming over water and is empty 1.2 s after the button. There is no fire and no task: it is for the look.
- **State version 4**: every aircraft has `on` (the button), `tilt` (0 forwards, 1 up) and `load` (0 to 1). Flights of versions 1 to 3 get `false, 0, 0`; the stored examples of all three
  versions are tested through `interpretSave`.

## 24. Lighthouse cliff (2026-12-25)

- **The coast**: `edgeAt(x)` says where the land ends, with a bay and a headland; from there the ground falls 22 m within 9 m. A cleft cuts in from the sea and climbs to the meadow, a
  rope bridge hangs over it. In the sea needles and an arch of rock. In the bay a jetty, bathing huts, a goods lift whose basket goes up and down; on the headland the lighthouse, whose
  lenses turn once in eight seconds. Own design after no real coast.
- **Rising air** (`PlaceDef.rise`, `riseAt`): up to 2.9 m/s, strongest 4 m in front of the edge and 4 m above it, gone 45 m out, 30 m above and at the water; it sinks a little 20 m behind the edge.
  The glider stays up without its motor as long as it flies to and fro along the edge, and loses about 15 m a minute above the open sea. Both are tested.
- **Gulls show where it carries**: five of them sail in the rising air. They are only drawn; nothing can hit them.
- **Course**: 14 gates: over the meadow, round the lighthouse, down to the arch, between the needles, up over the western cliff and down the cleft below the bridge.
- `PlaceDef.stone` is the colour of steep ground; the menu picture now takes the slope in both directions.
- **Hovering stops in half the way** (from the review of #207): the thrust turns up in 1.7 s, the aircraft may lean back more, and doors and flaps brake while it turns. `liftjet` stands after
  about 24 m instead of 45 and rises 1 m instead of 6.

## 25. A menu that stays short (2026-12-25)

With five of ten places and fifteen aircraft the first page had grown to two and a half phone screens above the button to start.

- **Cards show a picture and a title**, two in a row on a phone, four on a wide screen. The text of the chosen card stands once below them; each card keeps its own for screen readers.
- **The button to start stays in view** in a bar at the lower edge; on the page of aircraft the text of the chosen one and the way back are in it too. Sideways on a phone they stand side by side.
- Place and mode stay on the first page (owner's hint from RC-Racer). What gets the keyboard's focus is scrolled clear of the bar.

## 26. Container port (2026-12-25)

- **The yard**: eleven blocks of containers, three long and five wide, one to five high; lanes of 13 m between them, cross lanes of 16 to 24 m. A shed open at both ends stands in the
  twelfth block's place, a gate of containers across the northern lane. At the quay a ship with a gap between its bays, three tall cranes over it. Own design after no real port; ship and
  containers bear no names.
- **Cranes change the way** (`works`): the yard crane takes three containers one after the other into the alley of the middle block and back again, one every 22 s, a round in 132 s. The
  alley is open to the ground, then narrower, then a wall of 7.8 m one flies over. The crane at the ship takes one container ashore and back in 44 s. Everything is a function of the
  flight's clock, so a stored flight finds every container where it was. The course does not lead through the alley: it is flown in free and stunt flying.
- **Ropes** hang in pieces of 2.5 m; a piece is seen only while the hook is below it.
- **Drawing**: one solid for each group of equal height, a skin for each container, ribs and doors at the outer rows only.
- **Speed**: movers that are only drawn (ropes, gulls) are no longer placed when solids are looked for. One tick of a race of four took 0.36 ms in the port on the build machine, 0.13 to
  0.24 ms elsewhere.
- **Course**: 14 gates: along the quay road, through the gate of containers, back through the yard, round the bow of the ship, over its deck below the crane, through the shed.
- **Wind** from the sea; between the stacks less than half of it.
- **After the last gate** (found in review: the pilots turned back into the roof of the shed): whoever comes through it flies 24 m straight on along its axis (`homeward`) before the wide
  circle begins, at every place. The slow check of each place follows every aircraft for 40 s after the last gate.

## 27. Winter slope (2026-12-25)

- **The hill** falls 42 m from west to east down to a frozen lake, a wide hollow with humps: the height above ground changes all the way. A snowy forest, a piste with poles, a few
  houses, rocks that look out of the snow. It is the day before the season opens, so nobody is about. Own design after no real place.
- **The cable car**: eight cabins go up on one side and down on the other, 3.2 m/s, a round in 114 s; the rope sags between three pylons. They come and go only inside the stations. The
  course leads below the rope twice.
- **The gallery** against avalanches: a roof on pillars over a road that runs on a level terrace; one flies through it.
- **The wind flows down the hill** (`rise`): near the ground it follows the slope and pulls down, higher up it blows level.
- **Falling snow** (`PlaceDef.snow`): 900 flakes, 350 in light graphics, in a box that repeats around the camera; only drawn, and none with reduced motion. The same mark gives the
  ground its colour.
- **Course**: 11 gates, nearly all of it downhill. A first version climbed back through the forest and led into the gallery right after a fast descent; half of the aircraft failed there.

## 28. Larger places with a clear edge; the hover without throttle (2026-12-25)

The owner, after flying the first five places: "Bei den high rises kann ein erreichen des Kartenendes in ein crashen in ein Gebäude führen. Ich denke die Karte muss größer und das Ende
der Karte sollte ein padding aus efhs haben, damit das optisch klar wird und man nicht in häuser gelenkt wird." - "Der Hoverjet erhält Geschwindigkeit obwohl der throttle auf 0 steht wenn
man von Hover auf Forward flight stellt." - "Alle Karten sollten größer werden." ("efhs" is a slip of the keys; read as: some strip without buildings.)

- **Why it crashed**: the high-rise canyon ended at 120 m, its houses went on to 172 m; whoever was turned round flew between them.
- **Every place is about 2.5 to 3.5 times as large** (half sizes 190 to 214 by 150 to 204 m instead of 115 to 130 by 75 to 104). New around the old middles: lower quarters and a park round the
  high-rises; a second stone bridge, a footbridge, farms and woods at the bridges; a research platform to fly under, islets and boats at the carrier; goods sidings, tanks, a gas holder and
  houses at the halls; a village and farms at the cliff; more blocks, tanks and a tanker at the port; forest and farms at the winter slope. Gates stay where they were, best times stay valid.
- **The clear strip** (`BELT`): 40 m inside the edge and 40 m beyond it stand no solid things. Its line is marked by posts with balloons, orange with a white ring and white with an orange
  ring in turn, over water on buoys (`borderOf`, only drawn).
- **The way back** leads straight over the edge again instead of towards the middle, climbs at once where the ground ahead comes near, and turns round the lower side where a hillside stands on
  the other.
- Tested: nothing solid in the strip at every place; at every post of the border an aircraft flies out, low and higher, straight and slanting, and comes back without touching anything,
  with a second and a half of free flight after that.
- **The hover without throttle**: on the way to forward flight the automatic pulled with three quarters of the thrust whatever the lever said. Now the lever
  sets the speed it goes for (`paceOf`: enough for the wing from half of its first place on, little near zero). Is it faster than that and the wing does not carry yet, the thrust turns back up and it
  brakes: cut at any moment of the change, it stands and sinks; with throttle it takes the change up again. This also holds near zero, a thumb rarely meets it exactly. Measured over four places,
  three helps and six moments of the cut: at most 1.2 m/s gained at 0 and 2 % (before: up to 17), no mishap. Once the thrust points ahead it stays there: a glide never becomes a hover by itself.
- **Speed**: decks are looked up by squares of the plan; one tick of a race of four in the port takes 0.2 ms instead of 0.36, although it has more containers. The ground is drawn finely up to
  116 m from the middle, coarser outside.
- **Picture**: triangles in light graphics before and after: bridges 45,000 to 77,000, carrier 14,000 to 23,000, halls 50,000 to 51,000, high-rises 52,000 to 53,000, cliff 36,000 to 60,000,
  port 56,000 to 90,000, winter 44,000 to 71,000; draw calls stay the same within three. Trees far from the middle have simpler crowns, level ground has few triangles.
- **Edge measured** the way the review did (1,000 tries for each place, starting 20 to 32 m inside, low, heading out): 0 mishaps of 6,997 while the game steers, before 26 % in the high-rises.

## 29. Landing gear that moves; the carrier jet is gone (2026-12-25, state version 5)

The owner: "Ich denke der Carrier Jet ist redundant." - "Wo relevanten wäre Fahrwerk rein und raus fahren noch eine Option."

- **Which**: `stealth`, `twinjet`, `jumbo`, `liftjet`, `tiltrotor`, and `scooper`, an amphibian with wheels for land. The others have fixed wheels, floats, a boat hull or stand on their tail.
- **A button** beside the one for hovering or water (key G, the left gamepad button) takes it up and puts it down in 1.2 s. The HUD says "down" or "moving"; when it is up only the button
  speaks. A motor hums, a latch clicks.
- **What it is for**: down, it brakes a little; the wheels are needed to roll. An amphibian that touches the water with its wheels down is held back.
- **Forgetting it is no mishap**: the aircraft slides to a stop on its belly, the motor rests, the landing does not count and brings no points. When it lies still the gear comes down by
  itself and one can start again. Nobody fails because of a forgotten lever.
- **With "Steady" it works by itself** (`self`): up a second and a half after the start, down below 8 m when the throttle is closed or the aircraft comes down on the spot. Whoever presses the
  button takes it over for the rest of the flight; choosing "Steady" again gives it back. Computer pilots leave it to itself. Over and on water the amphibian leaves its wheels up.
- **The carrier jet** (`deckjet`, "Trägerjet WPF 56") flew much like the hover jet and is no longer offered (`RETIRED`). Stored flights with it go on with the hover jet, its rivals too; the
  choice of aircraft and of its help goes over as well. Best times flown with it are kept on the device but not shown, since another aircraft did not fly them. The owner only said "ich denke":
  it can be brought back.
- **State version 5**: every aircraft has `gear` (meant to be down), `wheels` (how far, 0 to 1) and `self`. Flights of version 4 go on in the air with the wheels up, so as fast as before.
  `save-v4.json` was written by the published code: a race with the carrier jet.
- **The high-rises** got 8 m more on every side: the quickest jet came within a second and a half after the turn close to the first house.

## 30. Palm house (2026-12-27)

The owner: "Fang mit den nächsten Karten an. Bisher läuft alles flüssig bei mir" - so the detail of the larger places stays, and the four remaining ones follow one after the other.

- **The house**: a hall of 80 x 60 m, 38 m high, with a round roof, and two wings of 80 x 32 m. One flies through it from end to end and across, below a gallery on slim columns, and climbs out
  where the roof stands open over the fountain. Palms up to 23 m, hanging baskets; cacti on sand in the west wing, a basin with lilies in the east wing, a gantry that waters. Doors have
  brass frames. Around it a garden: a lake with a bridge of three arches, clipped hedges with flowers, a maze, a nursery, a pavilion. Own design after no real house.
- **Warm air** rises over the beds with up to 1.5 m/s and comes down over the ways, weaker towards the glass. A glider that circles over a bed without its motor keeps its height; outside it
  loses 5 to 8 m in twenty seconds. No wind inside.
- **New pieces**: `Pane`, a flat plate at any angle (curved roofs, slopes); `Thing.clear`, glass one sees through; `draw: 'palm'`; `PlaceDef.lake`, water away from the middle.
- **Course**: 16 gates, along the lake, through both wings and the hall, round the garden and once more across the hall, finish above the roof.
- **Drawing**: bands of level ground get fewer triangles also where a place is not level everywhere. The menu picture shows what stands under glass.

## 31. Fairground (2026-12-27)

- **The day before it opens**: shutters down, nobody about, the rides run empty to try them out. So nobody is in danger, and everything may still turn. Own design; nothing bears a name.
- **The big wheel** (38 m) is a ring that rolls in a stand, without hub or spokes: its middle is free at any moment, and the course leads through it. The old small wheel behind the lane has
  spokes that sweep through its opening, one every 6.5 s: for free and stunt flying.
- **The roller coaster**: 419 m of track with a lift, a drop and a loop of 9 m radius the course leads through. Four cars go round in 57 s, as fast as the height they lost makes them;
  position, heading and pitch follow the flight's clock (`carAt`).
- **More**: a circus tent open at both ends, a lane of stalls below strings of lights, bumper cars under a low roof, chair ride, carousel, swing boat, a free-fall tower, a ghost house, a slide.
- **Movers may lean** (`Pose.pitch`, `Pose.roll`): cars in the loop, the swing boat, wheels. Where a mover is gets worked out once for each moment, and parts too far away are left out early.
- **Course**: 15 gates. All 14 aircraft are offered.
- **Menu pictures** draw level ground and what lies flat on it first.

## 32. Show cave (2026-12-27)

- **A hill with caves in it** (`rock.ts`): two surfaces over the plan, the hill's top and the roof of the caves, in squares of 2 m; between them is rock. The same triangles are drawn and hit, so
  what one sees is what one hits. The hill's top counts as ground from above: one can land on it; whoever flies into the slope crashes.
- **Halls**: dripstones with a small train, a lake below an opening to the sky, crystals, a southern hall. Passages of 20 to 22 m join them; four mouths lead outside.
- **Light**: 23 lamps on posts, 13 coloured ones, daylight at the mouths and below the shaft. It is worked into the colours once (`lightAt`, `dim`), so it costs nothing in flight. What no lamp
  reaches keeps a fifth of the light: walls can always be seen. Inside, the exposure goes up a little and the haze goes away. Aircraft and hoops stay bright.
- **No sun under the rock**: the shadow map covers only 52 m around the aircraft, beyond it the sun shone on the floor (found in the review of #222). What lies under the rock is drawn with the
  same materials without that light (`sortSunlit`), in every quality.
- **The way out**: green arrows on both walls of the passages that lead outside (shape and place tell it, not colour alone).
- **No wind inside.** The course of 15 gates leads through all halls but one side passage and out in the north; 14 aircraft are offered.
- **Menu picture**: the hill counts as ground there, mouths are dark holes.

## 33. Castle ruin (2026-12-27)

- **The hill** carries a court with a gatehouse, a wall that is whole in the south and broken in the north, eight-sided towers and a keep of 38 m, hollow, with windows one flies through. A
  bridge crosses the ditch before the gate. The postern in the east has a grating that is open for 12 s, comes down, stays shut for 8 s and goes up again: for free and stunt flying.
- **In the valley** an abbey without a roof, flown through lengthways, an aqueduct (section 35), a windmill whose sails turn, a village, a pond. Own design after no real castle.
- **Course**: 17 gates: over the bridge and through the gatehouse, once and a half round the keep in a rising spiral, down into the valley, through abbey and aqueduct, back over the gatehouse.
- **Wind** from the west rises before the hill and before the keep and sinks behind them, up to 2.6 m/s; between the walls less than half of it is left.
- **Mist** (`PlaceDef.mist`): soft flat patches on low ground, two or three above each other, that drift slowly; only drawn, still with reduced motion.
- With it all places of section 3 are built, and the aircraft carrier the owner asked for: eleven.

## 34. A menu that opens at once (2026-12-27)

- With eleven places the page stood still for more than a second on a slow phone while it opened (found by the orchestrator): every place was worked out as soon as the game was loaded, and all
  pictures were drawn in one go.
- **A place is worked out when it is first asked for** (`lazy.ts`, `once`): its things, and the hill of the cave.
- **Pictures come one after the other** once the menu stands, the chosen place first, in steps of their own (hill, things, picture), into frames of the same size. They wait while one flies.
- **Measured** in a phone's view with the processor slowed down four times, built version, three fresh starts before and six after: longest pause 1,049 to 1,139 ms before, 142 to 237 ms after; the button to start is
  there after 0.44 to 0.66 s instead of 2.0 to 2.5 s; nothing moves any more (layout shift 0.16 before, 0 after). All pictures are there after about 2.4 s.

## 35. An aqueduct from end to end, and stones that look like stone (2026-12-27)

- **The owner's remarks** after flying both new places: the aqueduct is rather short and unfinished, and the stalagmites look like plants. They were straight, pointed cones, in shades of grey
  not to be told from firs.
- **The aqueduct** now begins at a spring house on a hill of its own in the north-west and runs for 215 m in three legs, with a tower at each bend, over the ditch into a tower of the castle's wall: eleven
  arches instead of four, piers with broad feet, a channel with water. The arch of the course and all gates stay where they were (`edition` unchanged), eight arches count as openings one flies through.
  For this, `arches` may be turned about their middle (`yaw`).
- **Dripstones**: what stands (`draw: 'stump'`) grows in groups of three to six on a low mound, run into each other, each lower than the one before: uneven tiers with sharp hanging rims, ribs all
  round, narrower towards the top, which is broken off slanting. A first version, smooth columns with round tops, was turned down in the review of #226: their outline was unfit for a family site. Tests hold the
  shape and the groups. What hangs (`'drip'`) tapers, pillars (`'pillar'`) widen at both ends. Limestone is grey and white; the lamps give it warmth.
- **Crystals** (`draw: 'crystal'`) have six flat sides, each in its own light, a point and a lump of rock at their foot; they were thin sticks before and looked like tufts of grass in grey.

## 36. Crystals as they grow, arrows on the rock, full screen by touch (2026-12-28)

- **Rock crystals** looked too much alike and so not natural (the owner): 17 bunches of six in a ring, each with its longest in the middle. Now up to 17 bunches of very different size lie at uneven distances
  all over the hall, with three to ten crystals each: many short, few long, needles beside thick ones, upright to almost flat. Each has sides of unequal width, a slanting point beside its
  middle or a broken one, is milky at its foot and clear at its tip. The colours are those of quartz: mostly clear and white, some violet, some smoky. The dripstones stay as they are.
- **Arrows** to the ways out are painted on the rock: every stroke follows the wall. They stood at a fixed distance from the middle of the way before and hung in the air where the passage is wider.
  Where a stone would hide one it moves along the wall. Each wall has one or two.
- The black and white picture that led to section 35 came from the night mode of the owner's phone; pictures in shades of grey are no rule for development.
- **Full screen**: "Das Spiel sollte im Vollbildmodus starten", then narrowed on the same day for both games: "Racer und fly nur auf Touch geräten im Vollbildmodus". So a flight fills the screen from its start
  by touch; elsewhere it starts in the page, and full screen comes by the button or, for every flight, by the option in the menu. A browser allows it only on a tap or key of the player, so the menu before it stays
  in the page. Leaving by the button counts for this flight only (before, it was kept for good without being said); for good it is switched off in the menu. The wish has a new name in the store (`fill-screen`), so
  that a forgotten tap on the old button does not count any more.

## 37. All 16 languages (2026-12-28)

- **The owner's decision** (2026-12-28, asked by the orchestrator whether RC Flyer shall be translated into all 16 languages now): "Ja übersetze bitte."
- **Texts**: `src/locales/<locale>.ts`, one file for each locale, typed against the English keys (218 each). They are **machine made and not checked by native speakers**; the owner knows that.
- **Same words as RC-Racer** where both have them (view, graphics, sound, pause, full screen, difficulty). One word for each thing within a language: throttle, landing gear, hover, gate, the stick's "climb" and "dive".
  In Arabic the throttle is called engine power, because the usual word for it reads like a fuel gauge.
- **Points** are plain numbers without plural forms: languages with several forms name the thing first ("Punkty: 5").
- **Tests** (`locales.test.ts`, for every locale): the same keys and placeholders as in English, names of the aircraft kept, a value and its unit do not part at the end of a line, letter keys named as they work, no
  sentence left in English. Numbers were compared by script once.
- **Layout check** (Chromium, all 16 locales, touch, 320 x 640, 412 x 880, 640 x 320 and 880 x 412: all pages of the menu, all modes, flight with hover and gear buttons, countdown, pause, results): a script looks for texts
  that are cut off, stick out or lie on each other; it was tried on faults put in on purpose. Found and mended: values parted from their units, words in cards broken anywhere (soft hyphens now, where browsers
  have no rules for hyphens).
- **Arabic** runs from right to left; throttle lever, thumbs, pointer and aircraft keep their sides. Letter keys work on every layout through the shared `shortcutKey`.

## 38. Help within reach while flying (2027-01-01)

- **The owner**: the help should be changeable during the game, best by another button at the top beside the one for the view. Until now this went by the H key, by a button below the picture and in the pause; in full
  screen on a phone only the pause was left.
- **A fourth round button** between pause and view goes through the levels (steady, helped, manual; in stunt flying the last two). Its sign is a control stick above two dots: two filled for steady, one for helped, none for
  manual, so that shape tells it and not colour. The new level is written beside the values for 3 s (`HELP_SECONDS`). It is remembered for the aircraft, as before.
- On screens up to 32 rem wide the round buttons stand two by two; the values beside them get more room than before.

## 39. Helicopters, drones and a gyroplane (2027-01-01)

- **The owner**: "Wäre es denkbar auch Helikopter, dronen etc. zu ergänzen ohne Karten oder Steuerelemente wesentlich zu ändern?", then "Hubschrauber und Flugzeuge sollten nicht im gleichen Wettbewerb gegeneinander
  antreten. Das löst das Abstimmungsproblem und ist realistischer." The five types proposed were accepted, the gyroplane to count as an aeroplane; five more were asked for. No place and no gate has changed.
- **Ten aircraft** (own shapes, no emblems, unarmed; real names stand only here). Aeroplane: `gyro`, a gyroplane. Helicopters and drones: `heli`, a light one; `coax`, coaxial (Kamov's layout); `tandem`, after the Chinook;
  `synchro`, intermeshing rotors after Kaman; `seacopter`, after the Sea King, lands on water; `firecopter`, with a tank; `crane`, after the Skycrane, with a crate; `camdrone`; `racedrone`.
- **Two classes** (`classOf`: `wings`, `rotors`). In a race all fly the player's type anyway, and best times are kept by type. Only the best stunt flight was shared by all aircraft of a place: it is kept per class now. What is
  stored under the old name belongs to the aeroplanes. The list of aircraft is parted in the same two groups and says so in one line. Places, modes and pages are the same for both.
- **Flight** (`src/rotor.ts`, pure): lift along the upright axis of the aircraft, air drag, rates that follow the sticks. One rotor with a tail rotor pulls the nose round when its lift changes (felt in "Manual" only); two that
  turn against each other do not. Not modelled: ground effect, vortex ring, autorotation. The heading comes from `aheadOf`, the direction of the nose without the lean: the plain heading jumps when a drone leans far over.
  Correcting a strong lean also turns that direction a little (77° became 21° within four seconds of straight flight); the control takes that back exactly.
- **Controls**: no new ones. Right stick up flies ahead, sideways goes aside at walking pace and round a bend at speed. Left stick up climbs, down sinks, its middle holds the height; sideways turns on the spot. The choice "stick down: climbs / dives" means nothing here and is neither offered nor used: up is always ahead. They take off from standing still; nothing is thrown.

  | Help | Right stick | Let go of the right stick | Let go of the lever |
  | --- | --- | --- | --- |
  | Steady | how fast | stops and keeps its place in the wind | springs back to the middle: holds the height |
  | Helped | how far it leans | levels out and glides on | springs back to the middle: holds the height |
  | Manual | how fast it turns over, all the way round | stays as it is | stays where it is; it is the lift itself |

  The lever springs back for thumb, keys and gamepad alike (review of #247: a drone that went on climbing after the thumb was gone surprised). Coming back from manual to more help also begins in the middle. Aeroplanes keep
  their lever where it was left, the three that hover too: that is how the owner knows them.

- **Views**: on board one looks from the nose, below the rotor; leaning forward, which is how they fly, does not turn the view to the ground. Only when it tips over the view goes with it. The chase view comes nearer
  to the small drones.
- **Places**: all eleven, for all ten. The widest rotor is 1.44 m across, less than the widest wing (2.08 m). Rotors touch things where they are drawn (eight points round each).
- **Races and timed flights**: make sense for all of them. The computer pilot steers by where it is going, not by where the nose points, and slows down for what a bend or a climb allows.
  A lost one keeps 2.5 m above the floor below it: one had settled on the deck of the carrier above its gate and stayed there.
- **Stunt flying**: low pass, fly-through and spot landing with any help; loops and rolls only with "Manual", best with the racing drone. The page with the figures says so. Coming down on the rings is easier than with a wing: one
  reason more to keep the classes apart.
- **Water**: the fire-fighting helicopter fills its tank through a hose while it hovers up to 2.4 m above water (`HOSE`); the button that drops it is the one of the fire-fighting plane.
- **State**: version 5 as before; the new names are an addition. Saved flights and choices load as they are.

## 40. Helicopters: brisker up and down, calmer by hand, rotors that turn on (2027-01-01)

- **The owner**, after flying them: "Die steuerungsunterstützung bremst das auf und ab fliegen zu sehr. Die manuelle steuerung ist etwas zu reaktiv. Auch dreht der hauptrotor sich nicht mehr wenn man den schub ausstellt
  und weiter gleitet." Read as being about the new aircraft; aeroplanes fly as before.
- **Up and down with help**: climbing about 1.5 times as fast (5.5 to 8 m/s, racing drone 13), sinking about 1.7 times (4.5 to 6, racing drone 9), and sooner. The lever that springs back has a shorter way: 125 instead
  of 170 pixels, and a third of a second by key instead of almost a whole one. Close to the floor it still slows down by itself, so that full lever down remains a soft landing.
- **Manual**: 60 % of the former turning speed (`CALMER`), and a lever that is gentle round its middle, where the aircraft is carried (`SOFT`). All the way round is still possible.
- **Rotors** are drawn turning as long as the aircraft flies (`whirl`): air that streams through keeps them going, and they are heard. The gyroplane's rotor turns with the speed of its flight; it was tied to the motor by
  mistake.
- **Racing drone** (the same day, the owner: "Die renndrohne reagiert sehr stark auf links und rechts, aber geht nur schwer auf und ab im vorwärtsflug in der default steuerung."): measured and true. Flying ahead it leans 63
  degrees and needed almost all of its lift for that: after half a second of climbing 3.8 m/s instead of 7.0 standing still. All rotors now have a third more lift in reserve (`BY_HAND`: the lever in manual gives what it gave
  before), so climbing ahead is as quick as on the spot. To the sides no more than 10.5 m/s² (`ASIDE_PULL`) and less turning on the spot: round a bend about a third calmer, at half speed 82 instead of 131 degrees
  in a second. The other helicopters never pulled that hard and go round as before.
