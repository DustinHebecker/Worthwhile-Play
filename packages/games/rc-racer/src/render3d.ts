/**
 * three.js renderer (view side only; imported from the game's lazy chunk, never from metadata). Draws the compiled
 * track, procedural low-poly cars and a chase camera; interpolates between the previous and current simulation
 * tick. All geometry is generated in code — no models, textures, fonts or HDRIs.
 */
import {
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  Color,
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
  Vector3,
  WebGLRenderer
} from 'three';
import type { CarSpec } from './cars';
import type { CompiledTrack, Vec2 } from './track';

export interface RenderQuality {
  /** Fraction of the device pixel ratio used (capped at 2 in total). */
  readonly resolution: number;
  readonly shadows: boolean;
}

export interface Pose {
  readonly x: number;
  readonly y: number;
  readonly h: number;
}

export interface RaceRenderer {
  readonly canvas: HTMLCanvasElement;
  render(prev: Pose, cur: Pose, alpha: number, speed: number): void;
  resize(width: number, height: number): void;
  setQuality(q: RenderQuality): void;
  dispose(): void;
}

const lerpAngle = (a: number, b: number, t: number): number => {
  let d = b - a;
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return a + d * t;
};

/** World mapping: simulation (x, y) → three (x, −z), y up. */
const W = (p: Vec2, h = 0): Vector3 => new Vector3(p[0], h, -p[1]);

function ribbon(a: readonly Vec2[], b: readonly Vec2[], ha: number, hb: number): BufferGeometry {
  const pos: number[] = [];
  const n = a.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const a0 = a[i] as Vec2;
    const a1 = a[j] as Vec2;
    const b0 = b[i] as Vec2;
    const b1 = b[j] as Vec2;
    pos.push(a0[0], ha, -a0[1], b0[0], hb, -b0[1], a1[0], ha, -a1[1]);
    pos.push(a1[0], ha, -a1[1], b0[0], hb, -b0[1], b1[0], hb, -b1[1]);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * A low barrier along a closed wall polyline as ONE mesh (inner face, top, outer face): one draw call per side.
 * `outward` points away from the road at each point.
 */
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
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Procedural toy car: chassis, cabin or spoiler by type, four wheels. Faces +x (heading 0). */
export function buildCar(spec: CarSpec, colour: number): Group {
  const car = new Group();
  const paint = new MeshLambertMaterial({ color: colour });
  const dark = new MeshLambertMaterial({ color: 0x222428 });
  const glass = new MeshLambertMaterial({ color: 0x9cc7e0 });
  const L = spec.length;
  const Wd = spec.width;
  const wheelR = spec.id === 'truck' ? 0.07 : 0.05;
  const chassis = new Mesh(new BoxGeometry(L, 0.05, Wd * 0.8), paint);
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
  const wheelGeo = new CylinderGeometry(wheelR, wheelR, 0.04, 12);
  for (const [dx, dz] of [
    [L * 0.32, Wd * 0.45],
    [L * 0.32, -Wd * 0.45],
    [-L * 0.32, Wd * 0.45],
    [-L * 0.32, -Wd * 0.45]
  ] as const) {
    const w = new Mesh(wheelGeo, dark);
    w.rotation.x = Math.PI / 2;
    w.position.set(dx, wheelR, dz);
    car.add(w);
  }
  car.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = true;
  });
  return car;
}

export interface RendererOptions {
  readonly reducedMotion: boolean;
  readonly quality: RenderQuality;
  readonly carColour: number;
}

export function createRaceRenderer(track: CompiledTrack, spec: CarSpec, options: RendererOptions): RaceRenderer {
  const canvas = document.createElement('canvas');
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const scene = new Scene();
  scene.background = new Color(0xe9e4da);

  scene.add(new HemisphereLight(0xffffff, 0xb0a89a, 1.4));
  scene.add(new AmbientLight(0xffffff, 0.3));
  const sun = new DirectionalLight(0xffffff, 1.6);
  const cx = (track.bounds.minX + track.bounds.maxX) / 2;
  const cy = (track.bounds.minY + track.bounds.maxY) / 2;
  const span = Math.max(track.bounds.maxX - track.bounds.minX, track.bounds.maxY - track.bounds.minY);
  sun.position.set(cx + 3, 6, -cy + 2);
  sun.target.position.set(cx, 0, -cy);
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  const sc = sun.shadow.camera;
  sc.left = -span;
  sc.right = span;
  sc.top = span;
  sc.bottom = -span;
  scene.add(sun, sun.target);

  // Floor (a wooden room floor for the spike), road and walls.
  const floor = new Mesh(new PlaneGeometry(span * 4, span * 4), new MeshLambertMaterial({ color: 0xc9a77c }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(cx, -0.002, -cy);
  floor.receiveShadow = true;
  scene.add(floor);
  const road = new Mesh(ribbon(track.left, track.right, 0, 0), new MeshLambertMaterial({ color: 0x5b6170 }));
  road.receiveShadow = true;
  scene.add(road);
  const wallMat = new MeshLambertMaterial({ color: 0xf2f2f2 });
  wallMat.side = DoubleSide;
  for (const side of [track.left, track.right]) {
    const m = new Mesh(barrier(side, track.centre, 0.08, 0.04), wallMat);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  }
  // Start/finish line: a chequered strip (shape, not colour, marks it).
  const g0 = track.gates[0];
  if (g0) {
    const len = Math.hypot(g0.bx - g0.ax, g0.by - g0.ay);
    const squares = 10;
    for (let i = 0; i < squares; i++) {
      for (let r = 0; r < 2; r++) {
        const t = (i + 0.5) / squares;
        const sq = new Mesh(new PlaneGeometry(len / squares, 0.06), new MeshLambertMaterial({ color: (i + r) % 2 ? 0x111111 : 0xffffff }));
        sq.rotation.x = -Math.PI / 2;
        sq.rotation.z = Math.atan2(g0.by - g0.ay, g0.bx - g0.ax);
        const tx = track.tangent[0] as Vec2;
        const off = (r - 0.5) * 0.06;
        sq.position.set(g0.ax + (g0.bx - g0.ax) * t + tx[0] * off, 0.001, -(g0.ay + (g0.by - g0.ay) * t + tx[1] * off));
        scene.add(sq);
      }
    }
  }

  const car = buildCar(spec, options.carColour);
  scene.add(car);

  const camera = new PerspectiveCamera(60, 1, 0.02, 100);
  const camPos = new Vector3();
  const look = new Vector3();
  let camInit = false;
  // Reduced motion: higher, farther and slower-following camera; no speed-dependent field of view.
  // Portrait screens get a higher, farther camera so the road (not the sky) fills the view.
  let portrait = false;
  const back = () => (options.reducedMotion ? 1.8 : 1.25) * (portrait ? 1.35 : 1);
  const up = () => (options.reducedMotion ? 1.3 : 0.75) * (portrait ? 1.6 : 1);
  const follow = options.reducedMotion ? 0.06 : 0.15;

  const setQuality = (q: RenderQuality) => {
    const dpr = typeof devicePixelRatio === 'number' ? devicePixelRatio : 1;
    renderer.setPixelRatio(Math.min(2, dpr) * q.resolution);
    renderer.shadowMap.enabled = q.shadows;
    sun.castShadow = q.shadows;
  };
  setQuality(options.quality);

  return {
    canvas,
    render(prev, cur, alpha, speed) {
      const x = prev.x + (cur.x - prev.x) * alpha;
      const y = prev.y + (cur.y - prev.y) * alpha;
      const h = lerpAngle(prev.h, cur.h, alpha);
      car.position.set(x, 0, -y);
      car.rotation.y = h;
      const target = new Vector3(x - Math.cos(h) * back(), up(), -(y - Math.sin(h) * back()));
      if (!camInit) {
        camPos.copy(target);
        camInit = true;
      } else camPos.lerp(target, follow);
      look.set(x + Math.cos(h) * 0.8, 0, -(y + Math.sin(h) * 0.8));
      camera.position.copy(camPos);
      camera.lookAt(look);
      if (!options.reducedMotion) {
        const fov = 60 + Math.min(8, speed);
        if (Math.abs(camera.fov - fov) > 0.05) {
          camera.fov = fov;
          camera.updateProjectionMatrix();
        }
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
    dispose() {
      scene.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          const m = o.material as MeshLambertMaterial | MeshLambertMaterial[];
          for (const mat of Array.isArray(m) ? m : [m]) mat.dispose();
        }
      });
      renderer.dispose();
    }
  };
}
