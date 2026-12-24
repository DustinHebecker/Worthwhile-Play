/**
 * Materials drawn by code (pure, no image files): every texture is a seamless square of `SIZE` pixels computed from noise and
 * simple patterns. Pixels are factors on the environment's colour (`FLAT` = unchanged), so one texture serves many colours;
 * a height per pixel gives bumps. The same input gives the same texture everywhere.
 */
export const LOOKS = ['plain', 'parquet', 'boards', 'paving', 'tiles', 'asphalt', 'concrete', 'grass', 'gravel', 'sand', 'earth', 'mud', 'water', 'carpet', 'leaves', 'dust', 'plywood', 'wood', 'brick', 'plaster', 'wallpaper', 'fabric', 'foliage', 'straw', 'metal', 'gloss', 'rubber', 'glass', 'glow'] as const;
export type Look = (typeof LOOKS)[number];

/** Looks drawn as plain colour: their character is how they shine. */
export const UNTEXTURED: ReadonlySet<Look> = new Set<Look>(['plain', 'gloss', 'glass', 'glow', 'rubber']);

/** Pixel value that leaves the colour as it is (brighter values lighten it). */
export const FLAT = 200;

export interface Finish {
  /** Side length of one texture square in the world, m. */
  readonly size: number;
  /** 0 mirror … 1 matt. */
  readonly rough: number;
  readonly metal?: number;
  /** Strength of the bumps. */
  readonly bump?: number;
}
export const FINISH: Readonly<Record<Look, Finish>> = {
  plain: { size: 1, rough: 0.7 },
  parquet: { size: 1.6, rough: 0.42, bump: 0.5 },
  boards: { size: 1.8, rough: 0.8, bump: 1 },
  paving: { size: 1.2, rough: 0.9, bump: 1.2 },
  tiles: { size: 1, rough: 0.22, bump: 0.8 },
  asphalt: { size: 0.6, rough: 0.95, bump: 0.8 },
  concrete: { size: 2, rough: 0.75, bump: 0.3 },
  grass: { size: 0.55, rough: 1, bump: 1 },
  gravel: { size: 0.7, rough: 0.95, bump: 2 },
  sand: { size: 0.8, rough: 1, bump: 1.2 },
  earth: { size: 0.8, rough: 1, bump: 1 },
  mud: { size: 1.1, rough: 0.55, bump: 1.4 },
  water: { size: 0.8, rough: 0.06, bump: 0.5 },
  carpet: { size: 0.32, rough: 1, bump: 1.6 },
  leaves: { size: 0.9, rough: 0.7, bump: 1 },
  dust: { size: 1.4, rough: 1, bump: 0.4 },
  plywood: { size: 1.2, rough: 0.75, bump: 0.4 },
  wood: { size: 0.8, rough: 0.6, bump: 0.6 },
  brick: { size: 0.6, rough: 0.95, bump: 1.6 },
  plaster: { size: 1, rough: 0.95, bump: 0.5 },
  wallpaper: { size: 0.8, rough: 0.95 },
  fabric: { size: 0.18, rough: 1, bump: 1 },
  foliage: { size: 0.4, rough: 0.9, bump: 1.6 },
  straw: { size: 0.4, rough: 1, bump: 1.6 },
  metal: { size: 0.6, rough: 0.38, metal: 0.75, bump: 0.2 },
  gloss: { size: 1, rough: 0.25 },
  rubber: { size: 1, rough: 0.9 },
  glass: { size: 1, rough: 0.05, metal: 0.1 },
  glow: { size: 1, rough: 1 }
};

const TAU = Math.PI * 2;
/** Hash of a lattice point, 0 … 1. */
export function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const wrap = (i: number, n: number): number => ((i % n) + n) % n;
const smooth = (t: number): number => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Smooth noise with period `px` × `py` lattice cells over the unit square, 0 … 1. */
export function noise(u: number, v: number, px: number, py: number, seed: number): number {
  const x = u * px;
  const y = v * py;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = smooth(x - xi);
  const fy = smooth(y - yi);
  const at = (i: number, j: number) => hash(wrap(i, px), wrap(j, py), seed);
  return mix(mix(at(xi, yi), at(xi + 1, yi), fx), mix(at(xi, yi + 1), at(xi + 1, yi + 1), fx), fy);
}
const fbm = (u: number, v: number, px: number, py: number, seed: number, octaves = 4): number => {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise(u, v, px << o, py << o, seed + o * 17);
    norm += amp;
    amp *= 0.5;
  }
  return sum / norm;
};
/** Distances to the nearest and second-nearest random point (period n) and the nearest one's id, for pebbles and leaves. */
function cells(u: number, v: number, n: number, seed: number): { readonly d: number; readonly edge: number; readonly id: number } {
  const x = u * n;
  const y = v * n;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let a = 9;
  let b = 9;
  let id = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const cx = wrap(xi + i, n);
      const cy = wrap(yi + j, n);
      const dx = xi + i + hash(cx, cy, seed) - x;
      const dy = yi + j + hash(cx, cy, seed + 1) - y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < a) {
        b = a;
        a = d;
        id = hash(cx, cy, seed + 2);
      } else if (d < b) b = d;
    }
  return { d: a, edge: b - a, id };
}

/** One pixel: brightness factor, height 0 … 1 and an optional colour shift (red, green, blue factors). */
interface Texel {
  readonly s: number;
  readonly h: number;
  readonly t?: readonly [number, number, number];
}
type Pattern = (u: number, v: number) => Texel;

/** Planks along u: `rows` across, joints every `length` of the square, each with its own shade and grain. */
const planks =
  (rows: number, perRow: number, grain: number, gap: number, seed: number): Pattern =>
  (u, v) => {
    const r = Math.floor(v * rows);
    const shift = hash(r, 0, seed);
    const x = (u + shift) * perRow;
    const c = wrap(Math.floor(x), perRow);
    const fv = v * rows - r;
    const fu = x - Math.floor(x);
    const edge = Math.min(fv, 1 - fv) / (gap * rows);
    const end = Math.min(fu, 1 - fu) / (gap * perRow);
    const joint = Math.min(1, edge, end);
    const tone = hash(r, c, seed + 3);
    const fibre = noise(u + tone, v, 4, rows * 24, seed + 5) * 0.6 + fbm(u, v + tone, 3, rows * 6, seed + 7, 2) * 0.4;
    const s = (0.86 + tone * 0.26 + (fibre - 0.5) * grain) * (0.45 + 0.55 * joint);
    return { s, h: joint * 0.8 + fibre * 0.2, t: [1, 1 - tone * 0.05, 1 - tone * 0.12] };
  };
const slabs =
  (n: number, gap: number, blotch: number, light: boolean, seed: number): Pattern =>
  (u, v) => {
    const x = u * n;
    const y = v * n;
    const fx = x - Math.floor(x);
    const fy = y - Math.floor(y);
    const edge = Math.min(1, Math.min(fx, 1 - fx, fy, 1 - fy) / (gap * n));
    const tone = hash(wrap(Math.floor(x), n), wrap(Math.floor(y), n), seed);
    const f = fbm(u, v, 8, 8, seed + 3);
    const face = 0.94 + tone * 0.12 + (f - 0.5) * blotch;
    return { s: edge < 1 ? mix(light ? 0.78 : 0.5, face, smooth(edge)) : face, h: smooth(edge) * 0.85 + f * 0.15 };
  };

const PATTERNS: Readonly<Partial<Record<Look, Pattern>>> = {
  parquet: planks(8, 2, 0.28, 0.004, 11),
  boards: planks(7, 1, 0.5, 0.009, 23),
  plywood: (u, v) => {
    const p = slabs(1, 0.006, 0, false, 5)(u, v);
    const g = noise(u, v, 5, 60, 7) * 0.5 + fbm(u, v, 2, 9, 9, 3) * 0.5;
    return { s: p.s * (0.82 + g * 0.36), h: p.h * 0.8 + g * 0.2 };
  },
  wood: (u, v) => {
    const g = fbm(u, v, 2, 14, 31, 4);
    const ring = 0.5 + 0.5 * Math.sin((v * 9 + g * 1.6) * TAU);
    return { s: 0.8 + g * 0.28 + ring * 0.1, h: g * 0.7 + ring * 0.3 };
  },
  paving: slabs(3, 0.012, 0.35, false, 41),
  tiles: slabs(4, 0.008, 0.05, true, 43),
  asphalt: (u, v) => {
    const c = cells(u, v, 46, 51);
    const big = fbm(u, v, 3, 3, 53);
    return { s: 0.78 + c.id * 0.34 + (big - 0.5) * 0.3, h: 1 - Math.min(1, c.d * 1.3) };
  },
  concrete: (u, v) => {
    const f = fbm(u, v, 4, 4, 61, 5);
    const fine = noise(u, v, 90, 90, 63);
    const crack = Math.abs(fbm(u, v, 3, 3, 67) - 0.5) < 0.006 ? 0.72 : 1;
    const j = Math.min(u, 1 - u, v, 1 - v) < 0.006 ? 0.6 : 1;
    return { s: (0.84 + f * 0.26 + fine * 0.07) * crack * j, h: 0.5 + fine * 0.3 - (1 - crack) - (1 - j) };
  },
  grass: (u, v) => {
    const big = fbm(u, v, 4, 4, 71);
    const blade = Math.max(noise(u + v * 0.25, v, 70, 22, 73), noise(u - v * 0.5, v, 62, 18, 75), noise(u, v, 48, 48, 79) * 0.9);
    const dry = Math.max(0, noise(u, v, 26, 26, 77) - 0.72) * 2;
    return { s: 0.42 + blade * 0.68 + (big - 0.5) * 0.35, h: blade, t: [0.94 + dry * 0.5 + big * 0.14, 1, 0.86] };
  },
  gravel: (u, v) => {
    const c = cells(u, v, 17, 81);
    const small = cells(u, v, 41, 83);
    const dome = Math.min(1, c.edge * 2.4);
    return { s: (0.42 + dome * 0.42) * (0.8 + c.id * 0.45) + small.id * 0.08, h: dome * 0.85 + small.id * 0.15, t: [1 + (c.id - 0.5) * 0.12, 1, 1 - (c.id - 0.5) * 0.1] };
  },
  sand: (u, v) => {
    const f = fbm(u, v, 3, 3, 91);
    const wave = 0.5 + 0.5 * Math.sin((v * 11 + f * 2.2) * TAU);
    const grain = hash(Math.floor(u * 256), Math.floor(v * 256), 93);
    return { s: 0.86 + wave * 0.12 + (f - 0.5) * 0.2 + (grain - 0.5) * 0.16, h: wave * 0.7 + grain * 0.3 };
  },
  earth: (u, v) => {
    const f = fbm(u, v, 5, 5, 101, 5);
    const c = cells(u, v, 13, 103);
    const stone = c.id > 0.72 && c.d < 0.26 ? 1 : 0;
    return { s: 0.7 + f * 0.5 + stone * 0.22, h: f * 0.7 + stone * 0.3 };
  },
  mud: (u, v) => {
    const f = fbm(u, v, 5, 5, 111, 4);
    const rut = 0.5 + 0.5 * Math.sin((u * 6 + f * 1.8) * TAU);
    return { s: 0.62 + f * 0.45 + rut * 0.12, h: f * 0.6 + rut * 0.4 };
  },
  water: (u, v) => {
    const f = fbm(u, v, 6, 6, 121, 3);
    return { s: 0.92 + f * 0.2, h: f };
  },
  carpet: (u, v) => {
    const x = u * 22;
    const y = v * 22;
    const row = Math.floor(y) % 2;
    const fx = x + row * 0.5 - Math.floor(x + row * 0.5) - 0.5;
    const fy = y - Math.floor(y) - 0.5;
    const loop = Math.max(0, 1 - (fx * fx + fy * fy) * 4);
    const f = fbm(u, v, 5, 5, 131);
    return { s: 0.62 + loop * 0.42 + (f - 0.5) * 0.2, h: loop };
  },
  leaves: (u, v) => {
    const top = cells(u, v, 9, 141);
    const low = cells(u + 0.37, v + 0.19, 12, 143);
    const c = top.edge > 0.12 ? top : low;
    const vein = Math.min(1, c.edge * 5);
    // Yellow, orange, red-brown and brown leaves.
    const t: readonly [number, number, number] = c.id < 0.3 ? [1.25, 1.35, 0.7] : c.id < 0.6 ? [1.2, 0.95, 0.6] : c.id < 0.8 ? [1.05, 0.62, 0.6] : [0.75, 0.75, 0.9];
    return { s: 0.55 + vein * 0.5, h: vein * (top.edge > 0.12 ? 1 : 0.6), t };
  },
  dust: (u, v) => {
    const b = planks(6, 1, 0.3, 0.008, 23)(u, v);
    const f = fbm(u, v, 5, 5, 151, 4);
    const cover = smooth(Math.min(1, Math.max(0, f * 1.8 - 0.3)));
    return { s: mix(b.s * 0.8, 1.02 + (f - 0.5) * 0.1, cover), h: mix(b.h, 0.8, cover) };
  },
  brick: (u, v) => {
    const y = v * 8;
    const r = Math.floor(y);
    const x = u * 3 + (r % 2) * 0.5;
    const fx = x - Math.floor(x);
    const fy = y - r;
    const edge = Math.min(1, Math.min(fx, 1 - fx) / 0.03, Math.min(fy, 1 - fy) / 0.08);
    const tone = hash(r, wrap(Math.floor(x), 3), 161);
    const f = fbm(u, v, 14, 14, 163, 3);
    return edge < 1 ? { s: 1.12, h: 0, t: [0.98, 1.2, 1.3] } : { s: 0.78 + tone * 0.32 + (f - 0.5) * 0.3, h: 0.8 + f * 0.2 };
  },
  plaster: (u, v) => {
    const f = fbm(u, v, 12, 12, 171, 4);
    return { s: 0.95 + (f - 0.5) * 0.12, h: f };
  },
  wallpaper: (u, v) => {
    const stripe = Math.floor(u * 8) % 2;
    const dx = u * 8 - Math.floor(u * 8) - 0.5;
    const dy = v * 8 + stripe * 0.5 - Math.floor(v * 8 + stripe * 0.5) - 0.5;
    const dot = dx * dx + dy * dy < 0.02 ? 0.12 : 0;
    return { s: 0.98 + stripe * 0.045 - dot, h: 0.5 };
  },
  fabric: (u, v) => {
    const a = 0.5 + 0.5 * Math.sin(u * 24 * TAU);
    const b = 0.5 + 0.5 * Math.sin(v * 24 * TAU);
    const over = (Math.floor(u * 24) + Math.floor(v * 24)) % 2 ? a : b;
    return { s: 0.82 + over * 0.24, h: over };
  },
  foliage: (u, v) => {
    const c = cells(u, v, 12, 181);
    const lit = Math.min(1, c.edge * 2.2);
    return { s: 0.4 + lit * 0.45 + c.id * 0.35, h: lit, t: [0.9 + c.id * 0.25, 1, 0.8] };
  },
  straw: (u, v) => {
    const a = noise(u + v * 0.5, v, 12, 60, 191);
    const b = noise(u - v * 0.5, v, 14, 52, 193);
    const s = Math.max(a, b);
    return { s: 0.45 + s * 0.7, h: s };
  },
  metal: (u, v) => {
    const brushed = noise(u, v, 3, 120, 201);
    const f = fbm(u, v, 4, 4, 203);
    return { s: 0.9 + brushed * 0.12 + (f - 0.5) * 0.12, h: brushed };
  }
};

export interface Pixels {
  readonly size: number;
  /** RGBA, 8 bit. */
  readonly colour: Uint8Array;
  /** Height per pixel, 0 … 1. */
  readonly height: Float32Array;
}

/** Computes a look's texture (null for untextured looks). */
export function drawLook(look: Look, size: number): Pixels | null {
  const pattern = PATTERNS[look];
  if (!pattern) return null;
  const colour = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  const byte = (f: number) => Math.max(0, Math.min(255, Math.round(f * FLAT)));
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const p = pattern((i + 0.5) / size, (j + 0.5) / size);
      const k = j * size + i;
      const [r, g, b] = p.t ?? [1, 1, 1];
      colour[k * 4] = byte(p.s * r);
      colour[k * 4 + 1] = byte(p.s * g);
      colour[k * 4 + 2] = byte(p.s * b);
      colour[k * 4 + 3] = 255;
      height[k] = Math.max(0, Math.min(1, p.h));
    }
  return { size, colour, height };
}

/** Normal map (RGBA) from heights: the slope towards the neighbours, seamless. */
export function drawNormals(p: Pixels, strength: number): Uint8Array {
  const n = p.size;
  const out = new Uint8Array(n * n * 4);
  const at = (i: number, j: number) => p.height[wrap(j, n) * n + wrap(i, n)] as number;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const dx = (at(i - 1, j) - at(i + 1, j)) * strength * 2;
      const dy = (at(i, j - 1) - at(i, j + 1)) * strength * 2;
      const l = Math.sqrt(dx * dx + dy * dy + 1);
      const k = (j * n + i) * 4;
      out[k] = Math.round(((dx / l) * 0.5 + 0.5) * 255);
      out[k + 1] = Math.round(((dy / l) * 0.5 + 0.5) * 255);
      out[k + 2] = Math.round(((1 / l) * 0.5 + 0.5) * 255);
      out[k + 3] = 255;
    }
  return out;
}
