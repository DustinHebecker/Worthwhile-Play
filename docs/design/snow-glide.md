# Talwärts (en Valleyward) — design

Status: P0 merged (#229), a preview in all 16 languages. Package `packages/games/snow-glide`, id `snow-glide`.
Decision record: `docs/adr/0024-snow-glide.md`.

## 0. Owner's words and open decisions
- 2026-12-28, idea (from the orchestrator's brief): "Starte noch einen Kontext für ein weiteres Spiel. Man sollte abwechselnd mit
  Snowboard/skii und paraglideschirm einen mit Schnee bedeckten Berg herunter fahren. Spielfiguren können fiktive bitte blobs oder so sein. Man
  muss Hindernissen ausweichen und gleichzeitig möglichst schnell sein. Gerne auch als rennen gestalten. Ich freu mich auf den ersten Vorschlag.
  Ein abendteuer/adventure feeling sollte aufkommen."
- 2026-12-28, after the first proposal: "Ohne Vorschau auf der Webseite kann ich nicht testen, also ja. Talwärts klingt gut." So the title is **Talwärts**
  and the game goes into the catalogue as a preview. "Valleyward" in English is our translation. A web search for both names found no game or
  trademark; it was no trademark search.
- 2026-12-28, after the first ride (phone, snowboard, everything else as preset): "ich hatte bei dem roten bulse eye den eindruck die fahrt sei dort zuende"
  "ich denke es muss nicht klar sein wo man landen soll, weiter fliegen ist schwierig und bringt vorteile, weniger weit fliegen geht auch hat aber
  nachteile (langsamer)" "Ich konnte nicht immer hidnernissen ausweichen, aber das ist vergleichbar mit anderen spielen dieser art." "ich fände es
  interessant wenn man durch fahrt/flug-techniken noch vorteile erlangen kann" "Alles läuft flüssig" "Bau gerne schon weitere strecken. Vll auch 1-2 die
  nicht schne haben sondern kunstrasen oder so. Jede strecke sollte eine besonderheit haben. Auch kurven im verlauf wären interessant oder eine schlucht mit
  zusatz flugoption neben der piste. Sei kreativ." About the helping hand the owner wants to test more before anything changes there.
- 2026-12-31, to the orchestrator: "Übersetze Talwärts in die übrigen 14 Sprachen."
- 2026-12-31, after riding on the phone: "Alles läuft auf dem handy flüssig. Während der fahrt, insbesondere wenn es kein rennen ist, braucht es noch en
  optisches feedback dazu was die geschwindigkeit erhöht und was nicht. vll eine geschwindigkeitsanzeige, oder windlinien oder so. Sodass man ohne die
  anleitung zu lesen auch über try und error das spiel intuitiv erkunden kann und sitchbar feedback erhält. Beim fliegen passt es schon einigermaßen,
  beim fahren noch nicht so." This is the next increment.
- Everything below that is not quoted is our proposal.

## 1. Concept
A small round snow creature carries the evening light in a lantern on its pack from the summit to the village. Every lantern on the way lights
up as it passes. The adventure is the way itself: day turns into dusk, landscape changes, the mountain breaks off and one has to fly. No
collecting, no unlocking; stopping costs nothing. Active leisure, practice of spatial orientation and planning. Simplified physics, no training for
skiing, avalanches or paragliding. Not playable without sight.

## 2. Modes
| Mode | What | Ends |
| --- | --- | --- |
| Against the clock (P0) | own best time per mountain and gear | in the village |
| Journey (P0) | the same way without a clock; discoveries follow | in the village |
| Race (P2) | against the three other figures, see 2a | when the player is down |

## 2a. Race
Owner, 2026-12-30: "Stelle sicher, dass es live ist dann Bau das rennen. Feedback kommt danach".
- **Who**: always the three figures the player did not choose, on their own gear, with their own temper (up to 7 % slower, 4 % faster), a form of the day
  (±3 %, from the seed) and a favourite line. The seed also shuffles who stands where.
- **Same physics** (tested): they are moved by the same function as the player and press the same stick and button. Nobody is pulled along or held back.
  They keep their lanes for the first 40 m, then draw in to their line. They look 15 times a second and pass whoever is slower in front of them.
- **Levels** say which speed they hold on snow. Measured with 3 seeds on all six mountains, the player on skis:

| Level | Holds | Helping hand alone (15 m/s) | Scripted player 20 m/s | 25 m/s |
| --- | --- | --- | --- | --- |
| Leisurely | 13.5 m/s | 1st | 1st | 1st |
| Brisk (preset) | 17.5 m/s | 3rd or 4th | 1st, once 2nd | 1st |
| Wild | 23.5 m/s | 4th | 2nd to 4th | 15 of 18 times 1st |

- **Slipstream**: up to 40 % less drag within 14 m behind somebody, on the ground, for everybody. This is a technique, and it brings the field together
  by a real effect.
- **Touching**: riders share the speed with which they met and stand apart; nobody falls because of it. Open gliders lead each other apart.
- **Picture**: names above the others, readable from afar and through hills; who comes between camera and player is not drawn while there, the text tells the
  distance to the next one ahead (or, in the lead, behind).
- **End**: when the player is down. The others' times are worked out in small portions within the next pictures, so the list is whole after about a second.
- Not there: the others never choose the chasm of the Twin Gorge, and they do not pump on rollers. No best times for races, because the slipstream
  would make them incomparable.
- **Not checked**: whether a person finds the levels right, and frame rates on a phone. Light level at the start line with all four: 86,000 triangles.

## 3. Mountains
| Mountain | What is special | Edges | Hand / quick pilot on skis |
| --- | --- | --- | --- |
| Lantern Slope `lights` | wood, edge, gorge, village at dusk | 1 | 1:46 / 1:31 |
| Ice Serpent `serpent` | six banked bends in a pipe of ice, up to 45° across | 1 | 1:47 / 1:16 |
| Twin Gorge `gorge` | a chasm beside the piste: slalom or flight, change at any time | 1 + the chasm | 1:40 / 1:16 |
| Night of Springs `springs` | night, polar light, the lantern lights the way; steam of hot springs carries | 1 | 1:43 / 1:23 |
| Mat Meadow `mats` | summer, brush mats, rollers, wet mats, straw bales | 1 | 1:33 / 1:16 |
| Dune Crests `dunes` | sand, three edges, an oasis | 3 | 1:34 / 1:16 |

- **Ideas left**: Storm Ridge (gusts one can see coming), Old Observatory (ruins, an aqueduct to ride on), Sea of Clouds (islands, many changes).
- **Themes** (`themes.ts`) hold colours, ground, trees, sky and what stands at the foot. In the rules the ground is always groomed, loose or slippery;
  its name depends on the theme (piste, mats, firm sand).
- **Bends**: the way stays a function of x and swings by up to 45°. With `bends` widths are measured across the way itself and the ground is banked by its
  curvature. Hairpins are not possible this way.
- **Chasm** (`trench`): its floor always leads down and comes up to the piste at its end, so nobody is caught. Measured with scripted pilots over the
  same 760 m: 40 s on the ledge with one tumble, 38 to 41 s flying with half bar, 57 s with full bar all the time, because that ends on the floor.

## 4. Riding
Velocity on the slope is split along and across the board. The edge turns it as tightly as the snow holds; what slides sideways is lost.

| | Skis | Snowboard |
| --- | --- | --- |
| Edge follows the stick | at once (11/s) | swings over (5.5/s) |
| Grip piste / powder / ice, g | 1.35 / 0.95 / 0.62 | 1.2 / 1.25 / 0.4 |
| Powder | sinks in | floats |
| Jump | 3.4 m/s | 4.7 m/s |
| Flat snow | skates up to 10 m/s | pushes up to 8 m/s |

## 5. Gliding
Trim 14.5 m/s, bar 24, brake 8.5; sinking 2.7 / 8.1 / 2.1 m/s. So fast costs height, and rising air pays for speed: arrow-heads drift up in it, down in
sinking air (shape and movement, not colour). Bank follows more slowly than an edge. Braking near the snow gives a soft landing; a hard one
swallows up to 40 % of the speed. The glider can be packed in the air to drop faster.

**The change.** Signs with three, two, one bar 150, 100 and 50 m before the edge, a gate in the shape of a glider, a line of text. Poles, twigs and lanterns are soft: one rides through them. Opening late means diving:
speed for height. Opening never means that the glider opens by itself just above the ground, at about half the speed.

**Landing** is free. The marked field of the first version is gone: the owner took it for the finish. `fields` only tell the helping hand where to come down.

## 5a. Techniques
None is needed to get down; the menu explains them on a page of its own.
- **Legs** (`pump`): up on the stick crouches, letting go stands up. Standing up where the ground presses more than usual gives speed, crouching there costs
  it; on crests the other way round. This is how riders really gain speed on rollers and on the way out of bends; here it gives about five times as much
  as in reality, so that one feels it. Measured over 230 m of rollers from 14 m/s: standing 18.7 m/s at the end, always crouched 21.5, well timed at
  least 3 more than both (tested). The text tells the gain.
- **Dive and pull up**: speed and height change into each other at 80 %. A test makes sure that this never gains height.
- **Lift**: slow in rising air, fast in between. **Air cushion**: up to 26 % less sinking below 6 m, as the ground effect.
- **Slipstream**: only in a race, see 2a.
- **Landing**: the softer, the more speed stays; steep ground makes it soft.

## 5b. Seeing what makes fast
The owner's wish of 2026-12-31: to find it out by trying, without reading. Three things show the same, so that no one depends on one of them.
- **Gauge** below the figure (`pace.ts`): speed, one or two arrows for the trend, a bar whose end shows where the speed will be in a moment if it goes on
  like this (striped forwards, hollow backwards), and in a word what helps and what brakes most: swing, crouching, slipstream, pushing off, steep;
  braking, skidding, loose ground by its name, flat, headwind. What the player does counts three times as much as the mountain, so that every try is
  answered. When the helping hand brakes and not the player, it says so ("help brakes"). A word stays at least 0.6 s. The shares are the terms of the physics; a test compares their sum with the real change of speed.
- **Lines of wind** pass the figure, more and longer with speed; round a standing figure the near ones flutter, crouched they lie close, in the slipstream
  they fade. Dark on snow by day, light elsewhere. Not with reduced motion.
- **The figure** is pressed together in hollows and stretches on crests: there the legs win speed. It also shows what the helping hand does.
- Under the glider only speed, trend and lines: the owner found the feedback there good enough.
- **Tried** by a script that knows nothing and pushes the stick at random (`tries.slow.test.ts`, 3 seeds on each mountain, helping hand on): within one run it
  is told of crouching and braking for more than a second each, and of the legs and loose ground for more than half a second each.
- **Not checked**: whether a person learns from it.

## 6. Help
"With a helping hand" (default) steers and brakes while the player does nothing and opens the glider. Tested: with no input at all a figure comes down
on every mountain without a tumble, on skis and on a board; the table in section 3 has the times. In the chasm of the
Twin Gorge it keeps to the middle and goes back to the piste where the floor comes up (24 starts tested, in the air and on the floor). "On my own" leaves everything to the player.

## 7. Fairness and reading the snow
- Tests check that every obstacle on the piste can be seen from the camera's height 45 m ahead (about two seconds at 24 m/s) and that at least five
  metres are free beside it. This is geometry; whether two seconds are enough on a small screen only a person can tell.
- White on white: grooves on the piste, a raised edge with twigs, long shadows of trees laid on the snow in both graphics levels, bluer hollows, shade of
  the walls worked out once, dark strata on steep rock, haze by distance, a spot below the figure in the air. Kind of snow is also given as text.
- Bridges and teeth of rock are broad and jagged; the first version had slender columns and was thrown away.

## 8. Controls
Touch: left half a stick that follows the thumb (sideways steer, up fast, down brake), right half one button for everything: jump, open, pack; it says
what it does now. Keys: arrows or WASD, space, P (pause), M (sound), F (full screen). A press up to 0.25 s before it can work is remembered.
Gamepad: left stick like the thumb, or the triggers for fast and brake; the lower button is the one button and also starts and continues; the menu
button pauses. Thumb and keys come first while they are used. Pulling the gamepad out pauses the run. The menu itself needs keys, mouse or touch.
Tested with simulated gamepads only, not with a real one.

## 9. Camera
Behind the direction of travel, horizon always level, no shake. Small bumps are smoothed out, it keeps 1.3 m above the snow and moves out of solids.
Reduced motion: farther away, slower turning, no widening of the view, no falling snow, no rolling.

## 10. State (version 3)
Seed, mountain, mode, gear, figure, help, phase, timer, clock, body, remembered press, lantern times, mishaps, last landing. Version 2 added the legs; runs of version 1
go on with straight legs. Version 3 added the level and the others, each with what the player has for themselves. Best times of Lantern Slope start anew (edition 2), because the glider flies differently. Saved on pause, at lanterns, at each
opening and packing of the glider, and every 2 s. A restored run is paused and goes on after three seconds.

## 11. Graphics
Light level: 0.75 of the resolution (pixel ratio capped at 2), no shadow map. Counted triangles per picture, light level: 45,000 to 66,000 at four places looked at;
not measured along the whole way. **Frame rates on phones are not measured**; the container has no GPU.

## 12. Sound
On by default at "normal" (off, quiet, normal, loud in the display settings; button and M on the way). Everything is computed (`audio.ts`), there are no
recordings and no music. `sound.ts` tells from the run's states alone what is heard, so it is tested without audio.
- Lasting: wind by speed, louder close to the ground under the glider; the ground (hard, loose, ice sound different); edges in bends and
  when braking; the cloth of the glider; beeps while climbing, quicker and higher the faster, as real gliders' instruments do; a quiet bed and rare
  calls for each of the six places.
- Events: countdown, start, jump, opening, packing, landing by its hardness, bump, speed won with the legs, an edge 50 m ahead, finish. Each lantern
  rings one note higher than the one before.
- Nothing is told by sound alone: all of it is also in the picture or in the text.
- No audio is made before a press or while the sound is off; pause, menu and a hidden page silence it.
- Measured on 60 s of each mountain ridden by the computer at "loud", rendered in Chromium: no sample over full scale (peak 0.92), loudest half second
  −17 dB, lanterns mostly 6 to 10 dB above the noise just before. The gain from the legs is the faintest event (0 to 4 dB).
  **Nobody has listened to it yet**; small phone loudspeakers will swallow most of the low part.

## 12a. Languages
All 16, one file each in `src/locales`, typed against the English keys. **Machine made, not read by native speakers.**
- Counts are plain numbers without plural forms; the thing is named first ("Fikołki: 5"), so ru, uk, pl and ar need no forms.
- Unwanted meanings avoided: the usual word for mats means swearing, too, in Russian and Ukrainian, so the meadow has carpets there; the Korean word for a
  windbreak is also a jacket, so it says slipstream. No name of a figure has a bad meaning that we know of.
- `test/locales.test.ts`: keys, placeholders, values with their units, letter keys, one name for each figure, short texts on button and notice line.
- Layout checked by script in Chromium, all 16 locales at 320×640, 360×740 and 740×360: every page of the menu, start, countdown, pause, result, and every
  notice together with every word on the button. The notice line now stands below the values instead of at a fixed height; before, it lay on them where
  they take four or five rows.

## 13. Not done yet
Discoveries, a look back at the chain of lights, statistics,
finer tuning by hand: so far only computer pilots have ridden it.

## 14. Parts of the sister games that would serve here
- `packages/games/rc-flight/src/view.ts`: `keyOf` (input methods), and the automatic graphics steps (`judge`), nearly the same in RC-Racer.
- `packages/games/rc-flight/src/gamepad.ts`: `readPad`, `padsOf`.
- Renderer set-up (`tiled`, `material` in `rc-flight/src/render3d.ts`): written again here in the same form, now for the third time.
