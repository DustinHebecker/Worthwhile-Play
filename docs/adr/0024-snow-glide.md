# 0024 — Snow glide: one body for riding, falling and gliding; the mountain as a function of the way

Status: Accepted (2026-12-28, orchestrator review of #229). Design: `docs/design/snow-glide.md`.

## Context
The owner asked for a game that goes down a snowy mountain by turns on skis or a snowboard and under a paraglider, with obstacles, speed,
possibly as a race, and with a feeling of adventure. Both ways of moving must feel different and share one state; a run must be resumable at
any tick, also in the middle of a change. RC-Racer (ADR 0022) drives in the plane on a height field, RC Flyer (ADR 0023) flies a rigid body.

## Decision
1. **Own simulation in pure TypeScript**, 60 Hz, no physics engine. One `Body` (place, velocity, heading, lean, on the snow?, glider open?);
   three small functions move it: `ride`, `fall`, `glide`. Contact decides about changes, so no change needs a state of its own.
2. **The glider is a point with airspeed and bank**, not a rigid body: a sink rate by airspeed, turning by bank, and speed given away returns
   as height for a moment (flaring). Attitude in the picture is derived.
3. **The mountain is a function of the way**: x runs down, `centre(x)` swings to the sides, a cross-section gives way, sides and walls. Height is
   exact everywhere, also far below the glider; the mesh samples it, with rows on every edge. Data per mountain are a few dozen numbers.
4. **Solids are round cones between two points** with one distance function; what is drawn follows them.
5. **Progress is x.** Lanterns count when passed at any distance, so every short cut is legal by geometry and nobody can miss a gate.
6. **Nothing ends a run**: a fall too deep is caught by the glider, a collision is a tumble in a snowball and a free place to stand up.
7. three.js 0.188.0 (reviewed in ADR 0022) in the lazy chunk only, `@wp/scene3d` for batching, textures and full screen; everything is drawn in code.

## Alternatives considered
- A free course curve with a distance field instead of a function of x: allows hairpins and loops, but costs a search per height and folds at
  tight bends. Going down a mountain does not need it; a way may still swing by about 50° to either side.
- The rigid body of RC Flyer for the glider: more truthful, but a hanging pilot is a pendulum that needs its own model and much tuning.
- A physics engine: nothing here is a problem between many bodies.

## Consequences
+ Rules and physics are testable without WebGL; a mountain is mostly data.
+ Exact resume in every phase comes for free.
− No overhangs in the ground: tunnels, caves and bridges are solids on top of it (planned for the ruins and the glacier).
− The way cannot turn back; a mountain with hairpins would need another ground.
− Saves are exact on the same browser engine only (`Math.sin`), as in ADR 0022.

## Amendment (2026-12-28): six mountains, themes, legs
- `themes.ts` separates what a mountain is made of from its shape. Rules know groomed, loose and slippery ground only.
- Widths may be measured across the way (`bends`), sides may differ (`left`), and a chasm (`trench`) or rollers (`waves`) belong to the height function, so
  physics, picture and tests still ask the same function.
- `Body` gained `legs` and `swing` (state version 2, `migrateState`).
