/**
 * three.js renderer (view side only; imported from the game's lazy chunk, never from metadata). Draws an environment
 * from data (room, floor patches, props), the compiled track, procedural low-poly cars and a camera in one of several
 * views; interpolates between the previous and the current simulation tick. All geometry is generated in code — no
 * models, textures, fonts or HDRIs.
 */
import {
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  Mesh,
  MeshLambertMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
  type Material
} from 'three';
import { OIL_RADIUS, PAD_RADIUS, type BoosterKind } from './boosters';
import type { CarSpec } from './cars';
import { STANDARD_MODS, type Mods } from './garage';
import type { Environment, Prop } from './environments';
import type { CompiledTrack, Vec2 } from './track';

export const CAMERAS = ['chase', 'high', 'overhead'] as const;
export type CameraMode = (typeof CAMERAS)[number];

export interface RenderQuality {
  /** Fraction of the device pixel ratio used (capped at 2 in total). */
  readonly resolution: number;
  readonly shadows: boolean;
}

export const QUALITY_HIGH: RenderQuality = { resolution: 1, shadows: true };
export const QUALITY_LOW: RenderQuality = { resolution: 0.6, shadows: false };

export interface Pose {
  readonly x: number;
  readonly y: number;
  readonly h: number;
}

/** Things on the track that change during a race (boosters). */
export interface Dynamic {
  /** Height of each car above the ground (spring jumps), m. */
  readonly heights?: readonly number[];
  /** Per pad: is it filled? */
  readonly padsReady?: readonly boolean[];
  readonly oil?: readonly { readonly x: number; readonly y: number }[];
  /** Race clock in seconds: conveyor belts move with it. */
  readonly time?: number;
  readonly rockets?: readonly { readonly x: number; readonly y: number; readonly vx: number; readonly vy: number }[];
}

/** A booster pad to draw: position, direction of travel and what it shows (`null` = a random pad). */
export interface PadLook {
  readonly x: number;
  readonly y: number;
  readonly h: number;
  readonly kind: BoosterKind | null;
}

export interface RaceRenderer {
  readonly canvas: HTMLCanvasElement;
  /** Draws every car between its previous and current pose; the camera follows car 0 (the player). */
  render(prev: readonly Pose[], cur: readonly Pose[], alpha: number, speed: number, dynamic?: Dynamic): void;
  resize(width: number, height: number): void;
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

/** The player's body colour by model (shape, not colour, tells the models apart — see `buildCar`). */
export const CAR_COLOURS: Readonly<Record<string, number>> = { buggy: 0xe8b020, racer: 0xd23c3c, truck: 0x2f7fd1 };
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

function geometry(pos: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** The road surface between the two wall polylines. */
function ribbon(a: readonly Vec2[], b: readonly Vec2[], height: number): BufferGeometry {
  const pos: number[] = [];
  const n = a.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const a0 = a[i] as Vec2;
    const a1 = a[j] as Vec2;
    const b0 = b[i] as Vec2;
    const b1 = b[j] as Vec2;
    pos.push(a0[0], height, -a0[1], b0[0], height, -b0[1], a1[0], height, -a1[1]);
    pos.push(a1[0], height, -a1[1], b0[0], height, -b0[1], b1[0], height, -b1[1]);
  }
  return geometry(pos);
}

/** A low barrier along a closed wall polyline as ONE mesh (inner face, top, outer face): one draw call per side. */
function barrier(points: readonly Vec2[], centre: readonly Vec2[], height: number, thickness: number): BufferGeometry {
  const outer = points.map((p, i) => {
    const c = centre[i] as Vec2;
    const dx = p[0] - c[0];
    const dy = p[1] - c[1];
    const l = Math.hypot(dx, dy) || 1;
    return [p[0] + (dx / l) * thickness, p[1] + (dy / l) * thickness] as Vec2;
  });
  const pos: number[] = [];
  const quad = (a0: Vector3, a1: Vector3, b0: Vector3, b1: Vector3) => pos.push(a0.x, a0.y, a0.z, b0.x, b0.y, b0.z, a1.x, a1.y, a1.z, a1.x, a1.y, a1.z, b0.x, b0.y, b0.z, b1.x, b1.y, b1.z);
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const p0 = points[i] as Vec2;
    const p1 = points[j] as Vec2;
    const o0 = outer[i] as Vec2;
    const o1 = outer[j] as Vec2;
    quad(W(p0, 0), W(p1, 0), W(p0, height), W(p1, height));
    quad(W(p0, height), W(p1, height), W(o0, height), W(o1, height));
    quad(W(o0, height), W(o1, height), W(o0, 0), W(o1, 0));
  }
  return geometry(pos);
}

/** A narrowing as a solid block: its four outline points extruded to `height`. */
function block(outline: readonly Vec2[], height: number): BufferGeometry {
  const pos: number[] = [];
  const tri = (...p: Vector3[]) => p.forEach((v) => pos.push(v.x, v.y, v.z));
  const [a, b, c, d] = outline as [Vec2, Vec2, Vec2, Vec2];
  // All four sides: from the infield one looks over the low barrier at the back.
  for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]] as const) tri(W(p), W(q), W(p, height), W(p, height), W(q), W(q, height));
  tri(W(a, height), W(b, height), W(c, height), W(a, height), W(c, height), W(d, height));
  return geometry(pos);
}

/** A ramp: the slope and its two side faces, open at the back below the top edge. */
function rampWedge(r: CompiledTrack['ramps'][number]): BufferGeometry {
  const l: Vec2 = [r.edge.ax, r.edge.ay];
  const e: Vec2 = [r.edge.bx, r.edge.by];
  const back = (p: Vec2): Vec2 => [p[0] - r.dir[0] * r.length, p[1] - r.dir[1] * r.length];
  const pos: number[] = [];
  const tri = (...p: Vector3[]) => p.forEach((v) => pos.push(v.x, v.y, v.z));
  tri(W(back(l), 0.003), W(back(e), 0.003), W(l, r.height), W(l, r.height), W(back(e), 0.003), W(e, r.height));
  tri(W(l), W(l, r.height), W(e), W(e), W(l, r.height), W(e, r.height));
  return geometry(pos);
}

/** Direction chevrons painted on the road at every gate after the start (shape shows the way, not colour). */
function chevrons(track: CompiledTrack): BufferGeometry {
  const pos: number[] = [];
  const size = Math.min(0.12, track.width * 0.12);
  track.gateSample.forEach((i, g) => {
    if (g === 0) return;
    const c = track.centre[i] as Vec2;
    const t = track.tangent[i] as Vec2;
    const nx = -t[1];
    const ny = t[0];
    for (const shift of [-0.12, 0.12]) {
      const bx = c[0] + t[0] * shift;
      const by = c[1] + t[1] * shift;
      const tip: Vec2 = [bx + t[0] * size, by + t[1] * size];
      const l: Vec2 = [bx + nx * size, by + ny * size];
      const r: Vec2 = [bx - nx * size, by - ny * size];
      const notch: Vec2 = [bx + t[0] * size * 0.45, by + t[1] * size * 0.45];
      for (const tri of [[l, notch, tip], [r, tip, notch]] as const) for (const p of tri) pos.push(p[0], 0.003, -p[1]);
    }
  });
  return geometry(pos);
}

function propMesh(p: Prop, material: Material): Mesh {
  let mesh: Mesh;
  if (p.shape === 'sphere') {
    mesh = new Mesh(new SphereGeometry(p.w / 2, 16, 12), material);
    mesh.position.set(p.x, (p.z ?? 0) + p.w / 2, -p.y);
  } else if (p.shape === 'cylinder') {
    const g = p.axis ? new CylinderGeometry(p.h / 2, p.h / 2, p.axis === 'x' ? p.w : p.d, 20) : new CylinderGeometry(p.w / 2, p.w / 2, p.h, 20);
    if (p.axis === 'x') g.rotateZ(Math.PI / 2);
    if (p.axis === 'y') g.rotateX(Math.PI / 2);
    mesh = new Mesh(g, material);
    mesh.position.set(p.x, (p.z ?? 0) + p.h / 2, -p.y);
  } else if (p.shape === 'cone') {
    mesh = new Mesh(new ConeGeometry(p.w / 2, p.h, 20), material);
    mesh.position.set(p.x, (p.z ?? 0) + p.h / 2, -p.y);
  } else {
    mesh = new Mesh(new BoxGeometry(p.w, p.h, p.d), material);
    mesh.position.set(p.x, (p.z ?? 0) + p.h / 2, -p.y);
  }
  mesh.rotation.y = p.rot ?? 0;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** How each tyre option looks: slicks with a bright rim, or wide, coarse blocks (drawn only; the driving radius stays). */
const TYRE_LOOK: Readonly<Record<Mods['tyres'], { readonly scale: number; readonly width: number; readonly sides: number }>> = {
  standard: { scale: 1, width: 0.04, sides: 12 },
  road: { scale: 0.96, width: 0.05, sides: 24 },
  offroad: { scale: 1.16, width: 0.06, sides: 7 }
};

/** Procedural toy car: chassis, then a cabin, wing or roll bar by type, four wheels, visible parts. Faces +x (heading 0). */
export function buildCar(spec: CarSpec, colour: number, mods: Mods = STANDARD_MODS): Group {
  const car = new Group();
  const paint = new MeshLambertMaterial({ color: colour });
  const dark = new MeshLambertMaterial({ color: 0x222428 });
  const glass = new MeshLambertMaterial({ color: 0x9cc7e0 });
  const L = spec.length;
  const Wd = spec.width;
  const tyre = TYRE_LOOK[mods.tyres];
  const wheelR = (spec.id === 'truck' ? 0.07 : 0.05) * tyre.scale;
  const chassis = new Mesh(new BoxGeometry(L, mods.weight === 'light' ? 0.032 : 0.05, Wd * 0.8), paint);
  chassis.position.y = wheelR + 0.02;
  car.add(chassis);
  const cabin = new Mesh(new BoxGeometry(L * (spec.id === 'racer' ? 0.35 : 0.45), 0.06, Wd * 0.6), spec.id === 'buggy' ? dark : glass);
  cabin.position.set(-L * 0.05, wheelR + 0.075, 0);
  car.add(cabin);
  if (spec.id === 'racer') {
    const wing = new Mesh(new BoxGeometry(0.04, 0.012, Wd * 0.95), dark);
    wing.position.set(-L * 0.45, wheelR + 0.09, 0);
    car.add(wing);
  }
  if (spec.id === 'buggy') {
    const bar = new Mesh(new BoxGeometry(0.015, 0.06, Wd * 0.7), dark);
    bar.position.set(-L * 0.25, wheelR + 0.08, 0);
    car.add(bar);
  }
  if (mods.weight === 'heavy') {
    // Steel ballast on both flanks.
    const steel = new MeshLambertMaterial({ color: 0x8d949c });
    for (const side of [1, -1]) {
      const bar = new Mesh(new BoxGeometry(L * 0.34, 0.045, Wd * 0.12), steel);
      bar.position.set(0, wheelR + 0.035, side * Wd * 0.43);
      car.add(bar);
    }
  }
  const rim = mods.tyres === 'road' ? new MeshLambertMaterial({ color: 0xd9dde2 }) : null;
  const rubber = mods.tyres === 'offroad' ? new MeshLambertMaterial({ color: 0x222428, flatShading: true }) : dark;
  const wheelGeo = new CylinderGeometry(wheelR, wheelR, tyre.width, tyre.sides);
  const rimGeo = rim ? new CylinderGeometry(wheelR * 0.6, wheelR * 0.6, tyre.width + 0.006, 12) : null;
  for (const [dx, dz] of [
    [L * 0.32, Wd * 0.45],
    [L * 0.32, -Wd * 0.45],
    [-L * 0.32, Wd * 0.45],
    [-L * 0.32, -Wd * 0.45]
  ] as const) {
    for (const [geo, mat] of [[wheelGeo, rubber], ...(rim && rimGeo ? [[rimGeo, rim] as const] : [])] as const) {
      const w = new Mesh(geo, mat);
      w.rotation.x = Math.PI / 2;
      w.position.set(dx, wheelR, dz);
      car.add(w);
    }
  }
  car.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = true;
  });
  return car;
}

/**
 * A pad's symbol, built from primitives, so the booster is told by its shape (not only its colour): turbo = double
 * arrow, spring = coil, oil = drop, rocket = rocket, random pad = diamond. Faces +x.
 */
export function buildSymbol(kind: BoosterKind | null): Group {
  const g = new Group();
  const m = (c: number) => new MeshLambertMaterial({ color: c });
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
    (chev.material as MeshLambertMaterial).side = DoubleSide;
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
  } else {
    const diamond = new Mesh(new BoxGeometry(0.08, 0.08, 0.08), m(0x6c7bd6));
    diamond.rotation.set(Math.PI / 4, 0, Math.PI / 4);
    diamond.position.y = 0.09;
    g.add(diamond);
  }
  return g;
}

/** Camera offsets per view: distance behind the car, height, look-ahead, follow rate (1/s: the same at 20 and at 120 frames per second). */
const VIEW: Readonly<Record<CameraMode, { back: number; up: number; ahead: number; follow: number }>> = {
  chase: { back: 1.25, up: 0.75, ahead: 0.8, follow: 9.8 },
  high: { back: 2.0, up: 1.6, ahead: 0.6, follow: 6.3 },
  overhead: { back: 0.01, up: 4.2, ahead: 0, follow: 13.4 }
};

export function createRaceRenderer(env: Environment, track: CompiledTrack, looks: readonly CarLook[], options: RendererOptions, pads: readonly PadLook[] = []): RaceRenderer {
  const canvas = document.createElement('canvas');
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const scene = new Scene();
  scene.background = new Color(env.colours.sky);
  const mat = (color: number) => new MeshLambertMaterial({ color });

  scene.add(new HemisphereLight(0xffffff, 0xb0a89a, 1.3));
  scene.add(new AmbientLight(0xffffff, 0.35));
  const { w: aw, d: ad, h: ah } = env.area;
  const sun = new DirectionalLight(0xfff6e8, 1.5);
  sun.position.set(aw * 0.35, 6, -ad * 0.25);
  sun.target.position.set(aw / 2, 0, -ad / 2);
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  const span = Math.max(aw, ad) * 0.7;
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, far: 20 });
  scene.add(sun, sun.target);

  // Ground and room walls. Walls face inwards only (front side), so a camera outside the room sees through them.
  // Open air (no walls): the ground reaches well past the area, so the horizon is not a hard edge.
  const reach = ah > 0 ? 1 : 8;
  const ground = new Mesh(new PlaneGeometry(aw * reach, ad * reach), mat(env.colours.ground));
  ground.rotation.x = -Math.PI / 2;
  // A little below everything that lies on it, and pushed back in depth: a ground this large and only a millimetre under the
  // road hid the road at some angles.
  ground.position.set(aw / 2, -0.006, -ad / 2);
  Object.assign(ground.material, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 8 });
  ground.receiveShadow = true;
  scene.add(ground);
  if (ah > 0) {
    const wallMat = mat(env.colours.wall);
    for (const [x, z, len, rot] of [
      [aw / 2, 0, aw, Math.PI],
      [aw / 2, -ad, aw, 0],
      [0, -ad / 2, ad, Math.PI / 2],
      [aw, -ad / 2, ad, -Math.PI / 2]
    ] as const) {
      const wall = new Mesh(new PlaneGeometry(len, ah), wallMat);
      wall.position.set(x, ah / 2, z);
      wall.rotation.y = rot;
      wall.receiveShadow = true;
      scene.add(wall);
    }
  }
  // Surface patches (e.g. a rug) just above the floor, under the road edges they cross.
  for (const s of track.surfaces) {
    const colour = env.colours.surfaces[s.surface];
    if (colour === undefined) continue;
    const [x0, y0, x1, y1] = s.rect;
    const patch = new Mesh(new PlaneGeometry(x1 - x0, y1 - y0), mat(colour));
    patch.rotation.x = -Math.PI / 2;
    patch.position.set((x0 + x1) / 2, 0.002, -(y0 + y1) / 2);
    patch.receiveShadow = true;
    scene.add(patch);
  }
  for (const p of env.props) scene.add(propMesh(p, mat(p.colour)));

  const road = new Mesh(ribbon(track.left, track.right, 0.001), mat(env.colours.road));
  road.receiveShadow = true;
  scene.add(road);
  // Where the road crosses a surface patch it takes the patch's look (drawn over the road, per centreline segment).
  for (const s of track.surfaces) {
    const colour = env.colours.surfaces[s.surface];
    if (colour === undefined) continue;
    const inside = (p: Vec2) => p[0] >= s.rect[0] && p[0] <= s.rect[2] && p[1] >= s.rect[1] && p[1] <= s.rect[3];
    const pos: number[] = [];
    const n = track.centre.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (!inside(track.centre[i] as Vec2) || !inside(track.centre[j] as Vec2)) continue;
      const a0 = track.left[i] as Vec2;
      const a1 = track.left[j] as Vec2;
      const b0 = track.right[i] as Vec2;
      const b1 = track.right[j] as Vec2;
      pos.push(a0[0], 0.0015, -a0[1], b0[0], 0.0015, -b0[1], a1[0], 0.0015, -a1[1], a1[0], 0.0015, -a1[1], b0[0], 0.0015, -b0[1], b1[0], 0.0015, -b1[1]);
    }
    if (pos.length) {
      const m = new Mesh(geometry(pos), mat(colour));
      m.receiveShadow = true;
      scene.add(m);
    }
  }
  const barrierMat = mat(env.colours.barrier);
  barrierMat.side = DoubleSide;
  for (const side of [track.left, track.right]) {
    const m = new Mesh(barrier(side, track.centre, 0.08, 0.04), barrierMat);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  }
  // Conveyor belts: a dark band with arrows that run in its direction (still with reduced motion; the shape says it all).
  const belts = track.belts.map((b) => {
    const [x0, y0, x1, y1] = b.rect;
    const speed = Math.hypot(b.v[0], b.v[1]);
    const d: Vec2 = [b.v[0] / speed, b.v[1] / speed];
    const band = new Mesh(new PlaneGeometry(x1 - x0, y1 - y0), mat(0x3a3f44));
    band.rotation.x = -Math.PI / 2;
    band.position.set((x0 + x1) / 2, 0.0025, -(y0 + y1) / 2);
    band.receiveShadow = true;
    scene.add(band);
    const long = Math.abs(d[0]) > 0.5 ? x1 - x0 : y1 - y0;
    const wide = Math.abs(d[0]) > 0.5 ? y1 - y0 : x1 - x0;
    const step = 0.4;
    const s = 0.08;
    const pos: number[] = [];
    for (let a = 0; a < Math.floor((long - 2 * s) / step); a++) {
      for (const side of [-wide / 4, wide / 4]) {
        const px = (x0 + x1) / 2 + d[0] * (-long / 2 + s + a * step) - d[1] * side;
        const py = (y0 + y1) / 2 + d[1] * (-long / 2 + s + a * step) + d[0] * side;
        for (const [f, o] of [[-s, s], [-s, -s], [s, 0]] as const) pos.push(px + d[0] * f - d[1] * o, 0.0035, -(py + d[1] * f + d[0] * o));
      }
    }
    const arrowMat = mat(0xf0c030);
    arrowMat.side = DoubleSide;
    const arrows = new Mesh(geometry(pos), arrowMat);
    scene.add(arrows);
    return { arrows, d, speed, step };
  });
  const blockMat = mat(env.colours.block ?? env.colours.barrier);
  blockMat.side = DoubleSide;
  for (const g of [...track.narrows.map((n) => block(n, 0.22)), ...track.ramps.map(rampWedge)]) {
    const m = new Mesh(g, blockMat);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  }
  // A pale band marks where a ramp ends and the car takes off.
  for (const r of track.ramps) {
    const from = (p: Vec2, back: number): Vector3 => W([p[0] - r.dir[0] * back, p[1] - r.dir[1] * back], r.height * (1 - back / r.length) + 0.003);
    const l: Vec2 = [r.edge.ax, r.edge.ay];
    const e: Vec2 = [r.edge.bx, r.edge.by];
    const pos = [from(l, 0.09), from(e, 0.09), from(l, 0), from(l, 0), from(e, 0.09), from(e, 0)].flatMap((v) => [v.x, v.y, v.z]);
    const band = new Mesh(geometry(pos), mat(0xfff4d6));
    (band.material as MeshLambertMaterial).side = DoubleSide;
    scene.add(band);
  }
  scene.add(new Mesh(chevrons(track), mat(0xffffff)));
  // Start/finish line: a chequered strip of two rows (shape, not colour, marks it).
  const g0 = track.gates[0];
  if (g0) {
    const len = Math.hypot(g0.bx - g0.ax, g0.by - g0.ay);
    const squares = 10;
    const size = len / squares;
    const tx = track.tangent[0] as Vec2;
    const black = mat(0x111111);
    const white = mat(0xffffff);
    const sq = new PlaneGeometry(size, size);
    for (let i = 0; i < squares; i++) {
      for (let r = 0; r < 2; r++) {
        const t = (i + 0.5) / squares;
        const m = new Mesh(sq, (i + r) % 2 ? black : white);
        m.rotation.x = -Math.PI / 2;
        m.rotation.z = Math.atan2(g0.by - g0.ay, g0.bx - g0.ax);
        const off = (r - 0.5) * size;
        m.position.set(g0.ax + (g0.bx - g0.ax) * t + tx[0] * off, 0.004, -(g0.ay + (g0.by - g0.ay) * t + tx[1] * off));
        scene.add(m);
      }
    }
  }

  const carMeshes = looks.map((l) => buildCar(l.spec, l.colour, l.mods));
  for (const m of carMeshes) scene.add(m);

  // Booster pads: a flat hexagon with the symbol above it; an empty pad shows only the hexagon.
  const padBase = new CylinderGeometry(PAD_RADIUS, PAD_RADIUS, 0.01, 6);
  const padMat = mat(0xf7f3e8);
  const padSymbols = pads.map((p) => {
    const base = new Mesh(padBase, padMat);
    base.position.set(p.x, 0.005, -p.y);
    base.rotation.y = p.h;
    base.receiveShadow = true;
    scene.add(base);
    const symbol = buildSymbol(p.kind);
    // Larger than life, so the booster can be read from a distance.
    symbol.scale.setScalar(1.6);
    symbol.position.set(p.x, 0, -p.y);
    symbol.rotation.y = p.h;
    scene.add(symbol);
    return symbol;
  });
  const oilGeo = new CircleGeometry(OIL_RADIUS, 20);
  const oilMat = mat(0x1d1f24);
  const oilPool: Mesh[] = [];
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

  const camera = new PerspectiveCamera(60, 1, 0.02, 60);
  const camPos = new Vector3();
  const look = new Vector3();
  let camInit = false;
  let drawn = 0;
  let mode: CameraMode = options.camera;
  let portrait = false;

  const setQuality = (q: RenderQuality) => {
    const dpr = typeof devicePixelRatio === 'number' ? devicePixelRatio : 1;
    renderer.setPixelRatio(Math.min(2, dpr) * q.resolution);
    renderer.shadowMap.enabled = q.shadows;
    sun.castShadow = q.shadows;
    scene.traverse((o) => {
      if (o instanceof Mesh) (o.material as Material).needsUpdate = true;
    });
  };
  setQuality(options.quality);

  return {
    canvas,
    render(prevPoses, curPoses, alpha, speed, dynamic = {}) {
      dynamic.padsReady?.forEach((ready, i) => {
        const sym = padSymbols[i];
        if (sym) sym.visible = ready;
      });
      for (const b of options.reducedMotion ? [] : belts) {
        const run = ((dynamic.time ?? 0) * b.speed) % b.step;
        b.arrows.position.set(b.d[0] * run, 0, -b.d[1] * run);
      }
      const oil = dynamic.oil ?? [];
      pooled(oilPool, () => {
        const o = new Mesh(oilGeo, oilMat);
        o.rotation.x = -Math.PI / 2;
        return o;
      }, oil.length).forEach((o, i) => {
        const p = oil[i];
        if (p) o.position.set(p.x, 0.004, -p.y);
      });
      const rockets = dynamic.rockets ?? [];
      pooled(rocketPool, () => buildSymbol('rocket'), rockets.length).forEach((o, i) => {
        const r = rockets[i];
        if (!r) return;
        o.position.set(r.x, 0.02, -r.y);
        o.rotation.y = Math.atan2(r.vy, r.vx);
      });
      let x = 0;
      let y = 0;
      let h = 0;
      carMeshes.forEach((mesh, i) => {
        const prev = prevPoses[i];
        const cur = curPoses[i];
        if (!prev || !cur) return;
        const cx = prev.x + (cur.x - prev.x) * alpha;
        const cy = prev.y + (cur.y - prev.y) * alpha;
        const ch = lerpAngle(prev.h, cur.h, alpha);
        mesh.position.set(cx, dynamic.heights?.[i] ?? 0, -cy);
        mesh.rotation.y = ch;
        if (i === 0) {
          x = cx;
          y = cy;
          h = ch;
        }
      });
      const v = VIEW[mode];
      const tilt = mode !== 'overhead';
      // Reduced motion: farther, higher and slower to follow. Portrait: much higher and looking farther ahead, so the
      // narrow picture shows the road rather than the walls.
      const k = options.reducedMotion && tilt ? 1.35 : 1;
      const back = v.back * k * (portrait && tilt ? 1.15 : 1);
      const up = v.up * k * (portrait && tilt ? 2.1 : 1);
      const ahead = v.ahead + (portrait && tilt ? 0.9 : 0);
      const now = performance.now();
      const follow = 1 - Math.exp(-(options.reducedMotion ? v.follow * 0.5 : v.follow) * Math.min(0.1, (now - drawn) / 1000));
      drawn = now;
      const target = new Vector3(x - Math.cos(h) * back, up, -(y - Math.sin(h) * back));
      if (!camInit) {
        camPos.copy(target);
        camInit = true;
      } else camPos.lerp(target, follow);
      look.set(x + Math.cos(h) * ahead, 0, -(y + Math.sin(h) * ahead));
      camera.position.copy(camPos);
      // Overhead: the screen's "up" is the car's heading, so steering left still turns left on screen.
      if (mode === 'overhead') camera.up.set(Math.cos(h), 0, -Math.sin(h));
      else camera.up.set(0, 1, 0);
      camera.lookAt(look);
      const fov = 60 + (options.reducedMotion || mode === 'overhead' ? 0 : Math.min(8, speed));
      if (Math.abs(camera.fov - fov) > 0.05) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      renderer.render(scene, camera);
    },
    resize(width, height) {
      renderer.setSize(width, height, false);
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
      const seen = new Set<unknown>();
      scene.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        if (!seen.has(o.geometry)) {
          seen.add(o.geometry);
          o.geometry.dispose();
        }
        const m = o.material as Material;
        if (!seen.has(m)) {
          seen.add(m);
          m.dispose();
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}
