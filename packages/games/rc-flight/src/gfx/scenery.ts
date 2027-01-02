/** A place from its data: ground, water, solids as drawn things, grass, the pilot and the wind sock. */
import { BoxGeometry, BufferGeometry, Color, ExtrudeGeometry, Float32BufferAttribute, Matrix4, Shape, Vector3 } from 'three';
import { lightAt, SQUARE, underRock } from '../rock';
import { acrossOf, type Bar } from '../solids';
import { clamp, length, type Vec3 } from '../math';
import { borderOf, floorAt, pilotAt, type PlaceDef, type Strip, type Thing } from '../place';
import type { Batch} from '@wp/scene3d/batch';
import { ball, bar, clump, drum, hull, softBox, spike } from '@wp/scene3d/batch';
import { hash, noise } from '@wp/scene3d/textures';

const mix = (a: number, b: number, t: number): number => {
  let c = 0;
  for (const s of [16, 8, 0]) c |= Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s;
  return c;
};

/** The ground is drawn finely up to here from the middle, m. */
const FINE = 116;
/** Ground as a grid of triangles, coloured by height, slope and chance; it reaches far beyond the flying area. */
export function addGround(b: Batch, place: PlaceDef, rich: boolean): void {
  // Level ground needs few triangles.
  const level = Array.from({ length: 80 }, (_, k) => place.ground(((k * 37) % 400) - 200, ((k * 53) % 320) - 160)).every((z, _k, all) => z === all[0]);
  const step = (rich ? 2 : 3.2) * (level ? 3 : 1);
  const [X, Y] = [place.half[0] + 150, place.half[1] + 150];
  // Fine in the middle, where most is flown, coarser towards the edge and the horizon.
  const lines = (half: number, inner: number): number[] => {
    const out: number[] = [];
    for (let v = 0; v < half; v += v < Math.min(inner, FINE) ? step : v < inner ? step * (rich ? 2 : 2.5) : step * (rich ? 4 : 6)) out.push(v);
    out.push(half);
    return [...out.slice(1).reverse().map((v) => -v), ...out];
  };
  // Where a whole band across the place is level, lines farther apart show the same.
  const fewer = (all: number[], height: (v: number, k: number) => number): number[] => {
    const profile = (v: number): number[] => Array.from({ length: 60 }, (_, k) => height(v, k / 59));
    const flat = all.map((v) => profile(v)).map((p, i, list) => list.slice(Math.max(0, i - 1), i + 2).every((q) => q.every((z) => z === p[0])));
    const out: number[] = [];
    all.forEach((v, i) => {
      if (!flat[i] || i + 1 === all.length || !out.length || all[i + 1]! - out[out.length - 1]! > 3.1 * step) out.push(v);
    });
    return out;
  };
  const xs = fewer(lines(X, place.half[0]), (x, t) => place.ground(x, (t * 2 - 1) * Y));
  const ys = fewer(lines(Y, place.half[1]), (y, t) => place.ground((t * 2 - 1) * X, y));
  const h = xs.map((x) => ys.map((y) => place.ground(x, y)));
  const pos: number[] = [];
  for (let i = 0; i + 1 < xs.length; i++)
    for (let j = 0; j + 1 < ys.length; j++) {
      const [x0, x1, y0, y1] = [xs[i]!, xs[i + 1]!, ys[j]!, ys[j + 1]!];
      const [a, c, d, e] = [h[i]![j]!, h[i + 1]![j]!, h[i]![j + 1]!, h[i + 1]![j + 1]!];
      // The bottom of the open sea is out of sight.
      if (place.sea && Math.max(a, c, d, e) < place.water - 3) continue;
      // Under a hill its caves have a floor of their own.
      if (place.rock && [[x0, y0], [x1, y0], [x0, y1], [x1, y1], [(x0 + x1) / 2, (y0 + y1) / 2]].every(([x, y]) => underRock(place.rock!, [x!, y!, place.ground(x!, y!)]))) continue;
      pos.push(x0, a, -y0, x1, c, -y0, x0, d, -y1, x0, d, -y1, x1, c, -y0, x1, e, -y1);
    }
  b.tris(pos, place.snow ? 'plaster' : 'grass', 0xffffff);
}

/** Colour of the ground: dry at the water, meadows in patches that run into each other, earth on steep slopes. */
export function groundColour(place: PlaceDef, x: number, y: number, z: number, steep: number): number {
  const n = noise(x / 200 + 0.5, y / 200 + 0.5, 9, 9, 21) * 0.65 + noise(x / 200 + 0.5, y / 200 + 0.5, 31, 31, 23) * 0.35;
  if (place.snow) return mix(mix(0xf6f9fc, 0xdde8f2, clamp(n * 1.8 - 0.5, 0, 1)), place.stone ?? 0x8d8a84, clamp((steep - 0.75) * 2.5, 0, 0.9));
  const meadow = mix(mix(0x5f8a3c, 0x7fa34a, clamp(n * 2 - 0.4, 0, 1)), 0xa9b45c, clamp(n * 3 - 1.7, 0, 1));
  const rough = noise(x / 60 + 0.5, z / 60 + 0.5, 13, 17, 25);
  const earthy = mix(meadow, place.stone ? mix(place.stone, 0x84765c, clamp(rough * 1.6 - 0.45, 0, 0.75)) : 0x9a8a68, Math.max(clamp((steep - 0.8) * 2.5, 0, place.stone ? 1 : 0.8), (place.bare?.(x, y) ?? 0) * 0.92));
  return mix(0xd2c194, earthy, clamp((z - place.water - 0.35 - n * 0.4) / 0.9, 0, 1));
}

/** A hill with its caves: roof and floor of the caves in the squares one hits, the hill's top coarser where nothing is near its surface.
 * `part`: only what lies in the dark, or only what lies in the sun. */
export function addRock(b: Batch, place: PlaceDef, part?: 'cave' | 'top'): void {
  const r = place.rock;
  if (!r) return;
  const [nx, ny] = r.size;
  const at = (i: number, j: number): readonly [number, number] => [r.from[0] + i * SQUARE, r.from[1] + j * SQUARE];
  const [u, o] = [(i: number, j: number) => r.under[j * nx + i]!, (i: number, j: number) => r.over[j * nx + i]!];
  const [roof, floor, top]: [number[], number[], number[]] = [[], [], []];
  /** One square as two triangles, cut off where the cave comes out into the open: there its roof meets the top of the hill. */
  const quad = (out: number[], i: number, j: number, n: number, z: (i: number, j: number) => number, up: boolean) => {
    const c = (a: number, b: number): readonly [number, number, number, number] => {
      const [x, y] = at(a, b);
      return [x, z(a, b), -y, o(a, b) - u(a, b)];
    };
    const [p, q, s, t] = [c(i, j), c(i + n, j), c(i, j + n), c(i + n, j + n)];
    for (const tri of [[p, q, s], [s, q, t]]) {
      const kept: (readonly number[])[] = [];
      tri.forEach((v, k) => {
        const w = tri[(k + 1) % 3]!;
        if (v[3] >= 0) kept.push(v);
        if (v[3] >= 0 !== w[3] >= 0) kept.push(v.map((e, m) => e + ((w[m]! - e) * v[3]) / (v[3] - w[3])));
      });
      for (let k = 1; k + 1 < kept.length; k++) for (const v of up ? [kept[0]!, kept[k]!, kept[k + 1]!] : [kept[0]!, kept[k + 1]!, kept[k]!]) out.push(v[0]!, v[1]!, v[2]!);
    }
  };
  for (let j = 0; j + 1 < ny; j++)
    for (let i = 0; i + 1 < nx; i++) {
      if ([u(i, j), u(i + 1, j), u(i, j + 1), u(i + 1, j + 1)].every((v) => v <= 0)) continue;
      quad(roof, i, j, 1, (a, b) => u(a, b) || -0.3, false);
      quad(floor, i, j, 1, (a, b) => place.ground(...at(a, b)) + 0.03, true);
    }
  const block = 3;
  const kinds = new Map<number, 'none' | 'coarse' | 'fine'>();
  const kindOf = (i: number, j: number): 'none' | 'coarse' | 'fine' => {
    const key = j * nx + i;
    let kind = kinds.get(key);
    if (!kind) {
      kind = 'none';
      if (i >= 0 && j >= 0 && i + block < nx && j + block < ny) {
        const all = Array.from({ length: (block + 1) ** 2 }, (_, k) => [i + (k % (block + 1)), j + Math.floor(k / (block + 1))] as const);
        if (all.some(([a, c]) => o(a, c) > 0.05)) kind = all.every(([a, c]) => o(a, c) - u(a, c) > 9 || u(a, c) <= 0) ? 'coarse' : 'fine';
      }
      kinds.set(key, kind);
    }
    return kind;
  };
  const height = (a: number, c: number): number => Math.max(-0.3, o(a, c) || -0.3);
  for (let j = 0; j + block < ny; j += block)
    for (let i = 0; i + block < nx; i += block) {
      const kind = kindOf(i, j);
      if (kind === 'none') continue;
      if (kind === 'coarse') {
        quad(top, i, j, block, height, true);
        continue;
      }
      // Beside a coarse square straight from corner to corner, so that they meet without a gap.
      const hill = (a: number, c: number): number => {
        const [s, t] = [(a - i) / block, (c - j) / block];
        if (s % 1 && !(t % 1) && kindOf(i, t ? j + block : j - block) === 'coarse') return height(i, c) * (1 - s) + height(i + block, c) * s;
        if (t % 1 && !(s % 1) && kindOf(s ? i + block : i - block, j) === 'coarse') return height(a, j) * (1 - t) + height(a, j + block) * t;
        return height(a, c);
      };
      for (let a = 0; a < block; a++) for (let c = 0; c < block; c++) quad(top, i + a, j + c, 1, hill, true);
    }
  const speckle = (x: number, y: number, z: number): number => 0.86 + 0.28 * noise(x / 40 + 0.5, (z + y) / 40 + 0.5, 11, 13, 31);
  if (part !== 'top') {
    b.tris(roof, 'plaster', 0xcbb99a, speckle);
    b.tris(floor, 'plaster', 0xb3a58c, speckle);
  }
  if (part !== 'cave') b.tris(top, 'grass', 0x87a552, speckle);
}
/** Does it lie in a cave? What stands on the hill reaches a little into its ground: that is not one. */
const inCave = (place: PlaceDef, x: number, y: number, z: number): boolean => place.rock !== undefined && underRock(place.rock, [x, y, z + 0.6]);
/** Under the rock only lamps and the daylight at its mouths light what stands there: worked into the colours once. */
export function dim(g: BufferGeometry, place: PlaceDef): void {
  if (!place.rock) return;
  const [pos, col] = [g.getAttribute('position'), g.getAttribute('color')];
  for (let i = 0; i < pos.count; i++) {
    const p: Vec3 = [pos.getX(i), -pos.getZ(i), pos.getY(i)];
    if (!inCave(place, ...p)) continue;
    const l = lightAt(place.lamps ?? [], p);
    col.setXYZ(i, col.getX(i) * l[0], col.getY(i) * l[1], col.getZ(i) * l[2]);
  }
}

/** Puts the triangles under the rock behind all others and tells how many corners come before them: the sun lights only those. */
export function sortSunlit(g: BufferGeometry, place: PlaceDef): number {
  const pos = g.getAttribute('position');
  if (!place.rock) return pos.count;
  const [out, dark]: [number[], number[]] = [[], []];
  for (let i = 0; i < pos.count; i += 3) {
    const mid = (of: (k: number) => number): number => (of(i) + of(i + 1) + of(i + 2)) / 3;
    (inCave(place, mid((k) => pos.getX(k)), -mid((k) => pos.getZ(k)), mid((k) => pos.getY(k))) ? dark : out).push(i, i + 1, i + 2);
  }
  const order = [...out, ...dark];
  for (const a of Object.values(g.attributes)) {
    const from = a.array.slice();
    order.forEach((k, i) => {
      for (let c = 0; c < a.itemSize; c++) a.array[i * a.itemSize + c] = from[k * a.itemSize + c]!;
    });
  }
  return out.length;
}

/** Smooth normals and colours across the ground's triangles, from the ground function itself. */
export function smoothGround(g: BufferGeometry, place: PlaceDef): void {
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  const col = g.getAttribute('color');
  const tint = new Color();
  const e = 1;
  for (let i = 0; i < pos.count; i++) {
    const [x, y] = [pos.getX(i), -pos.getZ(i)];
    const dx = (place.ground(x + e, y) - place.ground(x - e, y)) / (2 * e);
    const dy = (place.ground(x, y + e) - place.ground(x, y - e)) / (2 * e);
    const n = Math.sqrt(dx * dx + dy * dy + 1);
    nor.setXYZ(i, -dx / n, 1 / n, dy / n);
    tint.set(groundColour(place, x, y, pos.getY(i), Math.sqrt(dx * dx + dy * dy)));
    // `col` holds what evens out the texture; white was put in.
    const lift = col.getX(i);
    col.setXYZ(i, tint.r * lift, tint.g * lift, tint.b * lift);
  }
}

/** A palm's crown: long leaves that rise from the middle and hang over at their ends, each folded along its rib. */
function addFronds(b: Batch, [x, y, z]: Vec3, r: number, colour: number, seed: number, rich: boolean): void {
  const [n, joints] = rich ? [17, 5] : [10, 3];
  const [light, dark]: [number[], number[]] = [[], []];
  for (let i = 0; i < n; i++) {
    const a = ((i + hash(seed, i, 1) * 0.6) / n) * 2 * Math.PI * (i % 3 ? 1 : 2.4);
    // Every third one is young and stands steeper.
    const [far, up] = i % 3 ? [1.3, 0.75 + hash(seed, i, 2) * 0.4] : [0.85, 1.5];
    const [c, m] = [Math.cos(a), Math.sin(a)];
    const at = (t: number, side: number): [number, number, number] => {
      const out = r * far * t;
      const wide = r * 0.21 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) * side;
      const high = r * (up * t - (up + 0.45) * t * t) - Math.abs(wide) * 0.55;
      return [x + c * out - m * wide, z + high, -(y + m * out + c * wide)];
    };
    for (let j = 0; j < joints; j++) {
      const [s, e] = [j / joints, (j + 1) / joints];
      for (const side of [1, -1]) (side > 0 ? light : dark).push(...at(s, 0), ...at(e, 0), ...at(e, side), ...at(s, 0), ...at(e, side), ...at(s, side));
    }
  }
  const shade = (_x: number, high: number) => 0.78 + 0.34 * clamp((high - z) / r + 0.5, 0, 1);
  b.tris(light, 'plain', colour, shade);
  b.tris(dark, 'plain', mix(colour, 0x23402a, 0.28), shade);
}

/** Limestone that has grown drop by drop: thick and thin by turns, never quite straight. What hangs tapers, a pillar widens at both ends. */
function addDrip(b: Batch, s: Bar, t: Thing, seed: number, rich: boolean): void {
  const [foot, end] = [new Vector3(s.a[0], s.a[2], -s.a[1]), new Vector3(s.b[0], s.b[2], -s.b[1])];
  const way = end.clone().sub(foot);
  const kind = t.draw === 'pillar' ? 'pillar' : 'hangs';
  // Of what hangs only the thick upper part is solid.
  const long = kind === 'hangs' ? way.length() / 0.62 : way.length();
  way.normalize();
  const side = new Vector3(0, 0, 1).cross(way).normalize();
  const over = way.clone().cross(side);
  const [n, sides] = rich ? [14, 11] : kind === 'hangs' ? [4, 5] : [6, 6];
  const bulge = Array.from({ length: n + 1 }, (_, i) => 2 * hash(seed, i, 21) - 1);
  const wide = (u: number): number => {
    if (kind === 'hangs') return (s.r / 0.62) * (0.12 + 0.88 * (1 - u) ** 1.6);
    const flare = (v: number) => 1.25 * Math.max(0, 1 - v / 0.2) ** 2;
    return s.r * (0.95 + 1.3 * flare(u) + 1.3 * flare(1 - u));
  };
  const pos: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const r = wide(u) * (1 + (kind === 'pillar' ? 0.06 : 0.09) * bulge[i]!);
    const [bx, by] = [Math.sin(u * 3 + seed) - Math.sin(seed), Math.cos(u * 2.6 + seed * 1.7) - Math.cos(seed * 1.7)].map((v) => v * s.r * 0.16);
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * 2 * Math.PI;
      const q = r * (1 + 0.09 * Math.sin(2 * a + seed) + 0.06 * Math.sin(3 * a + seed * 2 + u * 4));
      const p = foot.clone().addScaledVector(way, u * long).addScaledVector(side, Math.cos(a) * q + bx!).addScaledVector(over, Math.sin(a) * q + by!);
      pos.push(p.x, p.y, p.z);
      if (i === n) continue;
      const [e, f] = [i * sides + j, i * sides + ((j + 1) % sides)];
      index.push(e, f, e + sides, f, f + sides, e + sides);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  // Its bands a little lighter and darker: grooves stay in the shade.
  b.add(g, t.look, t.colour, {}, (_x, y) => 0.88 + 0.14 * bulge[Math.round(clamp((y - foot.y) / (way.y * long), 0, 1) * n)]!);
}
/** A stone that has grown from the floor: uneven tiers with sharp hanging rims, ribs all round, narrower towards the top, which is broken off slanting with a hollow in it. */
function addStump(b: Batch, s: Bar, t: Thing, seed: number, rich: boolean): void {
  const [foot, end] = [new Vector3(s.a[0], s.a[2], -s.a[1]), new Vector3(s.b[0], s.b[2], -s.b[1])];
  const long = end.y + s.r * 0.7 - foot.y;
  const wide = s.r / 0.67;
  const sides = rich ? 12 : 6;
  const tiers = clamp(Math.round(long / (wide * (rich ? 1.3 : 1.6))), 2, rich ? 5 : 3);
  const rib = Array.from({ length: sides }, (_, j) => 1 + 0.36 * (hash(seed, j, 41) - 0.5));
  // Two rings a tier: drawn in below, its rim above; every tier has a width of its own.
  const rings: { u: number; r: number; k: number }[] = [];
  for (let k = 0, u = 0; k < tiers; k++) {
    const next = k + 1 === tiers ? 1 : (k + 1 + 0.8 * (hash(seed, k, 42) - 0.5)) / tiers;
    const own = wide * (1.08 - 0.5 * ((u + next) / 2)) * (1 + 0.34 * (hash(seed, k, 43) - 0.5));
    rings.push({ u, r: own * (k ? 0.95 : 1.12), k }, { u: u + (next - u) * 0.72, r: own * 1.04, k });
    u = next;
  }
  rings.push({ u: 1, r: wide * 0.5, k: tiers });
  const slant = hash(seed, 1, 44) * 6.28;
  const corner = (i: number, j: number): Vector3 => {
    const { u, r, k } = rings[i]!;
    const a = ((j + 0.5 * hash(seed, j, 45)) / sides) * 2 * Math.PI;
    const q = r * rib[j]! * (1 + 0.2 * (hash(seed + k, j, 46) - 0.5));
    // Rims hang unevenly; the top is broken off, some with two points.
    const drop = i === rings.length - 1 ? wide * (0.45 * Math.cos(a - slant) + (seed % 2 ? 0.34 : 0.14) * Math.cos(2 * a + seed)) : i % 2 ? -wide * 0.3 * hash(seed + k, j, 47) : 0;
    const at = foot.clone().lerp(end, u);
    return new Vector3(at.x + Math.cos(a) * q, foot.y + u * long + drop, at.z - Math.sin(a) * q);
  };
  const flat: number[] = [];
  const put = (...all: Vector3[]) => void all.forEach((v) => flat.push(v.x, v.y, v.z));
  for (let i = 0; i + 1 < rings.length; i++)
    for (let j = 0; j < sides; j++) {
      const [p, q, u, v] = [corner(i, j), corner(i, (j + 1) % sides), corner(i + 1, j), corner(i + 1, (j + 1) % sides)];
      put(p, q, u, q, v, u);
    }
  const hollow = new Vector3(end.x, foot.y + long - wide * 0.3, end.z);
  for (let j = 0; j < sides; j++) put(corner(rings.length - 1, j), corner(rings.length - 1, (j + 1) % sides), hollow);
  // Water has left darker streaks down some of its ribs.
  b.tris(flat, t.look, t.colour, (x, y, z) => {
    const u = clamp((y - foot.y) / long, 0, 1);
    const a = Math.atan2(-(z - foot.z - (end.z - foot.z) * u), x - foot.x - (end.x - foot.x) * u);
    const j = ((Math.round((a / (2 * Math.PI)) * sides - 0.25) % sides) + sides) % sides;
    return (hash(seed, j, 48) < 0.3 ? 0.66 : 0.9) + 0.14 * hash(seed + j, Math.round(u * tiers * 2), 49);
  });
}
/** A crystal: six flat sides of unequal width, each in its own light, milky at its foot and clear at its slanting point; some have lost it. */
function addCrystal(b: Batch, s: Bar, t: Thing, seed: number): void {
  const [foot, end] = [new Vector3(s.a[0], s.a[2], -s.a[1]), new Vector3(s.b[0], s.b[2], -s.b[1])];
  const way = end.clone().sub(foot);
  const long = way.length();
  way.divideScalar(long);
  const side = new Vector3(0, 0, 1).cross(way).normalize();
  const over = way.clone().cross(side);
  const any = (k: number, of: number) => hash(seed, k, of);
  const flat = 0.68 + 0.32 * any(0, 32);
  const corner = (from: Vector3, k: number, r: number, up: number): Vector3 => {
    const a = ((k + 0.55 * (any(k % 6, 33) - 0.5)) / 6) * 2 * Math.PI + seed;
    return from.clone().addScaledVector(side, Math.cos(a) * r).addScaledVector(over, Math.sin(a) * r * flat).addScaledVector(way, up);
  };
  const broken = any(1, 34) < 0.12;
  // Its point lies beside its middle, its sides end at different heights.
  const tip = end.clone().addScaledVector(way, s.r * (broken ? 0.1 : 0.7 + 1.1 * any(2, 35))).addScaledVector(side, s.r * 0.7 * (any(3, 36) - 0.5)).addScaledVector(over, s.r * 0.5 * (any(4, 37) - 0.5));
  const top = (k: number) => corner(end, k, s.r, s.r * (broken ? 0.5 : 0.9) * (any(k % 6, 38) - 0.7));
  for (let k = 0; k < 6; k++) {
    const [p, q, u, v] = [corner(foot, k, s.r * 0.9, 0), corner(foot, k + 1, s.r * 0.9, 0), top(k), top(k + 1)];
    const light = 0.62 + 0.38 * any(k, 31);
    const shade = (x: number, y: number, z: number) => light * (0.5 + 0.5 * clamp(((x - foot.x) * way.x + (y - foot.y) * way.y + (z - foot.z) * way.z) / long, 0, 1) ** 0.8);
    b.tris([p, q, u, q, v, u].flatMap((c) => c.toArray()), t.look, t.colour, shade);
    b.tris([u, v, tip].flatMap((c) => c.toArray()), t.look, t.colour, () => Math.min(1, light + 0.12));
  }
}

export function addThings(b: Batch, things: readonly Thing[], rich: boolean): void {
  things.forEach((t, k) => {
    const s = t.solid;
    if (s.kind === 'box') b.add(new BoxGeometry(s.half[0] * 2, s.half[2] * 2, s.half[1] * 2), t.look, t.colour, { at: [s.at[0], s.at[2], -s.at[1]], turn: [0, s.yaw ?? 0, 0] });
    else if (s.kind === 'bar' && t.draw === 'crystal') addCrystal(b, s, t, k);
    else if (s.kind === 'bar' && t.draw === 'stump') addStump(b, s, t, k, rich);
    else if (s.kind === 'bar' && t.draw) addDrip(b, s, t, k, rich);
    else if (s.kind === 'bar') b.add(bar([s.a[0], s.a[2], -s.a[1]], [s.b[0], s.b[2], -s.b[1]], s.r, s.r < 0.1 ? 5 : rich ? 10 : 6), t.look, t.colour);
    else if (s.kind === 'pane') {
      const g = new BoxGeometry(length(s.u) * 2, s.thick * 2, length(s.v) * 2);
      const three = ([x, y, z]: Vec3, by = 1) => new Vector3(x / by, z / by, -y / by);
      const [x, y] = [three(s.u, length(s.u)), three(acrossOf(s))];
      g.applyMatrix4(new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y)));
      b.add(g, t.look, t.colour, { at: [s.at[0], s.at[2], -s.at[1]] });
    } else if (s.kind === 'ball' && t.draw === 'palm') addFronds(b, s.at, s.r, t.colour, k, rich);
    else if (s.kind === 'ball') {
      const at = [s.at[0], s.at[2], -s.at[1]] as const;
      const shade = (_x: number, y: number) => 0.72 + 0.4 * clamp((y - at[1]) / s.r + 0.4, 0, 1);
      if (t.draw === 'fir') b.add(spike(s.r * 1.15, s.r * 2.1, rich ? 12 : Math.max(Math.abs(at[0]), Math.abs(at[2])) > FINE ? 6 : 8), t.look, t.colour, { at: [at[0], at[1] + s.r * 0.1, at[2]] }, shade);
      else if (t.draw === 'rock') b.add(clump(s.r * 1.02, k, rich ? 3 : s.r < 2 ? 1 : 2, 0.16), t.look, t.colour, { at }, shade);
      else if (!t.draw && !t.soft) b.add(s.r < 1.3 ? ball(s.r, rich ? 18 : 10, rich ? 12 : 6) : ball(s.r, rich ? 28 : 14, rich ? 18 : 9), t.look, t.colour, { at });
      else {
        // Far from the middle a crown is one lump, and rounder for it.
        const far = Math.max(Math.abs(at[0]), Math.abs(at[2])) > FINE;
        b.add(clump(s.r * (far ? 0.96 : 0.84), k, rich && !far ? 2 : 1, 0.2), t.look, t.colour, { at }, shade);
        // Smaller lumps make a crown of it.
        for (let i = 0; i < (rich ? (far ? 2 : 5) : far || s.r < 1.2 ? 0 : 3); i++) {
          const a = hash(k, i, 1) * 6.28;
          const r = s.r * (0.42 + hash(k, i, 2) * 0.14);
          const out = s.r - r;
          b.add(clump(r, k + i, rich && !far ? 2 : 1, 0.2), t.look, mix(t.colour, 0xd6d86a, hash(k, i, 4) * 0.22), { at: [at[0] + Math.cos(a) * out * 0.9, at[1] + (hash(k, i, 3) - 0.45) * s.r * 0.9, at[2] + Math.sin(a) * out * 0.9] }, shade);
        }
      }
    } else if (s.kind === 'gable') {
      const [hx, hy, high] = s.half;
      const roof = new Shape();
      roof.moveTo(-hy, 0);
      roof.lineTo(hy, 0);
      roof.lineTo(0, high);
      const g = new ExtrudeGeometry(roof, { depth: hx * 2, bevelEnabled: false });
      g.translate(0, 0, -hx);
      g.rotateY(Math.PI / 2);
      b.add(g, t.look, t.colour, { at: [s.at[0], s.at[2], -s.at[1]], turn: [0, s.yaw ?? 0, 0] });
    } else {
      const [hx, hy, hz] = s.half;
      const [y0, y1, z0, z1] = [s.at[1] - hy, s.at[1] + hy, s.at[2] - hz, s.at[2] + hz];
      // The wall seen along x: outline from the ground up, with the openings cut in from below.
      const wall = new Shape();
      wall.moveTo(y0, z0);
      for (const o of [...s.openings].sort((p, q) => p.y - q.y)) {
        wall.lineTo(o.y - o.r, z0);
        wall.lineTo(o.y - o.r, o.z);
        wall.absarc(o.y, o.z, o.r, Math.PI, 0, true);
        wall.lineTo(o.y + o.r, z0);
      }
      wall.lineTo(y1, z0);
      wall.lineTo(y1, z1);
      wall.lineTo(y0, z1);
      const g = new ExtrudeGeometry(wall, { depth: hx * 2, bevelEnabled: false, curveSegments: rich ? 20 : 12 });
      // Shape x is world y, shape y is height, depth runs along world x.
      g.rotateY(Math.PI / 2);
      g.translate(-hx, 0, s.at[1]);
      // Turned about its middle.
      const put = { at: [s.at[0], 0, -s.at[1]], turn: [0, s.yaw ?? 0, 0] } as const;
      b.add(g, t.look, t.colour, put, (_x, y) => 0.8 + 0.2 * clamp(y / 6, 0, 1));
      // Rings of lighter stones around the openings.
      for (const o of s.openings) {
        const ring = new Shape();
        ring.absarc(o.y, o.z, o.r + 0.55, 0, Math.PI, false);
        ring.lineTo(o.y - o.r, o.z);
        ring.absarc(o.y, o.z, o.r, Math.PI, 0, true);
        const rg = new ExtrudeGeometry(ring, { depth: hx * 2 + 0.16, bevelEnabled: false, curveSegments: rich ? 20 : 12 });
        rg.rotateY(Math.PI / 2);
        rg.translate(-hx - 0.08, 0, s.at[1]);
        b.add(rg, 'concrete', 0xd2c7b0, put);
      }
    }
  });
}

/** To the left at a point of a line, long enough that both pieces meet without a gap. */
function mitre(points: Strip['points'], i: number): readonly [number, number] {
  const left = (k: number): readonly [number, number] => {
    const [[x0, y0], [x1, y1]] = [points[k]!, points[k + 1]!];
    const long = Math.hypot(x1 - x0, y1 - y0);
    return [-(y1 - y0) / long, (x1 - x0) / long];
  };
  const [a, b] = [left(Math.max(0, i - 1)), left(Math.min(points.length - 2, i))];
  const k = 1 + a[0] * b[0] + a[1] * b[1];
  return [(a[0] + b[0]) / k, (a[1] + b[1]) / k];
}

/** Roads, fields and rails: bands that follow the ground a hand above it. */
export function addStrips(b: Batch, place: PlaceDef, rich: boolean): void {
  for (const s of place.strips ?? []) {
    const pos: number[] = [];
    let run = 0;
    const over = rich ? 0.1 : 0.16;
    for (let i = 0; i + 1 < s.points.length; i++) {
      const [[x0, y0], [x1, y1]] = [s.points[i]!, s.points[i + 1]!];
      const long = Math.hypot(x1 - x0, y1 - y0);
      const [m0, m1] = [mitre(s.points, i), mitre(s.points, i + 1)];
      const n = Math.max(1, Math.round(long / (s.dash ?? (s.z === undefined ? 2 : long))));
      // Wide fields in several lanes, so that they lie on uneven ground.
      const lanes = s.z === undefined ? Math.max(1, Math.round(s.width / 3)) : 1;
      for (let k = 0; k < n; k++, run++) {
        if (s.dash && run % 2) continue;
        const [a, c] = [(k / n) * long, ((k + 1) / n) * long];
        for (let j = 0; j < lanes; j++) {
          const corner = (along: number, side: number): [number, number, number] => {
            const t = along / long;
            const [x, y] = [x0 + (x1 - x0) * t + (m0[0] * (1 - t) + m1[0] * t) * side, y0 + (y1 - y0) * t + (m0[1] * (1 - t) + m1[1] * t) * side];
            return [x, (s.z ?? Math.max(place.water, place.ground(x, y))) + (s.z === undefined ? over : 0.03), -y];
          };
          const [l, r] = [-s.width / 2 + ((j + 1) / lanes) * s.width, -s.width / 2 + (j / lanes) * s.width];
          const [p, q, u, v] = [corner(a, r), corner(c, r), corner(a, l), corner(c, l)];
          pos.push(...p, ...q, ...u, ...u, ...q, ...v);
        }
      }
    }
    b.tris(pos, s.look, s.colour);
  }
}

/** Tufts of grass, reeds at the water and flowers: single triangles, more of them where one flies low. */
export function addPlants(b: Batch, place: PlaceDef, rich: boolean): void {
  const n = rich ? 9000 : 2600;
  const kinds: number[][] = [[], [], [], []];
  for (let i = 0; i < n; i++) {
    const near = i % 3 === 0;
    const x = near ? place.pilot[0] + (hash(i, 1, 5) - 0.4) * 80 : (hash(i, 1, 5) - 0.5) * 2 * place.half[0];
    const y = near ? place.pilot[1] + (hash(i, 2, 5) - 0.5) * 36 : (hash(i, 2, 5) - 0.5) * 2 * place.half[1];
    const z = place.ground(x, y);
    if (z < place.water + 0.05 || place.green?.(x, y) === false) continue;
    const reed = z < place.water + 0.9;
    const tall = reed ? 0.9 + hash(i, 3, 5) * 0.7 : 0.14 + hash(i, 3, 5) * 0.22;
    const kind = reed ? 0 : hash(i, 7, 5) > 0.93 ? 3 : i % 2 ? 1 : 2;
    for (let k = 0; k < 3; k++) {
      const a = hash(i, k, 6) * 6.28;
      const w = reed ? 0.05 : 0.045;
      const [ox, oy] = [Math.cos(a) * 0.12, Math.sin(a) * 0.12];
      kinds[kind]!.push(x + ox - w, z - 0.03, -(y + oy), x + ox + w, z - 0.03, -(y + oy), x + ox * 2.2, z + tall * (0.7 + 0.3 * hash(i, k, 8)), -(y + oy * 2.2));
    }
  }
  [0xa9a45c, 0x7ea347, 0x95b355, 0xf0d765].forEach((c, k) => b.tris(kinds[k]!, 'plain', c));
}

/** The edge of the area: a line of posts, each with a balloon and a ring, over water on a buoy. */
export function addBorder(b: Batch, place: PlaceDef, rich: boolean): void {
  borderOf(place).forEach(([x, y], k) => {
    const z = floorAt(place, x, y);
    const high = z + 9;
    b.add(bar([x, z - 0.5, -y], [x, z + 1.4, -y], 0.16, rich ? 6 : 4), 'gloss', 0xf2efe6);
    if (z === place.water) b.add(ball(0.9, rich ? 12 : 6, rich ? 8 : 4), 'gloss', 0xf2efe6, { at: [x, z + 0.15, -y] });
    b.add(bar([x, z + 1.4, -y], [x, high - 1.2, -y], 0.03, 3), 'plain', 0xf2efe6);
    b.add(ball(1.3, rich ? 14 : 8, rich ? 9 : 5), 'gloss', (k >> 1) % 2 ? 0xf2efe6 : 0xe2622c, { at: [x, high, -y], scale: [1, 1.12, 1] });
    b.add(ball(1.36, rich ? 14 : 8, 3), 'gloss', (k >> 1) % 2 ? 0xe2622c : 0xf2efe6, { at: [x, high, -y], scale: [1, 0.3, 1] });
  });
}

/** The pilot with the transmitter, at the edge of the field. Faces the middle of the place. */
export function addPilot(b: Batch, place: PlaceDef): void {
  const [x, y, z] = pilotAt(place);
  b.within({ at: [x, z, -y], turn: [0, Math.atan2(-y, -x), 0] }, () => {
    for (const s of [-1, 1]) {
      b.add(bar([0, 0.08, s * 0.11], [0, 0.82, s * 0.09], 0.075, 10), 'fabric', 0x3d4c66);
      b.add(softBox(0.27, 0.1, 0.11, 0.04), 'rubber', 0x5b4033, { at: [0.05, 0.05, s * 0.11] });
      b.add(bar([0, 1.36, s * 0.22], [0.07, 1.06, s * 0.27], 0.05, 9), 'fabric', 0xd8892f);
      b.add(bar([0.07, 1.06, s * 0.27], [0.3, 1.1, s * 0.1], 0.042, 9), 'fabric', 0xd8892f);
    }
    b.add(hull([{ x: 0.8, lo: -0.12, hi: 0.12, half: 0.17 }, { x: 1.15, lo: -0.14, hi: 0.13, half: 0.2 }, { x: 1.44, lo: -0.1, hi: 0.1, half: 0.2 }, { x: 1.5, lo: -0.05, hi: 0.05, half: 0.08 }], 16), 'fabric', 0xd8892f, { turn: [0, 0, Math.PI / 2] });
    b.add(ball(0.115, 16, 12), 'plaster', 0xc98f6b, { at: [0.01, 1.64, 0] });
    b.add(hull([{ x: 1.66, lo: -0.125, hi: 0.125, half: 0.125, p: 2 }, { x: 1.74, lo: -0.11, hi: 0.11, half: 0.11, p: 2 }, { x: 1.78, lo: -0.04, hi: 0.04, half: 0.04, p: 2 }], 16), 'fabric', 0x2d5f73, { turn: [0, 0, Math.PI / 2] });
    b.add(softBox(0.14, 0.014, 0.17, 0.006), 'fabric', 0x2d5f73, { at: [0.16, 1.675, 0] });
    b.add(softBox(0.12, 0.05, 0.24, 0.015), 'rubber', 0x24262b, { at: [0.36, 1.12, 0], turn: [0, 0, 0.4] });
    b.add(bar([0.4, 1.14, 0], [0.46, 1.36, 0], 0.005), 'metal', 0xc9ced3);
  });
  // A bench with a second model's box, the pole of the wind sock.
  const [bx, by] = [x - 3, y - 4];
  b.within({ at: [bx, floorAt(place, bx, by, z + 1), -by] }, () => {
    b.add(softBox(1.8, 0.06, 0.7, 0.02), 'wood', 0xa97d4f, { at: [0, 0.75, 0] });
    for (const [u, v] of [[-0.8, -0.25], [0.8, -0.25], [-0.8, 0.25], [0.8, 0.25]] as const) b.add(bar([u, 0, v], [u, 0.74, v], 0.03), 'wood', 0x8a6340);
    b.add(softBox(0.45, 0.26, 0.3, 0.02), 'plywood', 0xd8b47c, { at: [0.45, 0.91, 0] });
    b.add(drum(0.05, 0.16, 12), 'metal', 0xb24b3a, { at: [-0.4, 0.86, 0.1] });
  });
  const [sx, sy] = sockAt(place);
  const foot = floorAt(place, sx, sy, z + 1);
  b.add(bar([sx, foot, -sy], [sx, foot + 4, -sy], 0.04), 'gloss', 0xf2efe6);
}
export const sockAt = (place: PlaceDef): readonly [number, number] => place.sock ?? [place.pilot[0] - 2, place.pilot[1] + 9];
