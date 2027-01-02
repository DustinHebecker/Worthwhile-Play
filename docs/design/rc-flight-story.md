# RC Flyer — story, loads, weather

Status: in work since 2027-01-01. Belongs to `docs/design/rc-flight.md` (flight model, places, aircraft). Package `packages/games/rc-flight`.

## 1. The order (2027-01-01, the owner, quoted)

"Ich möchte das Spiel um einen Storyline mode erweitern. Dabei müssen Aufgaben erfüllt werden. Z.b. Medikamentenlieferung, Lieferung einer Glühbirne für den Leuchtturm, Paket/Essenslieferung, Aufbau von etwas, Feuer
löschen, Video/Fotoaufnahmen, löse eine Explosion aus, transportieren eine Bombe weg, etc. Dazu sollen die RC Fluggeräte mit der Umgebung interagieren. Lande hier, fliege dort hin, deponiere es dort, wird es dort ab,
stürze dort ab, etc.. Es kann eine Auswahl an Fluggeräten geben oder ein oder mehrere festgelegte, abhängig von den Missionsparametern. Also nutze Fluggeräte x oder y zum abholen und liefere es dann mit z aus. Dazu
sollten z.b. Transporthelikopter eine Seilwinde haben die sie nutzen können. (Btw. der Löschhubschrauber braucht einen Schlauch). Die Missionen sollten leicht anfangen und in die Mechaniken einführen. Eine einfache
erste Mission wäre z.b. liefere ein Paket aus. Das Fluggerät hat es bereits geladen und muss es nur noch im Zielgebiet abwerfen oder ablegen, beim abwerfen hat es einen eigenen Fallschirm. Die Story sollte etwa sein du
bist RC Pilot und wirst für diverse Aufgaben beauftragt. Freischaltung der nächsten Mission erst nach Vollendung der vorherigen. Missionsdauer 1-5 Minuten. Spätere Missionen enthalten z.b. Countdowns etc. bzw.
Fluggerätewechsel. Wenn notwendig baue bis zu zwei weitere Karten um Stories unter zu bringen. Ermöglichen den Tageszeit und Wetterwechsel in Karten. (Auch im Freiflugmodus konfigurierbar, z.b. dämmerung mit windböhen).
Ergänze die Karten auch im Freiflugmodus um Objekte mit denen die fluggeräte interagieren können, sodass z.b. die Interaktion trainiert werden kann. Ergänze wenn notwendig 2-3 weitere fluggeräte, wie z.b. ein
Transportflugzeug wie die a400 oder die Galaxy. Der skycrane sollte seine Module nutzen und wechseln können, im Freiflugmodus stehen sie beim Piloten. Schreibe mind. 30 Missionen für den Story Modus."

## 2. What holds

- **Unlocking** is new in this game and the owner's decision, for the story only: everything else stays open from the start. What is done stays done and can be flown again at any time. No stars, points, currency, streaks or daily tasks.
- **Time limits** are part of some later missions. Nothing is lost by missing one: the mission can be flown again at once.
- **Nobody is in danger.** The blasting charge is for rock in a closed quarry; the old bomb lies in a cleared area and is taken to a blasting pit; the crash is a crash test into foam blocks. Aircraft stay unarmed.
- Every mission can be left at any moment and goes on exactly where it was (state of the flight, loads, step, time).
- A lost load is no end: a new one stands where the first one was.
- Own stories, people and names; the real types stand only in the design notes.

## 3. Loads and what aircraft do with them

One flight knows a list of **loads** (`Item`): kind, place, speed, heading, and where it is: `rest` (stands), `hung` (on the aircraft), `fall`, `chute` (on its parachute).

| Aircraft | How it carries |
| --- | --- |
| Aeroplanes | a hatch: the load is aboard and is dropped; above 6 m it opens a parachute |
| Helicopters | a **winch**: the rope is let out to 5 m and hauled in again; the load swings |
| Drones | a clamp below the body: the same with a fixed short rope |
| Crane helicopter | one of three **modules** in its frame: winch, tank with hose, box. It sets one down and takes another by coming down over it |
| Fire-fighting helicopter | tank with a **hose** that is seen hanging down and swinging |

- **Buttons** (only when they do something): *take / release* (key F is taken by full screen: key R), *rope down / up* (key T). Nothing else changes in the controls.
- **Taking**: hook or clamp within reach of a load that stands, at less than 2 m/s. **Setting down** softly or dropping: what breaks (bulb, pane) needs less than 2.5 m/s.
- The rope pulls at the aircraft only a little (heavier loads make it a little slower to react): a game, no pilot training.
- In a flight without a mission the loads stand near the pilot at every place: parcel, crate, beam, the crane's modules, a ring to set down in, a fire bowl to put out.

## 4. Time of day and weather

- **Time**: day, dusk, night. **Weather**: clear, overcast, rain, fog, storm gusts. Chosen for free flight in the menu; missions bring their own and may change it on the way.
- Gusts change the flight; time, rain and fog only the picture. Timed flights, races and stunt flying are always flown by day in the place's own weather, so that best times stay comparable.
- At night lamps and windows glow, aircraft carry position lights, rings and goals glow. Night is a dark blue, never black: it must stay flyable on a phone in the sun.

## 5. A mission as data

`Mission`: place, time, weather, aircraft to choose from, loads, steps. A step is one of:

| Step | Done when |
| --- | --- |
| `reach` | the aircraft is in the zone (optionally for some seconds) |
| `land` | it stands in the zone |
| `take` | it carries the load |
| `bring` | the load stands in the zone, released |
| `film` | the goal stayed in the camera's view for some seconds, near enough |
| `pour` | the fires are out |
| `blast` | the button was pressed at a safe distance, and the dust has thinned |
| `crash` | it came to rest inside the zone after a crash |
| `fly` | all gates of the place are flown |

Any step may say `by`: another aircraft takes over there.

Each step says in one line what to do; the arrow at the edge of the picture points to its goal, a pillar of light marks it. A step may have a time limit. New kinds of task are new data, not new code in the view.

## 6. The missions

You are an RC pilot with a small workshop. Word gets round: first a parcel, in the end a whole day for the region.

| # | Title | Place | Aircraft | Task | New |
| --- | --- | --- | --- | --- | --- |
| 1 | The first parcel | bridges | trainer | aboard already: drop it over the meadow of the village | drop, parachute |
| 2 | Warm pizza | bridges | camera drone | set it down on the terrace | set down |
| 3 | There and back | halls | camera drone, light helicopter | fetch a parcel, bring it to the gate | take |
| 4 | Say cheese | cliff | camera drone | photograph the lighthouse from two sides | film |
| 5 | Medicine for the cliff | cliff | trainer, gyroplane, light helicopter | bring it within three minutes | choice, time |
| 6 | A bulb for the lighthouse | cliff | light helicopter | lower it on the rope onto the gallery, gently | winch, breakable |
| 7 | Cargo on the hook | port | sea, tandem helicopter | two crates from the ship to the quay | two loads |
| 8 | Fire drill | bridges | fire-fighting helicopter | fill the tank, put out the bowl | hose, pour |
| 9 | Mail for the old ship | carrier | trainer, biplane, gyroplane | land on the deck in gusts | land, gusts |
| 10 | Evening show | fairground | camera drone | film the big wheel and the coaster at dusk | moving goal, dusk |
| 11 | The lost buoy | carrier | sea helicopter | fetch it from the water | load on water |
| 12 | Three baskets | castle | biplane, trainer | drop food at three spots for the medieval fair | several drops |
| 13 | Snowed in | winter | light, coaxial helicopter | medicine to the hut, in falling snow and gusts | – |
| 14 | One machine, three trades | port | crane helicopter | change from box to winch and move a container | modules |
| 15 | The new footbridge | bridges | meshing-rotor, crane helicopter | set three beams into their places | building |
| 16 | Light in the dark | cave | camera drone | bring lamps to the camp of the cave researchers | narrow, dark |
| 17 | Crash test | halls | old trainer | fly it into the foam blocks | crash |
| 18 | Roof garden | canyon | light, coaxial helicopter | three plant pots up to the roof | height, houses |
| 19 | Smoke on the slope | cliff | fire-fighting plane | three fires, before they grow | skim, time |
| 20 | Change of crew | carrier | flying boat, then sea helicopter | bring the mail to the bay, from there on to the ship | swap |
| 21 | Rare seeds | palm house | camera drone | pick them up between the palms, in warm rising air | – |
| 22 | Night express | canyon | racing drone | through the lit streets against the clock | night, gates |
| 23 | In the fog | port | coaxial helicopter | find three lights, bring a part to the crane | fog |
| 24 | Blasting master | quarry (new) | camera drone, light helicopter | charge to the marked rock, back to safety, press | blast |
| 25 | A find on the site | quarry | tandem helicopter | the old bomb on a long rope to the blasting pit, calmly | swing limit |
| 26 | Big delivery | quarry | transport plane (new) | drop four crates in one run | several aboard |
| 27 | The mast | quarry | crane helicopter | raise a mast of three parts | building upwards |
| 28 | Pharmacy on call | town (new) | drone or light helicopter | three patients, three balconies, at night | night, order |
| 29 | Roof fire | town | crane with tank, fire-fighting helicopter | put it out before it spreads, refill at the pond | time, modules |
| 30 | Live pictures | town | camera drone | follow the town run from above | moving goal |
| 31 | Storm warning | cliff | sea helicopter | bring the keeper's radio before the storm is here | weather changes |
| 32 | Power for the hospital | town | jumbo transport (new), then crane | generator in by plane, onto the roof by crane | swap, heavy |
| 33 | Fireworks | castle | racing drone | light six batteries in order at night | sequence, blast |
| 34 | The long day | town | four aircraft | parcel, fire, film, and the key to the town hall | everything |

Two new places: **quarry** (rock steps, blasting pit, building site, conveyor) and **town** (market, hospital with a pad, fire station, pond, stadium). Two new aircraft: a **four-propeller transport** (after the A400M) and a
**heavy jet transport** (after the C-5 Galaxy), both with a hatch for several loads.

## 7. As built: loads and weather (step 1)

- **Files**: `src/cargo.ts` (loads, rope, modules), `src/weather.ts` (gusts), `src/yard.ts` (what stands near the pilot), all pure; `src/gfx/loads.ts`, `src/gfx/mood.ts` for the picture. State version 6, with migration from 1 to 5 (`test/save-v5.json`).
- **Rope**: 0.35 m hauled in, 5 m let out, 2.2 m/s. Its end is a weight on a ball around the aircraft; air slows it. A load on the short rope touches the ground before the aircraft does. The view goes back and looks lower while a
  rope hangs down.
- **Weights**: parcel, food, medicine, bulb, lamp, charge 1; crate, pot, buoy 2; beam, old bomb 3; modules 4. Drones and small aeroplanes lift 1, helicopters 2, tandem, meshing-rotor and sea helicopter 3, the crane 4. A yellow sign stands above what
  the aircraft could take.
- **Breaking**: a bulb and the old bomb bear 1.6 m/s, a pot 2.5, a lamp 3, food 4. What breaks, sinks or leaves the area stands anew where it came from. What comes down on a roof or a tree stays there and can be fetched with the winch.
- **Fire bowl**: 0.7 s of water from up to 22 m put it out; after 20 s it is lit again.
- **Storm gusts**: 1.5 times the wind of the place and up to about 3.5 m/s more, in two rhythms. Halls, caves and streets keep them out as they do with the wind.
- **Yard**: nine loads, a ring and the bowl, searched for once at each place: level, dry, free above, at least 3.6 m apart, the crane's modules nearest.

## 8. As built: the story (step 2)

- **Files**: `src/missions.ts` (the missions as data), `src/story.ts` (what a step means, limits, progress), `src/story-words.ts` (the task in one line), `src/progress.ts` (what is kept), all without DOM; `src/menu-story.ts` (page in the menu),
  `src/gfx/mark.ts` (ring, pillar of light, viewfinder), `src/story-texts/` (words). A story flight is the normal flight state plus `story`, so state version 6 stays. **Number and order of a mission's steps belong to stored flights**: changing
  them needs a new version; new missions do not.
- **Own places**: a mission may add things to a place (terraces, a platform at the lighthouse). `siteOf(state)` is the place as it is flown; `placeOf(id)` is only for the menu and best times.
- **Aboard from the start**: such a load is in hatch or clamp until its turn. What comes down beside the ring is replaced aboard after 1.5 s: no mission can be lost by a bad drop.
- **Goal**: ring, pillar and arrow are drawn without fog; the arrow at the edge of the picture leads there. What is to be filmed wears the corners of a viewfinder, seen through walls. Tasks are written out, too: nothing by colour alone.
- **Progress** is one item (`story`) in the game's library: missions done, and limits missed in a row. It outlives every flight and travels with export and import. Two devices or tabs are joined: done is done.
- **Time limits**: after two missed limits the third try has 1.6 times the time (the orchestrator's suggestion, open to the owner). Only mission 5 has one so far: 3 minutes; the test pilot needs 38 to 109 s.
- **Next mission** is a button that leads to its page; nothing starts by itself. The page says that more missions follow until step 5 is done.
- **Words** are one file per language, loaded when somebody chooses the story (5 to 6 kB each, 2 to 2.5 kB compressed), and kept offline like the rest. Without the own language it is English; without both there is a button to try again. Machine-made, not
  checked by native speakers.
- **Tests**: a pilot with a player's sticks and buttons (`test/story-pilot.ts`) fulfils every mission with every aircraft offered, one slow file per place; 40 s to 160 s, which a person who sees the place for the first time will need two or three times.

Differences to the table in 6: the pizza goes to two terraces, the parcels of mission 12 to three camps, mission 1 begins with a round over the bridges, mission 6 ends with a picture of the tower, mission 9 brings the reply back.

## 9. As built: missions 13 to 23 (step 3)

- **New kinds of step**: `fly` (all gates of the place, in order; the story counts them), `crash` (the aircraft has come to rest inside the ring), and `by` on any step: another aircraft takes over there. It is thrown after the usual countdown with the
  load that belongs aboard; the clock runs on. `take` and `bring` know the crane's modules, and `pod` says which one it carries at the start.
- **Fires** of more than 5 m burn in the grass instead of a bowl. While a tank is empty no mark stands at the fire: the way leads to the water first.
- **Found on the way**: with the steady help the fire-fighting plane could not fill its tank with the motor on, because that help stays 1.1 m above the water and the scoops reached 0.7 m. They reach 1.3 m now, in free flight as well.
- **Free spots** (`spotAt`) asked for more room than the distance to things is ever measured (4 m): with 4 m and more it found none. Corrected, so goals of missions have open sky.
- **Differences to the table in 6**: two instead of three pots, seeds and fires, two lights in the fog, all so that a mission stays below five minutes; mission 19 has six minutes, mission 22 two; mission 20 hands the parcel over on the bay.
- The test pilot finds its way through cave and palm house by searching the free space (`wayTo` in `test/story-pilot.ts`); it needs 54 s to 222 s.

## 10. As built: quarry, transport plane, missions 24 to 27 (step 4)

- **Quarry** (`src/places/quarry.ts`): a pit in four steps of 9 m, cut into a hill that falls to the plain in the east; a lake, the crusher with its belt (flown through below), a tooth of rock, the bare frame of a hall, a tower crane, a ring of blocks
  for blasting, one lorry on its round. 14 gates, offered in every mode. `bare` is new in `PlaceDef`: ground that is rock although it is level.
- **Transport plane** (`hauler`, WPF 440, after the A400M): high wing, four propellers with eight blades, T-tail. It carries up to weight 3 and flies every course, not between the high-rise houses.
- **Several loads aboard**: with more than one load for the same ring the next one is at hand as soon as one is dropped, so all four can go in one run.
- **Blasting** (`blast`): the button appears only from 45 or 50 m away. It is always the last step of a mission, as the rock that was solid stays so for the rules. Dust and pieces follow the flight's clock and are only drawn; with reduced motion there is no
  flash and a third of the pieces.
- **What it is about**: rock in an empty quarry, and an old find that experts have cleared and that is blown up in a ring of blocks. No people in danger, aircraft unarmed. The rock carries a red X, not an upright cross, which is a protected sign.
- **The view with a load on its rope** goes up past what stands behind the aircraft instead of moving up to it; load and ring keep their place in the picture (`src/chase.ts`, tested at the goal of every winch mission from 16 sides).
- **Mission 27**: three floors on a mast instead of a mast built of parts: loads do not stand on each other.

## 11. As built: town, heavy transport, missions 28 to 34 (step 5)

- **Town** (`src/places/town.ts`): a market square with a town hall one flies through below its clock, four rows of old houses, hospital with a roof to land on and a glass bridge to fly below, fire station, warehouse, church, stadium and a park with a pond.
  15 gates, offered in every mode. Early on a holiday: the streets are empty but for three carts that practise for the parade.
- **Heavy transport** (`freighter`, WPF 520, after the C-5): high wing, four jets, T-tail, the largest hold (weight 4). It flies every course it is offered on; far-sighted flying and wide bends are its character.
- **Follow** (`follow`): stay near something that moves and keep the nose on it. Seconds add up, nothing is lost by looking away. A frame marks the goal.
- **Weather that changes** during a mission: a step may name its weather, which then stays. The saved flight is checked against it.
- **Fireworks** (`src/gfx/fireworks.ts`, only drawn): a step may set off a battery when it is done. Seven bursts in turn, one slow one with reduced motion; no flashes of the whole picture.
- **A low pillar** says how low: the text names the height where a pillar ends below 12 m or the aircraft is above its end.
- **Against the plan**: mission 28 is for three balconies with a packet each; mission 30 films the clock and follows two carts instead of runners; mission 32 drops the generator over the stadium; mission 34 hands over three times.
- **What it is about**: nobody is inside the burning warehouse, nobody near the fireworks. The brigade, the town and the station are invented.
- The page says "each mission opens when the one before it is done" without announcing more: all 34 are there.

## 12. Steps of work

1. **Loads and weather**: state version 6, rope, parachute, modules, hose, time of day and weather, training loads in free flight.
2. **Story**: missions as data, page in the menu, goals in the picture, missions 1 to 12 at places that exist.
3. Missions 13 to 23.
4. **Quarry**, transport plane, missions 24 to 27.
5. **Town**, heavy transport, missions 28 to 34.

Every mission gets a test in which a computer pilot fulfils it with every aircraft offered, within one to five minutes.

## 13. Feedback of the owner, not worked on yet

**Nothing of this may be built before 2027-01-12, 20:50 (Europe/Berlin).** The owner set that date, also for all further feedback that comes until then. Until then feedback is only noted here.

2027-01-02, quoted:

> Ergänze noch eine Option für konstanten Wind, nicht nur böen. / Mission 1 getestet und für gut befunden. / Die anderen stehen noch aus.

2027-01-02, later, quoted:

> Ich hab die Missionen gemacht, ich find sie gut. Hier ein paar Anmerkungen. / Beim abholen der Samen ist nicht klar warum dafür eine Drohne benötigt wird, warum die Samen nicht oben aus einer der Palmen ernten lassen? / Einige der Missionen sind sehr leicht, hier könnte man durchaus noch etwas steigern, z.b. das Radio muss auf ein fahrendes Schiff. Das erfordert viel mehr Feingefühl als nur hin und her fliegen. / Das Feuerwerk an der Burg hätte ich gerne gesehen bevor die Mission endet. / Ich fände es weiter gut wenn jedes fluggerät einmal verwendet wird. Der Nurflügler oder das Kunstflugzeug könnte z.b. für eine Show sein. Man könnte auch einen Werbebanner in einer vorgegebenen Form Hintern Flugzeug herziehen lassen müssen. / Gerne mehr Missionen mit Wind, präzisions Landungen/flügen an engen stellen. / Setze Feedback in neuen Missionen um, lasse die alten so wie sie sind, ausgenommen die welche ich explizit genannt habe. / Für alles gilt aber, setze heute nichts mehr um. Setze das Feedback erst am 12.1.2027 ab 20:50 um. Das gilt auch für weiteres Feedback das ich dir bis dahin gebe.

**Existing missions he named, to be changed**

- [ ] 13 `snow`: "Snowed in war sehr einfach und wirkte wegen der kurzen Distanz die man hätte laufen können auch etwas unnatürlich, bessere hier gerne nach." (2027-01-02)
  Today about 120 m as the crow flies from the start to the hut, one pillar on the way. Idea: start at the far end of the valley, something between that nobody can cross on foot (gorge, avalanche over the road), steady wind on the ridge, a smaller ring.
- [ ] 17 `crash`: "Crash Test war sehr einfach." (2027-01-02) He names it but does not ask for a change; asked back. Idea: hit one marked block of several, steeply or fast enough, past something that stands in the way.
- [ ] 21 `seeds`: harvest the seeds from the top of a palm, so that it is clear why a drone is needed (today two parcels stand on the ground).
- [ ] 33 `fireworks`: the fireworks are to be seen before the mission ends (today it ends at the last battery).
- [ ] 31 `storm`: the radio goes onto a moving ship. Decided by the owner on 2027-01-02: this mission itself is changed.

- [ ] 34 `finale`: "Bei the long day, wechselt man super schnell fluggeräte, ich denke man sollte die alten erst landen müssen. Das ggf. auch bei anderen Missionen mit Wechsel ändern." (2027-01-02) Land before each of the three changes: trainer, fire-fighting helicopter, camera drone.
  "Ich habe für Long day gerade 1:22 Minuten gebraucht, kürzen ist nicht notwendig" (2027-01-02): no task is taken out.
- [ ] 32 `power`: the same; the heavy transport lands before the crane helicopter takes over. Mission 20 `relay` has its landing already.

**New missions**

- [ ] Every aircraft is used at least once. Not in any mission yet: `aerobat`, `glider`, `wing`, `seaplane`, `stealth`, `twinjet`, `jumbo`, `liftjet`, `tiltrotor`, `tailsitter`.
- [ ] A show with the flying wing or the aerobatic plane.
- [ ] Tow an advertising banner along a given shape.
- [ ] More missions with wind, landings with precision, flights through narrow places.
- [ ] Harder ones than most of today's: setting down on something that moves needs a fine touch.

- [ ] Moving goals in further missions as well (2027-01-02): "Aber auch weitere Missionen können bewegliche Ziele haben. (Ladung vom Truck, Fahrzeug das brennt oder so.)" To use: the lorry in the quarry, the carts in the town, the train on the bridge. What burns has nobody in it (a trailer, a hay cart).

**New aircraft, chosen by the owner on 2027-01-02**

> Ergänze ein Buschflugzeug mit passender Mission. / Auch eine käfigdrohne und die lieferdrohne, sowie eine Concorde. / Das Luftschiff wäre eine eigene Kategorie, daher bleibt es erstmal draußen, ggf. für später als sonderkategorie mit Raketen.

- [ ] Bush plane: very short landings, with a mission made for it.
- [ ] Caged drone: may touch walls without a crash, for narrow places.
- [ ] Delivery drone with wings and lifting rotors: starts upright, then flies like an aeroplane.
- [ ] Supersonic airliner after the Concorde (own name and "WPF" designation in the game): slender delta, lands fast with its nose high.
- With these, 14 aircraft need a place in the new missions.
- **Not now**: the airship. Perhaps later, in a special category together with rockets.

**Everywhere**

- [ ] Steady wind as a choice beside the gusts. Today every place has a light wind of its own with small gusts; "gusts" makes it stronger and adds shoves (`src/weather.ts`, `airAt`). There is no stronger wind without shoves. To settle: own setting or a weather, strength, direction.

- [ ] The lock of a mission that is not open yet looks broken on his phone (2027-01-02, with a screenshot, Android, dark mode): "Der Lock sieht auf dem Handy komisch aus". A coloured lock, then a light box that covers the first letters of "locked".
  Likely cause: `SIGN.locked` in `src/menu-story.ts` is the emoji followed by U+FE0E, which asks for the plain form; the phone has none and draws the selector as a box. Not reproduced here. To fix: draw the lock ourselves (inline SVG in the colour of the text) instead of a character, and look at ✓ and ▸ as well.

**What he likes, as a pattern for new missions**: 27 `mast`, "Three floors up fand ich sehr gut, da der wind echt Herausforderungen gebraucht hat" (2027-01-02): gusts, a small ring high up, setting down with care. Leave it as it is.

**Stays as it is**: all other missions. He has flown them and likes them.

**To mind**

- Measure: the owner flew 34 in 1:22, the test pilot needs about 2:18. So the test pilot's time is no lower bound for a player who knows the game; new missions may be longer and time limits tighter than its time suggests. One measurement only.
- Missions 13, 21, 31, 32, 33 and 34 (perhaps 17) are published: a flight saved in one of them has to load, or begin anew in a clean way, if their steps change (state version).
- New missions go after 34, so nobody's progress is lost; the finale is then no longer the last one, and the text for "all done" must fit.
- New for the engine: a ring that moves with a ship, a load that lies on a moving deck, a banner in tow, figures as a step.
- Open question to the owner: keep the longer time (1.6 times) after two missed limits?
