/**
 * three.js renderer (view side only; imported from the game's lazy chunk, never from metadata). Draws an environment from
 * data, the compiled track, the cars and what they leave behind, with a camera in one of several views; interpolates between
 * the previous and the current simulation tick. Everything is made in code (`gfx/`): shapes, materials, sky and mirrored
 * surroundings — no models, textures, fonts or HDRIs. Two levels: rich (bumps, reflections, soft shadows, more scenery) and
 * light for weak graphics hardware.
 */
import {
  Box3,
  ACESFilmicToneMapping,
  BoxGeometry,
  BufferGeometry,
  InstancedMesh,
  Object3D,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DataTexture,
  DirectionalLight,
  DoubleSide,
  EquirectangularReflectionMapping,
  Float32BufferAttribute,
  Fog,
  Group,
  HemisphereLight,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  PMREMGenerator,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
  type Material
  
} from 'three';
import { FAN_RADIUS, OIL_RADIUS, PAD_RADIUS, type BoosterKind } from './boosters';
import type { CarSpec } from './cars';
import { STANDARD_MODS, type Mods } from './garage';
import type { Environment } from './environments';
import { bar, Batch, drum, softBox } from '@wp/scene3d/batch';
import { buildCar } from './gfx/car';
import { free, Grains, TyreMarks } from './gfx/effects';
import { CLEARANCE, fieldOf, GAZE, gazeOf, roadUnder, viewFloor, viewOf, type CameraMode } from './gfx/camera';
import { addBackdrop, addProps, addScatter } from './gfx/props';
import { drawSky } from '@wp/scene3d/sky';
import { createMaterials } from '@wp/scene3d/materials';
import { hash, type Look } from '@wp/scene3d/textures';
import { addLoop, addMakeshift, type Glass } from './gfx/makeshift';
import { addCrop, addLaidRoad, addLand, addWaters, SQUARE } from './gfx/terrain';
import { createFires } from './gfx/fire';
import { between, createMovers, createRides, createStreaks, leaning } from './gfx/moving';
import type { LoopPose } from './loops';
import { whereIs } from './mishap';
import { besideAt, groundHeight, heightAt, levelAt, SURFACES, swayAt, trackOn, surfaceOf, windowOf, type CompiledTrack, type SurfaceId, type Vec2 } from './track';
import { groundAt, grounded, MARGIN } from './land';

export const CAMERAS = ['chase', 'high', 'overhead'] as const;

export interface RenderQuality {
  /** Fraction of the device pixel ratio used (capped at 2 in total). */
  readonly resolution: number;
  readonly shadows: boolean;
  /** Bumps, mirrored surroundings, more scenery and particles. */
  readonly rich: boolean;
}

export const QUALITY_HIGH: RenderQuality = { resolution: 1, shadows: true, rich: true };
export const QUALITY_LOW: RenderQuality = { resolution: 0.75, shadows: false, rich: false };
/** Automatic graphics only: what is left when even the light level stutters. */
export const QUALITY_LEAST: RenderQuality = { resolution: 0.5, shadows: false, rich: false };

export interface Pose {
  readonly x: number;
  readonly y: number;
  readonly h: number;
  /** Height of its wheels above the floor of the place, m. */
  readonly z?: number;
  /** The car's next gate (tells the level on a track that crosses over itself). */
  readonly g?: number;
  /** The way it is on, if not the road itself. */
  readonly way?: number;
  /** Rolling over: how far, 0 … 1. */
  readonly tip?: number;
  /** Lying off the road (the picture lets it rest there). */
  readonly out?: boolean;
  /** Inside a looping. */
  readonly loop?: LoopPose;
}

/** Things on the track that change during a race (boosters). */
export interface Dynamic {
  /** Height of each car above the road's own level (jumps, ramps), m. */
  readonly heights?: readonly number[];
  /** Per pad: is it filled? */
  readonly padsReady?: readonly boolean[];
  readonly oil?: readonly { readonly x: number; readonly y: number; readonly g?: number; readonly tape?: true }[];
  /** Effects to see on each car: a foam ring round it; a gust just let off (0 … 1, how far it has spread). */
  readonly bumpers?: readonly boolean[];
  readonly gusts?: readonly (number | undefined)[];
  /** Race clock in seconds: conveyor belts move with it. */
  readonly time?: number;
  /** Results cover one side of a wide picture (or the lower half of a tall one): keep the car in the rest. */
  readonly aside?: boolean;
  /** What each car drives on and whether it drives its turbo (traces and particles). */
  readonly grounds?: readonly SurfaceId[];
  readonly turbo?: readonly boolean[];
  /** How much of a slipstream each car drives in, 0 … 1. */
  readonly drafts?: readonly number[];
  readonly rockets?: readonly { readonly x: number; readonly y: number; readonly vx: number; readonly vy: number; readonly g?: number }[];
}

/** A booster pad to draw: position, direction of travel and what it shows (`null` = a random pad). */
export interface PadLook {
  readonly x: number;
  readonly y: number;
  readonly h: number;
  /** Height of the road there, m. */
  readonly z?: number;
  readonly kind: BoosterKind | null;
}

/** Streaks of air round a car in a slipstream: side, height, m, and where they start on their way (0 … 1). */
const AIR = [[1, 0.05, 0], [-1, 0.07, 0.45], [1.25, 0.12, 0.62], [-1.2, 0.14, 0.12], [0.5, 0.2, 0.3], [-0.5, 0.21, 0.78]] as const;

export interface RaceRenderer {
  readonly canvas: HTMLCanvasElement;
  /** Draws every car between its previous and current pose; the camera follows car 0 (the player). */
  render(prev: readonly Pose[], cur: readonly Pose[], alpha: number, speed: number, dynamic?: Dynamic): void;
  resize(width: number, height: number): void;
  /** Resolution and shadows change at once; `rich` is fixed when the renderer is made. */
  setQuality(q: RenderQuality): void;
  setCamera(mode: CameraMode): void;
  dispose(): void;
}

export interface RendererOptions {
  readonly reducedMotion: boolean;
  readonly quality: RenderQuality;
  readonly camera: CameraMode;
}

/** One car to draw: its model and body colour. */
export interface CarLook {
  readonly spec: CarSpec;
  readonly colour: number;
  /** Fitted parts, where they can be seen (standard if absent). */
  readonly mods?: Mods;
}

/** Computer drivers' body colours by grid order (distinct from the player's colours). */
export const OPPONENT_COLOURS: readonly number[] = [0x7b5ea7, 0x2a9d8f, 0xf08c2e];

const lerpAngle = (a: number, b: number, t: number): number => {
  let d = b - a;
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return a + d * t;
};

/** World mapping: simulation (x, y) → three (x, −z), y up. */
const W = (p: Vec2, h = 0): Vector3 => new Vector3(p[0], h, -p[1]);

/** The natural look of each surface (an environment may choose another). */
const SURFACE_LOOK: Readonly<Record<SurfaceId, Look>> = { floor: 'paving', carpet: 'carpet', grass: 'grass', gravel: 'gravel', tiles: 'tiles', water: 'water', sand: 'sand', leaves: 'leaves', dust: 'dust', earth: 'earth', mud: 'mud', maize: 'mud' };
/** Surfaces with a natural, uneven outline; the others are laid or cut and keep straight edges. */
/** Floors, paving, rugs: their edge is a line. */
const LAID: ReadonlySet<Look> = new Set<Look>(['concrete', 'asphalt', 'parquet', 'plywood', 'paving', 'tiles', 'boards', 'wood', 'carpet', 'fabric', 'rubber', 'metal', 'gloss', 'plain']);
const LOOSE: ReadonlySet<SurfaceId> = new Set<SurfaceId>(['water', 'mud', 'gravel', 'leaves', 'sand', 'dust', 'earth', 'maize']);

const BARRIER_HEIGHT = 0.085;
const BARRIER_WIDTH = 0.045;

/** The road between the walls, in lengthwise strips: worn darker where the cars drive, lighter at the edges. */
function addRoad(b: Batch, track: CompiledTrack, look: Look, colour: number, start = 0, end = track.centre.length, up = 0.001): void {
  const across = [0, 0.09, 0.26, 0.42, 0.58, 0.74, 0.91, 1];
  const n = track.centre.length;
  const lawn = look === 'grass';
  for (let i = start; i < end; i++) {
    const j = (i + 1) % n;
    // High above the ground nobody has worn it.
    if (Math.min(track.height[i] as number, track.height[j] as number) > 0.25) continue;
    const [l0, l1, r0, r1] = [track.left[i], track.left[j], track.right[i], track.right[j]] as [Vec2, Vec2, Vec2, Vec2];
    for (let k = 0; k + 1 < across.length; k++) {
      const [u, v] = [across[k] as number, across[k + 1] as number];
      const at = (l: Vec2, r: Vec2, t: number) => [l[0] + (r[0] - l[0]) * t, up, -(l[1] + (r[1] - l[1]) * t)] as const;
      const [a, c, d, e] = [at(l0, r0, u), at(l0, r0, v), at(l1, r1, u), at(l1, r1, v)];
      const edge = k === 0 || k === across.length - 2;
      // On a lawn the road is mown in stripes; elsewhere tyres have darkened the lanes.
      const tone = lawn ? (Math.floor(i / 8) % 2 ? 1.32 : 1.06) * (edge ? 0.8 : 1) : edge ? 0.82 : k % 2 ? 1 : 0.88;
      b.tris([...a, ...c, ...d, ...d, ...c, ...e], look, colour, () => tone);
    }
  }
}

/** Ground by stretch of road, where the road lies on the ground (on decks the deck shows it). */
function addFloors(b: Batch, track: CompiledTrack, colours: Environment['colours']['surfaces'], looks: Environment['looks']['surfaces'], start = 0, end = Infinity): void {
  const m = track.centre.length;
  for (const f of track.floors) {
    const colour = colours[f.surface];
    if (colour === undefined) continue;
    const loose = LOOSE.has(f.surface);
    for (let i = Math.max(start, f.from); i < Math.min(end, f.to); i++) {
      const [j, k] = [i % m, (i + 1) % m];
      if (Math.max(track.height[j] as number, track.height[k] as number) > 0.001) continue;
      // Loose ground ends in an uneven line, laid ground with a clean edge.
      const reach = (s: number, side: number) => (track.half[s % m] as number) + (loose ? hash(s, side, 23) * 0.16 - 0.12 + (Math.min(s - f.from, f.to - s) < 4 ? -0.35 * hash(s, side, 29) : 0) : 0.02);
      const at = (s: number, side: 1 | -1) => {
        const [c, t] = [track.centre[s % m] as Vec2, track.tangent[s % m] as Vec2];
        const off = reach(s, side) * side;
        return [c[0] - t[1] * off, 0.0026, -(c[1] + t[0] * off)] as const;
      };
      b.tris([...at(i, 1), ...at(i, -1), ...at(i + 1, 1), ...at(i + 1, 1), ...at(i, -1), ...at(i + 1, -1)], looks?.[f.surface] ?? SURFACE_LOOK[f.surface], colour);
    }
  }
}

/** A surface patch: cut with straight edges, or spread out with an uneven outline that stays inside its rectangle. */
function addPatch(b: Batch, rect: readonly [number, number, number, number], loose: boolean, look: Look, colour: number, seed: number): void {
  const [x0, y0, x1, y1] = rect;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const n = loose ? 72 : 4;
  const rim: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    if (!loose) rim.push([[x0, y0], [x1, y0], [x1, y1], [x0, y1]][i] as unknown as Vec2);
    else {
      const a = (i / n) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      // Nearly a rectangle with round corners, its edge moving in and out a little.
      const f = Math.pow(Math.abs(c) ** 7 + Math.abs(s) ** 7, -1 / 7) * (0.985 - 0.05 * hash(i, 1, seed) - 0.03 * hash(Math.floor(i / 6), 2, seed));
      rim.push([cx + c * f * (x1 - cx), cy + s * f * (y1 - cy)]);
    }
  }
  const h = 0.0022;
  const pos: number[] = [];
  rim.forEach((p, i) => {
    const q = rim[(i + 1) % n] as Vec2;
    pos.push(cx, h, -cy, p[0], h, -p[1], q[0], h, -q[1]);
  });
  b.tris(pos, look, colour);
  // A laid mat has a hem.
  if (!loose && look === 'carpet') for (const [ax, ay, bx, by] of [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]] as const) b.add(softBox(Math.abs(bx - ax) + 0.05 || 0.05, 0.012, Math.abs(by - ay) + 0.05 || 0.05, 0.004), 'fabric', 0xf1ead8, { at: [(ax + bx) / 2, 0.004, -(ay + by) / 2] });
}

/** A low barrier with a rounded top along a wall, in segments of alternating colour. */
function addBarrier(b: Batch, points: readonly Vec2[], centre: readonly Vec2[], look: Look, colour: number, stripe: number): void {
  const profile = [[0, 0], [0, 0.72], [0.18, 0.95], [0.5, 1], [0.82, 0.95], [1, 0.72], [1, 0]] as const;
  const n = points.length;
  const rings = points.map((p, i) => {
    const c = centre[i] as Vec2;
    const l = Math.hypot(p[0] - c[0], p[1] - c[1]) || 1;
    const out: Vec2 = [(p[0] - c[0]) / l, (p[1] - c[1]) / l];
    return profile.map(([o, h]) => [p[0] + out[0] * o * BARRIER_WIDTH, h * BARRIER_HEIGHT, -(p[1] + out[1] * o * BARRIER_WIDTH)] as const);
  });
  let run = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [p, q] = [points[i], points[j]] as [Vec2, Vec2];
    const [r0, r1] = [rings[i], rings[j]] as [(typeof rings)[number], (typeof rings)[number]];
    const pos: number[] = [];
    for (let k = 0; k + 1 < profile.length; k++) {
      const [a, c, d, e] = [r0[k], r0[k + 1], r1[k], r1[k + 1]] as [readonly number[], readonly number[], readonly number[], readonly number[]];
      pos.push(...a, ...d, ...c, ...c, ...d, ...e, ...a, ...c, ...d, ...c, ...e, ...d);
    }
    b.tris(pos, look, Math.floor(run / 0.42) % 2 ? stripe : colour);
    run += Math.hypot(q[0] - p[0], q[1] - p[1]);
  }
}

/** A solid with vertical sides over an outline (narrowings), its top edge lighter. */
function addBlock(b: Batch, outline: readonly Vec2[], height: number, look: Look, colour: number): void {
  const [a, c, d, e] = outline as [Vec2, Vec2, Vec2, Vec2];
  const pos: number[] = [];
  const tri = (...p: Vector3[]) => p.forEach((v) => pos.push(v.x, v.y, v.z));
  for (const [p, q] of [[a, c], [c, d], [d, e], [e, a]] as const) {
    tri(W(p), W(q), W(p, height), W(p, height), W(q), W(q, height));
    tri(W(p), W(p, height), W(q), W(p, height), W(q, height), W(q));
  }
  tri(W(a, height), W(c, height), W(d, height), W(a, height), W(d, height), W(e, height));
  tri(W(a, height), W(d, height), W(c, height), W(a, height), W(e, height), W(d, height));
  b.tris(pos, look, colour);
}

/** A ramp: slope, two side faces and the back below its edge, a warning band on top. */
function addRamp(b: Batch, r: CompiledTrack['ramps'][number], look: Look, colour: number): void {
  const l: Vec2 = [r.edge.ax, r.edge.ay];
  const e: Vec2 = [r.edge.bx, r.edge.by];
  const back = (p: Vec2, d: number, lift = 0): Vector3 => W([p[0] - r.dir[0] * d, p[1] - r.dir[1] * d], Math.max(0.003, r.height * (1 - d / r.length)) + lift);
  const pos: number[] = [];
  const tri = (...p: Vector3[]) => p.forEach((v) => pos.push(v.x, v.y, v.z));
  tri(back(l, r.length), back(e, r.length), back(l, 0), back(l, 0), back(e, r.length), back(e, 0));
  tri(W(l), W(l, r.height), W(e), W(e), W(l, r.height), W(e, r.height));
  tri(W(l), W(e), W(l, r.height), W(e), W(e, r.height), W(l, r.height));
  b.tris(pos, look, colour);
  // Slanted black and yellow, told by its pattern as well as its colour.
  const n = 12;
  for (let i = 0; i < n; i++) {
    const m = (t: number): Vec2 => [l[0] + (e[0] - l[0]) * t, l[1] + (e[1] - l[1]) * t];
    const [p, q] = [m(i / n), m((i + 1) / n)];
    b.tris([back(p, 0.1, 0.003), back(q, 0.1, 0.003), back(p, 0, 0.003), back(p, 0, 0.003), back(q, 0.1, 0.003), back(q, 0, 0.003)].flatMap((v) => [v.x, v.y, v.z]), 'plain', i % 2 ? 0x24262b : 0xf0c030);
  }
}

/** Direction chevrons painted on the road at every gate after the start (shape shows the way, not colour). */
function addChevrons(b: Batch, track: CompiledTrack, colour: number): void {
  const pos: number[] = [];
  const size = Math.min(0.13, track.half[0]! * 0.26);
  track.gateSample.forEach((i, g) => {
    if (g === 0 || track.pit[i]) return;
    const c = track.centre[i] as Vec2;
    const t = track.tangent[i] as Vec2;
    const [nx, ny] = [-t[1], t[0]];
    for (const shift of [-0.13, 0.13]) {
      const [bx, by] = [c[0] + t[0] * shift, c[1] + t[1] * shift];
      const tip: Vec2 = [bx + t[0] * size, by + t[1] * size];
      const l: Vec2 = [bx + nx * size, by + ny * size];
      const r: Vec2 = [bx - nx * size, by - ny * size];
      const notch: Vec2 = [bx + t[0] * size * 0.4, by + t[1] * size * 0.4];
      for (const tri of [[l, notch, tip], [r, tip, notch]] as const) for (const p of tri) pos.push(p[0], levelAt(track, i, -(p[0] - c[0]) * t[1] + (p[1] - c[1]) * t[0]) + (track.hilly ? 0.009 : 0.0045), -p[1]);
    }
  });
  b.tris(pos, 'plain', colour);
}

/** Start and finish: a chequered strip on the road and a banner over it (shape, not colour, marks it). */
function addStart(b: Batch, track: CompiledTrack, stripe: number): void {
  const g = track.gates[0];
  const t = track.tangent[0];
  if (!g || !t) return;
  const cols = 12;
  const at = (u: number, off: number): Vec2 => [g.ax + (g.bx - g.ax) * u + t[0] * off, g.ay + (g.by - g.ay) * u + t[1] * off];
  const s = Math.hypot(g.bx - g.ax, g.by - g.ay) / cols;
  for (let i = 0; i < cols; i++)
    for (let r = 0; r < 3; r++) {
      const [p, q, u, v] = [at(i / cols, (r - 1.5) * s), at((i + 1) / cols, (r - 1.5) * s), at(i / cols, (r - 0.5) * s), at((i + 1) / cols, (r - 0.5) * s)];
      b.tris([p[0], 0.005, -p[1], q[0], 0.005, -q[1], u[0], 0.005, -u[1], u[0], 0.005, -u[1], q[0], 0.005, -q[1], v[0], 0.005, -v[1]], 'plain', (i + r) % 2 ? 0x17181b : 0xffffff);
    }
  // Posts stand on the barriers; the banner hangs well above the cameras' line of sight to the car.
  const top = 1.32;
  const over = 0.06;
  const a = at(-over, 0);
  const z = at(1 + over, 0);
  const turn = Math.atan2(z[1] - a[1], z[0] - a[0]);
  const wide = Math.hypot(z[0] - a[0], z[1] - a[1]);
  for (const p of [a, z]) {
    b.add(bar([p[0], 0, -p[1]], [p[0], top, -p[1]], 0.02, 12), 'gloss', 0xf4f3ee);
    b.add(drum(0.055, 0.05, 18), 'gloss', stripe, { at: [p[0], 0.1, -p[1]] });
  }
  b.within({ at: [(a[0] + z[0]) / 2, top - 0.1, -(a[1] + z[1]) / 2], turn: [0, turn, 0] }, () => {
    b.add(softBox(wide, 0.23, 0.025, 0.006), 'gloss', stripe);
    const n = 16;
    for (const side of [-1, 1]) for (let i = 0; i < n; i++) for (let r = 0; r < 2; r++) b.add(new BoxGeometry(wide / n, 0.075, 0.003), 'plain', (i + r) % 2 ? 0x17181b : 0xffffff, { at: [((i + 0.5) / n - 0.5) * wide, (r - 0.5) * 0.075, side * 0.0145] });
  });
}

/**
 * A pad's symbol, built from primitives, so the booster is told by its shape (not only its colour): turbo = double
 * arrow, spring = coil, oil = drop, rocket = rocket, spikes = wheel with tread, bumper = foam ring, fan = fan on its foot, tape = roll, random pad = diamond. Faces +x.
 */
export function buildSymbol(kind: BoosterKind | null): Group {
  const g = new Group();
  const m = (c: number) => new MeshStandardMaterial({ color: c, roughness: 0.35, emissive: c, emissiveIntensity: 0.25 });
  if (kind === 'turbo') {
    const shape = new BufferGeometry();
    const pts: number[] = [];
    for (const dx of [-0.05, 0.05]) {
      // A flat chevron pointing +x.
      const tip = [dx + 0.07, 0, 0];
      const l = [dx - 0.04, 0, -0.07];
      const r = [dx - 0.04, 0, 0.07];
      const n = [dx, 0, 0];
      pts.push(...l, ...n, ...tip, ...r, ...tip, ...n);
    }
    shape.setAttribute('position', new Float32BufferAttribute(pts, 3));
    shape.computeVertexNormals();
    const chev = new Mesh(shape, m(0xf2a516));
    chev.material.side = DoubleSide;
    chev.position.y = 0.03;
    g.add(chev);
  } else if (kind === 'spring') {
    for (let i = 0; i < 3; i++) {
      const ring = new Mesh(new TorusGeometry(0.06, 0.012, 6, 16), m(0x4fa36b));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.03 + i * 0.03;
      g.add(ring);
    }
  } else if (kind === 'oil') {
    const drop = new Mesh(new SphereGeometry(0.055, 12, 8), m(0x30343c));
    drop.position.y = 0.07;
    const tip = new Mesh(new ConeGeometry(0.04, 0.07, 12), m(0x30343c));
    tip.position.y = 0.14;
    g.add(drop, tip);
  } else if (kind === 'rocket') {
    const bodyMesh = new Mesh(new CylinderGeometry(0.025, 0.025, 0.12, 10), m(0xc0392b));
    bodyMesh.rotation.z = Math.PI / 2;
    bodyMesh.position.y = 0.06;
    const nose = new Mesh(new ConeGeometry(0.025, 0.05, 10), m(0xeeeeee));
    nose.rotation.z = -Math.PI / 2;
    nose.position.set(0.085, 0.06, 0);
    g.add(bodyMesh, nose);
  } else if (kind === 'spikes') {
    // A car's wheel: tyre with blocks of tread, a pale rim with red spokes.
    const tyre = new Mesh(new TorusGeometry(0.056, 0.026, 10, 24), m(0x23262c));
    tyre.position.y = 0.09;
    const rim = new Mesh(new CylinderGeometry(0.04, 0.04, 0.03, 20), m(0xe9edf0));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.09;
    g.add(tyre, rim);
    for (let i = 0; i < 5; i++) {
      const spoke = new Mesh(new BoxGeometry(0.036, 0.01, 0.036), m(0xd23c3c));
      const a = (i * 2 * Math.PI) / 5 + Math.PI / 2;
      spoke.position.set(Math.cos(a) * 0.019, 0.09 + Math.sin(a) * 0.019, 0);
      spoke.rotation.z = a;
      g.add(spoke);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * 2 * Math.PI) / 12;
      const block = new Mesh(new BoxGeometry(0.012, 0.014, 0.046), m(0xdfe6ec));
      block.position.set(Math.cos(a) * 0.083, 0.09 + Math.sin(a) * 0.083, 0);
      block.rotation.z = a;
      g.add(block);
    }
  } else if (kind === 'bumper') {
    const ring = new Mesh(new TorusGeometry(0.07, 0.028, 10, 22), m(0x3f9be0));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.06;
    g.add(ring);
  } else if (kind === 'fan') {
    // A fan on its foot, blowing the way the race goes.
    const hub = new Mesh(new SphereGeometry(0.018, 10, 8), m(0xd23c3c));
    hub.position.set(0.012, 0.11, 0);
    const cage = new Mesh(new TorusGeometry(0.072, 0.008, 6, 24), m(0xf4f3ee));
    cage.rotation.y = Math.PI / 2;
    cage.position.y = 0.11;
    const foot = new Mesh(new CylinderGeometry(0.034, 0.04, 0.012, 16), m(0x7f8b99));
    foot.position.set(-0.012, 0.008, 0);
    const pole = new Mesh(new CylinderGeometry(0.008, 0.008, 0.05, 8), m(0x7f8b99));
    pole.position.set(-0.012, 0.03, 0);
    g.add(hub, cage, foot, pole);
    for (let i = 0; i < 3; i++) {
      const blade = new Mesh(new BoxGeometry(0.052, 0.034, 0.006), m(0x49a7e8));
      const a = (i * 2 * Math.PI) / 3 + 0.5;
      blade.position.set(0, 0.11 + Math.sin(a) * 0.036, Math.cos(a) * 0.036);
      blade.rotation.set(-a, Math.PI / 2, 0, 'XYZ');
      g.add(blade);
    }
    // Three streaks of wind.
    for (const [y, z, long] of [[0.15, 0.035, 0.07], [0.11, -0.01, 0.1], [0.07, 0.03, 0.06]] as const) {
      const wind = new Mesh(new BoxGeometry(long, 0.007, 0.007), m(0x9fd3ff));
      wind.position.set(0.05 + long / 2, y, z);
      g.add(wind);
    }
  } else if (kind === 'tape') {
    const roll = new Mesh(new TorusGeometry(0.052, 0.026, 4, 24), m(0xd8342c));
    roll.position.y = 0.09;
    const end = new Mesh(new BoxGeometry(0.09, 0.006, 0.045), m(0xf6f4ee));
    end.position.set(0.05, 0.012, 0);
    g.add(roll, end);
  } else {
    const diamond = new Mesh(new BoxGeometry(0.08, 0.08, 0.08), m(0x6c7bd6));
    diamond.rotation.set(Math.PI / 4, 0, Math.PI / 4);
    diamond.position.y = 0.09;
    g.add(diamond);
  }
  // What is flat and round shows its side to the driver, not its edge.
  if (kind === 'spikes' || kind === 'tape') {
    const faced = new Group();
    g.rotation.y = 1.15;
    faced.add(g);
    return faced;
  }
  return g;
}

/** Past this angle of a loop its own band hides the car from beside, radians. */
const DESCENT = 3.6;

/** Colours of what wheels throw up; a surface without an entry throws nothing. */
const DUST: Readonly<Partial<Record<SurfaceId, { readonly colour: number; readonly wet?: boolean }>>> = { grass: { colour: 0x7f9a4a }, gravel: { colour: 0xcbbd9c }, sand: { colour: 0xd9c08e }, earth: { colour: 0xb59468 }, dust: { colour: 0xd6cebf }, leaves: { colour: 0xc8742c }, mud: { colour: 0x5a4330, wet: true }, maize: { colour: 0x6a9a3e }, water: { colour: 0xd8ebf5, wet: true } };

export function createRaceRenderer(env: Environment, track: CompiledTrack, looks: readonly CarLook[], options: RendererOptions, pads: readonly PadLook[] = []): RaceRenderer {
  const canvas = document.createElement('canvas');
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.type = PCFShadowMap;
  const { rich } = options.quality;
  const scene = new Scene();
  const owned: { dispose(): void }[] = [];
  const { w: aw, d: ad, h: ah } = env.area;
  const open = ah <= 0;

  /* ---------- Sky, light, materials ---------- */
  const texture = (data: Uint8Array, width: number, height: number, srgb: boolean): DataTexture => {
    const t = new DataTexture(data, width, height, RGBAFormat);
    if (srgb) t.colorSpace = SRGBColorSpace;
    t.magFilter = LinearFilter;
    t.minFilter = LinearFilter;
    t.needsUpdate = true;
    owned.push(t);
    return t;
  };
  const skyWide = rich ? 512 : 256;
  const sky = texture(drawSky(open, open ? env.colours.sky : env.colours.wall, env.colours.ground, skyWide), skyWide, skyWide / 2, true);
  sky.mapping = EquirectangularReflectionMapping;
  sky.wrapS = RepeatWrapping;
  const pmrem = new PMREMGenerator(renderer);
  const around = pmrem.fromEquirectangular(sky);
  pmrem.dispose();
  owned.push(around);
  if (open) {
    // Wide places need a wider sky.
    const wide = Math.max(1, Math.max(aw, ad) / 42);
    const dome = new Mesh(new SphereGeometry(46 * wide, 32, 16), new MeshBasicMaterial({ map: sky, side: DoubleSide, fog: false, depthWrite: false, toneMapped: false }));
    dome.position.set(aw / 2, 0, -ad / 2);
    dome.scale.x = -1;
    dome.renderOrder = -1;
    scene.add(dome);
    scene.fog = new Fog(new Color(env.colours.sky).lerp(new Color(0xffffff), 0.25), 16 * wide, 44 * wide);
  } else scene.background = new Color(env.colours.wall).multiplyScalar(0.8);

  // Cars and shiny things always mirror their surroundings; matt ground only needs that in rich mode.
  const { made, of: material } = createMaterials({
    rich,
    anisotropy: Math.min(rich ? 8 : 2, renderer.capabilities.getMaxAnisotropy()),
    shine: (look, f) => ({ envMap: around.texture, envMapIntensity: look === 'glass' ? 1.3 : f.rough < 0.5 ? 0.85 : 0.5 }),
    own: (t) => owned.push(t)
  });

  scene.add(new HemisphereLight(open ? 0xdcebff : 0xffffff, open ? env.colours.ground : 0xb0a08a, rich ? 0.9 : 1.5));
  const sun = new DirectionalLight(open ? 0xfff0d6 : 0xfff4e4, rich ? 2.6 : 2.1);
  const sunFrom = new Vector3(open ? 5.5 : 3.2, open ? 7.5 : 8, open ? 4 : 3);
  sun.shadow.mapSize.set(rich ? 2048 : 1024, rich ? 2048 : 1024);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.012;
  sun.shadow.radius = 4;
  // The shadow follows the player: a small area in high detail instead of the whole room in blocks.
  const reach = 4.6;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 22 });
  scene.add(sun, sun.target);

  /* ---------- The place ---------- */
  const flat = new Batch();
  const solid = new Batch();
  const { colours, looks: made_of } = env;
  const far = open ? 45 : 0;
  // Ground a little below everything that lies on it.
  const g0 = -0.006;
  const [x0, x1, z0, z1] = [-far, aw + far, far, -ad - far];
  const lowest = new Batch();
  const plain = (u0: number, v0: number, u1: number, v1: number) => lowest.tris([u0, g0, v0, u1, g0, v0, u0, g0, v1, u0, g0, v1, u1, g0, v0, u1, g0, v1], made_of.ground, colours.ground, () => (made_of.ground === 'grass' ? 0.9 : 1));
  if (!track.ground) plain(x0, z0, x1, z1);
  else {
    // The land has its own ground; the plain goes on around it.
    const b = MARGIN - 0.5;
    plain(x0, z0, -b, z1);
    plain(aw + b, z0, x1, z1);
    plain(-b, z0, aw + b, b);
    plain(-b, -ad - b, aw + b, z1);
  }
  if (!open) {
    for (const [ax, az, bx, bz] of [[0, 0, aw, 0], [aw, -ad, 0, -ad], [0, -ad, 0, 0], [aw, 0, aw, -ad]] as const) {
      // Facing inwards only, so a camera outside the room sees through them.
      solid.tris([bx, 0, bz, ax, 0, az, bx, ah, bz, bx, ah, bz, ax, 0, az, ax, ah, az], made_of.wall ?? 'plaster', colours.wall, (_, y) => 0.82 + 0.18 * Math.min(1, y / 0.6));
      const long = Math.hypot(bx - ax, bz - az);
      solid.add(softBox(long, 0.1, 0.03, 0.006), 'gloss', 0xf4f1ea, { at: [(ax + bx) / 2, 0.05, (az + bz) / 2], turn: [0, ax === bx ? Math.PI / 2 : 0, 0] });
    }
  }
  const { makeshift } = env;
  if (!track.ground && (!makeshift || makeshift.worn)) addRoad(flat, track, made_of.road, colours.road);
  track.ways.forEach((w, k) => {
    if (!track.ground && makeshift?.ways?.[k]?.worn) addRoad(flat, w.track, made_of.road, colours.road, w.from, w.to, 0.0006);
  });
  track.surfaces.forEach((s, i) => {
    const colour = colours.surfaces[s.surface];
    if (colour !== undefined) addPatch(flat, s.rect, LOOSE.has(s.surface), made_of.surfaces?.[s.surface] ?? SURFACE_LOOK[s.surface], colour, i + 3);
  });
  if (!track.ground) addFloors(flat, track, colours.surfaces, made_of.surfaces);
  for (const w of track.ground ? [] : track.ways) addFloors(flat, w.track, colours.surfaces, made_of.surfaces, w.from, w.to);
  addChevrons(flat, track, makeshift?.mark ?? 0xffffff);
  // What lines a makeshift road, by squares of the place, so that only the ones in view cost anything.
  const blocks: Batch[] = [];
  const squares = new Map<number, Batch>();
  const corners = new Map<Batch, Vec2>();
  const block = () => {
    blocks.push(new Batch());
    return blocks[blocks.length - 1] as Batch;
  };
  // On the land everything by squares: a wide place is never in view as a whole, and what stands far off is not drawn.
  const square = (x: number, y: number): Batch => {
    const k = Math.floor(x / SQUARE + 50) * 200 + Math.floor(y / SQUARE + 50);
    let b = squares.get(k);
    if (!b) {
      squares.set(k, (b = block()));
      corners.set(b, [(Math.floor(x / SQUARE) + 0.5) * SQUARE, (Math.floor(y / SQUARE) + 0.5) * SQUARE]);
    }
    return b;
  };
  const running = new Batch();
  const glass = makeshift ? addMakeshift(solid, { ...env, makeshift }, track, rich, block, running, track.ground ? square : undefined) : [];
  if (!makeshift) {
    addStart(solid, track, made_of.stripe);
    for (const side of [track.left, track.right]) addBarrier(solid, side, track.centre, made_of.barrier, colours.barrier, made_of.stripe);
    for (const r of track.ramps) addRamp(solid, r, made_of.block ?? 'plain', colours.block ?? colours.barrier);
  }
  for (const n of track.narrows) addBlock(solid, n, 0.22, made_of.block ?? 'plain', colours.block ?? colours.barrier);
  if (track.ground) {
    // Loose ground frays at the edge; what somebody has laid or poured does not.
    const frays = (look: Look, loose: boolean) => makeshift?.worn === true && loose && !LAID.has(look);
    const all = [track, ...track.ways.map((w) => w.track)];
    const ragged = frays(made_of.road, true) || all.some((t) => t.floors.some((f) => frays(made_of.surfaces?.[f.surface] ?? SURFACE_LOOK[f.surface], LOOSE.has(f.surface))));
    // A larger place is laid out a little more coarsely with light graphics.
    addLand(block, env, track, rich ? 0.5 : Math.max(0.75, Math.sqrt(aw * ad) / 95), ragged);
    const dress = (t: CompiledTrack) => (i: number) => {
      const s = surfaceOf(t, i);
      const own = s === t.base ? undefined : colours.surfaces[s];
      const [look, loose] = own === undefined ? [made_of.road, true] : [made_of.surfaces?.[s] ?? SURFACE_LOOK[s], LOOSE.has(s)];
      return { look, colour: own ?? colours.road, loose, frays: frays(look, loose) };
    };
    addLaidRoad(square, track, dress(track), 0, track.centre.length, 0, makeshift?.crown);
    for (const w of track.ways) addLaidRoad(square, w.track, dress(w.track), Math.max(0, w.from - 2), w.to + 2, -0.004);
    addWaters(running, track.ground, colours.surfaces.water ?? 0x5fa3c4);
    if (makeshift?.crop) addCrop(block, track.ground, makeshift.crop, rich);
    for (const [i, p] of grounded(track.ground, env.props).entries()) addProps(square(p.x, p.y), [p], i, rich);
    for (const [i, p] of (makeshift?.high ?? []).entries()) addProps(square(p.x, p.y), [p], i + 7, rich);
    addScatter(solid, env, track, rich ? 1 : 0.35, square);
  } else {
    addProps(solid, env.props);
    addScatter(solid, env, track, rich ? 1 : 0.35);
  }
  addBackdrop(solid, env, rich ? 1 : 0.6, rich);
  const ground = flat.meshes(material);
  // The ground of the place always loses against what lies on it: it is one huge face, and its depth is less exact than theirs.
  ground.add(
    ...lowest.meshes((look) => {
      const m = Object.assign(material(look).clone(), { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 });
      made.set('ground', m);
      return m;
    }).children
  );
  ground.traverse((o) => (o.castShadow = false));
  const things = solid.meshes(material);
  // Leaves, blades and walls are single sheets of triangles made for both sides; nothing here moves.
  const distant: { readonly group: Group; readonly at: Vec2 }[] = [];
  const groups = blocks.map((b) => {
    const group = b.meshes(material);
    const at = corners.get(b);
    if (at) distant.push({ group, at });
    return group;
  });
  for (const group of [ground, things, ...groups]) {
    group.traverse((o) => {
      o.matrixAutoUpdate = false;
      o.updateMatrix();
    });
    scene.add(group);
  }

  // Running water is clear: the car in it stays in sight.
  const stream = running.meshes((look) => {
    const m = material(look).clone();
    Object.assign(m, { transparent: true, opacity: 0.6, depthWrite: false });
    owned.push(m);
    return m;
  });
  stream.traverse((o) => {
    o.castShadow = false;
    o.renderOrder = 1;
  });
  scene.add(stream);

  // What the road runs under: solid, but as clear as glass while it hides the car (its shadow stays).
  const clear = new Map<Material, Material>();
  const roofs = [
    ...(makeshift?.covers ?? []).map((c) => {
      const batch = new Batch();
      addProps(batch, c.props);
      return { ...c, batch };
    }),
    ...glass
  ];
  const glassy = (full: Material): Material => {
    let thin = clear.get(full);
    if (!thin) {
      thin = full.clone();
      Object.assign(thin, { transparent: true, opacity: 0.16, depthWrite: false });
      clear.set(full, thin);
      owned.push(thin);
    }
    return thin;
  };
  const covers = roofs.map((c) => {
    const roof = c.batch;
    const group = roof.meshes(material);
    scene.add(group);
    const sheets = group.children.map((o) => {
      const mesh = o as Mesh;
      const full = mesh.material as Material;
      return { mesh, full, thin: glassy(full) };
    });
    return { ...c, sheets, hidden: false };
  });
  // Hanging bridges lean by the race clock.
  if (makeshift?.panes) {
    const batch = new Batch();
    addProps(batch, makeshift.panes);
    const group = batch.meshes((look) => glassy(material(look)));
    for (const o of group.children) o.castShadow = false;
    scene.add(group);
  }
  const bridges = covers.flatMap((c) => {
    const { sway } = c as { sway?: Glass['sway'] };
    return sway ? c.sheets.map(({ mesh }) => leaning(mesh, sway)) : [];
  });
  // Loopings turn to glass while they stand between the camera and the car that has just come out.
  const rings = track.loops.flatMap((l) => {
    if (!makeshift?.loop) return [];
    const [up, down] = [new Batch(), new Batch()];
    addLoop(up, track, l, makeshift.loop, down);
    const groups = [up, down].map((batch) => batch.meshes(material));
    scene.add(...groups);
    const box = new Box3();
    for (const g of groups) box.expandByObject(g);
    // The half that leads down also hides the car on it: it turns to glass on the way down.
    return groups.map((g, k) => ({ l, box, down: k === 1, sheets: g.children.map((o) => ({ mesh: o as Mesh, full: (o as Mesh).material as Material })), hidden: false }));
  });
  /** Does this cover lie between the camera and a point on the road? */
  const hides = (c: (typeof covers)[number], x: number, y: number, level: number): boolean => {
    const up = camera.position.y;
    if (up <= c.clearance || level > c.clearance - 0.2) return false;
    const f = (c.clearance - level) / Math.max(0.01, up - level);
    const [px, py] = [x + (camera.position.x - x) * f, y + (-camera.position.z - y) * f];
    return px > c.rect[0] - 0.4 && px < c.rect[2] + 0.4 && py > c.rect[1] - 0.4 && py < c.rect[3] + 0.4;
  };

  // Conveyor belts: a dark band between rails, with arrows that run in its direction (still with reduced motion).
  const belts = track.belts.map((b) => {
    const [bx0, by0, bx1, by1] = b.rect;
    const speed = Math.hypot(b.v[0], b.v[1]);
    const d: Vec2 = [b.v[0] / speed, b.v[1] / speed];
    const along = Math.abs(d[0]) > 0.5;
    const long = along ? bx1 - bx0 : by1 - by0;
    const wide = along ? by1 - by0 : bx1 - bx0;
    const band = new Batch();
    // On the land the road itself lies a little above the ground.
    const up = track.ground ? 0.03 : 0.0025;
    band.tris([bx0, up, -by0, bx1, up, -by0, bx0, up, -by1, bx0, up, -by1, bx1, up, -by0, bx1, up, -by1], 'rubber', 0x33373c);
    scene.add(band.meshes(material));
    const step = 0.4;
    const s = 0.09;
    const pos: number[] = [];
    for (let a = 0; a < Math.floor((long - 2 * s) / step); a++)
      for (const side of [-wide / 4, wide / 4]) {
        const px = (bx0 + bx1) / 2 + d[0] * (-long / 2 + s + a * step) - d[1] * side;
        const py = (by0 + by1) / 2 + d[1] * (-long / 2 + s + a * step) + d[0] * side;
        for (const [f, o] of [[-s, s], [-s, -s], [s, 0]] as const) pos.push(px + d[0] * f - d[1] * o, up + (track.ground ? 0.006 : 0.001), -(py + d[1] * f + d[0] * o));
      }
    const arrows = new Batch();
    arrows.tris(pos, 'plain', 0xf5c832);
    const group = arrows.meshes(material);
    scene.add(group);
    return { group, d, speed, step };
  });

  // What moves by the race clock, and the foam that runs with moving water.
  const movers = createMovers(track, makeshift?.movers ?? [], material, glassy);
  const streaks = makeshift?.band === undefined ? createStreaks(track) : null;
  scene.add(movers.group);
  const rides = createRides(makeshift?.rides ?? [], material);
  scene.add(rides.group);
  if (streaks) scene.add(streaks.mesh);
  const fires = createFires(makeshift?.fires ?? []);
  if (fires) {
    scene.add(fires.group);
    owned.push(fires);
  }

  /* ---------- Cars ---------- */
  const dot = new Uint8Array(32 * 32 * 4);
  for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) dot[(j * 32 + i) * 4 + 3] = Math.round(150 * Math.max(0, 1 - Math.hypot(i - 15.5, j - 15.5) / 16) ** 0.8);
  const shade = new MeshBasicMaterial({ map: texture(dot, 32, 32, false), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  owned.push(shade);
  const cars = looks.map((l, i) => {
    const model = buildCar(l.spec, l.colour, l.mods ?? STANDARD_MODS, i + 1, material);
    // Without real shadows a soft dark spot ties the car to the ground.
    const spot = new Mesh(new PlaneGeometry(l.spec.length * 1.5, l.spec.width * 1.9), shade);
    spot.rotation.x = -Math.PI / 2;
    spot.renderOrder = 2;
    const holder = new Group();
    holder.add(spot);
    scene.add(model.root, holder);
    return { ...model, holder, spec: l.spec, roll: 0, pitch: 0, bob: 0, was: 0, wasSpeed: 0, steer: 0, tilt: 0, slant: 0, fall: 0 };
  });

  const marks = new TyreMarks();
  const grains = new Grains();
  scene.add(marks.mesh, grains.mesh);
  const ink = new Color(0x141414);
  const tint = new Color();

  // Booster pads: a raised hexagon with a bright rim and the symbol above it; an empty pad shows only the hexagon.
  const padBase = new CylinderGeometry(PAD_RADIUS, PAD_RADIUS * 1.06, 0.012, 6);
  const padRim = new TorusGeometry(PAD_RADIUS * 0.94, 0.008, 6, 6);
  const padMat = new MeshStandardMaterial({ color: 0x2c3138, roughness: 0.4, envMap: around.texture });
  const rimMat = new MeshBasicMaterial({ color: 0xffe08a, toneMapped: false });
  const rimOff = new MeshBasicMaterial({ color: 0x6d7278 });
  owned.push(padBase, padRim, padMat, rimMat, rimOff);
  const padSymbols = pads.map((p) => {
    const level = p.z ?? 0;
    const base = new Mesh(padBase, padMat);
    base.position.set(p.x, level + 0.006, -p.y);
    base.rotation.y = p.h;
    base.receiveShadow = true;
    const rim = new Mesh(padRim, rimMat);
    rim.position.set(p.x, level + 0.014, -p.y);
    rim.rotation.set(Math.PI / 2, 0, Math.PI / 6 - p.h);
    const symbol = buildSymbol(p.kind);
    // Larger than life, so the booster can be read from a distance.
    symbol.scale.setScalar(1.6);
    symbol.position.set(p.x, level + 0.02, -p.y);
    symbol.rotation.y = p.h;
    if (track.ground) {
      // On a slope it lies on it.
      const { gx, gy } = groundAt(track.ground, p.x, p.y);
      const lie = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(-gx, 1, gy).normalize());
      for (const o of [base, rim]) o.quaternion.premultiply(lie);
    }
    symbol.traverse((o) => (o.castShadow = true));
    scene.add(base, rim, symbol);
    return { symbol, rim, level };
  });
  const oilGeo = new CircleGeometry(OIL_RADIUS, 24);
  const oilMat = new MeshStandardMaterial({ color: 0x0d0e12, roughness: 0.08, metalness: 0.3, envMap: around.texture, envMapIntensity: 1.4, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  const tapeGeo = new PlaneGeometry(OIL_RADIUS * 2, OIL_RADIUS * 2, 1, 1);
  // Red and white like barrier tape: it stands out on wood, sand, grass and tiles alike.
  const bands = new DataTexture(new Uint8Array([216, 52, 44, 255, 246, 244, 238, 255]), 2, 1);
  bands.colorSpace = SRGBColorSpace;
  bands.wrapS = RepeatWrapping;
  bands.repeat.set(3, 1);
  bands.needsUpdate = true;
  const tapeMat = new MeshStandardMaterial({ map: bands, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  const ringGeo = new TorusGeometry(0.235, 0.045, 10, 28);
  const ringMat = new MeshStandardMaterial({ color: 0x3f9be0, roughness: 0.7 });
  const gustGeo = new TorusGeometry(1, 0.03, 6, 40);
  const gustMat = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false });
  // Slipstream: thin streaks of air that run past a car on both sides.
  const airGeo = new BoxGeometry(0.34, 0.007, 0.007);
  const airMat = new MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.75, depthWrite: false });
  owned.push(airGeo, airMat, bands, oilGeo, oilMat, tapeGeo, tapeMat, ringGeo, ringMat, gustGeo, gustMat);
  const lying = (geo: BufferGeometry, mat: MeshStandardMaterial | MeshBasicMaterial) => {
    const o = new Mesh(geo, mat);
    o.rotation.x = -Math.PI / 2;
    o.visible = false;
    scene.add(o);
    return o;
  };
  const bumpers = looks.map(() => lying(ringGeo, ringMat));
  const gusts = looks.map(() => lying(gustGeo, gustMat));
  const airs = looks.map(() => {
    const o = new InstancedMesh(airGeo, airMat, AIR.length);
    o.frustumCulled = false;
    o.visible = false;
    scene.add(o);
    return o;
  });
  const airAt = new Object3D();
  const oilPool: Mesh<BufferGeometry, MeshStandardMaterial>[] = [];
  const rocketPool: Group[] = [];
  const pooled = <T extends Mesh | Group>(pool: T[], make: () => T, n: number): T[] => {
    while (pool.length < n) {
      const o = make();
      scene.add(o);
      pool.push(o);
    }
    pool.forEach((o, i) => (o.visible = i < n));
    return pool;
  };

  /* ---------- Camera ---------- */
  const camera = new PerspectiveCamera(60, 1, 0.05, 100 * Math.max(1, Math.max(aw, ad) / 42));
  const camPos = new Vector3();
  const [spotA, spotB] = [new Vector3(), new Vector3()];
  const look = new Vector3();
  let camInit = false;
  let eye = 0;
  /** Where the view points: it turns into a bend a little later than the car, so steering looks as soft as it feels. */
  let gaze = 0;
  let aside = 0;
  /** The loop the player's car is in (its radius), how far the view has stood back for it, and the last one's radius. */
  let looping = 0;
  /** How far round it is, radians. */
  let steep = 0;
  let aloof = 0;
  let ring0 = 1;
  const stand = new Vector3();
  let drawnOnce = false;
  let drawn = 0;
  let mode: CameraMode = options.camera;
  let portrait = false;
  let pixels = 400;

  const setQuality = (q: RenderQuality) => {
    const dpr = typeof devicePixelRatio === 'number' ? devicePixelRatio : 1;
    renderer.setPixelRatio(Math.min(2, dpr) * q.resolution);
    const changed = renderer.shadowMap.enabled !== q.shadows;
    renderer.shadowMap.enabled = q.shadows;
    sun.castShadow = q.shadows;
    for (const c of cars) c.holder.visible = !q.shadows;
    if (changed) for (const m of [...made.values(), padMat, oilMat]) m.needsUpdate = true;
  };
  setQuality(options.quality);

  /** Wheels, springs and traces of one car for `dt` seconds of drawing. */
  const animate = (i: number, x: number, y: number, h: number, vx: number, vy: number, dt: number, height: number, level: number, ground: SurfaceId | undefined, turbo: boolean) => {
    const c = cars[i]!;
    const [fx, fy] = [Math.cos(h), Math.sin(h)];
    const ahead = vx * fx + vy * fy;
    const side = -vx * fy + vy * fx;
    const yaw = dt > 0 ? lerpAngle(0, h - c.was, 1) / dt : 0;
    const push = dt > 0 ? (ahead - c.wasSpeed) / dt : 0;
    c.was = h;
    c.wasSpeed = ahead;
    const ease = 1 - Math.exp(-10 * dt);
    const still = options.reducedMotion;
    const wanted = Math.abs(ahead) > 0.3 ? Math.max(-0.5, Math.min(0.5, Math.atan((c.spec.length * 0.64 * yaw) / Math.max(1, Math.abs(ahead))) * Math.sign(ahead) + Math.atan2(side, Math.abs(ahead)) * 0.7)) : 0;
    c.steer += (wanted - c.steer) * ease;
    c.roll += ((still ? 0 : Math.max(-0.12, Math.min(0.12, yaw * ahead * 0.0055))) - c.roll) * ease;
    c.pitch += ((still ? 0 : Math.max(-0.07, Math.min(0.07, push * 0.004))) - c.pitch) * ease;
    // Bumps of the ground: the body hops and rocks, hardly on a floor, hard on gravel.
    const rough = 0.12 + (ground ? SURFACES[ground].rough : 0);
    const shaken = still || height > 0.02 ? 0 : rough * Math.min(1, Math.abs(ahead) / 2);
    c.bob = (0.5 + 0.5 * Math.sin((x * 31 + y * 27) * 1.7)) * 0.012 * shaken;
    c.body.rotation.set(c.roll + Math.sin((x * 23 - y * 29) * 1.9) * 0.05 * shaken, 0, c.pitch + Math.sin((x * 27 + y * 19) * 1.6) * 0.045 * shaken);
    c.body.position.y = c.bob;
    for (const w of c.wheels) {
      if (w.front) w.hub.rotation.y = c.steer;
      w.spin.rotation.z -= (ahead * dt) / c.wheelRadius;
    }
    c.holder.position.set(x, level + 0.007, -y);
    c.holder.rotation.y = h;
    c.holder.scale.setScalar(1 + height * 0.6);
    const slide = Math.abs(side);
    const grounded = height < 0.02;
    const loose = ground ? DUST[ground] : undefined;
    // Tyre marks: black on hard ground when sliding, ruts in soft ground always.
    const press = !grounded ? 0 : loose ? (loose.wet && ground === 'water' ? 0 : Math.min(0.3, Math.abs(ahead) * 0.1)) : Math.min(0.55, Math.max(0, slide - 0.35) * 0.45);
    tint.copy(ink);
    if (loose) tint.set(loose.colour).multiplyScalar(0.35);
    c.wheels.forEach((w, k) => {
      if (w.front && press < 0.3) return marks.draw(i * 4 + k, 0, 0, 0, 0, 0, tint, 0);
      const [ox, oz] = [w.hub.position.x, -w.hub.position.z];
      const half = c.spec.width * 0.07;
      marks.draw(i * 4 + k, x + ox * fx - oz * fy, -(y + ox * fy + oz * fx), -fy * half, -fx * half, press, tint, level);
    });
    if (still || dt <= 0) return;
    const rate = (n: number) => hash(Math.floor(performance.now()), i * 7 + 1, 5) < n * dt * (rich ? 1 : 0.5);
    const [bx, by] = [x - fx * c.spec.length * 0.36, y - fy * c.spec.length * 0.36];
    if (grounded && loose && Math.abs(ahead) + slide > 1.2 && rate(24 + slide * 14)) grains.emit(bx, level + 0.02, -by, -vx * 0.15, loose.wet ? 0.9 : 0.35, vy * 0.15, { colour: tint.set(loose.colour), size: loose.wet ? 0.03 : 0.1, life: loose.wet ? 0.45 : 0.8, fall: loose.wet ? 4 : 0, grow: loose.wet ? 0 : 0.22, alpha: loose.wet ? 0.75 : 0.34, spread: 0.5, floor: level });
    else if (grounded && !loose && slide > 0.9 && rate(slide * 16)) grains.emit(bx, level + 0.02, -by, -vx * 0.1, 0.25, vy * 0.1, { colour: tint.set(0xe9e9ea), size: 0.09, life: 0.7, grow: 0.3, alpha: 0.28, spread: 0.3, floor: level });
    if (turbo && rate(90)) grains.emit(bx - fx * 0.05, level + 0.07 + height, -(by - fy * 0.05), -fx * 1.6 + vx * 0.6, 0.1, fy * 1.6 - vy * 0.6, { colour: tint.set(hash(Math.floor(performance.now()), 3, 9) > 0.5 ? 0xffb43a : 0xff6a2a), size: 0.075, life: 0.22, grow: -0.2, alpha: 0.95, spread: 0.25, floor: level });
  };

  return {
    canvas,
    render(prevPoses, curPoses, alpha, speed, dynamic = {}) {
      const now = performance.now();
      const dt = Math.min(0.1, (now - drawn) / 1000);
      drawn = now;
      const beat = options.reducedMotion ? 0 : (dynamic.time ?? 0);
      dynamic.padsReady?.forEach((ready, i) => {
        const p = padSymbols[i];
        if (!p) return;
        p.symbol.visible = ready;
        p.rim.material = ready ? rimMat : rimOff;
        p.symbol.position.y = p.level + 0.02 + (options.reducedMotion ? 0 : 0.012 * (1 + Math.sin(beat * 3 + i)));
      });
      for (const b of options.reducedMotion ? [] : belts) {
        const run = ((dynamic.time ?? 0) * b.speed) % b.step;
        b.group.position.set(b.d[0] * run, 0, -b.d[1] * run);
      }
      const tick = (dynamic.time ?? 0) * 60 - ((dynamic.time ?? 0) > 0 ? 1 - alpha : 0);
      movers.update(tick);
      // Nothing of it matters for the race: with reduced motion it hangs still.
      rides.update(options.reducedMotion ? 0 : tick);
      for (const lean of bridges) lean(tick);
      fires?.update(options.reducedMotion ? 0.4 : (dynamic.time ?? 0));
      streaks?.update(options.reducedMotion ? 0 : (dynamic.time ?? 0));
      const oil = dynamic.oil ?? [];
      pooled(oilPool, () => {
        const o = new Mesh<BufferGeometry, MeshStandardMaterial>(oilGeo, oilMat);
        o.rotation.x = -Math.PI / 2;
        o.receiveShadow = true;
        return o;
      }, oil.length).forEach((o, i) => {
        const p = oil[i];
        if (p) o.geometry = p.tape ? tapeGeo : oilGeo;
        if (p) o.material = p.tape ? tapeMat : oilMat;
        if (p) o.position.set(p.x, heightAt(track, p.x, p.y, p.g === undefined ? undefined : windowOf(track, p.g)) + (track.hilly ? 0.01 : 0.005), -p.y);
      });
      const rockets = dynamic.rockets ?? [];
      pooled(rocketPool, () => buildSymbol('rocket'), rockets.length).forEach((o, i) => {
        const r = rockets[i];
        if (!r) return;
        const level = heightAt(track, r.x, r.y, r.g === undefined ? undefined : windowOf(track, r.g));
        o.position.set(r.x, level + 0.02, -r.y);
        o.rotation.y = Math.atan2(r.vy, r.vx);
        const v = Math.hypot(r.vx, r.vy) || 1;
        if (!options.reducedMotion && dt > 0) grains.emit(r.x - (r.vx / v) * 0.08, level + 0.08, -(r.y - (r.vy / v) * 0.08), 0, 0.1, 0, { colour: tint.set(i % 2 ? 0xffb43a : 0xd9d9da), size: 0.07, life: 0.5, grow: 0.16, alpha: 0.6, spread: 0.2, floor: level });
      });
      let x = 0;
      let y = 0;
      let h = 0;
      let floor = 0;
      cars.forEach((car, i) => {
        const prev = prevPoses[i];
        const cur = curPoses[i];
        if (!prev || !cur) return;
        const cx = prev.x + (cur.x - prev.x) * alpha;
        const cy = prev.y + (cur.y - prev.y) * alpha;
        const ch = lerpAngle(prev.h, cur.h, alpha);
        const height = dynamic.heights?.[i] ?? 0;
        const own = trackOn(track, cur.way);
        const part = cur.g === undefined ? undefined : windowOf(own, cur.g);
        const { level } = whereIs(own, cx, cy, part);
        const [ring, gust] = [bumpers[i] as Mesh, gusts[i] as Mesh];
        ring.visible = dynamic.bumpers?.[i] === true && !cur.out;
        ring.position.set(cx, level + 0.07 + height, -cy);
        const spread = dynamic.gusts?.[i];
        gust.visible = spread !== undefined;
        gust.position.set(cx, level + 0.08, -cy);
        const air = airs[i] as InstancedMesh;
        const draft = dynamic.drafts?.[i] ?? 0;
        air.visible = draft > 0.2 && !cur.out;
        if (air.visible) {
          air.position.set(cx, level + 0.02, -cy);
          air.rotation.y = ch;
          AIR.forEach(([side, up, start], k) => {
            // From the car in front to behind the own one, again and again; at rest with reduced motion.
            const run = options.reducedMotion ? start : (start + (dynamic.time ?? 0) * 2.6) % 1;
            airAt.position.set(0.75 - 1.3 * run, up, side * (0.13 + 0.05 * Math.sin(Math.PI * run)));
            airAt.scale.set(draft * (options.reducedMotion ? 1 : Math.sin(Math.PI * run)) + 0.001, 1, 1);
            airAt.updateMatrix();
            air.setMatrixAt(k, airAt.matrix);
          });
          air.instanceMatrix.needsUpdate = true;
        }
        gust.scale.setScalar(0.25 + (options.reducedMotion ? 1 : (spread ?? 0)) * (FAN_RADIUS - 0.25));
        const lift = prev.z !== undefined && cur.z !== undefined ? prev.z + (cur.z - prev.z) * alpha : level + height;
        // Rolling over once about its length; a car that fell comes to rest on its side.
        const tip = cur.tip ?? 0;
        car.fall += ((cur.out ? 1.9 : 0) - car.fall) * (cur.out ? 1 - Math.exp(-5 * dt) : 1);
        const over = options.reducedMotion ? 0 : tip * 2 * Math.PI;
        // On a hanging bridge it goes up and down with the planks.
        const spot = own.sways.length ? besideAt(own, cx, cy, part) : undefined;
        const sway = spot ? swayAt(own, spot.i, tick) : 0;
        car.root.position.set(cx, lift + (spot ? spot.off * sway : 0) + (Math.sin(Math.PI * tip) + Math.sin(car.fall) * 0.5) * car.spec.width * 0.7, -cy);
        // On a slope the car lies on it, nose up or down.
        const axles = car.spec.length * 0.35;
        const under = (s: number) => {
          const [px, py] = [cx + Math.cos(ch) * s, cy + Math.sin(ch) * s];
          return whereIs(own, px, py, part).level + groundHeight(own, px, py);
        };
        const beside = (s: number) => {
          const [px, py] = [cx - Math.sin(ch) * s, cy + Math.cos(ch) * s];
          return whereIs(own, px, py, part).level;
        };
        const flying = height > groundHeight(own, cx, cy) + 0.02;
        const lean = flying ? 0 : Math.max(-0.4, Math.min(0.4, Math.atan2(under(axles) - under(-axles), 2 * axles)));
        car.tilt += (lean - car.tilt) * (1 - Math.exp(-14 * dt));
        const wide = car.spec.width * 0.4;
        const slant = flying || !track.hilly ? 0 : Math.max(-0.8, Math.min(0.8, Math.atan2(beside(wide) - beside(-wide), 2 * wide) + sway));
        car.slant += (slant - car.slant) * (1 - Math.exp(-14 * dt));
        car.root.rotation.set(car.slant + over + car.fall, ch, car.tilt, 'YZX');
        if (cur.loop) {
          // Round the loop with it: up the front, head down at the top. The next tick begins where the last ended.
          const from = prev.loop ?? { z: 0, pitch: 0 };
          const turn = from.pitch + (cur.loop.pitch - from.pitch) * alpha;
          car.root.position.set(cx, level + from.z + (cur.loop.z - from.z) * alpha, -cy);
          car.root.rotation.set(0, ch, turn, 'YZX');
          car.tilt = car.slant = 0;
          ring.visible = false;
        }
        // Poses are one simulation tick apart; a jump (new race, restored save) is no movement.
        const hop = Math.hypot(cur.x - prev.x, cur.y - prev.y) > 0.5;
        animate(i, cx, cy, ch, hop ? 0 : (cur.x - prev.x) * 60, hop ? 0 : (cur.y - prev.y) * 60, dt, height, level, dynamic.grounds?.[i], dynamic.turbo?.[i] ?? false);
        if (i === 0) {
          [x, y] = cur.loop ? cur.loop.foot : [cx, cy];
          h = ch;
          floor = cur.loop || mode === 'overhead' ? level : viewFloor(level, lift);
          looping = cur.loop?.radius ?? 0;
          steep = cur.loop?.pitch ?? 0;
        }
      });
      grains.update(dt);
      sun.target.position.set(x + Math.cos(h) * 1.6, floor, -(y + Math.sin(h) * 1.6));
      // In whole shadow-map steps, so edges do not crawl while driving.
      const texel = (reach * 2) / sun.shadow.mapSize.x;
      sun.target.position.x = Math.round(sun.target.position.x / texel) * texel;
      sun.target.position.z = Math.round(sun.target.position.z / texel) * texel;
      sun.position.copy(sun.target.position).add(sunFrom);

      const tilt = mode !== 'overhead';
      const v = viewOf(mode, portrait, options.reducedMotion);
      const { back, up, ahead } = v;
      const follow = 1 - Math.exp(-v.follow * dt);
      const [own, part] = [trackOn(track, curPoses[0]?.way), curPoses[0]?.g];
      // Into the bend that comes: what stands behind it is to be seen in time.
      const towards = tilt && !looping ? gazeOf(own, x, y, h, speed, part === undefined ? undefined : windowOf(own, part)) : h;
      gaze = camInit && dt > 0 ? lerpAngle(gaze, towards, 1 - Math.exp(-(mode === 'overhead' ? 5 : GAZE) * dt)) : towards;
      gaze -= Math.round(gaze / (2 * Math.PI)) * 2 * Math.PI;
      // Off an edge the camera stays up until it has passed the edge itself.
      const under = (px: number, py: number) => (mode === 'overhead' ? floor : roadUnder(own, px, py, part === undefined ? undefined : windowOf(own, part), floor));
      const [bx, by] = [x - Math.cos(gaze) * back, y - Math.sin(gaze) * back];
      const target = new Vector3(bx, under(camInit ? camPos.x : bx, camInit ? -camPos.z : by) + up, -by);
      if (!camInit) {
        camPos.copy(target);
        camInit = true;
      } else camPos.lerp(target, follow);
      if (mode !== 'overhead') camPos.y = Math.max(camPos.y, under(camPos.x, -camPos.z) + CLEARANCE);
      // Up and down slopes the view follows a little later than the car.
      eye += (floor - eye) * (camInit && dt > 0 && drawnOnce ? follow : 1);
      drawnOnce = true;
      look.set(x + Math.cos(gaze) * ahead, eye, -(y + Math.sin(gaze) * ahead));
      // Beside a loop the view stands back and to the side, so that all of it is in the picture, and comes after when the car is out. With reduced motion it stays where it is.
      aloof += ((looping && mode !== 'overhead' && !options.reducedMotion ? 1 : 0) - aloof) * (dt > 0 ? 1 - Math.exp(-(looping ? 7 : 4) * dt) : 0);
      if (looping) ring0 = looping;
      camera.position.copy(camPos);
      if (aloof > 0.002) {
        const [fx, fy] = [Math.cos(gaze), Math.sin(gaze)];
        // A narrow picture needs more distance to hold all of it.
        const far = portrait ? 1.6 * ring0 : ring0;
        const [away, side] = [1.5 * far, 3.5 * far];
        camera.position.lerp(stand.set(x - fx * away + fy * side, floor + 1.25 * ring0, -(y - fy * away - fx * side)), aloof);
        look.lerp(stand.set(x, floor + ring0 * 0.95, -y), aloof);
      }
      // Overhead: the screen's "up" is the car's heading, so steering left still turns left on screen.
      if (mode === 'overhead') camera.up.set(Math.cos(gaze), 0, -Math.sin(gaze));
      else camera.up.set(0, 1, 0);
      camera.lookAt(look);
      const wider = options.reducedMotion || mode === 'overhead' ? 0 : Math.min(10, speed * 1.3);
      const fov = tilt ? fieldOf(camera.aspect, wider) : 58;
      if (Math.abs(camera.fov - fov) > 0.05) {
        camera.fov += (fov - camera.fov) * (options.reducedMotion ? 1 : Math.min(1, dt * 6));
        camera.updateProjectionMatrix();
      }
      const shift = dynamic.aside ? 1 : 0;
      if (shift !== aside) {
        aside += Math.sign(shift - aside) * Math.min(Math.abs(shift - aside), options.reducedMotion ? 1 : dt * 1.6);
        if (aside > 0) camera.setViewOffset(1000, 1000, portrait ? 0 : 230 * aside, portrait ? 220 * aside : 0, 1000, 1000);
        else camera.clearViewOffset();
      }
      movers.clear(camera.position, [spotA.set(x, floor + 0.1, -y), spotB.set(x + Math.cos(h) * 0.9, floor + 0.1, -(y + Math.sin(h) * 0.9))]);
      for (const o of rings) {
        const past = (x - o.l.x) * o.l.dir[0] + (y - o.l.y) * o.l.dir[1] > 0;
        const hidden = looping ? o.down && steep > DESCENT : past && [spotA, spotB].some((p) => between(o.box, camera.position, p, 0.2));
        if (hidden === o.hidden) continue;
        o.hidden = hidden;
        for (const { mesh, full } of o.sheets) mesh.material = hidden ? glassy(full) : full;
      }
      for (const c of covers) {
        const hidden = hides(c, x, y, floor) || hides(c, x + Math.cos(h) * 1.2, y + Math.sin(h) * 1.2, floor);
        if (hidden === c.hidden) continue;
        c.hidden = hidden;
        for (const o of c.sheets) o.mesh.material = hidden ? o.thin : o.full;
      }
      for (const o of distant) o.group.visible = Math.hypot(o.at[0] - camera.position.x, o.at[1] + camera.position.z) < (rich ? 62 : 28);
      grains.zoom = pixels / Math.tan((camera.fov * Math.PI) / 360);
      renderer.render(scene, camera);
    },
    resize(width, height) {
      renderer.setSize(width, height, false);
      pixels = (height * renderer.getPixelRatio()) / 2;
      camera.aspect = width / Math.max(1, height);
      portrait = camera.aspect < 0.9;
      camera.updateProjectionMatrix();
    },
    setQuality,
    setCamera(next) {
      mode = next;
      camInit = false;
    },
    dispose() {
      free(scene);
      for (const o of owned) o.dispose();
      grains.dispose();
      for (const m of made.values()) {
        const s = m as MeshStandardMaterial;
        s.map?.dispose();
        s.normalMap?.dispose();
        m.dispose();
      }
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}
