/**
 * three.js renderer (only in the game's lazy chunk). Draws a mountain from its data and the figure between two ticks. World
 * (x, y, z up) → three (x, z, −y). Two levels: rich and, for touch devices, light.
 */
import { NeutralToneMapping, BoxGeometry, Color, DataTexture, DirectionalLight, DoubleSide, FrontSide, Fog, Group, HemisphereLight, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PointLight, Quaternion, RepeatWrapping, RGBAFormat, Scene, SphereGeometry, SRGBColorSpace, Vector2, Vector3, WebGLRenderer, type Material, type Object3D } from 'three';
import { Batch } from '@wp/scene3d/batch';
import { drawLook, drawNormals, FINISH, type Look } from '@wp/scene3d/textures';
import { FIGURES, type FigureId } from './figures';
import type { GearId } from './gear';
import { dotTexture, makeAirs, makeFlakes, makeHalo, makePeaks, makeSky, makeSpray, makeTrack } from './gfx/air';
import { buildDoll } from './gfx/figure';
import { groundPiece, heightOn, lightAt, makeGrid, PIECE, settled, shadowGeometry, snowMaterial, snowTexture } from './gfx/ground';
import { addExits, addFoot, addLanterns, addSigns, addSolids, addTwigs, lanternPlaces } from './gfx/props';
import { clamp, mix, wrap } from './math';
import { distance, type Mountain } from './mountain';
import { DT, type Body } from './physics';
import { THEMES } from './themes';

export interface RenderQuality {
  /** Fraction of the device pixel ratio used (capped at 2). */
  readonly resolution: number;
  readonly rich: boolean;
}
export const QUALITY_HIGH: RenderQuality = { resolution: 1, rich: true };
export const QUALITY_LOW: RenderQuality = { resolution: 0.75, rich: false };
export const QUALITY_LEAST: RenderQuality = { resolution: 0.5, rich: false };

export interface Scenery {
  readonly seconds: number;
  readonly pace: number;
  /** Lantern rows alight. */
  readonly lit: number;
  /** Rolling as a snowball. */
  readonly tumbling: boolean;
}
export interface SnowRenderer {
  readonly canvas: HTMLCanvasElement;
  render(prev: Body, cur: Body, alpha: number, s: Scenery): void;
  resize(width: number, height: number): void;
  setQuality(q: RenderQuality): void;
  /** A jump (new run, set back): the camera does not travel there. */
  cut(): void;
  dispose(): void;
  /** Triangles of the last picture, for checks. */
  triangles(): number;
}
export interface RendererOptions {
  readonly reducedMotion: boolean;
  readonly quality: RenderQuality;
  readonly figure: FigureId;
  readonly gear: GearId;
}

function free(root: Object3D): void {
  root.traverse((o) => {
    const m = o as Mesh;
    m.geometry?.dispose();
    for (const x of Array.isArray(m.material) ? m.material : [m.material]) x?.dispose();
  });
}

export function createSnowRenderer(m: Mountain, options: RendererOptions): SnowRenderer {
  const canvas = document.createElement('canvas');
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.type = PCFShadowMap;
  const theme = THEMES[m.def.theme];
  const { rich } = options.quality;
  const calm = options.reducedMotion;
  const scene = new Scene();
  const owned: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T): T => {
    owned.push(x);
    return x;
  };

  /* ---------- Materials ---------- */
  const size = rich ? 256 : 128;
  const sharp = Math.min(rich ? 8 : 4, renderer.capabilities.getMaxAnisotropy());
  const tiled = (data: Uint8Array, srgb: boolean): DataTexture => {
    const t = keep(new DataTexture(data, size, size, RGBAFormat));
    if (srgb) t.colorSpace = SRGBColorSpace;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.magFilter = LinearFilter;
    t.minFilter = LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = sharp;
    t.needsUpdate = true;
    return t;
  };
  const made = new Map<Look, Material>();
  const material = (look: Look): Material => {
    const known = made.get(look);
    if (known) return known;
    const f = FINISH[look];
    const px = drawLook(look, size);
    const map = px ? tiled(px.colour, true) : null;
    let x: Material;
    if (look === 'glow') x = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    else if (look === 'plain' || look === 'foliage' || (!rich && f.rough > 0.5)) x = new MeshLambertMaterial({ vertexColors: true, map, side: look === 'plain' || look === 'foliage' ? DoubleSide : FrontSide });
    else {
      const s = new MeshStandardMaterial({ vertexColors: true, map, roughness: Math.max(0.35, f.rough), metalness: (f.metal ?? 0) * 0.4 });
      if (rich && px && f.bump) {
        s.normalMap = tiled(drawNormals(px, f.bump), false);
        s.normalScale = new Vector2(0.9, 0.9);
      }
      x = s;
    }
    made.set(look, x);
    return x;
  };
  const snowMap = keep(snowTexture(rich ? 512 : 256, theme));
  snowMap.anisotropy = sharp;
  const snow = keep(snowMaterial(snowMap, theme));
  const soft = keep(dotTexture());

  /* ---------- Light and sky ---------- */
  const sky = makeSky(theme.stars === true);
  const peaks = makePeaks(rich, theme.peaks);
  scene.add(sky.mesh, peaks.group);
  /** How far one sees, m. */
  const sight = rich ? 560 : 400;
  const haze = new Fog(0xffffff, rich ? 110 : 90, sight - 30);
  scene.fog = haze;
  const ambient = new HemisphereLight(0xffffff, 0xffffff, 1);
  const sun = new DirectionalLight(0xffffff, 1);
  const reach = 15;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.06;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 140 });
  scene.add(ambient, sun, sun.target);

  /* ---------- The mountain, in pieces ---------- */
  const grid = makeGrid(m, rich);
  const surface = heightOn(grid);
  const shade = keep(new MeshBasicMaterial({ color: theme.shadow, transparent: true, opacity: 0.36, side: DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  /** Pieces and what stands on them, drawn only as far as the haze lets one see. */
  const pieces: { readonly from: number; readonly to: number; readonly group: Group }[] = [];
  for (let from = 0; from < grid.xs.length - 1; ) {
    const group = new Group();
    const x0 = grid.xs[from]!;
    let to = from + 1;
    while (to < grid.xs.length - 1 && grid.xs[to]! < x0 + PIECE) to++;
    const x1 = grid.xs[to]!;
    group.add(groundPiece(m, grid, from, to, snow));
    const here = m.solids.filter((s) => s.a[0] >= x0 && s.a[0] < x1);
    const b = new Batch(3);
    addSolids(b, here.map((s) => settled(m, surface, s)), theme, rich);
    addTwigs(b, m, x0, Math.min(x1, m.def.end));
    for (const l of m.def.lanterns) if (l >= x0 && l < x1 && l !== m.def.end) addLanterns(b, m, l);
    const things = b.meshes(material);
    things.traverse((o) => (o.castShadow = false));
    group.add(things);
    if (here.length) {
      const dark = new Mesh(shadowGeometry(m, here, surface), shade);
      dark.renderOrder = 1;
      group.add(dark);
    }
    pieces.push({ from: x0, to: x1, group });
    scene.add(group);
    from = to;
  }
  const special = new Batch(2);
  addSigns(special, m);
  addExits(special, m);
  const village = new Batch(2);
  addFoot(village, m);
  for (const [b, from, to] of [[special, 0, m.def.end], [village, m.def.end - 10, m.def.end + 160]] as const) {
    const group = b.meshes(material);
    group.traverse((o) => (o.castShadow = false));
    pieces.push({ from, to, group });
    scene.add(group);
  }
  scene.traverse((o) => {
    if (o === sun || o === sun.target || o === peaks.group || o === sky.mesh) return;
    o.updateMatrix();
    o.matrixAutoUpdate = false;
  });

  /* ---------- Lantern lights ---------- */
  const flame = keep(new MeshBasicMaterial({ color: 0xffd27a, toneMapped: false }));
  const cold = keep(new MeshLambertMaterial({ color: 0x8f9bb8 }));
  const cube = keep(new BoxGeometry(0.36, 0.58, 0.36));
  const paper = keep(new SphereGeometry(1.25, 12, 9));
  const rows = m.def.lanterns.map((x) => {
    const [off, on] = [new Group(), new Group()];
    if (x !== m.def.end)
      for (const { at, big } of lanternPlaces(m, x)) {
        const dark = new Mesh(big ? paper : cube, cold);
        const lamp = new Mesh(big ? paper : cube, flame);
        const halo = makeHalo(soft, big ? 9 : 3.6);
        for (const o of [dark, lamp, halo]) o.position.set(...at);
        off.add(dark);
        on.add(lamp, halo);
      }
    scene.add(off, on);
    return { off, on };
  });

  /* ---------- The figure and what it throws up ---------- */
  const doll = buildDoll(FIGURES[options.figure], options.gear, theme.words === 'mats' ? theme.block : theme.ground, material);
  scene.add(doll.root);
  // Straight below: how high it flies and over what.
  const spot = new Mesh(keep(new SphereGeometry(1, 16, 8)), keep(new MeshBasicMaterial({ color: 0x2c4478, transparent: true, opacity: 0.5, depthWrite: false })));
  spot.scale.set(0.8, 0.02, 0.8);
  spot.renderOrder = 2;
  scene.add(spot);
  const track = makeTrack(m, options.gear === 'ski' ? [[-0.2, 0.055], [0.2, 0.055]] : [[0, 0.15]], theme.track);
  const spray = makeSpray(rich ? 320 : 160, soft, theme.spray);
  const flakes = makeFlakes(calm ? 0 : Math.round((rich ? 700 : 260) * theme.air.much), soft, theme.air.colour);
  const airs = makeAirs(m, soft, theme.stars === true);
  scene.add(track.mesh, spray.points, flakes.points, airs.group);

  // By night the lantern on the pack lights the way.
  const lamp = theme.lamp ? new PointLight(0xffd08a, 60, 34, 1.4) : null;
  if (lamp) scene.add(lamp);

  /* ---------- Camera ---------- */
  const camera = new PerspectiveCamera(60, 1, 0.2, 1000);
  let fresh = true;
  let drawn = 0;
  let gaze = 0;
  let back = 6;
  let up = 2.6;
  let nose = 0;
  let floorY = 0;
  let open = 0;
  let squash = 0;
  let roll = 0;
  let portrait = false;
  const at = new Vector3();
  const eye = new Vector3();
  const aim = new Vector3();
  const upward = new Vector3();
  const ahead = new Vector3();
  const right = new Vector3();
  const pose = new Matrix4();
  const turn = new Quaternion();

  const setQuality = (q: RenderQuality) => {
    renderer.setPixelRatio(Math.min(2, typeof devicePixelRatio === 'number' ? devicePixelRatio : 1) * q.resolution);
    renderer.shadowMap.enabled = q.rich;
    sun.castShadow = q.rich;
  };
  setQuality(options.quality);

  return {
    canvas,
    render(prev, cur, alpha, s) {
      const now = performance.now();
      const dt = fresh ? 0 : Math.min(0.1, (now - drawn) / 1000);
      drawn = now;
      const jump = Math.hypot(cur.p[0] - prev.p[0], cur.p[1] - prev.p[1]) > 2;
      const from = jump ? cur : prev;
      if (jump) fresh = true;
      const p = [0, 1, 2].map((k) => mix(from.p[k]!, cur.p[k]!, alpha)) as unknown as [number, number, number];
      const h = from.h + wrap(cur.h - from.h) * alpha;
      at.set(p[0], p[2], -p[1]);
      const ground = m.height(p[0], p[1]);
      const high = p[2] - ground;
      const speed = Math.hypot(...cur.v);

      /* Light of the hour. */
      const l = lightAt(m.def.light, p[0]);
      const [horizon, zenith, warm] = [new Color(l.horizon), new Color(l.zenith), new Color(l.sun)];
      const way = new Vector3(l.from[0], l.from[2], -l.from[1]).normalize();
      haze.color.copy(horizon).lerp(zenith, 0.22).lerp(new Color(0xffffff), 0.1);
      sky.set(horizon, zenith, warm, way, haze.color);
      ambient.color.set(l.shade).lerp(horizon, 0.18);
      ambient.groundColor.copy(horizon).lerp(new Color(l.shade), 0.55);
      ambient.intensity = l.ambient * 1.4;
      peaks.tint(horizon, haze.color, l.power);
      sun.color.copy(warm);
      sun.intensity = l.power;
      sun.target.position.copy(at);
      sun.position.copy(at).addScaledVector(way, 70);

      /* Figure: stands on the snow, hangs under the glider. */
      const n = cur.ground ? m.normal(p[0], p[1]) : ([0, 0, 1] as const);
      upward.lerp(new Vector3(n[0], n[2], -n[1]), fresh ? 1 : 1 - Math.exp(-12 * dt)).normalize();
      ahead.set(Math.cos(h), 0, -Math.sin(h));
      if (!cur.ground && !cur.wing) ahead.y = clamp(cur.v[2] / Math.max(8, speed), -0.35, 0.3);
      right.crossVectors(ahead, upward).normalize();
      ahead.crossVectors(upward, right);
      doll.root.position.copy(at);
      doll.root.quaternion.setFromRotationMatrix(pose.makeBasis(ahead, upward, right));
      const lean = mix(from.lean, cur.lean, alpha);
      doll.tilt.rotation.set(-lean * (cur.wing ? 0.6 : cur.ground ? 0.55 : 0.2), 0, 0);
      open = cur.wing ? Math.min(1, open + (dt || 1) * 2.4) : Math.max(0, open - (dt || 1) * 5);
      doll.wing.visible = open > 0.02;
      const swell = open * (2 - open);
      doll.wing.scale.set(0.3 + 0.7 * swell, 0.2 + 0.8 * swell, 0.12 + 0.88 * swell);
      doll.wing.rotation.z = (1 - swell) * 1.1 + (cur.wing ? -0.1 * s.pace : 0);
      const press = cur.ground ? (s.pace > 0 ? 0.16 * s.pace : 0) + (cur.since < 14 ? 0.28 * (1 - cur.since / 14) : 0) : -0.05;
      squash += (press - squash) * (fresh ? 1 : 1 - Math.exp(-14 * dt));
      doll.body.scale.set(1 + squash * 0.45, 1 - squash, 1 + squash * 0.45);
      doll.body.rotation.z = cur.ground ? -0.12 - 0.22 * Math.max(0, s.pace) + 0.2 * Math.max(0, -s.pace) : 0.05;
      const flutter = calm ? 0 : Math.sin(s.seconds * 17) * 0.13 + Math.sin(s.seconds * 11) * 0.1;
      doll.tails.rotation.set(flutter, 0.12 + flutter * 0.6, -0.5 + Math.min(0.55, speed * 0.03));
      const raise = cur.wing ? 2.5 : cur.ground ? 0.35 - Math.max(0, s.pace) * 0.3 : 1.35;
      doll.arms[0].rotation.x += (raise + lean * 0.4 - doll.arms[0].rotation.x) * (fresh ? 1 : 1 - Math.exp(-10 * dt));
      doll.arms[1].rotation.x += (-raise + lean * 0.4 - doll.arms[1].rotation.x) * (fresh ? 1 : 1 - Math.exp(-10 * dt));
      doll.snowball.visible = s.tumbling;
      if (s.tumbling && !calm) roll += dt * 9;
      if (!s.tumbling) roll = 0;
      doll.tilt.rotation.z = -roll;
      doll.tilt.position.set(Math.sin(roll) * -0.6, 0.6 - 0.6 * Math.cos(roll), 0);

      lamp?.position.set(p[0] + Math.cos(h) * 5, p[2] + 3, -p[1] - Math.sin(h) * 5);
      spot.position.set(p[0], ground + 0.08, -p[1]);
      spot.visible = high > 0.4;
      spot.scale.set(0.8 + high * 0.03, 0.02, 0.8 + high * 0.03);

      /* Tracks, spray, lanterns. */
      if (fresh) track.clear();
      track.add(p, h, cur.ground && !s.tumbling);
      if (cur.ground && dt > 0) {
        const kind = m.snow(p[0], p[1]);
        const side = Math.abs(-cur.v[0] * Math.sin(cur.h) + cur.v[1] * Math.cos(cur.h));
        const much = Math.min(8, side * 1.6 + (1 - kind.piste - kind.ice) * speed * 0.14 + (s.pace < 0 ? speed * 0.16 : 0) + (cur.since < 6 && cur.since > 0 ? 6 : 0));
        const many = Math.floor(much * dt * 60 * (rich ? 0.55 : 0.3) + (s.seconds * 7.3) % 1);
        if (speed > 3) spray.throwUp(at, new Vector3(cur.v[0] * 0.55, cur.v[2] * 0.55 + 0.6, -cur.v[1] * 0.55).addScaledVector(right, lean * 2.4), many, 2.6);
      }
      if (s.tumbling && dt > 0) spray.throwUp(at, new Vector3(cur.v[0] * 0.5, 1.5, -cur.v[1] * 0.5), rich ? 4 : 2, 4);
      spray.update(dt, (x, z) => m.height(x, -z));
      rows.forEach((r, i) => {
        // The light jumps over a little ahead, where one still sees it.
        r.on.visible = i < s.lit || m.def.lanterns[i]! < p[0] + 26;
        r.off.visible = !r.on.visible;
        if (Math.abs(m.def.lanterns[i]! - p[0]) > sight) r.on.visible = r.off.visible = false;
      });
      for (const o of pieces) o.group.visible = o.to > p[0] - 40 && o.from < p[0] + sight;
      airs.update(s.seconds);

      /* Camera: behind the way the figure moves, the horizon always level, never in snow or rock. */
      const flat = Math.hypot(cur.v[0], cur.v[1]);
      const goal = flat > 2 ? Math.atan2(cur.v[1], cur.v[0]) : h;
      const slope = clamp(cur.v[2] / Math.max(6, flat), cur.wing ? -0.45 : -0.8, 0.15);
      const glide = 1 - Math.exp(-(calm ? 1.6 : 2.8) * dt);
      const wide = portrait ? 1.35 : 1;
      const [wantBack, wantUp] = cur.wing ? [13 * wide, 5.4 * wide] : [(calm ? 8 : 6.6) * wide, (calm ? 3.3 : 2.7) * wide];
      if (fresh) [gaze, nose, back, up, floorY] = [goal, slope, wantBack, wantUp, at.y];
      else {
        gaze += wrap(goal - gaze) * glide;
        nose += (slope - nose) * glide;
        back += (wantBack - back) * (1 - Math.exp(-1.8 * dt));
        up += (wantUp - up) * (1 - Math.exp(-1.8 * dt));
        // Small bumps are for the figure's legs, not for the player's eyes.
        floorY += (at.y - floorY) * (1 - Math.exp(-(calm ? 9 : 14) * dt));
      }
      const [c, sn] = [Math.cos(gaze), Math.sin(gaze)];
      eye.set(at.x - c * back, floorY + up - nose * back * 0.8, at.z + sn * back);
      for (let k = 0; k < 3; k++)
        for (const o of m.near(eye.x, 1.4)) {
          const d = distance(o, [eye.x, -eye.z, eye.y]);
          if (d.d < 1.2) eye.add(new Vector3(d.out[0], Math.max(0.2, d.out[2]), -d.out[1]).multiplyScalar(1.25 - d.d));
        }
      eye.y = Math.max(eye.y, m.height(eye.x, -eye.z) + 1.3);
      camera.position.copy(eye);
      const far = 9;
      aim.set(at.x + c * far, floorY + (cur.wing ? 1.6 : 1.1) + nose * far * 0.75, at.z - sn * far);
      camera.lookAt(aim);
      const fov = (portrait ? 74 : 60) + (calm ? 0 : clamp((speed - 12) * 0.5, 0, 7));
      if (Math.abs(camera.fov - fov) > 0.05) {
        camera.fov = fresh ? fov : camera.fov + (fov - camera.fov) * (1 - Math.exp(-2 * dt));
        camera.updateProjectionMatrix();
      }
      sky.mesh.position.copy(eye);
      // The ranges rise with the viewer, or from the top they would lie below the horizon.
      peaks.group.position.set(eye.x, 40 + Math.max(0, eye.y - 90) * 0.92, eye.z);
      if (!calm) flakes.update(eye, s.seconds + (alpha - 1) * DT);
      fresh = false;
      doll.root.updateMatrixWorld(true);
      turn.identity();
      renderer.render(scene, camera);
    },
    resize(width, height) {
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);
      portrait = camera.aspect < 0.9;
      camera.updateProjectionMatrix();
    },
    setQuality,
    cut() {
      fresh = true;
    },
    triangles: () => renderer.info.render.triangles,
    dispose() {
      free(scene);
      for (const o of owned) o.dispose();
      for (const x of made.values()) x.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}
