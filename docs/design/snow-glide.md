# Talwärts (en Valleyward) — design

Status: P0 merged (#229), released by the owner as a preview (en/de). Package `packages/games/snow-glide`, id `snow-glide`.
Decision record: `docs/adr/0024-snow-glide.md`.

## 0. Owner's words and open decisions
- 2026-12-28, idea (from the orchestrator's brief): "Starte noch einen Kontext für ein weiteres Spiel. Man sollte abwechselnd mit
  Snowboard/skii und paraglideschirm einen mit Schnee bedeckten Berg herunter fahren. Spielfiguren können fiktive bitte blobs oder so sein. Man
  muss Hindernissen ausweichen und gleichzeitig möglichst schnell sein. Gerne auch als rennen gestalten. Ich freu mich auf den ersten Vorschlag.
  Ein abendteuer/adventure feeling sollte aufkommen."
- 2026-12-28, after the first proposal: "Ohne Vorschau auf der Webseite kann ich nicht testen, also ja. Talwärts klingt gut." So the title is **Talwärts**
  and the game goes into the catalogue as a preview. "Valleyward" in English is our translation. A web search for both names found no game or
  trademark; it was no trademark search.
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
| Race (P2) | 1–3 computer figures by the same physics, no catching up by gifts | when the player is down |

## 3. Mountains (proposal)
| Mountain | Idea of its own |
| --- | --- |
| Lantern Slope (P0/P1) | wood, edge, gorge, village at dusk |
| Blue Glacier | ice bridges and light from below; glider through a gate of ice |
| Storm Ridge | gusts one can see coming; shelter behind ridges |
| Night Wood | moon, lanterns, warm springs whose steam carries the glider |
| Old Observatory | ruins: stairs, an aqueduct to ride on, through a hall |
| Sea of Clouds | islands above clouds, many changes, gondolas in motion |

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
Trim 14.5 m/s, bar 20, brake 9; sinking 2.7 / 5.2 / 2.1 m/s. So fast costs height, and rising air pays for speed: arrow-heads drift up in it, down in
sinking air (shape and movement, not colour). Bank follows more slowly than an edge. Braking near the snow gives a soft landing; a hard one
swallows up to 40 % of the speed. The glider can be packed in the air to drop faster.

**The change.** Signs with three, two, one bar 150, 100 and 50 m before the edge, a gate in the shape of a glider, a line of text. Opening late means diving:
speed for height. Opening never means that the glider opens by itself just above the ground, at about half the speed.

## 6. Help
"With a helping hand" (default) steers and brakes while the player does nothing and opens the glider. Tested: with no input at all a figure comes down
in about 1:47 without a tumble. "On my own" leaves everything to the player. A computer pilot at up to 26 m/s needs about 1:26.

## 7. Fairness and reading the snow
- Tests check that every obstacle on the piste can be seen from the camera's height 45 m ahead (about two seconds at 24 m/s) and that at least five
  metres are free beside it. This is geometry; whether two seconds are enough on a small screen only a person can tell.
- White on white: grooves on the piste, a raised edge with twigs, long shadows of trees laid on the snow in both graphics levels, bluer hollows, shade of
  the walls worked out once, dark strata on steep rock, haze by distance, a spot below the figure in the air. Kind of snow is also given as text.
- Bridges and teeth of rock are broad and jagged; the first version had slender columns and was thrown away.

## 8. Controls
Touch: left half a stick that follows the thumb (sideways steer, up fast, down brake), right half one button for everything: jump, open, pack; it says
what it does now. Keys: arrows or WASD, space, P, F. A press up to 0.25 s before it can work is remembered. Gamepad: P1.

## 9. Camera
Behind the direction of travel, horizon always level, no shake. Small bumps are smoothed out, it keeps 1.3 m above the snow and moves out of solids.
Reduced motion: farther away, slower turning, no widening of the view, no falling snow, no rolling.

## 10. State (version 1)
Seed, mountain, mode, gear, figure, help, phase, timer, clock, body, remembered press, lantern times, mishaps, last landing. Saved on pause, at lanterns, at each
opening and packing of the glider, and every 2 s. A restored run is paused and goes on after three seconds.

## 11. Graphics
Light level: 0.75 of the resolution (pixel ratio capped at 2), no shadow map. Counted triangles per picture, light level: 45,000 to 66,000 at four places looked at;
not measured along the whole way. **Frame rates on phones are not measured**; the container has no GPU.

## 12. Not done yet
Sound, gamepad, race, discoveries, second way with a purpose (the gully beside the rib is a first one), a look back at the chain of lights, statistics, 14 languages,
finer tuning by hand: so far only computer pilots have ridden it.

## 13. Parts of the sister games that would serve here
- `packages/games/rc-flight/src/view.ts`: `keyOf` (input methods), and the automatic graphics steps (`judge`), nearly the same in RC-Racer.
- `packages/games/rc-flight/src/gamepad.ts`: `readPad`, `padsOf`.
- Renderer set-up (`tiled`, `material` in `rc-flight/src/render3d.ts`): written again here in the same form, now for the third time.
