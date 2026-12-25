# 0023 — RC Flyer: own six-degree-of-freedom flight model, places as solids with distances, three.js in the game chunk

Status: Accepted (2026-12-24, orchestrator review of #192). Design: `docs/design/rc-flight.md`.

## Context
The owner asked for a simulation of remote-controlled model aircraft with four modes (free, stunt, race, timed) in ten places. Unlike
RC-Racer (ADR 0022) movement is fully three-dimensional: attitude matters, obstacles are above, below and around. The spec requires
determinism, exact resume at any moment, offline play and a light shell; untrained players must be able to fly within a minute.

## Decision
1. **Own flight model in pure TypeScript**: rigid body, quaternion attitude, lift/drag/stall from the angle of attack, 60 Hz with two
   force steps. Control surfaces command rotation rates instead of moments. No physics engine: there is one body, and aerodynamics, the
   actual work, is what such engines do not offer.
2. **Help is a controller, not another model.** Three levels turn sticks into the same control surfaces. Computer pilots will use it too.
3. **Places are data**: a ground function plus solids (box, ball, bar, wall with arches) with signed distances. The renderer draws the
   same data, so what one sees is what one hits; tests check it. Moving solids will be functions of the flight's clock.
4. **Harmless mishaps**: tumble, then set back to a recently free spot. No damage, no lives.
5. **three.js 0.188.0 (MIT, reviewed in ADR 0022)** in the lazy chunk only; all geometry and textures made in code.
6. **State** is plain JSON; view, controls and graphics are device preferences. `setupInGame` with `settings: []` (ADR 0017 amendment).
7. **Shared drawing code in `packages/scene3d`** (`@wp/scene3d`, owned by the orchestrator): textures, batching, sky and full screen, taken
   from RC-Racer and used by both games. Separate entry points and no index, so that rules can use the noise function without loading
   three.js. Renderer set-up, quality steps and key handling stay in each game until they are proven to be the same.

## Alternatives considered
- Moments of inertia and aerodynamic derivatives per surface: closer to real models, but hard to tune, and hardly noticeable at toy scale.
- Arcade movement without angle of attack: simpler, but no stall, glide or landing, and all aircraft would feel alike.
- Rapier or cannon-es: solve contacts between many bodies, which this game does not have.
- Triangle-mesh collision: exact for any shape, but slower and with no distance for free-space checks.

## Consequences
+ Physics and rules are testable without WebGL; new places need no new collision code.
− Shapes outside the four solids must be composed or need a new kind with its own distance.
− Rates instead of moments: spins and snap rolls are only suggested.
− A change in `@wp/scene3d` changes the pictures of both games; both must be looked at.
− Saves are exact on the same browser engine only.

## Amendment (2026-12-25): model aircraft after real types
The owner asked for aircraft after eight real types. They are models in the manner of the others, not copies:
- Shapes are data in `airframes.ts`, made from our own numbers and general proportions; no downloaded model, drawing or texture. `docs/design/rc-flight.md` names the type each follows.
- Unarmed; no emblems, liveries, registrations or makers' names.
- Names and ids are our own, because type names can be protected marks. Asked about it, the owner answered “Andere Typnamen” (2026-12-25), read as: invented designations instead of the real ones. So a describing word is followed by “WPF” and a number of our own (#211). Ids stay as they are: they are part of the save format. The carrier jet (`deckjet`) was taken out in #218 after the owner called it redundant; its id stays reserved and leads to the hover jet (`RETIRED`), so stored flights go on.
- Passenger aircraft are not offered in the high-rise canyon (`PlaneSpec.notAt`).
