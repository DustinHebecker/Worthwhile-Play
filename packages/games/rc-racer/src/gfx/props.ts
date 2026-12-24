/** Things around the track, built from the shape kit (data in `environments/`). World: simulation (x, y) → (x, height, −y). */
import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute } from 'three';
import type { Environment, Prop } from '../environments';
import { nearestSample, type CompiledTrack } from '../track';
import type { Batch} from './batch';
import { ball, bar, clump, drum, hull, softBox, spike, turned } from './batch';
import { hash, type Look } from './textures';

export const shade = (colour: number, f: number): number => {
  const c = new Color(colour);
  const g = (v: number) => Math.max(0, Math.min(1, v * f));
  return c.setRGB(g(c.r), g(c.g), g(c.b)).getHex();
};
const lying = (axis: 'x' | 'y' | undefined): readonly [number, number, number] => (axis === 'x' ? [0, 0, Math.PI / 2] : axis === 'y' ? [Math.PI / 2, 0, 0] : [0, 0, 0]);

/** A bent leaf blade from the origin outwards, both sides visible. */
function blade(length: number, width: number, rise: number, droop: number): BufferGeometry {
  const pos: number[] = [];
  const n = 5;
  const at = (t: number, side: number): readonly [number, number, number] => [t * length, rise * t - droop * t * t, side * width * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12)) * 0.5];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [at(i / n, -1), at(i / n, 1), at((i + 1) / n, -1), at((i + 1) / n, 1)];
    pos.push(...a, ...b, ...c, ...c, ...b, ...d, ...a, ...c, ...b, ...c, ...d, ...b);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export function tree(b: Batch, w: number, h: number, colour: number, seed: number): void {
  const r = w / 2;
  const trunk = Math.min(0.14 * w, 0.1 * h) + 0.02;
  b.add(turned([[trunk * 1.7, 0], [trunk * 1.05, h * 0.06], [trunk * 0.8, h * 0.4], [trunk * 0.5, h * 0.72], [0, h * 0.75]], 12), 'wood', 0x6b4a2b);
  const blobs = 8;
  for (let i = 0; i < blobs; i++) {
    const a = (i / (blobs - 1)) * Math.PI * 2 + hash(i, 1, seed);
    const out = i === blobs - 1 ? 0 : r * 0.5;
    const size = r * (0.5 + hash(i, 2, seed) * 0.16);
    const y = i === blobs - 1 ? h - size * 0.9 : h * 0.62 + hash(i, 3, seed) * h * 0.14;
    b.add(clump(size, seed + i, 2, 0.12), 'foliage', shade(colour, 0.82 + hash(i, 4, seed) * 0.4), { at: [Math.cos(a) * out, y, Math.sin(a) * out], scale: [1, 0.86, 1] }, (_, py) => 0.72 + 0.4 * Math.min(1, Math.max(0, (py - h * 0.4) / (h * 0.6))));
  }
}
const bush = (b: Batch, w: number, d: number, h: number, colour: number, seed: number): void => {
  const n = Math.max(3, Math.round(w / Math.max(0.1, h) * 2.2));
  for (let i = 0; i < n; i++) {
    const size = h * (0.52 + hash(i, 5, seed) * 0.1);
    b.add(clump(size, seed + i, 2, 0.14), 'foliage', shade(colour, 0.8 + hash(i, 6, seed) * 0.4), { at: [((i + 0.5) / n - 0.5) * (w - size), h - size, (hash(i, 7, seed) - 0.5) * Math.max(0, d - size)], scale: [Math.min(1.4, w / n / size + 0.4), 1, Math.min(1.2, d / size / 2)] });
  }
};
function flower(b: Batch, w: number, h: number, colour: number, seed: number): void {
  b.add(bar([0, 0, 0], [0.01, h * 0.9, 0], 0.008, 6), 'plain', 0x4d8a3a);
  for (let i = 0; i < 3; i++) b.add(blade(w * 0.6, w * 0.24, h * 0.3, h * 0.12), 'plain', shade(0x4d8a3a, 0.85 + i * 0.15), { at: [0, h * 0.12, 0], turn: [0, i * 2.1 + seed, 0] });
  const petals = 7;
  for (let i = 0; i < petals; i++) b.add(ball(w * 0.22, 10, 7), 'plain', shade(colour, 0.92 + (i % 2) * 0.16), { at: [Math.cos((i / petals) * Math.PI * 2) * w * 0.26, h * 0.92, Math.sin((i / petals) * Math.PI * 2) * w * 0.26], scale: [1, 0.4, 1] });
  b.add(ball(w * 0.17, 12, 8), 'plain', 0xf2c230, { at: [0, h * 0.95, 0], scale: [1, 0.7, 1] });
}
function maize(b: Batch, w: number, h: number, colour: number, seed: number): void {
  b.add(bar([0, 0, 0], [0, h * 0.9, 0], w * 0.055, 7), 'plain', shade(colour, 0.9));
  for (let i = 0; i < 8; i++) b.add(blade(w * 1.05, w * 0.24, h * 0.24, h * 0.3), 'plain', shade(colour, 0.8 + hash(i, 8, seed) * 0.45), { at: [0, h * (0.1 + i * 0.09), 0], turn: [0, i * 2.4 + seed, 0] });
  b.add(hull([{ x: 0, lo: -w * 0.05, hi: w * 0.05, half: w * 0.05 }, { x: h * 0.08, lo: -w * 0.09, hi: w * 0.09, half: w * 0.09 }, { x: h * 0.18, lo: -w * 0.03, hi: w * 0.03, half: w * 0.03 }], 10), 'plain', 0xe5c04a, { at: [w * 0.05, h * 0.5, 0], turn: [0, seed, 1.2] });
  for (let i = 0; i < 4; i++) b.add(bar([0, h * 0.88, 0], [Math.cos(i * 1.6 + seed) * w * 0.2, h, Math.sin(i * 1.6 + seed) * w * 0.2], w * 0.018, 5), 'plain', 0xd8c07a);
}

const BOOKS = [0x3e7cb1, 0xe0a030, 0xb5533c, 0x4f9d69, 0x7b5ea7, 0xe6ddc8, 0x2f5d62, 0xd97b8f] as const;

/** Books lying on one another, each turned and shifted a little: two covers with the pages between them. */
export function pile(b: Batch, w: number, h: number, d: number, seed: number, loose = 1): void {
  const n = Math.max(1, Math.round(h / 0.055));
  const t = h / n;
  for (let i = 0; i < n; i++) {
    const c = BOOKS[Math.floor(hash(i, 12, seed) * BOOKS.length)] as number;
    const long = w * (1 - hash(i, 13, seed) * 0.12 * loose);
    const deep = d * (1 - hash(i, 14, seed) * 0.12 * loose);
    b.within({ at: [(hash(i, 15, seed) - 0.5) * 0.05 * w * loose, i * t, 0], turn: [0, (hash(i, 16, seed) - 0.5) * 0.16 * loose, 0] }, () => {
      for (const y of [t * 0.07, t * 0.93]) b.add(new BoxGeometry(long, t * 0.14, deep), 'plain', c, { at: [0, y, 0] });
      // The back faces one side or the other.
      const back = hash(i, 17, seed) < 0.5 ? -1 : 1;
      b.add(new BoxGeometry(long, t, t * 0.2), 'plain', shade(c, 0.85), { at: [0, t / 2, back * (deep / 2 - t * 0.1)] });
      b.add(new BoxGeometry(long * 0.96, t * 0.74, deep * 0.94), 'plain', 0xf3ecd9, { at: [0, t / 2, 0] });
    });
  }
}

/** A sitting plush bear, looking along +x. */
function teddy(b: Batch, w: number, h: number, colour: number): void {
  const r = w / 2;
  const light = shade(colour, 1.7);
  const part = (x: number, y: number, z: number, size: number, c: number, scale: readonly [number, number, number] = [1, 1, 1]) => b.add(ball(size, 20, 14), 'fabric', c, { at: [x, y, z], scale });
  part(-r * 0.12, h * 0.3, 0, r * 0.62, colour, [0.92, 1.12, 1]);
  part(r * 0.2, h * 0.29, 0, r * 0.42, light, [0.8, 1.1, 0.95]);
  part(0, h * 0.7, 0, r * 0.52, colour, [0.95, 0.94, 1.08]);
  part(r * 0.42, h * 0.65, 0, r * 0.2, light, [1, 0.8, 1.1]);
  b.add(ball(r * 0.075, 10, 8), 'gloss', 0x2a1d18, { at: [r * 0.61, h * 0.69, 0], scale: [0.8, 0.8, 1.3] });
  for (const s of [-1, 1]) {
    part(-r * 0.05, h * 0.88, s * r * 0.4, r * 0.19, colour, [0.6, 1, 1]);
    part(r * 0.03, h * 0.88, s * r * 0.4, r * 0.12, light, [0.5, 1, 1]);
    b.add(ball(r * 0.055, 10, 8), 'gloss', 0x1b1c20, { at: [r * 0.45, h * 0.76, s * r * 0.2] });
    b.within({ at: [r * 0.05, h * 0.42, s * r * 0.55], turn: [s * 0.5, -s * 0.5, -0.5] }, () => part(r * 0.1, -h * 0.02, 0, r * 0.2, colour, [1.7, 1, 1]));
    part(r * 0.42, h * 0.1, s * r * 0.42, r * 0.24, colour, [1.9, 0.95, 1]);
    part(r * 0.8, h * 0.13, s * r * 0.44, r * 0.25, colour, [0.7, 1.15, 1]);
    part(r * 0.91, h * 0.13, s * r * 0.44, r * 0.15, light, [0.6, 1, 1]);
  }
  // A bow at the neck.
  for (const s of [-1, 1]) b.add(ball(r * 0.13, 10, 8), 'fabric', 0xc9384a, { at: [r * 0.36, h * 0.5, s * r * 0.13], scale: [0.5, 0.7, 1.1] });
  b.add(ball(r * 0.06, 8, 6), 'fabric', 0x9f2a3a, { at: [r * 0.42, h * 0.5, 0] });
}

/** Draws one thing. `fine` false: simple shapes for the many small things along a makeshift road on weak graphics hardware. */
export function put(b: Batch, p: Prop, seed: number, fine = true): void {
  const look: Look = p.look ?? 'plain';
  const { w, d, h, colour } = p;
  const mid = { at: [0, h / 2, 0] as const };
  switch (p.shape) {
    case 'box':
      // Rounded edges on thin boards would cost a lot and show nothing.
      b.add(!fine || Math.min(w, h, d) < 0.05 ? new BoxGeometry(w, h, d) : softBox(w, h, d, Math.min(0.025, Math.min(w, h, d) * 0.16)), look, colour, mid);
      return;
    case 'cylinder':
      b.add(drum(p.axis ? h / 2 : w / 2, p.axis === 'x' ? w : p.axis === 'y' ? d : h, fine ? 28 : 12, Math.min(0.02, Math.min(w, h) * 0.12)), look, colour, { ...mid, turn: lying(p.axis) });
      return;
    case 'sphere':
      b.add(fine ? ball(w / 2, w < 0.3 ? 18 : 28, w < 0.3 ? 12 : 20) : ball(w / 2, 12, 8), look, colour, { at: [0, w / 2, 0] });
      // A play ball: a white band and caps, so it does not look like a plain dot.
      if (fine && look === 'gloss' && w >= 0.25 && p.z === undefined) {
        b.add(turned([[(w / 2) * 1.004, -w * 0.05], [(w / 2) * 1.008, 0], [(w / 2) * 1.004, w * 0.05], [w * 0.45, w * 0.05], [w * 0.45, -w * 0.05]], 30), 'gloss', 0xf7f5ee, { at: [0, w / 2, 0], turn: [0.5, 0, 0.4] });
      }
      return;
    case 'cone':
      b.add(spike(w / 2, h, 26), look, colour, mid);
      return;
    case 'tree':
      tree(b, w, h, colour, seed);
      return;
    case 'bush':
      bush(b, w, d, h, colour, seed);
      return;
    case 'flower':
      flower(b, w, h, colour, seed);
      return;
    case 'maize':
      maize(b, w, h, colour, seed);
      return;
    case 'wheel': {
      // Its axle along y, like a parked vehicle's.
      const r = h / 2;
      b.within({ at: [0, r, 0], turn: [Math.PI / 2, 0, 0] }, () => {
        b.add(turned([[r * 0.6, -d / 2], [r * 0.9, -d / 2], [r, -d * 0.36], [r, d * 0.36], [r * 0.9, d / 2], [r * 0.6, d / 2]], 32), 'rubber', colour);
        b.add(drum(r * 0.62, d * 0.8, 24), 'metal', 0xc7ccd1);
        for (let i = 0; i < 6; i++) b.add(softBox(r * 0.55, d * 0.9, r * 0.12, 0.005), 'metal', 0xe3e6e8, { at: [Math.cos((i * Math.PI) / 3) * r * 0.32, 0, Math.sin((i * Math.PI) / 3) * r * 0.32], turn: [0, (-i * Math.PI) / 3, 0] });
      });
      return;
    }
    case 'window': {
      // In a wall at the top (d thin) or side (w thin): frame, sill and bright panes.
      const wide = Math.max(w, d);
      b.within({ turn: [0, w < d ? Math.PI / 2 : 0, 0] }, () => {
        const t = Math.min(w, d);
        b.add(softBox(wide, h, t * 0.4, 0.01), 'glow', colour, mid);
        for (const x of [-wide / 2, 0, wide / 2]) b.add(softBox(0.06, h, t, 0.01), look, 0xf6f4ee, { at: [x, h / 2, 0] });
        for (const y of [0, h * 0.55, h]) b.add(softBox(wide + 0.06, 0.06, t, 0.01), look, 0xf6f4ee, { at: [0, y, 0] });
      });
      return;
    }
    case 'books': {
      let x = -w / 2;
      for (let i = 0; x < w / 2 - 0.02; i++) {
        const t = Math.min(w / 2 - x, 0.025 + hash(i, 9, seed) * 0.03);
        const tall = h * (0.72 + hash(i, 10, seed) * 0.28);
        const c = [0x3e7cb1, 0xe0a030, 0xb5533c, 0x4f9d69, 0x7b5ea7, 0xe6ddc8][Math.floor(hash(i, 11, seed) * 6)] as number;
        b.add(new BoxGeometry(t * 0.94, tall, d * 0.9), 'plain', c, { at: [x + t / 2, tall / 2, 0] });
        if (fine) b.add(new BoxGeometry(t * 0.96, tall * 0.06, d * 0.91), 'plain', shade(c, 1.7), { at: [x + t / 2, tall * 0.8, 0] });
        x += t;
      }
      return;
    }
    case 'duck': {
      const r = w / 2;
      b.add(hull([{ x: -r, lo: h * 0.3, hi: h * 0.5, half: r * 0.2, p: 2 }, { x: -r * 0.5, lo: 0, hi: h * 0.46, half: r * 0.75, p: 2.3 }, { x: r * 0.2, lo: 0, hi: h * 0.48, half: r * 0.8, p: 2.3 }, { x: r * 0.8, lo: h * 0.1, hi: h * 0.4, half: r * 0.4, p: 2 }], 20), 'gloss', colour);
      b.add(ball(h * 0.25), 'gloss', colour, { at: [r * 0.35, h * 0.7, 0] });
      b.add(ball(h * 0.11, 12, 8), 'gloss', 0xe8772a, { at: [r * 0.35 + h * 0.27, h * 0.66, 0], scale: [1.3, 0.5, 1] });
      for (const s of [-1, 1]) b.add(ball(h * 0.035, 8, 6), 'gloss', 0x1b1c20, { at: [r * 0.35 + h * 0.18, h * 0.76, s * h * 0.14] });
      return;
    }
    case 'gear': {
      const r = w / 2;
      b.add(turned([[r * 0.3, 0], [r * 0.84, 0], [r * 0.84, h], [r * 0.7, h], [r * 0.66, h * 0.75], [r * 0.44, h * 0.75], [r * 0.4, h], [r * 0.3, h], [r * 0.3, 0]], 32), 'metal', colour);
      const teeth = Math.round(r * 40);
      for (let i = 0; i < teeth; i++) b.add(softBox(r * 0.2, h, (r * 3) / teeth, 0.004), 'metal', colour, { at: [Math.cos((i / teeth) * Math.PI * 2) * r * 0.9, h / 2, Math.sin((i / teeth) * Math.PI * 2) * r * 0.9], turn: [0, (-i / teeth) * Math.PI * 2, 0] });
      return;
    }
    case 'pylon': {
      const r = w / 2;
      b.add(softBox(w, h * 0.06, d, 0.01), 'plain', shade(colour, 0.8), { at: [0, h * 0.03, 0] });
      const ring = (a: number) => r * 0.72 * (1 - a) + 0.015;
      for (const [a, c, white] of [[0.05, 0.36, false], [0.36, 0.52, true], [0.52, 0.7, false], [0.7, 0.8, true], [0.8, 1, false]] as const) b.add(turned([[ring(a), a * h], [ring(c), c * h]], 26), 'plain', white ? 0xf7f5ee : colour);
      b.add(drum(0.017, 0.004, 14, 0.001), 'plain', shade(colour, 0.6), { at: [0, h, 0] });
      return;
    }
    case 'barrel': {
      const r = w / 2;
      const hoop = (y: number) => [[r * 0.95, y - h * 0.03], [r, y - h * 0.012], [r, y + h * 0.012], [r * 0.95, y + h * 0.03]] as const;
      b.add(turned([[0, 0.01], [r * 0.93, 0.01], [r, 0], [r, h * 0.03], ...hoop(h * 0.34), ...hoop(h * 0.67), [r, h * 0.97], [r, h], [r * 0.93, h * 0.985], [0, h * 0.985]], 32), look === 'plain' ? 'gloss' : look, colour);
      b.add(drum(r * 0.14, 0.02, 12), 'metal', 0xc7ccd1, { at: [r * 0.5, h * 0.99, 0] });
      return;
    }
    case 'bale': {
      const r = h / 2;
      const long = p.axis === 'x' ? w : d;
      b.within({ at: [0, r, 0], turn: lying(p.axis ?? 'x') }, () => {
        b.add(drum(r, long, 32, r * 0.1), 'straw', colour, {}, (x, y, z) => 0.86 + 0.28 * hash(Math.round(x * 30), Math.round(y * 30) + Math.round(z * 30) * 7, seed));
        for (const k of [-0.3, 0, 0.3]) b.add(turned([[r * 1.002, k * long - 0.006], [r * 1.01, k * long], [r * 1.002, k * long + 0.006]], 32), 'plain', 0x4a7fb5);
        for (const s of [-1, 1]) for (const k of [0.75, 0.5, 0.25]) b.add(turned([[r * k, (s * long) / 2 + s * 0.004], [r * k - 0.02, (s * long) / 2 + s * 0.012], [r * k - 0.04, (s * long) / 2 + s * 0.004]], 28), 'straw', shade(colour, 0.8));
      });
      return;
    }
    case 'heap':
      b.add(clump(w / 2, seed, 3, 0.05), look, colour, { scale: [1, h / (w / 2), d / w] });
      return;
    case 'pile':
      pile(b, w, h, d, seed);
      return;
    case 'teddy':
      teddy(b, w, h, colour);
      return;
    case 'carton': {
      // A cardboard box, taped shut, its flaps a little open.
      b.add(new BoxGeometry(w, h * 0.97, d), 'plain', colour, { at: [0, h * 0.485, 0] }, (_x, y) => 0.9 + 0.1 * Math.min(1, y));
      b.add(new BoxGeometry(w * 1.004, 0.004, d * 0.16), 'gloss', shade(colour, 1.5), { at: [0, h * 0.972, 0] });
      for (const s of [-1, 1]) {
        b.add(new BoxGeometry(0.003, h * 0.3, d * 0.16), 'gloss', shade(colour, 1.5), { at: [s * w * 0.501, h * 0.82, 0] });
        b.add(new BoxGeometry(w * 0.98, 0.006, d * 0.47), 'plain', shade(colour, 1.12), { at: [0, h * 0.985, s * d * 0.262], turn: [s * -0.05 * (1 + hash(1, 18, seed)), 0, 0] });
        b.add(new BoxGeometry(w * 0.34, h * 0.28, 0.003), 'plain', [0x3e7cb1, 0xc94f4f, 0x4f9d69][seed % 3] as number, { at: [w * 0.12, h * 0.42, s * d * 0.501] });
      }
      return;
    }
    case 'pencil': {
      // Standing on its blunt end, or lying along x.
      const r = (p.axis ? h : w) / 2;
      const long = p.axis ? w : h;
      b.within(p.axis ? { at: [-long / 2, r, 0], turn: [0, 0, -Math.PI / 2] } : {}, () => {
        b.add(new CylinderGeometry(r, r, long * 0.82, 6), 'gloss', colour, { at: [0, long * 0.45, 0] });
        b.add(drum(r * 0.98, long * 0.05, 12), 'plain', 0xd98a94, { at: [0, long * 0.02, 0] });
        b.add(spike(r * 0.95, long * 0.14, 12), 'plain', 0xe3bd86, { at: [0, long * 0.93, 0] });
        b.add(spike(r * 0.34, long * 0.05, 8), 'plain', colour, { at: [0, long * 0.98, 0] });
      });
      return;
    }
    case 'brick': {
      // A building brick with round studs.
      const s = 0.055;
      b.add(fine ? softBox(w, h, d, 0.006) : new BoxGeometry(w, h, d), 'gloss', colour, mid);
      const nx = Math.max(1, Math.round(w / 0.08));
      const nz = Math.max(1, Math.round(d / 0.08));
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) b.add(fine && w * d > 0.06 ? drum(s / 2, 0.018, 14, 0.003) : new CylinderGeometry(s / 2, s / 2, 0.018, fine ? 10 : 6), 'gloss', colour, { at: [((i + 0.5) / nx - 0.5) * w, h + 0.008, ((j + 0.5) / nz - 0.5) * d] });
    }
  }
}

export function addProps(b: Batch, props: readonly Prop[]): void {
  props.forEach((p, i) => b.within({ at: [p.x, p.z ?? 0, -p.y], turn: [0, p.rot ?? 0, 0] }, () => put(b, p, i * 13 + 7)));
}

/** Strewn things, beside the road only (leaves also on it): the same places every time. */
export function addScatter(b: Batch, env: Environment, track: CompiledTrack, share: number): void {
  const { w, d } = env.area;
  const margin = env.area.h > 0 ? 0 : 2.5;
  env.scatter?.forEach((s, k) => {
    const n = Math.round(s.count * share);
    for (let i = 0, tries = 0; i < n && tries < n * 6; tries++) {
      const x = -margin + hash(tries, 20 + k, 3) * (w + 2 * margin);
      const y = -margin + hash(tries, 40 + k, 5) * (d + 2 * margin);
      const c = track.centre[nearestSample(track, x, y)] as readonly [number, number];
      if (Math.hypot(c[0] - x, c[1] - y) < track.width / 2 + 0.1) continue;
      if (env.props.some((p) => p.h > 0.05 && Math.abs(p.x - x) < p.w / 2 && Math.abs(p.y - y) < p.d / 2)) continue;
      i++;
      const turn = hash(tries, 60 + k, 7) * Math.PI * 2;
      const size = 0.7 + hash(tries, 80 + k, 9) * 0.6;
      const tone = shade(s.colour, 0.75 + hash(tries, 90 + k, 11) * 0.5);
      b.within({ at: [x, 0, -y], turn: [0, turn, 0], scale: size }, () => {
        if (s.kind === 'grass') for (let j = 0; j < 4; j++) b.add(blade(0.05, 0.016, 0.12, 0.03), 'plain', tone, { turn: [0, j * 1.57, 0] });
        else if (s.kind === 'stone') b.add(clump(0.035, tries, 1, 0.25), 'concrete', tone, { at: [0, 0.008, 0], scale: [1.2, 0.7, 1] });
        else if (s.kind === 'leaf') b.add(blade(0.09, 0.055, 0.02, 0.012), 'plain', tone, { at: [0, 0.006, 0] });
        else if (s.kind === 'straw') b.add(bar([-0.05, 0.006, 0], [0.05, 0.01, 0.01], 0.003, 4), 'plain', tone);
        else {
          b.add(bar([0, 0, 0], [0, 0.07, 0], 0.003, 4), 'plain', 0x4d8a3a);
          for (let j = 0; j < 6; j++) b.add(ball(0.012, 6, 4), 'plain', tone, { at: [Math.cos(j * 1.05) * 0.014, 0.072, Math.sin(j * 1.05) * 0.014], scale: [1, 0.4, 1] });
          b.add(ball(0.009, 6, 5), 'plain', 0xf2c230, { at: [0, 0.075, 0] });
        }
      });
    }
  });
}

/** The world around an open-air area: far enough to be scenery, near enough to close the horizon. */
export function addBackdrop(b: Batch, env: Environment, share: number): void {
  if (!env.backdrop) return;
  const cx = env.area.w / 2;
  const cy = env.area.d / 2;
  const R = Math.max(env.area.w, env.area.d) / 2;
  const ring = (n: number, r: number, spread: number, make: (i: number) => void) => {
    const m = Math.round(n * share);
    for (let i = 0; i < m; i++) {
      const a = ((i + hash(i, 30, 1) * 0.6) / m) * Math.PI * 2;
      const rr = r + hash(i, 31, 1) * spread;
      b.within({ at: [cx + Math.cos(a) * rr, 0, -(cy + Math.sin(a) * rr)], turn: [0, a + Math.PI / 2, 0] }, () => make(i));
    }
  };
  const wood = (n: number, r: number, spread: number, colour: number) => ring(n, r, spread, (i) => tree(b, 1.8 + hash(i, 32, 1) * 1.4, 2.6 + hash(i, 33, 1) * 1.8, shade(colour, 0.8 + hash(i, 34, 1) * 0.4), i));
  if (env.backdrop === 'trees') {
    ring(26, R * 1.75, 0.4, (i) => bush(b, 2.6, 0.9, 1.1, shade(0x4d8240, 0.85 + (i % 3) * 0.1), i));
    wood(20, R * 2.3, 3, 0x4f8a3f);
  } else if (env.backdrop === 'fields') {
    ring(22, R * 2.1, 3, (i) => b.within({ at: [0, 0.45, 0], turn: lying('x') }, () => void b.add(drum(0.45, 0.9, 24, 0.05), 'straw', i % 2 ? 0xe0c566 : 0xd8bb58)));
    wood(26, R * 3.2, 5, 0x587f38);
  } else {
    // House fronts or halls in a ring, windows and roofs.
    const site = env.backdrop === 'site';
    ring(site ? 11 : 15, R * 2.35, 1.2, (i) => {
      const w = 3.4 + hash(i, 35, 1) * 1.4;
      const h = 2.6 + hash(i, 36, 1) * 1.8;
      const wall = [0xd9b48f, 0xc98f6b, 0xdcd3bd, 0xb9c4c0, 0xb5654a][i % 5] as number;
      b.add(softBox(w, h, 2.4, 0.02), site ? 'concrete' : i % 5 === 4 ? 'brick' : 'plaster', site ? 0xb9b4a8 : wall, { at: [0, h / 2, 0] });
      if (!site) b.add(hull([{ x: -w * 0.53, lo: 0, hi: 1.1, half: 1.45, p: 1.2 }, { x: w * 0.53, lo: 0, hi: 1.1, half: 1.45, p: 1.2 }], 8), 'brick', 0x9a4a35, { at: [0, h - 0.5, 0] });
      for (let u = 0; u < 3; u++) for (let v = 0; v < Math.floor(h / 1.3); v++) for (const s of [-1, 1]) {
        b.add(softBox(0.62, 0.8, 0.05, 0.01), 'glass', site ? 0x3c4a55 : 0x4c6a80, { at: [(u - 1) * w * 0.3, 0.9 + v * 1.3, s * 1.2] });
        b.add(softBox(0.74, 0.08, 0.1, 0.01), 'plain', 0xf2efe8, { at: [(u - 1) * w * 0.3, 0.47 + v * 1.3, s * 1.22] });
      }
    });
    wood(site ? 6 : 12, R * 1.95, 0.6, site ? 0x6f8a4a : 0xa8792f);
  }
}
