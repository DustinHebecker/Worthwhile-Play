/** What stands on the mountain, drawn from the same solids the figure can hit, and what only decorates. World → three (x, z, −y). */
import { BoxGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, TorusGeometry } from 'three';
import { ball, bar, softBox, spike, type Batch } from '@wp/scene3d/batch';
import { hash } from '@wp/scene3d/textures';
import { mix, type Vec3 } from '../math';
import type { Mountain, Solid } from '../mountain';

export type P3 = readonly [number, number, number];
export const three = (p: Vec3): P3 => [p[0], p[2], -p[1]];
const SNOW = 0xf2f6fd;
const cone = (r: number, high: number, sides: number) => new ConeGeometry(r, high, sides, 1, true);

/** One storey of branches: snow lies on its back, the tips hang out below it in a ragged edge. */
function storey(b: Batch, at: P3, r: number, high: number, sides: number, green: number, seed: number, under: boolean): void {
  const snow: number[] = [];
  const twigs: number[] = [];
  const [x, y, z] = at;
  const ring = (i: number, share: number, down: number, wild: number): P3 => {
    const k = ((i % (sides * 2)) + sides * 2) % (sides * 2);
    const a = (k / (sides * 2)) * Math.PI * 2 + seed;
    const w = r * share * (1 + (hash(k, seed * 100, 3) - 0.5) * wild);
    return [x + Math.cos(a) * w, y + high * down, z - Math.sin(a) * w];
  };
  const top: P3 = [x, y + high, z];
  const back = (i: number) => ring(i, i % 2 ? 0.6 : 0.76, i % 2 ? 0.36 : 0.2, 0.2);
  const tip = (i: number) => ring(i, i % 2 ? 0.84 : 1.08, i % 2 ? 0.08 : -0.1, 0.16);
  for (let i = 0; i < sides * 2; i++) {
    snow.push(...top, ...back(i), ...back(i + 1));
    twigs.push(...back(i), ...tip(i), ...tip(i + 1), ...back(i), ...tip(i + 1), ...back(i + 1));
    if (under && i % 2 === 0) twigs.push(x, y + high * 0.2, z, ...tip(i + 2), ...tip(i));
  }
  b.tris(snow, 'plain', SNOW);
  b.tris(twigs, 'plain', green, (px, _y, pz) => 0.75 + 0.3 * Math.min(1, Math.hypot(px - x, pz - z) / r));
}
function tree(b: Batch, s: Solid, rich: boolean): void {
  const [x, y, z] = three(s.a);
  const foot = y - 0.6;
  const high = s.b[2] - s.a[2] + 0.6;
  const wide = s.ra * 1.55;
  const green = [0x3d6b58, 0x4a7a5e, 0x37656a, 0x557f58][Math.floor(s.vary * 4) % 4]!;
  b.add(new CylinderGeometry(0.15, 0.24, 1.5, 6, 1, true), 'wood', 0x7a5c46, { at: [x, foot + 0.5, z] });
  const n = rich ? 5 : 3;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const tall = (high / n) * (i === n - 1 ? 1.35 : 1.6);
    storey(b, [x, foot + 0.7 + t * (high - 0.9), z], wide * (1 - t) ** 0.8 + 0.1, tall, rich ? 6 : 5, green, s.vary * 6 + i * 1.3, rich);
  }
}
/** A faceted boulder: straight edges, snow on top. */
function rock(b: Batch, s: Solid): void {
  const [x, y, z] = three([mix(s.a[0], s.b[0], 0.5), s.a[1], mix(s.a[2], s.b[2], 0.4)]);
  const r = s.ra;
  b.add(new IcosahedronGeometry(r, 1), 'concrete', 0x6d7080, { at: [x, y, z], turn: [s.vary * 3, s.vary * 9, 0], scale: [1.12, 1, 0.98] });
  b.add(new IcosahedronGeometry(r * 0.9, 1), 'plain', SNOW, { at: [x, y + r * 0.42, z], turn: [0, s.vary * 7, 0], scale: [1.05, 0.72, 1] });
}
/** A tooth of rock: an uneven pyramid with ledges of snow and a shoulder on either side. */
function crag(b: Batch, s: Solid): void {
  const [x, y, z] = three(s.a);
  const top = three(s.b);
  const high = top[1] - y;
  const sides = 7;
  const corner = (i: number, share: number): P3 => {
    const k = i % sides;
    const wild = 0.82 + 0.36 * hash(k, Math.round(s.vary * 999), 7) - 0.1 * hash(k, Math.round(share * 10), 9);
    const a = (k / sides) * Math.PI * 2 + s.vary * 6 + share * 0.5;
    // Wide at the foot, then steep, then sharp.
    const r = s.ra * wild * (1 - share) ** 0.85;
    const mid = [mix(x, top[0], share), mix(z, top[2], share)] as const;
    const drop = share > 0 && share < 1 ? (hash(k, Math.round(share * 10), 5) - 0.5) * high * 0.16 : 0;
    return [mid[0] + Math.cos(a) * r, y + high * share + drop, mid[1] - Math.sin(a) * r];
  };
  const levels = [0, 0.3, 0.58, 0.8] as const;
  const stone: number[][] = [[], []];
  const snow: number[] = [];
  for (let i = 0; i < sides; i++) {
    for (let l = 0; l < levels.length; l++) {
      const [p, q] = [corner(i, levels[l]!), corner(i + 1, levels[l]!)];
      const out = stone[(i + l) % 2]!;
      if (l === levels.length - 1) {
        snow.push(...p, ...q, ...top);
        continue;
      }
      const [r, t] = [corner(i, levels[l + 1]!), corner(i + 1, levels[l + 1]!)];
      out.push(...p, ...q, ...t, ...p, ...t, ...r);
      // Snow lies on the ledge above.
      if (hash(i, l, 11) > 0.35) {
        const lift = (c: P3, k: number): P3 => [mix(top[0], c[0], k), c[1] + high * 0.02 + (1.12 - k) * high * 0.12, mix(top[2], c[2], k)];
        const [r1, t1, r0, t0] = [lift(r, 1.12), lift(t, 1.12), lift(r, 0.8), lift(t, 0.8)];
        snow.push(...r1, ...t1, ...t0, ...r1, ...t0, ...r0);
      }
    }
  }
  b.tris(stone[0]!, 'concrete', 0x8a8494);
  b.tris(stone[1]!, 'concrete', 0x777486);
  b.tris(snow, 'plain', SNOW);
}
/** A wedged slab: angular blocks, snow on their backs, icicles below. */
function bridge(b: Batch, s: Solid): void {
  const [p, q] = [three(s.a), three(s.b)];
  const mid = [0, 1, 2].map((k) => (p[k]! + q[k]!) / 2) as unknown as P3;
  const flat = Math.hypot(q[0] - p[0], q[2] - p[2]);
  const long = Math.hypot(flat, q[1] - p[1]);
  const r = (s.ra + s.rb) / 2;
  b.within({ at: mid, turn: [0, Math.atan2(-(q[2] - p[2]), q[0] - p[0]), 0] }, () => {
    b.within({ turn: [0, 0, Math.atan2(q[1] - p[1], flat)] }, () => {
      for (const [i, k] of [-0.3, 0.02, 0.34].entries()) {
        const wild = hash(i, Math.round(s.vary * 999), 13);
        b.add(new BoxGeometry(long * 0.42, r * (1.6 + wild * 0.5), r * (1.55 + wild * 0.5)), 'concrete', [0x837e90, 0x777486, 0x8c8693][i]!, { at: [long * k, (wild - 0.6) * r * 0.3, 0], turn: [(wild - 0.5) * 0.9, (wild - 0.5) * 0.5, (0.5 - wild) * 0.3] });
      }
      b.add(new BoxGeometry(long * 0.7, r * 1.2, r * 2), 'concrete', 0x6f6d7f, { at: [long * 0.08, -r * 0.2, 0], turn: [(s.vary - 0.5) * 0.9, 0.12, 0.08] });
      b.add(softBox(long * 1.06, r * 0.5, r * 1.65, r * 0.18), 'plain', SNOW, { at: [0, r * 0.98, 0], turn: [(s.vary - 0.5) * 0.4, 0, 0] });
      for (let i = 0; i < 4; i++) {
        const tall = 0.8 + hash(i, Math.round(s.vary * 99), 3) * 1.8;
        b.add(cone(0.16, tall, 5), 'gloss', 0xcfe4f5, { at: [((i + 0.5) / 4 - 0.5) * long, -r * 0.8 - tall / 2, (hash(i, 4, 3) - 0.5) * r], turn: [Math.PI, 0, 0] });
      }
    });
  });
}
export function addSolids(b: Batch, solids: readonly Solid[], rich: boolean): void {
  for (const s of solids) {
    if (s.kind === 'tree') tree(b, s, rich);
    else if (s.kind === 'rock') rock(b, s);
    else if (s.kind === 'crag') crag(b, s);
    else bridge(b, s);
  }
}

/** Signs before an edge: three, two, one bar, and an arrow downwards. Form tells, not colour. */
export function addSigns(b: Batch, m: Mountain): void {
  for (const edge of m.def.launches) {
    for (const [far, bars] of [[150, 3], [100, 2], [50, 1]] as const)
      for (const side of [-1, 1]) {
        const x = edge - far;
        const y = m.centre(x) + side * (m.piste(x) + 1.6);
        const at = three([x, y, m.height(x, y)]);
        b.within({ at }, () => {
          b.add(bar([0, -0.3, 0], [0, 3.2, 0], 0.07, 6), 'wood', 0x5b4433);
          b.add(softBox(0.12, 1.9, 1.5, 0.05), 'plain', 0xfff3d6, { at: [-0.06, 2.6, 0] });
          for (let k = 0; k < bars; k++) b.add(new BoxGeometry(0.06, 0.24, 1.15), 'plain', 0x1f2836, { at: [-0.15, 2.05 + k * 0.52, 0], turn: [0.32, 0, 0] });
        });
      }
    // The gate at the edge carries the shape of a glider.
    const y = m.centre(edge);
    const wide = m.piste(edge) - 0.4;
    const x = edge - 3;
    const top = m.height(x, y) + 7.4;
    for (const side of [-1, 1]) {
      const p = three([x, y + side * wide, m.height(x, y + side * wide)]);
      b.add(bar([p[0], p[1] - 0.5, p[2]], [p[0], top + 0.75, p[2]], 0.13, 7), 'wood', 0x5b4433);
      for (const k of [2.2, 3.9]) b.add(cone(0.5, 1.5, 4), 'fabric', 0xd8543a, { at: [p[0] + 0.75, p[1] + k, p[2]], turn: [0, 0, -Math.PI / 2], scale: [1, 1, 0.25] });
    }
    const n = 12;
    for (let i = 0; i < n; i++) {
      const [a, c] = [(i / n) * 2 - 1, ((i + 1) / n) * 2 - 1];
      const arc = (t: number): P3 => [x, top + 2.6 * Math.sqrt(1 - 0.96 * t * t), -(y + t * wide)];
      const [p, q] = [arc(a), arc(c)];
      const long = Math.hypot(q[1] - p[1], q[2] - p[2]);
      b.add(softBox(1.5, 0.42, long * 1.02, 0.12), 'fabric', i % 2 ? 0xf6ead2 : 0xd8543a, { at: [x, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], turn: [Math.atan2(-(q[1] - p[1]), q[2] - p[2]), 0, 0] });
    }
  }
}

/** A landing field: a ring with a cross laid out in dark cloth, and a wind sock. */
export function addFields(b: Batch, cloth: Batch, m: Mountain): void {
  for (const [from, to] of m.def.fields) {
    const x = from * 0.62 + to * 0.38;
    const y = m.centre(x);
    const strip = (at: (t: number) => readonly [number, number], n: number, half: number) => {
      const tri: number[] = [];
      for (let i = 0; i < n; i++) {
        const [p, q] = [at(i / n), at((i + 1) / n)];
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const [ox, oy] = [(-(q[1] - p[1]) / l) * half, ((q[0] - p[0]) / l) * half];
        const c = (g: readonly [number, number], k: number): P3 => three([g[0] + ox * k, g[1] + oy * k, m.height(g[0] + ox * k, g[1] + oy * k) + 0.09]);
        tri.push(...c(p, 1), ...c(p, -1), ...c(q, -1), ...c(p, 1), ...c(q, -1), ...c(q, 1));
      }
      cloth.tris(tri, 'plain', 0xb8432f);
    };
    for (const r of [10, 4]) strip((t) => [x + Math.cos(t * 6.2832) * r, y + Math.sin(t * 6.2832) * r], 40, 0.55);
    strip((t) => [x - 14 + t * 28, y], 16, 0.4);
    strip((t) => [x, y - 14 + t * 28], 16, 0.4);
    const p = three([x, y + 15, m.height(x, y + 15)]);
    b.add(bar(p, [p[0], p[1] + 5, p[2]], 0.07, 6), 'wood', 0x5b4433);
    for (let i = 0; i < 4; i++) b.add(new CylinderGeometry(0.42 - i * 0.07, 0.35 - i * 0.07, 0.75, 9, 1, true), 'plain', i % 2 ? 0xf6ead2 : 0xd8543a, { at: [p[0] + 0.4 + i * 0.74, p[1] + 4.7 - i * 0.12, p[2]], turn: [0, 0, Math.PI / 2 - 0.15] });
  }
}

/** Twigs along the piste: where it ends, also in haze and shade. */
export function addTwigs(b: Batch, m: Mountain, from: number, to: number): void {
  for (let x = Math.ceil(from / 16) * 16; x < to; x += 16) {
    if (m.piste(x) < 4) continue;
    for (const side of [-1, 1]) {
      const y = m.centre(x) + side * (m.piste(x) + 0.9);
      const at = three([x, y, m.height(x, y)]);
      b.add(bar([at[0], at[1] - 0.2, at[2]], [at[0] + 0.1, at[1] + 1.15, at[2]], 0.045, 4), 'wood', 0x4a3a30);
      b.add(cone(0.2, 0.5, 5), 'foliage', 0x2c4b40, { at: [at[0] + 0.1, at[1] + 1.15, at[2]] });
    }
  }
}

export interface LanternPlace {
  readonly at: P3;
  readonly big: boolean;
}
/** Places of the lights of one lantern row: beside the piste on hooks; over the gorge a paper lantern on a rope. */
export function lanternPlaces(m: Mountain, x: number): readonly LanternPlace[] {
  const y = m.centre(x);
  if (m.piste(x) < 1) return [-1, 1].map((side) => ({ at: three([x, y + side * 13, m.height(x, y + side * 13) + 25 + side * 3]), big: true }));
  return [-1, 1].map((side) => {
    const w = side * (m.piste(x) + 1.9);
    return { at: three([x, y + w, m.height(x, y + w) + 2.35]), big: false };
  });
}
export function addLanterns(b: Batch, m: Mountain, x: number): void {
  for (const { at, big } of lanternPlaces(m, x)) {
    const [px, py, pz] = at;
    if (big) {
      const foot = m.height(px, -pz);
      b.add(bar([px, foot, pz], [px, py - 1.6, pz], 0.05, 4), 'plain', 0x3a3340);
      b.add(new TorusGeometry(0.75, 0.09, 6, 12), 'wood', 0x4a3a30, { at: [px, py - 1.5, pz], turn: [Math.PI / 2, 0, 0] });
      continue;
    }
    const inward = Math.sign(-pz - m.centre(x)) || 1;
    const post = pz - inward * 0.6;
    b.add(bar([px, py - 2.7, post], [px, py + 0.75, post], 0.08, 6), 'wood', 0x4a3a30);
    b.add(bar([px, py + 0.7, post], [px, py + 0.7, pz], 0.05, 5), 'wood', 0x4a3a30);
    b.add(cone(0.36, 0.3, 4), 'metal', 0x3a3340, { at: [px, py + 0.47, pz], turn: [0, Math.PI / 4, 0] });
    b.add(new BoxGeometry(0.46, 0.08, 0.46), 'metal', 0x3a3340, { at: [px, py - 0.34, pz] });
    for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) b.add(new BoxGeometry(0.05, 0.66, 0.05), 'metal', 0x3a3340, { at: [px + dx * 0.2, py, pz + dz * 0.2] });
  }
}

function house(b: Batch, m: Mountain, x: number, u: number, w: number, d: number, h: number, turn: number, wall: number): void {
  const y = m.centre(x) + u;
  const [px, py, pz] = three([x, y, m.height(x, y) - 0.4]);
  b.within({ at: [px, py, pz], turn: [0, turn, 0] }, () => {
    b.add(new BoxGeometry(w, 1.4, d), 'brick', 0x8a8790, { at: [0, 0.7, 0] });
    b.add(new BoxGeometry(w * 0.98, h, d * 0.98), 'boards', wall, { at: [0, 1.2 + h / 2, 0] });
    const up = d * 0.42;
    const slope = Math.hypot(d / 2 + 0.7, up);
    const lean = Math.atan2(up, d / 2 + 0.7);
    for (const side of [-1, 1]) {
      const at: P3 = [0, 1.2 + h + up / 2 - 0.1, (side * (d / 2 + 0.7)) / 2];
      b.add(new BoxGeometry(w + 1.2, 0.18, slope), 'boards', 0x4b3b36, { at, turn: [side * lean, 0, 0] });
      b.add(softBox(w + 1.3, 0.55, slope * 0.99, 0.2), 'plain', SNOW, { at: [0, at[1] + 0.34, at[2]], turn: [side * lean, 0, 0] });
    }
    for (const side of [-1, 1]) b.add(cone(d * 0.7, up, 4), 'boards', wall, { at: [side * w * 0.48, 1.2 + h + up / 2 - 0.05, 0], turn: [0, Math.PI / 4, 0], scale: [0.02, 1, 1] });
    b.add(new BoxGeometry(0.8, 1.9, 0.8), 'brick', 0x7c5a50, { at: [w * 0.25, 1.4 + h + up, d * 0.12] });
    const floors = h > 4 ? 2 : 1;
    for (let f = 0; f < floors; f++)
      for (const [face, span] of [[0, w], [1, d]] as const)
        for (const side of [-1, 1])
          for (const k of [-0.28, 0.28]) {
            const at: P3 = face === 0 ? [k * span, 2.6 + f * 2.5, side * d * 0.495] : [side * w * 0.495, 2.6 + f * 2.5, k * span];
            b.add(new BoxGeometry(...(face === 0 ? ([1.05, 1.1, 0.08] as const) : ([0.08, 1.1, 1.05] as const))), 'glow', 0xffc56b, { at });
            b.add(new BoxGeometry(...(face === 0 ? ([1.25, 0.14, 0.24] as const) : ([0.24, 0.14, 1.25] as const))), 'plain', SNOW, { at: [at[0], at[1] - 0.62, at[2]] });
            b.add(new BoxGeometry(...(face === 0 ? ([0.09, 1.1, 0.12] as const) : ([0.12, 1.1, 0.09] as const))), 'wood', 0x4a3a30, { at });
          }
  });
}
/** The village at the foot and its gate. */
export function addVillage(b: Batch, m: Mountain): void {
  const end = m.def.end;
  const walls = [0x8b5a3c, 0xa06a45, 0x74503d, 0xb58a5a, 0x93452f];
  const list = [[18, 27, 8, 7, 3], [22, -28, 9, 7.5, 5.2], [40, 36, 9, 8, 5.2], [44, -42, 8, 7, 3], [62, 27, 8, 7, 3.2], [66, -28, 10, 8, 5.4], [86, 44, 9, 7.5, 3], [92, -48, 9, 8, 5.2], [110, 30, 9, 8, 5.4], [114, -30, 8, 7, 3.2], [134, 12, 9, 7, 3], [138, -12, 8, 7.5, 5.2], [150, 48, 9, 8, 3]] as const;
  list.forEach(([dx, u, w, d, h], i) => house(b, m, end + dx, u, w, d, h, (hash(i, 3, 9) - 0.5) * 0.7, walls[i % walls.length]!));
  // A squat church tower with a pointed roof and a clock.
  const tx = end + 96;
  const ty = m.centre(tx) + 6;
  b.within({ at: three([tx, ty, m.height(tx, ty)]) }, () => {
    b.add(new BoxGeometry(6, 13, 6), 'plaster', 0xd9cdbb, { at: [0, 6, 0] });
    b.add(spike(5, 9, 4), 'boards', 0x54464a, { at: [0, 17, 0], turn: [0, Math.PI / 4, 0] });
    b.add(new CylinderGeometry(1.4, 1.4, 0.2, 18), 'glow', 0xffe0a0, { at: [-3.05, 10, 0], turn: [0, 0, Math.PI / 2] });
    b.add(new BoxGeometry(0.1, 1.05, 0.16), 'plain', 0x2b2530, { at: [-3.2, 10.45, 0] });
    b.add(new BoxGeometry(0.1, 0.16, 0.8), 'plain', 0x2b2530, { at: [-3.2, 10, 0.35] });
  });
  const y = m.centre(end);
  const wide = m.piste(end) - 1;
  const top = m.height(end, y) + 6.5;
  for (const side of [-1, 1]) {
    const p = three([end, y + side * wide, m.height(end, y + side * wide)]);
    b.add(bar([p[0], p[1] - 0.5, p[2]], [p[0], top + 0.6, p[2]], 0.2, 7), 'wood', 0x5b4433);
    b.add(ball(0.42, 10, 8), 'plain', SNOW, { at: [p[0], top + 0.8, p[2]], scale: [1, 0.6, 1] });
  }
  // Chequered cloth.
  const n = 26;
  for (let i = 0; i < n; i++)
    for (const row of [0, 1]) b.add(new BoxGeometry(0.1, 0.55, (wide * 2) / n), 'plain', (i + row) % 2 ? 0xf6f1e6 : 0x232a36, { at: [end, top - 0.3 - row * 0.55 - 0.7 * (1 - ((i + 0.5) / n * 2 - 1) ** 2), -(y - wide + ((i + 0.5) * wide * 2) / n)] });
}
