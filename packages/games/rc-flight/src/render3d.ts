/**
 * three.js renderer (view side only; in the game's lazy chunk, never imported from metadata). Draws a place from its data and
 * the aircraft between two simulation ticks, seen from behind, from on board or from where the pilot stands. World (x, y, z
 * up) → three (x, z, −y). Two levels: rich and, for touch devices, light.
 */
import {
  ACESFilmicToneMapping, BufferAttribute, BufferGeometry, Points, PointsMaterial, CircleGeometry, Color, ConeGeometry, DataTexture, DirectionalLight, DoubleSide, EquirectangularReflectionMapping, Fog, Group,
  HemisphereLight, LinearFilter, LineBasicMaterial, LineSegments, PointLight, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, PCFShadowMap, ShaderChunk,
  PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, RepeatWrapping, RGBAFormat, Scene, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3,
  WebGLRenderer, type Material, type Object3D 
} from 'three';
import { ball, bar, Batch } from '@wp/scene3d/batch';
import type { Gate } from './course';
import { buildPlane } from './gfx/plane';
import { addBorder, addGround, addPilot, addPlants, addRock, addStrips, addThings, dim, smoothGround, sockAt, sortSunlit } from './gfx/scenery';
import { nearRock, underRock } from './rock';
import { drawSky } from '@wp/scene3d/sky';
import { createMaterials } from '@wp/scene3d/materials';
import { drawLook, drawNormals } from '@wp/scene3d/textures';
import { attitude, axesOf, clamp, type Quat, type Vec3 } from './math';
import { floorAt, pilotAt, type PlaceDef } from './place';
import type { PlaneSpec } from './planes';
import type { Time, Weather } from './weather';
import { createLoads, type LoadsShown } from './gfx/loads';
import { chaseOf, eyeOf, raised, VIEW, type Chase } from './chase';
import { createMark, type Mark } from './gfx/mark';
import { createBlast, type BlastShown } from './gfx/blast';
import { createFireworks } from './gfx/fireworks';
import { atTime, moodOf, type Mood } from './gfx/mood';
import { aheadOf, whirl } from './rotor';

export const CAMERAS = ['chase', 'board', 'pilot'] as const;
export type CameraMode = (typeof CAMERAS)[number];

export interface RenderQuality {
  /** Fraction of the device pixel ratio used (capped at 2). */
  readonly resolution: number;
  readonly shadows: boolean;
  readonly rich: boolean;
}
export const QUALITY_HIGH: RenderQuality = { resolution: 1, shadows: true, rich: true };
export const QUALITY_LOW: RenderQuality = { resolution: 0.75, shadows: false, rich: false };
export const QUALITY_LEAST: RenderQuality = { resolution: 0.5, shadows: false, rich: false };

export interface Pose {
  readonly p: Vec3;
  readonly q: Quat;
}
/** Rotors that turn faster than this, rad/s, are seen as a faint disc. */
const BLUR = 8;
/** Speed between two ticks, m/s. */
const paceOf = (a: Pose, b: Pose): number => Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]) * 60;
export interface Scenery {
  /** Deflections for the hinged surfaces, throttle for the propeller. */
  readonly roll: number;
  readonly pitch: number;
  readonly yaw: number;
  readonly throttle: number;
  /** In the air, not standing on anything: rotors go on turning there. */
  readonly air?: boolean;
  readonly seconds: number;
  readonly wind: Vec3;
  /** How far the thrust is turned up, 0 … 1; is water being dropped? */
  readonly tilt?: number;
  /** How far down the landing gear is, 0 … 1. */
  readonly wheels?: number;
  readonly pouring?: boolean;
  /** Other aircraft of a race, interpolated like the player's. */
  readonly others?: readonly { readonly prev: Pose; readonly cur: Pose; readonly throttle: number; readonly air?: boolean; readonly wheels?: number }[];
  readonly weather?: Weather;
  /** Loads, rope, ring and fires. */
  readonly loads?: LoadsShown;
  /** Where a mission wants the aircraft. */
  readonly mark?: Mark | null;
  readonly blast?: BlastShown | null;
  /** Batteries of fireworks that burn. */
  readonly lit?: readonly Vec3[];
  /** Index of the next gate, with a course. */
  readonly gate?: number;
}
/** A point in the picture: −1 … 1 from the middle to the right and to the top; `ahead` false = behind the camera. */
export interface OnScreen {
  readonly x: number;
  readonly y: number;
  readonly ahead: boolean;
}
export interface FlightRenderer {
  readonly canvas: HTMLCanvasElement;
  render(prev: Pose, cur: Pose, alpha: number, scenery: Scenery): void;
  where(p: Vec3): OnScreen;
  resize(width: number, height: number): void;
  setQuality(q: RenderQuality): void;
  setCamera(mode: CameraMode): void;
  /** A jump (new flight, set back): the camera does not travel there. */
  cut(): void;
  dispose(): void;
}
export interface RendererOptions {
  readonly reducedMotion: boolean;
  readonly quality: RenderQuality;
  readonly camera: CameraMode;
  readonly time: Time;
  readonly weather: Weather;
}

/** Computer pilots' colours; the HUD and the results name them by number. */
export const RIVAL_COLOURS: readonly number[] = [0x7b5ea7, 0x2a9d8f, 0xf2c230];

function free(root: Object3D): void {
  root.traverse((o) => {
    const m = o as Mesh;
    m.geometry?.dispose();
    for (const x of Array.isArray(m.material) ? m.material : [m.material]) x?.dispose();
  });
}

export function createFlightRenderer(place: PlaceDef, spec: PlaneSpec, options: RendererOptions): FlightRenderer {
  const canvas = document.createElement('canvas');
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.type = PCFShadowMap;
  const { rich } = options.quality;
  const scene = new Scene();
  const owned: { dispose(): void }[] = [];

  /* ---------- Sky, light, materials ---------- */
  const texture = (data: Uint8Array, w: number, h: number, srgb: boolean): DataTexture => {
    const t = new DataTexture(data, w, h, RGBAFormat);
    if (srgb) t.colorSpace = SRGBColorSpace;
    t.magFilter = t.minFilter = LinearFilter;
    t.needsUpdate = true;
    owned.push(t);
    return t;
  };
  const { time } = options;
  const first = moodOf(time, options.weather);
  const HAZE = 0xc9dcea;
  const SUN = new Vector3(...first.from).normalize();
  const wide = rich ? 1024 : 512;
  const sky = texture(atTime(drawSky(true, HAZE, HAZE, wide), wide, time), wide, wide / 2, true);
  sky.mapping = EquirectangularReflectionMapping;
  sky.wrapS = RepeatWrapping;
  const pmrem = new PMREMGenerator(renderer);
  const around = pmrem.fromEquirectangular(sky);
  pmrem.dispose();
  owned.push(around);
  const dome = new Mesh(new SphereGeometry(340, 40, 20), new MeshBasicMaterial({ map: sky, side: DoubleSide, fog: false, depthWrite: false, toneMapped: false }));
  dome.scale.x = -1;
  dome.renderOrder = -1;
  scene.add(dome);
  const haze = new Fog(new Color(first.haze), first.near, first.far);
  scene.fog = haze;
  // Clouds and fog: a second dome in the colour of the haze, more or less seen through.
  const veil = new Mesh(new SphereGeometry(330, 24, 12), new MeshBasicMaterial({ color: first.haze, side: DoubleSide, transparent: true, opacity: first.veil, fog: false, depthWrite: false, toneMapped: false }));
  veil.renderOrder = -1;
  scene.add(veil);
  const black = new Color(0x0b0e14);
  let dark = 0;

  const { size, made, tiled, of: material } = createMaterials({
    rich,
    anisotropy: Math.min(rich ? 8 : 2, renderer.capabilities.getMaxAnisotropy()),
    sheets: ['plain'],
    shine: (_, f) => ({ envMap: around.texture, envMapIntensity: f.rough < 0.5 ? 0.85 : 0.5 }),
    own: (t) => owned.push(t)
  });
  // Under the rock of a hill the sun never shines, however far its shadow is worked out: the same material without that light.
  const sunless = new Map<Material, Material>();
  const shaded = (m: Material): Material => {
    if (m instanceof MeshBasicMaterial) return m;
    let s = sunless.get(m);
    if (!s) {
      s = m.clone();
      s.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', ShaderChunk.lights_fragment_begin.replace('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', '#if 0'));
      };
      s.customProgramCacheKey = () => 'sunless';
      sunless.set(m, s);
    }
    return s;
  };
  const splitSun = (m: Mesh): void => {
    const g = m.geometry as BufferGeometry;
    const [lit, all] = [sortSunlit(g, place), g.getAttribute('position').count];
    if (lit === all) return;
    g.addGroup(0, lit, 0);
    g.addGroup(lit, all - lit, 1);
    m.material = [m.material as Material, shaded(m.material as Material)];
  };
  const fill = new HemisphereLight(first.above, first.below, 1);
  scene.add(fill);
  const sun = new DirectionalLight(first.sun, 1);
  const reach = 26;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 130 });
  scene.add(sun, sun.target);

  /* ---------- Weather: light, haze and clouds go over into another one within seconds ---------- */
  let mood: Mood = first;
  let weather = options.weather;
  const shine = (dt: number, next: Weather): void => {
    weather = next;
    const to = moodOf(time, weather);
    const k = dt > 0.09 || options.reducedMotion ? 1 : 1 - Math.exp(-dt * 0.9);
    const go = (a: number, b: number) => a + (b - a) * k;
    mood = { ...to, power: go(mood.power, to.power), fill: go(mood.fill, to.fill), near: go(mood.near, to.near), far: go(mood.far, to.far), veil: go(mood.veil, to.veil), water: go(mood.water, to.water), haze: mood.haze };
    hazeColour.lerp(goalColour.set(to.haze), k);
    sun.intensity = (rich ? 2.7 : 2.2) * mood.power;
    fill.intensity = (rich ? 1 : 1.6) * mood.fill;
    const sheet = veil.material as MeshBasicMaterial;
    sheet.opacity = mood.veil;
    sheet.color.copy(hazeColour);
    veil.visible = mood.veil > 0.01;
  };
  const hazeColour = new Color(first.haze);
  const goalColour = new Color();
  // At night the aircraft carries a light of its own.
  const lantern = time === 'night' ? new PointLight(0xffe2b0, 14, 16, 1.6) : null;
  if (lantern) scene.add(lantern);

  /* ---------- The place ---------- */
  const ground = new Batch(4);
  addGround(ground, place, rich);
  const land = ground.meshes(material);
  land.traverse((o) => {
    const m = o as Mesh;
    m.castShadow = false;
    if (m.geometry) smoothGround(m.geometry as BufferGeometry, place);
  });
  const things = new Batch(3);
  addThings(things, place.things.filter((t) => !t.clear && !t.apart), rich);
  const panes = new Batch();
  addThings(panes, place.things.filter((t) => t.clear), rich);
  addStrips(things, place, rich);
  const stone = new Batch(3);
  addRock(stone, place, 'cave');
  // The top of the hill lies in the sun like the meadow.
  const hill = new Batch(3);
  addRock(hill, place, 'top');
  const crest = hill.meshes(material);
  const small = new Batch();
  addPilot(small, place);
  addPlants(small, place, rich);
  addBorder(small, place, rich);
  // Panes one sees through: they mirror the sky a little, whichever side one looks at.
  const pane = new MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.2, envMap: around.texture, envMapIntensity: 1, transparent: true, opacity: 0.26, depthWrite: false });
  owned.push(pane);
  for (const g of [land, crest, stone.meshes(material), things.meshes(material), small.meshes(material), panes.meshes(() => pane)]) {
    g.traverse((o) => {
      const m = o as Mesh;
      if (m.geometry && place.rock && g !== crest) {
        if (m.material !== made.get('glow')) dim(m.geometry as BufferGeometry, place);
        splitSun(m);
      }
      o.matrixAutoUpdate = false;
      o.updateMatrix();
    });
    scene.add(g);
  }
  // Water: a mirror of the sky with ripples that drift slowly.
  const ripples = drawLook('water', size)!;
  const bumps = tiled(drawNormals(ripples, 1.4), false);
  const [wideWater, deepWater] = place.sea ? [1000, 1000] : [(place.half[0] + 150) * 2, place.lake ? place.half[1] * 2 : 90];
  bumps.repeat.set(Math.round(wideWater / 4.5), Math.round(deepWater / (place.sea ? 4.5 : 1.5)));
  const waterMat = new MeshStandardMaterial({ color: 0x3f6f78, roughness: 0.12, metalness: 0.15, envMap: around.texture, envMapIntensity: 1, normalMap: bumps, normalScale: new Vector2(0.35, 0.35), transparent: !place.sea, opacity: place.sea ? 1 : 0.88 });
  // The lake in a cave lies in its shade.
  const water = new Mesh(new PlaneGeometry(wideWater, deepWater), place.rock ? shaded(waterMat) : waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = place.water;
  water.receiveShadow = true;
  scene.add(water);

  // Wind sock: shows where the wind blows and how hard.
  const [sx, sy] = sockAt(place);
  const sock = new Group();
  const sockMat = new MeshLambertMaterial({ color: 0xe8722e, side: DoubleSide });
  const cone = new Mesh(new ConeGeometry(0.2, 1.3, 14, 1, true), sockMat);
  cone.rotation.z = -Math.PI / 2;
  cone.position.x = 0.65;
  sock.add(cone);
  sock.position.set(sx, floorAt(place, sx, sy, pilotAt(place)[2] + 1) + 3.9, -sy);
  scene.add(sock);

  /* ---------- What moves by the flight's clock ---------- */
  const movers = (place.movers ?? []).map((m) => {
    const b = new Batch(1.5);
    addThings(b, m.things, rich);
    const group = b.meshes(place.rock ? (look) => shaded(material(look)) : material);
    scene.add(group);
    return { m, group };
  });
  let moment = 0;

  /* ---------- Gates: hoops under balloons. The next one is thick with arrows, the one after thin and plain. ---------- */
  const hoop = (g: Gate, next: boolean): Group => {
    const b = new Batch();
    const [r, tube] = [g.r + (next ? 0.2 : 0.1), next ? 0.2 : 0.09];
    // Local x is the direction of flight.
    b.add(new TorusGeometry(r, tube, 10, rich ? 48 : 32), 'glow', next ? 0xff8a1f : 0xf4f4ee, { turn: [0, Math.PI / 2, 0] });
    if (next)
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * 2 * Math.PI;
        const at = [0, Math.sin(a) * r, Math.cos(a) * r] as const;
        b.add(new ConeGeometry(0.42, 1.1, 4), 'glow', 0x1d2730, { at, turn: [0, 0, -Math.PI / 2] });
      }
    for (const side of [-0.5, 0.5]) {
      const [y, z] = [Math.cos(side) * r, Math.sin(side) * r];
      b.add(bar([0, y, z], [0, y + 1.5, z * 1.15], 0.02, 4), 'plain', 0xf2efe6);
      b.add(ball(0.62, 14, 10), 'gloss', next ? 0xd6452f : 0xe8e4d8, { at: [0, y + 2.1, z * 1.15], scale: [1, 1.15, 1] });
    }
    const group = b.meshes(material);
    group.traverse((o) => (o.castShadow = false));
    group.position.set(g.p[0], g.p[2], -g.p[1]);
    group.rotation.y = g.h;
    group.visible = false;
    scene.add(group);
    return group;
  };
  let hoops: { readonly next: Group; readonly later: Group }[] = [];

  /* ---------- Aircraft ---------- */
  const plane = buildPlane(spec, spec.paint, material);
  plane.root.traverse((o) => (o.castShadow = true));
  const clear = (p: ReturnType<typeof buildPlane>) => [...p.discs, ...(p.rotors?.discs ?? [])].forEach((d) => (d.castShadow = false));
  clear(plane);
  scene.add(plane.root);
  // A dark spot straight below: how high it flies and over what.
  const spotMat = new MeshBasicMaterial({ color: 0x10140c, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, fog: false });
  const spot = new Mesh(new CircleGeometry(0.5, 20), spotMat);
  spot.rotation.x = -Math.PI / 2;
  spot.renderOrder = 2;
  scene.add(spot);

  const turn = (p: ReturnType<typeof buildPlane>, angle: number, running: boolean, above: number, carried: boolean) => {
    // Neighbours stand at different angles.
    p.spin.forEach((g, i) => (g.rotation.x = angle + i * 0.7));
    p.discs.forEach((d) => (d.visible = running));
    p.rotors?.spin.forEach((g, i) => (g.rotation.x = above + i * 0.7));
    p.rotors?.discs.forEach((d) => (d.visible = carried));
  };

  /* ---------- Water from a tank: drops that fall and fade, only drawn ---------- */
  const DROPS = 260;
  const rain = new Points(new BufferGeometry(), new PointsMaterial({ color: 0xd9ecf2, size: 0.16, transparent: true, opacity: 0.75, depthWrite: false }));
  const drops = { at: new Float32Array(DROPS * 3).fill(-999), v: new Float32Array(DROPS * 3), next: 0, wet: false };
  rain.geometry.setAttribute('position', new BufferAttribute(drops.at, 3));
  rain.frustumCulled = false;
  rain.visible = false;
  scene.add(rain);
  let n = 0;
  const pour = (at: Vector3, speed: Vector3, pouring: boolean, dt: number) => {
    if (!pouring && !drops.wet) return;
    for (let k = 0; pouring && k < 5; k++) {
      const i = (drops.next = (drops.next + 1) % DROPS) * 3;
      const spread = () => (Math.abs(Math.sin(drops.next * 12.9898 + k * 78.233 + (n++ % 97)) * 43758.5453) % 1 - 0.5) * 0.5;
      drops.at.set([at.x + spread(), at.y - 0.15, at.z + spread()], i);
      drops.v.set([speed.x * 0.75 + spread() * 2, speed.y - 0.5, speed.z * 0.75 + spread() * 2], i);
    }
    drops.wet = pouring;
    for (let i = 0; i < DROPS * 3; i += 3) {
      if (drops.at[i + 1]! < -900) continue;
      drops.v[i + 1]! -= 9.81 * dt;
      for (const c of [0, 1, 2]) drops.at[i + c]! += drops.v[i + c]! * dt;
      if (drops.at[i + 1]! < floorAt(place, drops.at[i]!, -drops.at[i + 2]!)) drops.at[i + 1] = -999;
      else drops.wet = true;
    }
    rain.visible = drops.wet;
    rain.geometry.getAttribute('position').needsUpdate = true;
  };

  /* ---------- Rain: streaks in a box that goes along with the camera, only drawn, and only under the open sky ---------- */
  const STREAKS = options.reducedMotion ? 0 : rich ? 700 : 320;
  const SHOWER = [26, 18, 26] as const;
  const streaks = new LineSegments(new BufferGeometry(), new LineBasicMaterial({ color: 0xc4d3de, transparent: true, opacity: 0.38, depthWrite: false }));
  streaks.geometry.setAttribute('position', new BufferAttribute(new Float32Array(STREAKS * 6), 3));
  streaks.frustumCulled = false;
  streaks.visible = false;
  scene.add(streaks);
  const chance = Float32Array.from({ length: STREAKS * 3 }, (_, i) => Math.abs(Math.sin(i * 7.137 + 2.3) * 43758.5453) % 1);
  const shower = (seconds: number, wind: Vec3): void => {
    const { x, y, z } = camera.position;
    const open = place.shelter?.([x, -z, y]) ?? 1;
    streaks.visible = weather === 'rain' && STREAKS > 0 && open > 0.3 && dark < 0.4;
    if (!streaks.visible) return;
    const at = streaks.geometry.getAttribute('position');
    const v = [wind[0], -11, -wind[1]] as const;
    const centre = [x, y, z] as const;
    for (let i = 0; i < STREAKS; i++) {
      const p = [0, 1, 2].map((c) => {
        const wide = SHOWER[c as 0 | 1 | 2];
        const raw = chance[i * 3 + c]! * wide + v[c as 0 | 1 | 2] * seconds * (0.9 + 0.2 * chance[i * 3]!) - centre[c as 0 | 1 | 2];
        return centre[c as 0 | 1 | 2] + ((((raw % wide) + wide) % wide) - wide / 2);
      });
      at.setXYZ(i * 2, p[0]!, p[1]!, p[2]!);
      at.setXYZ(i * 2 + 1, p[0]! - v[0] * 0.035, p[1]! - v[1] * 0.035, p[2]! - v[2] * 0.035);
    }
    at.needsUpdate = true;
  };
  const loads = createLoads(scene, place.rock ? (look) => shaded(material(look)) : material);
  const mark = createMark(scene);
  const blast = createBlast(scene);
  const fireworks = createFireworks(scene);

  /* ---------- Falling snow: a cloud of flakes that goes along with the camera, only drawn ---------- */
  const FLAKES = place.snow && !options.reducedMotion ? (rich ? 900 : 350) : 0;
  const CLOUD = [44, 26, 44] as const;
  // A soft round dot.
  const dot = Uint8Array.from({ length: 16 * 16 * 4 }, (_, i) => (i % 4 < 3 ? 255 : 255 * clamp(2.2 - Math.hypot(((i >> 2) % 16) - 7.5, (i >> 6) - 7.5) / 3.4, 0, 1)));
  const flakes = new Points(new BufferGeometry(), new PointsMaterial({ color: 0xffffff, map: texture(dot, 16, 16, true), size: 0.11, transparent: true, opacity: 0.9, depthWrite: false }));
  const seeds = Float32Array.from({ length: FLAKES * 3 }, (_, i) => Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1);
  flakes.geometry.setAttribute('position', new BufferAttribute(new Float32Array(FLAKES * 3), 3));
  flakes.frustumCulled = false;
  flakes.visible = FLAKES > 0;
  scene.add(flakes);
  const snowfall = (seconds: number, wind: Vec3) => {
    if (!FLAKES) return;
    const at = flakes.geometry.getAttribute('position');
    const [cx, cy, cz] = camera.position.toArray();
    // Each flake has its place in a box that repeats in every direction; the camera sees the one around it.
    const drift = [wind[0] * seconds, -1.3 * seconds, -wind[1] * seconds] as const;
    for (let i = 0; i < FLAKES; i++) {
      const put = (c: 0 | 1 | 2, centre: number): number => {
        const wide = CLOUD[c];
        const raw = seeds[i * 3 + c]! * wide + drift[c] * (0.8 + 0.4 * seeds[i * 3]!) - centre;
        return centre + ((((raw % wide) + wide) % wide) - wide / 2);
      };
      at.setXYZ(i, put(0, cx), put(1, cy), put(2, cz));
    }
    at.needsUpdate = true;
  };

  /* ---------- Mist: soft flat patches one above the other on low ground, only drawn ---------- */
  const mist = new Group();
  if (place.mist) {
    const veil = new MeshBasicMaterial({ color: 0xeef3f6, map: texture(Uint8Array.from({ length: 64 * 64 * 4 }, (_, i) => (i % 4 < 3 ? 255 : 255 * clamp(1 - Math.hypot(((i >> 2) % 64) - 31.5, (i >> 8) - 31.5) / 31, 0, 1) ** 1.6)), 64, 64, true), transparent: true, opacity: 0.2, depthWrite: false, side: DoubleSide });
    const sheet = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    owned.push(veil, sheet);
    for (const [x, y, z, r] of place.mist)
      for (const k of rich ? [0, 1, 2] : [0, 1]) {
        const m = new Mesh(sheet, veil);
        m.position.set(x + k * 2.3, z + k * 1.1, -y + k * 1.7);
        m.scale.set(r * (1 - k * 0.15), 1, r * (0.8 - k * 0.1));
        mist.add(m);
      }
    scene.add(mist);
  }

  /* ---------- The others in a race ---------- */
  const others: ReturnType<typeof buildPlane>[] = [];
  const drawOthers = (list: NonNullable<Scenery['others']>, alpha: number) => {
    while (others.length < list.length) {
      const o = buildPlane(spec, RIVAL_COLOURS[others.length % RIVAL_COLOURS.length]!, material);
      o.root.traverse((x) => (x.castShadow = true));
      clear(o);
      scene.add(o.root);
      others.push(o);
    }
    others.forEach((o, i) => {
      const r = list[i];
      o.root.visible = r !== undefined;
      if (!r) return;
      // Set back after a mishap: a jump, not a flight there.
      const jump = Math.hypot(r.cur.p[0] - r.prev.p[0], r.cur.p[1] - r.prev.p[1]) > 2;
      const from = jump ? r.cur : r.prev;
      o.root.position.set(from.p[0] + (r.cur.p[0] - from.p[0]) * alpha, from.p[2] + (r.cur.p[2] - from.p[2]) * alpha, -(from.p[1] + (r.cur.p[1] - from.p[1]) * alpha));
      o.root.quaternion.copy(toThree(from.q, qa).slerp(toThree(r.cur.q, qb), alpha));
      const rate = whirl(spec, { throttle: r.throttle, speed: paceOf(r.prev, r.cur), air: r.air === true });
      turn(o, calm ? 0.6 : spin + i, r.throttle > 0, calm ? 0.6 : above + i, rate > BLUR);
      o.move(0, 0, 0, 0, r.wheels ?? 1);
    });
  };

  /* ---------- Camera ---------- */
  /** Small ones are seen from nearer. */
  const near = clamp(Math.max(spec.span, spec.long) / 0.95, 0.62, 1);
  const camera = new PerspectiveCamera(62, 1, 0.08, 700);
  const eye = new Vector3();
  const look = new Vector3();
  const goal = new Vector3();
  const upward = new Vector3();
  let gaze = new Vector3(1, 0, 0);
  /** How far the eye goes up to see past what is behind the aircraft, rad: wanted, and now. */
  let lifted = 0;
  let lift = 0;
  let fresh = true;
  let mode = options.camera;
  let drawn = 0;
  let spin = 0;
  /** Angle of the rotors above. */
  let above = 0;
  let portrait = false;
  /** How far the view has gone back for a rope, m. */
  let drop = 0;
  const calm = options.reducedMotion;
  const qa = new Quaternion();
  const qb = new Quaternion();
  const toThree = (q: Quat, out: Quaternion) => out.set(q[0], q[2], -q[1], q[3]);

  const setQuality = (q: RenderQuality) => {
    renderer.setPixelRatio(Math.min(2, typeof devicePixelRatio === 'number' ? devicePixelRatio : 1) * q.resolution);
    const changed = renderer.shadowMap.enabled !== q.shadows;
    renderer.shadowMap.enabled = q.shadows;
    sun.castShadow = q.shadows;
    if (changed) for (const m of [...made.values(), waterMat, ...sunless.values()]) m.needsUpdate = true;
  };
  setQuality(options.quality);

  /** Sets the eye behind the aircraft so that nothing solid stands between them. */
  const unblock = (from: Vector3, to: Vector3, view: Chase) => {
    const { p: [x, y, z], by } = eyeOf(place, [from.x, -from.z, from.y], [gaze.x, -gaze.z], view, moment, drop > 0.5);
    lifted = by;
    to.set(x, z, -y);
    to.y = Math.max(to.y, floorAt(place, to.x, -to.z, to.y) + 0.45);
    // Never behind the wall of a cave: out of it at right angles.
    const rock = place.rock ? nearRock(place.rock, [to.x, -to.z, to.y]) : null;
    if (rock && rock.d < 0.3) to.add(goal.set(rock.normal[0], rock.normal[2], -rock.normal[1]).multiplyScalar(0.3 - rock.d));
  };

  return {
    canvas,
    render(prev, cur, alpha, s) {
      const now = performance.now();
      const dt = Math.min(0.1, (now - drawn) / 1000);
      drawn = now;
      const at = plane.root.position;
      at.set(prev.p[0] + (cur.p[0] - prev.p[0]) * alpha, prev.p[2] + (cur.p[2] - prev.p[2]) * alpha, -(prev.p[1] + (cur.p[1] - prev.p[1]) * alpha));
      plane.root.quaternion.copy(toThree(prev.q, qa).slerp(toThree(cur.q, qb), alpha));
      plane.move(s.roll, s.pitch, s.yaw, s.tilt ?? 0, s.wheels ?? 1);
      pour(at, new Vector3(cur.p[0] - prev.p[0], cur.p[2] - prev.p[2], prev.p[1] - cur.p[1]).multiplyScalar(60), s.pouring === true, dt);
      spin += dt * (s.throttle > 0 ? 14 + s.throttle * 30 : 0);
      const rate = whirl(spec, { throttle: s.throttle, speed: paceOf(prev, cur), air: s.air === true });
      above += dt * rate;
      turn(plane, calm ? 0.6 : spin, s.throttle > 0, calm ? 0.6 : above, rate > BLUR);
      moment = s.seconds;
      for (const { m, group } of movers) {
        const pose = m.pose(moment + (alpha - 1) / 60);
        group.visible = pose !== null;
        if (!pose) continue;
        group.position.set(pose.p[0], pose.p[2], -pose.p[1]);
        group.quaternion.copy(toThree(attitude(pose.h, pose.pitch ?? 0, pose.roll ?? 0), qb));
      }
      drawOthers(s.others ?? [], alpha);
      shine(dt, s.weather ?? 'clear');
      lantern?.position.set(at.x, at.y + 1.2, at.z);
      const { u: top } = axesOf(cur.q);
      loads.show(s.loads, alpha, goal.set(at.x - top[0] * 0.12, at.y - top[2] * 0.12, at.z + top[1] * 0.12), s.seconds, calm);
      blast.show(s.blast, s.seconds, calm);
      fireworks.show(s.lit, s.seconds, calm);
      mark.show(s.mark, at, camera.quaternion, s.seconds, calm);
      const floor = floorAt(place, at.x, -at.z, at.y);
      const high = Math.max(0, at.y - floor);
      spot.position.set(at.x, floor + 0.06, at.z);
      spot.scale.setScalar(1 + high * 0.05);
      spotMat.opacity = 0.42 / (1 + high * 0.05);

      if (!calm) bumps.offset.set(s.seconds * 0.02, s.seconds * 0.011);
      const blow = Math.hypot(s.wind[0], s.wind[1]);
      sock.rotation.set(0, Math.atan2(s.wind[1], s.wind[0]), -0.9 + Math.min(0.85, blow * 0.32), 'YXZ');

      if (s.gate !== undefined && !hoops.length) hoops = place.course.map((g) => ({ next: hoop(g, true), later: hoop(g, false) }));
      hoops.forEach((o, i) => {
        o.next.visible = i === s.gate;
        o.later.visible = s.gate !== undefined && i === s.gate + 1;
      });

      const { f, u } = axesOf(cur.q);
      const nose = new Vector3(f[0], f[2], -f[1]);
      const over = new Vector3(u[0], u[2], -u[1]);
      const flat = new Vector3(nose.x, 0, nose.z);
      if (spec.rotor) {
        // Leaning is how it flies: that must not turn the view to the ground. Only when it tips over the view goes with it.
        const [ax, ay] = aheadOf(cur);
        flat.set(ax, 0, -ay);
        const steady = 0.75 * clamp((1.8 - Math.acos(clamp(u[2], -1, 1))) / 0.8, 0, 1);
        nose.lerp(flat, steady).normalize();
        over.lerp(goal.set(0, 1, 0), steady).normalize();
      }
      let fov: number = portrait ? VIEW.upright : VIEW.wide;
      upward.set(0, 1, 0);
      if (mode === 'pilot') {
        const [px, py, pz] = pilotAt(place);
        eye.set(px, pz + 1.75, -py);
        // Zooms with the distance, so the aircraft stays readable.
        const away = Math.max(2, eye.distanceTo(at));
        const zoom = clamp((2 * Math.atan((spec.span * 4.5) / away) * 180) / Math.PI, 13, 62);
        fov = fresh ? zoom : camera.fov + (zoom - camera.fov) * Math.min(1, dt * 2.5);
        look.copy(at);
      } else if (mode === 'board') {
        // Below a rotor the view is from the nose, else the mast would stand in it.
        if (spec.rotor) eye.copy(at).add(goal.set(f[0], f[2], -f[1]).multiplyScalar(spec.long * 0.52));
        else eye.copy(at).addScaledVector(nose, spec.long * 0.02).add(goal.copy(over).multiplyScalar(0.24));
        look.copy(eye).addScaledVector(nose, 5);
        // The horizon rolls with the aircraft unless calm pictures are wanted.
        if (!calm || Math.abs(nose.y) > 0.95) upward.copy(over);
      } else {
        // Behind the direction of flight, horizon level. Through a loop the view keeps its side.
        // Standing on its tail it faces away from its upper side.
        if (spec.hover === 'tail' && f[2] > 0.8) flat.set(-u[0], 0, u[1]);
        if (flat.length() > 0.45 && u[2] > -0.2) {
          flat.normalize();
          gaze = fresh ? flat : gaze.lerp(flat, 1 - Math.exp(-(calm ? 2.2 : 3.6) * dt));
          if (gaze.lengthSq() < 1e-4) gaze.copy(flat);
          gaze.normalize();
        }
        const rise = spec.rotor ? 0 : clamp(nose.y, -0.7, 0.7);
        // A rope that hangs down is kept in the picture: farther back, higher, and looking lower.
        const line = s.loads?.line === 'rope' ? Math.max(0, s.loads.cur.hoist.rope - 0.6) : 0;
        drop += (line - drop) * (fresh ? 1 : Math.min(1, dt * 2));
        const view = chaseOf(near, drop, calm, portrait);
        unblock(at, eye, { ...view, up: view.up - rise * 1.5 });
        if (!fresh) eye.lerpVectors(camera.position.clone().add(goal.copy(at).sub(look)), eye, 1 - Math.exp(-7 * dt));
        look.copy(at);
      }
      if (mode === 'chase') {
        // `look` remembers where the aircraft was; the view points a little above and ahead of it.
        camera.position.copy(eye);
        camera.up.set(0, 1, 0);
        // Looks lower as it goes up, at the pace of the eye itself.
        lift += (lifted - lift) * (fresh ? 1 : 1 - Math.exp(-7 * dt));
        const view = raised(chaseOf(near, drop, calm, portrait), lift);
        camera.lookAt(goal.copy(at).addScaledVector(gaze, view.ahead).add(new Vector3(0, view.high, 0)));
      } else {
        camera.position.copy(eye);
        camera.up.copy(upward);
        camera.lookAt(look);
      }
      plane.root.visible = true;
      fresh = false;
      if (Math.abs(camera.fov - fov) > 0.02) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      // In the dark what is far away fades into black, not into haze.
      if (place.rock) {
        const inside = underRock(place.rock, [camera.position.x, -camera.position.z, camera.position.y]);
        dark = dt > 0.09 ? Number(inside) : clamp(dark + (inside ? dt : -dt) * 2.5, 0, 1);
        haze.color.copy(hazeColour).lerp(black, dark);
        haze.near = mood.near + (160 - mood.near) * dark;
        haze.far = mood.far + (970 - mood.far) * dark;
        renderer.toneMappingExposure = mood.exposure + (1.45 - mood.exposure) * dark;
        const lake = shaded(waterMat) as MeshStandardMaterial;
        lake.envMapIntensity = 1 - 0.75 * dark;
        lake.color.set(0x3f6f78).multiplyScalar(1 - 0.6 * dark);
      }
      dome.position.copy(camera.position);
      if (!place.rock) {
        haze.color.copy(hazeColour);
        haze.near = mood.near;
        haze.far = mood.far;
        renderer.toneMappingExposure = mood.exposure;
        waterMat.color.set(0x3f6f78).multiplyScalar(mood.water);
      }
      snowfall(s.seconds, place.wind);
      shower(s.seconds, s.wind);
      if (!calm) mist.position.set(4 * Math.sin(s.seconds * 0.05), 0, 3 * Math.sin(s.seconds * 0.037));
      const texel = (reach * 2) / 2048;
      sun.target.position.set(Math.round((at.x + nose.x * 10) / texel) * texel, Math.round((floor + high * 0.4) / texel) * texel, Math.round((at.z + nose.z * 10) / texel) * texel);
      sun.position.copy(sun.target.position).addScaledVector(SUN, 60);
      renderer.render(scene, camera);
    },
    where(p) {
      camera.updateMatrixWorld();
      const v = goal.set(p[0], p[2], -p[1]).applyMatrix4(camera.matrixWorldInverse);
      const ahead = v.z < -0.1;
      const tall = Math.tan((camera.fov * Math.PI) / 360) * Math.max(0.1, Math.abs(v.z));
      return { x: v.x / (tall * camera.aspect), y: v.y / tall, ahead };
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
      fresh = true;
    },
    cut() {
      fresh = true;
    },
    dispose() {
      free(scene);
      for (const o of owned) o.dispose();
      for (const m of [...made.values(), ...sunless.values()]) m.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}
