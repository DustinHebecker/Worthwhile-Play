/**
 * The mountain's surface as meshes: a grid that follows the way, fine in the middle and coarse at the sides, in pieces of some
 * eighty metres. White on white has to be readable, so hollows, the shade of the walls and the kinds of snow are worked into
 * the colours, and the piste carries the grooves of its groomer.
 */
import { BufferAttribute, BufferGeometry, Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshLambertMaterial, RepeatWrapping, RGBAFormat } from 'three';
import { noise } from '@wp/scene3d/textures';
import { clamp, mix, smooth, type Vec3 } from '../math';
import type { Light, Mountain, Solid } from '../mountain';
import { THEMES, type Theme } from '../themes';

export const PIECE = 80;
export const FROM = -80;
export const TO = 2120;

/** Positions across, as shares of the half width inside and metres beyond it. */
const INNER = 11;
const OUTER = [1.2, 3, 5.5, 9, 14, 21, 31, 46, 70, 110, 170, 250];
export interface Grid {
  readonly xs: readonly number[];
  readonly cols: number;
  readonly pos: Float32Array;
  readonly nor: Float32Array;
}
const across = (m: Mountain, x: number, j: number): number => {
  const k = j - OUTER.length - INNER;
  const w = m.half(x, k);
  if (Math.abs(k) <= INNER) {
    const t = m.def.trench;
    if (!t) return (k / INNER) * w;
    // A chasm beside the way: narrow strips on its edges, or they would be drawn as slopes.
    const [far, near] = [Math.max(t.u - t.half, -m.half(x) * 0.95), Math.min(t.u + t.half, -2)];
    if (far > near - 12) return (k / INNER) * w;
    const strips = [-m.half(x), far, far + 2.4, far + 5, mix(far, near, 0.36), mix(far, near, 0.64), near - 5, near - 2.4, near];
    if (k + INNER < strips.length) return strips[k + INNER]!;
    return mix(near, w, (k + INNER - strips.length + 1) / (INNER * 2 - strips.length + 1));
  }
  return Math.sign(k) * (w + OUTER[Math.abs(k) - INNER - 1]!);
};
export function makeGrid(m: Mountain, rich: boolean): Grid {
  const set = new Set<number>();
  for (let x = FROM; x < 1660; x += rich ? 2 : 2.5) set.add(x);
  for (let x = 1660; x <= TO; x += 20) set.add(x);
  // Rows on every edge, so that what one sees is where one takes off.
  for (const k of m.def.kickers) for (const x of [k.x, k.x + 0.5, k.x + 1.5]) set.add(x);
  for (const x of m.def.launches) for (const d of [3, 5, 7, 9, 11, 13, 15]) set.add(x + d);
  const xs = [...set].sort((a, b) => a - b);
  const cols = (OUTER.length + INNER) * 2 + 1;
  const pos = new Float32Array(xs.length * cols * 3);
  xs.forEach((x, i) => {
    const c = m.centre(x);
    for (let j = 0; j < cols; j++) {
      const y = c + across(m, x, j);
      pos.set([x, m.height(x, y), -y], (i * cols + j) * 3);
    }
  });
  const nor = new Float32Array(pos.length);
  const at = (i: number, j: number, k: number) => pos[(clamp(i, 0, xs.length - 1) * cols + clamp(j, 0, cols - 1)) * 3 + k]!;
  for (let i = 0; i < xs.length; i++)
    for (let j = 0; j < cols; j++) {
      const a = [0, 1, 2].map((k) => at(i + 1, j, k) - at(i - 1, j, k)) as unknown as Vec3;
      const b = [0, 1, 2].map((k) => at(i, j + 1, k) - at(i, j - 1, k)) as unknown as Vec3;
      const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] as const;
      const l = (n[1] < 0 ? -1 : 1) * Math.hypot(...n) || 1;
      nor.set([n[0] / l, n[1] / l, n[2] / l], (i * cols + j) * 3);
    }
  return { xs, cols, pos, nor };
}

/** Height of the drawn surface. Far beside the way its meshes are wide, and it lies a little off the exact mountain. */
export function heightOn(g: Grid): (x: number, y: number) => number {
  const at = (i: number, j: number, k: number) => g.pos[(i * g.cols + j) * 3 + k]!;
  return (x, y) => {
    let [lo, hi] = [0, g.xs.length - 1];
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (g.xs[mid]! <= x) lo = mid;
      else hi = mid;
    }
    const t = clamp((x - g.xs[lo]!) / (g.xs[hi]! - g.xs[lo]!), 0, 1);
    const side = (j: number) => -mix(at(lo, j, 2), at(hi, j, 2), t);
    let j = 0;
    while (j < g.cols - 2 && side(j + 1) < y) j++;
    const s = clamp((y - side(j)) / (side(j + 1) - side(j)), 0, 1);
    return mix(mix(at(lo, j, 1), at(lo, j + 1, 1), s), mix(at(hi, j, 1), at(hi, j + 1, 1), s), t);
  };
}
/** A tree or rock beside the way, set down on the drawn surface, so that it neither floats nor sinks in. On the way nothing is moved. */
export function settled(m: Mountain, surface: (x: number, y: number) => number, s: Solid): Solid {
  const [x, y] = s.a;
  if (s.kind === 'bridge' || Math.abs(y - m.centre(x)) < m.half(x, y - m.centre(x))) return s;
  const d = surface(x, y) - m.height(x, y);
  return { ...s, a: [x, y, s.a[2] + d], b: [s.b[0], s.b[1], s.b[2] + d] };
}

/** Light at a place of the way, evenly between the points given. */
export function lightAt(all: readonly Light[], x: number): Light {
  let i = 0;
  while (i < all.length - 2 && all[i + 1]!.x < x) i++;
  const [a, b] = [all[i]!, all[i + 1]!];
  const t = clamp((x - a.x) / (b.x - a.x), 0, 1);
  const hue = (p: number, q: number) => new Color(p).lerp(new Color(q), t).getHex();
  return { x, horizon: hue(a.horizon, b.horizon), zenith: hue(a.zenith, b.zenith), sun: hue(a.sun, b.sun), power: mix(a.power, b.power, t), shade: hue(a.shade, b.shade), ambient: mix(a.ambient, b.ambient, t), from: [mix(a.from[0], b.from[0], t), mix(a.from[1], b.from[1], t), mix(a.from[2], b.from[2], t)] };
}

/** One texture for all of it. Red: drifted powder. Green: grooves of the piste. Blue: rock. Alpha: streaks and cracks of ice. */
export function snowTexture(size: number, look: Pick<Theme, 'grooves' | 'loose'>): DataTexture {
  const px = new Uint8Array(size * size * 4);
  const fbm = (u: number, v: number, n: number, seed: number) => noise(u, v, n, n, seed) * 0.55 + noise(u, v, n * 2, n * 2, seed + 1) * 0.28 + noise(u, v, n * 4, n * 4, seed + 2) * 0.17;
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const [u, v] = [(i + 0.5) / size, (j + 0.5) / size];
      const drift = fbm(u, v, 5, 3);
      const ripple = 0.5 + 0.5 * Math.sin((u * 6 + drift * 2.4) * Math.PI * 2);
      const groove = 0.5 + 0.5 * Math.cos(v * 14 * Math.PI * 2);
      const layers = noise(u, v, 2, 11, 31) * 0.6 + noise(u, v, 9, 23, 33) * 0.4;
      const crack = Math.abs(fbm(u, v, 3, 41) - 0.5) < 0.018 ? 0 : 1;
      const streak = noise(u, v, 3, 26, 47);
      const blade = Math.max(noise(u + v * 0.2, v, 60, 21, 53), noise(u - v * 0.3, v, 54, 17, 57));
      const loose = look.loose === 'grass' ? 150 + blade * 80 + drift * 30 : 205 + drift * 34 + ripple * 16;
      px.set([loose, 206 + 40 * (1 - look.grooves) * 0.5 + groove * 40 * look.grooves + (drift - 0.5) * 16, 96 + layers * 150, (0.55 + streak * 0.4) * 255 * (0.62 + 0.38 * crack)].map((c) => clamp(Math.round(c), 0, 255)), (j * size + i) * 4);
    }
  const t = new DataTexture(px, size, size, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const vec = (c: readonly number[]): string => `vec3(${c.map((v) => v.toFixed(3)).join(', ')})`;
export function snowMaterial(map: DataTexture, theme: Theme): MeshLambertMaterial {
  const m = new MeshLambertMaterial({ map, vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 kind;\nvarying vec3 vKind;\nvarying float vHigh;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = kind;\nvHigh = position.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vKind;\nvarying float vHigh;').replace(
      '#include <map_fragment>',
      `vec4 near = texture2D(map, vMapUv * 0.25);
       vec4 wide = texture2D(map, vMapUv.yx * 0.043 + 0.3);
       float powder = mix(near.r, wide.r, 0.55);
       vec3 tint = vec3(powder);
       tint = mix(tint, ${vec(theme.groomed)} * near.g * mix(0.9, 1.04, wide.r), clamp(vKind.x, 0.0, 1.0));
       tint = mix(tint, ${vec(theme.slick)} * (0.55 + 0.6 * near.a) , clamp(vKind.y, 0.0, 1.0));
       vec4 strata = texture2D(map, vec2(vMapUv.x * 0.017, vHigh * 0.031 + vMapUv.x * 0.004));
       vec4 cracks = texture2D(map, vec2(vHigh * 0.02, vMapUv.x * 0.045));
       float stone = strata.b * 0.62 + cracks.b * 0.38;
       float ledge = smoothstep(0.66, 0.74, stone);
       tint = mix(tint, mix(${vec(theme.stone)} * (0.25 + 1.05 * stone), ${vec(theme.ledge)}, ledge), smoothstep(0.35, 0.65, vKind.z + (wide.r - 0.86) * 0.9));
       diffuseColor.rgb *= tint;`
    );
  };
  m.customProgramCacheKey = () => vec([...theme.groomed, ...theme.slick, ...theme.stone]);
  return m;
}

/** Share of the sun that walls and ribs take away, from the grid itself: a walk towards the sun. */
function shadeOf(g: Grid, m: Mountain, i: number, j: number, from: readonly [number, number, number]): number {
  const k = (i * g.cols + j) * 3;
  const [x, z, y] = [g.pos[k]!, g.pos[k + 1]!, -g.pos[k + 2]!];
  const flat = Math.hypot(from[0], from[1]);
  let dark = 0;
  let row = i;
  for (const s of [3, 6, 10, 15, 22, 31, 43, 58]) {
    const [qx, qy] = [x + (from[0] / flat) * s, y + (from[1] / flat) * s];
    while (row < g.xs.length - 2 && g.xs[row + 1]! < qx) row++;
    let c = Math.min(j, g.cols - 2);
    while (c < g.cols - 2 && -g.pos[(row * g.cols + c + 1) * 3 + 2]! < qy) c++;
    const [y0, y1] = [-g.pos[(row * g.cols + c) * 3 + 2]!, -g.pos[(row * g.cols + c + 1) * 3 + 2]!];
    const ground = mix(g.pos[(row * g.cols + c) * 3 + 1]!, g.pos[(row * g.cols + c + 1) * 3 + 1]!, clamp((qy - y0) / Math.max(0.01, y1 - y0), 0, 1));
    dark = Math.max(dark, smooth(0, 1.2 + s * 0.12, ground - z - (s * from[2]) / flat));
  }
  void m;
  return dark;
}

/** The surface between two rows as one mesh. */
export function groundPiece(m: Mountain, g: Grid, from: number, to: number, material: MeshLambertMaterial): Mesh {
  const rows = to - from + 1;
  const n = rows * g.cols;
  const colour = new Float32Array(n * 3);
  const kind = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const index: number[] = [];
  const theme = THEMES[m.def.theme];
  const snow = new Color(theme.ground);
  const hollow = new Color(theme.hollow);
  const c = new Color();
  for (let r = 0; r < rows; r++) {
    const i = from + r;
    const x = g.xs[i]!;
    const mid = m.centre(x);
    const sun = lightAt(m.def.light, x).from;
    for (let j = 0; j < g.cols; j++) {
      const k = r * g.cols + j;
      const o = (i * g.cols + j) * 3;
      const y = -g.pos[o + 2]!;
      const z = g.pos[o + 1]!;
      const nz = g.nor[o + 1]!;
      const h = (a: number, b: number) => g.pos[(clamp(a, 0, g.xs.length - 1) * g.cols + clamp(b, 0, g.cols - 1)) * 3 + 1]!;
      // Lower than its neighbours: less sky, bluer.
      const deep = clamp(((h(i - 2, j) + h(i + 2, j)) / 2 - z) * 0.5 + ((h(i, j - 1) + h(i, j + 1)) / 2 - z) * 0.55, -0.4, 1);
      const dark = shadeOf(g, m, i, j, sun);
      // Rollers are told by light crests and dark hollows, however flat the light is.
      const crest = Math.abs(y - mid) < m.half(x, y - mid) ? m.crest(x) : undefined;
      c.copy(snow).lerp(hollow, clamp(deep * 0.55 + dark * 0.5, 0, 0.72));
      if (crest !== undefined) c.multiplyScalar(0.62 + 0.46 * crest);
      colour.set([c.r, c.g, c.b], k * 3);
      const s = m.snow(x, y);
      kind.set([s.piste, s.ice, 1 - smooth(0.5, 0.74, nz)], k * 3);
      uv.set([x, y - mid], k * 2);
      if (r < rows - 1 && j < g.cols - 1) index.push(k, k + g.cols, k + g.cols + 1, k, k + g.cols + 1, k + 1);
    }
  }
  const b = new BufferGeometry();
  b.setAttribute('position', new BufferAttribute(g.pos.slice(from * g.cols * 3, (to + 1) * g.cols * 3), 3));
  b.setAttribute('normal', new BufferAttribute(g.nor.slice(from * g.cols * 3, (to + 1) * g.cols * 3), 3));
  b.setAttribute('color', new BufferAttribute(colour, 3));
  b.setAttribute('kind', new BufferAttribute(kind, 3));
  b.setAttribute('uv', new BufferAttribute(uv, 2));
  b.setIndex(index);
  const mesh = new Mesh(b, material);
  mesh.receiveShadow = true;
  return mesh;
}

/** Long soft shadows of trees and rocks, laid on the snow. They show slope and distance in every graphics level. */
export function shadowGeometry(m: Mountain, solids: readonly Solid[], surface: (x: number, y: number) => number): BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const disc = (s: Solid): void => {
    const from = lightAt(m.def.light, s.a[0]).from;
    const high = Math.min(14, s.a[2] - surface(s.a[0], s.a[1]));
    const [cx, cy] = [s.a[0] - (from[0] / from[2]) * high, s.a[1] - (from[1] / from[2]) * high];
    const first = pos.length / 3;
    pos.push(cx, surface(cx, cy) + 0.1, -cy);
    uv.push(0, 0);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const r = s.ra * (0.9 + 0.2 * (i % 2));
      const [px, py] = [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
      pos.push(px, surface(px, py) + 0.1, -py);
      uv.push(1, 1);
      index.push(first, first + 1 + i, first + 1 + ((i + 1) % 10));
    }
  };
  for (const s of solids) {
    if (s.kind === 'bridge') continue;
    if (s.kind === 'crown') {
      // The shadow of a crown lies where its height throws it.
      disc(s);
      continue;
    }
    const [x, y] = [s.a[0], s.a[1]];
    const from = lightAt(m.def.light, x).from;
    const flat = Math.hypot(from[0], from[1]);
    const [dx, dy] = [-from[0] / flat, -from[1] / flat];
    const tree = s.kind === 'tree';
    const wide = tree ? s.ra * 1.5 : s.ra * 1.25;
    const long = Math.min(tree ? 13 : s.kind === 'crag' ? 20 : s.ra * 4, ((s.b[2] - m.height(x, y) + (tree ? 0 : s.rb)) * flat) / from[2]);
    const n = tree ? 5 : 6;
    const first = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const w = tree ? wide * (1 - t * 0.85) : mix(wide, s.rb * 1.2, t);
      for (const side of [-1, 1]) {
        const px = x + dx * (t * long - wide * 0.9) - dy * w * side;
        const py = y + dy * (t * long - wide * 0.9) + dx * w * side;
        pos.push(px, surface(px, py) + 0.09, -py);
        uv.push(t, (side + 1) / 2);
      }
      if (i < n) index.push(first + i * 2, first + i * 2 + 1, first + i * 2 + 2, first + i * 2 + 1, first + i * 2 + 3, first + i * 2 + 2);
    }
  }
  const b = new BufferGeometry();
  b.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  b.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  b.setIndex(index);
  return b;
}
