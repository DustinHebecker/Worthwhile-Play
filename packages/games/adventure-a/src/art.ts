import { svg, type ArtProvider, type AdventureState, type Scene } from '@wp/adventure-engine';
import { SHAPES } from './structure';
import { ART_LATE_A } from './art-late-a';
import { ART_LATE_B } from './art-late-b';
import { ART_LATE_C } from './art-late-c';
import { ART_NORTH } from './art-north';
import { ART_DEEP } from './art-deep';
import { ART_FINALE } from './art-finale';

/**
 * Code-drawn scenes for Adventure A (owner decision Q1: vector art drawn in code, swappable later).
 * Style: a "paper diorama" — flat shapes in several depth layers, a restricted dusk palette, crisp edges with
 * rim highlights, and texture drawn as fine lines (wood grain, stone joints, roof tiles). Mist is only a light
 * hint near the horizon. Objects are drawn where the structure puts their hotspots (`SHAPES`) and carry a
 * warmer rim light than the decoration around them; a changed state (lamp taken, chain open, key fished out,
 * beam levered aside, bell roped, warden called, gate open, a card read, the stacks unlocked, the furnace opened, the hound beaten, the records opened, the water-gate unchained and lifted, the punt pole taken, a paddle or the weir opened, the lock filled or emptied, the eels circling, rising, dragging or gone) changes the picture. Pictures carry no information
 * that the text does not: they are decoration for sighted players. Irregular scatter uses a deterministic hash,
 * so a scene always draws the same.
 *
 * Texture is batched into few `<path>` elements with many sub-paths, which keeps the node count low.
 */

type Attrs = Record<string, string | number>;
type Stop = readonly [number, string, number?];

export const g = (attrs: Attrs, ...children: SVGElement[]): SVGGElement => {
  const el = svg('g', attrs);
  el.append(...children);
  return el;
};
export const rect = (x: number, y: number, w: number, h: number, fill: string, extra: Attrs = {}) => svg('rect', { x, y, width: w, height: h, fill, ...extra });
export const path = (d: string, fill: string, extra: Attrs = {}) => svg('path', { d, fill, ...extra });
export const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string, extra: Attrs = {}) => svg('ellipse', { cx, cy, rx, ry, fill, ...extra });
/** A stroked, unfilled path (texture lines, ropes, outlines). */
export const line = (d: string, color: string, width: number, extra: Attrs = {}) =>
  path(d, 'none', { stroke: color, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...extra });

export function linear(id: string, stops: readonly Stop[], vertical = true): SVGLinearGradientElement {
  const grad = svg('linearGradient', vertical ? { id, x1: 0, y1: 0, x2: 0, y2: 1 } : { id, x1: 0, y1: 0, x2: 1, y2: 0 });
  for (const [offset, color, opacity] of stops) grad.append(svg('stop', { offset, 'stop-color': color, 'stop-opacity': opacity ?? 1 }));
  return grad;
}
export function radial(id: string, stops: readonly Stop[]): SVGRadialGradientElement {
  const grad = svg('radialGradient', { id });
  for (const [offset, color, opacity] of stops) grad.append(svg('stop', { offset, 'stop-color': color, 'stop-opacity': opacity ?? 1 }));
  return grad;
}
export const defs = (...children: SVGElement[]): SVGDefsElement => {
  const d = svg('defs');
  d.append(...children);
  return d;
};
export function clip(id: string, d: string): SVGClipPathElement {
  const c = svg('clipPath', { id });
  c.append(path(d, '#000'));
  return c;
}

// ---------------------------------------------------------------------------------------------------------
// Geometry helpers (all return path data strings, so many shapes share one element).

export const r1 = (v: number): number => Math.round(v * 10) / 10;
export const range = (count: number): number[] => Array.from({ length: count }, (_, i) => i);
/** Deterministic pseudo-random value in [0, 1) for decorative scatter. */
export const hash = (i: number, k = 0): number => {
  const v = Math.sin(i * 127.1 + k * 311.7 + 0.5) * 43758.5453;
  return v - Math.floor(v);
};
export const seg = (x1: number, y1: number, x2: number, y2: number): string => `M${r1(x1)} ${r1(y1)}L${r1(x2)} ${r1(y2)}`;
export const ell = (cx: number, cy: number, rx: number, ry: number): string =>
  `M${r1(cx - rx)} ${r1(cy)}a${r1(rx)} ${r1(ry)} 0 1 0 ${r1(2 * rx)} 0a${r1(rx)} ${r1(ry)} 0 1 0 ${r1(-2 * rx)} 0Z`;
export const box = (x: number, y: number, w: number, h: number): string => `M${r1(x)} ${r1(y)}h${r1(w)}v${r1(h)}h${r1(-w)}Z`;

/** Gently wavy grain lines inside a box (horizontal unless `vertical`). */
export function grain(x: number, y: number, w: number, h: number, count: number, seed: number, vertical = false): string {
  return range(count)
    .map((i) => {
      const t = (i + 0.3 + hash(i, seed) * 0.4) / count;
      const a = hash(i, seed + 1) * 0.3;
      const b = 1 - hash(i, seed + 2) * 0.3;
      const wob = (hash(i, seed + 3) - 0.5) * 6;
      if (vertical) {
        const xx = x + w * t;
        return `M${r1(xx)} ${r1(y + h * a)}Q${r1(xx + wob)} ${r1(y + (h * (a + b)) / 2)} ${r1(xx)} ${r1(y + h * b)}`;
      }
      const yy = y + h * t;
      return `M${r1(x + w * a)} ${r1(yy)}Q${r1(x + (w * (a + b)) / 2)} ${r1(yy + wob)} ${r1(x + w * b)} ${r1(yy)}`;
    })
    .join('');
}

/** Board seams plus grain for a surface of vertical (or horizontal) boards. */
export function boards(x: number, y: number, w: number, h: number, boardW: number, seed: number, vertical = true): { seams: string; grain: string } {
  const n = Math.max(1, Math.round((vertical ? w : h) / boardW));
  const size = (vertical ? w : h) / n;
  let seams = '';
  let gr = '';
  for (let i = 0; i < n; i++) {
    if (vertical) {
      if (i > 0) seams += seg(x + i * size, y, x + i * size, y + h);
      gr += grain(x + i * size + 4, y, size - 8, h, 2, seed + i * 7, true);
    } else {
      if (i > 0) seams += seg(x, y + i * size, x + w, y + i * size);
      gr += grain(x, y + i * size + 3, w, size - 6, 2, seed + i * 7);
    }
  }
  return { seams, grain: gr };
}

/** Running-bond stone joints inside a box. */
export function masonry(x: number, y: number, w: number, h: number, rowH: number, stoneW: number, seed: number): string {
  let d = '';
  for (let r = 0; r * rowH < h - 2; r++) {
    const top = y + r * rowH;
    const bottom = Math.min(top + rowH, y + h);
    if (r > 0) d += seg(x, top, x + w, top);
    let sx = x + (r % 2 ? stoneW / 2 : stoneW * 0.2) + hash(r, seed) * stoneW * 0.3;
    for (let k = 0; sx < x + w - 6; k++) {
      if (sx > x + 6) d += seg(sx, top, sx, bottom);
      sx += stoneW * (0.75 + hash(k, seed + r * 3) * 0.5);
    }
  }
  return d;
}

/** Scalloped tile rows on a roof face that runs from a top edge (xl0..xr0 at y0) to an eave (xl1..xr1 at y1). */
export function tiles(xl0: number, xr0: number, y0: number, xl1: number, xr1: number, y1: number, rowH: number, tileW: number): string {
  let d = '';
  for (let y = y0 + rowH; y <= y1 + 0.1; y += rowH) {
    const f = (y - y0) / (y1 - y0);
    const a = xl0 + (xl1 - xl0) * f;
    const b = xr0 + (xr1 - xr0) * f;
    const off = (Math.round((y - y0) / rowH) % 2) * (tileW / 2);
    d += `M${r1(a)} ${r1(y)}`;
    let x = a;
    if (off > 0) {
      d += `q${r1(off / 2)} ${r1(rowH * 0.45)} ${r1(off)} 0`;
      x += off;
    }
    for (; x + tileW <= b + 0.1; x += tileW) d += `q${r1(tileW / 2)} ${r1(rowH * 0.45)} ${r1(tileW)} 0`;
  }
  return d;
}

/** A flat cloud: a union of ellipses. */
export const cloud = (x: number, y: number, w: number, seed: number): string =>
  range(5)
    .map((i) => ell(x + w * (0.12 + i * 0.19), y - hash(i, seed) * w * 0.06, w * (0.12 + hash(i, seed + 1) * 0.06), w * (0.045 + hash(i, seed + 2) * 0.03)))
    .join('') + ell(x + w / 2, y + w * 0.02, w * 0.5, w * 0.035);

/** Small birds in flight as two-arc strokes. */
export const birds = (pts: readonly (readonly [number, number, number])[]): string =>
  pts.map(([x, y, s]) => `M${x - s} ${y}q${s / 2} ${-s * 0.6} ${s} 0q${s / 2} ${-s * 0.6} ${s} 0`).join('');

/** Grass tufts scattered along a line from (x0, y0) to (x1, y1). */
export function tufts(x0: number, y0: number, x1: number, y1: number, count: number, size: number, seed: number): string {
  let d = '';
  for (let i = 0; i < count; i++) {
    const t = (i + hash(i, seed)) / count;
    const bx = x0 + (x1 - x0) * t;
    const by = y0 + (y1 - y0) * t;
    const s = size * (0.6 + hash(i, seed + 1) * 0.6);
    for (let j = -2; j <= 2; j++) {
      const lean = (hash(i * 5 + j, seed + 2) - 0.5) * s * 0.5;
      d += `M${r1(bx + j * s * 0.12)} ${r1(by)}q${r1(j * s * 0.15)} ${r1(-s * 0.5)} ${r1(j * s * 0.35 + lean)} ${r1(-s * (0.7 + hash(i + j, seed + 3) * 0.5))}`;
    }
  }
  return d;
}

/** Reed stems and their seed heads, rising from a base line. */
export function reeds(x0: number, x1: number, base: number, minH: number, maxH: number, count: number, seed: number): { stems: string; heads: string } {
  let stems = '';
  let heads = '';
  for (let i = 0; i < count; i++) {
    const x = x0 + ((x1 - x0) * (i + hash(i, seed))) / count;
    const h = minH + (maxH - minH) * hash(i, seed + 1);
    const lean = (hash(i, seed + 2) - 0.5) * 40;
    stems += `M${r1(x)} ${base}q${r1(lean * 0.2)} ${r1(-h * 0.5)} ${r1(lean)} ${r1(-h)}`;
    if (hash(i, seed + 3) > 0.45) heads += ell(x + lean, base - h + 14, 5, 15);
    else stems += `M${r1(x)} ${base - 8}q${r1(-lean * 0.8 - 18)} ${r1(-h * 0.3)} ${r1(-lean - 30)} ${r1(-h * 0.55)}`;
  }
  return { stems, heads };
}

/** Short horizontal ripple strokes in a band of water; longer towards the viewer. */
export function ripples(x0: number, x1: number, y0: number, y1: number, count: number, seed: number): string {
  let d = '';
  for (let i = 0; i < count; i++) {
    const v = (i + hash(i, seed)) / count;
    const y = y0 + (y1 - y0) * v;
    const len = 14 + 110 * v * (0.4 + hash(i, seed + 1) * 0.6);
    const x = x0 + (x1 - x0 - len) * hash(i, seed + 2);
    d += `M${r1(x)} ${r1(y)}q${r1(len / 2)} ${r1(-2 - v * 2)} ${r1(len)} 0`;
  }
  return d;
}

/** Chain links along a quadratic curve. */
export function chainLinks(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, count: number): string {
  return range(count + 1)
    .map((i) => {
      const t = i / count;
      const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
      const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
      return i % 2 ? ell(x, y, 3, 6) : ell(x, y, 7, 4);
    })
    .join('');
}

/** Rising chimney smoke: puffs that grow and drift. */
export const smoke = (x: number, y: number, seed: number, count = 6): string =>
  range(count)
    .map((i) => ell(x + i * i * 2.6 + (hash(i, seed) - 0.5) * 6, y - i * 18, 5 + i * 2.4, 4 + i * 1.6))
    .join('');

/** A window with frame, glazing bars and sill; lit windows glow warm. */
export function windowPane(x: number, y: number, w: number, h: number, lit: boolean, frame = '#2a211a'): SVGGElement {
  return g(
    {},
    lit ? ellipse(x + w / 2, y + h / 2, w * 1.4, h * 1.2, 'url(#adva-winglow)') : g({}),
    rect(x - 6, y - 6, w + 12, h + 12, frame),
    rect(x, y, w, h, lit ? '#f3c071' : '#28303d'),
    lit ? rect(x, y + h * 0.55, w, h * 0.45, '#d9893f', { opacity: 0.55 }) : path(`M${x + 4} ${y + h * 0.5}l${w * 0.4} ${-h * 0.4}l0 ${h * 0.18}l${-w * 0.4} ${h * 0.4}Z`, '#5a6680', { opacity: 0.55 }),
    line(seg(x + w / 2, y, x + w / 2, y + h) + seg(x, y + h / 2, x + w, y + h / 2), frame, 4),
    rect(x - 10, y + h + 5, w + 20, 7, '#3a2c21'),
    line(seg(x - 9, y + h + 5.5, x + w + 9, y + h + 5.5), '#8a6c4e', 1.5)
  );
}

/** A standing barrel with staves, hoops and a rim highlight; `base` is the bottom edge. */
export function barrel(x: number, base: number, w: number, h: number, seed: number): SVGGElement {
  const top = base - h;
  const bulge = w * 0.08;
  const staves = range(4)
    .map((i) => {
      const sx = x + (w * (i + 1)) / 5;
      const q = (sx - (x + w / 2)) * 0.25;
      return `M${r1(sx)} ${top + 3}q${r1(q)} ${h / 2} 0 ${h - 4}`;
    })
    .join('');
  return g(
    {},
    ellipse(x + w / 2, base, w * 0.65, 6, '#0b0d12', { opacity: 0.35 }),
    path(`M${x} ${top}Q${x - bulge} ${top + h / 2} ${x} ${base}L${x + w} ${base}Q${x + w + bulge} ${top + h / 2} ${x + w} ${top}Z`, '#6a4c33'),
    line(staves + grain(x + 4, top, w - 8, h, 3, seed, true), '#4a3424', 1.5),
    line(`M${x - 2} ${r1(top + h * 0.22)}h${w + 4}M${x - 3} ${r1(top + h * 0.78)}h${w + 6}`, '#2b2724', 5),
    ellipse(x + w / 2, top, w / 2, 6, '#4a3424', { stroke: '#8a6c4e', 'stroke-width': 2 }),
    line(`M${x + 3} ${top + 6}Q${x - bulge + 4} ${top + h / 2} ${x + 3} ${base - 4}`, '#9a7a58', 2, { opacity: 0.7 })
  );
}

/** A wooden crate with frame boards, a diagonal brace and nails. */
export function crate(x: number, y: number, w: number, h: number, seed: number): SVGGElement {
  const nails = [ell(x + 6, y + 6, 1.6, 1.6), ell(x + w - 6, y + 6, 1.6, 1.6), ell(x + 6, y + h - 6, 1.6, 1.6), ell(x + w - 6, y + h - 6, 1.6, 1.6)].join('');
  const b = boards(x, y, w, h, h / 3, seed, false);
  return g(
    {},
    ellipse(x + w / 2, y + h, w * 0.6, 5, '#0b0d12', { opacity: 0.35 }),
    rect(x, y, w, h, '#7a5a3c'),
    line(b.seams, '#4a3424', 2),
    line(b.grain, '#5f452f', 1.2),
    line(seg(x + 6, y + h - 6, x + w - 6, y + 6), '#4a3424', 6),
    rect(x, y, w, h, 'none', { stroke: '#4a3424', 'stroke-width': 6 }),
    line(seg(x + 2, y + 1.5, x + w - 2, y + 1.5), '#a8865f', 2),
    path(nails, '#2b2724')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Shared palette bits.

export const SHADOW = '#0b0d12';
export const DARK_WOOD = '#3a2c21';
export const RIM = '#f2d3a0'; // warm rim light: marks objects you can interact with

/** A soft horizontal mist band (a light hint only). */
export const mist = (id: string, y: number, h: number, opacity: number) => rect(-50, y, 1700, h, `url(#${id})`, { opacity, rx: h / 2 });

// ---------------------------------------------------------------------------------------------------------
// Jetty

/** Drowned towers far out in the lake (the goal of the adventure). */
export function towers(): SVGGElement {
  const c = '#46505f';
  const slits = [box(312, 400, 5, 12), box(312, 430, 5, 12), box(398, 350, 8, 16), box(398, 390, 8, 16), box(398, 430, 8, 14), box(482, 415, 5, 12), box(1196, 380, 8, 16), box(1196, 420, 8, 14)].join('');
  return g(
    {},
    path('M300 470 L300 380 L318 350 L336 380 L336 470 Z M380 470 L380 330 L404 290 L428 330 L428 470 Z M470 470 L470 400 L486 375 L502 400 L502 470 Z M1180 470 L1180 360 L1193 340 L1200 352 L1207 334 L1220 360 L1220 470 Z', c),
    path(slits, '#262d38'),
    line('M336 382 L336 470 M428 332 L428 470 M502 402 L502 470 M1180 362 L1180 470', '#b9927c', 2, { opacity: 0.6 }),
    line('M380 360 h48 M300 410 h36 M1180 400 h40', '#3a4250', 3)
  );
}

export function jetty(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.jetty;
  const lampTaken = state.items.includes('lamp') || state.used.includes('lamp');
  const chainOpen = (state.flags['chain-open'] ?? 0) > 0;
  const lampAtBow = (state.flags['keeper-ready'] ?? 0) > 0;
  const k = s.keeper;
  const bx = s.boat.x;
  const by = s.boat.y;

  // The jetty deck: back edge from (0, 690) to (1350, 650), front edge from (0, 760) to (1400, 700).
  const back = (x: number) => 690 - (40 * x) / 1350;
  const front = (x: number) => 760 - (60 * x) / 1400;
  let seams = '';
  let deckGrain = '';
  let nails = '';
  for (let i = 0; i <= 36; i++) {
    const xb = i * 37.5;
    const xf = (xb * 1400) / 1350;
    if (i > 0) seams += seg(xb, back(xb), xf, front(xf));
    if (i < 36) {
      for (const u of [0.3, 0.68]) {
        const ub = xb + 37.5 * (u + (hash(i, 7) - 0.5) * 0.12);
        const uf = (ub * 1400) / 1350;
        const v0 = 0.12 + hash(i, 8) * 0.2;
        const v1 = 0.75 + hash(i, 9) * 0.2;
        deckGrain += seg(ub + (uf - ub) * v0, back(ub) + (front(uf) - back(ub)) * v0, ub + (uf - ub) * v1, back(ub) + (front(uf) - back(ub)) * v1);
      }
      const nx = xb + 6;
      nails += ell(nx + 2, back(nx) + 6, 1.5, 1.1) + ell((nx * 1400) / 1350 + 1, front((nx * 1400) / 1350) - 6, 1.8, 1.3);
    }
  }
  const fasciaD = 'M0 760 L1400 700 L1400 722 L0 782 Z';
  const piles = [40, 300, 1160, 1330].map((x) => box(x, front(x) + 18, 20, 34)).join('');
  const pileRefl = [40, 300, 1160, 1330].map((x) => range(4).map((j) => box(x + 2 + j * 1.5 + (hash(j, x) - 0.5) * 10, front(x) + 58 + j * 11, 16 - j * 3, 3)).join('')).join('');

  // Boat (bow to the lock side). Hull outline and its clip.
  const hullD = `M${bx + 15} ${by + 55} Q${bx + 190} ${by + 102} ${bx + 380} ${by + 40} Q${bx + 355} ${by + 118} ${bx + 260} ${by + 148} Q${bx + 140} ${by + 170} ${bx + 40} ${by + 142} Z`;
  const gunwale = `M${bx + 15} ${by + 55} Q${bx + 190} ${by + 102} ${bx + 380} ${by + 40}`;
  const strakes = [16, 32, 50, 70].map((o) => `M${bx} ${by + 55 + o} Q${bx + 190} ${by + 102 + o} ${bx + 385} ${by + 40 + o}`).join('');
  const waterline = by + 142;

  const lamp = g(
    {},
    line('M391 270 q0 10 -1 14', '#2a211a', 3),
    ellipse(390, 284, 6, 5, 'none', { stroke: '#2a211a', 'stroke-width': 3 }),
    path('M378 292 L402 292 L398 284 L382 284 Z', '#2a211a'),
    path('M376 292 L404 292 L408 336 L372 336 Z', '#a3aab0', { stroke: '#2a211a', 'stroke-width': 4 }),
    path('M380 298 L388 298 L386 330 L377 330 Z', '#d8dde0', { opacity: 0.6 }),
    line('M390 293 L390 335 M383 293 L381 335 M397 293 L399 335', '#2a211a', 2),
    rect(368, 336, 44, 9, '#2a211a', { rx: 2 }),
    line('M373 292 L407 292 M369 337 L411 337', RIM, 2, { opacity: 0.8 })
  );

  const heron = g(
    {},
    line('M201 546 L204 512 M211 546 L208 512', '#252a33', 3),
    path('M250 515 Q242 484 214 480 Q192 480 186 496 Q194 514 222 518 Z', '#4b5465'),
    line('M196 500 Q214 492 240 506', '#8d96a8', 2),
    line('M193 490 Q177 472 191 456 Q205 441 193 428', '#4b5465', 7),
    ellipse(190, 426, 8, 6, '#4b5465'),
    path('M184 424 L158 430 L184 430 Z', '#b8935a'),
    line('M194 423 L212 418', '#252a33', 2),
    ellipse(205, 641, 24, 4, 'none', { stroke: '#8d93a3', 'stroke-width': 1.5, opacity: 0.6 })
  );

  const keeperRim = `M${k.x + 24} 682 Q${k.x + 32} 580 ${k.x + 44} 500 Q${k.x + 50} 460 ${k.x + 52} 440`;
  const keeper = g(
    {},
    ellipse(k.x + 78, 684, 66, 7, SHADOW, { opacity: 0.4 }),
    line(`M${k.x + 110} ${k.y - 22} L${k.x + 126} 692`, '#2a211a', 8),
    line(`M${k.x + 108} ${k.y - 20} L${k.x + 114} ${k.y + 120}`, '#8a6c4e', 2, { opacity: 0.8 }),
    path(`M${k.x + 22} 684 Q${k.x + 32} 580 ${k.x + 44} 500 Q${k.x + 52} 452 ${k.x + 75} 440 Q${k.x + 100} 452 ${k.x + 108} 500 Q${k.x + 118} 580 ${k.x + 130} 684 Z`, '#363c48'),
    line(`M${k.x + 60} 470 Q${k.x + 52} 580 ${k.x + 46} 680 M${k.x + 80} 476 Q${k.x + 82} 580 ${k.x + 84} 682 M${k.x + 96} 480 Q${k.x + 106} 580 ${k.x + 114} 680`, '#22262e', 3),
    line(`M${k.x + 40} 566 Q${k.x + 76} 576 ${k.x + 112} 566`, '#7a6650', 4),
    path(`M${k.x + 100} 492 Q${k.x + 116} 510 ${k.x + 116} 540 L${k.x + 104} 546 Q${k.x + 100} 520 ${k.x + 92} 506 Z`, '#2c313b'),
    ellipse(k.x + 114, 546, 7, 6, '#9c8370'),
    path(`M${k.x + 46} ${k.y + 90} Q${k.x + 48} ${k.y + 38} ${k.x + 75} ${k.y + 32} Q${k.x + 104} ${k.y + 38} ${k.x + 106} ${k.y + 90} Q${k.x + 92} ${k.y + 108} ${k.x + 75} ${k.y + 108} Q${k.x + 58} ${k.y + 108} ${k.x + 46} ${k.y + 90} Z`, '#363c48'),
    ellipse(k.x + 78, k.y + 80, 15, 19, '#14171c'),
    line(`M${k.x + 48} ${k.y + 88} Q${k.x + 48} ${k.y + 40} ${k.x + 75} ${k.y + 34}` + keeperRim, RIM, 3, { opacity: 0.75 })
  );

  const lockGroup = chainOpen
    ? g({}, line(chainLinks(bx + 372, by + 62, bx + 410, by + 150, bx + 440, by + 152, 10), '#2f343b', 3), ellipse(1073, 600, 8, 6, 'none', { stroke: '#2f343b', 'stroke-width': 3 }))
    : g(
        {},
        ellipse(1073, 600, 8, 6, 'none', { stroke: '#2f343b', 'stroke-width': 3 }),
        line(chainLinks(bx + 372, by + 62, 1030, 660, 1062, 618, 8), '#2f343b', 3),
        line(chainLinks(bx + 372, by + 60, 1030, 658, 1062, 616, 8), '#8d939b', 1, { opacity: 0.7 }),
        line('M1048 642 L1048 626 Q1048 606 1070 606 Q1092 606 1092 626 L1092 642', '#7d8188', 9),
        line('M1049 630 Q1050 610 1070 609', '#d0d3d7', 2.5),
        rect(s.lock.x + 25, s.lock.y + 30, 70, 60, '#b58c3e', { rx: 10, stroke: '#5c4720', 'stroke-width': 5 }),
        line('M1044 647 L1096 647', '#f0d48e', 3),
        line(`M${s.lock.x + 25} ${s.lock.y + 40} q0 -10 10 -10 h50`, RIM, 2.5),
        svg('circle', { cx: s.lock.x + 60, cy: s.lock.y + 56, r: 8, fill: '#3b2d14' }),
        path('M1066 668 L1074 668 L1072 684 L1068 684 Z', '#3b2d14'),
        path(ell(1043, 692, 2, 2) + ell(1097, 692, 2, 2), '#5c4720')
      );

  const bowLamp = lampAtBow
    ? g(
        {},
        ellipse(bx + 361, by + 18, 110, 100, 'url(#adva-j-glow)'),
        path(range(8).map((j) => box(bx + 352 + (hash(j, 3) - 0.5) * 10, waterline + 10 + j * 11, 22 - j * 1.5, 4)).join(''), '#ffd38a', { opacity: 0.55 }),
        path(`M${bx + 352} ${by + 5} L${bx + 370} ${by + 5} L${bx + 366} ${by - 3} L${bx + 356} ${by - 3} Z`, '#2a211a'),
        rect(bx + 350, by + 5, 22, 30, '#ffe3a3', { stroke: '#2a211a', 'stroke-width': 3 }),
        line(`M${bx + 361} ${by + 6} v28`, '#2a211a', 2),
        rect(bx + 347, by + 34, 28, 6, '#2a211a')
      )
    : g({});

  const bank = 'M1355 900 L1392 760 L1448 610 L1520 470 L1600 470 L1600 900 Z';
  const trail = 'M1432 900 L1460 760 L1495 640 L1540 535 L1568 476 L1590 476 L1574 540 L1540 645 L1520 760 L1510 900 Z';
  const steps = range(7)
    .map((i) => {
      const t = i / 7;
      const y = 870 - t * 380;
      const xl = 1432 + (1568 - 1432) * t + 4;
      const xr = 1510 + (1590 - 1510) * t - 4;
      return seg(xl, y, xr, y - 4);
    })
    .join('');
  const fgReedsL = reeds(-10, 150, 905, 120, 230, 16, 11);
  const fgReedsR = reeds(1330, 1430, 905, 110, 200, 10, 12);
  const bankReeds = reeds(1385, 1450, 770, 60, 110, 7, 13);

  return g(
    { class: 'adva-jetty' },
    defs(
      linear('adva-j-sky', [[0, '#212a3c'], [0.45, '#4c5370'], [0.82, '#a98479'], [1, '#e2b48c']]),
      linear('adva-j-water', [[0, '#8f8288'], [0.1, '#5f6879'], [0.5, '#3a4252'], [1, '#1b212c']]),
      linear('adva-j-mist', [[0, '#e3e6eb', 0], [0.3, '#e3e6eb', 1], [0.7, '#e3e6eb', 1], [1, '#e3e6eb', 0]], false),
      radial('adva-j-sun', [[0, '#ffd9a6', 0.9], [0.35, '#f0a978', 0.35], [1, '#f0a978', 0]]),
      radial('adva-j-glow', [[0, '#ffd38a', 0.9], [1, '#ffd38a', 0]]),
      clip('adva-j-hull', hullD),
      clip('adva-j-net', 'M44 570 L144 570 L138 648 Q92 674 50 648 Z')
    ),
    // Sky, sun and clouds.
    rect(0, 0, 1600, 900, 'url(#adva-j-sky)'),
    ellipse(900, 455, 330, 230, 'url(#adva-j-sun)'),
    ellipse(900, 452, 34, 34, '#f8d6a8'),
    path(cloud(120, 150, 420, 1) + cloud(980, 110, 520, 2) + cloud(620, 270, 300, 3), '#c99683', { transform: 'translate(0 6)', opacity: 0.8 }),
    path(cloud(120, 150, 420, 1) + cloud(980, 110, 520, 2) + cloud(620, 270, 300, 3), '#3c4460'),
    line(birds([[690, 200, 10], [716, 188, 8], [738, 206, 9], [1290, 300, 7], [1310, 292, 6]]), '#1e2330', 2.5),
    // Far shore, forest edge, and the village on the hill.
    path('M0 455 Q150 415 330 440 T700 432 T1100 446 T1600 420 L1600 472 L0 472 Z', '#626678'),
    path('M0 470 Q200 425 420 455 T860 440 T1300 450 T1600 430 L1600 472 L0 472 Z', '#3a4152'),
    path('M560 452' + range(22).map((i) => `q7 ${r1(-10 - hash(i, 4) * 12)} 14 0`).join('') + 'L868 470 L560 470 Z', '#333a4a'),
    path('M1462 418 L1500 394 L1538 418 Z M1540 428 L1572 406 L1604 428 Z', '#252a35'),
    rect(1470, 418, 60, 54, '#2d323e'),
    rect(1546, 428, 58, 44, '#2d323e'),
    rect(1514, 396, 8, 16, '#252a35'),
    path(box(1486, 434, 10, 12) + box(1560, 440, 10, 11), '#f2bf6e'),
    path(smoke(1518, 384, 5, 5), '#c9ccd2', { opacity: 0.22 }),
    towers(),
    // Water.
    rect(0, 470, 1600, 430, 'url(#adva-j-water)'),
    g({ transform: 'translate(0 940) scale(1 -1)', opacity: 0.22 }, towers()),
    path(range(14).map((j) => box(900 - (110 - j * 6) / 2 + (hash(j, 2) - 0.5) * 30, 476 + j * 7 + j * j * 0.6, 110 - j * 6, 3)).join(''), '#f3c79c', { opacity: 0.55 }),
    mist('adva-j-mist', 452, 34, 0.18),
    mist('adva-j-mist', 500, 18, 0.08),
    line(ripples(0, 1600, 480, 690, 70, 21), '#8f95a4', 1.5, { opacity: 0.45 }),
    line(ripples(0, 1600, 485, 690, 50, 22), '#1c222c', 2, { opacity: 0.4 }),
    // Old stakes and the heron's post.
    path(box(518, 590, 10, 52) + box(546, 602, 9, 40) + box(1296, 598, 10, 54) + box(196, 545, 18, 96), '#2b2219'),
    line(seg(198, 548, 198, 638) + seg(520, 592, 520, 640), '#7a6048', 1.5, { opacity: 0.8 }),
    heron,
    // Deck.
    path('M0 690 L1350 650 L1400 700 L0 760 Z', '#5a4532'),
    line(deckGrain, '#4a3828', 1.5),
    line(seams, '#2e2219', 2.5),
    path(nails, '#241b14'),
    line('M0 690 L1350 650', '#7a6048', 2),
    path(fasciaD, '#3a2c21'),
    line(grain(0, 762, 1400, 18, 3, 31), '#2a2019', 1.2, { transform: 'skewY(-2.45)' }),
    line('M0 761 L1400 701', '#9a7a58', 2.5),
    path(piles, '#2a2019'),
    path('M0 782 L1400 722 L1400 752 L0 812 Z', SHADOW, { opacity: 0.3 }),
    path(pileRefl, '#1a1510', { opacity: 0.35 }),
    // Deck props: net rack, barrel, crates, rope coil, basket.
    rect(38, 560, 8, 128, DARK_WOOD),
    rect(138, 560, 8, 126, DARK_WOOD),
    rect(32, 556, 120, 10, DARK_WOOD),
    path('M44 570 L144 570 L138 648 Q92 674 50 648 Z', '#6e6858', { opacity: 0.55 }),
    g({ 'clip-path': 'url(#adva-j-net)' }, line(range(18).map((i) => seg(30 + i * 12, 566, -40 + i * 12, 680) + seg(-40 + i * 12, 566, 30 + i * 12, 680)).join(''), '#b3a98f', 1.3)),
    path(ell(54, 650, 4, 3) + ell(74, 661, 4, 3) + ell(96, 664, 4, 3) + ell(118, 658, 4, 3) + ell(136, 648, 4, 3), '#b07a45'),
    barrel(166, 712, 52, 78, 41),
    crate(228, 648, 68, 66, 42),
    crate(240, 606, 46, 42, 43),
    line(ell(500, 712, 36, 9) + ell(500, 711, 27, 7) + ell(500, 710, 18, 5), '#a08560', 4),
    ellipse(500, 710, 10, 3, '#3a2c21'),
    line('M532 714 q20 6 44 0 q14 -4 26 4', '#a08560', 4),
    line(ell(500, 712, 36, 9), '#5f4a32', 1.2),
    ellipse(1273, 683, 30, 5, SHADOW, { opacity: 0.35 }),
    path('M1250 644 L1296 644 L1290 682 L1256 682 Z', '#7d6444'),
    line(range(5).map((i) => seg(1256 + i * 9, 646, 1259 + i * 8, 680)).join('') + 'M1252 656 h42 M1254 668 h38', '#4f3d29', 1.5),
    line('M1250 644 h46', '#b39469', 2),
    // Lamp post and its reflection; the lamp itself while it hangs there.
    rect(355, 240, 22, 470, DARK_WOOD),
    line(grain(357, 244, 18, 460, 3, 51, true), '#2a2019', 1.5),
    line('M376 244 L376 706', '#8a6c4e', 2.5),
    rect(350, 234, 32, 8, '#2a211a'),
    rect(372, 262, 36, 8, '#2a211a'),
    ellipse(366, 712, 24, 5, SHADOW, { opacity: 0.4 }),
    path(range(8).map((j) => box(357 + j + (hash(j, 9) - 0.5) * 14, 792 + j * 12, 20 - j * 1.5, 3.5)).join(''), '#1d1611', { opacity: 0.4 }),
    lampTaken ? line('M391 270 q0 10 -4 14 q-4 4 -8 0', '#2a211a', 3) : lamp,
    // Mooring post with rope turns.
    rect(1060, 560, 26, 160, DARK_WOOD),
    ellipse(1073, 560, 13, 4, '#5a4532'),
    line(grain(1062, 566, 22, 150, 2, 61, true), '#2a2019', 1.5),
    line('M1085 566 L1085 716', '#8a6c4e', 2.5),
    line('M1060 574 l26 8 M1060 582 l26 8 M1060 590 l26 8', '#a08560', 4),
    // Boat, its reflection, chain and lock.
    g({ transform: `translate(0 ${2 * waterline}) scale(1 -1)`, opacity: 0.3 }, path(hullD, '#24190f')),
    line(ripples(bx, bx + 380, waterline + 6, waterline + 100, 22, 71), '#6a7385', 2, { opacity: 0.55 }),
    path(hullD, '#6b4a33'),
    g(
      { 'clip-path': 'url(#adva-j-hull)' },
      line(strakes, '#4b3424', 2.5),
      line(strakes, '#8a6446', 1, { transform: 'translate(0 3)', opacity: 0.7 }),
      rect(bx - 20, by + 118, 440, 60, '#3e2b1d', { opacity: 0.75 }),
      rect(bx - 20, waterline - 6, 440, 40, '#2b3342', { opacity: 0.7 })
    ),
    line(gunwale, '#3a2a1d', 9),
    line(gunwale, RIM, 3, { opacity: 0.85, transform: 'translate(0 -3)' }),
    rect(bx + 150, by + 66, 70, 9, '#3a2a1d'),
    line(`M${bx + 70} ${by + 40} L${bx + 300} ${by + 86}`, '#7a5c40', 6),
    path(`M${bx + 300} ${by + 86} l40 8 q8 6 -2 10 l-40 -6 Z`, '#7a5c40'),
    line(ell(bx + 78, by + 64, 22, 6) + ell(bx + 78, by + 63, 14, 4), '#a08560', 3.5),
    line(`M${bx + 380} ${by + 40} l6 -12`, '#3a2a1d', 7),
    ellipse(bx + 372, by + 62, 6, 6, 'none', { stroke: '#2f343b', 'stroke-width': 3 }),
    line(ripples(bx - 30, bx + 410, waterline - 4, waterline + 4, 8, 72), '#a9b0bd', 1.5, { opacity: 0.6 }),
    bowLamp,
    lockGroup,
    // The ferry keeper: a hooded figure with a pole.
    keeper,
    // Path up to the village.
    path(bank, '#4a3f31'),
    line('M1392 760 L1448 610 L1520 470', '#6e7a52', 4),
    path(trail, '#7a6550'),
    line(steps, '#4f3f2f', 4),
    line(steps, '#a08566', 1.5, { transform: 'translate(0 -3)' }),
    path(range(12).map((i) => ell(1470 + hash(i, 81) * 110 - i * 3, 880 - i * 34 + hash(i, 82) * 10, 7 + hash(i, 83) * 5, 3 + hash(i, 84) * 2)).join(''), '#8d8476'),
    line(tufts(1400, 740, 1520, 476, 14, 22, 91) + tufts(1540, 900, 1600, 600, 10, 26, 92) + tufts(1365, 890, 1440, 690, 8, 26, 93), '#6e7a52', 2),
    line(bankReeds.stems, '#3c4630', 2.5),
    path(bankReeds.heads, '#4a3424'),
    // Water foreground: ripples and reed silhouettes.
    line(ripples(0, 1350, 790, 900, 40, 23), '#8f95a4', 2, { opacity: 0.35 }),
    line(ripples(0, 1350, 795, 900, 30, 24), '#141922', 2.5, { opacity: 0.45 }),
    line(fgReedsL.stems + fgReedsR.stems, '#161a14', 4),
    path(fgReedsL.heads + fgReedsR.heads, '#2b1f16')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Square

interface House {
  x: number;
  w: number;
  ridgeY: number;
  eaveY: number;
  inset: number;
  wall: string;
  roof: string;
  seed: number;
  windows: readonly (readonly [number, number, boolean])[];
  door?: number;
  chimney?: number;
}

/** A house in the back row, long side facing the square, with a tiled roof. */
export function backHouse(h: House): SVGGElement {
  const base = 548;
  const b = boards(h.x, h.eaveY, h.w, base - h.eaveY, 18, h.seed, false);
  const roofD = `M${h.x - 14} ${h.eaveY + 4} L${h.x + h.inset} ${h.ridgeY} L${h.x + h.w - h.inset} ${h.ridgeY} L${h.x + h.w + 14} ${h.eaveY + 4} Z`;
  return g(
    {},
    h.chimney === undefined ? g({}) : g({}, path(smoke(h.chimney + 9, h.ridgeY - 30, h.seed), '#c9ccd2', { opacity: 0.2 }), rect(h.chimney, h.ridgeY - 26, 18, 40, '#3a3236'), line(masonry(h.chimney, h.ridgeY - 26, 18, 40, 8, 9, h.seed), '#2a2427', 1)),
    rect(h.x, h.eaveY, h.w, base - h.eaveY, h.wall),
    line(b.seams, SHADOW, 1, { opacity: 0.35 }),
    path(roofD, h.roof),
    line(tiles(h.x + h.inset, h.x + h.w - h.inset, h.ridgeY, h.x - 14, h.x + h.w + 14, h.eaveY + 4, 11, 14), '#25222a', 1.3),
    line(`M${h.x - 14} ${h.eaveY + 4} L${h.x + h.inset} ${h.ridgeY} L${h.x + h.w - h.inset} ${h.ridgeY}`, '#8c7d72', 2, { opacity: 0.6 }),
    rect(h.x - 14, h.eaveY + 3, h.w + 28, 6, '#2a2427'),
    rect(h.x, base - 18, h.w, 18, '#4d4a4c'),
    line(masonry(h.x, base - 18, h.w, 18, 9, 22, h.seed + 1), '#343134', 1),
    ...h.windows.map(([wx, wy, lit]) => windowPane(wx, wy, 34, 44, lit)),
    h.door === undefined ? g({}) : g({}, rect(h.door, base - 64, 36, 64, '#2a2220'), line(seg(h.door + 18, base - 62, h.door + 18, base - 18), '#1a1514', 1.5))
  );
}

export function square(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.square;
  const read = state.clues.includes('heron-notches');
  const b = s.board;
  const w = s.well;
  const d = s.door;
  const notch = (x: number, y: number, fresh: boolean) => rect(x, y, 6, 26, fresh ? '#f0e4c6' : '#6f6658', { rx: 2 });

  // Cobbles in perspective rows (one path for the stones, one for their lit tops).
  let cobbles = '';
  let cobbleTops = '';
  for (let y = 556, row = 0; y < 915; row++) {
    const ry = 3 + (y - 548) * 0.058;
    const rx = ry * 2.1;
    for (let x = -rx + (row % 2) * rx * 1.15, i = 0; x < 1620; x += rx * 2.3, i++) {
      const jx = (hash(i, row) - 0.5) * rx * 0.4;
      const jr = 0.85 + hash(i, row + 50) * 0.3;
      cobbles += ell(x + jx, y, rx * jr, ry * jr);
      if (ry > 7) cobbleTops += `M${r1(x + jx - rx * jr * 0.6)} ${r1(y - ry * jr * 0.35)}q${r1(rx * jr * 0.6)} ${r1(-ry * jr * 0.6)} ${r1(rx * jr * 1.2)} 0`;
    }
    y += ry * 2.25;
  }

  // Well stones: curved joints on a cylinder.
  const wcx = w.x + 115;
  let wellJoints = '';
  for (let r = 0; r < 5; r++) {
    const top = w.y + 64 + r * 30;
    if (r > 0) wellJoints += `M${w.x + 5} ${top}Q${wcx} ${top + 26} ${w.x + 225} ${top}`;
    for (let a = -1.35 + (r % 2) * 0.22; a < 1.4; a += 0.42) {
      const x = wcx + 110 * Math.sin(a);
      const sag = 26 * Math.cos(a) * 0.5;
      wellJoints += seg(x, top + sag, x, Math.min(top + 30, w.y + 208) + sag);
    }
  }
  const rimJoints = range(14)
    .map((i) => {
      const a = (i / 14) * Math.PI * 2;
      return seg(wcx + 92 * Math.cos(a), w.y + 60 + 22 * Math.sin(a), wcx + 112 * Math.cos(a), w.y + 60 + 30 * Math.sin(a));
    })
    .join('');

  // The main house: gable end facing us, with the door.
  const hx0 = d.x - 120;
  const hx1 = d.x + 310;
  const peak = d.x + 95;
  const gable = boards(hx0 + 40, 170, hx1 - hx0 - 80, 140, 22, 301, true);
  const plaster = [ell(130, 560, 30, 14), ell(430, 600, 22, 12), ell(110, 380, 18, 10)].join('');
  const doorB = boards(d.x + 10, d.y + 10, d.w - 20, d.h - 10, 34, 311, true);
  const doorD = `M${d.x} ${d.y + d.h} L${d.x} ${d.y + 90} Q${d.x} ${d.y} ${d.x + d.w / 2} ${d.y} Q${d.x + d.w} ${d.y} ${d.x + d.w} ${d.y + 90} L${d.x + d.w} ${d.y + d.h} Z`;
  const doorInD = `M${d.x + 10} ${d.y + d.h} L${d.x + 10} ${d.y + 94} Q${d.x + 10} ${d.y + 10} ${d.x + d.w / 2} ${d.y + 10} Q${d.x + d.w - 10} ${d.y + 10} ${d.x + d.w - 10} ${d.y + 94} L${d.x + d.w - 10} ${d.y + d.h} Z`;

  // Board: three horizontal planks.
  const boardB = boards(b.x + 6, b.y + 6, b.w - 12, b.h - 12, (b.h - 12) / 3, 401, false);

  const pathD = 'M1380 900 L1460 700 L1550 560 L1600 560 L1600 900 Z';
  const fencePosts = [0.12, 0.32, 0.52, 0.72, 0.9].map((t) => {
    const x = 1380 + (1550 - 1380) * t - 26;
    const y = 900 + (560 - 900) * t;
    const h = 70 - t * 45;
    return [x, y, h] as const;
  });

  return g(
    { class: 'adva-square' },
    defs(
      linear('adva-s-sky', [[0, '#262e42'], [0.5, '#525874'], [0.85, '#a98479'], [1, '#d9a983']]),
      linear('adva-s-ground', [[0, '#5d5853'], [1, '#433f3b']]),
      linear('adva-s-mist', [[0, '#e3e6eb', 0], [0.3, '#e3e6eb', 1], [0.7, '#e3e6eb', 1], [1, '#e3e6eb', 0]], false),
      linear('adva-s-well', [[0, '#55504a'], [0.35, '#8e877c'], [1, '#4d4843']], false),
      linear('adva-s-board', [[0, '#b6a78c'], [1, '#948670']]),
      linear('adva-s-lake', [[0, '#8a8088'], [1, '#4a5263']]),
      radial('adva-winglow', [[0, '#ffc06a', 0.45], [1, '#ffc06a', 0]]),
      clip('adva-s-gable', `M${hx0 + 20} 310 L${peak} 190 L${hx1 - 20} 310 Z`)
    ),
    // Sky.
    rect(0, 0, 1600, 560, 'url(#adva-s-sky)'),
    path(cloud(80, 120, 380, 4) + cloud(820, 80, 460, 5) + cloud(1300, 160, 280, 6), '#c99683', { transform: 'translate(0 6)', opacity: 0.8 }),
    path(cloud(80, 120, 380, 4) + cloud(820, 80, 460, 5) + cloud(1300, 160, 280, 6), '#3d4561'),
    line(birds([[700, 170, 9], [724, 160, 7], [748, 176, 8], [1120, 230, 7]]), '#1e2330', 2.5),
    // Far hill with a tree line, and the lake glimpse.
    path('M0 520 Q300 470 600 500 T1200 490 T1600 480 L1600 560 L0 560 Z', '#4b5163'),
    path('M560 500' + range(48).map((i) => `q7 ${r1(-8 - hash(i, 14) * 14)} 14 0`).join('') + 'L1232 540 L560 540 Z', '#3c4252'),
    rect(1490, 512, 110, 40, 'url(#adva-s-lake)'),
    line(ripples(1490, 1600, 518, 548, 8, 15), '#b8b6bc', 1.2, { opacity: 0.6 }),
    mist('adva-s-mist', 492, 46, 0.14),
    // Back row of houses.
    backHouse({ x: 0, w: 240, ridgeY: 228, eaveY: 300, inset: 40, wall: '#5f5960', roof: '#433c44', seed: 201, windows: [[150, 360, true]], door: 40, chimney: 170 }),
    backHouse({ x: 470, w: 175, ridgeY: 226, eaveY: 292, inset: 34, wall: '#665d5b', roof: '#4b3e3b', seed: 202, windows: [[540, 350, true], [596, 350, false]] }),
    backHouse({ x: 935, w: 175, ridgeY: 268, eaveY: 330, inset: 30, wall: '#5c5d65', roof: '#3f3c46', seed: 203, windows: [[965, 384, true], [1040, 384, false]] }),
    backHouse({ x: 1250, w: 240, ridgeY: 198, eaveY: 270, inset: 44, wall: '#625b5e', roof: '#4a3d3a', seed: 204, windows: [[1290, 330, false], [1400, 330, true], [1400, 430, true]], chimney: 1440 }),
    // Ground and cobbles.
    rect(0, 546, 1600, 354, 'url(#adva-s-ground)'),
    path(cobbles, '#6f6962'),
    line(cobbleTops, '#8c857c', 2),
    line(tufts(0, 552, 1500, 552, 40, 14, 501), '#5d6a48', 1.6),
    // Cart wheel and a barrel by the far house.
    barrel(1300, 548, 40, 56, 511),
    line(ell(1438, 512, 32, 32), DARK_WOOD, 6),
    line(range(4).map((i) => seg(1438 + 30 * Math.cos((i * Math.PI) / 4), 512 + 30 * Math.sin((i * Math.PI) / 4), 1438 - 30 * Math.cos((i * Math.PI) / 4), 512 - 30 * Math.sin((i * Math.PI) / 4))).join(''), DARK_WOOD, 3.5),
    ellipse(1438, 512, 7, 7, '#2a211a'),
    // The main house with the door (chimney first: it sits behind the roof edge).
    rect(d.x + 165, 200, 38, 80, '#4a3d38'),
    line(masonry(d.x + 165, 200, 38, 80, 10, 14, 302), '#2e2522', 1.3),
    rect(d.x + 160, 194, 48, 10, '#2e2522'),
    path(smoke(d.x + 184, 172, 303, 7), '#cfd3d8', { opacity: 0.25 }),
    path(smoke(d.x + 188, 150, 304, 5), '#cfd3d8', { opacity: 0.18 }),
    ellipse(peak, 702, 250, 12, SHADOW, { opacity: 0.35 }),
    path(`M${hx0} 700 L${hx0} 310 L${peak} 172 L${hx1} 310 L${hx1} 700 Z`, '#7c6e63'),
    path(plaster, '#8c7f72', { opacity: 0.5 }),
    path(`M${hx0 + 20} 310 L${peak} 190 L${hx1 - 20} 310 Z`, '#5e4a3a'),
    g({ 'clip-path': 'url(#adva-s-gable)' }, line(gable.seams, '#3a2c21', 1.5), line(gable.grain, '#4d3c2e', 1)),
    svg('circle', { cx: peak, cy: 255, r: 18, fill: '#f3c071', stroke: DARK_WOOD, 'stroke-width': 6 }),
    line(seg(peak - 18, 255, peak + 18, 255) + seg(peak, 237, peak, 273), DARK_WOOD, 3),
    line(`M${hx0 - 24} 322 L${peak} 166 L${hx1 + 24} 322`, '#2e2420', 18),
    line(`M${hx0 - 22} 314 L${peak} 158`, '#8c7d72', 2.5, { opacity: 0.7 }),
    line(`M${peak} 158 L${hx1 + 22} 314`, '#5c4f47', 2.5),
    line(range(11).map((i) => `M${r1(hx0 - 24 + (peak - hx0 + 24) * (i / 11))} ${r1(322 - 156 * (i / 11))}l-4 12`).join('') + range(11).map((i) => `M${r1(peak + (hx1 + 24 - peak) * ((i + 1) / 11))} ${r1(166 + 156 * ((i + 1) / 11))}l4 12`).join(''), '#2e2420', 3),
    // Timber frame.
    path(box(hx0, 306, hx1 - hx0, 12) + box(hx0, 310, 16, 390) + box(hx1 - 16, 310, 16, 390) + box(d.x - 14, 318, 14, 342) + box(d.x + d.w, 318, 14, 342) + box(hx0, 500, d.x - 14 - hx0, 12) + box(d.x + d.w + 14, 500, hx1 - d.x - d.w - 30, 12), DARK_WOOD),
    line(`M${hx0 + 16} 660 L${d.x - 14} 512 M${hx1 - 16} 660 L${d.x + d.w + 14} 512`, DARK_WOOD, 12),
    line(seg(hx0, 307, hx1, 307), '#8a6c4e', 2),
    windowPane(d.x - 92, 392, 44, 56, false),
    rect(d.x - 108, 386, 12, 68, '#4a5a52'),
    windowPane(d.x + d.w + 28, 392, 44, 56, true),
    // Stone plinth.
    rect(hx0, 660, hx1 - hx0, 40, '#6a645e'),
    line(masonry(hx0, 660, hx1 - hx0, 40, 20, 34, 305), '#3f3b37', 1.8),
    line(seg(hx0, 661, hx1, 661), '#9a938a', 1.5),
    // The door: arched, boarded, with iron straps and a ring.
    rect(d.x - 16, d.y + d.h, d.w + 32, 18, '#857d73'),
    line(seg(d.x - 16, d.y + d.h + 1, d.x + d.w + 16, d.y + d.h + 1), '#b6aea2', 2),
    path(doorD, '#2e211a'),
    path(doorInD, '#5a3e2b'),
    g({}, line(doorB.seams, '#2e211a', 2.5), line(doorB.grain, '#47311f', 1.3)),
    line(`M${d.x + 10} ${d.y + 120} h${d.w - 20} M${d.x + 10} ${d.y + 260} h${d.w - 20}`, '#2b2724', 8),
    path(range(10).map((i) => ell(d.x + 22 + i * 16.5, d.y + 120, 2, 2) + ell(d.x + 22 + i * 16.5, d.y + 260, 2, 2)).join(''), '#8d8f93'),
    line(ell(d.x + d.w - 38, d.y + 190, 11, 11), '#a8823b', 4),
    line(doorD.replace(/ Z$/, ''), RIM, 2.5, { opacity: 0.7 }),
    // Decoration by the house: barrel and a pot of herbs.
    barrel(hx0 + 30, 702, 46, 66, 321),
    ellipse(d.x + d.w + 52, 700, 26, 5, SHADOW, { opacity: 0.35 }),
    path(`M${d.x + d.w + 32} 662 L${d.x + d.w + 72} 662 L${d.x + d.w + 66} 700 L${d.x + d.w + 38} 700 Z`, '#8a5a3c'),
    line(tufts(d.x + d.w + 36, 662, d.x + d.w + 68, 662, 4, 30, 322), '#6f7d52', 2.2),
    line(tufts(hx0, 702, hx1 + 30, 702, 16, 16, 323), '#5d6a48', 1.6),
    // The tally board: rows of creatures with notches; the heron row is fresh.
    ellipse(b.x + b.w / 2, 703, 150, 9, SHADOW, { opacity: 0.35 }),
    rect(b.x + 36, b.y + b.h - 4, 14, 146, '#4f3f30'),
    rect(b.x + b.w - 50, b.y + b.h - 4, 14, 146, '#4f3f30'),
    line(seg(b.x + 48, b.y + b.h, b.x + 48, 700) + seg(b.x + b.w - 38, b.y + b.h, b.x + b.w - 38, 700), '#8a6c4e', 2),
    path(`M${b.x - 18} ${b.y + 6} L${b.x + b.w / 2} ${b.y - 34} L${b.x + b.w + 18} ${b.y + 6} L${b.x + b.w + 18} ${b.y + 20} L${b.x + b.w / 2} ${b.y - 18} L${b.x - 18} ${b.y + 20} Z`, '#3a2e26'),
    line(range(12).map((i) => `M${r1(b.x - 8 + i * 14)} ${r1(b.y + 6 - (40 * Math.min(i * 14 + 10, b.w + 26 - i * 14 - 10)) / (b.w / 2 + 18))}l0 12`).join('') + range(11).map((i) => `M${r1(b.x + b.w / 2 + 12 + i * 14)} ${r1(b.y - 34 + ((i * 14 + 12) * 40) / (b.w / 2 + 18))}l0 12`).join(''), '#241c17', 1.5),
    line(`M${b.x - 18} ${b.y + 6} L${b.x + b.w / 2} ${b.y - 34} L${b.x + b.w + 18} ${b.y + 6}`, RIM, 2, { opacity: 0.6 }),
    rect(b.x, b.y, b.w, b.h, 'url(#adva-s-board)', { rx: 8, stroke: '#4f3f30', 'stroke-width': 8 }),
    line(boardB.seams, '#6c604f', 2),
    line(boardB.grain, '#857865', 1.2),
    line(`M${b.x + 6} ${b.y + 8} h${b.w - 12}`, RIM, 2.5, { opacity: 0.8 }),
    path(ell(b.x + 12, b.y + 12, 2.5, 2.5) + ell(b.x + b.w - 12, b.y + 12, 2.5, 2.5) + ell(b.x + 12, b.y + b.h - 12, 2.5, 2.5) + ell(b.x + b.w - 12, b.y + b.h - 12, 2.5, 2.5), '#3d372f'),
    // Heron, fish, frog — simple carved glyphs.
    line(`M${b.x + 38} ${b.y + 76} l0 -16 M${b.x + 46} ${b.y + 76} l0 -16 M${b.x + 30} ${b.y + 50} q-6 -12 2 -22 l-14 4`, '#3d372f', 3),
    ellipse(b.x + 42, b.y + 54, 14, 7, '#3d372f'),
    ...[0, 1, 2].map((i) => notch(b.x + 80 + i * 18, b.y + 36, true)),
    ellipse(b.x + 45, b.y + 130, 20, 10, '#3d372f'),
    path(`M${b.x + 62} ${b.y + 130} l14 -10 l0 20 Z`, '#3d372f'),
    ...[0, 1, 2, 3, 4].map((i) => notch(b.x + 80 + i * 18, b.y + 116, false)),
    ellipse(b.x + 45, b.y + 205, 18, 13, '#3d372f'),
    line(`M${b.x + 30} ${b.y + 212} l-8 8 M${b.x + 60} ${b.y + 212} l8 8 M${b.x + 38} ${b.y + 194} l0 -6 M${b.x + 52} ${b.y + 194} l0 -6`, '#3d372f', 3),
    ...[0, 1].map((i) => notch(b.x + 80 + i * 18, b.y + 192, false)),
    read ? rect(b.x + 14, b.y + 22, 156, 60, 'none', { stroke: '#f0e4c6', 'stroke-width': 3, rx: 8, 'stroke-dasharray': '8 6' }) : g({}),
    // Well: stone drum, rim, roof, roller, rope and bucket.
    ellipse(wcx, 700, 128, 11, SHADOW, { opacity: 0.4 }),
    rect(w.x + 18, w.y - 70, 14, 136, '#4a3626'),
    rect(w.x + 198, w.y - 70, 14, 136, '#4a3626'),
    line(seg(w.x + 30, w.y - 66, w.x + 30, w.y + 62) + seg(w.x + 210, w.y - 66, w.x + 210, w.y + 62), '#8a6c4e', 2),
    rect(w.x + 22, w.y - 34, 186, 12, DARK_WOOD, { rx: 5 }),
    line(range(6).map((i) => seg(w.x + 102 + i * 5, w.y - 34, w.x + 106 + i * 5, w.y - 22)).join(''), '#a08560', 2.5),
    line(`M${w.x + 212} ${w.y - 28} h20 v20`, '#2a211a', 5),
    line(seg(wcx, w.y - 22, wcx, w.y + 20), '#a08560', 2.5),
    path(`M${wcx - 17} ${w.y + 20} L${wcx + 17} ${w.y + 20} L${wcx + 13} ${w.y + 48} L${wcx - 13} ${w.y + 48} Z`, '#6a4c33'),
    line(`M${wcx - 16} ${w.y + 27} h32 M${wcx - 14} ${w.y + 41} h28`, '#2b2724', 3),
    path(`M${w.x - 12} ${w.y - 62} L${wcx} ${w.y - 122} L${w.x + 242} ${w.y - 62} Z`, '#4a3b32'),
    line(tiles(wcx, wcx, w.y - 122, w.x - 12, w.x + 242, w.y - 62, 12, 16), '#2e2420', 1.3),
    line(`M${w.x - 14} ${w.y - 61} L${wcx} ${w.y - 123} L${w.x + 244} ${w.y - 61}`, RIM, 2.5, { opacity: 0.7 }),
    rect(w.x + 5, w.y + 60, 220, 150, 'url(#adva-s-well)', { rx: 10 }),
    line(wellJoints, '#a39c91', 1.5, { transform: 'translate(1.5 2)', opacity: 0.6 }),
    line(wellJoints, '#3a3632', 2.2),
    ellipse(wcx, w.y + 60, 112, 30, '#8c857b', { stroke: '#4a4640', 'stroke-width': 3 }),
    line(rimJoints, '#4a4640', 2),
    ellipse(wcx, w.y + 60, 92, 22, '#16191c'),
    ellipse(wcx + 12, w.y + 66, 42, 6, '#4a5868', { opacity: 0.6 }),
    line(`M${w.x + 3} ${w.y + 60} Q${wcx} ${w.y + 18} ${w.x + 227} ${w.y + 60}`, RIM, 2.5, { opacity: 0.6 }),
    line(tufts(w.x - 5, 706, w.x + 235, 706, 10, 18, 601), '#5d6a48', 1.8),
    // Path down to the jetty, with a rail fence.
    path(pathD, '#5c4b3a'),
    path('M1445 900 L1500 720 L1568 568 L1588 568 L1540 720 L1505 900 Z', '#776350'),
    path(range(14).map((i) => ell(1420 + hash(i, 701) * 150 - i * 2, 890 - i * 24, 6 + hash(i, 702) * 6, 3 + hash(i, 703) * 2)).join(''), '#8d8476'),
    line(tufts(1395, 880, 1555, 566, 14, 22, 704) + tufts(1560, 900, 1600, 620, 6, 24, 705), '#5d6a48', 2),
    path(fencePosts.map(([x, y, h]) => box(x, y - h, 8 + h * 0.08, h)).join(''), '#3e3026'),
    line(fencePosts.slice(1).map(([x, y, h], i) => seg(fencePosts[i]![0] + 4, fencePosts[i]![1] - fencePosts[i]![2] * 0.8, x + 4, y - h * 0.8) + seg(fencePosts[i]![0] + 4, fencePosts[i]![1] - fencePosts[i]![2] * 0.4, x + 4, y - h * 0.4)).join(''), '#4f3f30', 4)
  );
}

// ---------------------------------------------------------------------------------------------------------
// Hut

export function hut(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.hut;
  const oilTaken = state.items.includes('oil') || state.used.includes('oil');
  const f = s.flask;
  const h = s.hearth;
  const dr = s.door;

  const wall = boards(0, 0, 1600, 760, 64, 801, true);
  const beamTop = grain(0, 80, 1600, 40, 3, 802);
  const beamLow = grain(0, 200, 1600, 24, 2, 803);
  const doorB = boards(dr.x + 8, dr.y + 8, dr.w - 16, dr.h - 8, 38, 804, true);

  // Floorboards converging towards the hearth.
  const vpX = 760;
  const vpY = 520;
  const floorLines = range(30)
    .map((i) => {
      const xb = -900 + i * 115;
      const xt = vpX + ((xb - vpX) * (760 - vpY)) / (900 - vpY);
      return seg(xt, 760, xb, 900);
    })
    .join('');
  const floorJoints = range(18)
    .map((i) => {
      const y = 775 + hash(i, 805) * 115;
      const x = hash(i, 806) * 1500;
      return seg(x, y, x + 6, y + 18);
    })
    .join('');

  const herbs = (x: number, top: number, len: number, seed: number) =>
    g(
      {},
      line(seg(x, top, x, top + len * 0.3), '#a08560', 1.5),
      line(range(7).map((i) => `M${x} ${r1(top + len * 0.3)}q${r1((i - 3) * 3)} ${r1(len * 0.35)} ${r1((i - 3) * 6 + (hash(i, seed) - 0.5) * 6)} ${r1(len * (0.6 + hash(i, seed + 1) * 0.4))}`).join(''), i2c(seed), 3),
      rect(x - 6, top + len * 0.3 - 2, 12, 6, '#8a5a3c', { rx: 2 })
    );

  // Firewood: rows of 5, 4, 3, 2 log ends.
  const logs: (readonly [number, number])[] = [5, 4, 3, 2].flatMap((n, row) => range(n).map((i) => [403 + row * 11 + i * 22, 764 - row * 21] as const));

  const firebox = `M${h.x + 40} ${h.y + h.h} L${h.x + 40} ${h.y + 110} Q${h.x + 40} ${h.y + 70} ${h.x + 80} ${h.y + 70} L${h.x + h.w - 80} ${h.y + 70} Q${h.x + h.w - 40} ${h.y + 70} ${h.x + h.w - 40} ${h.y + 110} L${h.x + h.w - 40} ${h.y + h.h} Z`;
  const hc = h.x + h.w / 2;

  const flask = g(
    {},
    ellipse(f.x + 65, f.y + 100, 80, 95, 'url(#adva-h-halo)'),
    path(`M${f.x + 42} ${f.y + 160} Q${f.x + 32} ${f.y + 160} ${f.x + 32} ${f.y + 145} L${f.x + 32} ${f.y + 85} Q${f.x + 32} ${f.y + 58} ${f.x + 55} ${f.y + 50} L${f.x + 55} ${f.y + 32} L${f.x + 75} ${f.y + 32} L${f.x + 75} ${f.y + 50} Q${f.x + 98} ${f.y + 58} ${f.x + 98} ${f.y + 85} L${f.x + 98} ${f.y + 145} Q${f.x + 98} ${f.y + 160} ${f.x + 88} ${f.y + 160} Z`, '#c0913f', { stroke: '#5c4720', 'stroke-width': 3 }),
    path(`M${f.x + 34} ${f.y + 110} L${f.x + 96} ${f.y + 110} L${f.x + 96} ${f.y + 145} Q${f.x + 96} ${f.y + 157} ${f.x + 86} ${f.y + 157} L${f.x + 44} ${f.y + 157} Q${f.x + 34} ${f.y + 157} ${f.x + 34} ${f.y + 145} Z`, '#8f6424', { opacity: 0.7 }),
    rect(f.x + 52, f.y + 14, 26, 22, '#6b5124', { rx: 4 }),
    line(`M${f.x + 54} ${f.y + 44} h22 M${f.x + 54} ${f.y + 49} h22`, '#5c4720', 2.5),
    line(`M${f.x + 42} ${f.y + 140} L${f.x + 42} ${f.y + 88} Q${f.x + 42} ${f.y + 68} ${f.x + 56} ${f.y + 61}`, '#fbe6b8', 4, { opacity: 0.85 }),
    line(`M${f.x + 55} ${f.y + 15} h20`, RIM, 2)
  );

  return g(
    { class: 'adva-hut' },
    defs(
      linear('adva-h-wall', [[0, '#33281f'], [1, '#54423a']]),
      linear('adva-h-floor', [[0, '#3d2f25'], [1, '#2a201a']]),
      linear('adva-h-dusk', [[0, '#3a4358'], [0.7, '#a1807a'], [1, '#d6a27c']]),
      radial('adva-h-ember', [[0, '#ff9a4d', 0.95], [0.6, '#c2461f', 0.6], [1, '#c2461f', 0]]),
      radial('adva-h-light', [[0, '#ff9a4d', 0.3], [0.5, '#ff9a4d', 0.1], [1, '#ff9a4d', 0]]),
      radial('adva-h-halo', [[0, '#ffd38a', 0.22], [1, '#ffd38a', 0]]),
      clip('adva-h-net', 'M1130 224 L1300 224 L1290 300 Q1215 340 1140 300 Z')
    ),
    // Back wall of vertical boards, lit warm from the hearth.
    rect(0, 0, 1600, 900, 'url(#adva-h-wall)'),
    line(wall.grain, '#2e241d', 1.3, { opacity: 0.8 }),
    line(wall.seams, '#1d1712', 3),
    line(wall.seams, '#6a5444', 1, { transform: 'translate(2 0)', opacity: 0.5 }),
    ellipse(hc, 620, 900, 620, 'url(#adva-h-light)'),
    // Floor: boards, rug, light from the window.
    rect(0, 760, 1600, 140, 'url(#adva-h-floor)'),
    rect(0, 752, 1600, 10, '#1d1712'),
    line(floorLines, '#1e1712', 2.5),
    line(floorJoints, '#1e1712', 2),
    line(floorLines, '#5a4636', 1, { transform: 'translate(2 0)', opacity: 0.5 }),
    ellipse(hc, 840, 290, 48, '#6b3a2e'),
    line(ell(hc, 840, 270, 40) + ell(hc, 840, 210, 30), '#a5683f', 5),
    line(ell(hc, 840, 240, 35) + ell(hc, 840, 150, 20), '#3d2a22', 4),
    ellipse(hc, 840, 90, 12, '#a5683f'),
    line(range(9).map((i) => `M${hc - 290} ${828 + i * 3}l-14 0M${hc + 290} ${828 + i * 3}l14 0`).join(''), '#a5683f', 1.5),
    // Window on the dusk (frame, shutters, sill and a pot of herbs).
    rect(124, 254, 212, 182, '#2a211a'),
    rect(134, 264, 192, 162, 'url(#adva-h-dusk)'),
    path('M134 380 Q200 350 260 370 T326 360 L326 426 L134 426 Z', '#3c4354'),
    path('M180 372 L196 360 L212 372 L212 392 L180 392 Z', '#2a2f3a'),
    path(box(192, 376, 6, 7), '#f2bf6e'),
    line(birds([[250, 300, 6], [266, 294, 5]]), '#2a2f3a', 2),
    line('M230 264 L230 426 M134 345 L326 345', '#2a211a', 6),
    line('M134 264 h192', '#8a6c4e', 1.5),
    rect(84, 258, 40, 176, '#4a3828'),
    rect(336, 258, 40, 176, '#4a3828'),
    line(seg(104, 262, 104, 430) + seg(356, 262, 356, 430) + 'M88 300 h32 M88 392 h32 M340 300 h32 M340 392 h32', '#2e2219', 2),
    rect(116, 436, 228, 12, '#5a4532'),
    line('M116 437 h228', '#a08566', 1.5),
    path('M282 436 L312 436 L308 412 L286 412 Z', '#8a5a3c'),
    line(tufts(288, 412, 306, 412, 3, 26, 811), '#7f8a5a', 2.2),
    // Ceiling beams, nets, hanging herbs.
    rect(0, 0, 1600, 80, '#241c16'),
    line(grain(0, 0, 1600, 80, 4, 812), '#1a1410', 1.5),
    rect(0, 80, 1600, 40, '#2e241c'),
    line(beamTop, '#1d1712', 1.5),
    line('M0 119 h1600', '#6a5444', 2),
    rect(0, 200, 1600, 24, '#2e241c'),
    line(beamLow, '#1d1712', 1.2),
    line('M0 223 h1600', '#6a5444', 2),
    path('M0 120 h1600 v8 h-1600 Z M0 224 h1600 v6 h-1600 Z', SHADOW, { opacity: 0.4 }),
    herbs(340, 224, 80, 821),
    herbs(395, 224, 64, 822),
    herbs(450, 224, 74, 823),
    herbs(930, 120, 70, 824),
    herbs(1180, 120, 60, 825),
    path('M1130 224 L1300 224 L1290 300 Q1215 340 1140 300 Z', '#6e6858', { opacity: 0.45 }),
    g({ 'clip-path': 'url(#adva-h-net)' }, line(range(18).map((i) => seg(1100 + i * 13, 224, 1040 + i * 13, 345) + seg(1040 + i * 13, 224, 1100 + i * 13, 345)).join(''), '#b3a98f', 1.2, { opacity: 0.75 })),
    path(ell(1142, 301, 5, 4) + ell(1176, 316, 5, 4) + ell(1215, 320, 5, 4) + ell(1252, 314, 5, 4) + ell(1288, 300, 5, 4), '#b07a45'),
    // Tools on a peg rail: saw, axe, coiled rope.
    rect(380, 300, 135, 10, '#4a3828'),
    path(ell(397, 305, 3, 3) + ell(452, 305, 3, 3) + ell(500, 305, 3, 3), '#1d1712'),
    path('M385 312 L409 312 L409 430 L385 445 Z', '#9aa0a6'),
    line(range(12).map((i) => `M385 ${318 + i * 10}l-4 5l4 5`).join(''), '#6c7177', 1.5),
    rect(389, 300, 16, 18, '#5a4532', { rx: 3 }),
    line('M452 306 L452 450', '#7a5c40', 7),
    path('M446 318 L430 322 Q424 340 430 356 L446 350 Z', '#7d8288'),
    line('M430 324 Q425 340 430 354', '#c9ccd0', 1.5),
    line(ell(500, 334, 14, 26) + ell(500, 336, 8, 18), '#a08560', 4),
    // Chimney breast, mantel, hearth (stone surround, fire, pot).
    path(`M${h.x + 40} ${h.y - 20} L${h.x + h.w - 40} ${h.y - 20} L${h.x + h.w - 90} 0 L${h.x + 90} 0 Z`, '#4c4239'),
    line(masonry(h.x + 40, 0, h.w - 80, h.y - 20, 26, 48, 831), '#332c26', 1.8),
    path(`M${h.x + 40} ${h.y - 20} L${h.x + 90} 0 L${h.x + 40} 0 Z M${h.x + h.w - 40} ${h.y - 20} L${h.x + h.w - 90} 0 L${h.x + h.w - 40} 0 Z`, '#3a2e26'),
    line(`M${h.x + 90} 0 L${h.x + 40} ${h.y - 20}`, '#7c6c5e', 2),
    ellipse(hc, h.y + h.h + 36, h.w / 2 + 50, 12, SHADOW, { opacity: 0.4 }),
    rect(h.x - 20, h.y + h.h, h.w + 40, 34, '#6a5f55'),
    line(masonry(h.x - 20, h.y + h.h, h.w + 40, 34, 17, 70, 835), '#3e3630', 1.6),
    line(`M${h.x - 20} ${h.y + h.h + 1} h${h.w + 40}`, '#a39280', 1.5),
    rect(h.x, h.y, h.w, h.h, '#5d5147', { rx: 10 }),
    line(masonry(h.x, h.y + 4, h.w, h.h - 4, 30, 56, 832), '#a39280', 1.3, { transform: 'translate(1.5 2)', opacity: 0.45 }),
    line(masonry(h.x, h.y + 4, h.w, h.h - 4, 30, 56, 832), '#352d27', 2.2),
    path(firebox, '#1a1512'),
    line(masonry(h.x + 50, h.y + 90, h.w - 100, h.h - 90, 22, 40, 833), '#2a221d', 1.5),
    ellipse(hc, h.y + h.h - 40, 160, 80, 'url(#adva-h-ember)'),
    line(`M${hc} ${h.y + 70} L${hc} ${h.y + 170}`, '#2b2b2e', 3),
    line(`M${hc - 40} ${h.y + 176} Q${hc} ${h.y + 150} ${hc + 40} ${h.y + 176}`, '#2b2b2e', 3),
    path(`M${hc - 56} ${h.y + 180} Q${hc - 56} ${h.y + 238} ${hc} ${h.y + 238} Q${hc + 56} ${h.y + 238} ${hc + 56} ${h.y + 180} Z`, '#2c2c30'),
    ellipse(hc, h.y + 180, 58, 9, '#3d3d43', { stroke: '#56565c', 'stroke-width': 2 }),
    line(`M${hc - 50} ${h.y + 214} Q${hc} ${h.y + 244} ${hc + 50} ${h.y + 214}`, '#ff9a4d', 2.5, { opacity: 0.8 }),
    path(`M${hc - 70} ${h.y + h.h - 22} l60 -14 l6 10 l-60 14 Z M${hc + 4} ${h.y + h.h - 34} l66 12 l-4 10 l-66 -12 Z`, '#3a2618'),
    path(`M${hc - 54} ${h.y + h.h - 24} q10 -38 20 -12 q8 -30 18 -2 q10 -36 22 0 q8 -26 16 4 Z M${hc + 14} ${h.y + h.h - 30} q8 -30 18 -6 q8 -22 14 4 Z`, '#ff8a3d', { opacity: 0.9 }),
    path(`M${hc - 40} ${h.y + h.h - 26} q8 -22 14 -4 q8 -20 14 2 Z`, '#ffd38a'),
    ...range(6).map((i) => ellipse(h.x + 110 + i * 32, h.y + h.h - 14, 16, 7, i % 2 ? '#ff8a3d' : '#d4552a')),
    line(`M${h.x + 40} ${h.y + h.h} L${h.x + 40} ${h.y + 110} Q${h.x + 40} ${h.y + 70} ${h.x + 80} ${h.y + 70} L${h.x + h.w - 80} ${h.y + 70}`, RIM, 2.5, { opacity: 0.6 }),
    rect(h.x - 20, h.y - 20, h.w + 40, 30, '#4a3626'),
    line(grain(h.x - 20, h.y - 20, h.w + 40, 30, 3, 834), '#2e2219', 1.3),
    line(`M${h.x - 20} ${h.y - 19} h${h.w + 40}`, RIM, 2.5, { opacity: 0.8 }),
    path(`M${h.x + 10} ${h.y - 20} q-6 -14 4 -26 l18 0 q10 12 4 26 Z`, '#8a5a3c'),
    path(`M${h.x + h.w - 60} ${h.y - 20} l4 -22 h30 l4 22 Z`, '#6b6f74'),
    // Firewood.
    ...logs.map(([x, y]) => ellipse(x, y, 11, 11, '#6a4a30')),
    path(logs.map(([x, y]) => ell(x, y, 7, 7)).join(''), '#b08a5c'),
    line(logs.map(([x, y]) => ell(x, y, 3, 3)).join(''), '#7a5a3a', 1.2),
    ellipse(450, 777, 60, 5, SHADOW, { opacity: 0.4 }),
    // Table with bowl, cup and loaf; stool in front.
    ellipse(230, 785, 170, 10, SHADOW, { opacity: 0.4 }),
    rect(96, 616, 16, 166, '#4a3626'),
    rect(348, 616, 16, 166, '#4a3626'),
    rect(78, 596, 304, 18, '#6b4f38'),
    rect(88, 614, 284, 22, '#5a412e'),
    line(grain(78, 596, 304, 18, 2, 841) + grain(88, 614, 284, 22, 2, 842), '#4a3626', 1.2),
    line('M79 597 h302', '#b08c66', 2),
    path('M128 596 Q128 576 158 574 Q188 576 188 596 Z', '#8a5a3c'),
    line('M130 586 h56', '#5c3a26', 2),
    path('M220 596 L222 572 L240 572 L242 596 Z', '#a89a84'),
    line('M242 580 q8 2 0 10', '#a89a84', 3),
    path('M272 596 Q270 576 300 574 Q330 576 328 596 Z', '#a7773f'),
    line('M284 582 l6 -4 M298 580 l6 -4 M312 582 l6 -4', '#6b4a22', 2),
    ellipse(300, 822, 52, 5, SHADOW, { opacity: 0.4 }),
    line('M268 702 L258 822 M332 702 L342 822 M286 706 L284 812 M314 706 L316 812', '#4a3626', 7),
    ellipse(300, 700, 46, 10, '#6b4f38'),
    line('M256 698 q44 -10 88 0', '#b08c66', 2),
    // Shelf with jars and the oil flask (until taken).
    rect(f.x - 60, f.y + f.h, f.w + 160, 18, '#4a3626'),
    line(`M${f.x - 60} ${f.y + f.h + 1} h${f.w + 160}`, '#b08c66', 2),
    path(`M${f.x - 40} ${f.y + f.h + 18} l0 34 l28 -34 Z M${f.x + f.w + 70} ${f.y + f.h + 18} l0 34 l28 -34 Z`, '#3a2c21'),
    path(`M${f.x - 45} ${f.y + f.h} Q${f.x - 50} ${f.y + f.h - 40} ${f.x - 22} ${f.y + f.h - 46} Q${f.x + 6} ${f.y + f.h - 40} ${f.x + 2} ${f.y + f.h} Z`, '#7a4f36'),
    line(`M${f.x - 44} ${f.y + f.h - 20} q22 6 44 0`, '#5a3826', 2),
    rect(f.x + 120, f.y + 70, 40, 90, '#4f5d4b', { rx: 6 }),
    rect(f.x + 124, f.y + 62, 32, 10, '#3b4538', { rx: 3 }),
    rect(f.x + 170, f.y + 110, 26, 50, '#6b5a4a', { rx: 5 }),
    rect(f.x + 200, f.y + 122, 24, 38, '#5a4a3e', { rx: 5 }),
    oilTaken ? ellipse(f.x + 65, f.y + f.h + 1, 30, 3, '#6a5646') : flask,
    // Water barrel, clay pots, and a broom.
    barrel(940, 776, 84, 130, 851),
    rect(934, 640, 96, 8, '#4a3424', { rx: 3 }),
    ellipse(1070, 776, 46, 5, SHADOW, { opacity: 0.4 }),
    path('M1040 776 Q1030 740 1050 726 L1062 726 Q1082 740 1072 776 Z M1076 776 Q1070 752 1084 744 L1092 744 Q1106 752 1100 776 Z', '#8a5a3c'),
    line('M1044 750 q12 6 26 0 M1078 760 q10 4 20 0', '#5c3a26', 2),
    line('M1230 470 L1200 760', '#7a5c40', 6),
    path('M1186 742 L1214 742 L1222 790 L1176 790 Z', '#a08a5a'),
    line('M1182 760 L1180 790 M1192 756 L1190 790 M1204 756 L1206 790 M1214 760 L1218 790', '#6b5a38', 2),
    // Door back to the square: frame, boards, battens, ring; cool light at the gaps. Steps up to it.
    path('M1296 774 L1564 774 L1564 738 L1548 738 L1548 702 L1312 702 L1312 738 L1296 738 Z', '#5a4532'),
    line('M1296 739 h268 M1312 703 h236', '#a08566', 2),
    line(grain(1300, 742, 260, 30, 2, 861) + grain(1316, 706, 228, 30, 2, 862), '#3a2c21', 1.2),
    rect(dr.x - 14, dr.y - 14, dr.w + 28, dr.h + 14, '#5c4636'),
    line(`M${dr.x - 13} ${dr.y + dr.h} L${dr.x - 13} ${dr.y - 13} L${dr.x + dr.w + 13} ${dr.y - 13}`, RIM, 2.5, { opacity: 0.7 }),
    rect(dr.x, dr.y, dr.w, dr.h, '#9fb0c8', { rx: 12, opacity: 0.35 }),
    rect(dr.x + 3, dr.y + 3, dr.w - 6, dr.h - 7, '#3d2e23', { rx: 10 }),
    line(doorB.seams, '#241a13', 2.5),
    line(doorB.grain, '#33261c', 1.3),
    path(box(dr.x + 8, dr.y + 50, dr.w - 16, 22) + box(dr.x + 8, dr.y + dr.h - 80, dr.w - 16, 22), '#4f3b2c'),
    line(`M${dr.x + 20} ${dr.y + dr.h - 80} L${dr.x + dr.w - 20} ${dr.y + 72}`, '#4f3b2c', 20),
    line(`M${dr.x + 8} ${dr.y + 51} h${dr.w - 16} M${dr.x + 8} ${dr.y + dr.h - 79} h${dr.w - 16}`, '#8a6c4e', 1.5),
    path(range(5).map((i) => ell(dr.x + 22 + i * 39, dr.y + 61, 2, 2) + ell(dr.x + 22 + i * 39, dr.y + dr.h - 69, 2, 2)).join(''), '#8d8f93'),
    rect(dr.x + 120, dr.y + 214, 60, 8, '#2b2724', { rx: 3 }),
    line(ell(dr.x + 160, dr.y + 240, 11, 11), '#c9a052', 4),
    rect(dr.x + 150, dr.y + 210, 20, 20, '#a8823b', { rx: 10 }),
    // A cloak on a peg by the door.
    path('M1560 300 Q1548 380 1552 520 L1600 520 L1600 300 Z', '#3a3f48'),
    line('M1572 312 Q1566 400 1570 516', '#262a31', 2.5),
    ellipse(hc, 820, 360, 90, 'url(#adva-h-light)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 1: the keepers' shore. Shared bits.

export const has = (state: Readonly<AdventureState>, item: string): boolean => state.items.includes(item) || state.used.includes(item);
export const isSet = (state: Readonly<AdventureState>, flag: string): boolean => (state.flags[flag] ?? 0) > 0;

export const DUSK: readonly Stop[] = [[0, '#212a3c'], [0.45, '#4c5370'], [0.82, '#a98479'], [1, '#e2b48c']];
export const MIST: readonly Stop[] = [[0, '#e3e6eb', 0], [0.3, '#e3e6eb', 1], [0.7, '#e3e6eb', 1], [1, '#e3e6eb', 0]];
export const WIN_GLOW: readonly Stop[] = [[0, '#ffc06a', 0.45], [1, '#ffc06a', 0]];
export const JOINT = '#3f3b37';
export const STONE_LIT = '#9a938a';
export const WEED = '#56633f';
export const IRON = '#2f343b';
export const STAIN = '#2d3129';

/** Dry cracks in a mud flat: short zigzags with a side branch, larger towards the viewer (`y1`). */
export function cracks(x0: number, x1: number, y0: number, y1: number, count: number, seed: number): string {
  let d = '';
  for (let i = 0; i < count; i++) {
    const v = (i + hash(i, seed)) / count;
    let x = x0 + (x1 - x0) * hash(i, seed + 1);
    let y = y0 + (y1 - y0) * v;
    const s = 6 + 26 * v;
    d += `M${r1(x)} ${r1(y)}`;
    for (let k = 0; k < 4; k++) {
      x += (0.4 + hash(i * 7 + k, seed + 2)) * s;
      y += (hash(i * 7 + k, seed + 3) - 0.5) * s * 0.5;
      d += `L${r1(x)} ${r1(y)}`;
      if (k === 1) d += `l${r1((hash(i, seed + 4) - 0.5) * s)} ${r1(s * 0.35)}M${r1(x)} ${r1(y)}`;
    }
  }
  return d;
}

/** Pebbles as small flat ellipses, larger towards the viewer. */
export function pebbles(x0: number, x1: number, y0: number, y1: number, count: number, seed: number, size = 6): string {
  return range(count)
    .map((i) => {
      const v = hash(i, seed + 1);
      const s = size * (0.4 + v) * (0.6 + hash(i, seed + 2) * 0.6);
      return ell(x0 + (x1 - x0) * hash(i, seed), y0 + (y1 - y0) * v, s, s * 0.45);
    })
    .join('');
}

/** Strands of dried weed hanging down from a line. */
export function weedHang(x0: number, x1: number, y: number, count: number, len: number, seed: number): string {
  return range(count)
    .map((i) => {
      const x = x0 + ((x1 - x0) * (i + hash(i, seed))) / count;
      const l = len * (0.4 + hash(i, seed + 1) * 0.6);
      const sway = (hash(i, seed + 2) - 0.5) * 10;
      return `M${r1(x)} ${r1(y)}q${r1(sway)} ${r1(l * 0.5)} ${r1(sway * 0.4)} ${r1(l)}`;
    })
    .join('');
}

/** Bird footprints across mud: three toes each. */
export const prints = (pts: readonly (readonly [number, number])[]): string => pts.map(([x, y]) => `M${x} ${y}l-6 -7M${x} ${y}l0 -9M${x} ${y}l6 -7M${x} ${y}l0 3`).join('');

/** An empty window opening in a drowned house: dark hole, a rotten frame remnant and a stone sill. */
export function emptyWindow(x: number, y: number, w: number, h: number, seed: number): SVGGElement {
  return g(
    {},
    rect(x - 5, y - 5, w + 10, h + 10, '#4b4744'),
    rect(x, y, w, h, '#15171b'),
    line(seg(x + w * 0.5, y, x + w * 0.5 + (hash(seed, 1) - 0.5) * 6, y + h * 0.55) + seg(x, y + h * 0.45, x + w * 0.4, y + h * 0.45), '#3a2c21', 3),
    rect(x - 9, y + h + 3, w + 18, 7, '#5a554f'),
    line(seg(x - 8, y + h + 3.5, x + w + 8, y + h + 3.5), STONE_LIT, 1.5),
    line(weedHang(x - 6, x + w + 6, y + h + 10, 4, 22, seed), WEED, 1.5)
  );
}

interface ShoreHouse {
  x: number;
  w: number;
  base: number;
  eaveY: number;
  ridgeY: number;
  inset: number;
  wall: string;
  roof: string;
  seed: number;
  windows?: readonly (readonly [number, number])[];
  door?: readonly [number, number];
  chimney?: number;
  hole?: boolean;
}

/** A stone house that stood under water for a century: stained walls, tide lines, weed, an open door. */
export function shoreHouse(h: ShoreHouse): SVGGElement {
  const roofD = `M${h.x - 12} ${h.eaveY + 4} L${h.x + h.inset} ${h.ridgeY} L${h.x + h.w - h.inset} ${h.ridgeY} L${h.x + h.w + 12} ${h.eaveY + 4} Z`;
  const wallH = h.base - h.eaveY;
  const hole = h.hole ? path(`M${h.x + h.w * 0.45} ${h.eaveY + 2} L${h.x + h.w * 0.5} ${h.ridgeY + 14} L${h.x + h.w * 0.66} ${h.ridgeY + 22} L${h.x + h.w * 0.7} ${h.eaveY + 2} Z`, '#15171b') : g({});
  const rafters = h.hole ? line(range(4).map((i) => seg(h.x + h.w * (0.5 + i * 0.055), h.ridgeY + 14, h.x + h.w * (0.48 + i * 0.06), h.eaveY + 2)).join(''), '#3a2c21', 3) : g({});
  const [dx, dw] = h.door ?? [0, 0];
  const dh = Math.min(wallH - 20, 96);
  return g(
    {},
    h.chimney === undefined ? g({}) : g({}, rect(h.chimney, h.ridgeY - 26, 18, 40, '#3a3236'), line(masonry(h.chimney, h.ridgeY - 26, 18, 40, 8, 9, h.seed), '#2a2427', 1)),
    rect(h.x, h.eaveY, h.w, wallH, h.wall),
    line(masonry(h.x, h.eaveY + 4, h.w, wallH - 4, 16, 30, h.seed), SHADOW, 1, { opacity: 0.35 }),
    rect(h.x, h.eaveY + wallH * 0.35, h.w, wallH * 0.65, STAIN, { opacity: 0.35 }),
    line(grain(h.x, h.eaveY + wallH * 0.3, h.w, wallH * 0.6, 4, h.seed + 1), '#c9c2b0', 1.2, { opacity: 0.35 }),
    line(grain(h.x, h.eaveY + wallH * 0.32, h.w, wallH * 0.6, 3, h.seed + 2), STAIN, 2, { opacity: 0.5 }),
    path(roofD, h.roof),
    line(tiles(h.x + h.inset, h.x + h.w - h.inset, h.ridgeY, h.x - 12, h.x + h.w + 12, h.eaveY + 4, 10, 13), '#25222a', 1.2),
    hole,
    rafters,
    line(`M${h.x - 12} ${h.eaveY + 4} L${h.x + h.inset} ${h.ridgeY} L${h.x + h.w - h.inset} ${h.ridgeY}`, '#8c7d72', 2, { opacity: 0.55 }),
    rect(h.x - 12, h.eaveY + 3, h.w + 24, 5, '#2a2427'),
    line(weedHang(h.x - 10, h.x + h.w + 10, h.eaveY + 8, Math.round(h.w / 14), 26, h.seed + 3), WEED, 1.6),
    ...(h.windows ?? []).map(([wx, wy], i) => emptyWindow(wx, wy, 30, 40, h.seed + i)),
    h.door === undefined
      ? g({})
      : g(
          {},
          rect(dx - 5, h.base - dh - 5, dw + 10, dh + 5, '#4b4744'),
          rect(dx, h.base - dh, dw, dh, '#121316'),
          path(`M${dx} ${h.base - dh} L${dx + dw * 0.32} ${h.base - dh + 8} L${dx + dw * 0.32} ${h.base - 4} L${dx} ${h.base} Z`, '#4a3a2c'),
          line(seg(dx + dw * 0.16, h.base - dh + 6, dx + dw * 0.16, h.base - 4), '#2e2219', 1.5)
        ),
    path(range(Math.round(h.w / 30)).map((i) => ell(h.x + 10 + i * 30 + hash(i, h.seed) * 12, h.base + 1, 14 + hash(i, h.seed + 1) * 10, 5)).join(''), '#4a4038')
  );
}

/** A big dam wall face: blocks, buttresses, weep stains and a parapet. `top` is the crest line at x0..x1. */
export function damFace(x0: number, x1: number, top: number, bottom: number, seed: number, far = false): SVGGElement {
  const face = far ? '#4f566b' : '#5a5f6c';
  const joints = far ? '#454b5e' : '#454955';
  const pillars = range(Math.floor((x1 - x0) / 170))
    .map((i) => box(x0 + 60 + i * 170, top + 14, far ? 14 : 26, bottom - top - 14))
    .join('');
  const weeps = range(Math.round((x1 - x0) / 40))
    .map((i) => {
      const x = x0 + (x1 - x0) * hash(i, seed + 5);
      const len = (bottom - top) * (0.2 + hash(i, seed + 6) * 0.6);
      return box(x, top + 16 + hash(i, seed + 7) * 20, 3 + hash(i, seed + 8) * 6, len);
    })
    .join('');
  return g(
    {},
    rect(x0, top, x1 - x0, bottom - top, face),
    line(masonry(x0, top + 16, x1 - x0, bottom - top - 16, far ? 14 : 26, far ? 40 : 70, seed), joints, far ? 1 : 1.6),
    path(weeps, '#353a45', { opacity: far ? 0.3 : 0.45 }),
    path(pillars, far ? '#596078' : '#666b78'),
    line(range(Math.floor((x1 - x0) / 170)).map((i) => seg(x0 + 60 + i * 170, top + 16, x0 + 60 + i * 170, bottom)).join(''), '#8a8fa0', 1.5, { opacity: far ? 0.4 : 0.6 }),
    rect(x0, top, x1 - x0, 16, far ? '#5d6479' : '#6d7282'),
    line(seg(x0, top + 1, x1, top + 1), '#a8a9b4', 1.5, { opacity: 0.7 }),
    path(range(Math.round((x1 - x0) / 28)).map((i) => box(x0 + i * 28 + 6, top - 8, 14, 8)).join(''), far ? '#4f566b' : '#5d6270')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Landing

export function landing(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.landing;
  const keyGone = has(state, 'gate-key');
  const k = s.keeper;
  const st = s.steps;

  // Stone steps climbing along the quay wall: a tread (top face) and a riser per step, from the mud upwards.
  const stepN = 11;
  let treads = '';
  let risers = '';
  let edges = '';
  let stepJoints = '';
  for (let i = 0; i < stepN; i++) {
    const t = i / (stepN - 1);
    const xl = st.x + 10 + t * 90;
    const xr = st.x + st.w - 70 + t * 70;
    const y = st.y + st.h - 20 - t * (st.h - 50);
    risers += box(xl, y, xr - xl, 26 + (1 - t) * 8);
    treads += `M${r1(xl)} ${r1(y)}L${r1(xl + 10)} ${r1(y - 9)}L${r1(xr + 8)} ${r1(y - 9)}L${r1(xr)} ${r1(y)}Z`;
    edges += seg(xl + 1, y, xr - 1, y);
    stepJoints += seg(xl + (xr - xl) * (0.3 + hash(i, 1101) * 0.4), y + 2, xl + (xr - xl) * (0.3 + hash(i, 1101) * 0.4), y + 24);
  }
  const quay = 'M1170 372 L1600 344 L1600 800 L1170 780 Z';

  // The ferry, grounded with its bow towards the wreck; the keeper sits on the bow.
  const hullD = 'M-60 628 Q170 668 396 586 Q388 650 330 712 Q170 760 -60 748 Z';
  const ferryStrakes = [18, 38, 60, 84].map((o) => `M-60 ${628 + o} Q170 ${668 + o} ${396 - o * 0.55} ${586 + o}`).join('');

  const keeper = g(
    {},
    path(`M${k.x + 26} 618 Q${k.x + 24} 540 ${k.x + 40} 482 Q${k.x + 50} 444 ${k.x + 72} 436 Q${k.x + 100} 444 ${k.x + 112} 484 Q${k.x + 124} 540 ${k.x + 130} 618 Z`, '#363c48'),
    line(`M${k.x + 56} 470 Q${k.x + 48} 540 ${k.x + 44} 612 M${k.x + 76} 476 Q${k.x + 78} 540 ${k.x + 80} 614 M${k.x + 96} 480 Q${k.x + 104} 540 ${k.x + 112} 612`, '#22262e', 3),
    path(`M${k.x + 86} 590 L${k.x + 148} 598 Q${k.x + 158} 602 ${k.x + 156} 614 L${k.x + 150} 668 L${k.x + 134} 668 L${k.x + 132} 620 L${k.x + 84} 620 Z`, '#2f343f'),
    line(`M${k.x + 98} 600 L${k.x + 146} 604`, '#4a5160', 2),
    ellipse(k.x + 144, 670, 15, 6, '#1a1c22'),
    line(`M${k.x + 40} 566 Q${k.x + 72} 576 ${k.x + 108} 566`, '#7a6650', 4),
    path(`M${k.x + 42} ${k.y + 112} Q${k.x + 40} ${k.y + 50} ${k.x + 72} ${k.y + 32} Q${k.x + 106} ${k.y + 50} ${k.x + 108} ${k.y + 112} Q${k.x + 92} ${k.y + 128} ${k.x + 72} ${k.y + 128} Q${k.x + 54} ${k.y + 128} ${k.x + 42} ${k.y + 112} Z`, '#363c48'),
    ellipse(k.x + 82, k.y + 98, 15, 19, '#14171c'),
    ellipse(k.x + 88, k.y + 104, 4, 3, '#6a5a4c', { opacity: 0.8 }),
    // Hands mending a rope across the lap.
    line(`M${k.x + 70} 590 q30 -14 60 -4 q20 8 30 30 q8 22 -6 50`, '#a08560', 4),
    line(ell(k.x + 62, 600, 18, 6), '#a08560', 3.5),
    path(`M${k.x + 98} 540 Q${k.x + 116} 560 ${k.x + 112} 584 L${k.x + 100} 588 Q${k.x + 98} 566 ${k.x + 88} 552 Z`, '#2c313b'),
    ellipse(k.x + 106, 588, 8, 6, '#9c8370'),
    ellipse(k.x + 128, 584, 7, 6, '#9c8370'),
    line(`M${k.x + 44} ${k.y + 110} Q${k.x + 42} ${k.y + 52} ${k.x + 72} ${k.y + 34}M${k.x + 28} 616 Q${k.x + 26} 540 ${k.x + 42} 482`, RIM, 3, { opacity: 0.75 })
  );

  // The wreck: two broken halves sunk into the mud, ribs showing.
  const bowHalf = 'M716 716 Q744 650 836 628 L872 640 L866 652 L884 660 L878 676 L896 690 L890 742 Q800 756 726 742 Z';
  const sternHalf = 'M944 704 L962 690 L956 678 L976 670 L972 660 Q1070 640 1152 660 L1150 726 Q1060 752 952 748 Z';
  const ribs =
    range(5).map((i) => `M${742 + i * 30} ${742 - i * 2}Q${746 + i * 30} ${690 - i * 8} ${770 + i * 26} ${652 - i * 3}`).join('') +
    range(5).map((i) => `M${982 + i * 34} ${748 - i}Q${990 + i * 34} ${700} ${986 + i * 34} ${664 - i * 2}`).join('');
  const wreckRim = 'M720 712 Q746 652 836 630 M972 662 Q1070 642 1150 662';

  const glint = keyGone
    ? g({})
    : g(
        {},
        ellipse(1110, 764, 64, 22, 'url(#adva-l-glint)'),
        path('M1100 766 Q1110 756 1122 762 L1118 768 Q1108 770 1100 766 Z', '#c9a052'),
        ellipse(1112, 763, 6, 2.5, '#fff3c8'),
        line('M1112 746 v34 M1090 763 h44', '#fff3c8', 1.8, { opacity: 0.9 }),
        line('M1102 754 l20 18 M1122 754 l-20 18', '#fff3c8', 1, { opacity: 0.6 })
      );
  // Once the key is out: rake drag marks through the mud under the stern.
  const drag = keyGone ? line(range(5).map((i) => `M${1070 + i * 12} 760 Q${1060 + i * 14} 800 ${1000 + i * 18} 846`).join(''), '#2a231e', 2.5, { opacity: 0.7 }) : g({});

  const roofs: ShoreHouse[] = [
    { x: 760, w: 170, base: 430, eaveY: 352, ridgeY: 300, inset: 30, wall: '#55524f', roof: '#3d3a40', seed: 1111, windows: [[800, 380]] },
    { x: 950, w: 220, base: 420, eaveY: 330, ridgeY: 262, inset: 36, wall: '#5c5652', roof: '#45393a', seed: 1112, windows: [[1110, 360]], chimney: 1120 },
    { x: 1190, w: 220, base: 380, eaveY: 300, ridgeY: 226, inset: 40, wall: '#59555a', roof: '#3f3b44', seed: 1113, hole: true },
    { x: 1440, w: 180, base: 370, eaveY: 286, ridgeY: 218, inset: 34, wall: '#5f5958', roof: '#463c3c', seed: 1114 }
  ];

  return g(
    { class: 'adva-landing' },
    defs(
      linear('adva-l-sky', DUSK),
      linear('adva-l-water', [[0, '#8f8288'], [0.15, '#5f6879'], [1, '#2e3644']]),
      linear('adva-l-mist', MIST, false),
      linear('adva-l-mud', [[0, '#5e544b'], [0.25, '#4b4239'], [1, '#2a241f']]),
      linear('adva-l-pool', [[0, '#b39088'], [1, '#55607a']]),
      radial('adva-l-sun', [[0, '#ffd9a6', 0.85], [0.35, '#f0a978', 0.3], [1, '#f0a978', 0]]),
      radial('adva-l-glow', [[0, '#ffd38a', 0.9], [1, '#ffd38a', 0]]),
      radial('adva-l-glint', [[0, '#fff0b8', 0.9], [0.4, '#f3d27a', 0.35], [1, '#f3d27a', 0]]),
      radial('adva-winglow', WIN_GLOW),
      clip('adva-l-hull', hullD)
    ),
    // Sky, low sun, clouds.
    rect(0, 0, 1600, 900, 'url(#adva-l-sky)'),
    ellipse(380, 392, 300, 200, 'url(#adva-l-sun)'),
    ellipse(380, 388, 28, 28, '#f8d6a8'),
    path(cloud(60, 140, 360, 21) + cloud(560, 80, 420, 22) + cloud(1120, 120, 400, 23), '#c99683', { transform: 'translate(0 6)', opacity: 0.8 }),
    path(cloud(60, 140, 360, 21) + cloud(560, 80, 420, 22) + cloud(1120, 120, 400, 23), '#3c4460'),
    line(birds([[470, 230, 9], [494, 220, 7], [514, 236, 8]]), '#1e2330', 2.5),
    // The dam far behind the shore, with its sluice house on the crest.
    path('M520 402 Q560 300 640 196 L700 196 L700 402 Z', '#454b5d'),
    damFace(660, 1600, 172, 402, 1121, true),
    rect(1250, 120, 80, 56, '#4f566b'),
    path('M1240 122 L1290 96 L1340 122 Z', '#3f4557'),
    path(box(1262, 136, 10, 16) + box(1306, 136, 10, 16), '#2f3443'),
    // The far shore of the lake (the village side), and the drowned towers.
    path('M0 392 Q120 370 260 384 T520 380 L560 402 L0 402 Z', '#3a4152'),
    path('M60 380 L82 366 L104 380 Z', '#2a2f3a'),
    rect(66, 380, 34, 18, '#2d323e'),
    path(box(74, 386, 5, 6), '#f2bf6e'),
    path('M430 400 L430 360 L440 346 L450 360 L450 400 Z M470 400 L470 372 L478 362 L486 372 L486 400 Z', '#46505f'),
    // Lake water, fog band.
    rect(0, 400, 900, 200, 'url(#adva-l-water)'),
    path(range(10).map((j) => box(380 - (80 - j * 6) / 2 + (hash(j, 1131) - 0.5) * 24, 406 + j * 7, 80 - j * 6, 3)).join(''), '#f3c79c', { opacity: 0.5 }),
    mist('adva-l-mist', 386, 26, 0.2),
    mist('adva-l-mist', 430, 12, 0.08),
    line(ripples(0, 900, 410, 580, 40, 1132), '#8f95a4', 1.5, { opacity: 0.4 }),
    // The shore rising to the houses, and their roofs.
    path('M560 560 Q700 470 880 430 L1170 400 L1600 370 L1600 680 L560 680 Z', '#3b3d36'),
    ...roofs.map((h) => shoreHouse(h)),
    path(smoke(1129, 228, 1133, 6), '#c9ccd2', { opacity: 0.22 }),
    path('M1150 120 L1150 250 L1190 250 L1190 120 L1170 100 Z', '#4a4650'),
    path(box(1160, 132, 20, 30), '#1d2027'),
    line(tufts(600, 540, 1170, 420, 26, 18, 1134), '#56633f', 1.8),
    // Mud flat that was lake bottom: wet edge, pools, cracks, pebbles, footprints.
    path('M0 586 Q200 574 420 590 T860 584 Q1000 600 1170 640 L1600 640 L1600 900 L0 900 Z', 'url(#adva-l-mud)'),
    line('M0 586 Q200 574 420 590 T860 584', '#9a8f86', 2, { opacity: 0.6 }),
    path(ell(560, 640, 90, 10) + ell(260, 820, 130, 18) + ell(1040, 860, 110, 14) + ell(640, 760, 60, 8), 'url(#adva-l-pool)', { opacity: 0.75 }),
    line(ell(560, 640, 90, 10) + ell(260, 820, 130, 18) + ell(1040, 860, 110, 14) + ell(640, 760, 60, 8), '#2a241f', 1.5, { opacity: 0.6 }),
    line(cracks(0, 1150, 610, 890, 60, 1141), '#2a231e', 1.6, { opacity: 0.8 }),
    line(cracks(0, 1150, 612, 892, 40, 1142), '#7a6e62', 1, { opacity: 0.45, transform: 'translate(0 2)' }),
    path(pebbles(0, 1160, 600, 900, 70, 1143, 7), '#6f665c'),
    line(prints([[480, 720], [500, 736], [486, 756], [508, 772], [492, 792], [514, 808]]), '#2a231e', 1.6),
    path(box(600, 610, 8, 40) + box(624, 618, 7, 30) + box(180, 790, 10, 56), '#2b2219'),
    line(chainLinks(560, 880, 620, 850, 700, 872, 9), IRON, 3),
    // Iron ring on a mooring stone; the ferry tied to it.
    rect(470, 676, 64, 50, '#605a55', { rx: 4 }),
    path('M470 676 L480 666 L544 666 L534 676 Z', '#7d766f'),
    line(masonry(470, 676, 64, 50, 25, 32, 1151), JOINT, 1.4),
    line(ell(502, 700, 12, 14), IRON, 4),
    line('M494 690 q8 -6 16 0', '#8d939b', 1.5),
    ellipse(-40, 760, 470, 22, SHADOW, { opacity: 0.35 }),
    path(hullD, '#6b4a33'),
    g({ 'clip-path': 'url(#adva-l-hull)' }, line(ferryStrakes, '#4b3424', 2.5), line(ferryStrakes, '#8a6446', 1, { transform: 'translate(0 3)', opacity: 0.7 }), rect(-60, 712, 470, 60, '#3a2e26', { opacity: 0.7 })),
    line('M-60 628 Q170 668 396 586', '#3a2a1d', 9),
    line('M-60 625 Q170 665 396 583', '#9a7a58', 2.5, { opacity: 0.8 }),
    line('M396 586 l8 -14', '#3a2a1d', 8),
    line('M404 578 Q450 630 492 690', '#a08560', 3.5),
    path(ell(320, 730, 60, 8) + ell(120, 756, 80, 8), '#4a4038'),
    // The ferry keeper's lamp on the bow post, still burning.
    rect(384, 470, 10, 110, DARK_WOOD),
    rect(384, 470, 40, 7, DARK_WOOD),
    ellipse(414, 512, 90, 80, 'url(#adva-l-glow)'),
    path('M404 486 L424 486 L420 478 L408 478 Z', '#2a211a'),
    rect(402, 486, 24, 32, '#ffe3a3', { stroke: '#2a211a', 'stroke-width': 3 }),
    line('M414 487 v30', '#2a211a', 2),
    rect(399, 517, 30, 6, '#2a211a'),
    keeper,
    // The broken wreck.
    ellipse(940, 752, 250, 18, SHADOW, { opacity: 0.4 }),
    path(bowHalf, '#1d1b1a'),
    path(sternHalf, '#1a1817'),
    line(ribs, '#36312d', 4),
    line('M730 724 Q800 712 886 716 M958 730 Q1050 720 1150 708', '#2c2826', 3),
    path('M1144 652 L1160 656 L1158 734 L1146 736 Z', '#24211f'),
    line('M1156 700 L1176 744 L1186 742', '#24211f', 6),
    line(keyGone ? 'M0 0' : wreckRim, RIM, 2.5, { opacity: 0.75 }),
    line(keyGone ? wreckRim : 'M0 0', '#5a524b', 2, { opacity: 0.6 }),
    path('M700 750 Q730 730 770 740 Q820 734 860 744 Q900 736 940 746 Q990 738 1040 746 Q1100 734 1170 748 Q1120 766 1040 762 Q960 770 880 762 Q790 770 700 750 Z', '#4f463d'),
    line('M712 746 Q740 734 770 742 Q820 736 860 746 M940 748 Q990 740 1040 748 Q1100 738 1160 748', '#7a6e62', 1.5, { opacity: 0.6 }),
    glint,
    drag,
    // Quay wall with the steps up to the lane.
    path(quay, '#5c5751'),
    line(masonry(1170, 370, 430, 420, 30, 64, 1161), JOINT, 1.8),
    path('M1170 560 L1600 540 L1600 800 L1170 780 Z', STAIN, { opacity: 0.45 }),
    line(seg(1170, 560, 1600, 540), '#c9c2b0', 1.5, { opacity: 0.4 }),
    line('M1170 372 L1600 344', STONE_LIT, 2),
    line(weedHang(1172, 1600, 560, 30, 40, 1162), WEED, 2),
    path(risers, '#57524c'),
    path(treads, '#8a837a'),
    line(stepJoints, JOINT, 1.5),
    line(edges, SHADOW, 1.5, { opacity: 0.5 }),
    line(treads.replace(/Z/g, ''), RIM, 1.5, { opacity: 0.55 }),
    line(tufts(st.x + 10, st.y + st.h - 30, st.x + 110, st.y + 30, 10, 16, 1163), WEED, 2),
    path(range(6).map((i) => ell(st.x + 30 + i * 12, st.y + st.h - 20 - i * 46, 16, 5)).join(''), '#4f5a3a', { opacity: 0.8 }),
    path('M1170 780 Q1300 790 1400 796 T1600 800 L1600 830 Q1400 816 1170 800 Z', '#3a322c'),
    line(pebbles(1180, 1600, 800, 880, 0, 1) + cracks(1180, 1600, 810, 880, 14, 1164), '#2a231e', 1.6, { opacity: 0.8 }),
    path(pebbles(1180, 1600, 800, 890, 20, 1165, 7), '#6f665c'),
    // Foreground mud lip and a few reeds.
    path('M0 860 Q300 846 600 862 T1200 858 T1600 864 L1600 900 L0 900 Z', '#221d19'),
    line(reeds(1110, 1200, 905, 70, 140, 7, 1171).stems, '#1d2018', 3),
    path(reeds(1110, 1200, 905, 70, 140, 7, 1171).heads, '#2b1f16')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lane

export function lane(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.lane;
  const towerOpen = isSet(state, 'tower-open');
  const wardenUp = isSet(state, 'warden-called');
  const m = s.mender;
  const mm = s.memorial;
  const sp = s.steps;

  // Cobbles in perspective rows on the lane.
  let cobbles = '';
  for (let y = 694, row = 0; y < 910; row++) {
    const ry = 2.5 + (y - 690) * 0.05;
    const rx = ry * 2.2;
    for (let x = -rx + (row % 2) * rx * 1.15, i = 0; x < 1620; x += rx * 2.6, i++) {
      if (hash(i, row + 1200) < 0.25) continue;
      cobbles += ell(x + (hash(i, row) - 0.5) * rx * 0.5, y, rx * (0.8 + hash(i, row + 60) * 0.3), ry);
    }
    y += ry * 2.4;
  }

  // Steps down to the landing, seen from above: treads get wider towards the viewer.
  const treads = range(5)
    .map((i) => {
      const y = sp.y + 14 + i * 26;
      const inset = 34 - i * 7;
      return box(sp.x + inset, y, sp.w - 2 * inset, 18 + i * 1.5);
    })
    .join('');
  const nosings = range(5)
    .map((i) => seg(sp.x + 34 - i * 7, sp.y + 14 + i * 26, sp.x + sp.w - 34 + i * 7, sp.y + 14 + i * 26))
    .join('');

  // The boathouse with its sagging roof and open boat door.
  const bh = s.boathouse;
  const bhBoards = boards(bh.x, 440, bh.w, 230, 20, 1201, true);
  const bhRoof = `M${bh.x - 26} 446 L${bh.x - 10} 370 Q${bh.x + bh.w / 2} 404 ${bh.x + bh.w + 10} 362 L${bh.x + bh.w + 26} 446 Q${bh.x + bh.w / 2} 470 ${bh.x - 26} 446 Z`;

  const tw = s.tower;
  const doorD = `M1048 610 L1048 502 Q1048 470 1090 470 Q1132 470 1132 502 L1132 610 Z`;
  const doorB = boards(1052, 474, 76, 136, 19, 1202, true);

  const net = 'M458 598 Q522 580 600 598 L614 694 Q540 714 448 700 Z';

  const gh = s.gatehouse;
  const ghWin = { x: 1456, y: 600, w: 46, h: 40 };

  const mender = g(
    {},
    ellipse(m.x + 80, 700, 90, 8, SHADOW, { opacity: 0.4 }),
    // Stool.
    rect(m.x + 22, 600, 120, 12, '#4a3626'),
    line(`M${m.x + 30} 612 L${m.x + 24} 692 M${m.x + 134} 612 L${m.x + 140} 692`, '#3a2a1d', 6),
    // Legs.
    path(`M${m.x + 50} 596 L${m.x + 78} 596 L${m.x + 80} 690 L${m.x + 58} 690 Z M${m.x + 92} 596 L${m.x + 120} 596 L${m.x + 122} 690 L${m.x + 100} 690 Z`, '#3a3f4a'),
    path(ell(m.x + 66, 692, 14, 6) + ell(m.x + 112, 692, 14, 6), '#1e1a17'),
    // Body, slightly bent over the work.
    path(`M${m.x + 44} 600 Q${m.x + 38} 530 ${m.x + 48} 492 Q${m.x + 60} 476 ${m.x + 82} 474 Q${m.x + 108} 476 ${m.x + 118} 494 Q${m.x + 126} 540 ${m.x + 122} 600 Z`, '#7d6a4a'),
    path(`M${m.x + 52} 600 Q${m.x + 48} 540 ${m.x + 56} 500 L${m.x + 70} 496 L${m.x + 70} 600 Z M${m.x + 96} 600 L${m.x + 96} 496 L${m.x + 110} 500 Q${m.x + 118} 540 ${m.x + 114} 600 Z`, '#4e4636'),
    line(`M${m.x + 50} 504 Q${m.x + 44} 550 ${m.x + 62} 584 M${m.x + 116} 504 Q${m.x + 126} 550 ${m.x + 104} 582`, '#6a5a3e', 12),
    rect(m.x + 72, 456, 18, 22, '#9c7a5e'),
    ellipse(m.x + 80, 440, 22, 25, '#b08a6c'),
    path(`M${m.x + 57} 440 Q${m.x + 56} 410 ${m.x + 80} 412 Q${m.x + 106} 410 ${m.x + 104} 438 Q${m.x + 96} 424 ${m.x + 80} 426 Q${m.x + 66} 426 ${m.x + 57} 440 Z`, '#2a221c'),
    line(`M${m.x + 70} 446 h6 M${m.x + 86} 446 h6`, '#3a2a20', 2),
    line(`M${m.x + 74} 458 q6 3 12 0`, '#6e5040', 1.5),
    // The net across the knees, draped to the ground, with floats.
    path(net, '#6e6858', { opacity: 0.6 }),
    g({ 'clip-path': 'url(#adva-n-net)' }, line(range(16).map((i) => seg(440 + i * 12, 580, 380 + i * 12, 720) + seg(380 + i * 12, 580, 440 + i * 12, 720)).join(''), '#b3a98f', 1.3)),
    line('M458 598 Q522 580 600 598', '#a08560', 3),
    path(range(6).map((i) => ell(456 + i * 31, 702 - Math.sin(i) * 4, 5, 3.5)).join(''), '#b07a45'),
    ellipse(m.x + 62, 586, 8, 6, '#b08a6c'),
    ellipse(m.x + 104, 584, 8, 6, '#b08a6c'),
    line(`M${m.x + 106} 584 l18 -14`, '#c9b48a', 2.5),
    // A heap of net beside him.
    path('M600 700 Q606 672 632 668 Q660 670 664 700 Z', '#6e6858'),
    line(grain(604, 674, 58, 24, 4, 1203), '#b3a98f', 1.2),
    line(`M${m.x + 58} 440 Q${m.x + 56} 410 ${m.x + 80} 412 M${m.x + 46} 596 Q${m.x + 40} 530 ${m.x + 50} 494`, RIM, 2.5, { opacity: 0.7 })
  );

  // The memorial stone: abstract incised lines (names) and one line chiselled away.
  const nameRows = range(8)
    .map((r) => {
      const y = mm.y + 62 + r * 16;
      if (r === 3) return '';
      let d = '';
      for (let x = mm.x + 34 + hash(r, 1210) * 8; x < mm.x + mm.w - 40; ) {
        const len = 10 + hash(Math.round(x), 1211 + r) * 22;
        d += seg(x, y, Math.min(x + len, mm.x + mm.w - 34), y);
        x += len + 8;
      }
      return d;
    })
    .join('');
  const scarY = mm.y + 62 + 3 * 16;
  const scar = `M${mm.x + 30} ${scarY - 7}` + range(8).map((i) => `L${r1(mm.x + 40 + i * 14)} ${r1(scarY - 8 + hash(i, 1212) * 4)}`).join('') + `L${mm.x + mm.w - 30} ${scarY - 5}` + range(8).map((i) => `L${r1(mm.x + mm.w - 40 - i * 14)} ${r1(scarY + 6 + hash(i, 1213) * 4)}`).join('') + 'Z';
  const stoneD = `M${mm.x + 16} ${mm.y + 196} L${mm.x + 16} ${mm.y + 60} Q${mm.x + 16} ${mm.y + 8} ${mm.x + 85} ${mm.y + 4} Q${mm.x + 154} ${mm.y + 8} ${mm.x + 154} ${mm.y + 60} L${mm.x + 154} ${mm.y + 196} Z`;

  const gatehouseWindow = wardenUp
    ? g(
        {},
        ellipse(ghWin.x + 23, ghWin.y + 20, 60, 46, 'url(#adva-winglow)'),
        rect(ghWin.x, ghWin.y, ghWin.w, ghWin.h, '#f3c071'),
        ellipse(ghWin.x + 23, ghWin.y + 26, 9, 11, '#3a3236'),
        rect(ghWin.x - 22, ghWin.y - 2, 20, 44, '#4a3828'),
        rect(ghWin.x + ghWin.w + 2, ghWin.y - 2, 20, 44, '#4a3828')
      )
    : g({}, rect(ghWin.x, ghWin.y, ghWin.w, ghWin.h, '#4a3828'), line(seg(ghWin.x + 23, ghWin.y, ghWin.x + 23, ghWin.y + ghWin.h) + seg(ghWin.x, ghWin.y + 20, ghWin.x + ghWin.w, ghWin.y + 20), '#2e2219', 3));

  const beam = towerOpen
    ? g(
        {},
        ellipse(1272, 694, 92, 6, SHADOW, { opacity: 0.4 }),
        rect(1186, 672, 172, 20, '#4a3828'),
        line(grain(1186, 672, 172, 20, 2, 1204), '#2e2219', 1.2),
        line('M1186 673 h172', '#8a6c4e', 1.5),
        path('M1358 672 l6 4 l-4 4 l6 4 l-6 4 l0 4 Z', '#4a3828')
      )
    : g(
        {},
        line('M1026 650 L1170 466', '#2e2219', 24),
        line('M1026 650 L1170 466', '#4a3828', 18),
        line('M1030 640 L1162 470', '#2e2219', 1.2),
        line('M1018 642 L1160 460', '#8a6c4e', 2),
        path('M1164 456 l14 2 l-6 6 l10 6 l-12 2 Z', '#4a3828')
      );

  return g(
    { class: 'adva-lane' },
    defs(
      linear('adva-n-sky', DUSK),
      linear('adva-n-ground', [[0, '#57514a'], [1, '#3a352f']]),
      linear('adva-n-bell', [[0, '#2f4f45'], [0.4, '#6f9a86'], [1, '#2c463e']], false),
      radial('adva-n-fire', [[0, '#ffb060', 0.5], [1, '#ffb060', 0]]),
      radial('adva-winglow', WIN_GLOW),
      clip('adva-n-net', net),
      clip('adva-n-bhroof', bhRoof)
    ),
    // Sky and the dam behind the shore.
    rect(0, 0, 1600, 900, 'url(#adva-n-sky)'),
    path(cloud(40, 110, 360, 31) + cloud(420, 60, 300, 32), '#c99683', { transform: 'translate(0 6)', opacity: 0.8 }),
    path(cloud(40, 110, 360, 31) + cloud(420, 60, 300, 32), '#3c4460'),
    path('M0 330 Q120 300 260 312 Q400 280 520 230 L600 150 L640 150 L640 700 L0 700 Z', '#3a4152'),
    path('M0 360' + range(30).map((i) => `q10 ${r1(-10 - hash(i, 1220) * 16)} 20 0`).join('') + 'L600 700 L0 700 Z', '#2f3544'),
    damFace(600, 1600, 120, 720, 1221),
    // The gatehouse at the end of the lane, against the dam.
    path(smoke(1540, 500, 1222, 6), '#c9ccd2', { opacity: 0.25 }),
    rect(1530, 508, 18, 40, '#4a4650'),
    rect(gh.x + 10, 560, 190, 196, '#6a645e'),
    line(masonry(gh.x + 10, 562, 190, 194, 20, 36, 1223), JOINT, 1.4),
    path(`M${gh.x - 4} 566 L${gh.x + 30} 520 L${gh.x + 214} 520 L${gh.x + 214} 566 Z`, '#433d40'),
    line(tiles(gh.x + 30, gh.x + 214, 520, gh.x - 4, gh.x + 214, 566, 9, 12), '#25222a', 1.1),
    line(`M${gh.x - 4} 566 L${gh.x + 30} 520 L${gh.x + 214} 520`, RIM, 2, { opacity: 0.6 }),
    rect(ghWin.x - 6, ghWin.y - 6, ghWin.w + 12, ghWin.h + 12, '#2a211a'),
    gatehouseWindow,
    rect(ghWin.x - 10, ghWin.y + ghWin.h + 4, ghWin.w + 20, 6, '#7d766f'),
    // The bell tower, rising over the roofs.
    rect(tw.x + 10, 150, tw.w - 20, 500, '#625c57'),
    line(masonry(tw.x + 10, 152, tw.w - 20, 498, 24, 44, 1224), JOINT, 1.6),
    rect(tw.x + 10, 320, tw.w - 20, 330, STAIN, { opacity: 0.35 }),
    line(grain(tw.x + 10, 316, tw.w - 20, 300, 4, 1225), '#c9c2b0', 1.2, { opacity: 0.35 }),
    line(seg(tw.x + tw.w - 11, 152, tw.w + tw.x - 11, 650), STONE_LIT, 2, { opacity: 0.6 }),
    rect(tw.x, 140, tw.w, 14, '#4f4a46'),
    rect(tw.x + 4, 40, tw.w - 8, 100, '#5a5550'),
    path('M1040 140 L1040 82 Q1040 56 1090 56 Q1140 56 1140 82 L1140 140 Z', '#14171c'),
    path('M1068 76 L1112 76 Q1116 110 1128 124 L1052 124 Q1064 110 1068 76 Z', 'url(#adva-n-bell)'),
    line('M1052 124 h76', '#9cc4ae', 1.5),
    line('M1090 56 v20', IRON, 3),
    rect(tw.x - 6, 34, tw.w + 12, 10, '#3f3b44'),
    path(`M${tw.x - 10} 36 L1090 -40 L${tw.x + tw.w + 10} 36 Z`, '#3f3b44'),
    line(tiles(1090, 1090, -40, tw.x - 10, tw.x + tw.w + 10, 36, 10, 14), '#25222a', 1.2),
    line(`M${tw.x - 10} 36 L1090 -40`, '#8c7d72', 2, { opacity: 0.55 }),
    line(range(5).map((i) => seg(tw.x + 30 + i * 30, 330 + hash(i, 1226) * 20, tw.x + 34 + i * 30, 360 + hash(i, 1226) * 30)).join(''), STAIN, 2, { opacity: 0.6 }),
    // The row of houses along the lane.
    shoreHouse({ x: 670, w: 320, base: 690, eaveY: 400, ridgeY: 306, inset: 50, wall: '#5c5652', roof: '#45393a', seed: 1231, windows: [[700, 452], [930, 452]], door: [880, 46] }),
    shoreHouse({ x: 1188, w: 190, base: 700, eaveY: 430, ridgeY: 360, inset: 34, wall: '#58545a', roof: '#3f3b44', seed: 1232, windows: [[1300, 480]], door: [1214, 44], hole: true }),
    shoreHouse({ x: 290, w: 370, base: 690, eaveY: 380, ridgeY: 286, inset: 52, wall: '#625b56', roof: '#4a3d3a', seed: 1233, chimney: 600 }),
    path(smoke(609, 254, 1234, 7), '#cfd3d8', { opacity: 0.28 }),
    path(smoke(613, 232, 1235, 5), '#cfd3d8', { opacity: 0.18 }),
    windowPane(326, 450, 40, 52, true),
    ellipse(632, 640, 80, 90, 'url(#adva-n-fire)'),
    rect(606, 582, 52, 108, '#2a211a'),
    rect(612, 588, 40, 102, '#d9893f'),
    path('M612 640 L652 630 L652 690 L612 690 Z', '#f3c071', { opacity: 0.6 }),
    line(range(5).map((i) => `M${442 + i * 32} 396l0 6`).join('') + 'M436 400 Q520 426 604 400', '#a08560', 2),
    // Tower base, door and the beam.
    rect(tw.x, 650, tw.w, 16, '#7d766f'),
    rect(tw.x - 10, 666, tw.w + 20, 18, '#6a645e'),
    line(seg(tw.x, 651, tw.x + tw.w, 651) + seg(tw.x - 10, 667, tw.x + tw.w + 10, 667), STONE_LIT, 1.5),
    rect(1040, 610, 100, 40, '#4a4540'),
    path(doorD, '#2e211a'),
    path('M1054 610 L1054 504 Q1054 476 1090 476 Q1126 476 1126 504 L1126 610 Z', '#5a3e2b'),
    line(doorB.seams, '#2e211a', 2),
    line(doorB.grain, '#47311f', 1.2),
    line('M1054 520 h72 M1054 580 h72', '#2b2724', 6),
    line(ell(1112, 552, 7, 7), '#a8823b', 3),
    line(doorD.replace(/ Z$/, ''), RIM, 2.5, { opacity: 0.7 }),
    // The boathouse.
    path(`M${bh.x} 440 L${bh.x + bh.w} 432 L${bh.x + bh.w} 670 L${bh.x} 670 Z`, '#5a4a3c'),
    line(bhBoards.seams, '#2e2219', 2),
    line(bhBoards.grain, '#46382c', 1.1),
    rect(bh.x, 560, bh.w, 110, STAIN, { opacity: 0.4 }),
    line(grain(bh.x, 540, bh.w, 60, 3, 1236), '#c9c2b0', 1.2, { opacity: 0.35 }),
    path(`M${bh.x + 36} 670 L${bh.x + 36} 492 L${bh.x + 174} 488 L${bh.x + 174} 670 Z`, '#121316'),
    path(`M${bh.x + 174} 488 L${bh.x + 214} 502 L${bh.x + 214} 664 L${bh.x + 174} 670 Z`, '#4a3a2c'),
    line(grain(bh.x + 176, 494, 36, 170, 2, 1237, true), '#2e2219', 1.2),
    line(`M${bh.x + 36} 670 L${bh.x + 36} 492 L${bh.x + 174} 488`, RIM, 2.5, { opacity: 0.7 }),
    path(bhRoof, '#3f3b44'),
    line(tiles(bh.x - 10, bh.x + bh.w + 10, 368, bh.x - 26, bh.x + bh.w + 26, 446, 13, 16), '#25222a', 1.2, { 'clip-path': 'url(#adva-n-bhroof)' }),
    path(`M${bh.x + 90} 400 L${bh.x + 120} 398 L${bh.x + 134} 440 L${bh.x + 84} 444 Z`, '#14171c'),
    line(`M${bh.x - 10} 370 Q${bh.x + bh.w / 2} 404 ${bh.x + bh.w + 10} 362`, RIM, 2.5, { opacity: 0.7 }),
    line(weedHang(bh.x - 20, bh.x + bh.w + 20, 452, 16, 30, 1238), WEED, 1.6),
    line(`M${bh.x + 8} 470 L${bh.x - 6} 676 M${bh.x + bh.w - 4} 466 L${bh.x + bh.w + 6} 676`, '#3a2c21', 8),
    // The lane: ground, cobbles, mud and puddles.
    path('M0 686 L1600 692 L1600 900 L0 900 Z', 'url(#adva-n-ground)'),
    path(cobbles, '#6a645c', { opacity: 0.8 }),
    path(ell(300, 760, 90, 10) + ell(1230, 742, 70, 8) + ell(1450, 800, 110, 12), '#7d7f8f', { opacity: 0.5 }),
    path(range(10).map((i) => ell(100 + i * 150 + hash(i, 1239) * 60, 700 + hash(i, 1240) * 8, 40 + hash(i, 1241) * 30, 6)).join(''), '#3f3830'),
    line(tufts(0, 694, 1600, 700, 46, 16, 1242), WEED, 1.6),
    line(`M${gh.x + 20} 760 Q${gh.x + 60} 730 ${gh.x + 110} 756`, '#7a6e62', 2, { opacity: 0.5 }),
    // The memorial stone.
    ellipse(mm.x + 85, mm.y + 208, 96, 8, SHADOW, { opacity: 0.4 }),
    rect(mm.x + 2, mm.y + 192, mm.w - 4, 18, '#6a645e'),
    line(seg(mm.x + 2, mm.y + 193, mm.x + mm.w - 2, mm.y + 193), STONE_LIT, 1.5),
    path(stoneD, '#7b766e'),
    path(`M${mm.x + 16} ${mm.y + 196} L${mm.x + 16} ${mm.y + 120} Q${mm.x + 85} ${mm.y + 140} ${mm.x + 154} ${mm.y + 120} L${mm.x + 154} ${mm.y + 196} Z`, STAIN, { opacity: 0.3 }),
    line(`M${mm.x + 60} ${mm.y + 36} q12 -10 25 0 q12 10 25 0`, '#3a3632', 3),
    line(nameRows, '#3a3632', 2.5),
    line(nameRows, '#a8a196', 1, { transform: 'translate(0 2)', opacity: 0.6 }),
    path(scar, '#3e3a36'),
    line(scar.replace(/Z$/, ''), '#b5ada0', 1.2, { opacity: 0.7 }),
    path(pebbles(mm.x + 20, mm.x + 150, mm.y + 204, mm.y + 214, 7, 1243, 4), '#a8a196'),
    line(stoneD.replace(/ Z$/, ''), RIM, 2.5, { opacity: 0.7 }),
    // The net-mender outside the house with the fire.
    mender,
    // Barrels and a broken cart wheel by the houses.
    barrel(940, 694, 40, 54, 1244),
    line(ell(1330, 670, 28, 28), DARK_WOOD, 6),
    line(range(3).map((i) => seg(1330 + 26 * Math.cos(i), 670 + 26 * Math.sin(i), 1330 - 26 * Math.cos(i), 670 - 26 * Math.sin(i))).join(''), DARK_WOOD, 3),
    beam,
    // Steps down to the landing.
    path(`M${sp.x - 20} ${sp.y} L${sp.x + sp.w + 20} ${sp.y} L${sp.x + sp.w + 60} 900 L${sp.x - 60} 900 Z`, '#2a2622'),
    path(treads, '#7a736a'),
    line(nosings, STONE_LIT, 2),
    line(nosings, RIM, 1.2, { opacity: 0.5, transform: 'translate(0 -2)' }),
    path(`M${sp.x - 30} ${sp.y - 6} L${sp.x + 10} ${sp.y - 6} L${sp.x - 20} 900 L${sp.x - 70} 900 Z M${sp.x + sp.w - 10} ${sp.y - 6} L${sp.x + sp.w + 30} ${sp.y - 6} L${sp.x + sp.w + 70} 900 L${sp.x + sp.w + 20} 900 Z`, '#5f5953'),
    line(seg(sp.x - 30, sp.y - 5, sp.x + 10, sp.y - 5) + seg(sp.x + sp.w - 10, sp.y - 5, sp.x + sp.w + 30, sp.y - 5), STONE_LIT, 2),
    line(tufts(sp.x - 60, 900, sp.x - 20, sp.y, 5, 18, 1245) + tufts(sp.x + sp.w + 20, sp.y, sp.x + sp.w + 60, 900, 5, 18, 1246), WEED, 1.8)
  );
}

// ---------------------------------------------------------------------------------------------------------
// Boathouse (inside)

export function boathouse(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.boathouse;
  const ropeGone = has(state, 'rope');
  const poleGone = has(state, 'pole') || has(state, 'rake');
  const headGone = has(state, 'rake-head') || has(state, 'rake');
  const r = s.rope;
  const rh = s['rake-head'];
  const dr = s.door;

  const wall = boards(0, 200, 1600, 560, 58, 1301, true);
  const rafterL = range(5).map((i) => seg(800 - 160 * i, 40 + 10 * i, 800 - 160 * i - 240, 200)).join('');
  const rafterR = range(5).map((i) => seg(800 + 160 * i, 40 + 10 * i, 800 + 160 * i + 240, 200)).join('');
  const roofSlits = range(9)
    .map((i) => {
      const x = 80 + i * 170 + hash(i, 1302) * 60;
      return box(x, 70 + hash(i, 1303) * 90, 30 + hash(i, 1304) * 40, 2.5);
    })
    .join('');

  const hullD = 'M300 418 Q760 446 1250 400 Q1222 482 1120 516 Q760 548 384 514 Q322 476 300 418 Z';
  const hullStrakes = [20, 42, 66, 92].map((o) => `M290 ${418 + o} Q760 ${446 + o} ${1258 - o * 0.6} ${400 + o * 0.98}`).join('');
  const gaps = box(560, 470, 90, 16) + box(860, 486, 120, 14) + box(1040, 458, 60, 14);

  // Floor: mud with duckboards towards the door; light from the doorway.
  const duck = range(3)
    .map((i) => `M${880 + i * 70} 900 L${948 + i * 70} 900 L${1372 + i * 52} 704 L${1340 + i * 52} 704 Z`)
    .join('');
  const duckJoints = range(3)
    .map((i) => range(4).map((j) => seg(880 + i * 70 + (j + 1) * 98, 900 - (j + 1) * 41, 948 + i * 70 + (j + 1) * 87, 900 - (j + 1) * 41)).join(''))
    .join('');

  const coil = range(4)
    .map((i) => ell(r.x + 110, 690 - i * 15, 96 - i * 8, 24 - i * 2))
    .join('');
  const rope = ropeGone
    ? g({}, ellipse(r.x + 110, 692, 90, 18, '#2e2620', { opacity: 0.6 }))
    : g(
        {},
        path(range(4).map((i) => ell(r.x + 110, 690 - i * 15, 100 - i * 8, 28 - i * 2)).join(''), '#8a7050'),
        line(coil, '#5f4a32', 2),
        line(range(4).map((i) => `M${r.x + 14 + i * 8} ${690 - i * 15}q96 ${30 - i * 2} ${192 - i * 16} 0`).join(''), '#b89a70', 2, { opacity: 0.8, transform: 'translate(0 -5)' }),
        ellipse(r.x + 110, 640, 40, 9, '#3a2c21'),
        line(`M${r.x + 200} 690 q30 10 18 40 q-8 22 22 30`, '#8a7050', 6),
        path(ell(r.x + 60, 698, 26, 6) + ell(r.x + 150, 690, 20, 5), '#4a4038', { opacity: 0.7 }),
        line(`M${r.x + 14} 685 Q${r.x + 20} 652 ${r.x + 110} 640 Q${r.x + 200} 652 ${r.x + 206} 685`, RIM, 2.5, { opacity: 0.75 })
      );

  const pole = poleGone
    ? g({}, line('M738 214 L760 736', '#4a3d33', 10, { opacity: 0.5 }))
    : g(
        {},
        line('M724 742 L804 210', '#2e2219', 15),
        line('M724 742 L804 210', '#8a6a48', 11),
        line('M727 730 L801 222', '#c9a678', 2, { opacity: 0.7 }),
        line('M724 742 L730 702', '#3a3d42', 13),
        line('M804 210 L800 236', '#3a3d42', 13),
        line('M719 740 L800 206', RIM, 2.5, { opacity: 0.75 })
      );

  const tines = range(9).map((i) => seg(rh.x + 30 + i * 20, 650, rh.x + 26 + i * 20, 706)).join('');
  const head = headGone
    ? g({}, path(box(rh.x + 20, 706, 180, 6), '#6a4030', { opacity: 0.5 }))
    : g(
        {},
        line(tines, '#2b2e33', 6),
        line(tines, '#7a4a2e', 2, { transform: 'translate(-1.5 0)' }),
        rect(rh.x + 18, 638, 184, 16, '#3a3d42', { rx: 4 }),
        line(`M${rh.x + 110} 640 L${rh.x + 150} 590`, '#3a3d42', 16),
        ellipse(rh.x + 150, 590, 10, 8, '#15171a'),
        path(ell(rh.x + 60, 646, 8, 3) + ell(rh.x + 150, 648, 10, 3) + ell(rh.x + 128, 610, 5, 4), '#8a4f2c', { opacity: 0.8 }),
        line(`M${rh.x + 20} 639 h180 M${rh.x + 104} 636 L${rh.x + 142} 586`, RIM, 2.5, { opacity: 0.75 })
      );

  return g(
    { class: 'adva-boathouse' },
    defs(
      linear('adva-b-wall', [[0, '#2a221c'], [1, '#3e332a']]),
      linear('adva-b-floor', [[0, '#3a3029'], [1, '#221c18']]),
      linear('adva-b-out', [[0, '#4c5370'], [0.7, '#a98479'], [1, '#d9a983']]),
      linear('adva-b-spill', [[0, '#a98479', 0.35], [1, '#a98479', 0]]),
      linear('adva-b-pool', [[0, '#6a6674'], [1, '#3a3d4a']])
    ),
    // Back wall of boards with mud lines where the water stood.
    rect(0, 0, 1600, 900, 'url(#adva-b-wall)'),
    line(wall.grain, '#241d18', 1.2, { opacity: 0.8 }),
    line(wall.seams, '#18130f', 3),
    line(wall.seams, '#5a4a3c', 1, { transform: 'translate(2 0)', opacity: 0.4 }),
    rect(0, 470, 1600, 300, STAIN, { opacity: 0.45 }),
    line(grain(0, 452, 1600, 40, 3, 1305), '#9a9080', 1.5, { opacity: 0.45 }),
    line(grain(0, 560, 1600, 30, 2, 1306), '#8a8070', 1.2, { opacity: 0.3 }),
    line(weedHang(0, 1600, 470, 60, 30, 1307), '#3e4630', 1.4, { opacity: 0.9 }),
    // Roof: boards, sagging ridge, rafters, slits and a hole of dusk light.
    rect(0, 0, 1600, 200, '#1d1813'),
    line(grain(0, 0, 1600, 200, 10, 1308), '#2a221c', 1.5),
    path(roofSlits, '#a98479', { opacity: 0.6 }),
    path('M1000 96 L1060 84 L1104 120 L1080 150 L1020 140 Z', 'url(#adva-b-out)'),
    line('M1010 100 L1070 132 M1040 90 L1050 146', '#1d1813', 4),
    line(rafterL + rafterR, '#2e241c', 14),
    line(rafterL + rafterR, '#5a4636', 1.5, { transform: 'translate(-5 -3)', opacity: 0.6 }),
    line('M0 50 Q800 92 1600 50', '#2e241c', 26),
    line('M0 38 Q800 80 1600 38', '#6a5444', 2),
    rect(0, 196, 1600, 26, '#2e241c'),
    line(grain(0, 196, 1600, 26, 2, 1309), '#1d1712', 1.2),
    line('M0 221 h1600', '#6a5444', 2),
    // Tools on the wall: crossed oars, a saw, hooks with nets, a lantern.
    line('M90 260 L250 500 M250 260 L90 500', '#6a5038', 8),
    path('M76 236 L100 228 L116 272 L96 280 Z M264 236 L240 228 L224 272 L244 280 Z', '#7a5c40'),
    path('M470 252 L494 252 L494 380 L470 396 Z', '#7d8288'),
    line(range(12).map((i) => `M470 ${258 + i * 11}l-4 5l4 5`).join(''), '#5c6167', 1.5),
    rect(474, 240, 16, 18, '#5a4532', { rx: 3 }),
    path(ell(580, 250, 3, 3) + ell(640, 250, 3, 3) + ell(1220, 250, 3, 3) + ell(1290, 250, 3, 3), '#141210'),
    path('M560 250 L660 250 L650 340 Q610 370 570 340 Z M1200 250 L1310 250 L1300 360 Q1255 390 1210 360 Z', '#6e6858', { opacity: 0.5 }),
    line(range(9).map((i) => seg(560 + i * 12, 250, 572 + i * 10, 350) + seg(1200 + i * 13, 250, 1212 + i * 11, 370)).join(''), '#a99f86', 1.2, { opacity: 0.7 }),
    line('M1160 236 v24', '#2a211a', 3),
    path('M1148 262 L1172 262 L1176 302 L1144 302 Z', '#5a5e64', { stroke: '#2a211a', 'stroke-width': 3 }),
    rect(1142, 302, 36, 7, '#2a211a'),
    // The hull on trestles.
    line('M430 500 L400 770 M430 500 L470 770 M1100 492 L1070 770 M1100 492 L1140 770', '#3a2c21', 12),
    line('M410 700 h52 M1080 700 h52', '#3a2c21', 8),
    ellipse(780, 772, 420, 14, SHADOW, { opacity: 0.4 }),
    path(hullD, '#5a4030'),
    path(gaps, '#161210'),
    line(hullStrakes, '#3a2a1d', 2.5),
    line(hullStrakes, '#7a5a40', 1, { transform: 'translate(0 3)', opacity: 0.6 }),
    line(range(6).map((i) => seg(600 + i * 26, 472, 600 + i * 26, 484)).join(''), '#5a4030', 4),
    line('M300 418 Q760 446 1250 400', '#2e2219', 8),
    line('M300 415 Q760 443 1250 397', '#9a7a58', 2, { opacity: 0.7 }),
    path(range(8).map((i) => ell(420 + i * 100 + hash(i, 1310) * 40, 504 + hash(i, 1311) * 10, 14 + hash(i, 1312) * 10, 3)).join(''), '#3a3029', { opacity: 0.6 }),
    // Floor.
    rect(0, 740, 1600, 160, 'url(#adva-b-floor)'),
    rect(0, 734, 1600, 8, '#18130f'),
    path(ell(560, 830, 120, 14) + ell(260, 870, 90, 10) + ell(860, 880, 70, 8), 'url(#adva-b-pool)', { opacity: 0.7 }),
    path(`M${dr.x} ${dr.y + dr.h} L${dr.x + dr.w} ${dr.y + dr.h} L${dr.x + dr.w + 80} 900 L${dr.x - 240} 900 Z`, 'url(#adva-b-spill)'),
    path(duck, '#5a4532'),
    line(duckJoints, '#2e2219', 2),
    line(range(3).map((i) => seg(882 + i * 70, 898, 1341 + i * 52, 706)).join(''), '#a08566', 1.5),
    path(pebbles(0, 1600, 760, 900, 40, 1313, 6), '#4f463d'),
    line(cracks(0, 900, 760, 890, 16, 1314), '#18130f', 1.4, { opacity: 0.7 }),
    // Odds and ends: bucket, fish traps, anchor.
    path('M520 790 L576 790 L570 750 L526 750 Z', '#5a5e64'),
    line('M524 760 h48 M522 780 h52', '#3a3d42', 3),
    line('M526 752 Q548 722 570 752', '#3a3d42', 2.5),
    barrel(20, 830, 62, 86, 1318),
    barrel(170, 812, 44, 60, 1319),
    // A chain with a hook hanging from the ridge, a shelf with tins.
    line(chainLinks(300, 60, 302, 140, 304, 230, 16), IRON, 2.5),
    line('M304 232 q0 16 -10 16 q-8 0 -8 -8', IRON, 4),
    rect(300, 360, 140, 8, '#4a3828'),
    path(box(310, 332, 22, 28) + box(340, 340, 18, 20) + box(370, 328, 26, 32) + box(404, 342, 16, 18), '#5a5e64'),
    line('M310 333 h22 M370 329 h26', '#a3aab0', 1.5),
    path('M310 368 l0 20 l16 -20 Z M420 368 l0 20 l16 -20 Z', '#3a2c21'),
    line('M640 790 L640 730 M616 744 h48 M600 780 Q640 812 680 780', IRON, 7),
    line(ell(640, 724, 8, 8), IRON, 4),
    // The rope on its crate.
    crate(r.x + 10, 700, 200, 70, 1315),
    rope,
    // The rake head on a low bench.
    rect(rh.x - 30, 708, 280, 18, '#5a4532'),
    line(seg(rh.x - 30, 709, rh.x + 250, 709), '#a08566', 1.5),
    line(`M${rh.x - 16} 726 L${rh.x - 22} 780 M${rh.x + 236} 726 L${rh.x + 242} 780`, '#3a2c21', 9),
    head,
    // The pole, leaning on the wall plate.
    pole,
    // Door to the lane, open: the lane outside.
    rect(dr.x - 16, dr.y - 16, dr.w + 32, dr.h + 16, '#3a2c21'),
    rect(dr.x, dr.y, dr.w, dr.h, 'url(#adva-b-out)'),
    path(`M${dr.x} ${dr.y + 200} L${dr.x + 120} ${dr.y + 180} L${dr.x + 120} ${dr.y + dr.h} L${dr.x} ${dr.y + dr.h} Z`, '#5c5652'),
    line(masonry(dr.x, dr.y + 200, 120, dr.h - 200, 18, 30, 1316), JOINT, 1.2),
    path(`M${dr.x + 120} ${dr.y + 160} L${dr.x + dr.w} ${dr.y + 150} L${dr.x + dr.w} ${dr.y + dr.h} L${dr.x + 120} ${dr.y + dr.h} Z`, '#4f4a4c'),
    path(box(dr.x + 140, dr.y + 220, 26, 34), '#f3c071'),
    path(`M${dr.x} ${dr.y + dr.h - 60} L${dr.x + dr.w} ${dr.y + dr.h - 70} L${dr.x + dr.w} ${dr.y + dr.h} L${dr.x} ${dr.y + dr.h} Z`, '#57514a'),
    path(`M${dr.x + dr.w} ${dr.y} L${dr.x + dr.w + 46} ${dr.y - 30} L${dr.x + dr.w + 46} ${dr.y + dr.h + 30} L${dr.x + dr.w} ${dr.y + dr.h} Z`, '#3d2e23'),
    line(grain(dr.x + dr.w + 4, dr.y - 20, 38, dr.h + 40, 3, 1317, true), '#241a13', 1.3),
    line(`M${dr.x - 15} ${dr.y + dr.h} L${dr.x - 15} ${dr.y - 15} L${dr.x + dr.w + 15} ${dr.y - 15}`, RIM, 2.5, { opacity: 0.7 })
  );
}

// ---------------------------------------------------------------------------------------------------------
// Bell chamber

/** Faint old carvings scattered over the wall: tallies, waves, small boats. */
export function carvings(seed: number, spots: readonly (readonly [number, number])[]): string {
  return spots
    .map(([x, y], i) => {
      const kind = Math.floor(hash(i, seed) * 3);
      if (kind === 0) return range(4 + (i % 3)).map((j) => seg(x + j * 7, y, x + j * 7, y + 22)).join('') + seg(x - 3, y + 16, x + 34, y + 6);
      if (kind === 1) return `M${x} ${y}q8 -8 16 0q8 8 16 0q8 -8 16 0`;
      return `M${x} ${y}q22 12 44 0M${x + 22} ${y + 4}v-24l14 16Z`;
    })
    .join('');
}

export function tower(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.tower;
  const roped = isSet(state, 'bell-rope');
  const mk = s.marks;
  const dr = s.door;
  const bc = s.bell.x + s.bell.w / 2;

  const bellD = `M${bc - 70} 196 Q${bc} 176 ${bc + 70} 196 Q${bc + 100} 210 ${bc + 102} 262 Q${bc + 106} 342 ${bc + 140} 400 Q${bc + 160} 420 ${bc + 162} 434 L${bc - 162} 434 Q${bc - 160} 420 ${bc - 140} 400 Q${bc - 106} 342 ${bc - 102} 262 Q${bc - 100} 210 ${bc - 70} 196 Z`;
  const patina = range(10)
    .map((i) => {
      const x = bc - 80 + i * 17 + hash(i, 1401) * 8;
      return `M${r1(x)} ${r1(214 + hash(i, 1402) * 30)}q${r1((x - bc) * 0.06)} 60 ${r1((x - bc) * 0.3)} ${r1(120 + hash(i, 1403) * 60)}`;
    })
    .join('');

  // The marks under a carved bell: three dots close together, a gap, one long line.
  const glyphBell = `M${mk.x + 108} ${mk.y + 46} Q${mk.x + 120} ${mk.y + 40} ${mk.x + 132} ${mk.y + 46} Q${mk.x + 136} ${mk.y + 72} ${mk.x + 148} ${mk.y + 86} L${mk.x + 92} ${mk.y + 86} Q${mk.x + 104} ${mk.y + 72} ${mk.x + 108} ${mk.y + 46} Z`;
  const dotY = mk.y + 160;
  const dots = ell(mk.x + 46, dotY, 9, 9) + ell(mk.x + 72, dotY, 9, 9) + ell(mk.x + 98, dotY, 9, 9);
  const dash = `M${mk.x + 140} ${dotY - 7}h70q5 0 5 7q0 7 -5 7h-70q-5 0 -5 -7q0 -7 5 -7Z`;

  const floorLines = range(26)
    .map((i) => {
      const xb = -700 + i * 120;
      return seg(800 + (xb - 800) * 0.45, 720, xb, 900);
    })
    .join('');

  const rope = roped
    ? g(
        {},
        line(`M${bc} 462 Q${bc + 6} 600 ${bc + 14} 766`, '#5f4a32', 6),
        line(`M${bc} 462 Q${bc + 6} 600 ${bc + 14} 766`, '#a08560', 4),
        line(range(14).map((i) => `M${bc - 2 + i * 0.9} ${470 + i * 21}l4 6`).join(''), '#5f4a32', 1.5),
        line(ell(bc + 46, 772, 40, 9) + ell(bc + 46, 770, 26, 6), '#a08560', 4),
        line(`M${bc - 4} 464 l8 0`, '#5f4a32', 4)
      )
    : line(`M${bc} 462 l2 12 M${bc} 462 l-3 10`, '#5f4a32', 2.5);

  return g(
    { class: 'adva-tower' },
    defs(
      linear('adva-t-wall', [[0, '#3e3834'], [1, '#544c45']]),
      linear('adva-t-sky', DUSK),
      linear('adva-t-lake', [[0, '#8f8288'], [0.2, '#5f6879'], [1, '#3a4252']]),
      linear('adva-t-mist', MIST, false),
      linear('adva-t-bell', [[0, '#2c463e'], [0.3, '#6f9a86'], [0.55, '#4f7a68'], [1, '#22382f']], false),
      linear('adva-t-floor', [[0, '#3d2f25'], [1, '#2a201a']]),
      linear('adva-t-shaft', [[0, '#14110f'], [1, '#2e2620']]),
      radial('adva-t-sun', [[0, '#ffd9a6', 0.8], [0.4, '#f0a978', 0.3], [1, '#f0a978', 0]]),
      clip('adva-t-arch', 'M560 600 L560 300 Q560 150 800 150 Q1040 150 1040 300 L1040 600 Z')
    ),
    // Stone walls covered in old carvings.
    rect(0, 0, 1600, 900, 'url(#adva-t-wall)'),
    line(masonry(0, 120, 1600, 600, 40, 90, 1404), '#2e2925', 2),
    line(masonry(0, 120, 1600, 600, 40, 90, 1404), '#7a7066', 1, { transform: 'translate(1.5 2)', opacity: 0.35 }),
    line(carvings(1405, [[90, 220], [460, 260], [120, 720], [1120, 640], [1490, 230], [1500, 520], [1160, 260], [470, 470], [60, 450], [1490, 690]]), '#2a2522', 2, { opacity: 0.8 }),
    // The arched opening onto the lake.
    g(
      { 'clip-path': 'url(#adva-t-arch)' },
      rect(540, 140, 520, 470, 'url(#adva-t-sky)'),
      ellipse(700, 420, 200, 130, 'url(#adva-t-sun)'),
      ellipse(700, 418, 18, 18, '#f8d6a8'),
      path(cloud(580, 230, 260, 41) + cloud(860, 200, 200, 42), '#3c4460'),
      path('M540 412 Q640 396 760 404 T1060 400 L1060 424 L540 424 Z', '#3a4152'),
      path('M920 404 L936 392 L952 404 Z', '#2a2f3a'),
      path(box(930, 406, 4, 5), '#f2bf6e'),
      path('M790 424 L790 396 L798 384 L806 396 L806 424 Z M826 424 L826 404 L832 396 L838 404 L838 424 Z', '#46505f'),
      rect(540, 422, 520, 190, 'url(#adva-t-lake)'),
      path(range(9).map((j) => box(700 - (60 - j * 5) / 2 + (hash(j, 1406) - 0.5) * 20, 428 + j * 7, 60 - j * 5, 3)).join(''), '#f3c79c', { opacity: 0.5 }),
      mist('adva-t-mist', 410, 20, 0.2),
      line(ripples(540, 1060, 440, 600, 30, 1407), '#8f95a4', 1.4, { opacity: 0.45 })
    ),
    path('M536 604 L536 300 Q536 126 800 126 Q1064 126 1064 300 L1064 604 L1040 604 L1040 300 Q1040 150 800 150 Q560 150 560 300 L560 604 Z', '#5d5550'),
    line(range(11).map((i) => {
      const a = Math.PI * (i / 10);
      return seg(800 - 240 * Math.cos(a), 300 - 150 * Math.sin(a), 800 - 264 * Math.cos(a), 300 - 174 * Math.sin(a));
    }).join(''), '#2e2925', 2),
    rect(520, 600, 560, 26, '#6a625a'),
    line(seg(520, 601, 1080, 601), STONE_LIT, 2),
    path('M610 600 q4 -16 16 -16 q10 0 12 8 l12 -2 l-10 6 q0 4 -4 4 Z', '#1d2027'),
    // Roof rafters converging overhead.
    path('M0 0 L1600 0 L1600 110 L800 -10 L0 110 Z', '#241c16'),
    line(range(7).map((i) => `M0 ${16 + i * 15}L${800 - i * 0} ${-30 + i * 2}L1600 ${16 + i * 15}`).join(''), '#1a140f', 1.5),
    line(range(9).map((i) => seg(100 + i * 175, 0, 100 + i * 175 + (i < 4 ? -30 : 30), 90)).join(''), '#3a2c21', 8),
    line('M0 120 L800 -20 L1600 120 M300 70 L800 -20 L1300 70', '#2e241c', 18),
    line('M0 112 L800 -28 M300 62 L800 -28', '#5a4636', 1.5, { opacity: 0.6 }),
    // The bell beam and the bell.
    rect(400, 110, 800, 38, '#3a2c21'),
    line(grain(400, 110, 800, 38, 3, 1408), '#241b14', 1.3),
    line('M400 111 h800', '#8a6c4e', 2),
    rect(bc - 44, 146, 88, 30, '#2e2219'),
    line(`M${bc - 40} 150 v60 M${bc + 40} 150 v60`, IRON, 6),
    path(ell(bc - 40, 200, 3, 3) + ell(bc + 40, 200, 3, 3), '#8d939b'),
    line(`M${bc - 18} 196 q0 -22 18 -22 q18 0 18 22`, '#3f6a5a', 8),
    path(bellD, 'url(#adva-t-bell)'),
    line(patina, '#9cc4ae', 1.6, { opacity: 0.45 }),
    line(`M${bc - 104} 262 Q${bc} 250 ${bc + 104} 262 M${bc - 136} 392 Q${bc} 378 ${bc + 136} 392 M${bc - 148} 406 Q${bc} 392 ${bc + 148} 406`, '#22382f', 3),
    line(`M${bc - 104} 266 Q${bc} 254 ${bc + 104} 266`, '#9cc4ae', 1.2, { opacity: 0.6 }),
    ellipse(bc, 434, 162, 16, '#2c463e'),
    ellipse(bc, 436, 146, 11, '#0f1513'),
    line(`M${bc - 86} 214 Q${bc - 96} 300 ${bc - 128} 392`, '#bfe0cc', 3, { opacity: 0.5 }),
    line(`M${bc} 430 L${bc} 450`, IRON, 6),
    ellipse(bc, 456, 14, 12, '#2b2e33'),
    line(bellD.replace(/ Z$/, ''), RIM, 2.5, { opacity: 0.7 }),
    // Floor boards.
    rect(0, 720, 1600, 180, 'url(#adva-t-floor)'),
    rect(0, 714, 1600, 8, '#1d1712'),
    line(floorLines, '#1e1712', 2.5),
    line(floorLines, '#5a4636', 1, { transform: 'translate(2 0)', opacity: 0.45 }),
    path('M640 724 L960 724 L1060 900 L540 900 Z', '#d9a983', { opacity: 0.05 }),
    path(range(6).map((i) => `M${300 + i * 210} ${780 + hash(i, 1409) * 80}l10 -6 l4 8 Z`).join(''), '#c9c2b0', { opacity: 0.5 }),
    rope,
    // A ladder to the beam, an old lantern, a bird on the beam.
    line('M1108 712 L1150 150 M1168 712 L1206 150', '#4a3828', 9),
    line(range(10).map((i) => seg(1112 + i * 3.9, 660 - i * 54, 1171 + i * 3.6, 660 - i * 54)).join(''), '#4a3828', 6),
    line('M1113 700 L1154 152', '#8a6c4e', 1.5, { opacity: 0.7 }),
    path('M470 716 L500 716 L496 684 L474 684 Z', '#5a5e64', { stroke: '#2a211a', 'stroke-width': 3 }),
    path('M468 684 L502 684 L485 670 Z', '#2a211a'),
    path('M560 110 q4 -16 16 -16 q10 0 12 8 l12 -2 l-10 6 q0 4 -4 4 Z', '#1d2027'),
    line('M572 110 l-2 6 M580 110 l2 6', '#1d2027', 1.5),
    // The marks panel: a dressed stone slab with the carved bell and the call below it.
    ellipse(mk.x + mk.w / 2, mk.y + mk.h / 2, mk.w * 0.7, mk.h * 0.6, '#d9a983', { opacity: 0.08 }),
    rect(mk.x, mk.y, mk.w, mk.h, '#837a70', { rx: 6 }),
    line(grain(mk.x + 6, mk.y + 6, mk.w - 12, mk.h - 12, 6, 1410), '#6f675e', 1.2),
    rect(mk.x, mk.y, mk.w, mk.h, 'none', { rx: 6, stroke: '#3a3531', 'stroke-width': 5 }),
    path(glyphBell + ell(mk.x + 120, mk.y + 94, 6, 6), '#1f1c1a'),
    line(`M${mk.x + 94} ${mk.y + 88} h52`, '#b5aa98', 1.5),
    path(dots + dash, '#1f1c1a'),
    line(`M${mk.x + 38} ${dotY + 8} q8 4 16 0 M${mk.x + 64} ${dotY + 8} q8 4 16 0 M${mk.x + 90} ${dotY + 8} q8 4 16 0 M${mk.x + 140} ${dotY + 7.5} h70`, '#b5aa98', 1.5),
    line(range(5).map((i) => seg(mk.x + 30 + i * 9, mk.y + 260, mk.x + 30 + i * 9, mk.y + 284)).join('') + `M${mk.x + 120} ${mk.y + 270}q10 -8 20 0q10 8 20 0`, '#5a524a', 1.6),
    line(`M${mk.x - 2} ${mk.y + mk.h} L${mk.x - 2} ${mk.y - 2} L${mk.x + mk.w + 2} ${mk.y - 2}`, RIM, 2.5, { opacity: 0.7 }),
    // Stairs down: a doorway with the top of a winding stair.
    rect(dr.x - 18, dr.y - 18, dr.w + 36, dr.h + 18, '#5d5550'),
    path(`M${dr.x} ${dr.y + dr.h} L${dr.x} ${dr.y + 80} Q${dr.x} ${dr.y} ${dr.x + dr.w / 2} ${dr.y} Q${dr.x + dr.w} ${dr.y} ${dr.x + dr.w} ${dr.y + 80} L${dr.x + dr.w} ${dr.y + dr.h} Z`, 'url(#adva-t-shaft)'),
    ...range(6).map((i) => {
      const y = dr.y + dr.h - 8 - i * 34;
      const xl = dr.x + 8 + i * 16;
      const xr = dr.x + dr.w - 8 - i * 22;
      return g(
        { opacity: r1(1 - i * 0.15) },
        path(`M${xl} ${y}L${xr} ${y - 10}L${xr} ${y + 6}L${xl} ${y + 12}Z`, '#6a625a'),
        path(`M${xl} ${y + 12}L${xr} ${y + 6}L${xr} ${y + 22}L${xl} ${y + 30}Z`, '#2e2925'),
        line(seg(xl, y, xr, y - 10), '#9a9086', 1.5)
      );
    }),
    line(`M${dr.x + dr.w - 30} ${dr.y + 60} Q${dr.x + dr.w - 10} ${dr.y + 200} ${dr.x + dr.w - 40} ${dr.y + dr.h}`, '#3a2c21', 6),
    line(`M${dr.x - 17} ${dr.y + dr.h} L${dr.x - 17} ${dr.y - 17} L${dr.x + dr.w + 17} ${dr.y - 17}`, RIM, 2.5, { opacity: 0.7 }),
    rect(dr.x - 30, dr.y + dr.h, dr.w + 60, 14, '#6a625a'),
    line(seg(dr.x - 30, dr.y + dr.h + 1, dr.x + dr.w + 30, dr.y + dr.h + 1), STONE_LIT, 1.5)
  );
}

// ---------------------------------------------------------------------------------------------------------
// Gatehouse

export function gatehouse(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.gatehouse;
  const called = isSet(state, 'warden-called');
  const win = { x: 670, y: 282, w: 240, h: 200 };
  const wl = s.lane;
  const gp = s.gate;

  const shutterB = boards(win.x + 4, win.y + 4, win.w - 8, win.h - 8, 30, 1501, true);
  const shutter = g(
    {},
    rect(win.x, win.y, win.w, win.h, '#4a3828'),
    line(shutterB.seams, '#2e2219', 2.5),
    line(shutterB.grain, '#3a2c21', 1.2),
    line(seg(win.x + win.w / 2, win.y + 4, win.x + win.w / 2, win.y + win.h - 4), '#f3c071', 1.5, { opacity: 0.7 }),
    path(box(win.x + 4, win.y + 30, win.w - 8, 16) + box(win.x + 4, win.y + 100, win.w - 8, 16) + box(win.x + 4, win.y + 154, win.w - 8, 16), '#2b2e33'),
    path(range(3).map((j) => range(8).map((i) => ell(win.x + 18 + i * 29, win.y + 38 + [0, 70, 124][j]!, 2.2, 2.2)).join('')).join(''), '#8d939b'),
    rect(win.x + win.w / 2 - 14, win.y + 64, 28, 28, '#2b2e33', { rx: 3 }),
    line(ell(win.x + win.w / 2, win.y + 84, 7, 7), '#5a5e64', 3),
    line(`M${win.x} ${win.y + win.h} L${win.x} ${win.y} L${win.x + win.w} ${win.y}`, RIM, 2.5, { opacity: 0.75 })
  );

  const hx = 790;
  const warden = g(
    {},
    rect(win.x, win.y, win.w, win.h, 'url(#adva-g-room)'),
    rect(win.x + 20, win.y + 70, 90, 6, '#4a3626'),
    path(box(win.x + 30, win.y + 50, 14, 20) + box(win.x + 56, win.y + 44, 18, 26) + box(win.x + 84, win.y + 56, 12, 14), '#6a4c33'),
    ellipse(win.x + 200, win.y + 70, 40, 40, 'url(#adva-g-lamp)'),
    rect(win.x + 192, win.y + 60, 16, 22, '#ffe3a3', { stroke: '#2a211a', 'stroke-width': 2 }),
    // The open shutter leaves against the wall.
    rect(win.x - 92, win.y - 4, 74, win.h + 8, '#4a3828'),
    rect(win.x + win.w + 18, win.y - 4, 74, win.h + 8, '#4a3828'),
    line(grain(win.x - 88, win.y, 66, win.h, 4, 1502, true) + grain(win.x + win.w + 22, win.y, 66, win.h, 4, 1503, true), '#2e2219', 1.3),
    path(box(win.x - 92, win.y + 30, 74, 12) + box(win.x - 92, win.y + 150, 74, 12) + box(win.x + win.w + 18, win.y + 30, 74, 12) + box(win.x + win.w + 18, win.y + 150, 74, 12), '#2b2e33'),
    // The warden: an old man, a keeper's coat over his shoulders, leaning on the sill.
    path(`M${hx - 120} ${win.y + win.h} Q${hx - 118} ${win.y + 130} ${hx - 70} ${win.y + 112} Q${hx} ${win.y + 96} ${hx + 70} ${win.y + 112} Q${hx + 118} ${win.y + 130} ${hx + 120} ${win.y + win.h} Z`, '#2f3a4a'),
    path(`M${hx - 40} ${win.y + 108} L${hx} ${win.y + 170} L${hx + 40} ${win.y + 108} Z`, '#8a7a62'),
    line(`M${hx - 46} ${win.y + 106} L${hx - 8} ${win.y + 176} M${hx + 46} ${win.y + 106} L${hx + 8} ${win.y + 176}`, '#3e4c60', 10),
    path(ell(hx - 22, win.y + 150, 4.5, 4.5) + ell(hx + 22, win.y + 150, 4.5, 4.5) + ell(hx - 58, win.y + 132, 7, 7), '#c9a052'),
    rect(hx - 12, win.y + 66, 24, 46, '#a6876c'),
    ellipse(hx, win.y + 56, 32, 38, '#b89a80'),
    path(`M${hx - 30} ${win.y + 60} Q${hx - 36} ${win.y + 26} ${hx - 18} ${win.y + 22} L${hx - 22} ${win.y + 50} Z M${hx + 30} ${win.y + 60} Q${hx + 36} ${win.y + 26} ${hx + 18} ${win.y + 22} L${hx + 22} ${win.y + 50} Z`, '#d8d4cc'),
    path(`M${hx - 26} ${win.y + 68} Q${hx - 20} ${win.y + 118} ${hx} ${win.y + 122} Q${hx + 20} ${win.y + 118} ${hx + 26} ${win.y + 68} Q${hx} ${win.y + 80} ${hx - 26} ${win.y + 68} Z`, '#d8d4cc'),
    line(`M${hx - 18} ${win.y + 48} h10 M${hx + 8} ${win.y + 48} h10`, '#e6e2da', 3),
    line(`M${hx - 15} ${win.y + 56} h6 M${hx + 9} ${win.y + 56} h6`, '#3a2a20', 2.5),
    line(`M${hx} ${win.y + 56} l-4 14 l6 0`, '#8a6a52', 2),
    line(`M${hx - 8} ${win.y + 80} q8 3 16 0`, '#6e5040', 2),
    // Forearms on the sill.
    path(`M${hx - 110} ${win.y + win.h - 28} L${hx + 110} ${win.y + win.h - 28} L${hx + 116} ${win.y + win.h + 2} L${hx - 116} ${win.y + win.h + 2} Z`, '#26303d'),
    ellipse(hx - 40, win.y + win.h - 12, 18, 12, '#b89a80'),
    ellipse(hx + 34, win.y + win.h - 14, 18, 12, '#b89a80'),
    line(`M${hx - 118} ${win.y + win.h - 4} Q${hx - 116} ${win.y + 130} ${hx - 70} ${win.y + 112} Q${hx} ${win.y + 96} ${hx + 70} ${win.y + 112}M${hx - 32} ${win.y + 46} Q${hx - 26} ${win.y + 18} ${hx} ${win.y + 18}`, RIM, 2.5, { opacity: 0.75 })
  );

  let cobbles = '';
  for (let y = 752, row = 0; y < 910; row++) {
    const ry = 3 + (y - 748) * 0.05;
    const rx = ry * 2.2;
    for (let x = -rx + (row % 2) * rx * 1.15, i = 0; x < 1620; x += rx * 2.5, i++) {
      if (hash(i, row + 1504) < 0.2) continue;
      cobbles += ell(x + (hash(i, row) - 0.5) * rx * 0.5, y, rx * (0.8 + hash(i, row + 60) * 0.3), ry);
    }
    y += ry * 2.4;
  }

  return g(
    { class: 'adva-gatehouse' },
    defs(
      linear('adva-g-sky', DUSK),
      linear('adva-g-ground', [[0, '#57514a'], [1, '#3a352f']]),
      linear('adva-g-room', [[0, '#7a4f30'], [1, '#c98a4a']]),
      radial('adva-g-lamp', [[0, '#ffd38a', 0.8], [1, '#ffd38a', 0]]),
      radial('adva-winglow', WIN_GLOW)
    ),
    rect(0, 0, 1600, 900, 'url(#adva-g-sky)'),
    path(cloud(200, 40, 300, 51) + cloud(1100, 30, 360, 52), '#3c4460'),
    // The dam: a wall of stone across the whole valley, with a railing on its crest.
    damFace(0, 1600, 84, 770, 1505),
    line('M0 50 h1600 M0 64 h1600', '#2f343b', 3),
    line(range(33).map((i) => seg(i * 50, 48, i * 50, 76)).join(''), '#2f343b', 4),
    line(range(30).map((i) => seg(30 + i * 54, 300 + hash(i, 1506) * 40, 30 + i * 54, 330 + hash(i, 1506) * 40)).join(''), '#c9c2b0', 1, { opacity: 0.2 }),
    line('M0 330 Q400 322 800 334 T1600 326', '#c9c2b0', 2, { opacity: 0.3 }),
    rect(0, 334, 1600, 440, STAIN, { opacity: 0.25 }),
    // Iron rungs up the dam face.
    line(range(10).map((i) => `M1250 ${140 + i * 50}h30`).join('') + 'M1250 130 v500 M1280 130 v500', '#2b2e33', 4),
    // The gatehouse built into the dam.
    path(smoke(1076, 52, 1507, 7), '#cfd3d8', { opacity: 0.22 }),
    rect(1060, 70, 32, 110, '#4f4a46'),
    line(masonry(1060, 72, 32, 106, 12, 16, 1508), JOINT, 1),
    rect(1054, 64, 44, 10, '#3a3533'),
    ellipse(800, 744, 420, 12, SHADOW, { opacity: 0.4 }),
    rect(420, 226, 760, 516, '#6e665e'),
    line(masonry(420, 230, 760, 512, 30, 60, 1509), JOINT, 1.8),
    line(masonry(420, 230, 760, 512, 30, 60, 1509), '#a39a8e', 1, { transform: 'translate(1.5 2)', opacity: 0.35 }),
    rect(420, 500, 760, 242, STAIN, { opacity: 0.3 }),
    line(grain(420, 490, 760, 60, 3, 1510), '#c9c2b0', 1.2, { opacity: 0.35 }),
    line(seg(1178, 230, 1178, 742), STONE_LIT, 2, { opacity: 0.6 }),
    path('M396 238 L440 150 L1160 150 L1204 238 Z', '#433d40'),
    line(tiles(440, 1160, 150, 396, 1204, 238, 11, 15), '#25222a', 1.3),
    line('M396 238 L440 150 L1160 150', '#8c7d72', 2, { opacity: 0.6 }),
    rect(390, 236, 820, 8, '#2a2427'),
    line(weedHang(400, 1200, 244, 40, 24, 1511), WEED, 1.5),
    // Window: stone surround, then shutter or warden.
    rect(win.x - 22, win.y - 24, win.w + 44, 24, '#837a70'),
    line(range(7).map((i) => seg(win.x - 22 + (i + 1) * ((win.w + 44) / 8), win.y - 24, win.x - 22 + (i + 1) * ((win.w + 44) / 8), win.y)).join(''), JOINT, 1.4),
    rect(win.x - 14, win.y, 14, win.h, '#7a7268'),
    rect(win.x + win.w, win.y, 14, win.h, '#7a7268'),
    called ? ellipse(win.x + win.w / 2, win.y + win.h / 2, 260, 180, 'url(#adva-winglow)') : g({}),
    called ? warden : shutter,
    rect(win.x - 28, win.y + win.h, win.w + 56, 20, '#8a8278'),
    line(seg(win.x - 28, win.y + win.h + 1, win.x + win.w + 28, win.y + win.h + 1), STONE_LIT, 2),
    path(`M${win.x - 28} ${win.y + win.h + 20} h${win.w + 56} l-10 10 h${-win.w - 36} Z`, '#4f4a46'),
    // Lantern bracket, woodpile, bench, water butt.
    line('M1000 300 h50 v24', '#2b2e33', 5),
    path('M1036 324 L1064 324 L1060 360 L1040 360 Z', '#5a5e64', { stroke: '#2a211a', 'stroke-width': 3 }),
    ...range(14).map((i) => {
      const row = Math.floor(i / 5);
      const col = i % 5;
      return ellipse(470 + col * 26 + row * 13, 728 - row * 22, 12, 11, '#6a4a30');
    }),
    path(range(14).map((i) => ell(470 + (i % 5) * 26 + Math.floor(i / 5) * 13, 728 - Math.floor(i / 5) * 22, 7, 7)).join(''), '#b08a5c'),
    rect(940, 680, 170, 12, '#5a4532'),
    line('M952 692 L948 742 M1098 692 L1102 742', '#3a2c21', 8),
    line('M940 681 h170', '#a08566', 1.5),
    barrel(1190, 744, 56, 80, 1512),
    // Back to the lane: the corner of the last house and the lane going off.
    shoreHouse({ x: -60, w: 300, base: 760, eaveY: 470, ridgeY: 400, inset: 40, wall: '#58545a', roof: '#3f3b44', seed: 1513, windows: [[120, 540]], door: [40, 50] }),
    line('M252 474 L200 402 L-40 402 M240 474 L240 760', RIM, 2, { opacity: 0.6 }),
    // Path along the foot of the dam to the gate, and the gate arch far along it.
    path('M1430 760 L1430 520 A80 80 0 0 1 1590 520 L1590 760 Z', '#4f4a46'),
    path('M1446 760 L1446 524 A64 64 0 0 1 1574 524 L1574 760 Z', '#2e2219'),
    line('M1446 580 h128 M1446 660 h128', '#1a1c20', 6),
    line('M1430 760 L1430 520 A80 80 0 0 1 1590 520', RIM, 2, { opacity: 0.6 }),
    // Ground.
    rect(0, 740, 1600, 160, 'url(#adva-g-ground)'),
    path(cobbles, '#6a645c', { opacity: 0.8 }),
    path(`M${gp.x - 40} 900 L${gp.x + 60} 760 L${gp.x + gp.w} 760 L${gp.x + gp.w + 30} 900 Z`, '#6a5e50', { opacity: 0.3 }),
    line(tufts(420, 742, 1180, 742, 24, 14, 1516), WEED, 1.6),
    path(range(8).map((i) => ell(450 + i * 95 + hash(i, 1517) * 40, 520 + hash(i, 1518) * 200, 14 + hash(i, 1519) * 12, 6)).join(''), '#5d6a48', { opacity: 0.45 }),
    path(`M${wl.x + 260} 900 L${wl.x + 180} 770 L${wl.x - 30} 770 L${wl.x - 30} 900 Z`, '#6a5e50', { opacity: 0.3 }),
    path(ell(820, 830, 120, 12) + ell(1250, 870, 90, 10), '#7d7f8f', { opacity: 0.5 }),
    line(tufts(0, 748, 1600, 752, 40, 16, 1514), WEED, 1.6),
    path(pebbles(0, 1600, 760, 900, 40, 1515, 5), '#7a7066')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Gate of the sluice works

export function gate(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.gate;
  const open = isSet(state, 'gate-open');
  const gt = s.gate;
  const cx = gt.x + gt.w / 2;
  const springY = 410;
  const rad = gt.w / 2;
  const bottom = gt.y + gt.h;
  const archD = `M${gt.x} ${bottom} L${gt.x} ${springY} A${rad} ${rad} 0 0 1 ${gt.x + gt.w} ${springY} L${gt.x + gt.w} ${bottom} Z`;

  const voussoirs = range(13)
    .map((i) => {
      const a = Math.PI * (i / 12);
      return seg(cx - rad * Math.cos(a), springY - rad * Math.sin(a), cx - (rad + 66) * Math.cos(a), springY - (rad + 66) * Math.sin(a));
    })
    .join('');

  const doorB = boards(gt.x, gt.y, gt.w, gt.h, 40, 1601, true);
  const bands = [300, 430, 580, 700];
  const rivets = bands.map((y) => range(12).map((i) => ell(gt.x + 20 + i * 40, y + 9, 2.6, 2.6)).join('')).join('');
  const closed = g(
    {},
    path(archD, '#3d2e23'),
    g({ 'clip-path': 'url(#adva-x-arch)' }, line(doorB.seams, '#241a13', 2.5), line(doorB.grain, '#33261c', 1.3), path(bands.map((y) => box(gt.x, y, gt.w, 18)).join(''), '#2b2e33'), path(rivets, '#8d939b'), line(bands.map((y) => seg(gt.x, y + 1, gt.x + gt.w, y + 1)).join(''), '#5a5e64', 1.5)),
    line(seg(cx, gt.y, cx, bottom), '#15110e', 4),
    line(`M${gt.x + 6} 362 h150 q16 0 16 -12 q0 -10 -10 -10 M${gt.x + 6} 642 h150 q16 0 16 12 q0 10 -10 10 M${gt.x + gt.w - 6} 362 h-150 q-16 0 -16 -12 q0 -10 10 -10 M${gt.x + gt.w - 6} 642 h-150 q-16 0 -16 12 q0 10 10 10`, '#2b2e33', 12),
    path(range(4).map((i) => ell(gt.x + 24 + i * 40, 362, 2.6, 2.6) + ell(gt.x + 24 + i * 40, 642, 2.6, 2.6) + ell(gt.x + gt.w - 24 - i * 40, 362, 2.6, 2.6) + ell(gt.x + gt.w - 24 - i * 40, 642, 2.6, 2.6)).join(''), '#8d939b'),
    path(box(gt.x - 10, 340, 16, 44) + box(gt.x - 10, 620, 16, 44) + box(gt.x + gt.w - 6, 340, 16, 44) + box(gt.x + gt.w - 6, 620, 16, 44), '#2b2e33'),
    // The lock across the seam.
    rect(cx - 90, 470, 180, 20, '#2b2e33'),
    rect(cx - 54, 446, 108, 110, '#5a5e64', { rx: 8, stroke: '#2b2e33', 'stroke-width': 6 }),
    line(`M${cx - 48} 452 h96`, '#a3aab0', 2),
    svg('circle', { cx, cy: 492, r: 11, fill: '#15171a' }),
    path(`M${cx - 6} 498 L${cx + 6} 498 L${cx + 4} 526 L${cx - 4} 526 Z`, '#15171a'),
    path(ell(cx - 40, 462, 3, 3) + ell(cx + 40, 462, 3, 3) + ell(cx - 40, 540, 3, 3) + ell(cx + 40, 540, 3, 3), '#2b2e33'),
    line(`M${cx - 54} 456 q0 -10 10 -10 h88`, RIM, 2.5, { opacity: 0.8 }),
    line(archD.replace(/ Z$/, ''), RIM, 2.5, { opacity: 0.7 })
  );

  // Open: a dark passage into the dam with a glimpse of the sluice machinery.
  const vp = { x: cx, y: 470 };
  const far = { x0: cx - 90, x1: cx + 90, y0: 380, y1: 560 };
  const teeth = (gx: number, gy: number, r: number, n: number) =>
    range(n)
      .map((i) => {
        const a = (i / n) * Math.PI * 2;
        return box(gx + (r + 4) * Math.cos(a) - 4, gy + (r + 4) * Math.sin(a) - 4, 8, 8);
      })
      .join('');
  const opened = g(
    {},
    path(archD, 'url(#adva-x-passage)'),
    g(
      { 'clip-path': 'url(#adva-x-arch)' },
      path(`M${far.x0} ${far.y1} L${far.x0} ${far.y0 + 50} A90 50 0 0 1 ${far.x1} ${far.y0 + 50} L${far.x1} ${far.y1} Z`, 'url(#adva-x-far)'),
      line(`M${far.x0 + 20} ${far.y1} v-120 M${far.x1 - 20} ${far.y1} v-120`, '#4a6a66', 1.5, { opacity: 0.6 }),
      line(masonry(gt.x, gt.y, 90, gt.h, 30, 40, 1612) + masonry(gt.x + gt.w - 90, gt.y, 90, gt.h, 30, 40, 1613), '#262a2e', 1.2),
      line(seg(gt.x, bottom, far.x0, far.y1) + seg(gt.x + gt.w, bottom, far.x1, far.y1) + seg(gt.x, gt.y + 60, far.x0, far.y0) + seg(gt.x + gt.w, gt.y + 60, far.x1, far.y0), '#3a3e44', 2),
      line(range(8).map((i) => seg(gt.x + (i / 7) * gt.w, bottom, far.x0 + (i / 7) * (far.x1 - far.x0), far.y1)).join(''), '#2a2d32', 1.5),
      line(range(5).map((i) => {
        const t = 0.15 + i * 0.18;
        const y = bottom + (far.y1 - bottom) * t;
        return seg(gt.x + (far.x0 - gt.x) * t, y, gt.x + gt.w + (far.x1 - gt.x - gt.w) * t, y);
      }).join(''), '#2a2d32', 1.5),
      // Machinery: a big toothed wheel, a smaller one, a shaft and a hanging chain.
      path(teeth(cx + 70, 440, 76, 20), '#3a3e44'),
      line(ell(cx + 70, 440, 76, 76) + ell(cx + 70, 440, 18, 18), '#3a3e44', 9),
      line(range(3).map((i) => seg(cx + 70 + 76 * Math.cos((i * Math.PI) / 3), 440 + 76 * Math.sin((i * Math.PI) / 3), cx + 70 - 76 * Math.cos((i * Math.PI) / 3), 440 - 76 * Math.sin((i * Math.PI) / 3))).join(''), '#3a3e44', 6),
      line(`M${cx + 6} 368 A76 76 0 0 1 ${cx + 120} 382`, '#6f8a86', 2, { opacity: 0.7 }),
      path(teeth(cx - 50, 500, 36, 12), '#33373d'),
      line(ell(cx - 50, 500, 36, 36), '#33373d', 7),
      line(`M${cx - 50} 500 L${cx + 70} 440 M${cx - 50} 300 L${cx - 50} 640`, '#2b2e33', 8),
      line(chainLinks(cx - 120, 300, cx - 118, 420, cx - 116, 560, 18), '#3a3e44', 2.5),
      // The doors swung inwards.
      path(`M${gt.x + 4} ${bottom} L${gt.x + 70} ${bottom - 44} L${gt.x + 70} ${gt.y + 170} L${gt.x + 4} ${gt.y + 120} Z`, '#2e2219'),
      path(`M${gt.x + gt.w - 4} ${bottom} L${gt.x + gt.w - 70} ${bottom - 44} L${gt.x + gt.w - 70} ${gt.y + 170} L${gt.x + gt.w - 4} ${gt.y + 120} Z`, '#2e2219'),
      line(bands.map((y) => seg(gt.x + 4, y, gt.x + 70, y - 18 + (y - 300) * 0.05) + seg(gt.x + gt.w - 4, y, gt.x + gt.w - 70, y - 18 + (y - 300) * 0.05)).join(''), '#1a1c20', 7),
      rect(cx - 140, 340, 280, 14, '#2b2e33', { transform: `rotate(-8 ${cx} 347)` })
    ),
    ellipse(vp.x, bottom - 4, 200, 14, '#2f4a48', { opacity: 0.4 }),
    line(archD.replace(/ Z$/, ''), RIM, 2.5, { opacity: 0.7 })
  );

  const slabs = range(6)
    .map((r) => {
      const y = 770 + r * 24 + r * r * 1.5;
      return seg(0, y, 1600, y) + range(9).map((i) => {
        const x = (i + (r % 2) * 0.5) * 200 + hash(i, 1602 + r) * 30;
        return seg(x, y, x + (x - 800) * 0.06, y + 24 + r * 3);
      }).join('');
    })
    .join('');

  return g(
    { class: 'adva-gate' },
    defs(
      linear('adva-x-sky', DUSK),
      linear('adva-x-ground', [[0, '#5d5853'], [1, '#3a3531']]),
      linear('adva-x-passage', [[0, '#0f1114'], [0.6, '#1b2224'], [1, '#121416']]),
      linear('adva-x-water', [[0, '#6a7385'], [1, '#2e3644']]),
      linear('adva-x-far', [[0, '#3c5a56'], [1, '#1c2a2a']]),
      clip('adva-x-arch', archD)
    ),
    rect(0, 0, 1600, 900, 'url(#adva-x-sky)'),
    path(cloud(100, 20, 300, 61) + cloud(1000, 16, 380, 62), '#3c4460'),
    damFace(0, 1600, 46, 780, 1603),
    line('M0 330 Q400 322 800 336 T1600 326', '#c9c2b0', 2, { opacity: 0.3 }),
    rect(0, 336, 1600, 444, STAIN, { opacity: 0.25 }),
    line(weedHang(0, 1600, 334, 80, 30, 1606), WEED, 1.6),
    // Lantern brackets, an iron ladder and a gauge of notches beside the gate.
    line('M340 300 h-50 v26 M1260 300 h50 v26', '#2b2e33', 5),
    path('M276 326 L304 326 L300 364 L280 364 Z M1296 326 L1324 326 L1320 364 L1300 364 Z', '#5a5e64', { stroke: '#2a211a', 'stroke-width': 3 }),
    line(range(12).map((i) => `M1460 ${150 + i * 50}h34`).join('') + 'M1460 140 v620 M1494 140 v620', '#2b2e33', 4),
    rect(1160, 380, 20, 380, '#7d766f'),
    line(range(15).map((i) => `M1160 ${400 + i * 24}h${i % 5 === 0 ? 20 : 10}`).join(''), '#2b2e33', 3),
    // The gate surround: dressed stone, an arch of wedge stones, a keystone.
    ellipse(cx, bottom + 14, gt.w / 2 + 160, 12, SHADOW, { opacity: 0.4 }),
    rect(gt.x - 120, gt.y - 70, gt.w + 240, bottom - gt.y + 80, '#6e6862'),
    line(masonry(gt.x - 120, gt.y - 66, gt.w + 240, bottom - gt.y + 76, 34, 66, 1604), JOINT, 1.6),
    line(masonry(gt.x - 120, gt.y - 66, gt.w + 240, bottom - gt.y + 76, 34, 66, 1604), '#a39a8e', 1, { transform: 'translate(1.5 2)', opacity: 0.3 }),
    rect(gt.x - 140, gt.y - 90, gt.w + 280, 24, '#7d766f'),
    line(seg(gt.x - 140, gt.y - 89, gt.x + gt.w + 140, gt.y - 89), STONE_LIT, 2),
    path(`M${gt.x - 140} ${gt.y - 66} h${gt.w + 280} l-12 10 h${-gt.w - 256} Z`, '#4f4a46'),
    path(box(gt.x - 140, bottom - 50, 50, 60) + box(gt.x + gt.w + 90, bottom - 50, 50, 60), '#7d766f'),
    rect(gt.x - 120, 540, gt.w + 240, bottom - 530, STAIN, { opacity: 0.3 }),
    line(grain(gt.x - 120, 520, gt.w + 240, 50, 3, 1611), '#c9c2b0', 1.2, { opacity: 0.3 }),
    path(`M${cx - rad - 66} ${springY} A${rad + 66} ${rad + 66} 0 0 1 ${cx + rad + 66} ${springY} L${cx + rad} ${springY} A${rad} ${rad} 0 0 0 ${cx - rad} ${springY} Z`, '#7d766f'),
    line(voussoirs, JOINT, 2),
    path(`M${cx - 26} ${springY - rad - 74} L${cx + 26} ${springY - rad - 74} L${cx + 18} ${springY - rad + 4} L${cx - 18} ${springY - rad + 4} Z`, '#8a8278'),
    line(`M${cx - rad - 64} ${springY} A${rad + 64} ${rad + 64} 0 0 1 ${cx + rad + 64} ${springY}`, STONE_LIT, 2, { opacity: 0.7 }),
    line(seg(gt.x - 80, gt.y - 40, gt.x + gt.w + 80, gt.y - 40), STONE_LIT, 2),
    open ? opened : closed,
    // Mooring rings and a drain spout in the wall.
    line(ell(300, 600, 14, 16) + ell(1300, 600, 14, 16), IRON, 5),
    rect(1340, 640, 60, 24, '#2b2e33'),
    path('M1346 664 Q1350 720 1360 790 L1372 790 Q1362 720 1360 664 Z', '#8f95a4', { opacity: 0.5 }),
    // Ground: a stone apron with a drain channel.
    rect(0, 770, 1600, 130, 'url(#adva-x-ground)'),
    line(slabs, '#3a3531', 2),
    line(slabs, '#8a8278', 1, { transform: 'translate(0 2)', opacity: 0.35 }),
    path('M1320 790 L1400 790 L1440 900 L1340 900 Z', 'url(#adva-x-water)'),
    line(ripples(1330, 1430, 800, 900, 8, 1607), '#a9b0bd', 1.4, { opacity: 0.6 }),
    line(tufts(0, 776, 1600, 776, 40, 14, 1608), WEED, 1.6),
    path(ell(700, 840, 90, 8) + ell(1000, 880, 70, 8), '#7d7f8f', { opacity: 0.45 }),
    line('M420 820 L560 806 M470 816 l20 -18 M520 810 l14 12 M1080 850 L1200 862 M1120 854 l-10 -16', '#3a2c21', 5),
    path(pebbles(300, 1300, 790, 900, 40, 1614, 5), '#7a7066'),
    line(cracks(200, 1300, 790, 890, 16, 1615), '#3a3531', 1.4, { opacity: 0.6 }),
    // The way back: the path along the dam foot, the gatehouse chimney smoking far off.
    path('M0 520 L180 520 L180 780 L0 780 Z', '#6a645e'),
    line(masonry(0, 524, 180, 256, 26, 50, 1609), JOINT, 1.4),
    path('M-10 528 L90 470 L200 528 Z', '#433d40'),
    line(tiles(90, 90, 470, -10, 200, 528, 10, 14), '#25222a', 1.2),
    line('M-10 528 L90 470 L200 528 M180 530 L180 780', RIM, 2, { opacity: 0.6 }),
    path(smoke(130, 440, 1610, 6), '#cfd3d8', { opacity: 0.22 }),
    rect(122, 450, 16, 40, '#4f4a46'),
    path(box(60, 590, 40, 36), isSet(state, 'warden-called') ? '#f3c071' : '#4a3828'),
    path('M40 900 L150 780 L280 780 L300 900 Z', '#6a5e50', { opacity: 0.55 }),
    line('M150 780 L40 900 M280 780 L300 900', '#8a8278', 1.5, { opacity: 0.6 })
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 2: inside the dam. Shared bits: cold stone and iron, brass fittings, a few hanging lamps, dripping water.

export const VAULT_DARK = '#1a1d23';
export const WALL = '#474c56';
export const WALL_JOINT = '#2b2f36';
export const WALL_LIT = '#9aa0ab';
export const PIER = '#555b66';
export const BRASS = '#b58c3e';
export const BRASS_DARK = '#5c4720';
export const BRASS_LIT = '#f0d48e';
export const IRON_LIT = '#7d848e';
export const BLACK_WATER = '#06080b';
export const DROP = '#b9c6d6';
export const LAMP_GLOW: readonly Stop[] = [[0, '#ffcf86', 0.42], [0.35, '#ffb35c', 0.15], [1, '#ffb35c', 0]];
export const STONE_FLOOR: readonly Stop[] = [[0, '#3a3d44'], [1, '#202328']];

type Creature = 'heron' | 'fish' | 'frog';

/** A stone wall face: fill, joints with a faint lit lower edge, and darker weep stains. */
export function stoneWall(x: number, y: number, w: number, h: number, rowH: number, stoneW: number, seed: number, fill = WALL): SVGGElement {
  const joints = masonry(x, y, w, h, rowH, stoneW, seed);
  const weeps = range(Math.round(w / 55))
    .map((i) => box(x + w * hash(i, seed + 5), y + h * hash(i, seed + 6) * 0.25, 2 + hash(i, seed + 7) * 5, h * (0.12 + hash(i, seed + 8) * 0.45)))
    .join('');
  return g(
    {},
    rect(x, y, w, h, fill),
    path(weeps, '#23272e', { opacity: 0.4 }),
    line(joints, WALL_LIT, 1, { transform: 'translate(1.5 2)', opacity: 0.22 }),
    line(joints, WALL_JOINT, 1.6)
  );
}

/** An arched opening (or its outline): straight jambs from `bottom` up to `spring`, a round head. */
export const archD = (x: number, w: number, spring: number, bottom: number): string => `M${x} ${bottom}V${spring}A${w / 2} ${w / 2} 0 0 1 ${x + w} ${spring}V${bottom}`;

/** Wedge-stone joints of an arch ring: from radius r out to r + depth. */
export function voussoirs(cx: number, spring: number, r: number, depth: number, count: number): string {
  return range(count + 1)
    .map((i) => {
      const a = Math.PI * (i / count);
      return seg(cx - r * Math.cos(a), spring - r * Math.sin(a), cx - (r + depth) * Math.cos(a), spring - (r + depth) * Math.sin(a));
    })
    .join('');
}

/** A stone arch ring with wedge joints and a lit outer edge, around an opening of width w. */
export function archRing(x: number, w: number, spring: number, bottom: number, depth: number, count: number, fill = PIER): SVGGElement {
  const r = w / 2;
  const cx = x + r;
  return g(
    {},
    path(`M${x - depth} ${bottom}V${spring}A${r + depth} ${r + depth} 0 0 1 ${x + w + depth} ${spring}V${bottom}H${x + w}V${spring}A${r} ${r} 0 0 0 ${x} ${spring}V${bottom}Z`, fill),
    line(voussoirs(cx, spring, r, depth, count) + range(Math.floor((bottom - spring) / 34)).map((i) => seg(x - depth, spring + 34 * (i + 1), x, spring + 34 * (i + 1)) + seg(x + w, spring + 34 * (i + 1) - 17, x + w + depth, spring + 34 * (i + 1) - 17)).join(''), WALL_JOINT, 1.8),
    line(`M${x - depth + 1} ${bottom}V${spring}A${r + depth - 1} ${r + depth - 1} 0 0 1 ${x + w + depth - 1} ${spring}`, WALL_LIT, 1.6, { opacity: 0.45 })
  );
}

/** A lamp hanging on a chain from `top`, its body at y; lights a soft pool around it. */
export function hangingLamp(x: number, top: number, y: number, glow: string): SVGGElement {
  const n = Math.max(2, Math.round((y - top) / 12));
  return g(
    {},
    ellipse(x, y + 26, 300, 260, `url(#${glow})`),
    line(chainLinks(x, top, x, (top + y) / 2, x, y - 10, n), IRON, 2.2),
    path(`M${x - 17} ${y + 2}L${x + 17} ${y + 2}L${x + 9} ${y - 10}L${x - 9} ${y - 10}Z`, '#1d2025'),
    path(`M${x - 14} ${y + 2}L${x + 14} ${y + 2}L${x + 17} ${y + 42}L${x - 17} ${y + 42}Z`, '#ffe3a3', { stroke: '#1d2025', 'stroke-width': 3 }),
    ellipse(x, y + 26, 6, 10, '#fff6df'),
    line(`M${x - 7} ${y + 3}l-2 38M${x + 7} ${y + 3}l2 38`, '#1d2025', 1.8),
    rect(x - 21, y + 42, 42, 7, '#1d2025', { rx: 2 }),
    line(`M${x - 16} ${y + 3}h32`, BRASS_LIT, 1.5, { opacity: 0.8 })
  );
}

/** Water dripping from the vault: a drop hanging and one falling over each puddle, rings where they land. Spots are [x, top, floor]. */
export function drips(spots: readonly (readonly [number, number, number])[], seed: number): SVGGElement {
  let drops = '';
  let pools = '';
  let rings = '';
  spots.forEach(([x, top, floor], i) => {
    const fall = top + 40 + hash(i, seed) * (floor - top - 90);
    drops += `M${x} ${top}q-4 8 0 11q4 -3 0 -11Z` + `M${x} ${r1(fall)}q-3 6 0 8q3 -2 0 -8Z`;
    pools += ell(x + (hash(i, seed + 1) - 0.5) * 30, floor + 2, 46 + hash(i, seed + 2) * 50, 7 + hash(i, seed + 3) * 4);
    rings += ell(x, floor, 9, 2.2) + ell(x, floor, 20, 4.5);
  });
  return g({}, path(pools, '#56616f', { opacity: 0.4 }), line(rings, '#a9b4c4', 1.2, { opacity: 0.55 }), path(drops, DROP, { opacity: 0.85 }));
}

/** Flagstone joints in perspective from y0 down to the bottom edge, running towards a vanishing point (vx, vy). */
export function flagstones(y0: number, vx: number, vy: number, seed: number): string {
  let d = '';
  for (let r = 0, y = y0; y < 900; r++) {
    const h = 20 + r * 14;
    if (r > 0) d += seg(0, y, 1600, y);
    for (let i = -3; i < 13; i++) {
      const x = (i + (r % 2) * 0.5) * 150 + (hash(i + 3, seed + r) - 0.5) * 50;
      const k = (y + h - vy) / (y - vy);
      d += seg(x, y, vx + (x - vx) * k, y + h);
    }
    y += h;
  }
  return d;
}

/** The tally board's creature glyphs (heron, fish, frog), centred on (x, y) and scaled by k. */
export function creature(kind: Creature, x: number, y: number, k: number, color: string): SVGGElement {
  const at = { transform: `translate(${x} ${y}) scale(${k})` };
  if (kind === 'heron') return g(at, line('M-4 22l0 -16M4 22l0 -16M-12 -4q-6 -12 2 -22l-14 4', color, 3), ellipse(0, 0, 14, 7, color));
  if (kind === 'fish') return g(at, ellipse(-6, 0, 20, 10, color), path('M11 0l14 -10l0 20Z', color));
  return g(at, ellipse(0, 0, 18, 13, color), line('M-15 7l-8 8M15 7l8 8M-7 -11l0 -6M7 -11l0 -6', color, 3));
}

/** The keepers' mark: a ring around a wave, a sluice post rising from it and a sill below. */
export const keepersMark = (x: number, y: number, s: number): string =>
  ell(x, y, s, s) + `M${r1(x - s * 0.62)} ${r1(y + s * 0.12)}q${r1(s * 0.31)} ${r1(-s * 0.32)} ${r1(s * 0.62)} 0t${r1(s * 0.62)} 0` + seg(x, y - s * 0.78, x, y - s * 0.16) + seg(x - s * 0.36, y + s * 0.52, x + s * 0.36, y + s * 0.52);

/** The vault over a works room: a dark barrel vault with courses, a rib along its lunette and ribs over the piers. */
export function vault(fill: string, lunetteY: number, apexY: number, piers: readonly number[], seed: number): SVGGElement {
  const q = (dy: number) => `M-20 ${lunetteY - dy}Q800 ${apexY - dy} 1620 ${lunetteY - dy}`;
  const lun = (x: number) => {
    const t = (x + 20) / 1640;
    return (1 - t) * (1 - t) * lunetteY + 2 * t * (1 - t) * apexY + t * t * lunetteY;
  };
  let joints = range(6).map((k) => q(28 + k * 46)).join('');
  for (let k = 0; k < 6; k++)
    for (let i = 0; i < 9; i++) {
      const x = i * 200 + (k % 2) * 100 + hash(i, seed + k) * 40;
      const y = lun(x) - 28 - k * 46;
      joints += seg(x, y, x + (x - 800) * 0.02, y - 46);
    }
  const ribs = piers.map((x) => `M${x} ${r1(lun(x))}Q${x + (800 - x) * 0.2} ${r1(lun(x) - 260)} 800 ${apexY - 240}`).join('');
  return g(
    {},
    path(`M-20 -20H1620V${lunetteY}Q800 ${apexY} -20 ${lunetteY}Z`, `url(#${fill})`),
    line(joints, '#14161a', 1.5, { opacity: 0.8 }),
    line(ribs, '#40454f', 22),
    line(ribs, WALL_LIT, 1.5, { opacity: 0.35, transform: 'translate(-10 0)' }),
    line(q(0), '#555b66', 24),
    line(q(11), WALL_LIT, 1.8, { opacity: 0.5 }),
    line(q(-11), SHADOW, 3, { opacity: 0.5 })
  );
}

/** Steps going down into a well in the floor: treads darkening towards the far end, nosings, side walls and a lit lip. */
export function stairWell(xl: number, xr: number, nearY: number, farY: number, inset: number, steps: number, seed: number): SVGGElement {
  let treads = '';
  let noses = '';
  const fills: string[] = [];
  const bands = range(steps).map((i) => {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const y0 = nearY + (farY - nearY) * t0;
    const y1 = nearY + (farY - nearY) * t1;
    const a0 = xl + inset * t0 + 14;
    const b0 = xr - inset * t0 - 14;
    const a1 = xl + inset * t1 + 14;
    const b1 = xr - inset * t1 - 14;
    noses += seg(a0, y0, b0, y0);
    treads += grain(a1, y1, b1 - a1, y0 - y1, 1, seed + i);
    const shade = Math.round(70 - 62 * t1);
    fills.push(`rgb(${shade} ${shade + 3} ${shade + 9})`);
    return `M${r1(a0)} ${r1(y0)}L${r1(b0)} ${r1(y0)}L${r1(b1)} ${r1(y1)}L${r1(a1)} ${r1(y1)}Z`;
  });
  return g(
    {},
    path(`M${xl} ${nearY}L${xr} ${nearY}L${xr - inset} ${farY}L${xl + inset} ${farY}Z`, '#07080a'),
    ...bands.map((d, i) => path(d, fills[i] ?? '#111')),
    line(treads, '#1b1e23', 1.2, { opacity: 0.6 }),
    line(noses, '#8a8f99', 1.6, { opacity: 0.55 }),
    path(`M${xl} ${nearY}L${xl + 14} ${nearY}L${xl + inset + 14} ${farY}L${xl + inset} ${farY}Z M${xr} ${nearY}L${xr - 14} ${nearY}L${xr - inset - 14} ${farY}L${xr - inset} ${farY}Z`, '#2b2f36'),
    line(`M${xl - 4} ${nearY}H${xr + 4}`, WALL_LIT, 3, { opacity: 0.6 })
  );
}

// ---------------------------------------------------------------------------------------------------------
// Hall

export function hall(): SVGGElement {
  const s = SHAPES.hall;
  const o = s.out;
  const l = s.lodge;
  const p = s.plaque;
  const ga = s.gallery;
  const st = s.stair;
  const floorY = 720;
  const piers = [300, 600, 980, 1298];

  // The way back out (closed since the gate fell shut behind us): a deep, dark arch with a bar lowered across it.
  const ox = o.x + 22;
  const ow = 176;
  const oSpring = 480;
  const farX = ox + 60;
  const farW = 56;
  const farSpring = 566;
  const farBottom = 668;

  // The low lodge door with the keepers' mark above it.
  const dx = l.x + 36;
  const dw = 128;
  const dTop = 510;
  const doorD = `M${dx} ${floorY}V${dTop + 44}Q${dx} ${dTop} ${dx + dw / 2} ${dTop}Q${dx + dw} ${dTop} ${dx + dw} ${dTop + 44}V${floorY}Z`;
  const doorB = boards(dx, dTop, dw, floorY - dTop, 32, 2011, true);

  // The plaque: engraved rule lines (no text), the keepers' mark at the head.
  const px = p.x + 22;
  const py = p.y + 26;
  const pw = p.w - 44;
  const ph = p.h - 52;
  const rules = range(5)
    .map((i) => {
      const y = py + 62 + i * 18;
      let d = '';
      for (let x = px + 26; x < px + pw - 30; ) {
        const w = 12 + hash(i * 13 + x, 2012) * 30;
        const end = Math.min(x + w, px + pw - 26 - (i === 4 ? 70 : 0));
        if (end > x + 4) d += seg(x, y, end, y);
        x += w + 7;
      }
      return d;
    })
    .join('');

  // The gallery arch and the stair portal.
  const gx = ga.x + 22;
  const gw = 186;
  const gSpring = 450;
  const sx = st.x + 26;
  const sw = 178;
  const sSpring = 528;

  return g(
    { class: 'adva-hall' },
    defs(
      linear('adva-wh-vault', [[0, '#101216'], [1, '#2a2e36']]),
      linear('adva-wh-floor', STONE_FLOOR),
      linear('adva-wh-tunnel', [[0, '#08090b'], [0.6, '#101215'], [1, '#17191c']]),
      linear('adva-wh-arch', [[0, '#0c1012'], [0.55, '#18221f'], [1, '#101413']]),
      linear('adva-wh-down', [[0, '#16191d'], [0.6, '#08090b'], [1, '#020203']]),
      linear('adva-wh-bronze', [[0, '#c0904a'], [0.5, '#9a6f36'], [1, '#6e4c24']]),
      radial('adva-wh-lamp', LAMP_GLOW),
      radial('adva-wh-far', [[0, '#9fd0bf', 0.45], [1, '#9fd0bf', 0]])
    ),
    rect(0, 0, 1600, 900, VAULT_DARK),
    stoneWall(0, 100, 1600, floorY - 100, 30, 72, 2001),
    vault('adva-wh-vault', 300, -60, piers.map((x) => x + 18), 2002),
    // Piers between the openings, rising into the ribs.
    path(piers.map((x) => box(x, 150, 36, floorY - 150)).join(''), PIER),
    line(piers.map((x) => range(14).map((i) => seg(x, 170 + i * 40, x + 36, 170 + i * 40)).join('')).join(''), WALL_JOINT, 1.5),
    line(piers.map((x) => seg(x + 1, 150, x + 1, floorY)).join(''), WALL_LIT, 1.6, { opacity: 0.4 }),
    path(piers.map((x) => box(x - 8, floorY - 34, 52, 34) + box(x - 6, 300, 48, 14)).join(''), '#5f6571'),
    // A water line along the wall where the hall once stood flooded, and dripping streaks under it.
    line('M0 616 Q400 610 800 618 T1600 612', '#c9c2b0', 1.6, { opacity: 0.25 }),
    rect(0, 618, 1600, floorY - 618, '#252a24', { opacity: 0.3 }),
    line(weedHang(0, 1600, 618, 60, 18, 2003), WEED, 1.4, { opacity: 0.7 }),
    // The passage back to the gate: dark to its end, a heavy bar lowered across it in iron brackets.
    archRing(ox, ow, oSpring, floorY, 30, 11),
    path(archD(ox, ow, oSpring, floorY) + 'Z', 'url(#adva-wh-tunnel)'),
    line(seg(ox, floorY, farX, farBottom) + seg(ox + ow, floorY, farX + farW, farBottom) + seg(ox, oSpring, farX, farSpring) + seg(ox + ow, oSpring, farX + farW, farSpring), '#1d2025', 2),
    path(archD(farX, farW, farSpring, farBottom) + 'Z', '#050607'),
    path(box(ox - 18, 566, 26, 44) + box(ox + ow - 8, 566, 26, 44), IRON),
    path(`M${ox - 34} 574L${ox + ow + 34} 586L${ox + ow + 34} 616L${ox - 34} 604Z`, '#3d2e23'),
    line(grain(ox - 30, 578, ow + 60, 30, 3, 2019), '#2a1f17', 1.4),
    line(`M${ox - 34} 575L${ox + ow + 34} 587`, '#7a6248', 1.6, { opacity: 0.6 }),
    path(box(ox - 22, 570, 34, 8) + box(ox + ow - 12, 582, 34, 8) + ell(ox + 40, 590, 3, 3) + ell(ox + ow - 40, 598, 3, 3), '#23262b'),
    // The lodge door: stone frame, lintel with the keepers' mark, boards, straps, ring; warm light under it.
    rect(dx - 22, dTop - 70, dw + 44, floorY - dTop + 70, '#5c626d'),
    line(masonry(dx - 22, dTop - 70, dw + 44, floorY - dTop + 70, 34, 40, 2013), WALL_JOINT, 1.6),
    rect(dx - 30, dTop - 82, dw + 60, 52, '#666c78'),
    line(seg(dx - 30, dTop - 81, dx + dw + 30, dTop - 81), WALL_LIT, 1.6, { opacity: 0.6 }),
    line(keepersMark(dx + dw / 2, dTop - 56, 17), '#2b2f36', 3.5),
    line(keepersMark(dx + dw / 2, dTop - 56, 17), WALL_LIT, 1, { transform: 'translate(1 1.5)', opacity: 0.5 }),
    path(doorD, '#3d2e23'),
    line(doorB.seams, '#241a13', 2.5),
    line(doorB.grain, '#33261c', 1.2),
    path(box(dx, dTop + 60, dw, 14) + box(dx, floorY - 70, dw, 14), '#2b2724'),
    path(range(4).map((i) => ell(dx + 16 + i * 32, dTop + 67, 2, 2) + ell(dx + 16 + i * 32, floorY - 63, 2, 2)).join(''), '#8d8f93'),
    line(ell(dx + dw - 28, dTop + 128, 9, 9), '#a8823b', 3.5),
    rect(dx + 4, floorY - 4, dw - 8, 4, '#f3b061', { opacity: 0.85 }),
    path(`M${dx + 4} ${floorY}L${dx + dw - 4} ${floorY}L${dx + dw + 30} ${floorY + 30}L${dx - 30} ${floorY + 30}Z`, '#f3b061', { opacity: 0.12 }),
    line(doorD.slice(0, doorD.length - 1), RIM, 2.5, { opacity: 0.7 }),
    // The bronze plaque on two iron pins, green where water ran over it.
    rect(px - 6, py - 6, pw + 12, ph + 12, SHADOW, { opacity: 0.35, rx: 8, transform: 'translate(6 8)' }),
    rect(px, py, pw, ph, 'url(#adva-wh-bronze)', { rx: 6, stroke: '#4a3516', 'stroke-width': 4 }),
    rect(px + 10, py + 10, pw - 20, ph - 20, 'none', { rx: 4, stroke: '#5e4219', 'stroke-width': 2 }),
    line(keepersMark(px + pw / 2, py + 34, 15), '#4a3516', 3),
    line(seg(px + pw / 2 - 90, py + 34, px + pw / 2 - 26, py + 34) + seg(px + pw / 2 + 26, py + 34, px + pw / 2 + 90, py + 34), '#4a3516', 2),
    line(rules, '#4a3516', 3),
    line(rules, '#e7c27a', 1, { transform: 'translate(0 2)', opacity: 0.45 }),
    path(range(9).map((i) => box(px + 16 + i * 25 + hash(i, 2014) * 10, py + ph - 14 - (10 + hash(i, 2017) * 26), 3 + hash(i, 2016) * 4, 10 + hash(i, 2017) * 26)).join(''), '#4f8a76', { opacity: 0.45 }),
    path(ell(px + 14, py + 14, 5, 5) + ell(px + pw - 14, py + 14, 5, 5) + ell(px + 14, py + ph - 14, 5, 5) + ell(px + pw - 14, py + ph - 14, 5, 5), '#3a2a12'),
    line(`M${px + 2} ${py + ph - 4}V${py + 6}Q${px + 2} ${py + 2} ${px + 8} ${py + 2}H${px + pw - 4}`, RIM, 2.5, { opacity: 0.85 }),
    // A stone bench under the plaque.
    ellipse(800, floorY + 4, 150, 8, SHADOW, { opacity: 0.4 }),
    path(box(690, 640, 220, 18) + box(706, 658, 24, floorY - 658) + box(870, 658, 24, floorY - 658), '#5f6571'),
    line('M690 641 h220', WALL_LIT, 1.6, { opacity: 0.5 }),
    // Archway to the wheel gallery: dark, a far lamp and the rim of a great wheel.
    archRing(gx, gw, gSpring, floorY, 34, 13),
    path(archD(gx, gw, gSpring, floorY) + 'Z', 'url(#adva-wh-arch)'),
    ellipse(gx + gw * 0.62, 500, 90, 110, 'url(#adva-wh-far)'),
    line(ell(gx + gw * 0.42, 560, 62, 62) + ell(gx + gw * 0.42, 560, 12, 12), '#0a0d0e', 7),
    line(range(3).map((i) => {
      const a = (i * Math.PI) / 3 + 0.3;
      return seg(gx + gw * 0.42 + 62 * Math.cos(a), 560 + 62 * Math.sin(a), gx + gw * 0.42 - 62 * Math.cos(a), 560 - 62 * Math.sin(a));
    }).join(''), '#0a0d0e', 5),
    line(range(6).map((i) => seg(gx + i * (gw / 5), floorY, gx + gw * 0.3 + i * (gw * 0.08), 640)).join('') + seg(gx + gw * 0.3, 640, gx + gw * 0.7, 640), '#2a3331', 1.5),
    line(`M${gx + gw * 0.62} 440v30`, '#0a0d0e', 2),
    path(box(gx + gw * 0.62 - 6, 470, 12, 16), '#e9d7a0'),
    line(archD(gx, gw, gSpring, floorY), RIM, 2.5, { opacity: 0.7 }),
    // The archive stair: a portal into darkness, the steps going down in front of it.
    archRing(sx, sw, sSpring, floorY, 28, 11),
    path(archD(sx, sw, sSpring, floorY) + 'Z', 'url(#adva-wh-down)'),
    path(`M${sx} ${sSpring - 30}` + range(7).map(() => 'h22v28').join('') + `V${floorY}H${sx}Z`, '#1c2025'),
    line(`M${sx} ${sSpring - 30}` + range(7).map(() => 'h22v28').join(''), '#4a505a', 2),
    line(archD(sx, sw, sSpring, floorY), RIM, 2.5, { opacity: 0.7 }),
    // Floor: flagstones, a drain gutter along the wall.
    rect(0, floorY, 1600, 900 - floorY, 'url(#adva-wh-floor)'),
    rect(0, floorY, 1600, 6, '#16181c'),
    line(flagstones(floorY + 6, 800, 420, 2004), '#16181c', 2),
    line(flagstones(floorY + 6, 800, 420, 2004), '#6d727c', 1, { transform: 'translate(0 2)', opacity: 0.3 }),
    // The stair well in the floor, with an iron rail down each side.
    stairWell(st.x - 4, st.x + st.w + 8, 836, floorY + 2, 30, 7, 2018),
    line(`M${st.x + 4} 640L${st.x + 4} 840M${st.x + st.w} 640L${st.x + st.w} 840`, IRON, 6),
    line(`M${st.x} 640Q${st.x + 30} 690 ${sx + 26} ${floorY - 4}M${st.x + st.w + 4} 640Q${st.x + st.w - 26} 690 ${sx + sw - 26} ${floorY - 4}`, IRON, 4),
    line(`M${st.x} 639h8M${st.x + st.w - 4} 639h8`, IRON_LIT, 2),
    line(`M${st.x - 4} 836H${st.x + st.w + 8}`, RIM, 2.5, { opacity: 0.7 }),
    // Lamps, drips and a few things the keepers left.
    hangingLamp(480, -10, 300, 'adva-wh-lamp'),
    hangingLamp(800, -40, 120, 'adva-wh-lamp'),
    hangingLamp(1176, -10, 280, 'adva-wh-lamp'),
    drips([[640, 90, 800], [950, 40, 836], [1240, 110, 770], [360, 130, 860], [1500, 150, 860]], 2005),
    barrel(612, floorY + 40, 50, 74, 2006),
    line(ell(940, 790, 34, 8) + ell(940, 789, 24, 6), '#7d6a4e', 4),
    path('M200 860 l60 -8 l4 8 l-60 8 Z', '#3a2c21'),
    path(pebbles(100, 1500, 740, 900, 30, 2007, 5), '#5d616a')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lodge

/** A row of logbooks standing on a shelf (base y), in three cloth colours; returns one path per colour plus their bands. */
export function logbooks(x0: number, x1: number, base: number, seed: number): { covers: [string, string, string]; bands: string } {
  const covers: [string, string, string] = ['', '', ''];
  let bands = '';
  let x = x0;
  for (let i = 0; x < x1 - 12; i++) {
    const w = 13 + hash(i, seed) * 11;
    const h = 52 + hash(i, seed + 1) * 26;
    if (hash(i, seed + 2) < 0.12) {
      x += w + 6; // a gap where a book was taken out
      continue;
    }
    const k = Math.floor(hash(i, seed + 3) * 3) as 0 | 1 | 2;
    covers[k] += box(x, base - h, w, h);
    bands += seg(x + 1, base - h + 10, x + w - 1, base - h + 10) + seg(x + 1, base - 12, x + w - 1, base - 12);
    x += w + 1;
  }
  return { covers, bands };
}

export function lodge(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.lodge;
  const crankGone = has(state, 'crank');
  const canGone = has(state, 'oil-can');
  const d = s.desk;
  const c = s.coat;
  const k = s.crank;
  const oc = s['oil-can'];
  const dr = s.door;
  const floorY = 760;

  const wains = boards(0, 560, 1600, floorY - 560, 46, 2101, true);
  const floorLines = range(30)
    .map((i) => {
      const xb = -900 + i * 115;
      const xt = 800 + ((xb - 800) * 0.32);
      return seg(xt, floorY, xb, 900);
    })
    .join('');
  const floorJoints = range(16)
    .map((i) => {
      const y = floorY + 12 + hash(i, 2102) * 120;
      const x = hash(i, 2103) * 1500;
      return seg(x, y, x + 5, y + 16);
    })
    .join('');

  // Shelves over the desk, full of logbooks.
  const shelfA = logbooks(d.x + 8, d.x + d.w - 60, 330, 2104);
  const shelfB = logbooks(d.x + 40, d.x + d.w - 10, 440, 2105);
  const cloth = ['#5d3a2e', '#3f4a3c', '#6b5634'];

  // Desk: top, a pedestal with the drawer, a leg; a chair behind it.
  const top = d.y + 40;
  const pedX = d.x + 190;
  const drawer = { x: pedX + 10, y: top + 30, w: 150, h: 46 };

  // The coat on its peg.
  const cx = c.x + c.w / 2;
  const coatD = `M${cx - 18} ${c.y + 34}Q${cx - 60} ${c.y + 46} ${cx - 66} ${c.y + 90}L${cx - 82} ${c.y + 360}Q${cx} ${c.y + 376} ${cx + 82} ${c.y + 360}L${cx + 66} ${c.y + 90}Q${cx + 60} ${c.y + 46} ${cx + 18} ${c.y + 34}Z`;

  // The crank on its nail: socket, arm and wooden grip.
  const nx = k.x + 90;
  const ny = k.y + 24;
  const crankShape = `M${nx - 16} ${ny - 6}h32v34h-9v78h44q10 0 10 10t-10 10h-60v-98h-7Z`;

  // The oil can on the tool chest: tapered body, a cap, a long spout and a handle.
  const ox = oc.x + 80;
  const ob = oc.y + 140;
  const canD = `M${ox - 36} ${ob}L${ox - 26} ${ob - 58}Q${ox} ${ob - 76} ${ox + 26} ${ob - 58}L${ox + 36} ${ob}Z`;
  const spout = `M${ox + 18} ${ob - 52}L${oc.x + oc.w - 8} ${oc.y + 10}`;

  const st = { x: 900, y: 600, w: 120 };
  const doorB = boards(dr.x, dr.y, dr.w, floorY - 20 - dr.y, 40, 2113, true);

  return g(
    { class: 'adva-lodge' },
    defs(
      linear('adva-wl-vault', [[0, '#121418'], [1, '#2c2f36']]),
      linear('adva-wl-floor', [[0, '#3a2c22'], [1, '#221a14']]),
      linear('adva-wl-tin', [[0, '#6f767e'], [0.4, '#b9bfc5'], [1, '#5a6068']], false),
      linear('adva-wl-coat', [[0, '#3d4434'], [1, '#2b3126']]),
      radial('adva-wl-lamp', LAMP_GLOW),
      radial('adva-wl-fire', [[0, '#ff9a4d', 0.55], [0.5, '#ff7a33', 0.15], [1, '#ff7a33', 0]])
    ),
    // Walls: stone above a boarded dado, a low vault.
    rect(0, 0, 1600, 900, VAULT_DARK),
    stoneWall(0, 80, 1600, 480, 28, 64, 2106, '#4b4b51'),
    vault('adva-wl-vault', 150, 20, [300, 1300], 2107),
    rect(0, 560, 1600, floorY - 560, '#4a3628'),
    line(wains.grain, '#3a2a1f', 1.2),
    line(wains.seams, '#261c15', 2.5),
    rect(0, 552, 1600, 12, '#5a4532'),
    line('M0 553 h1600', '#a08566', 1.5),
    ellipse(st.x + st.w / 2, 660, 380, 260, 'url(#adva-wl-fire)'),
    // Floor: boards and a rag rug.
    rect(0, floorY, 1600, 900 - floorY, 'url(#adva-wl-floor)'),
    rect(0, floorY - 6, 1600, 8, '#1d1712'),
    line(floorLines, '#1a130e', 2.5),
    line(floorJoints, '#1a130e', 2),
    ellipse(760, 840, 230, 36, '#4a3a4a'),
    line(ell(760, 840, 205, 30) + ell(760, 840, 150, 22) + ell(760, 840, 90, 13), '#6e5a6a', 4),
    // Bunks on the left: two tiers, blankets and a pillow.
    path(box(6, 300, 14, floorY - 300) + box(186, 300, 14, floorY - 300), '#4a3626'),
    path(box(0, 430, 200, 22) + box(0, 650, 200, 22), '#5a412e'),
    path(box(0, 402, 194, 30) + box(0, 622, 194, 30), '#8c826e'),
    path(`M60 404Q120 396 194 404V452Q150 470 112 458Q80 470 60 452Z M40 624Q120 616 194 624V680Q140 700 100 684Q60 700 40 680Z`, '#6a3f35'),
    line(`M60 420Q127 412 194 420M40 640Q117 632 194 640M72 440h112M54 664h130`, '#8a5a48', 2.5),
    path(ell(28, 398, 26, 10) + ell(20, 618, 22, 10), '#b6ad98'),
    line(`M6 300h14M186 300h14`, '#a08566', 2),
    // Shelves with logbooks above the desk.
    rect(d.x - 10, 330, d.w + 20, 12, '#5a412e'),
    rect(d.x - 10, 440, d.w + 20, 12, '#5a412e'),
    line(`M${d.x - 10} 331h${d.w + 20}M${d.x - 10} 441h${d.w + 20}`, '#a08566', 1.5),
    path(`M${d.x + 6} 342l0 26l22 -26Z M${d.x + d.w - 28} 342l22 0l0 26Z M${d.x + 6} 452l0 26l22 -26Z M${d.x + d.w - 28} 452l22 0l0 26Z`, '#3a2c21'),
    ...shelfA.covers.map((dd, i) => path(dd, cloth[i] ?? '#555')),
    ...shelfB.covers.map((dd, i) => path(dd, cloth[(i + 1) % 3] ?? '#555')),
    line(shelfA.bands + shelfB.bands, '#c9a052', 1.5, { opacity: 0.55 }),
    path(`M${d.x + d.w - 52} 330l-4 -46h34l-4 46Z`, '#7a4f36'),
    path(`M${d.x + 6} 440l0 -20h44l0 20Z M${d.x + 10} 420l0 -14h36l0 14Z`, '#4f3b2c'),
    // Chair behind the desk.
    path(box(d.x + 70, top - 100, 12, 100) + box(d.x + 150, top - 100, 12, 100), '#4a3626'),
    path(box(d.x + 70, top - 104, 92, 14) + box(d.x + 74, top - 66, 84, 8), '#5a412e'),
    // The desk with its drawer; on it a logbook open, an inkwell and a candle.
    ellipse(d.x + d.w / 2, floorY + 2, d.w / 2 + 30, 9, SHADOW, { opacity: 0.45 }),
    rect(d.x + 14, top + 18, 18, floorY - top - 18, '#4a3626'),
    rect(pedX, top + 18, d.w - 190 - 10, floorY - top - 18, '#5a412e'),
    line(grain(pedX, top + 18, d.w - 200, floorY - top - 18, 4, 2108), '#4a3626', 1.2),
    rect(drawer.x, drawer.y + 70, drawer.w, 120, '#6b4f38', { stroke: '#3a2c21', 'stroke-width': 3 }),
    // The drawer stands pulled out: the keepers' plan lies in it, torn across but whole.
    path(`M${drawer.x - 2} ${top + 22}H${drawer.x + drawer.w + 2}L${drawer.x + drawer.w + 12} ${top + 52}H${drawer.x - 12}Z`, '#241a13'),
    path(`M${drawer.x + 6} ${top + 25}H${drawer.x + drawer.w - 6}L${drawer.x + drawer.w + 2} ${top + 50}H${drawer.x - 2}Z`, '#d8ccb0'),
    path(`M${drawer.x + 60} ${top + 25}l6 5l-5 4l7 5l-4 4l6 7l-3 0l-6 -7l4 -4l-7 -5l5 -4l-6 -5Z`, '#241a13', { opacity: 0.75 }),
    line(range(3).map((i) => `M${drawer.x + 10 - i * 3} ${top + 31 + i * 7}h44M${drawer.x + 80} ${top + 31 + i * 7}h${54 + i * 3}`).join(''), '#7a6e5a', 1.2),
    line(`M${drawer.x + 104} ${top + 36}l10 -6l10 6l-10 6Z`, '#5a3a2a', 1.5),
    rect(drawer.x - 12, top + 52, drawer.w + 24, drawer.h, '#6b4f38', { stroke: '#3a2c21', 'stroke-width': 3 }),
    path(`M${drawer.x + drawer.w / 2 - 18} ${top + 72}h36v8h-36Z`, '#a8823b'),
    ellipse(drawer.x + drawer.w / 2, drawer.y + 130, 6, 6, '#a8823b'),
    rect(d.x, top, d.w, 22, '#6b4f38'),
    line(grain(d.x, top, d.w, 22, 2, 2109), '#4a3626', 1.2),
    path(`M${d.x + 40} ${top}L${d.x + 60} ${top - 12}L${d.x + 120} ${top - 8}L${d.x + 180} ${top - 12}L${d.x + 196} ${top}Z`, '#d8ccb0'),
    line(`M${d.x + 120} ${top - 8}L${d.x + 118} ${top}` + range(4).map((i) => `M${d.x + 66 + i * 12} ${top - 9 + i * 2}l40 0M${d.x + 128 + i * 12} ${top - 8 + i * 2}l38 0`).join(''), '#7a6e5a', 1.2),
    path(`M${d.x + 216} ${top}l2 -18h18l2 18Z`, '#23262b'),
    line(`M${d.x + 230} ${top - 18}l22 -34`, '#d8ccb0', 2),
    path(box(d.x + 260, top - 18, 70, 6) + box(d.x + 262, top - 12, 66, 6) + box(d.x + 258, top - 6, 72, 6), '#5d3a2e'),
    rect(d.x + 300, top - 52, 10, 34, '#e8dcc0'),
    path(`M${d.x + 292} ${top - 18}h26l-4 -6h-18Z`, BRASS),
    ellipse(d.x + 305, top - 60, 4, 9, '#ffd38a'),
    ellipse(d.x + 305, top - 54, 70, 60, 'url(#adva-wl-lamp)'),
    line(`M${d.x} ${top + 1}h${d.w}M${drawer.x - 12} ${top + 53}h${drawer.w + 24}`, RIM, 2.5, { opacity: 0.8 }),
    // A peg rail with the coat, a cap and a scarf.
    rect(c.x - 40, c.y + 4, c.w + 90, 12, '#5a412e'),
    line(`M${c.x - 40} ${c.y + 5}h${c.w + 90}`, '#a08566', 1.5),
    path(ell(c.x - 14, c.y + 20, 5, 5) + ell(cx, c.y + 20, 5, 5) + ell(c.x + c.w + 30, c.y + 20, 5, 5), '#2a211a'),
    path(`M${c.x - 34} ${c.y + 24}q20 -12 40 0l-4 14h-32Z`, '#3a3f48'),
    path(`M${c.x + c.w + 22} ${c.y + 22}l16 0l-4 150l-10 0Z M${c.x + c.w + 34} ${c.y + 22}l10 0l6 120l-10 0Z`, '#7a3f32'),
    line(range(5).map((i) => `M${c.x + c.w + 20 + i * 3} ${c.y + 170}l-2 12`).join(''), '#7a3f32', 2),
    path(coatD, SHADOW, { opacity: 0.3, transform: 'translate(10 12)' }),
    path(coatD, 'url(#adva-wl-coat)'),
    path(`M${cx - 66} ${c.y + 96}Q${cx - 92} ${c.y + 220} ${cx - 86} ${c.y + 300}L${cx - 68} ${c.y + 300}Q${cx - 70} ${c.y + 200} ${cx - 54} ${c.y + 120}Z M${cx + 66} ${c.y + 96}Q${cx + 92} ${c.y + 220} ${cx + 86} ${c.y + 300}L${cx + 68} ${c.y + 300}Q${cx + 70} ${c.y + 200} ${cx + 54} ${c.y + 120}Z`, '#2b3126'),
    path(`M${cx - 18} ${c.y + 34}L${cx} ${c.y + 150}L${cx + 18} ${c.y + 34}L${cx + 30} ${c.y + 60}L${cx + 4} ${c.y + 170}L${cx - 4} ${c.y + 170}L${cx - 30} ${c.y + 60}Z`, '#232820'),
    line(`M${cx} ${c.y + 170}L${cx + 2} ${c.y + 368}M${cx - 40} ${c.y + 240}h28M${cx - 46} ${c.y + 300}h30`, '#1c2019', 2.5),
    path(ell(cx + 10, c.y + 200, 4, 4) + ell(cx + 10, c.y + 250, 4, 4) + ell(cx + 10, c.y + 300, 4, 4), '#a8823b'),
    path(`M${cx + 24} ${c.y + 236}h44l-2 40h-40Z`, '#2b3126'),
    line(`M${cx + 24} ${c.y + 237}h44`, '#1c2019', 2),
    line(`M${cx - 18} ${c.y + 36}Q${cx - 60} ${c.y + 48} ${cx - 66} ${c.y + 92}L${cx - 82} ${c.y + 360}`, RIM, 2.5, { opacity: 0.75 }),
    path(`M${cx - 44} ${floorY}l2 -46h30l2 46h10q6 0 6 6h-56Z M${cx + 12} ${floorY}l2 -46h30l2 46h10q6 0 6 6h-56Z`, '#2b221b'),
    // The stove: iron box on legs, a glowing grate, a kettle, the pipe up into the vault.
    rect(st.x + 34, 120, 18, st.y - 120, '#26292e'),
    line(`M${st.x + 34} 120h18M${st.x + 34} 300h18M${st.x + 34} 460h18`, '#3c4148', 5),
    path(`M${st.x + 34} 128 q0 -40 -40 -40h-60v18h60q22 0 22 22Z`, '#26292e'),
    line(`M${st.x + 50} ${st.y}V128`, IRON_LIT, 1.5, { opacity: 0.5 }),
    ellipse(st.x + st.w / 2, floorY + 2, 80, 7, SHADOW, { opacity: 0.45 }),
    path(box(st.x + 8, floorY - 24, 10, 24) + box(st.x + st.w - 18, floorY - 24, 10, 24), '#1d2025'),
    rect(st.x, st.y, st.w, floorY - st.y - 22, '#2f343b', { rx: 6 }),
    rect(st.x - 6, st.y - 8, st.w + 12, 12, '#23262b', { rx: 3 }),
    rect(st.x + 20, st.y + 50, st.w - 40, 60, '#1a1c20', { rx: 4 }),
    path(range(5).map((i) => box(st.x + 28 + i * 14, st.y + 60, 6, 40)).join(''), '#ff8a3d'),
    path(range(5).map((i) => box(st.x + 29 + i * 14, st.y + 80, 4, 18)).join(''), '#ffd38a'),
    line(`M${st.x + 4} ${st.y + 6}h${st.w - 8}`, IRON_LIT, 1.5, { opacity: 0.6 }),
    path(`M${st.x + 62} ${st.y - 8}q0 -36 26 -36q26 0 26 36Z`, '#3c4148'),
    line(`M${st.x + 112} ${st.y - 26}l14 -10M${st.x + 76} ${st.y - 38}q12 -20 24 0`, '#3c4148', 4),
    path(smoke(st.x + 128, st.y - 46, 2110, 4), '#cfd3d8', { opacity: 0.16 }),
    // The crank on its nail (gone once taken: a clean shape on the wall where it hung).
    line(`M${nx} ${ny - 4}l0 -6`, '#1d2025', 4),
    crankGone
      ? path(crankShape, '#5a5f68', { opacity: 0.35 })
      : g(
          {},
          path(crankShape, SHADOW, { opacity: 0.35, transform: 'translate(6 7)' }),
          path(crankShape, '#3c4148'),
          rect(nx - 6, ny + 6, 12, 12, '#0b0d12'),
          rect(nx + 16, ny + 106, 58, 20, '#7a5a3c', { rx: 9 }),
          line(`M${nx + 22} ${ny + 110}h44`, '#a8865f', 2),
          line(`M${nx - 16} ${ny + 28}v-34h32M${nx - 7} ${ny + 30}v84`, RIM, 2.5, { opacity: 0.8 })
        ),
    // A rope coil and a tide board with a scratched grid beside the door.
    line(ell(1240, 330, 22, 40) + ell(1240, 332, 14, 30), '#a08560', 4),
    rect(1210, 400, 110, 140, '#6b5a44', { stroke: '#3a2c21', 'stroke-width': 4 }),
    line(range(5).map((i) => seg(1216, 420 + i * 24, 1314, 420 + i * 24)).join('') + range(3).map((i) => seg(1240 + i * 28, 404, 1240 + i * 28, 536)).join(''), '#3a2c21', 1.5),
    line('M1222 512 L1250 470 L1278 492 L1306 430', '#2b3f5a', 3),
    // Tool chest with the oil can on it (gone once taken: a ring of old oil).
    ellipse(oc.x + oc.w / 2, floorY + 2, 110, 7, SHADOW, { opacity: 0.45 }),
    rect(oc.x - 20, ob, oc.w + 40, floorY - ob, '#5a412e'),
    line(grain(oc.x - 20, ob, oc.w + 40, floorY - ob, 3, 2111), '#4a3626', 1.2),
    line(`M${oc.x - 20} ${ob + 14}h${oc.w + 40}`, '#3a2c21', 3),
    line(`M${oc.x - 20} ${ob + 1}h${oc.w + 40}`, '#a08566', 1.5),
    path(box(oc.x - 4, ob + 26, 16, 6) + box(oc.x + oc.w - 12, ob + 26, 16, 6), '#2b2724'),
    canGone
      ? ellipse(ox, ob + 2, 34, 4, '#2a2016', { opacity: 0.8 })
      : g(
          {},
          ellipse(ox, ob + 2, 40, 5, SHADOW, { opacity: 0.4 }),
          line(`M${ox - 28} ${ob - 46}Q${ox - 60} ${ob - 46} ${ox - 56} ${ob - 20}Q${ox - 52} ${ob - 6} ${ox - 32} ${ob - 10}`, '#4a5058', 6),
          line(spout, '#4a5058', 7),
          line(spout, '#c9ced3', 1.5, { opacity: 0.7, transform: 'translate(-1 -2)' }),
          path(canD, 'url(#adva-wl-tin)', { stroke: '#3a3f46', 'stroke-width': 3 }),
          line(`M${ox - 32} ${ob - 18}h64M${ox - 28} ${ob - 44}h56`, '#3a3f46', 3),
          rect(ox - 8, ob - 84, 16, 14, '#4a5058', { rx: 3 }),
          path(`M${oc.x + oc.w - 9} ${oc.y + 12}q-2 6 0 9q2 -3 0 -9Z`, '#c8a25a'),
          line(`M${ox - 25} ${ob - 56}Q${ox} ${ob - 74} ${ox + 25} ${ob - 56}`, RIM, 2.5, { opacity: 0.85 })
        ),
    // Door back to the hall.
    path(`M${dr.x - 24} ${floorY}V${dr.y + 50}Q${dr.x - 24} ${dr.y - 24} ${dr.x + dr.w / 2} ${dr.y - 24}Q${dr.x + dr.w + 24} ${dr.y - 24} ${dr.x + dr.w + 24} ${dr.y + 50}V${floorY}Z`, '#5c626d'),
    line(masonry(dr.x - 24, dr.y - 24, dr.w + 48, floorY - dr.y + 24, 36, 40, 2112), WALL_JOINT, 1.4),
    path(`M${dr.x} ${floorY - 20}V${dr.y + 50}Q${dr.x} ${dr.y} ${dr.x + dr.w / 2} ${dr.y}Q${dr.x + dr.w} ${dr.y} ${dr.x + dr.w} ${dr.y + 50}V${floorY - 20}Z`, '#3d2e23'),
    line(doorB.seams, '#241a13', 2.5),
    line(doorB.grain, '#33261c', 1.2),
    path(box(dr.x, dr.y + 70, dr.w, 16) + box(dr.x, floorY - 100, dr.w, 16), '#2b2724'),
    line(ell(dr.x + 30, dr.y + 240, 11, 11), '#a8823b', 4),
    rect(dr.x - 30, floorY - 20, dr.w + 60, 20, '#5f6571'),
    line(`M${dr.x - 30} ${floorY - 19}h${dr.w + 60}`, WALL_LIT, 1.5, { opacity: 0.6 }),
    line(`M${dr.x} ${floorY - 20}V${dr.y + 50}Q${dr.x} ${dr.y} ${dr.x + dr.w / 2} ${dr.y}Q${dr.x + dr.w} ${dr.y} ${dr.x + dr.w} ${dr.y + 50}V${floorY - 20}`, RIM, 2.5, { opacity: 0.7 }),
    // The keepers' lamp and a drip from the vault into a bucket.
    hangingLamp(560, 40, 190, 'adva-wl-lamp'),
    path(`M1262 ${floorY + 30}l6 -44h52l6 44Z`, '#6a4c33'),
    line(`M1264 ${floorY + 2}h60M1266 ${floorY + 20}h56`, '#2b2724', 4),
    ellipse(1294, floorY - 14, 26, 5, '#2a3340'),
    line(ell(1294, floorY - 14, 12, 2.5), '#a9b4c4', 1.2, { opacity: 0.6 }),
    path(`M1294 150q-4 8 0 11q4 -3 0 -11ZM1294 520q-3 6 0 8q3 -2 0 -8Z`, DROP, { opacity: 0.85 })
  );
}

/** The near arch we came through, framing the left edge: a dark pier whose soffit curves away overhead. */
export function nearArch(x: number): SVGGElement {
  const curve = `M${x + 300} -20Q${x + 40} -4 ${x} 320V900`;
  const joints =
    range(14).map((i) => seg(-20, 340 + i * 42, x, 340 + i * 42)).join('') +
    range(7)
      .map((i) => {
        const t = (i + 1) / 8;
        const px = (1 - t) * (1 - t) * (x + 300) + 2 * t * (1 - t) * (x + 40) + t * t * x;
        const py = (1 - t) * (1 - t) * -20 + 2 * t * (1 - t) * -4 + t * t * 320;
        return seg(px, py, -20, py - 30 * (1 - t));
      })
      .join('');
  return g({}, path(`${curve}H-20V-20Z`, '#2a2e35'), line(joints, '#1d2025', 1.5), line(curve, '#c9a77a', 2.5, { opacity: 0.55 }));
}

// ---------------------------------------------------------------------------------------------------------
// Gallery

interface SluiceWheel {
  cx: number;
  cy: number;
  r: number;
  seed: number;
  mark: Creature | 'keepers';
  /** The hub: a fitted crank, an empty square socket (crank missing) or a plain axle nut. */
  hub: 'crank' | 'socket' | 'nut';
  rust: boolean;
  oiled: boolean;
  /** Sluice state shown by the dial's pointer (null: no dial). */
  open: boolean | null;
}

/** A sluice wheel on its stone plinth: iron rim with handle knobs, a marked plate above, a dial with a pointer below. */
export function sluiceWheel(w: SluiceWheel): SVGGElement {
  const { cx, cy, r } = w;
  const base = 700;
  const plinthTop = cy + Math.round(r * 0.55);
  const polar = (a: number, rr: number): readonly [number, number] => [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
  const n = w.mark === 'keepers' ? 8 : 6;
  const spokes = range(n)
    .map((i) => {
      const a = (i * 2 * Math.PI) / n + 0.3;
      const [x0, y0] = polar(a, 18);
      const [x1, y1] = polar(a, r - 6);
      return seg(x0, y0, x1, y1);
    })
    .join('');
  const knobs = range(8).map((i) => ell(...polar((i * Math.PI) / 4 + 0.15, r + 15), 7, 7)).join('');
  const stems = range(8)
    .map((i) => {
      const a = (i * Math.PI) / 4 + 0.15;
      return seg(...polar(a, r), ...polar(a, r + 14));
    })
    .join('');
  const [ax, ay] = polar(3.6, r + 6);
  const [bx, by] = polar(5.3, r + 6);
  const rimLight = `M${r1(ax)} ${r1(ay)}A${r + 6} ${r + 6} 0 0 1 ${r1(bx)} ${r1(by)}`;

  // Plate above the wheel with its mark.
  const plateW = w.mark === 'keepers' ? 110 : 84;
  const plateY = cy - r - 66;
  const plate = g(
    {},
    line(seg(cx, cy, cx, plateY + 40), IRON, 9),
    rect(cx - plateW / 2, plateY, plateW, 50, BRASS, { rx: 8, stroke: BRASS_DARK, 'stroke-width': 3 }),
    line(`M${cx - plateW / 2 + 4} ${plateY + 4}h${plateW - 8}`, BRASS_LIT, 1.5, { opacity: 0.8 }),
    w.mark === 'keepers' ? line(keepersMark(cx, plateY + 25, 16), '#3d372f', 3.5) : creature(w.mark, cx + (w.mark === 'heron' ? 4 : 0), plateY + 25, 0.82, '#3d372f')
  );

  // Dial on the plinth: a shut-gate sign on the left, flowing water on the right, a pointer at one of them.
  let dial: SVGGElement = g({});
  if (w.open !== null) {
    const dy = base - 8;
    const sa = -Math.PI / 2 - 0.95;
    const oa = -Math.PI / 2 + 0.95;
    const [sx, sy] = [cx + 40 * Math.cos(sa), dy + 40 * Math.sin(sa)];
    const [fx, fy] = [cx + 40 * Math.cos(oa), dy + 40 * Math.sin(oa)];
    const a = w.open ? oa + 0.12 : sa - 0.12;
    const tip = [cx + 30 * Math.cos(a), dy + 30 * Math.sin(a)] as const;
    const head = (k: number) => [tip[0] + 11 * Math.cos(a + k), tip[1] + 11 * Math.sin(a + k)] as const;
    dial = g(
      {},
      path(`M${cx - 58} ${dy}A58 58 0 0 1 ${cx + 58} ${dy}Z`, BRASS, { stroke: BRASS_DARK, 'stroke-width': 3 }),
      path(box(sx - 7, sy - 9, 14, 18), '#3d372f'),
      line(seg(sx - 12, sy - 11, sx - 12, sy + 11) + seg(sx + 12, sy - 11, sx + 12, sy + 11) + `M${r1(fx - 12)} ${r1(fy - 5)}q6 -6 12 0t12 0M${r1(fx - 12)} ${r1(fy + 5)}q6 -6 12 0t12 0`, '#3d372f', 3),
      line(`M${cx} ${dy}L${r1(tip[0])} ${r1(tip[1])}`, '#1d2025', 6),
      path(`M${r1(tip[0] + 8 * Math.cos(a))} ${r1(tip[1] + 8 * Math.sin(a))}L${r1(head(2.3)[0])} ${r1(head(2.3)[1])}L${r1(head(-2.3)[0])} ${r1(head(-2.3)[1])}Z`, '#1d2025'),
      ellipse(cx, dy, 7, 7, '#1d2025'),
      line(`M${cx - 56} ${dy - 2}A56 56 0 0 1 ${cx - 18} ${dy - 53}`, BRASS_LIT, 1.5, { opacity: 0.8 })
    );
  }

  // Hub: crank, empty socket or nut.
  let hub: SVGGElement;
  if (w.hub === 'crank') {
    const [ex, ey] = polar(0.75, r * 0.62);
    hub = g(
      {},
      line(`M${cx} ${cy}L${r1(ex)} ${r1(ey)}`, '#1d2025', 18),
      line(`M${cx} ${cy}L${r1(ex)} ${r1(ey)}`, '#5a616c', 12),
      ellipse(ex + 3, ey + 4, 15, 15, '#5a412e'),
      ellipse(ex, ey, 13, 13, '#7a5a3c', { stroke: '#3a2c21', 'stroke-width': 2 }),
      line(`M${r1(ex - 8)} ${r1(ey - 5)}a10 10 0 0 1 10 -6`, '#c9a77a', 2),
      ellipse(cx, cy, 16, 16, '#3c4148', { stroke: '#1d2025', 'stroke-width': 3 }),
      line(`M${cx - 4} ${cy - 6}L${r1(ex - 4)} ${r1(ey - 6)}`, RIM, 2, { opacity: 0.8 })
    );
  } else if (w.hub === 'socket') {
    hub = g({}, ellipse(cx, cy, 20, 20, '#3a4048', { stroke: '#1d2025', 'stroke-width': 3 }), rect(cx - 8, cy - 8, 16, 16, '#050608'), line(`M${cx - 8} ${cy + 8}h16v-16`, IRON_LIT, 1.5, { opacity: 0.7 }));
  } else {
    hub = g({}, ellipse(cx, cy, 20, 20, '#3a4048', { stroke: '#1d2025', 'stroke-width': 3 }), path(range(6).map((i) => `${i ? 'L' : 'M'}${r1(cx + 10 * Math.cos((i * Math.PI) / 3))} ${r1(cy + 10 * Math.sin((i * Math.PI) / 3))}`).join('') + 'Z', '#2b3036'));
  }

  const rust = w.rust
    ? g(
        {},
        path(range(18).map((i) => ell(...polar(hash(i, w.seed) * Math.PI * 2, r - 4 + (hash(i, w.seed + 1) - 0.5) * 12), 6 + hash(i, w.seed + 2) * 9, 4 + hash(i, w.seed + 3) * 5)).join('') + ell(cx, cy, 24, 22) + range(6).map((i) => ell(...polar(hash(i, w.seed + 4) * Math.PI * 2, 30 + hash(i, w.seed + 5) * (r - 40)), 5 + hash(i, w.seed + 6) * 5, 4)).join(''), '#7a3e1c'),
        path(range(14).map((i) => ell(...polar(hash(i, w.seed + 7) * Math.PI * 2, r - 2 + (hash(i, w.seed + 8) - 0.5) * 8), 2 + hash(i, w.seed + 9) * 5, 2 + hash(i, w.seed + 10) * 3)).join('') + ell(cx - 6, cy - 4, 10, 8), '#b0652e'),
        path(range(6).map((i) => box(cx - 50 + i * 18 + hash(i, w.seed + 11) * 8, plinthTop - 10, 3 + hash(i, w.seed + 12) * 4, 40 + hash(i, w.seed + 13) * 80)).join(''), '#7a3e1c', { opacity: 0.55 })
      )
    : g({});
  const oil = w.oiled
    ? g(
        {},
        line(ell(cx, cy, 26, 26), '#15171a', 3, { opacity: 0.7 }),
        line(`M${cx - 14} ${cy - 12}A18 18 0 0 1 ${cx + 8} ${cy - 17}`, '#e8eef5', 2.5, { opacity: 0.7 }),
        path(`M${cx + 4} ${cy + 26}q-4 8 0 11q4 -3 0 -11Z`, '#c8a25a')
      )
    : g({});

  return g(
    {},
    plate,
    ellipse(cx, base + 4, 96, 9, SHADOW, { opacity: 0.45 }),
    rect(cx - 64, plinthTop, 128, base - plinthTop, '#5a606b'),
    line(masonry(cx - 64, plinthTop + 4, 128, base - plinthTop - 4, 30, 44, w.seed + 20), WALL_JOINT, 1.4),
    rect(cx - 74, plinthTop - 12, 148, 14, '#666c78'),
    line(`M${cx - 74} ${plinthTop - 11}h148`, WALL_LIT, 1.5, { opacity: 0.6 }),
    line(`M${cx - 52} ${plinthTop - 12}L${cx} ${cy}L${cx + 52} ${plinthTop - 12}`, IRON, 12),
    dial,
    line(stems, '#2b3036', 5),
    path(knobs, '#3a4048', { stroke: '#1d2025', 'stroke-width': 2 }),
    line(spokes, '#2b3036', 9),
    line(ell(cx, cy, r, r), '#2b3036', 14),
    line(ell(cx, cy, r - 9, r - 9), '#3c434c', 2),
    hub,
    rust,
    oil,
    line(rimLight, RIM, 2.5, { opacity: 0.8 })
  );
}

export function gallery(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.gallery;
  const floorY = 700;
  const centre = (k: Creature) => s[k].x + s[k].w / 2;
  const kw = s.wheel;
  const kcx = kw.x + kw.w / 2;
  const kcy = 480;
  const piers = [130, 500, 860, 1210];
  const pipes = [centre('heron') + 125, centre('fish') + 125, centre('frog') + 108, kcx + 150];
  const back = s.hall;
  const down = s.gauges;

  const pipeD = pipes.map((x) => box(x - 14, 196, 28, floorY + 8 - 196)).join('');
  const flanges = pipes.map((x) => box(x - 20, 300, 40, 10) + box(x - 20, 520, 40, 10)).join('') + range(8).map((i) => box(60 + i * 220, 140, 10, 60)).join('');
  const runs = 'M-10 150h1620v20h-1620Z M-10 182h1620v14h-1620Z';
  const elbows = pipes.map((x) => `M${x - 14} 196q0 -12 -12 -14h52q-12 2 -12 14Z`).join('');

  return g(
    { class: 'adva-gallery' },
    defs(
      linear('adva-wg-vault', [[0, '#101216'], [1, '#2a2e36']]),
      linear('adva-wg-floor', STONE_FLOOR),
      linear('adva-wg-warm', [[0, '#f3b061', 0.3], [1, '#f3b061', 0]], false),
      radial('adva-wg-lamp', LAMP_GLOW),
      radial('adva-wg-below', [[0, '#f3b061', 0.4], [1, '#f3b061', 0]])
    ),
    rect(0, 0, 1600, 900, VAULT_DARK),
    stoneWall(0, 80, 1600, floorY - 80, 30, 80, 2201),
    vault('adva-wg-vault', 130, -40, piers.map((x) => x + 18), 2202),
    path(piers.map((x) => box(x, 196, 36, floorY - 196)).join(''), PIER),
    line(piers.map((x) => range(12).map((i) => seg(x, 220 + i * 40, x + 36, 220 + i * 40)).join('')).join(''), WALL_JOINT, 1.5),
    line(piers.map((x) => seg(x + 1, 196, x + 1, floorY)).join(''), WALL_LIT, 1.4, { opacity: 0.35 }),
    // Old flood line and stains low on the wall.
    line('M0 590 Q400 584 800 592 T1600 586', '#c9c2b0', 1.6, { opacity: 0.22 }),
    rect(0, 592, 1600, floorY - 592, '#252a24', { opacity: 0.3 }),
    // Pipes: two runs under the vault, a drop to the floor beside each wheel.
    path(runs + pipeD + elbows, '#343941'),
    path(flanges, '#2b3036'),
    line('M-10 151h1620M-10 183h1620', IRON_LIT, 1.5, { opacity: 0.5 }),
    line(pipes.map((x) => seg(x - 7, 200, x - 7, floorY)).join(''), IRON_LIT, 2, { opacity: 0.45 }),
    line(pipes.map((x) => seg(x + 9, 200, x + 9, floorY)).join(''), SHADOW, 3, { opacity: 0.35 }),
    path(pipes.map((x) => ell(x, floorY + 8, 26, 6)).join(''), '#1d2025'),
    path(pipes.map((x) => box(x - 64, 612, 50, 16)).join(''), '#3a4048'),
    // The four wheels.
    ...(['heron', 'fish', 'frog'] as const).map((k, i) =>
      sluiceWheel({
        cx: centre(k),
        cy: 520,
        r: 84,
        seed: 2210 + i * 40,
        mark: k,
        hub: k === 'heron' ? (isSet(state, 'heron-crank') ? 'crank' : 'socket') : 'nut',
        rust: k === 'frog' && !isSet(state, 'frog-free'),
        oiled: k === 'frog' && isSet(state, 'frog-free'),
        open: isSet(state, `${k}-open`)
      })
    ),
    sluiceWheel({ cx: kcx, cy: kcy, r: 112, seed: 2330, mark: 'keepers', hub: 'nut', rust: false, oiled: false, open: null }),
    // Floor: flagstones, iron grates over the channels, puddles.
    rect(0, floorY, 1600, 900 - floorY, 'url(#adva-wg-floor)'),
    rect(0, floorY, 1600, 6, '#16181c'),
    line(flagstones(floorY + 6, 800, 420, 2203), '#16181c', 2),
    line(flagstones(floorY + 6, 800, 420, 2203), '#6d727c', 1, { transform: 'translate(0 2)', opacity: 0.3 }),
    path(pipes.map((x) => ell(x, floorY + 8, 26, 6)).join(''), '#1d2025'),
    path(box(470, 790, 220, 34) + box(930, 790, 220, 34), '#121418'),
    line(range(11).map((i) => seg(480 + i * 20, 792, 476 + i * 20, 822) + seg(940 + i * 20, 792, 936 + i * 20, 822)).join(''), '#3c424b', 4),
    line('M470 791h220M930 791h220', IRON_LIT, 1.5, { opacity: 0.5 }),
    // Back to the hall: a near pier and warm lamplight falling through the arch onto two worn steps.
    path(`M${back.x - 40} 900L${back.x + 40} ${back.y}L${back.x + back.w + 60} ${back.y}L${back.x + back.w + 160} 900Z`, 'url(#adva-wg-warm)'),
    ...range(3).map((i) => {
      const y = 900 - (i + 1) * 54;
      const x1 = back.x + back.w - i * 80;
      return g(
        {},
        path(`M${back.x - 40} ${y}L${x1} ${y}L${x1 + 30} ${y + 22}L${back.x - 40} ${y + 22}Z`, '#8a7f72'),
        rect(back.x - 40, y + 22, x1 - back.x + 70, 32, '#4a4f59'),
        line(grain(back.x - 30, y + 26, x1 - back.x + 50, 26, 2, 2204 + i), '#30343b', 1.2),
        line(`M${back.x - 40} ${y + 22}H${x1 + 30}L${x1} ${y}`, RIM, 2, { opacity: 0.7 })
      );
    }),
    nearArch(back.x + 14),
    // Steps down to the gauge room, lit from below.
    ellipse(down.x + down.w / 2, down.y + 20, 150, 50, 'url(#adva-wg-below)'),
    stairWell(down.x + 4, down.x + down.w, 900, down.y + 6, 34, 6, 2206),
    line(`M${down.x + 8} 900L${down.x + 8} ${down.y - 50}M${down.x + 8} ${down.y - 50}L${down.x + 44} ${down.y + 10}`, IRON, 6),
    line(`M${down.x + 4} ${down.y + 6}H${down.x + down.w}`, RIM, 2.5, { opacity: 0.65 }),
    // Lamps and drips.
    hangingLamp(500, 40, 236, 'adva-wg-lamp'),
    hangingLamp(860, -10, 236, 'adva-wg-lamp'),
    hangingLamp(1200, 40, 236, 'adva-wg-lamp'),
    drips([[420, 210, 820], [760, 200, 860], [1110, 210, 830], [1236, 200, 880]], 2207),
    path(pebbles(300, 1300, 720, 900, 26, 2208, 5), '#5d616a')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Gauge room

/** Small brass-plate signs for what a gauge measures: a book (reading room), steps (stair shaft), a basin (sump). */
export function gaugeSign(kind: 'room' | 'stair' | 'sump', x: number, y: number): string {
  if (kind === 'room') return `M${x - 16} ${y - 8}q8 -4 16 0q8 -4 16 0v18q-8 -4 -16 0q-8 -4 -16 0ZM${x} ${y - 8}v18`;
  if (kind === 'stair') return `M${x - 18} ${y + 12}h8v-7h8v-7h8v-7h8v-7h4`;
  return `M${x - 18} ${y - 6}q0 16 18 16q18 0 18 -16ZM${x - 22} ${y - 6}h44`;
}

/** A glass gauge column in a brass frame: water up to `level` of `max`, a float on it, scratched marks beside it. */
export function gaugeColumn(cx: number, level: number, max: number, kind: 'room' | 'stair' | 'sump', seed: number): SVGGElement {
  const top = 274;
  const bottom = 646;
  const h = bottom - top;
  const wy = bottom - (h * Math.min(level, max)) / max;
  const fy = Math.max(wy - 9, top + 12);
  const marks = range(max)
    .map((k) => {
      const y = bottom - (h * (k + 1)) / max;
      return seg(cx - 104, y, cx - 56, y + (hash(k, seed) - 0.5) * 3) + range(k + 1).map((j) => seg(cx - 100 + j * 11, y - 22, cx - 97 + j * 11, y - 5)).join('');
    })
    .join('');
  return g(
    {},
    // Scratched marks on the stone beside the glass (dark groove, pale edge).
    line(marks, '#1d2025', 4),
    line(marks, '#cfc8ba', 1.6, { transform: 'translate(1 1)', opacity: 0.8 }),
    // Frame: side rods, clamps, cap and foot.
    ellipse(cx, 702, 96, 8, SHADOW, { opacity: 0.45 }),
    line(seg(cx - 46, 250, cx - 46, 660) + seg(cx + 46, 250, cx + 46, 660), BRASS_DARK, 9),
    line(seg(cx - 48, 252, cx - 48, 656) + seg(cx + 44, 252, cx + 44, 656), BRASS, 3),
    rect(cx - 34, top - 2, 68, h + 4, '#141b22'),
    wy < bottom ? rect(cx - 34, wy, 68, bottom - wy, `url(#adva-wm-water)`) : g({}),
    wy < bottom ? line(`M${cx - 34} ${r1(wy)}q34 6 68 0`, '#9fc3d6', 2.5, { opacity: 0.8 }) : g({}),
    ellipse(cx, fy, 22, 9, '#c79a52', { stroke: '#5c4720', 'stroke-width': 2.5 }),
    line(`M${cx - 18} ${r1(fy - 3)}q18 -6 36 0`, '#f0d48e', 1.5),
    rect(cx - 26, top + 6, 10, h - 12, '#ffffff', { opacity: 0.12, rx: 4 }),
    rect(cx + 18, top + 6, 4, h - 12, '#ffffff', { opacity: 0.08 }),
    rect(cx - 34, top - 2, 68, h + 4, 'none', { stroke: '#7a8b96', 'stroke-width': 2, opacity: 0.6 }),
    path(box(cx - 54, 330, 108, 12) + box(cx - 54, 460, 108, 12) + box(cx - 54, 590, 108, 12), BRASS),
    line(`M${cx - 54} 331h108M${cx - 54} 461h108M${cx - 54} 591h108`, BRASS_LIT, 1.2, { opacity: 0.8 }),
    path(`M${cx - 62} ${top}Q${cx - 62} 222 ${cx} 214Q${cx + 62} 222 ${cx + 62} ${top}Z`, BRASS, { stroke: BRASS_DARK, 'stroke-width': 3 }),
    ellipse(cx, 246, 26, 22, '#e2c27a', { stroke: BRASS_DARK, 'stroke-width': 2.5 }),
    line(gaugeSign(kind, cx, 248), '#3d372f', 3),
    rect(cx - 66, bottom, 132, 20, BRASS, { stroke: BRASS_DARK, 'stroke-width': 3 }),
    rect(cx - 74, 664, 148, 38, '#5a606b'),
    line(`M${cx - 74} 665h148`, WALL_LIT, 1.4, { opacity: 0.6 }),
    line(`M${cx - 60} ${top}Q${cx - 60} 224 ${cx} 216M${cx - 64} ${bottom + 2}h128`, RIM, 2.5, { opacity: 0.85 })
  );
}

export function gauges(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.gauges;
  const floorY = 702;
  const back = s.gallery;
  const col = (k: 'room' | 'stair' | 'sump') => s[k].x + s[k].w / 2;
  const level = (flag: string) => state.flags[flag] ?? 0;

  return g(
    { class: 'adva-gauges' },
    defs(
      linear('adva-wm-vault', [[0, '#101216'], [1, '#2a2e36']]),
      linear('adva-wm-floor', STONE_FLOOR),
      linear('adva-wm-water', [[0, '#3a6478'], [1, '#14262f']]),
      linear('adva-wm-warm', [[0, '#f3b061', 0.28], [1, '#f3b061', 0]]),
      radial('adva-wm-lamp', LAMP_GLOW)
    ),
    rect(0, 0, 1600, 900, VAULT_DARK),
    stoneWall(0, 60, 1600, floorY - 60, 28, 66, 2301),
    vault('adva-wm-vault', 170, 10, [560, 1040], 2302),
    // A manifold pipe low on the wall feeding the three columns.
    rect(0, 690, 1600, 14, '#343941'),
    line('M0 691h1600', IRON_LIT, 1.5, { opacity: 0.5 }),
    path(range(9).map((i) => box(i * 200 + 20, 686, 12, 22)).join(''), '#2b3036'),
    gaugeColumn(col('room'), level('room'), 3, 'room', 2303),
    gaugeColumn(col('stair'), level('stair-water'), 2, 'stair', 2304),
    gaugeColumn(col('sump'), level('sump'), 1, 'sump', 2305),
    // A lectern with the keepers' log between the columns, a bench and a bucket.
    path('M1008 702l20 -160h60l20 160Z', '#4a3626'),
    path('M994 548l130 -30l8 26l-130 30Z', '#5a412e'),
    path('M1006 540l56 -14l4 14l-56 14Z M1066 526l56 -14l4 14l-56 14Z', '#d8ccb0'),
    line('M1008 535l118 -28', '#a08566', 1.5),
    path(box(520, 650, 120, 14) + box(530, 664, 12, 38) + box(618, 664, 12, 38), '#4a3626'),
    line('M520 651h120', '#a08566', 1.5),
    path('M548 650l4 -30h40l4 30Z', '#6a4c33'),
    line('M552 628h40M550 642h44', '#2b2724', 3),
    // Floor and the steps back up to the gallery.
    rect(0, floorY, 1600, 900 - floorY, 'url(#adva-wm-floor)'),
    rect(0, floorY, 1600, 6, '#16181c'),
    line(flagstones(floorY + 6, 800, 420, 2306), '#16181c', 2),
    line(flagstones(floorY + 6, 800, 420, 2306), '#6d727c', 1, { transform: 'translate(0 2)', opacity: 0.3 }),
    path(`M${back.x - 40} 900L${back.x + 20} ${back.y - 40}L${back.x + back.w} ${back.y - 40}L${back.x + back.w + 120} 900Z`, 'url(#adva-wm-warm)'),
    ...range(3).map((i) => {
      const y = 900 - (i + 1) * 54;
      const x1 = back.x + back.w - i * 80;
      return g(
        {},
        path(`M${back.x - 40} ${y}L${x1} ${y}L${x1 + 30} ${y + 22}L${back.x - 40} ${y + 22}Z`, '#8a7f72'),
        rect(back.x - 40, y + 22, x1 - back.x + 70, 32, '#4a4f59'),
        line(grain(back.x - 30, y + 26, x1 - back.x + 50, 26, 2, 2307 + i), '#30343b', 1.2),
        line(`M${back.x - 40} ${y + 22}H${x1 + 30}L${x1} ${y}`, RIM, 2, { opacity: 0.7 })
      );
    }),
    nearArch(back.x + 14),
    // Lamps and drips.
    hangingLamp(580, 20, 150, 'adva-wm-lamp'),
    hangingLamp(1020, 20, 150, 'adva-wm-lamp'),
    drips([[480, 140, 800], [1420, 160, 840], [1000, 160, 870]], 2308),
    path(pebbles(200, 1500, 720, 900, 22, 2309, 5), '#5d616a')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Stair head

export function stair(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.stair;
  const water = state.flags['stair-water'] ?? 0;
  const seep = (state.flags.room ?? 0) > 0;
  const cx = s.shaft.x + s.shaft.w / 2;
  const back = s.hall;
  // Rings down the shaft: t = 0 at the rim, 1 at the floor far below.
  const ring = (t: number) => {
    const u = Math.pow(t, 0.7);
    return { cy: 500 + 76 * u, rx: 270 - 178 * u, ry: 232 - 160 * u };
  };
  const at = (t: number, a: number, f = 1): readonly [number, number] => {
    const r = ring(t);
    return [cx + f * r.rx * Math.cos(a), r.cy + f * r.ry * Math.sin(a)];
  };
  const pt = (p: readonly [number, number]) => `${r1(p[0])} ${r1(p[1])}`;
  const waterT = water >= 2 ? 0.18 : water === 1 ? 0.56 : 2;
  const wr = ring(Math.min(waterT, 1));

  // Shaft walls: darker rings going down, courses and joints.
  const shades = range(9).map((i) => {
    const t = i / 8;
    const r = ring(t);
    const v = Math.round(74 - 64 * Math.pow(t, 0.6));
    return ellipse(cx, r.cy, r.rx, r.ry, `rgb(${v} ${v + 4} ${v + 11})`);
  });
  let courses = '';
  let joints = '';
  for (let i = 1; i < 16; i++) {
    const t = i / 16;
    const r = ring(t);
    courses += ell(cx, r.cy, r.rx, r.ry);
    const t1 = (i + 1) / 16;
    for (let j = 0; j < 14; j++) {
      const a = ((j + (i % 2) * 0.5) / 14) * Math.PI * 2;
      joints += `M${pt(at(t, a))}L${pt(at(t1, a))}`;
    }
  }

  // Spiral treads from the rim down, wall to an open well; deeper treads first, in bands that darken with depth.
  const N = 30;
  const dA = (Math.PI * 2) / 13;
  const a0 = -0.4;
  const inner = 0.5;
  const treads: SVGElement[] = [];
  for (let band = 4; band >= 0; band--) {
    let tops = '';
    let risers = '';
    let noses = '';
    for (let j = N - 1; j >= 0; j--) {
      if (Math.floor((j * 5) / N) !== band) continue;
      const t = (j / N) * 0.94;
      const t1 = ((j + 1) / N) * 0.94;
      if (t >= waterT) continue;
      const a = a0 + j * dA;
      tops += `M${pt(at(t, a))}L${pt(at(t, a + dA))}L${pt(at(t, a + dA, inner))}L${pt(at(t, a, inner))}Z`;
      risers += `M${pt(at(t, a + dA))}L${pt(at(t1, a + dA))}L${pt(at(t1, a + dA, inner))}L${pt(at(t, a + dA, inner))}Z`;
      noses += `M${pt(at(t, a + dA))}L${pt(at(t, a + dA, inner))}`;
    }
    if (!tops) continue;
    const v = Math.round(100 - band * 15);
    const d = Math.round(v * 0.5);
    treads.push(path(tops, `rgb(${v} ${v + 3} ${v + 9})`), path(risers, `rgb(${d} ${d + 2} ${d + 6})`), line(noses, '#c9ced6', 1.5, { opacity: 0.55 - band * 0.09 }));
  }
  // An iron handrail along the inner edge of the first turn.
  const railEnd = Math.min(0.42, waterT - 0.02);
  const railAt = (t: number): readonly [number, number] => at(t, a0 + (t / 0.94) * N * dA, inner);
  const rail = range(40)
    .map((i) => {
      const [x, y] = railAt((i / 39) * railEnd);
      return `${i ? 'L' : 'M'}${r1(x)} ${r1(y - 24)}`;
    })
    .join('');
  const posts = range(7)
    .map((i) => {
      const [x, y] = railAt(((i + 0.3) / 7) * railEnd);
      return seg(x, y, x, y - 24);
    })
    .join('');

  // The bottom: a small floor and the reading room door on the far side.
  const bot = ring(1);
  const doorBase = bot.cy - bot.ry * 0.45;
  const doorD = `M${cx - 30} ${r1(doorBase)}V${r1(doorBase - 44)}Q${cx - 30} ${r1(doorBase - 72)} ${cx} ${r1(doorBase - 72)}Q${cx + 30} ${r1(doorBase - 72)} ${cx + 30} ${r1(doorBase - 44)}V${r1(doorBase)}Z`;

  // The way back: a doorway in the side wall, drawn flat and sheared into perspective.
  const skew = 0.5;
  const wallW = back.x + back.w + 40;
  const bx = back.x + 30;
  const bw = back.w - 50;
  const bTop = back.y - 40;

  return g(
    { class: 'adva-stair' },
    defs(
      linear('adva-ws-floor', [[0, '#3c3f46'], [1, '#2a2d33']]),
      linear('adva-ws-warm', [[0, '#e9b071', 0.55], [1, '#5a3a24', 0.25]]),
      radial('adva-ws-lamp', LAMP_GLOW),
      radial('adva-ws-sheen', [[0, '#8fa6bd', 0.35], [1, '#8fa6bd', 0]]),
      radial('adva-ws-dark', [[0, '#000', 0], [0.6, '#000', 0], [1, '#000', 0.5]])
    ),
    // The chamber at the head of the stair: back wall, floor around the shaft.
    rect(0, 0, 1600, 900, 'url(#adva-ws-floor)'),
    stoneWall(0, 0, 1600, 150, 26, 70, 2401),
    rect(0, 146, 1600, 8, '#1d2025'),
    line(flagstones(154, 800, -300, 2402), '#1d2025', 2),
    line(flagstones(154, 800, -300, 2402), '#7d828c', 1, { transform: 'translate(0 2)', opacity: 0.25 }),
    // A niche with the keepers' mark and an iron ring in the back wall.
    path(archD(1360, 90, 76, 140) + 'Z', '#23262c'),
    line(keepersMark(1405, 100, 18), WALL_LIT, 2.5, { opacity: 0.6 }),
    line(ell(560, 96, 14, 16), IRON, 5),
    // Kerb around the shaft.
    ellipse(cx, 512, 304, 266, SHADOW, { opacity: 0.35 }),
    ellipse(cx, 506, 300, 262, '#5f6571'),
    line(range(28).map((i) => {
      const a = (i / 28) * Math.PI * 2;
      return seg(cx + 272 * Math.cos(a), 500 + 234 * Math.sin(a), cx + 300 * Math.cos(a), 506 + 262 * Math.sin(a));
    }).join(''), WALL_JOINT, 1.6),
    line(`M${cx - 298} 500A298 260 0 0 1 ${cx + 298} 500`, WALL_LIT, 2, { opacity: 0.5 }),
    // Down the shaft.
    ...shades,
    line(courses, '#14161a', 1.4, { opacity: 0.7 }),
    line(joints, '#14161a', 1.2, { opacity: 0.6 }),
    ellipse(cx, bot.cy, bot.rx, bot.ry, '#17191d'),
    line(seg(cx - bot.rx * 0.8, bot.cy + 10, cx + bot.rx * 0.8, bot.cy + 10) + seg(cx - bot.rx * 0.6, bot.cy + 34, cx + bot.rx * 0.6, bot.cy + 34), '#0c0d10', 1.5),
    path(doorD, '#4a3626', { stroke: '#6d737e', 'stroke-width': 5 }),
    line(seg(cx - 10, doorBase - 68, cx - 10, doorBase) + seg(cx + 10, doorBase - 68, cx + 10, doorBase) + `M${cx - 30} ${r1(doorBase - 30)}h60`, '#2a1f17', 2.5),
    ellipse(cx + 18, doorBase - 22, 3, 3, '#a8823b'),
    seep ? path(`M${cx - 34} ${r1(doorBase)}h68q-8 16 -34 20q-26 -4 -34 -20Z`, '#2c4a5a', { opacity: 0.85 }) : g({}),
    seep ? line(`M${cx - 30} ${r1(doorBase + 1)}h60`, '#a9d0e4', 3) : g({}),
    // Standing black water.
    waterT < 1
      ? g(
          {},
          ellipse(cx, wr.cy, wr.rx, wr.ry, BLACK_WATER),
          ellipse(cx + wr.rx * 0.25, wr.cy - wr.ry * 0.2, wr.rx * 0.5, wr.ry * 0.4, 'url(#adva-ws-sheen)'),
          line(ripples(cx - wr.rx * 0.7, cx + wr.rx * 0.7, wr.cy - wr.ry * 0.5, wr.cy + wr.ry * 0.5, 16, 2403), '#8fa6bd', 1.3, { opacity: 0.4 }),
          line(ell(cx, wr.cy, wr.rx - 2, wr.ry - 2), '#8fa6bd', 1.5, { opacity: 0.3 }),
          line(ell(cx - 60, wr.cy + 20, 14, 4) + ell(cx - 60, wr.cy + 20, 30, 8), '#a9b4c4', 1.2, { opacity: 0.5 })
        )
      : g({}),
    ...treads,
    // The landing slab where the stair starts.
    path(`M${pt(at(0, a0 - 0.9))}A270 232 0 0 1 ${pt(at(0, a0))}L${pt(at(0, a0, inner))}A135 116 0 0 0 ${pt(at(0, a0 - 0.9, inner))}Z`, '#6a707b'),
    line(`M${pt(at(0, a0))}L${pt(at(0, a0, inner))}`, '#c9ced6', 1.5, { opacity: 0.6 }),
    line(posts, '#1d2025', 3),
    line(rail, '#1d2025', 4),
    line(rail, IRON_LIT, 1.2, { opacity: 0.6, transform: 'translate(0 -1.5)' }),
    line(`M${cx - 270} 500A270 232 0 0 1 ${cx + 270} 500`, RIM, 2.5, { opacity: 0.65 }),
    // A hoist beside the shaft: post, arm, pulley and a chain down into the dark.
    ellipse(1150, 560, 30, 9, SHADOW, { opacity: 0.4 }),
    rect(1140, 230, 20, 330, '#4a3626'),
    line('M1142 232v326', '#a08566', 1.5),
    rect(900, 222, 260, 18, '#4a3626'),
    line('M900 223h260', '#a08566', 1.5),
    line('M1150 300L1080 232', '#4a3626', 10),
    line(ell(930, 254, 14, 14), IRON, 5),
    line(chainLinks(944, 254, 952, 420, 938, waterT < 1 ? wr.cy - 30 : 600, 26), IRON, 2.4),
    // Way back to the hall.
    g(
      { transform: `matrix(1 ${skew} 0 1 0 0)` },
      rect(0, -40, wallW, 1000, '#3d424b'),
      line(masonry(0, -40, wallW, 1000, 34, 76, 2405), WALL_JOINT, 1.5),
      path(archD(bx - 26, bw + 52, bTop + 100, 720) + 'Z', '#555b66'),
      line(voussoirs(bx + bw / 2, bTop + 100, bw / 2, 26, 9), WALL_JOINT, 1.6),
      path(archD(bx, bw, bTop + 100, 720) + 'Z', 'url(#adva-ws-warm)'),
      path(`M${bx + 30} 720V${bTop + 160}Q${bx + 30} ${bTop + 110} ${bx + bw / 2} ${bTop + 106}Q${bx + bw - 30} ${bTop + 110} ${bx + bw - 30} ${bTop + 160}V720Z`, '#e9b071', { opacity: 0.22 }),
      line(range(5).map((i) => seg(bx + 4, 720 - i * 14, bx + bw - 4, 720 - i * 14)).join(''), '#5a3a24', 2, { opacity: 0.5 }),
      line(archD(bx, bw, bTop + 100, 720), RIM, 2.5, { opacity: 0.7 })
    ),
    line(`M${wallW} 150V900`, WALL_LIT, 2, { opacity: 0.4 }),
    // A lamp on a bracket, buckets and a coil of rope.
    line('M1300 120h-60v34', '#1d2025', 5),
    hangingLamp(1240, 154, 160, 'adva-ws-lamp'),
    path(`M1370 820l6 -50h64l6 50Z M1450 790l5 -40h50l5 40Z`, '#6a4c33'),
    line('M1374 786h68M1372 806h72M1454 760h52M1452 778h56', '#2b2724', 4),
    line(ell(1460, 690, 40, 12) + ell(1460, 688, 28, 8), '#a08560', 4),
    path(`M700 160q-4 8 0 11q4 -3 0 -11ZM880 150q-4 8 0 11q4 -3 0 -11ZM706 330q-3 6 0 8q3 -2 0 -8ZM874 420q-3 6 0 8q3 -2 0 -8Z`, DROP, { opacity: 0.85 }),
    rect(0, 0, 1600, 900, 'url(#adva-ws-dark)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 3: the drowned archive. Shared bits: grey mud over everything the flood left, swollen wood and paper,
// black standing water; the only warm light is the lamp we carry (a glow from the viewer's side).

export const MUD = '#5e5d55';
export const MUD_DARK = '#34332e';
export const MUD_LIT = '#9a968a';
export const PAPER = '#d8ccb0';
export const PULP = '#a9a089';
export const OAK = '#563f2d';
export const OAK_DARK = '#33261b';
export const OAK_LIT = '#9c8162';
export const SILT_WALL = '#464b4d';
export const FADED_INK = '#4a4236';
export const MARK_INK = '#1c2433'; // a card's shelf mark, drawn legibly only once it has been read through the magnifier
export const BLOTTER = '#ead8cf';
export const KEY_IRON = '#8a8478';
export const BARE_SPINE = '#cdbf9c';
export const CLOTH = ['#5a4038', '#434a40', '#6a5a40'] as const;
export const CARRIED_GLOW: readonly Stop[] = [[0, '#ffc77a', 0.3], [0.45, '#ffb35c', 0.1], [1, '#ffb35c', 0]];
export const VIGNETTE: readonly Stop[] = [[0, '#000', 0], [0.62, '#000', 0], [1, '#000', 0.5]];

/** Books on shelves, collected into one path per cloth colour plus their bands. */
interface Books {
  covers: [string, string, string];
  bands: string;
}
export const bookPile = (): Books => ({ covers: ['', '', ''], bands: '' });

/** Swollen books standing on a shelf (base y) from x0 to x1: bulging spines, gaps, now and then one leaning over. */
export function swollenBooks(into: Books, x0: number, x1: number, base: number, minH: number, maxH: number, seed: number): void {
  let x = x0;
  for (let i = 0; x < x1 - 10; i++) {
    const w = 11 + hash(i, seed) * 12;
    const h = minH + hash(i, seed + 1) * (maxH - minH);
    const r = hash(i, seed + 2);
    if (r < 0.09) {
      x += w + 7; // a gap where a volume rotted away
      continue;
    }
    const lean = r > 0.9 ? Math.min(h * 0.45, 22) : 0;
    if (x + w + lean > x1) break;
    const k = Math.floor(hash(i, seed + 3) * 3) as 0 | 1 | 2;
    const bulge = 1.5 + hash(i, seed + 4) * 3;
    into.covers[k] += `M${r1(x)} ${r1(base)}L${r1(x + lean)} ${r1(base - h)}H${r1(x + lean + w)}Q${r1(x + w + lean / 2 + bulge)} ${r1(base - h / 2)} ${r1(x + w)} ${r1(base)}Z`;
    into.bands += seg(x + lean * 0.86 + 1.5, base - h + 9, x + lean * 0.86 + w - 1.5, base - h + 9) + seg(x + 1.5, base - 10, x + w - 1.5, base - 10);
    x += w + 1 + lean;
  }
}

/** The covers and bands of a pile of books as elements (cloth colours dulled by silt). */
export const drawBooks = (b: Books, shift = 0): SVGElement[] => [...b.covers.map((d, i) => path(d, CLOTH[(i + shift) % 3] ?? '#555')), line(b.bands, '#b39a5c', 1.4, { opacity: 0.45 })];

/** Grey mud over a floor band: ridges with a lit crest, standing puddles, scraps of paper pulp and drying cracks. */
export function mudFloor(x0: number, x1: number, y0: number, y1: number, count: number, seed: number, scrap = PULP): SVGGElement {
  let ridges = '';
  let pools = '';
  let scraps = '';
  for (let i = 0; i < count; i++) {
    const v = (i + hash(i, seed)) / count;
    const y = y0 + (y1 - y0) * v;
    const len = 30 + 170 * v * (0.4 + hash(i, seed + 1) * 0.6);
    const x = x0 + (x1 - x0 - len) * hash(i, seed + 2);
    ridges += `M${r1(x)} ${r1(y)}q${r1(len * 0.3)} ${r1(-3 - v * 4)} ${r1(len * 0.55)} -1t${r1(len * 0.45)} 1`;
    if (hash(i, seed + 3) > 0.55) {
      const sx = x0 + (x1 - x0) * hash(i, seed + 5);
      const sy = y0 + (y1 - y0) * hash(i, seed + 6);
      const k = 4 + 12 * ((sy - y0) / (y1 - y0));
      scraps += `M${r1(sx)} ${r1(sy)}l${r1(k)} ${r1(-k * 0.3)}l${r1(k * 0.3)} ${r1(k * 0.5)}l${r1(-k * 0.9)} ${r1(k * 0.25)}Z`;
    }
    if (hash(i, seed + 4) > 0.8) pools += ell(x + len / 2, y + 5, len * 0.42, 3 + v * 7);
  }
  return g(
    {},
    path(pools, '#202427', { opacity: 0.75 }),
    line(ripples(x0, x1, y0 + 10, y1, Math.round(count / 3), seed + 7), '#7d8994', 1, { opacity: 0.18 }),
    line(ridges, MUD_DARK, 2.2, { opacity: 0.7 }),
    line(ridges, MUD_LIT, 1.2, { transform: 'translate(0 -2.5)', opacity: 0.45 }),
    line(cracks(x0, x1, y0 + 20, y1, Math.round(count / 4), seed + 8), MUD_DARK, 1.2, { opacity: 0.6 }),
    path(scraps, scrap, { opacity: 0.7 })
  );
}

/** Weeds of silt hanging from a ledge (dark strands with a pale tip of dried mud). */
export const siltHang = (x0: number, x1: number, y: number, count: number, len: number, seed: number): SVGGElement =>
  g({}, line(weedHang(x0, x1, y, count, len, seed), '#4f5546', 1.4, { opacity: 0.75 }), line(weedHang(x0, x1, y, count, len * 0.4, seed), MUD_LIT, 1.4, { opacity: 0.35 }));

/** A sole print in the mud (ours): an oval and a heel, turned by `a`. */
export const soles = (pts: readonly (readonly [number, number, number])[]): string =>
  pts.map(([x, y, s]) => ell(x, y, 13 * s, 5 * s) + ell(x + 20 * s, y + 1, 7 * s, 4.5 * s)).join('');

/** An iron grille in an arch: a fixed fan above the transom, two leaves below that are shut (meeting in the middle) or folded open against the jambs. */
export function grille(x: number, w: number, spring: number, bottom: number, open: boolean): { fan: string; leaves: string; rails: string } {
  const r = w / 2;
  const cx = x + r;
  const fan = range(7).map((i) => {
    const a = Math.PI * ((i + 1) / 8);
    return seg(cx - 14 * Math.cos(a), spring - 14 * Math.sin(a), cx - (r - 3) * Math.cos(a), spring - (r - 3) * Math.sin(a));
  }).join('') + `M${cx - 16} ${spring}A16 16 0 0 1 ${cx + 16} ${spring}` + `M${x + 2} ${spring}H${x + w - 2}`;
  let leaves = '';
  let rails = '';
  if (open) {
    // Each leaf swung back against its jamb: narrow, bars crowded together.
    for (const side of [0, 1]) {
      const hx = side ? x + w : x;
      const fx = side ? x + w - 34 : x + 34;
      for (let i = 0; i <= 5; i++) {
        const bx = hx + ((fx - hx) * i) / 5;
        leaves += seg(bx, spring + 4 + i * 2, bx, bottom - 4 - i * 2);
      }
      rails += seg(hx, spring + 40, fx, spring + 48) + seg(hx, (spring + bottom) / 2, fx, (spring + bottom) / 2) + seg(hx, bottom - 16, fx, bottom - 24);
    }
  } else {
    for (let bx = x + 12; bx < x + w - 4; bx += 20) leaves += seg(bx, spring + 2, bx, bottom - 2);
    rails = seg(x, spring + 40, x + w, spring + 40) + seg(x, (spring + bottom) / 2 + 20, x + w, (spring + bottom) / 2 + 20) + seg(x, bottom - 16, x + w, bottom - 16) + seg(cx, spring, cx, bottom);
    leaves += range(Math.floor(w / 20)).map((i) => `M${x + 12 + i * 20 - 4} ${spring + 30}l4 -8l4 8`).join('');
  }
  return { fan, leaves, rails };
}

// ---------------------------------------------------------------------------------------------------------
// Reading room

/** A small reading desk further back (silhouette path): slanted top, rail, legs. */
export const backDesk = (x: number, base: number, w: number): string =>
  `M${x} ${base - 52}L${x + 8} ${base - 66}H${x + w - 8}L${x + w} ${base - 52}Z` + box(x, base - 52, w, 9) + box(x + 6, base - 43, 7, 43) + box(x + w - 13, base - 43, 7, 43) + box(x + 13, base - 18, w - 26, 4);

/** A heap of mud on a base line from `from` to `to`: a smooth, irregular crest. */
export function mound(y: number, from: number, to: number, hMin: number, hMax: number, step: number, seed: number): string {
  const n = Math.max(2, Math.round((to - from) / step));
  const dx = (to - from) / n;
  const h = (i: number) => (i === 0 || i === n ? 0 : hMin + hash(i, seed) * (hMax - hMin) * Math.sin((Math.PI * i) / n));
  // Smoothed polyline: each crest point is a control point, the curve runs through the midpoints between them.
  let d = `M${r1(from)} ${r1(y)}`;
  for (let i = 1; i < n; i++) d += `Q${r1(from + dx * i)} ${r1(y - h(i))} ${r1(from + dx * (i + 0.5))} ${r1(y - (h(i) + h(i + 1)) / 2)}`;
  return d + `L${r1(to)} ${r1(y)}Z`;
}

/** A reading desk standing in the mud: legs and pigeonholes, a slanted top with a front rail, mud on it and heaped round its feet. */
export function readingDesk(x0: number, x1: number, back: number, front: number, base: number, seed: number): SVGGElement {
  const w = x1 - x0;
  const k = w / 380;
  const rail = 18 * k;
  const holes = range(5).map((i) => box(x0 + 34 * k + i * 64 * k, front + rail + 6 * k, 52 * k, 30 * k)).join('');
  const heap = (y: number, from: number, to: number, hMin: number, hMax: number, sd: number): string => mound(y, from, to, hMin * k, hMax * k, 50 * k, sd);
  return g(
    {},
    ellipse((x0 + x1) / 2, base, w * 0.6, 14 * k, SHADOW, { opacity: 0.45 }),
    path(box(x0 + 12 * k, front + rail, 16 * k, base - front - rail) + box(x1 - 28 * k, front + rail, 16 * k, base - front - rail) + box(x0 + 28 * k, base - 56 * k, w - 56 * k, 9 * k), '#3f2e21'),
    rect(x0 + 24 * k, front + rail, w - 48 * k, 44 * k, '#2a2019'),
    path(holes, '#14100c'),
    path(heap(front + rail + 36 * k, x0 + 34 * k, x1 - 40 * k, 4, 14, seed), MUD, { opacity: 0.8 }),
    path(`M${x0} ${front}L${x0 + 18 * k} ${back}H${x1 - 18 * k}L${x1} ${front}Z`, '#6b4f38'),
    line(grain(x0 + 20 * k, back + 4 * k, w - 40 * k, front - back - 8 * k, 4, seed + 1), '#4a3626', 1.2),
    rect(x0 - 6 * k, front, w + 12 * k, rail, OAK),
    line(`M${x0 - 6 * k} ${front + rail - 1}h${w + 12 * k}`, OAK_DARK, 2),
    path(heap(front, x0 + 20 * k, x0 + w * 0.45, 8, 30, seed + 2) + heap(front, x1 - w * 0.25, x1 - 10 * k, 6, 20, seed + 3), MUD),
    line(`M${x0 + 34 * k} ${front - 12 * k}q${30 * k} ${-16 * k} ${70 * k} ${-14 * k}`, MUD_LIT, 1.4, { opacity: 0.55 }),
    path(heap(base + 6 * k, x0 - 50 * k, x1 + 50 * k, 20, 70, seed + 4), MUD),
    line(heap(base + 6 * k, x0 - 50 * k, x1 + 50 * k, 20, 70, seed + 4).slice(0, -1), MUD_LIT, 1.4, { opacity: 0.4, transform: 'translate(0 2)' })
  );
}

export function readingRoom(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES['reading-room'];
  const wallY = 700;
  const open = isSet(state, 'stacks-open');
  const magnifier = !has(state, 'magnifier');
  const piers = [334, 972, 1250];

  // Wall bookcases between the piers: swollen books, many shelves half emptied by the water.
  const wallBooks = bookPile();
  [330, 420, 510, 600].forEach((b, i) => {
    swollenBooks(wallBooks, 392, 640, b, 44, 72, 3101 + i * 7);
    swollenBooks(wallBooks, 676, 944, b, 44, 72, 3131 + i * 7);
  });

  // The catalogue cabinet: a tall carcass of small drawers.
  const cab = s.catalogue;
  const cx0 = cab.x + 6;
  const cx1 = cab.x + 216;
  const cTop = cab.y;
  const cBase = cab.y + cab.h - 4;
  const cols = 4;
  const rows = 11;
  const dw = (cx1 - cx0 - 24) / cols;
  const dh = (cBase - 34 - (cTop + 22)) / rows;
  let fronts = '';
  let holes = '';
  let pulls = '';
  let holders = '';
  let out = '';
  let outCards = '';
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const x = cx0 + 12 + i * dw;
      const y = cTop + 22 + j * dh;
      const k = i * rows + j;
      if (k === 14 || k === 31) {
        holes += box(x + 3, y + 3, dw - 6, dh - 6);
        continue;
      }
      if (k === 5 || k === 40) {
        out += box(x - 2, y + 8, dw + 4, dh - 3) + `M${r1(x + 3)} ${r1(y + 8)}l4 -7h${r1(dw - 14)}l4 7Z`;
        outCards += range(4).map((n) => seg(x + 8 + n * 2, y + 1 - n, x + dw - 8 - n * 2, y + 1 - n)).join('');
        continue;
      }
      const warp = (hash(k, 3102) - 0.5) * 3;
      fronts += box(x + 3, y + 3 + warp, dw - 6, dh - 6);
      pulls += ell(x + dw / 2, y + dh * 0.68 + warp, 3, 2.4);
      holders += box(x + dw / 2 - 8, y + 7 + warp, 16, 7);
    }

  // The reading desk with the magnifier (the near one), half buried in mud.
  const d = s.desk;
  const dx0 = d.x - 20;
  const dx1 = d.x + d.w + 20;
  const back = 556;
  const front = 606;
  const base = 772;
  const mx = dx1 - 110;
  const my = front - 22;

  // The narrow cell door, swollen in its frame and standing ajar.
  const c = s.cell;
  const ox0 = c.x + 22;
  const ox1 = c.x + c.w - 22;
  const oTop = c.y + 32;
  const leafX = ox0 + 86;
  const leafD = `M${ox0} ${oTop}L${leafX} ${oTop + 14}Q${leafX + 7} ${(oTop + wallY) / 2} ${leafX} ${wallY - 10}L${ox0} ${wallY}Q${ox0 - 6} ${(oTop + wallY) / 2} ${ox0} ${oTop}Z`;
  const leafSeams = range(3)
    .map((i) => {
      const t = (i + 1) / 4;
      return `M${r1(ox0 + 86 * t)} ${r1(oTop + 14 * t)}Q${r1(ox0 + 86 * t + 5)} ${(oTop + wallY) / 2} ${r1(ox0 + 86 * t)} ${r1(wallY - 10 * t)}`;
    })
    .join('');

  // The iron grille of the stacks.
  const gt = s.gate;
  const gx = gt.x + 22;
  const gw = gt.w - 44;
  const gSpring = 400;
  const gr = grille(gx, gw, gSpring, wallY, open);
  const gcx = gx + gw / 2;
  const behind = bookPile();
  if (open) [470, 548, 626, 700].forEach((b, i) => swollenBooks(behind, gx + 30, gx + gw - 30, b, 34, 54, 3141 + i * 5));

  return g(
    { class: 'adva-reading-room' },
    defs(
      linear('adva-ar-vault', [[0, '#0f1114'], [1, '#272b30']]),
      linear('adva-ar-mud', [[0, '#4b4a44'], [1, '#2c2b27']]),
      linear('adva-ar-stain', [[0, MUD, 0], [0.5, MUD, 0.45], [1, MUD, 0.85]]),
      linear('adva-ar-dark', [[0, '#050607'], [1, '#111315']]),
      linear('adva-ar-shelves', [[0, '#1a1712'], [0.7, '#3a2e22'], [1, '#2a2119']]),
      linear('adva-ar-brass', [[0, '#f0d48e'], [0.5, '#b58c3e'], [1, '#6e5222']]),
      linear('adva-ar-lock', [[0, '#5b6068'], [1, '#262a30']], false),
      radial('adva-ar-lamp', CARRIED_GLOW),
      radial('adva-ar-cellwater', [[0, '#8fa6bd', 0.35], [1, '#8fa6bd', 0]]),
      radial('adva-ar-vignette', VIGNETTE)
    ),
    // Walls and the low vault; the flood stood to the crown, a silt line just under it.
    rect(0, 0, 1600, 900, VAULT_DARK),
    stoneWall(0, 90, 1600, wallY - 90, 30, 70, 3103, SILT_WALL),
    vault('adva-ar-vault', 200, 70, piers.map((x) => x + 18), 3104),
    line('M0 236 Q800 226 1600 236', '#c9c2b0', 1.6, { opacity: 0.22 }),
    rect(0, 560, 1600, wallY - 560, MUD, { opacity: 0.35 }),
    line('M0 560 Q400 554 800 562 T1600 556', MUD_LIT, 1.4, { opacity: 0.35 }),
    path(piers.map((x) => box(x, 180, 36, wallY - 180)).join(''), PIER),
    line(piers.map((x) => range(13).map((i) => seg(x, 200 + i * 40, x + 36, 200 + i * 40)).join('')).join(''), WALL_JOINT, 1.5),
    line(piers.map((x) => seg(x + 1, 180, x + 1, wallY)).join(''), WALL_LIT, 1.4, { opacity: 0.35 }),
    // Wall bookcases: back boards, shelves, swollen books; mud lies on the lower shelves.
    rect(380, 250, 576, wallY - 250, '#1b1916'),
    ...drawBooks(wallBooks),
    path([330, 420, 510, 600].map((b) => box(380, b, 576, 9)).join('') + box(380, 238, 576, 14) + box(372, 250, 14, wallY - 250) + box(651, 250, 14, wallY - 250) + box(950, 250, 14, wallY - 250), OAK),
    line([330, 420, 510, 600].map((b) => seg(380, b + 1, 956, b + 1)).join('') + seg(372, 239, 964, 239), OAK_LIT, 1.3, { opacity: 0.55 }),
    path([420, 510, 600].map((b, i) => `M${410 + i * 170} ${b}q30 -14 60 -6q20 -10 46 6Z`).join('') + `M690 ${wallY}q60 -40 120 -22q40 -16 90 22Z`, MUD),
    rect(380, 470, 576, wallY - 470, 'url(#adva-ar-stain)'),
    siltHang(380, 956, 252, 34, 26, 3105),
    // The far reading desks in a row along the wall.
    ellipse(680, wallY + 18, 400, 14, SHADOW, { opacity: 0.35 }),
    path(backDesk(372, wallY + 16, 150) + backDesk(560, wallY + 16, 150) + backDesk(820, wallY + 16, 140), '#3a2c21'),
    line(seg(380, wallY - 50, 514, wallY - 50) + seg(568, wallY - 50, 702, wallY - 50) + seg(828, wallY - 50, 952, wallY - 50), OAK_LIT, 1.3, { opacity: 0.5 }),
    path(`M372 ${wallY + 18}q40 -26 80 -8q30 -14 70 8Z M820 ${wallY + 18}q40 -22 76 -6q34 -12 64 6Z`, MUD),
    // Floor: mud from wall to wall.
    rect(0, wallY, 1600, 900 - wallY, 'url(#adva-ar-mud)'),
    rect(0, wallY, 1600, 5, '#1c1b18'),
    mudFloor(0, 1600, wallY + 14, 890, 56, 3106),
    path(soles([[300, 892, 1.2], [356, 862, 1.1], [372, 830, 1.05], [420, 808, 1], [430, 786, 0.95], [470, 770, 0.9]]), '#23221e', { opacity: 0.55 }),
    ellipse(820, 760, 820, 300, 'url(#adva-ar-lamp)'),
    // The catalogue cabinet: carcass, side, drawers (two half out, two rotted away), mud up its lower third.
    ellipse((cx0 + cx1) / 2 + 20, cBase + 6, 140, 10, SHADOW, { opacity: 0.45 }),
    path(`M${cx1} ${cTop + 8}L${cx1 + 30} ${cTop - 4}V${cBase - 12}L${cx1} ${cBase}Z`, '#2b2017'),
    path(`M${cx0} ${cTop + 8}L${cx0 + 30} ${cTop - 4}H${cx1 + 30}L${cx1} ${cTop + 8}Z`, '#6a5038'),
    rect(cx0, cTop + 8, cx1 - cx0, cBase - cTop - 8, OAK_DARK),
    rect(cx0 - 6, cTop + 4, cx1 - cx0 + 12, 18, OAK),
    rect(cx0 - 4, cBase - 30, cx1 - cx0 + 8, 30, OAK),
    path(fronts, OAK),
    line(fronts, OAK_LIT, 1, { opacity: 0.35, transform: 'translate(-1 -1)' }),
    path(holes, '#0b0a09'),
    path(holes, PULP, { opacity: 0.35, transform: 'translate(0 7)' }),
    path(out, '#6a5038', { stroke: OAK_DARK, 'stroke-width': 2 }),
    line(outCards, PAPER, 1.6, { opacity: 0.8 }),
    path(holders, '#8f7440'),
    path(pulls, '#8f7440'),
    path(`M${cx0} ${cBase}V${cBase - 200}H${cx1}L${cx1 + 30} ${cBase - 212}V${cBase - 12}L${cx1} ${cBase}Z`, 'url(#adva-ar-stain)'),
    line(range(7).map((i) => seg(cx0 + 14 + i * 30, cBase - 168, cx0 + 16 + i * 30, cBase - 120 + hash(i, 3107) * 40)).join(''), MUD_DARK, 2, { opacity: 0.5 }),
    path(`M${cx0 - 20} ${cBase + 8}q60 -40 130 -20q60 -20 130 22Z`, MUD),
    line(`M${cx0 - 6} ${cTop + 5}H${cx1 + 6}M${cx1} ${cTop + 8}V${cBase}`, RIM, 2.5, { opacity: 0.75 }),
    // The cell door, ajar: dark beyond, a gleam of standing water, the leaf warped.
    rect(c.x, c.y, c.w, wallY - c.y, '#5a606b'),
    line(masonry(c.x, c.y, c.w, wallY - c.y, 34, 46, 3108), WALL_JOINT, 1.4),
    rect(c.x - 8, c.y, c.w + 16, 30, '#666c78'),
    line(`M${c.x - 8} ${c.y + 1}h${c.w + 16}`, WALL_LIT, 1.5, { opacity: 0.6 }),
    rect(ox0, oTop, ox1 - ox0, wallY - oTop, '#07080a'),
    ellipse(ox1 - 20, wallY - 30, 50, 26, 'url(#adva-ar-cellwater)'),
    line(`M${leafX + 8} ${wallY - 26}h30M${leafX + 14} ${wallY - 16}h20`, '#8fa6bd', 1.2, { opacity: 0.5 }),
    path(leafD, '#4a3626'),
    line(leafSeams, '#2a1f17', 2),
    path(`M${ox0} ${oTop + 50}L${leafX} ${oTop + 60}v12L${ox0} ${oTop + 64}Z M${ox0} ${wallY - 80}L${leafX} ${wallY - 82}v12L${ox0} ${wallY - 66}Z`, '#26292e'),
    path(`M${ox0} ${wallY - 120}L${leafX} ${wallY - 112}V${wallY - 10}L${ox0} ${wallY}Z`, MUD, { opacity: 0.55 }),
    ellipse(leafX - 12, (oTop + wallY) / 2 + 10, 4, 5, '#8f7440'),
    path(`M${ox0 - 6} ${wallY + 2}q40 18 120 10q30 -2 50 -12Z`, '#25292b', { opacity: 0.8 }),
    line(`M${ox0} ${wallY}V${oTop}H${ox1}V${wallY}`, RIM, 2.5, { opacity: 0.7 }),
    // The grille of the stacks: shut with a padlock, or folded open onto the shelves behind.
    archRing(gx, gw, gSpring, wallY, 28, 11),
    path(archD(gx, gw, gSpring, wallY) + 'Z', open ? 'url(#adva-ar-shelves)' : 'url(#adva-ar-dark)'),
    open
      ? g(
          {},
          path(box(gx + 22, 400, 10, wallY - 400) + box(gx + gw - 32, 400, 10, wallY - 400) + [470, 548, 626].map((b) => box(gx + 22, b, gw - 44, 6)).join(''), '#3a2c21'),
          ...drawBooks(behind, 1),
          rect(gx + 22, 590, gw - 44, wallY - 590, MUD, { opacity: 0.3 }),
          ellipse(gcx, 520, 80, 120, 'url(#adva-ar-lamp)')
        )
      : line(range(4).map((i) => seg(gx + 24, 470 + i * 70, gx + gw - 24, 470 + i * 70)).join('') + seg(gx + 40, 420, gx + 40, wallY) + seg(gx + gw - 40, 420, gx + gw - 40, wallY), '#1a1c1f', 4),
    line(gr.fan + gr.leaves, '#22262b', 5),
    line(gr.rails, '#22262b', 7),
    line(gr.leaves, IRON_LIT, 1.2, { opacity: 0.45, transform: 'translate(-1.5 0)' }),
    open
      ? g({})
      : g(
          {},
          path(box(gcx - 22, 552, 18, 22) + box(gcx + 4, 552, 18, 22), '#2b3036'),
          line(`M${gcx - 9} 572v-14a9 9 0 0 1 18 0v14`, '#2b3036', 5),
          path(`M${gcx - 16} 570h32v30q0 8 -8 8h-16q-8 0 -8 -8Z`, 'url(#adva-ar-lock)', { stroke: '#15171a', 'stroke-width': 2 }),
          path(`M${gcx} 582a3.5 3.5 0 1 1 0.1 0l2.5 12h-5Z`, '#0b0d12'),
          line(`M${gcx - 14} 574v24`, IRON_LIT, 1.4, { opacity: 0.7 })
        ),
    path(box(gt.x - 4, wallY, gt.w + 8, 16), '#5f6571'),
    path(`M${gt.x - 4} ${wallY + 16}H${gt.x + gt.w + 4}L${gt.x + gt.w + 14} ${wallY + 34}H${gt.x - 14}Z`, '#3d424b'),
    line(`M${gt.x - 4} ${wallY + 1}H${gt.x + gt.w + 4}`, WALL_LIT, 1.5, { opacity: 0.55 }),
    path(`M${gt.x - 30} ${wallY + 40}q90 -30 160 -10q60 -24 140 10Z`, MUD),
    line(archD(gx, gw, gSpring, wallY), RIM, 2.5, { opacity: 0.7 }),
    // The near reading desk: on it a swollen book and the magnifier; two more desks at the edges of the room, nearer still.
    readingDesk(dx0, dx1, back, front, base, 3109),
    path(`M${dx0 + 200} ${front - 4}l6 -36l56 -2l-2 36Z`, '#4f3e30'),
    path(`M${dx0 + 204} ${front - 8}l5 -28l48 -2l-2 28Z`, PULP),
    line(`M${dx0 + 214} ${front - 30}h32M${dx0 + 212} ${front - 22}h32M${dx0 + 211} ${front - 14}h30`, '#7a6e5a', 1.2),
    magnifier
      ? g(
          {},
          ellipse(mx, my + 10, 36, 8, SHADOW, { opacity: 0.35 }),
          line(`M${mx - 28} ${my + 8}L${mx - 74} ${my + 20}`, '#3a2c21', 10),
          line(`M${mx - 30} ${my + 6}L${mx - 72} ${my + 17}`, '#8a6a4a', 3),
          path(ell(mx, my, 32, 14), '#c9d6dc', { opacity: 0.35 }),
          line(ell(mx, my, 32, 14), 'url(#adva-ar-brass)', 5.5),
          line(`M${mx - 16} ${my - 6}q12 -6 26 -4`, '#ffffff', 2, { opacity: 0.7 }),
          line(`M${mx - 32} ${my - 2}a32 14 0 0 1 60 -6`, RIM, 2.5, { opacity: 0.9 })
        )
      : g({}, path(ell(mx, my, 32, 14), '#7d6a52', { opacity: 0.6 }), line(ell(mx, my, 32, 14), MUD_DARK, 2)),
    line(`M${dx0} ${front + 1}L${dx0 + 18} ${back}H${dx1 - 18}L${dx1} ${front + 1}`, RIM, 2.5, { opacity: 0.8 }),
    // A chair half sunk and tilted, books thrown down.
    g(
      { transform: 'rotate(-14 1130 800)' },
      path('M1094 672l9 -2l6 100l-9 0Z' + box(1100, 770, 8, 44) + box(1160, 770, 8, 44) + box(1106, 794, 56, 6), '#3f2e21'),
      path('M1092 760h84v12h-84Z M1097 690l9 -1l1 14l-9 1Z M1099 720l9 -1l1 14l-9 1Z', '#4f3a2a'),
      line('M1093 761h82M1095 673l8 -2', OAK_LIT, 1.3, { opacity: 0.5 })
    ),
    path('M1060 830q40 -40 90 -30q40 -14 80 30Z', MUD),
    path('M1220 860l46 -14l8 18l-46 14Z M640 880l40 -6l2 16l-40 6Z M180 600l40 -10l4 12l-40 10Z', '#5a4038'),
    path('M1228 856l40 -12l2 4l-40 12Z', PULP, { opacity: 0.7 }),
    readingDesk(-80, 250, 792, 836, 940, 3112),
    readingDesk(1330, 1680, 806, 852, 960, 3113),
    drips([[560, 110, 780], [1110, 150, 800], [260, 170, 840], [1460, 160, 860]], 3110),
    rect(0, 0, 1600, 900, 'url(#adva-ar-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// The archivist's cell

export function cell(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.cell;
  const wallY = 620;
  const keysHere = !has(state, 'stacks-key') && !isSet(state, 'stacks-open');
  const blotterHere = !has(state, 'blotter');
  const skew = 0.5;
  const sideX = 1320; // where the right-hand wall meets the back wall
  const sideY = (x: number) => wallY + skew * (x - sideX);

  // The ring of keys on its hook, high above the water.
  const k = s.keys;
  const hx = k.x + 100;
  const hy = k.y + 22;
  const rcx = hx - 6;
  const rcy = hy + 40;
  let keyShafts = '';
  let keyBits = '';
  let keyBows = '';
  range(5).forEach((i) => {
    const a = -0.55 + i * 0.27;
    const len = 70 + hash(i, 3201) * 26;
    const sx = Math.sin(a);
    const cy = Math.cos(a);
    const [x0, y0] = [rcx + 22 * sx, rcy + 22 * cy];
    const [x1, y1] = [x0 + len * sx, y0 + len * cy];
    keyBows += ell(x0 + 8 * sx, y0 + 8 * cy, 8, 8);
    keyShafts += seg(x0 + 15 * sx, y0 + 15 * cy, x1, y1);
    const nx = cy;
    const ny = -sx;
    const bw = 10 + hash(i, 3202) * 6;
    keyBits += `M${r1(x1)} ${r1(y1)}L${r1(x1 + nx * bw)} ${r1(y1 + ny * bw)}L${r1(x1 + nx * bw - sx * 14)} ${r1(y1 + ny * bw - cy * 14)}L${r1(x1 + nx * bw * 0.5 - sx * 10)} ${r1(y1 + ny * bw * 0.5 - cy * 10)}L${r1(x1 - sx * 16)} ${r1(y1 - cy * 16)}Z`;
  });

  // The chest: an open lid leaning back, the oilcloth lining, blotting paper inside until it is taken.
  const ch = s.chest;
  const bx0 = ch.x + 10;
  const bx1 = ch.x + ch.w - 10;
  const lip = 616;
  const rimBack = 586;
  const cBase = 712;
  const bands = boards(bx0, lip, bx1 - bx0, cBase - lip, 32, 3203, false);

  // The door back to the reading room, in the right-hand wall (drawn flat and sheared into perspective).
  const dr = s.door;
  const ox = dr.x + 30;
  const ow = dr.w - 60;
  const oTop = wallY - 330;

  // Black water over the sunk half of the floor.
  const waterD = `M600 ${wallY}H${sideX}L1600 ${sideY(1600)}V900H470Q500 820 536 740Q566 680 600 ${wallY}Z`;

  return g(
    { class: 'adva-cell' },
    defs(
      linear('adva-ac-vault', [[0, '#0f1114'], [1, '#272b30']]),
      linear('adva-ac-floor', [[0, '#3c3024'], [1, '#221a13']]),
      linear('adva-ac-water', [[0, '#0b0e12'], [1, BLACK_WATER]]),
      linear('adva-ac-beyond', [[0, '#1d1e20'], [0.6, '#3d3a33'], [1, '#585143']]),
      linear('adva-ac-stain', [[0, MUD, 0], [0.5, MUD, 0.4], [1, MUD, 0.8]]),
      linear('adva-ac-oilcloth', [[0, '#3f4a38'], [1, '#262d22']]),
      radial('adva-ac-lamp', CARRIED_GLOW),
      radial('adva-ac-sheen', [[0, '#8fa6bd', 0.4], [1, '#8fa6bd', 0]]),
      linear('adva-ac-reflect', [[0, SILT_WALL, 0.45], [1, SILT_WALL, 0]]),
      radial('adva-ac-vignette', VIGNETTE)
    ),
    // Back wall and a low vault, the flood line close under it; the wall has settled and cracked with the floor.
    rect(0, 0, 1600, 900, VAULT_DARK),
    stoneWall(0, 70, sideX, wallY - 70, 28, 62, 3204, SILT_WALL),
    vault('adva-ac-vault', 130, 30, [], 3205),
    line('M0 164 Q660 156 1320 166', '#c9c2b0', 1.6, { opacity: 0.22 }),
    line(cracks(820, 1260, 240, 560, 5, 3206), '#1d2025', 2),
    rect(0, 470, sideX, wallY - 470, 'url(#adva-ac-stain)'),
    // A shelf with jars and candle stubs, a framed print gone to pulp.
    rect(960, 330, 260, 12, OAK),
    line('M960 331h260', OAK_LIT, 1.3, { opacity: 0.55 }),
    path('M972 342l0 22l18 -22Z M1200 342l18 0l0 22Z', OAK_DARK),
    path('M984 330v-34q0 -8 8 -8h12q8 0 8 8v34Z M1030 330v-22h22v22Z M1070 330l4 -46h26l4 46Z M1140 330v-16h8v16Z M1160 330v-10h8v10Z', '#4f5a5e'),
    path('M988 300h20v6h-20Z M1074 296h26v6h-26Z', '#6e7c80', { opacity: 0.7 }),
    path('M1142 314h6v-6h-6Z M1162 320h6v-4h-6Z', PAPER),
    rect(520, 300, 120, 150, OAK_DARK),
    rect(530, 310, 100, 130, PULP),
    path('M540 360q30 -40 60 -10q20 20 20 60h-80Z', '#8a8270', { opacity: 0.6 }),
    // The floor: boards on the dry side, broken off where it sank; black water over the rest.
    rect(0, wallY, 1600, 900 - wallY, 'url(#adva-ac-floor)'),
    rect(0, wallY, sideX, 5, '#1c1712'),
    line(range(12).map((i) => {
      const xb = -400 + i * 90;
      return seg(300 + (xb - 300) * 0.4, wallY, xb, 900);
    }).join(''), '#1a130e', 2.5),
    mudFloor(0, 600, wallY + 12, 890, 22, 3207),
    path(waterD, 'url(#adva-ac-water)'),
    path('M600 621l-30 50l14 4l26 -48Z M548 700l-46 40l10 8l44 -40Z M520 790l-60 34l6 10l60 -34Z', '#3a2c21'),
    line('M600 621l-30 50M548 700l-46 40M520 790l-60 34', OAK_LIT, 1.3, { opacity: 0.5 }),
    path(`M600 ${wallY}H${sideX}L1400 ${wallY + 40}V${wallY + 90}H566Z`, 'url(#adva-ac-reflect)'),
    line(range(9).map((i) => seg(620 + hash(i, 3212) * 640, wallY + 8 + i * 9, 680 + hash(i, 3212) * 640 + hash(i, 3213) * 90, wallY + 8 + i * 9)).join(''), '#9aa0ab', 1.4, { opacity: 0.3 }),
    ellipse(940, 760, 380, 100, 'url(#adva-ac-sheen)'),
    line(ripples(640, 1500, 650, 890, 26, 3208), '#8fa6bd', 1.3, { opacity: 0.35 }),
    line(`M600 ${wallY}H${sideX}`, '#8fa6bd', 1.4, { opacity: 0.45 }),
    // Things the water took: a stool on its side, papers afloat.
    path('M1040 792l70 -10l4 14l-70 10Z M1056 790l-18 -46l10 -4l18 46Z M1096 784l8 -48l10 2l-8 48Z', '#3f2e21'),
    // The archivist's writing table, sunk to its knees and leaning; a candlestick still on it.
    path('M1090 604l8 60h10l-6 -58Z M1226 590l4 66h10l-4 -66Z M1150 600l2 40h8l-2 -40Z', '#33261b'),
    path('M1070 600l170 -18l4 14l-170 18Z', OAK),
    line('M1070 601l170 -18', OAK_LIT, 1.4, { opacity: 0.6 }),
    path('M1186 588l-2 -10h14l-2 10Z M1189 578v-30h8v30Z', '#8f7440'),
    path('M1188 548h10v-10h-10Z', PAPER),
    line('M1092 678h22M1226 670h20M1148 652h16', '#8fa6bd', 1.2, { opacity: 0.5 }),
    path('M820 700l40 -6l6 10l-40 6Z M900 820l50 -4l2 12l-50 4Z M1180 690l34 -6l4 8l-34 6Z', PULP, { opacity: 0.55 }),
    line(ell(760, 820, 14, 3) + ell(760, 820, 30, 7) + ell(1200, 760, 10, 2.5) + ell(1200, 760, 24, 6), '#a9b4c4', 1.2, { opacity: 0.5 }),
    path('M760 300q-4 8 0 11q4 -3 0 -11ZM760 640q-3 6 0 8q3 -2 0 -8ZM1200 240q-4 8 0 11q4 -3 0 -11Z', DROP, { opacity: 0.85 }),
    // The cot against the back wall: headboard, sagging straw mattress, a blanket half on the floor.
    ellipse(120, wallY + 40, 210, 10, SHADOW, { opacity: 0.4 }),
    path(box(-20, 586, 300, 14) + box(266, 470, 16, 180) + box(10, 600, 12, 50), '#3f2e21'),
    path(`M-20 584Q120 600 266 584V560Q120 574 -20 556Z`, '#8c826e'),
    path(ell(214, 552, 42, 14), '#b6ad98'),
    path(`M-20 572Q60 584 150 570L166 640Q146 660 126 640Q106 660 86 642L70 600Q30 596 -20 586Z`, '#4f5a52'),
    line(`M-10 584Q60 594 146 582M98 610l20 34`, '#6a7a70', 2),
    line(`M266 471h16M-20 585Q120 601 266 585`, OAK_LIT, 1.4, { opacity: 0.5 }),
    // The chest.
    ellipse((bx0 + bx1) / 2, cBase + 4, (bx1 - bx0) / 2 + 30, 10, SHADOW, { opacity: 0.5 }),
    path(`M${bx0 + 12} ${rimBack}L${bx0 - 2} ${rimBack - 92}H${bx1 + 2}L${bx1 - 12} ${rimBack}Z`, OAK_DARK),
    path(`M${bx0 + 26} ${rimBack - 6}L${bx0 + 14} ${rimBack - 80}H${bx1 - 14}L${bx1 - 26} ${rimBack - 6}Z`, 'url(#adva-ac-oilcloth)'),
    line(`M${bx0 + 40} ${rimBack - 70}q50 24 34 60M${bx1 - 60} ${rimBack - 74}q-26 30 -8 66`, '#5a6a52', 1.5, { opacity: 0.7 }),
    path(`M${bx0 + 24} ${rimBack}L${bx0 + 16} ${rimBack - 92}h16l6 92Z M${bx1 - 40} ${rimBack}l6 -92h16l-8 92Z`, '#2b2724'),
    line(`M${bx0 - 2} ${rimBack - 91}H${bx1 + 2}`, OAK_LIT, 1.5, { opacity: 0.6 }),
    path(`M${bx0 + 2} ${lip}L${bx0 + 12} ${rimBack}H${bx1 - 12}L${bx1 - 2} ${lip}Z`, '#262d22'),
    blotterHere
      ? g(
          {},
          path(`M${bx0 + 30} ${lip - 6}L${bx0 + 38} ${rimBack + 6}H${bx1 - 38}L${bx1 - 30} ${lip - 6}Z`, BLOTTER),
          path(`M${bx0 + 30} ${lip - 6}H${bx1 - 30}V${lip}H${bx0 + 30}Z`, '#cbb6ad'),
          line(range(3).map((i) => `M${bx0 + 32} ${lip - 4 + i * 2}H${bx1 - 32}`).join(''), '#a8938a', 0.8),
          line(`M${bx0 + 38} ${rimBack + 7}H${bx1 - 38}`, RIM, 2, { opacity: 0.8 })
        )
      : line(`M${bx0 + 40} ${lip - 6}q40 -10 80 -2t90 -4M${bx0 + 60} ${rimBack + 10}q50 8 120 0`, '#5a6a52', 1.5, { opacity: 0.7 }),
    path(`M${bx0 + 6} ${lip}q30 6 60 0l-4 22q-26 6 -50 -2Z M${bx1 - 70} ${lip}q30 6 62 0l-2 18q-30 6 -56 -2Z`, '#3f4a38'),
    rect(bx0, lip, bx1 - bx0, cBase - lip, OAK),
    line(bands.seams, OAK_DARK, 2),
    line(bands.grain, '#47342a', 1.2),
    path(box(bx0 + 30, lip, 16, cBase - lip) + box(bx1 - 46, lip, 16, cBase - lip), '#2b2724'),
    path(range(4).map((i) => ell(bx0 + 38, lip + 14 + i * 26, 2, 2) + ell(bx1 - 38, lip + 14 + i * 26, 2, 2)).join(''), '#8d8f93'),
    path(`M${(bx0 + bx1) / 2 - 16} ${lip + 6}h32v34h-32Z`, '#3a3f46'),
    path(`M${(bx0 + bx1) / 2} ${lip + 18}a3 3 0 1 1 0.1 0l2 10h-4.2Z`, '#0b0d12'),
    path(mound(cBase + 8, bx0 - 30, bx1 + 30, 6, 22, 40, 3209), MUD),
    line(`M${bx0 + 2} ${lip + 1}L${bx0 + 12} ${rimBack}H${bx1 - 12}L${bx1 - 2} ${lip + 1}Z`, RIM, 2.5, { opacity: 0.8 }),
    // The keys on their hook above the water (only the hook once they are fished out).
    path(`M${hx - 12} ${hy - 22}h24v16h-24Z`, '#2b3036'),
    line(`M${hx} ${hy - 8}v14q0 12 -10 12`, IRON, 5),
    keysHere
      ? g(
          {},
          line(keyShafts, SHADOW, 5, { opacity: 0.4, transform: 'translate(8 10)' }),
          line(ell(rcx, rcy, 22, 22), KEY_IRON, 4),
          line(keyBows, KEY_IRON, 4),
          line(keyShafts, KEY_IRON, 4.5),
          path(keyBits, KEY_IRON),
          line(`M${rcx - 20} ${rcy - 6}a22 22 0 0 1 36 -14`, RIM, 2.5, { opacity: 0.9 }),
          line(keyShafts, '#e8dfcc', 1, { opacity: 0.5, transform: 'translate(-1.5 0)' }),
          line(`M${rcx - 40} ${wallY + 70}h80M${rcx - 24} ${wallY + 84}h52M${rcx - 10} ${wallY + 98}h24`, KEY_IRON, 2, { opacity: 0.35 })
        )
      : path(ell(rcx, rcy + 40, 34, 50), '#2b2f33', { opacity: 0.35 }),
    // The right-hand wall with the door back to the reading room, and stepping stones to it through the water.
    g(
      { transform: `matrix(1 ${skew} 0 1 0 ${-skew * sideX})` },
      rect(sideX, -500, 360, wallY + 500, '#40454c'),
      line(masonry(sideX, -500, 360, wallY + 500, 32, 70, 3210), WALL_JOINT, 1.5),
      rect(sideX, 460, 360, wallY - 460, 'url(#adva-ac-stain)'),
      path(box(ox - 22, oTop - 24, ow + 44, wallY - oTop + 24), '#5a606b'),
      line(masonry(ox - 22, oTop - 24, ow + 44, wallY - oTop + 24, 36, 40, 3211), WALL_JOINT, 1.4),
      rect(ox, oTop, ow, wallY - oTop, 'url(#adva-ac-beyond)'),
      path(box(ox, oTop, 26, wallY - oTop), '#4a3626'),
      line(`M${ox + 9} ${oTop}V${wallY}M${ox + 18} ${oTop}V${wallY}`, '#2a1f17', 1.5),
      path(`M${ox + 30} ${wallY}h${ow - 40}l-10 -40h${-ow + 60}Z`, '#5a5246', { opacity: 0.5 }),
      line(`M${ox} ${wallY}V${oTop}H${ox + ow}V${wallY}`, RIM, 2.5, { opacity: 0.7 })
    ),
    line(`M${sideX} 0V${wallY}`, WALL_LIT, 2, { opacity: 0.35 }),
    path(ell(1250, 864, 72, 24) + ell(1340, 794, 58, 18) + ell(1420, 748, 46, 14), '#2e3237'),
    path(ell(1250, 856, 68, 18) + ell(1340, 788, 54, 13) + ell(1420, 743, 42, 10), '#5f6571'),
    line(`M1182 856a70 20 0 0 1 136 -6M1286 786a56 15 0 0 1 108 -4M1378 742a44 12 0 0 1 84 -3`, WALL_LIT, 1.5, { opacity: 0.55 }),
    ellipse(640, 760, 700, 380, 'url(#adva-ac-lamp)'),
    rect(0, 0, 1600, 900, 'url(#adva-ac-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// The catalogue (close view of the cabinet)

type CardId = 'sluice' | 'town' | 'scratched';

/** A card's head pictogram (a sluice gate or the town hall), centred on (0, 0). */
export function cardHead(kind: 'gate' | 'hall'): { fill: string; strokes: string } {
  if (kind === 'gate')
    return {
      fill: box(-17, -8, 34, 14) + ell(0, -27, 6, 6),
      strokes: 'M-22 16V-17M22 16V-17M-28 -17H28M0 -17V-21M-34 20q6 -5 11 0t11 0t11 0t11 0t11 0t11 0'
    };
  return {
    fill: 'M-30 -6L0 -24L30 -6Z' + box(-7, -38, 14, 14) + 'M-34 16H34V21H-34Z',
    strokes: 'M-26 -4V14M-13 -4V14M0 -4V14M13 -4V14M26 -4V14M-28 -5H28M0 -38V-46'
  };
}

/** One open drawer of the catalogue with its card standing up in it. */
export function catalogueCard(id: CardId, cx: number, known: boolean, seed: number): SVGGElement {
  const top = 248;
  const front = 440;
  const head = cardHead(id === 'town' ? 'hall' : 'gate');
  const lines = range(4)
    .map((i) => {
      const y = 334 + i * 11;
      let d = '';
      for (let x = cx - 70; x < cx + 66 - (i === 3 ? 50 : 0); ) {
        const w = 10 + hash(i * 17 + x, seed) * 26;
        const end = Math.min(x + w, cx + 70);
        if (end > x + 4) d += seg(x, y, end, y);
        x += w + 6;
      }
      return d;
    })
    .join('');
  const foxing = range(7).map((i) => ell(cx - 80 + hash(i, seed + 1) * 160, top + 10 + hash(i, seed + 2) * 170, 4 + hash(i, seed + 3) * 10, 3 + hash(i, seed + 4) * 7)).join('');
  // The shelf mark at the card's foot: a creature and notches once read, a smudge before; the third card is scraped bare.
  let foot: SVGElement;
  if (id === 'scratched') {
    const gouges = range(16)
      .map((i) => {
        const x = cx - 66 + hash(i, seed + 5) * 120;
        const y = 390 + hash(i, seed + 6) * 40;
        return `M${r1(x)} ${r1(y)}l${r1(10 + hash(i, seed + 7) * 16)} ${r1(-4 + hash(i, seed + 8) * 8)}`;
      })
      .join('');
    foot = g(
      {},
      path(`M${cx - 74} 386q20 -6 50 -2q40 -6 94 2l2 48q-40 6 -82 2q-40 4 -64 -2Z`, '#e9e0c9'),
      line(gouges, '#8c7f66', known ? 2 : 1.4, { opacity: known ? 0.9 : 0.6 }),
      line(range(10).map((i) => `M${r1(cx - 70 + i * 14)} 390l${r1(4 + hash(i, seed + 9) * 6)} 42`).join(''), '#b8aa8c', 1, { opacity: 0.6 })
    );
  } else if (known) {
    const notches = id === 'sluice' ? 3 : 4;
    foot = g(
      {},
      creature(id === 'sluice' ? 'heron' : 'fish', cx - 34, id === 'sluice' ? 414 : 412, 0.85, MARK_INK),
      line(range(notches).map((i) => seg(cx + 12 + i * 14, 392, cx + 15 + i * 14, 430)).join(''), MARK_INK, 4)
    );
  } else {
    foot = path(ell(cx - 30, 412, 24, 14) + ell(cx + 32, 410, 28, 16), '#9c8f74', { opacity: 0.3 });
  }
  return g(
    {},
    // The slot the drawer came out of, the drawer's inside running back into it.
    path(box(cx - 90, 288, 180, 96), '#070605'),
    path(`M${cx - 88} 300H${cx + 88}L${cx + 104} ${front}H${cx - 104}Z`, OAK_DARK),
    line(`M${cx - 88} 300L${cx - 104} ${front}M${cx + 88} 300L${cx + 104} ${front}`, '#1f170f', 3),
    // Cards behind ours, just their tops.
    path(range(3).map((i) => box(cx - 84 + i * 3, 290 + i * 9, 168 - i * 6, 8)).join(''), '#b4a888'),
    // The card.
    path(`M${cx - 88} ${front}V${top + 4}Q${cx - 88} ${top} ${cx - 84} ${top}H${cx + 82}l6 6V${front}Z`, PAPER),
    path(foxing, '#b89a68', { opacity: 0.22 }),
    path(head.fill, FADED_INK, { transform: `translate(${cx} 290) scale(0.9)`, opacity: known ? 0.85 : 0.55 }),
    line(head.strokes, FADED_INK, 3, { transform: `translate(${cx} 290) scale(0.9)`, opacity: known ? 0.85 : 0.55 }),
    line(seg(cx - 76, 322, cx + 76, 322), '#8a6a5a', 1.4, { opacity: 0.6 }),
    line(lines, FADED_INK, 2, { opacity: known ? 0.6 : 0.14 }),
    foot,
    line(`M${cx - 88} ${front}V${top + 4}Q${cx - 88} ${top} ${cx - 84} ${top}H${cx + 82}l6 6`, RIM, 2.5, { opacity: 0.85 }),
    // The drawer front, pulled out towards us.
    ellipse(cx, front + 92, 120, 10, SHADOW, { opacity: 0.5 }),
    rect(cx - 108, front, 216, 84, OAK, { stroke: OAK_DARK, 'stroke-width': 3 }),
    path(box(cx - 32, front + 14, 64, 26), '#8f7440'),
    path(box(cx - 26, front + 18, 52, 18), '#b9ab8a'),
    line(`M${cx - 14} ${front + 62}a14 10 0 0 0 28 0`, '#8f7440', 4),
    line(`M${cx - 106} ${front + 2}H${cx + 106}`, OAK_LIT, 1.5, { opacity: 0.7 })
  );
}

export function catalogue(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.catalogue;
  const knows = (clue: string) => state.clues.includes(clue);
  const colW = 195;
  const rowH = 110;
  const left = 118;
  const topY = 60;
  const cardCols = [s.sluice, s.town, s.scratched].map((c) => Math.round((c.x + c.w / 2 - left) / colW - 0.5));

  // The drawer fronts: rotted shut, swollen, stained; a few gone; mud thicker towards the floor.
  let fronts = '';
  let stained = '';
  let muddy = '';
  let holes = '';
  let holders = '';
  let labels = '';
  let pulls = '';
  let splits = '';
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 6; j++) {
      if (j === 2 && cardCols.includes(i)) continue;
      const x = left + i * colW;
      const y = topY + j * rowH;
      const n = i * 6 + j;
      if (n === 9 || n === 40) {
        holes += box(x + 10, y + 10, colW - 20, rowH - 20);
        continue;
      }
      const warp = (hash(n, 3301) - 0.5) * 6;
      const d = box(x + 9, y + 9 + warp, colW - 18, rowH - 18);
      if (j >= 4) muddy += d;
      else if (hash(n, 3302) > 0.6) stained += d;
      else fronts += d;
      holders += box(x + colW / 2 - 32, y + 22 + warp, 64, 26);
      labels += box(x + colW / 2 - 26, y + 26 + warp, 52, 18);
      pulls += `M${x + colW / 2 - 14} ${r1(y + 70 + warp)}a14 10 0 0 0 28 0`;
      if (hash(n, 3303) > 0.55) splits += `M${r1(x + 20 + hash(n, 3304) * 120)} ${r1(y + 12 + warp)}l${r1(6 - hash(n, 3305) * 12)} ${r1(30 + hash(n, 3306) * 40)}l${r1(4 - hash(n, 3307) * 8)} ${r1(20 + hash(n, 3308) * 10)}`;
    }

  const b = s.back;

  return g(
    { class: 'adva-catalogue' },
    defs(
      linear('adva-ak-carcass', [[0, '#2e231a'], [1, '#1f1812']]),
      linear('adva-ak-mud', [[0, MUD, 0], [0.55, MUD, 0.55], [1, MUD, 0.9]]),
      linear('adva-ak-floor', [[0, '#3d3c37'], [1, '#26251f']]),
      radial('adva-ak-lamp', CARRIED_GLOW),
      radial('adva-ak-vignette', VIGNETTE)
    ),
    rect(0, 0, 1600, 900, VAULT_DARK),
    // Behind on the left: the reading room in the dark.
    stoneWall(0, 0, left, 760, 30, 60, 3309, '#33373b'),
    // The cabinet: carcass, cornice, its side towards the room, plinth.
    path(`M${left} 40L${left - 46} 60V770L${left} 760Z`, '#241b14'),
    rect(left, 40, 1600 - left, 720, 'url(#adva-ak-carcass)'),
    rect(left - 10, 14, 1610 - left, 34, OAK),
    line(`M${left - 10} 15H1600M${left - 10} 46H1600`, OAK_LIT, 1.4, { opacity: 0.55 }),
    line(range(9).map((i) => seg(left + i * colW, 48, left + i * colW, 720)).join('') + range(7).map((j) => seg(left, topY + j * rowH, 1600, topY + j * rowH)).join(''), '#15100b', 4),
    path(fronts, OAK),
    path(stained, '#4b3727'),
    path(muddy, '#4f4537'),
    line(fronts + stained, OAK_LIT, 1.4, { opacity: 0.35, transform: 'translate(-1.5 -1.5)' }),
    line(fronts + stained + muddy, '#1b140e', 1.4, { opacity: 0.6, transform: 'translate(1.5 1.5)' }),
    path(holes, '#070605'),
    path(holes, PULP, { opacity: 0.35, transform: 'translate(0 40) scale(1 0.5)' }),
    path(holders, '#7c6436'),
    path(labels, '#8f8670'),
    line(pulls, '#7c6436', 4),
    line(splits, '#1b140e', 2),
    rect(left, 470, 1600 - left, 290, 'url(#adva-ak-mud)'),
    path([500, 610, 720].map((y, i) => mound(y, left, 1600, 2, 9 + i * 4, 60, 3315 + i)).join(''), MUD),
    line(range(14).map((i) => seg(left + 40 + hash(i, 3318) * 1400, 470 + hash(i, 3319) * 60, left + 42 + hash(i, 3318) * 1400, 540 + hash(i, 3320) * 160)).join(''), MUD_DARK, 2.5, { opacity: 0.45 }),
    siltHang(left, 1600, 48, 70, 22, 3310),
    rect(left - 4, 720, 1604 - left, 40, OAK_DARK),
    line(`M${left - 4} 721H1600`, OAK_LIT, 1.2, { opacity: 0.4 }),
    // The three drawers that still open, each with its card.
    catalogueCard('sluice', s.sluice.x + s.sluice.w / 2, knows('card-sluice'), 3311),
    catalogueCard('town', s.town.x + s.town.w / 2, knows('card-town'), 3321),
    catalogueCard('scratched', s.scratched.x + s.scratched.w / 2, knows('card-scratched'), 3331),
    // The floor, our tracks in the mud leading back into the room, the corner of a reading desk behind us.
    rect(0, 760, 1600, 140, 'url(#adva-ak-floor)'),
    mudFloor(0, 1600, 772, 892, 30, 3312),
    path(mound(770, -40, 1640, 4, 20, 90, 3313), MUD),
    path(soles([[560, 806, 1], [500, 836, 1.05], [440, 810, 1.05], [380, 846, 1.1], [330, 818, 1.1]]), '#1a1915', { opacity: 0.75 }),
    path(`M${b.x - 60} ${b.y + 130}L${b.x + 230} ${b.y + 70}L${b.x + 300} ${b.y + 110}L${b.x - 60} ${b.y + 200}Z`, '#6b4f38'),
    path(`M${b.x - 60} ${b.y + 200}L${b.x + 300} ${b.y + 110}V${b.y + 130}L${b.x - 60} ${b.y + 222}Z M${b.x + 250} ${b.y + 124}h18v80h-18Z`, OAK_DARK),
    path(`M${b.x + 70} ${b.y + 120}l70 -20l10 18l-70 20Z`, '#5a4038'),
    path(`M${b.x + 76} ${b.y + 118}l60 -16l4 6l-60 16Z`, PULP),
    path(mound(b.y + 118, b.x + 20, b.x + 200, 6, 20, 30, 3314), MUD, { transform: 'rotate(-10 140 810)' }),
    line(`M${b.x - 60} ${b.y + 130}L${b.x + 230} ${b.y + 70}L${b.x + 300} ${b.y + 110}`, RIM, 2.5, { opacity: 0.8 }),
    ellipse(800, 420, 900, 520, 'url(#adva-ak-lamp)'),
    rect(0, 0, 1600, 900, 'url(#adva-ak-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// The stacks

/** Shelf boards of a stacks case (top to bottom), the base each row of books stands on. */
export const STACK_SHELVES = [332, 424, 516, 608, 700] as const;

/** A tall book case: crown with a brass plaque and its creature, uprights notched 1–5 by the shelves, swollen books. */
export function bookCase(kind: Creature, x0: number, x1: number, seed: number, ledger: 'here' | 'gone' | null, side: -1 | 0 | 1): SVGGElement {
  const top = 200;
  const base = 720;
  const cx = (x0 + x1) / 2;
  const ix0 = x0 + 22;
  const ix1 = x1 - 22;
  const books = bookPile();
  const lx = cx + 34; // the night ledger's place on the fourth shelf
  STACK_SHELVES.forEach((b, i) => {
    if (ledger && i === 3) {
      swollenBooks(books, ix0 + 2, lx - 3, b, 54, 80, seed + i * 7);
      swollenBooks(books, lx + 14, ix1 - 2, b, 54, 80, seed + i * 7 + 3);
    } else swollenBooks(books, ix0 + 2, ix1 - 2, b, 54, 80, seed + i * 7);
  });
  // Notches cut into the left upright beside each shelf: one for the top shelf, five for the lowest.
  const notches = STACK_SHELVES.map((b, i) => range(i + 1).map((n) => seg(x0 + 5, b - 64 + n * 9, x0 + 17, b - 62 + n * 9)).join('')).join('');
  const shelfBoards = STACK_SHELVES.map((b) => box(ix0, b, ix1 - ix0, 10)).join('');
  const ledgerEl =
    ledger === 'here'
      ? g(
          {},
          path(`M${lx} ${STACK_SHELVES[3]}V${STACK_SHELVES[3] - 74}H${lx + 11}V${STACK_SHELVES[3]}Z`, BARE_SPINE),
          line(`M${lx + 2} ${STACK_SHELVES[3] - 60}l7 -3M${lx + 2} ${STACK_SHELVES[3] - 44}l7 2M${lx + 3} ${STACK_SHELVES[3] - 30}l6 -4M${lx + 2} ${STACK_SHELVES[3] - 14}l7 1`, '#8c7f66', 1.2),
          line(`M${lx} ${STACK_SHELVES[3]}V${STACK_SHELVES[3] - 74}H${lx + 11}`, RIM, 2, { opacity: 0.9 })
        )
      : ledger === 'gone'
        ? path(box(lx, STACK_SHELVES[3] - 74, 11, 74), '#0b0a08')
        : g({});
  // One side face shows, the one turned towards the middle of the room.
  const sx = side > 0 ? x1 : x0;
  const sideFace = side ? path(`M${sx} ${top - 14}l${side * 18} 10V${base - 12}l${-side * 18} 12Z`, '#2a1f17') : g({});
  return g(
    {},
    ellipse(cx, base + 4, (x1 - x0) / 2 + 30, 10, SHADOW, { opacity: 0.5 }),
    sideFace,
    rect(ix0, top + 40, ix1 - ix0, base - top - 40, '#171512'),
    ...drawBooks(books, seed % 3),
    ledgerEl,
    path(shelfBoards, OAK),
    line(STACK_SHELVES.map((b) => seg(ix0, b + 1, ix1, b + 1)).join(''), OAK_LIT, 1.3, { opacity: 0.55 }),
    rect(x0, top, 22, base - top, OAK),
    rect(ix1, top, 22, base - top, OAK),
    line(grain(x0, top, 22, base - top, 2, seed + 40, true) + grain(ix1, top, 22, base - top, 2, seed + 41, true), OAK_DARK, 1.2),
    line(notches, '#1b140e', 3.5),
    line(notches, '#d9c7a4', 1.2, { transform: 'translate(0.8 1.4)', opacity: 0.75 }),
    rect(x0 - 10, top - 14, x1 - x0 + 20, 22, OAK),
    rect(x0, top + 8, x1 - x0, 32, '#47342a'),
    line(`M${x0 - 10} ${top - 13}h${x1 - x0 + 20}`, OAK_LIT, 1.4, { opacity: 0.6 }),
    rect(cx - 44, top + 4, 88, 42, BRASS, { rx: 6, stroke: BRASS_DARK, 'stroke-width': 3 }),
    line(`M${cx - 40} ${top + 8}h80`, BRASS_LIT, 1.4, { opacity: 0.8 }),
    creature(kind, cx + (kind === 'heron' ? 4 : 0), top + 25, 0.66, '#3d372f'),
    rect(x0, base - 120, x1 - x0, 120, 'url(#adva-as-stain)'),
    path(mound(base + 8, x0 - 40, x1 + 40, 6, 26, 40, seed + 50), MUD),
    line(`M${x0 - 10} ${top - 14}h${x1 - x0 + 20}M${x1 + 1} ${top + 8}V${base}`, RIM, 2.5, { opacity: 0.7 })
  );
}

export function stacks(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.stacks;
  const wallY = 660;
  const ledgerGone = has(state, 'ledger');
  const trapdoor = state.clues.includes('ledger-entry');
  const piers = [466, 866, 1268];
  const caseX = (k: Creature) => [s[k].x + 12, s[k].x + s[k].w - 12] as const;

  // The open grille back to the reading room.
  const b = s.back;
  const gx = b.x + 20;
  const gw = b.w - 40;
  const gSpring = 340;
  const gr = grille(gx, gw, gSpring, wallY, true);

  // The trapdoor in the floor: a quad in perspective, planks, an iron ring.
  const t = s.trapdoor;
  const tq = { bl: [t.x + 16, t.y + 186], br: [t.x + t.w - 14, t.y + 186], fr: [t.x + t.w - 44, t.y + 78], fl: [t.x + 44, t.y + 78] } as const;
  const trapD = `M${tq.bl[0]} ${tq.bl[1]}L${tq.br[0]} ${tq.br[1]}L${tq.fr[0]} ${tq.fr[1]}L${tq.fl[0]} ${tq.fl[1]}Z`;
  const planks = range(4)
    .map((i) => {
      const u = (i + 1) / 5;
      return seg(tq.bl[0] + (tq.br[0] - tq.bl[0]) * u, tq.bl[1], tq.fl[0] + (tq.fr[0] - tq.fl[0]) * u, tq.fl[1]);
    })
    .join('');
  const ringX = (tq.bl[0] + tq.br[0]) / 2;
  const ringY = tq.bl[1] - 34;

  // Floorboards in perspective, under a film of mud.
  const floorLines = range(26)
    .map((i) => {
      const xb = -700 + i * 120;
      return seg(800 + (xb - 800) * 0.42, wallY, xb, 900);
    })
    .join('');

  // Books the water threw down.
  const fallen = bookPile();
  range(9).forEach((i) => {
    const x = 100 + hash(i, 3401) * 1150;
    const y = 760 + hash(i, 3402) * 110;
    const w = 40 + hash(i, 3403) * 30;
    const a = (hash(i, 3404) - 0.5) * 0.6;
    const k = Math.floor(hash(i, 3405) * 3) as 0 | 1 | 2;
    fallen.covers[k] += `M${r1(x)} ${r1(y)}l${r1(w * Math.cos(a))} ${r1(w * Math.sin(a))}l${r1(-12 * Math.sin(a) - 4)} ${r1(14 * Math.cos(a))}l${r1(-w * Math.cos(a))} ${r1(-w * Math.sin(a))}Z`;
  });

  return g(
    { class: 'adva-stacks' },
    defs(
      linear('adva-as-vault', [[0, '#0d0f12'], [1, '#24282d']]),
      linear('adva-as-floor', [[0, '#3a2e23'], [1, '#211912']]),
      linear('adva-as-stain', [[0, MUD, 0], [0.6, MUD, 0.45], [1, MUD, 0.8]]),
      linear('adva-as-beyond', [[0, '#16171a'], [0.6, '#38342d'], [1, '#4f493c']]),
      linear('adva-as-trap', [[0, '#3a2c21'], [1, '#6b4f38']]),
      radial('adva-as-lamp', CARRIED_GLOW),
      radial('adva-as-draught', [[0, '#9fb4c6', 0.3], [1, '#9fb4c6', 0]]),
      radial('adva-as-vignette', VIGNETTE)
    ),
    // A tall room: high vault, piers between the cases, the silt line far up the wall.
    rect(0, 0, 1600, 900, VAULT_DARK),
    stoneWall(0, 60, 1600, wallY - 60, 32, 74, 3406, SILT_WALL),
    vault('adva-as-vault', 150, -40, piers.map((x) => x + 18), 3407),
    line('M0 196 Q800 188 1600 196', '#c9c2b0', 1.6, { opacity: 0.2 }),
    path(piers.map((x) => box(x, 140, 36, wallY - 140)).join(''), PIER),
    line(piers.map((x) => range(13).map((i) => seg(x, 160 + i * 40, x + 36, 160 + i * 40)).join('')).join(''), WALL_JOINT, 1.5),
    line(piers.map((x) => seg(x + 1, 140, x + 1, wallY)).join(''), WALL_LIT, 1.4, { opacity: 0.35 }),
    rect(0, 480, 1600, wallY - 480, 'url(#adva-as-stain)'),
    // The grille back to the reading room, folded open; the room beyond lies dim.
    archRing(gx, gw, gSpring, wallY, 26, 11),
    path(archD(gx, gw, gSpring, wallY) + 'Z', 'url(#adva-as-beyond)'),
    path(`M${gx + 30} ${wallY}l14 -44h${gw - 88}l14 44Z M${gx + 50} ${wallY - 44}v-20h${gw - 100}v20Z`, '#2a2019'),
    line(gr.fan + gr.leaves, '#22262b', 5),
    line(gr.rails, '#22262b', 7),
    line(gr.leaves, IRON_LIT, 1.2, { opacity: 0.45, transform: 'translate(-1.5 0)' }),
    path(box(b.x, wallY, b.w, 14), '#5f6571'),
    line(archD(gx, gw, gSpring, wallY), RIM, 2.5, { opacity: 0.7 }),
    // Floor.
    rect(0, wallY, 1600, 900 - wallY, 'url(#adva-as-floor)'),
    rect(0, wallY, 1600, 5, '#1c1712'),
    line(floorLines, '#1a130e', 2.5),
    rect(0, wallY, 1600, 900 - wallY, MUD, { opacity: 0.35 }),
    mudFloor(0, 1600, wallY + 12, 890, 40, 3408),
    // The three cases.
    bookCase('heron', ...caseX('heron'), 3410, ledgerGone ? 'gone' : 'here', 1),
    bookCase('fish', ...caseX('fish'), 3420, null, 0),
    bookCase('frog', ...caseX('frog'), 3430, null, -1),
    // A library ladder against the fish case, fallen books.
    line(`M${s.fish.x + s.fish.w - 60} 290L${s.fish.x + s.fish.w + 40} 760M${s.fish.x + s.fish.w - 16} 284L${s.fish.x + s.fish.w + 84} 754`, '#4a3626', 9),
    line(range(9).map((i) => {
      const u = (i + 1) / 10;
      return seg(s.fish.x + s.fish.w - 60 + 100 * u, 290 + 470 * u, s.fish.x + s.fish.w - 16 + 100 * u, 284 + 470 * u);
    }).join(''), '#4a3626', 6),
    line(`M${s.fish.x + s.fish.w - 64} 290L${s.fish.x + s.fish.w + 36} 760`, OAK_LIT, 1.3, { opacity: 0.5 }),
    ...drawBooks(fallen),
    // The trapdoor: only a faint seam in the boards until the ledger tells of it.
    trapdoor
      ? g(
          {},
          ellipse(ringX, (tq.bl[1] + tq.fl[1]) / 2, t.w * 0.7, 80, 'url(#adva-as-draught)'),
          path(trapD, 'url(#adva-as-trap)'),
          line(planks, '#1a130e', 2),
          path(`M${tq.bl[0] + 30} ${tq.bl[1] - 30}L${tq.br[0] - 30} ${tq.br[1] - 30}l-4 -12L${tq.bl[0] + 34} ${tq.bl[1] - 42}Z M${tq.fl[0] + 16} ${tq.fl[1] + 30}L${tq.fr[0] - 16} ${tq.fr[1] + 30}l-2 -8L${tq.fl[0] + 18} ${tq.fl[1] + 22}Z`, '#26292e'),
          path(box(tq.fl[0] + 30, tq.fl[1] - 6, 30, 12) + box(tq.fr[0] - 60, tq.fr[1] - 6, 30, 12), '#2b3036'),
          line(trapD, '#0b0a08', 4),
          path(box(ringX - 8, ringY - 6, 16, 10), '#2b3036'),
          path(`M${tq.fl[0]} ${tq.fl[1]}L${tq.fr[0]} ${tq.fr[1]}l4 -7L${tq.fl[0] - 4} ${tq.fl[1] - 7}Z`, '#050505'),
          ellipse(ringX + 4, ringY + 16, 30, 14, SHADOW, { opacity: 0.5 }),
          line(ell(ringX, ringY + 12, 28, 15), IRON, 7),
          line(`M${ringX - 26} ${ringY + 8}a28 15 0 0 1 52 0`, RIM, 2.5, { opacity: 0.9 }),
          line(`M${tq.bl[0]} ${tq.bl[1]}L${tq.br[0]} ${tq.br[1]}L${tq.fr[0]} ${tq.fr[1]}L${tq.fl[0]} ${tq.fl[1]}Z`, RIM, 2, { opacity: 0.55 })
        )
      : line(`M${tq.bl[0]} ${tq.bl[1]}L${tq.br[0]} ${tq.br[1]}M${tq.fl[0]} ${tq.fl[1]}L${tq.fr[0]} ${tq.fr[1]}`, '#1a130e', 1.5, { opacity: 0.4 }),
    ellipse(780, 700, 860, 420, 'url(#adva-as-lamp)'),
    drips([[500, 120, 800], [900, 140, 860], [1290, 150, 790]], 3409),
    rect(0, 0, 1600, 900, 'url(#adva-as-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// The Undercroft: the drowned lower town, dry in pockets of old air, the lake hanging over its vaults like a sky

export const LAKE: readonly Stop[] = [[0, '#24474f'], [0.5, '#132a32'], [1, '#09151b']];
export const LAKE_LINE = '#5f9aa2';
export const LAKE_GLINT = '#b4dcd8';
export const LAKE_GLOW: readonly Stop[] = [[0, '#7fb5b3', 0.35], [1, '#7fb5b3', 0]];
export const TOWN_STONE = '#4b4f57';
export const TOWN_JOINT = '#30333a';
export const SILT_LINE = '#c9c2b0';
export const WATCH = '#97a6b3'; // the Drowned Watch: grey water
export const WATCH_LIT = '#dde8ef';
export const COLD_LIGHT = '#dcefe4';
export const WATCH_GLOW: readonly Stop[] = [[0, COLD_LIGHT, 0.5], [0.35, COLD_LIGHT, 0.16], [1, COLD_LIGHT, 0]];
export const BEAM: readonly Stop[] = [[0, COLD_LIGHT, 0.3], [0.55, COLD_LIGHT, 0.1], [1, COLD_LIGHT, 0]];
export const ECHO = '#c8d7e0';

/**
 * The lake seen from below, above the vaults: dark water, a paler patch where the far surface lets light
 * through, long ripple bands (longest overhead, nearest), a faint net of light, drifting motes and two fish.
 */
export function lakeAbove(fill: string, glow: string, x0: number, y0: number, x1: number, y1: number, seed: number): SVGGElement {
  let bands = '';
  let net = '';
  let motes = '';
  const rows = Math.max(4, Math.round((y1 - y0) / 16));
  for (let r = 0; r < rows; r++) {
    const v = (r + hash(r, seed)) / rows;
    const y = y0 + (y1 - y0) * v;
    for (let x = x0 - 60 + hash(r, seed + 1) * 120; x < x1; ) {
      const len = (40 + 160 * (1 - v)) * (0.5 + hash(r * 31 + Math.round(x), seed + 2));
      const amp = 2 + 6 * (1 - v);
      bands += `M${r1(x)} ${r1(y)}q${r1(len / 4)} ${r1(-amp)} ${r1(len / 2)} 0t${r1(len / 2)} 0`;
      x += len * (1.3 + hash(r * 17 + Math.round(x), seed + 3) * 1.6);
    }
  }
  for (let i = 0; i < 26; i++) {
    const x = x0 + (x1 - x0) * hash(i, seed + 4);
    const y = y0 + (y1 - y0) * hash(i, seed + 5) * 0.8;
    const s = 26 + 40 * hash(i, seed + 6) * (1 - (y - y0) / (y1 - y0));
    net += `M${r1(x)} ${r1(y)}q${r1(s * 0.5)} ${r1(-s * 0.18)} ${r1(s)} ${r1(s * 0.1)}q${r1(-s * 0.1)} ${r1(s * 0.4)} ${r1(-s * 0.45)} ${r1(s * 0.55)}q${r1(-s * 0.4)} ${r1(-s * 0.1)} ${r1(-s * 0.55)} ${r1(-s * 0.65)}`;
  }
  for (let i = 0; i < 40; i++) motes += ell(x0 + (x1 - x0) * hash(i, seed + 7), y0 + (y1 - y0) * hash(i, seed + 8), 1.2 + hash(i, seed + 9) * 1.6, 1.2 + hash(i, seed + 9) * 1.6);
  const fish = (x: number, y: number, k: number, dir: number): string =>
    `M${x} ${y}q${18 * k * dir} ${-9 * k} ${40 * k * dir} 0q${-22 * k * dir} ${9 * k} ${-40 * k * dir} 0Z` + `M${x + 38 * k * dir} ${y}l${10 * k * dir} ${-7 * k}l0 ${14 * k}Z`;
  const fx = x0 + (x1 - x0) * (0.2 + hash(1, seed + 10) * 0.6);
  const fy = y0 + (y1 - y0) * 0.35;
  return g(
    {},
    rect(x0, y0, x1 - x0, y1 - y0, `url(#${fill})`),
    ellipse(x0 + (x1 - x0) * (0.3 + hash(2, seed) * 0.4), y0 - 20, (x1 - x0) * 0.4, (y1 - y0) * 0.55, `url(#${glow})`),
    line(net, LAKE_LINE, 1.3, { opacity: 0.2 }),
    line(bands, '#0a161c', 3, { opacity: 0.5, transform: 'translate(0 3)' }),
    line(bands, LAKE_LINE, 1.5, { opacity: 0.45 }),
    line(bands, LAKE_GLINT, 0.8, { opacity: 0.25, transform: 'translate(0 -1.5)' }),
    path(motes, LAKE_GLINT, { opacity: 0.3 }),
    path(fish(fx, fy, 1.2, 1) + fish(fx + 140, fy + 40, 0.8, 1) + fish(x1 - (fx - x0) * 0.5, y0 + (y1 - y0) * 0.6, 0.7, -1), '#07121a', { opacity: 0.55 })
  );
}

/** An elliptical stone rib carrying the water overhead: feet at (xl, y) and (xr, y), rise `ry`, thickness t, with wedge joints and a lit underside. */
export function lakeRib(xl: number, xr: number, y: number, ry: number, t: number, fill: string): SVGGElement {
  const cx = (xl + xr) / 2;
  const rx = (xr - xl) / 2;
  const n = Math.max(8, Math.round(rx / 36));
  const joints = range(n - 1)
    .map((i) => {
      const a = (Math.PI * (i + 1)) / n;
      return seg(cx - rx * Math.cos(a), y - ry * Math.sin(a), cx - (rx + t) * Math.cos(a), y - (ry + t) * Math.sin(a));
    })
    .join('');
  return g(
    {},
    path(`M${r1(xl - t)} ${r1(y)}A${r1(rx + t)} ${r1(ry + t)} 0 0 1 ${r1(xr + t)} ${r1(y)}H${r1(xr)}A${r1(rx)} ${r1(ry)} 0 0 0 ${r1(xl)} ${r1(y)}Z`, fill),
    line(joints, TOWN_JOINT, Math.max(1, t / 30)),
    line(`M${r1(xl - t + 2)} ${r1(y)}A${r1(rx + t - 2)} ${r1(ry + t - 2)} 0 0 1 ${r1(xr + t - 2)} ${r1(y)}`, LAKE_GLINT, 1.4, { opacity: 0.35 }),
    line(`M${r1(xl + 1)} ${r1(y)}A${r1(rx + 1)} ${r1(ry + 1)} 0 0 1 ${r1(xr - 1)} ${r1(y)}`, WALL_LIT, 1.6, { opacity: 0.4 })
  );
}

/** A light cone thrown by a lantern at (lx, ly) towards (tx, ty), `spread` wide at its end, with its own user-space radial falloff. */
export function lightCone(id: string, lx: number, ly: number, tx: number, ty: number, spread: number, stops: readonly Stop[]): SVGGElement {
  const len = Math.hypot(tx - lx, ty - ly);
  const nx = (-(ty - ly) / len) * spread;
  const ny = ((tx - lx) / len) * spread;
  const grad = svg('radialGradient', { id, gradientUnits: 'userSpaceOnUse', cx: r1(lx), cy: r1(ly), r: r1(len * 1.08) });
  for (const [offset, color, opacity] of stops) grad.append(svg('stop', { offset, 'stop-color': color, 'stop-opacity': opacity ?? 1 }));
  const a = [tx + nx, ty + ny];
  const b = [tx - nx, ty - ny];
  const d = `M${r1(lx)} ${r1(ly)}L${r1(a[0] ?? 0)} ${r1(a[1] ?? 0)}Q${r1(tx + (tx - lx) * 0.08)} ${r1(ty + (ty - ly) * 0.08)} ${r1(b[0] ?? 0)} ${r1(b[1] ?? 0)}Z`;
  return g(
    {},
    defs(grad),
    path(d, `url(#${id})`),
    line(`M${r1(lx)} ${r1(ly)}L${r1(a[0] ?? 0)} ${r1(a[1] ?? 0)}M${r1(lx)} ${r1(ly)}L${r1(b[0] ?? 0)} ${r1(b[1] ?? 0)}`, COLD_LIGHT, 1, { opacity: 0.08 })
  );
}

type Facing = 'left' | 'right' | 'front' | 'away';

/**
 * A watchman of the Drowned Watch: a tall figure of grey water in a long coat, cape and broad hat, rings of
 * water running down it and dripping from the hem; a staff carries a shuttered lantern whose one lens shows
 * which way he looks. Feet at (x, foot), height h. Returns the lantern's centre too.
 */
export function watchman(x: number, foot: number, h: number, facing: Facing, aura: string, seed: number): { el: SVGGElement; lx: number; ly: number } {
  const k = h / 100;
  const m = facing === 'left' ? -1 : 1;
  const side = facing === 'left' || facing === 'right';
  const sx = side ? 14 : facing === 'away' ? 11 : 12.5;
  const lx = x + m * (sx + 3.5) * k;
  const ly = foot - 95 * k;
  const ns = { 'vector-effect': 'non-scaling-stroke' };
  const hx = side ? 1 : 0;
  const coat = side
    ? 'M-6 -70C-8 -52 -10 -32 -12 -14Q-7 -10 -2 -13Q3 -9 10 -13C10 -30 9 -50 7 -70Z'
    : 'M-7 -70C-9 -52 -11 -32 -13 -14Q-7 -10 0 -13Q7 -10 13 -14C11 -32 9 -52 7 -70Z';
  const legs = side ? 'M-6 -14L-7 0H-2L-1 -14Z M1 -14L4 0H9L6 -14Z' : 'M-7 -14L-7 0H-2L-1.5 -14Z M1.5 -14L2 0H7L7 -14Z';
  const cape = `M-10 -58C-12 -67 -7 -75 ${hx} -76C7 -75 12 -67 10 -58Q${hx} -54 -10 -58Z`;
  const hat = `M${hx - 9.5} -86a9.5 1.8 0 1 0 19 0a9.5 1.8 0 1 0 -19 0Z M${hx - 4.5} -86Q${hx - 4} -93 ${hx} -93Q${hx + 4} -93 ${hx + 4.5} -86Z`;
  const ripples = range(6)
    .map((i) => {
      const y = -6 - i * 10.5 - hash(i, seed) * 3;
      const w = 8.5 - (i > 3 ? 0 : 0.5);
      return `M${-w} ${r1(y)}q${w / 2} ${r1(-1.5 - hash(i, seed + 1) * 1.5)} ${w} 0t${w} 0`;
    })
    .join('');
  const dropsD = range(5)
    .map((i) => {
      const dx = -9 + i * 4.5 + hash(i, seed + 2) * 2;
      const dy = -12 + hash(i, seed + 3) * 14;
      return `M${r1(dx)} ${r1(dy)}q-0.8 1.6 0 2.4q0.8 -0.8 0 -2.4Z`;
    })
    .join('');
  const face =
    facing === 'away'
      ? line('M-5 -78q5 2.5 10 0M0 -75V-60', WATCH_LIT, 1, { opacity: 0.4, ...ns })
      : path(ell(side ? 2.6 : 0, -80.5, side ? 1.8 : 2.6, 3.4), '#26313b', { opacity: 0.65 });
  const arm = facing === 'away' ? `M7 -69Q11 -64 ${sx} -58` : `M7 -70Q${sx - 1} -66 ${sx} -58`;
  // The lantern: a cap and a box with one lens, on the side it looks to (from behind: a dark plate, light leaking round it).
  const lens =
    facing === 'away'
      ? g({}, rect(-3, -3.5, 6, 7, '#14191e'), line('M-3 -3.5h6v7h-6Z', COLD_LIGHT, 1.4, { opacity: 0.7, ...ns }))
      : facing === 'front'
        ? g({}, rect(-3, -3.5, 6, 7, '#2a3238'), ellipse(0, 0, 2.5, 2.5, COLD_LIGHT), ellipse(0, 0, 1.1, 1.1, '#ffffff'))
        : g({}, rect(-3, -3.5, 6, 7, '#2a3238'), path('M3 -3h1.2v6H3Z', COLD_LIGHT), ellipse(4, 0, 0.9, 2.8, '#ffffff'));
  const lantern = g(
    { transform: `translate(${sx + 3.5} -95)` },
    path('M-4 -3.5L0 -6.5L4 -3.5Z M-0.8 -9h1.6v2.6h-1.6Z', '#1d2328'),
    lens,
    line('M-4 -3.5h8M-4 3.6h8', RIM, 1.6, { opacity: 0.9, ...ns })
  );
  return {
    lx,
    ly,
    el: g(
      {},
      ellipse(x, foot - 50 * k, 26 * k, 56 * k, `url(#${aura})`),
      ellipse(x, foot + 1, 16 * k, 2.6 * k, '#6f818e', { opacity: 0.35 }),
      line(ell(x, foot + 1, 7 * k, 1.1 * k) + ell(x, foot + 1, 13 * k, 2 * k), WATCH_LIT, 1, { opacity: 0.4 }),
      g(
        { transform: `translate(${x} ${foot}) scale(${r1(m * k * 100) / 100} ${r1(k * 100) / 100})` },
        line(`M${sx} 1V-99q0 -3 3.5 -3v1`, '#69757e', 2.4, { opacity: 0.8, ...ns }),
        path(legs, WATCH, { opacity: 0.3 }),
        path(coat, WATCH, { opacity: 0.36 }),
        path(cape, WATCH, { opacity: 0.42 }),
        line(facing === 'away' ? 'M0 -56V-14' : `M${side ? 4 : 0.5} -56L${side ? 5 : 1} -14`, '#5d6d79', 1.2, { opacity: 0.6, ...ns }),
        line(ripples, WATCH_LIT, 1, { opacity: 0.38, ...ns }),
        path(`M${hx - 2} -76h4v-2h-4Z` + ell(hx, -81, 3.8, 4.8), WATCH, { opacity: 0.5 }),
        face,
        path(hat, '#7d8c98', { opacity: 0.62 }),
        line(arm, WATCH, 2.6, { opacity: 0.6, ...ns }),
        line(coat + cape + legs, WATCH_LIT, 1.1, { opacity: 0.5, ...ns }),
        path(dropsD, WATCH_LIT, { opacity: 0.6 }),
        lantern
      )
    )
  };
}

/** Courses converging on a vanishing point: horizontal joints of a receding facade row (u = 0 at the near edge). */
interface Row {
  x: number;
  top: number;
  base: number;
}
export const toward = (a: number, b: number, u: number): number => a + (b - a) * u;

/** A heron in profile, standing on one leg (feet at the origin, about 100 tall): one filled body and its strokes. */
export function heronRelief(color: string): SVGGElement {
  return g(
    {},
    path('M-16 -52Q2 -66 26 -54Q38 -44 48 -24Q26 -34 6 -34Q-12 -36 -16 -52Z M-17 -95a7 5 0 1 0 14 0a7 5 0 1 0 -14 0Z M-16 -97L-50 -91L-15 -91Z', color),
    line('M-12 -52Q-24 -64 -13 -74Q-2 -84 -11 -94M-8 -96q10 -6 20 0M8 -36V0M16 -36L24 -16L10 -10M0 0H18', color, 4.5)
  );
}

// ---------------------------------------------------------------------------------------------------------
// The foot of the stair

export function stairFoot(): SVGGElement {
  const s = SHAPES['stair-foot'];
  const floorY = 740;
  const p = s.plaque;
  const st = s.street;

  // The stair down the left wall: nine steps from the shaft to the floor.
  const rise = 36;
  const run = 46;
  const top = floorY - 9 * rise;
  let profile = `M-20 ${top}`;
  let noses = '';
  let treadTops = '';
  let risers = '';
  for (let k = 0; k < 9; k++) {
    const x = 36 + k * run;
    const y = top + k * rise;
    profile += `H${x}V${y + rise}`;
    noses += seg(k === 0 ? -20 : x - run, y, x, y);
    treadTops += box(k === 0 ? -20 : x - run, y - 10, k === 0 ? 56 : run, 10);
    risers += seg(x, y, x, y + rise);
  }
  profile += `H-20Z`;

  // The arch onto the street, and the street beyond it.
  const ax = st.x + 30;
  const aw = st.w - 60;
  const spring = 470;
  const inner = archD(ax, aw, spring, floorY) + 'Z';
  const vx = ax + aw * 0.52;
  const vy = 560;

  // The plaque: the heron above rows of washed-out letters.
  const px = p.x + 20;
  const py = p.y + 20;
  const pw = p.w - 40;
  const ph = p.h - 40;
  const smudges = range(3)
    .map((r) => {
      let d = '';
      for (let x = px + 26 + hash(r, 4101) * 10; x < px + pw - 30; ) {
        const w = 8 + hash(r * 13 + Math.round(x), 4102) * 14;
        if (hash(r * 7 + Math.round(x), 4103) > 0.3) d += box(x, py + 112 + r * 26, w, 9 - hash(Math.round(x), 4104) * 4);
        x += w + 6;
      }
      return d;
    })
    .join('');

  // The broken patch in the vault where the lake shows through, ringed by broken stones.
  const hole = 'M560 50L612 24L680 40L742 14L816 30L872 22L920 54L890 96L836 90L780 120L716 104L650 126L596 104L548 86Z';
  const holeRim = 'M540 54L604 10L680 26L742 -2L818 14L876 6L940 50L904 112L842 106L782 140L716 122L650 146L588 122L528 94Z';
  const piers = [450, 1180];

  return g(
    { class: 'adva-stair-foot' },
    defs(
      linear('adva-uf-vault', [[0, '#0e1014'], [1, '#262a31']]),
      linear('adva-uf-floor', STONE_FLOOR),
      linear('adva-uf-lake', LAKE),
      radial('adva-uf-lakeglow', LAKE_GLOW),
      linear('adva-uf-beyond', [[0, '#1f3d46'], [0.38, '#122329'], [0.4, '#2a2d33'], [1, '#3a3b3f']]),
      linear('adva-uf-shaft', [[0, '#020304'], [1, '#121418']]),
      linear('adva-uf-fall', [[0, '#9fc4c8', 0.6], [1, '#9fc4c8', 0.1]]),
      radial('adva-uf-far', WATCH_GLOW),
      radial('adva-uf-pool', [[0, '#7fb5b3', 0.28], [1, '#7fb5b3', 0]]),
      radial('adva-uf-lamp', CARRIED_GLOW),
      radial('adva-uf-vignette', VIGNETTE),
      clip('adva-uf-hole', hole),
      clip('adva-uf-arch', inner)
    ),
    rect(0, 0, 1600, 900, VAULT_DARK),
    stoneWall(0, 120, 1600, floorY - 120, 30, 70, 4105, TOWN_STONE),
    // A silt line high on the wall: this street stood under water before the air was trapped here.
    line('M0 300 Q800 292 1600 302', SILT_LINE, 1.6, { opacity: 0.2 }),
    rect(0, 302, 1600, floorY - 302, '#2a2e2a', { opacity: 0.25 }),
    line(weedHang(0, 1600, 304, 70, 20, 4106), WEED, 1.3, { opacity: 0.5 }),
    // The low vault, and the lake showing through where its stones have fallen.
    path(piers.map((x) => box(x, 170, 36, floorY - 170)).join(''), PIER),
    line(piers.map((x) => range(14).map((i) => seg(x, 190 + i * 40, x + 36, 190 + i * 40)).join('')).join(''), WALL_JOINT, 1.5),
    line(piers.map((x) => seg(x + 1, 170, x + 1, floorY)).join(''), WALL_LIT, 1.4, { opacity: 0.35 }),
    path(piers.map((x) => box(x - 8, floorY - 30, 52, 30)).join(''), '#5f6571'),
    vault('adva-uf-vault', 200, 110, piers.map((x) => x + 18), 4107),
    path(holeRim, '#2a2e35'),
    line(holeRim.replace(/L/g, 'M').slice(0, 60), WALL_JOINT, 1),
    g({ 'clip-path': 'url(#adva-uf-hole)' }, lakeAbove('adva-uf-lake', 'adva-uf-lakeglow', 540, 0, 930, 130, 4108)),
    line(hole, '#0b0d10', 5),
    line(holeRim.slice(0, holeRim.indexOf('L904')), WALL_LIT, 1.5, { opacity: 0.4 }),
    line(hole.slice(hole.indexOf('L890')), LAKE_GLINT, 1.4, { opacity: 0.35, transform: 'translate(0 3)' }),
    line(weedHang(560, 900, 100, 18, 40, 4109), '#3f4c3d', 1.5, { opacity: 0.8 }),
    path('M866 96q-3 140 -2 644h5q-1 -500 2 -644Z M640 120q-2 30 0 60h2q-1 -30 0 -60Z', 'url(#adva-uf-fall)'),
    ellipse(866, floorY + 20, 380, 200, 'url(#adva-uf-pool)'),
    ellipse(740, 60, 260, 200, 'url(#adva-uf-pool)'),
    // The shaft the stair comes down from, and the stair itself.
    archRing(-30, 230, 330, top, 28, 9, '#555a63'),
    path(archD(-30, 230, 330, top) + 'Z', 'url(#adva-uf-shaft)'),
    line(range(4).map((i) => seg(-30, top - 30 - i * 28, 120 - i * 34, top - 30 - i * 28)).join(''), '#3a3f47', 3),
    path(`M-20 ${top}L${36 + 9 * run} ${floorY}H${36 + 9 * run + 14}L-20 ${top - 40}Z`, SHADOW, { opacity: 0.35 }),
    path(profile, '#62666f', { stroke: '#23262b', 'stroke-width': 3 }),
    line(masonry(-20, top, 460, floorY - top, 24, 50, 4110), '#3c4048', 1.3, { opacity: 0.9 }),
    line(risers, '#2b2f36', 3),
    path(treadTops, '#80858e'),
    line(noses, '#c3c7cd', 1.6, { opacity: 0.7 }),
    line(`M-20 ${top - 120}L${36 + 8 * run} ${floorY - 110}M10 ${top - 112}V${top}M${36 + 3 * run} ${top + 3 * rise - 104}V${top + 3 * rise}M${36 + 6 * run} ${top + 6 * rise - 106}V${top + 6 * rise}`, IRON, 5),
    line(`M-20 ${top - 122}L${36 + 8 * run} ${floorY - 112}`, IRON_LIT, 1.4, { opacity: 0.6 }),
    // The arch onto the street; through it, the street of the lower town and two lights far down it.
    archRing(ax, aw, spring, floorY, 30, 11, '#555a63'),
    path(inner, 'url(#adva-uf-beyond)'),
    g(
      { 'clip-path': 'url(#adva-uf-arch)' },
      lakeAbove('adva-uf-lake', 'adva-uf-lakeglow', ax, spring - aw / 2, ax + aw, 520, 4111),
      lakeRib(ax - 60, ax + aw + 60, 520, 70, 22, '#2c3037'),
      path(`M${ax} ${spring - 40}L${vx - 30} 500V${vy + 12}L${ax} ${floorY}Z`, '#2f3238'),
      path(`M${ax + aw} ${spring - 60}L${vx + 30} 496V${vy + 12}L${ax + aw} ${floorY}Z`, '#34363c'),
      line(range(5).map((i) => seg(ax, spring - 10 + i * 60, vx - 30, 506 + i * 12) + seg(ax + aw, spring - 20 + i * 64, vx + 30, 504 + i * 12)).join(''), '#24272c', 1.4),
      path(box(ax + 8, 520, 22, 40) + box(ax + 46, 532, 14, 24) + box(ax + aw - 34, 512, 22, 44) + box(ax + aw - 64, 530, 12, 26), '#15171b'),
      path(`M${ax} ${floorY}L${vx - 30} ${vy + 12}H${vx + 30}L${ax + aw} ${floorY}Z`, '#47484b'),
      line(range(6).map((i) => seg(ax + (aw * i) / 5, floorY, vx - 30 + (60 * i) / 5, vy + 12)).join('') + range(5).map((i) => seg(ax, vy + 30 + i * i * 7, ax + aw, vy + 30 + i * i * 7)).join(''), '#2e3033', 1.2),
      ellipse(vx - 16, 528, 46, 40, 'url(#adva-uf-far)'),
      ellipse(vx + 22, 548, 64, 54, 'url(#adva-uf-far)'),
      path(ell(vx - 16, 528, 2.2, 3) + ell(vx + 22, 548, 3, 4), COLD_LIGHT),
      path(ell(vx - 16, vy + 16, 18, 2) + ell(vx + 22, vy + 22, 26, 3), COLD_LIGHT, { opacity: 0.25 })
    ),
    line(archD(ax, aw, spring, floorY), RIM, 2.5, { opacity: 0.7 }),
    // The street sign: a stone plate on iron pins, the heron still sharp, the letters washed to smudges.
    rect(px - 6, py - 6, pw + 12, ph + 12, SHADOW, { opacity: 0.4, rx: 6, transform: 'translate(6 8)' }),
    rect(px, py, pw, ph, '#7a7a76', { rx: 5, stroke: '#3f403f', 'stroke-width': 4 }),
    rect(px + 10, py + 10, pw - 20, ph - 20, 'none', { rx: 3, stroke: '#5c5d5b', 'stroke-width': 2 }),
    path(`M${px + 4} ${py + ph * 0.55}H${px + pw - 4}V${py + ph - 4}H${px + 4}Z`, '#56605a', { opacity: 0.35 }),
    g({ transform: `translate(${px + pw / 2 + 1.5} ${py + 98}) scale(0.85)`, opacity: 0.7 }, heronRelief('#bcbab2')),
    g({ transform: `translate(${px + pw / 2} ${py + 96}) scale(0.85)` }, heronRelief('#34373a')),
    line(`M${px + 30} ${py + 100}H${px + pw - 30}`, '#4a4c4b', 2),
    path(smudges, '#4a4c4b', { opacity: 0.45 }),
    path(ell(px + 14, py + 14, 5, 5) + ell(px + pw - 14, py + 14, 5, 5) + ell(px + 14, py + ph - 14, 5, 5) + ell(px + pw - 14, py + ph - 14, 5, 5), IRON),
    line(range(5).map((i) => box(px + 20 + i * 38 + hash(i, 4112) * 14, py + ph, 2 + hash(i, 4113) * 3, 16 + hash(i, 4114) * 50)).join(''), '#3a3f3c', 1, { opacity: 0.5 }),
    line(`M${px + 2} ${py + ph - 4}V${py + 6}Q${px + 2} ${py + 2} ${px + 8} ${py + 2}H${px + pw - 4}`, RIM, 2.5, { opacity: 0.85 }),
    // An old lamp bracket by the arch, long dark; a mooring ring from the days of boats.
    line(`M1216 360h46v26M1216 344v32`, IRON, 5),
    path(`M1250 386h20l-4 34h-12Z`, '#1d2025'),
    line(ell(1040, 560, 16, 16), IRON, 5),
    path(box(1032, 536, 16, 10), '#2b3036'),
    // Floor: flagstones, the pool under the falling water, rubble from the vault.
    rect(0, floorY, 1600, 900 - floorY, 'url(#adva-uf-floor)'),
    rect(0, floorY, 1600, 6, '#16181c'),
    line(flagstones(floorY + 6, 800, 430, 4115), '#16181c', 2),
    line(flagstones(floorY + 6, 800, 430, 4115), '#6d727c', 1, { transform: 'translate(0 2)', opacity: 0.3 }),
    path(ell(866, floorY + 40, 170, 24), '#1b2a30', { opacity: 0.85 }),
    line(ell(866, floorY + 38, 20, 4) + ell(866, floorY + 38, 50, 9) + ell(866, floorY + 38, 96, 15), '#9fc4c8', 1.2, { opacity: 0.45 }),
    path(pebbles(480, 1000, floorY + 20, 880, 22, 4116, 12), '#4d525b'),
    path(pebbles(480, 1000, floorY + 18, 878, 22, 4116, 10), '#6a707a'),
    path('M560 820l60 -20l26 14l-10 24l-64 6Z M700 790l40 -6l14 16l-44 8Z', '#555b66'),
    line('M560 820l60 -20l26 14M700 790l40 -6', WALL_LIT, 1.4, { opacity: 0.5 }),
    barrel(1120, floorY + 20, 56, 80, 4117),
    path(`M1180 ${floorY + 26}l70 -10l6 12l-70 10Z`, '#3a2c21'),
    drips([[700, 170, 820], [1000, 180, 790], [1500, 190, 860]], 4118),
    ellipse(560, 700, 760, 380, 'url(#adva-uf-lamp)'),
    rect(0, 0, 1600, 900, 'url(#adva-uf-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// The drowned street

export function street(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.street;
  const a = state.flags['lantern-a'] ?? 0;
  const bWater = (state.flags['lantern-b'] ?? 0) > 0;
  const V = [830, 420] as const;
  const L: Row = { x: 400, top: 40, base: 760 };
  const R: Row = { x: 1290, top: 76, base: 750 };
  const D = 2;
  const uOf = (d: number): number => d / (d + D);
  const uEnd = 0.72;
  const at = (row: Row, u: number, v: number): [number, number] => {
    const x = toward(row.x, V[0], u);
    const t = toward(row.top, V[1], u);
    const b = toward(row.base, V[1], u);
    return [r1(x), r1(t + (b - t) * v)];
  };
  const quad = (row: Row, u0: number, u1: number, v0: number, v1: number): string => {
    const p = [at(row, u0, v0), at(row, u1, v0), at(row, u1, v1), at(row, u0, v1)];
    return `M${p.map((q) => q.join(' ')).join('L')}Z`;
  };

  // Facade rows down both sides: houses of differing height, courses, dark windows, a few doors.
  const rowHouses = (row: Row, ds: readonly number[], lifts: readonly number[], seed: number) => {
    const walls: string[] = ['', ''];
    let courses = '';
    let windows = '';
    let sills = '';
    let doors = '';
    let cornices = '';
    for (let i = 0; i < ds.length - 1; i++) {
      const u0 = uOf(ds[i] ?? 0);
      const u1 = i === ds.length - 2 ? uEnd : uOf(ds[i + 1] ?? 0);
      const lift = lifts[i] ?? 0;
      walls[i % 2] += quad(row, u0, u1, lift, 1);
      cornices += quad(row, u0, u1, lift, lift + 0.025);
      for (let v = lift + 0.06; v < 0.98; v += 0.045) courses += `M${at(row, u0, v).join(' ')}L${at(row, u1, v).join(' ')}`;
      const cols = 2;
      for (let c = 0; c < cols; c++) {
        const dc0 = (ds[i] ?? 0) + ((ds[i + 1] ?? 0) - (ds[i] ?? 0)) * ((c + 0.28) / cols);
        const dc1 = (ds[i] ?? 0) + ((ds[i + 1] ?? 0) - (ds[i] ?? 0)) * ((c + 0.62) / cols);
        const w0 = Math.min(uOf(dc0), uEnd);
        const w1 = Math.min(uOf(dc1), uEnd);
        if (w1 - w0 < 0.004) continue;
        for (let r = 0; r < 4; r++) {
          const v0 = lift + 0.1 + r * ((0.72 - lift) / 4);
          if (r === 3 && hash(i * 3 + c, seed) > 0.5) {
            doors += quad(row, w0, w1, 0.8, 1);
            continue;
          }
          if (hash(i * 11 + c * 5 + r, seed + 1) < 0.12) continue;
          windows += quad(row, w0, w1, v0, v0 + 0.085);
          sills += quad(row, w0 - 0.004, w1 + 0.004, v0 + 0.085, v0 + 0.095);
        }
      }
    }
    return { walls, courses, windows, sills, doors, cornices };
  };
  const left = rowHouses(L, [0, 1.1, 2.3, 3.6, 5.2], [0.02, -0.06, 0.04, -0.02], 4201);
  const right = rowHouses(R, [0, 1.2, 2.5, 3.8, 5.2], [0.12, 0.03, 0.1, 0.0], 4202);

  // The far end of the street: small house fronts under the last rib.
  const [fl, flb] = [at(L, uEnd, 0), at(L, uEnd, 1)];
  const [fr, frb] = [at(R, uEnd, 0), at(R, uEnd, 1)];
  const farTop = Math.min(fl[1], fr[1]);
  const farW = fr[0] - fl[0];
  const farD =
    `M${fl[0]} ${flb[1]}V${farTop + 20}L${fl[0] + farW * 0.18} ${farTop - 10}L${fl[0] + farW * 0.36} ${farTop + 20}V${farTop + 6}H${fl[0] + farW * 0.62}L${fl[0] + farW * 0.8} ${farTop - 24}L${fr[0]} ${farTop + 6}V${frb[1]}Z`;
  const farWins = range(6).map((i) => box(fl[0] + farW * (0.08 + (i % 3) * 0.3), farTop + 34 + Math.floor(i / 3) * 40, 12, 16)).join('');

  // The canal along the right-hand row: between a quay edge and the foot of the houses.
  const quayX = (y: number): number => V[0] + (1150 - V[0]) * ((y - V[1]) / (900 - V[1]));
  const baseX = (y: number): number => V[0] + (R.x - V[0]) * ((y - V[1]) / (R.base - V[1]));
  const cFar = frb[1];
  const cNear = 708;
  const canal = `M${r1(quayX(cFar))} ${cFar}L${r1(baseX(cFar))} ${cFar}L${r1(baseX(cNear))} ${cNear}L${r1(quayX(cNear))} ${cNear}Z`;
  const streetD = `M0 900V${L.base}H${L.x}L${flb[0]} ${flb[1]}L${r1(quayX(cFar))} ${cFar}L${r1(quayX(cNear))} ${cNear}H${r1(baseX(cNear))}L${R.x} ${R.base}H1600V900Z`;

  // The deep doorway in the near left house.
  const dw = s.doorway;
  const ox = dw.x + 34;
  const ow = dw.w - 68;
  const oSpring = dw.y + 120;
  const doorBottom = L.base;

  // The narrow house across the street: a stepped gable, a faint lamp in one window.
  const hs = s.house;
  const hx0 = hs.x + 10;
  const hx1 = hs.x + hs.w - 10;
  const hTop = 150;
  const gable = `M${hx0} ${R.base}V${hTop + 60}H${hx0 + 30}V${hTop + 20}H${hx0 + 60}V${hTop - 20}H${hx0 + 90}V${hTop - 60}H${hx1 - 90}V${hTop - 20}H${hx1 - 60}V${hTop + 20}H${hx1 - 30}V${hTop + 60}H${hx1}V${R.base}Z`;
  const hw = { x: hx0 + 90, y: 430, w: 60, h: 80 };
  const hDoor = { x: hx0 + 74, w: 92, top: 610 };

  // The Watch. A walks near (by the doorway), the middle, the far end (turned away); B turns between street and water.
  const aPos = ([
    { x: 668, foot: 742, h: 520, facing: 'left' as Facing, to: [ox + ow / 2, doorBottom - 30] as const, spread: 120 },
    { x: 668, foot: 628, h: 330, facing: 'front' as Facing, to: [690, 800] as const, spread: 150 },
    { x: 700, foot: 552, h: 210, facing: 'away' as Facing, to: [V[0] + 10, 500] as const, spread: 30 }
  ] as const)[Math.min(2, Math.max(0, a))] ?? { x: 668, foot: 628, h: 330, facing: 'front' as Facing, to: [690, 800] as const, spread: 150 };
  const watchA = watchman(aPos.x, aPos.foot, aPos.h, aPos.facing, 'adva-us-aura', 4203);
  const watchB = watchman(968, 662, 368, bWater ? 'right' : 'left', 'adva-us-aura', 4204);
  const bTo = bWater ? ([1160, 640] as const) : ([560, 820] as const);

  return g(
    { class: 'adva-street' },
    defs(
      linear('adva-us-lake', LAKE),
      radial('adva-us-lakeglow', LAKE_GLOW),
      linear('adva-us-ground', [[0, '#2a2c30'], [1, '#45474b']]),
      linear('adva-us-canal', [[0, '#0b1418'], [1, BLACK_WATER]]),
      linear('adva-us-recess', [[0, '#0a0b0d'], [1, '#17191d']]),
      radial('adva-us-glow', WATCH_GLOW),
      radial('adva-us-aura', [[0, WATCH, 0.22], [0.7, WATCH, 0.08], [1, WATCH, 0]]),
      radial('adva-us-lamp', [[0, '#ffc77a', 0.32], [1, '#ffb35c', 0]]),
      radial('adva-us-ours', CARRIED_GLOW),
      radial('adva-us-vignette', VIGNETTE),
      clip('adva-us-street', streetD)
    ),
    rect(0, 0, 1600, 900, VAULT_DARK),
    // The lake overhead, held up by ribs that spring from house to house.
    lakeAbove('adva-us-lake', 'adva-us-lakeglow', 0, 0, 1600, 520, 4205),
    // Far end first, then the receding rows.
    path(farD, '#3a3d44'),
    path(farWins, '#121418'),
    line(`M${fl[0]} ${farTop + 20}L${fl[0] + farW * 0.18} ${farTop - 10}L${fl[0] + farW * 0.36} ${farTop + 20}M${fl[0] + farW * 0.62} ${farTop + 6}L${fl[0] + farW * 0.8} ${farTop - 24}L${fr[0]} ${farTop + 6}`, WALL_LIT, 1.2, { opacity: 0.35 }),
    path(left.walls[0] ?? '', '#43464d'),
    path(left.walls[1] ?? '', '#3c3f46'),
    path(right.walls[0] ?? '', '#3e4148'),
    path(right.walls[1] ?? '', '#474a51'),
    line(left.courses + right.courses, TOWN_JOINT, 1, { opacity: 0.6 }),
    path(left.cornices + right.cornices, '#5c616b'),
    path(left.windows + right.windows, '#111317'),
    path(left.sills + right.sills, '#6a6f78', { opacity: 0.7 }),
    path(left.doors + right.doors, '#0b0c0e'),
    // Ribs over the street, nearest last.
    ...[uOf(4.6), uOf(3.1), uOf(1.7), uOf(0.6)].map((u) => {
      const [xl, yl] = at(L, u, -0.02);
      const [xr, yr] = at(R, u, 0.04);
      const y = Math.max(yl, yr);
      const k = 1 - u;
      return lakeRib(xl, xr, y, (xr - xl) * 0.42, 18 + 50 * k * k, '#353941');
    }),
    // The street: paving running into the distance, and the canal under the right-hand houses.
    path(streetD, 'url(#adva-us-ground)'),
    g({ 'clip-path': 'url(#adva-us-street)' }, line(flagstones(cFar, V[0], V[1], 4206), '#1c1e22', 1.6), line(flagstones(cFar, V[0], V[1], 4206), '#6d727c', 1, { transform: 'translate(0 1.5)', opacity: 0.25 })),
    path(canal, 'url(#adva-us-canal)'),
    line(ripples(quayX(cFar) + 30, baseX(cNear) - 20, cFar + 20, cNear - 6, 16, 4207), '#5f7f8a', 1.1, { opacity: 0.35 }),
    path(`M${r1(baseX(cFar))} ${cFar}L${r1(baseX(cNear))} ${cNear}L${r1(baseX(cNear) - 26)} ${cNear}L${r1(baseX(cFar) - 4)} ${cFar}Z`, '#1d2226'),
    line(`M${r1(quayX(cFar))} ${cFar}L${r1(quayX(cNear))} ${cNear}H${r1(baseX(cNear))}`, WALL_LIT, 2, { opacity: 0.4 }),
    path(`M${r1(quayX(cNear))} ${cNear}H${r1(baseX(cNear))}L${R.x} ${R.base}H${r1(quayX(cNear) + 30)}Z`, '#3b3e44'),
    // Puddles holding the lights.
    path(ell(470, 820, 90, 10) + ell(860, 700, 60, 6) + ell(1180, 860, 110, 12), '#1c262b', { opacity: 0.7 }),
    // The near left house with the deep doorway.
    rect(0, L.top, L.x, L.base - L.top, '#454850'),
    line(masonry(0, L.top + 30, L.x, L.base - L.top - 30, 26, 58, 4208), TOWN_JOINT, 1.3),
    rect(0, L.top, L.x + 10, 30, '#5c616b'),
    line(`M0 ${L.top + 1}H${L.x + 10}V${L.top + 30}`, WALL_LIT, 1.4, { opacity: 0.4 }),
    path(box(60, 130, 70, 100) + box(250, 130, 70, 100), '#111317'),
    path(box(52, 230, 86, 10) + box(242, 230, 86, 10), '#6a6f78'),
    line(weedHang(0, L.x, L.top + 32, 18, 26, 4209) + weedHang(50, 330, 242, 10, 20, 4210), WEED, 1.3, { opacity: 0.7 }),
    line(`M0 300Q200 296 ${L.x} 304`, SILT_LINE, 1.4, { opacity: 0.25 }),
    archRing(ox, ow, oSpring, doorBottom, 30, 11, '#585d66'),
    path(archD(ox, ow, oSpring, doorBottom) + 'Z', 'url(#adva-us-recess)'),
    path(`M${ox + ow} ${oSpring}L${ox + ow - 26} ${oSpring + 30}V${doorBottom - 30}L${ox + ow} ${doorBottom}Z`, '#26292e'),
    path(`M${ox + 30} ${doorBottom - 30}V${oSpring + 50}Q${ox + 30} ${oSpring + 8} ${ox + 72} ${oSpring + 8}Q${ox + ow - 26} ${oSpring + 8} ${ox + ow - 26} ${oSpring + 50}V${doorBottom - 30}Z`, '#060708'),
    path(`M${ox + 30} ${doorBottom - 30}V${oSpring + 54}L${ox + 64} ${oSpring + 46}V${doorBottom - 26}Z`, '#2a2019'),
    path(`M${ox} ${doorBottom}L${ox + 30} ${doorBottom - 30}H${ox + ow - 26}L${ox + ow} ${doorBottom}Z`, '#30333a'),
    path(box(ox - 20, doorBottom, ow + 40, 12), '#5f6571'),
    line(`M${ox - 20} ${doorBottom + 1}h${ow + 40}`, WALL_LIT, 1.5, { opacity: 0.5 }),
    line(archD(ox, ow, oSpring, doorBottom), RIM, 2.5, { opacity: 0.7 }),
    // The narrow house across the street, between its taller neighbours.
    rect(R.x - 6, 110, 1606 - R.x, R.base - 110, '#3d4047'),
    line(masonry(R.x - 6, 110, 1606 - R.x, R.base - 110, 26, 50, 4216), TOWN_JOINT, 1.2),
    path(box(hx1 + 16, 200, 30, 70) + box(hx1 + 16, 420, 30, 70), '#111317'),
    path(gable, '#4d4a4c'),
    line(masonry(hx0, hTop - 60, hx1 - hx0, R.base - hTop + 60, 24, 44, 4211), '#2f2c2f', 1.2, { opacity: 0.8 }),
    line(`M${hx0} ${R.base}V${hTop + 60}H${hx0 + 30}V${hTop + 20}H${hx0 + 60}V${hTop - 20}H${hx0 + 90}V${hTop - 60}H${hx1 - 90}`, RIM, 2.5, { opacity: 0.6 }),
    path(box(hx0 + 100, hTop - 30, 40, 50) + box(hx0 + 40, 260, 44, 64) + box(hx1 - 84, 260, 44, 64) + box(hx1 - 70, 430, 40, 70), '#121317'),
    ellipse(hw.x + hw.w / 2, hw.y + hw.h / 2, 110, 90, 'url(#adva-us-lamp)'),
    rect(hw.x - 6, hw.y - 6, hw.w + 12, hw.h + 12, '#2a211a'),
    rect(hw.x, hw.y, hw.w, hw.h, '#5c4630'),
    ellipse(hw.x + hw.w / 2, hw.y + hw.h * 0.62, 12, 16, '#d9a35c', { opacity: 0.8 }),
    ellipse(hw.x + hw.w / 2, hw.y + hw.h * 0.62, 4, 7, '#ffe2a8'),
    line(seg(hw.x + hw.w / 2, hw.y, hw.x + hw.w / 2, hw.y + hw.h) + seg(hw.x, hw.y + hw.h * 0.45, hw.x + hw.w, hw.y + hw.h * 0.45), '#2a211a', 4),
    rect(hw.x - 10, hw.y + hw.h + 5, hw.w + 20, 7, '#5a554f'),
    path(`M${hDoor.x} ${R.base}V${hDoor.top + 40}Q${hDoor.x} ${hDoor.top} ${hDoor.x + hDoor.w / 2} ${hDoor.top}Q${hDoor.x + hDoor.w} ${hDoor.top} ${hDoor.x + hDoor.w} ${hDoor.top + 40}V${R.base}Z`, '#3a2c21'),
    line(boards(hDoor.x, hDoor.top, hDoor.w, R.base - hDoor.top, 23, 4212, true).seams, '#241a13', 2),
    line(`M${hDoor.x} ${R.base}V${hDoor.top + 40}Q${hDoor.x} ${hDoor.top} ${hDoor.x + hDoor.w / 2} ${hDoor.top}Q${hDoor.x + hDoor.w} ${hDoor.top} ${hDoor.x + hDoor.w} ${hDoor.top + 40}V${R.base}`, RIM, 2, { opacity: 0.55 }),
    line(`M${hx0} 340H${hx1}M${hx0} 560H${hx1}`, '#625e60', 3),
    line(weedHang(hx0, hx1, 343, 14, 22, 4213) + weedHang(hx0, hx1, 563, 14, 18, 4214), WEED, 1.3, { opacity: 0.7 }),
    // Barrels by the doorway, a hanging sign with a fish on it, a dead street lamp.
    barrel(408, 778, 46, 64, 4217),
    barrel(452, 768, 40, 56, 4218),
    line('M400 170h70M410 170l20 -14M452 170v14M412 170v14', IRON, 4),
    path('M398 184h68v52h-68Z', '#4a3828'),
    g({ opacity: 0.8 }, creature('fish', 434, 210, 1, '#2a2019')),
    line('M398 185h68', '#8a6c4e', 1.4),
    line(`M1250 ${R.base}V560M1250 560h-24v12`, IRON, 5),
    path('M1216 572h20l-3 26h-14Z', '#1d2025'),
    // The Watch and their lights.
    lightCone('adva-us-beam-a', watchA.lx, watchA.ly, aPos.to[0], aPos.to[1], aPos.spread, BEAM),
    lightCone('adva-us-beam-b', watchB.lx, watchB.ly, bTo[0], bTo[1], bWater ? 70 : 130, BEAM),
    ellipse(aPos.to[0], aPos.to[1], aPos.spread * 1.1, aPos.spread * 0.18, 'url(#adva-us-glow)'),
    ellipse(bTo[0], bTo[1], bWater ? 90 : 150, bWater ? 16 : 24, 'url(#adva-us-glow)'),
    ellipse(watchA.lx, watchA.ly, 60, 60, 'url(#adva-us-glow)'),
    ellipse(watchB.lx, watchB.ly, 60, 60, 'url(#adva-us-glow)'),
    watchB.el,
    watchA.el,
    // The way back to the stair: a worn sill across the street, our own prints in the silt beyond it.
    path('M600 900L622 808H978L1000 900Z', '#3c3f45'),
    path('M622 808L630 790H970L978 808Z', '#5c616b'),
    line(range(5).map((i) => seg(640 + i * 80, 808, 620 + i * 90, 900)).join(''), '#2a2d32', 1.6),
    line('M630 790H970', RIM, 2.2, { opacity: 0.7 }),
    path(soles([[700, 850, 1], [760, 876, 1.1], [840, 838, 1], [900, 866, 1.1], [760, 770, 0.8], [820, 752, 0.75]]), '#2a2d32', { opacity: 0.6 }),
    ellipse(800, 900, 520, 260, 'url(#adva-us-ours)'),
    drips([[520, 120, 860], [1120, 160, 880], [300, 180, 870]], 4215),
    rect(0, 0, 1600, 900, 'url(#adva-us-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// The night keeper's house

export function keeperHouse(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.house;
  const floorY = 700;
  const gaffHere = !has(state, 'gaff');
  const he = s.hearth;
  const ec = s.echo;
  const gf = s.gaff;
  const dr = s.door;
  const sq = s.square;

  // Floorboards running to a vanishing point.
  const floorLines = range(30)
    .map((i) => {
      const xb = -900 + i * 120;
      return seg(800 + (xb - 800) * 0.3, floorY, xb, 900);
    })
    .join('');

  // The hearth: a stone chimney breast, the mantel, a firebox full of old ash.
  const cbx = he.x - 10;
  const cbw = he.w + 20;
  const mantelY = he.y + 30;
  const fbx = he.x + 50;
  const fbw = he.w - 100;
  const fbTop = mantelY + 70;
  const firebox = `M${fbx} ${floorY}V${fbTop + 40}Q${fbx} ${fbTop} ${fbx + 40} ${fbTop}H${fbx + fbw - 40}Q${fbx + fbw} ${fbTop} ${fbx + fbw} ${fbTop + 40}V${floorY}Z`;

  // The table and the echo sitting at it.
  const tx0 = 590;
  const tx1 = 930;
  const tTop = 560;
  const ecx = ec.x + ec.w / 2;

  // The gaff on two pegs.
  const gx = gf.x + 64;
  const gBottom = gf.y + gf.h - 6;

  // The door to the street.
  const ddx = dr.x + 22;
  const ddw = dr.w - 44;
  const ddTop = dr.y + 26;
  const doorB = boards(ddx, ddTop, ddw, floorY - ddTop, 26, 4301, true);

  // The way down to the back door: steps in the floor.
  const wellD = `M${sq.x + 10} ${sq.y + sq.h + 4}H${sq.x + sq.w - 10}L${sq.x + sq.w - 44} ${sq.y + 14}H${sq.x + 44}Z`;

  return g(
    { class: 'adva-keeper-house' },
    defs(
      linear('adva-uh-wall', [[0, '#3a3834'], [1, '#4f4b44']]),
      linear('adva-uh-floor', [[0, '#3a2e23'], [1, '#231b14']]),
      linear('adva-uh-soot', [[0, '#050505'], [1, '#1e1b18']]),
      linear('adva-uh-lake', LAKE),
      radial('adva-uh-lakeglow', LAKE_GLOW),
      linear('adva-uh-gaff', [[0, '#8a6a48'], [0.5, '#6b4f36'], [1, '#3f2e21']], false),
      radial('adva-uh-echo', [[0, ECHO, 0.4], [0.5, ECHO, 0.12], [1, ECHO, 0]]),
      radial('adva-uh-below', [[0, '#7fb5b3', 0.3], [1, '#7fb5b3', 0]]),
      radial('adva-uh-lamp', CARRIED_GLOW),
      radial('adva-uh-vignette', VIGNETTE),
      clip('adva-uh-win', box(1170, 160, 90, 110))
    ),
    // Plastered walls under a beamed ceiling.
    rect(0, 0, 1600, floorY, 'url(#adva-uh-wall)'),
    line(cracks(0, 1600, 120, 520, 9, 4302), '#2c2a27', 1.4, { opacity: 0.6 }),
    path(range(14).map((i) => box(hash(i, 4303) * 1560, 90 + hash(i, 4304) * 420, 20 + hash(i, 4305) * 50, 12 + hash(i, 4306) * 26)).join(''), '#3a3631', { opacity: 0.5 }),
    rect(0, 560, 1600, floorY - 560, '#3b2e23'),
    line(boards(0, 560, 1600, floorY - 560, 36, 4307, true).seams, '#241a13', 1.6),
    rect(0, 556, 1600, 8, '#4f3c2c'),
    line('M0 557H1600', OAK_LIT, 1.3, { opacity: 0.45 }),
    rect(0, 0, 1600, 70, '#211912'),
    path(range(6).map((i) => box(i * 300 - 20, 60, 46, 34)).join(''), '#2e231a'),
    line(range(6).map((i) => seg(i * 300 - 20, 61, i * 300 + 26, 61)).join(''), OAK_LIT, 1.2, { opacity: 0.4 }),
    path('M0 70l90 0l-90 70Z M1600 70l-90 0l90 70Z', 'none', { stroke: '#9a9690', 'stroke-width': 0.8, opacity: 0.35 }),
    line('M0 92l40 0M0 116l20 -10M1600 92l-40 0M1600 116l-20 -10', '#9a9690', 0.8, { opacity: 0.35 }),
    // A small window onto the street: the lake hangs dark beyond it.
    g({ 'clip-path': 'url(#adva-uh-win)' }, lakeAbove('adva-uh-lake', 'adva-uh-lakeglow', 1170, 160, 1260, 270, 4308), path('M1170 270V236L1196 230V220L1230 214V270Z', '#2b2e34')),
    rect(1164, 154, 102, 122, 'none', { stroke: '#2a211a', 'stroke-width': 10 }),
    line('M1215 160V270M1170 215H1260', '#2a211a', 4),
    rect(1156, 276, 118, 8, '#4f3c2c'),
    // A clock stopped a hundred years ago.
    ellipse(960, 200, 40, 40, '#3f2e21'),
    ellipse(960, 200, 32, 32, '#b6ad98'),
    line(range(12).map((i) => seg(960 + 26 * Math.cos((i * Math.PI) / 6), 200 + 26 * Math.sin((i * Math.PI) / 6), 960 + 30 * Math.cos((i * Math.PI) / 6), 200 + 30 * Math.sin((i * Math.PI) / 6))).join(''), '#3f2e21', 2),
    line('M960 200L960 178M960 200L976 206', '#1d1712', 3),
    path('M950 240h20v60h-20Z', '#3f2e21'),
    ellipse(960, 296, 12, 12, '#8f7440'),
    // The hearth.
    rect(cbx, 70, cbw, floorY - 70, '#5d5953'),
    line(masonry(cbx, 70, cbw, floorY - 70, 30, 52, 4309), '#3a3733', 1.4),
    path(`M${cbx + 40} 70V${mantelY}H${cbx + cbw - 40}V70Z`, '#2b2724', { opacity: 0.25 }),
    path(firebox, 'url(#adva-uh-soot)'),
    path(`M${fbx + 20} ${floorY}Q${fbx + fbw / 2} ${floorY - 46} ${fbx + fbw - 20} ${floorY}Z`, '#7b7770'),
    path(pebbles(fbx + 30, fbx + fbw - 30, floorY - 26, floorY - 4, 14, 4310, 5), '#a19c93'),
    path(`M${fbx + 60} ${floorY - 22}l70 -14l4 10l-70 14Z M${fbx + 120} ${floorY - 30}l50 10l-2 10l-50 -10Z`, '#1b1714'),
    line(`M${fbx + 34} ${floorY}V${floorY - 50}h12M${fbx + fbw - 34} ${floorY}V${floorY - 50}h-12`, IRON, 6),
    line(`M${fbx + 30} ${fbTop + 10}V${fbTop + 30}H${fbx + 110}V${fbTop + 70}`, IRON, 4),
    path(`M${fbx + 90} ${fbTop + 70}h40l-6 40q-14 8 -28 0Z`, '#24272c'),
    rect(he.x - 20, floorY, he.w + 40, 16, '#5f5a53'),
    line(`M${he.x - 20} ${floorY + 1}h${he.w + 40}`, '#a19c93', 1.5, { opacity: 0.6 }),
    // The mantel with the toy boat, a candlestick and a tin.
    rect(he.x - 24, mantelY, he.w + 48, 22, OAK),
    line(grain(he.x - 24, mantelY + 3, he.w + 48, 16, 2, 4311), OAK_DARK, 1.2),
    path(`M${he.x - 10} ${mantelY + 22}l14 0l0 30Z M${he.x + he.w + 10} ${mantelY + 22}l-14 0l0 30Z`, OAK_DARK),
    path(`M${he.x + 110} ${mantelY}l-10 -16h76l-10 16Z`, '#7a5a3c'),
    line(`M${he.x + 138} ${mantelY - 16}V${mantelY - 74}`, '#5a4030', 3),
    path(`M${he.x + 140} ${mantelY - 72}l30 46h-30Z`, PAPER),
    path(`M${he.x + 136} ${mantelY - 66}l-22 38h22Z`, '#c4b796'),
    line(`M${he.x + 100} ${mantelY - 16}h76`, '#3f2e21', 2),
    path(`M${he.x + 236} ${mantelY}v-10h18v10Z M${he.x + 241} ${mantelY - 10}v-40h8v40Z`, '#8f7440'),
    path(`M${he.x + 30} ${mantelY}v-24h36v24Z`, '#5f676c'),
    line(`M${he.x + 30} ${mantelY - 24}h36`, '#9aa2a8', 1.4, { opacity: 0.6 }),
    line(`M${he.x - 24} ${mantelY + 1}h${he.w + 48}`, RIM, 2.5, { opacity: 0.8 }),
    line(`M${he.x + 100} ${mantelY - 16}l10 16h56l10 -16M${he.x + 140} ${mantelY - 72}l30 46`, RIM, 1.5, { opacity: 0.7 }),
    line(firebox.slice(0, -1), RIM, 2, { opacity: 0.5 }),
    // The coat on its peg by the door.
    path('M1262 296h20v10h-20Z', OAK_DARK),
    path('M1272 304q-36 6 -42 40l-12 230q34 16 58 0q24 16 58 0l-12 -230q-6 -34 -42 -40Z', '#2f3644'),
    path('M1272 304l-18 40l18 26l18 -26Z', '#232936'),
    line('M1272 370V572M1252 420l-4 120M1292 420l4 120', '#1f2430', 2),
    path(range(4).map((i) => ell(1280, 390 + i * 40, 3, 3)).join(''), '#8f7440'),
    // The door to the street.
    rect(ddx - 18, ddTop - 18, ddw + 36, floorY - ddTop + 18, '#3a2c21'),
    rect(ddx, ddTop, ddw, floorY - ddTop, '#4f3a29'),
    line(doorB.seams, '#2a1f17', 2.5),
    line(doorB.grain, '#3c2c20', 1.2),
    path(box(ddx, ddTop + 50, ddw, 14) + box(ddx, floorY - 90, ddw, 14), '#2b2724'),
    line(`M${ddx + ddw - 30} ${ddTop + 190}h24M${ddx + ddw - 18} ${ddTop + 190}v16`, '#8d8f93', 3),
    line(`M${ddx} ${floorY}V${ddTop}H${ddx + ddw}V${floorY}`, RIM, 2.5, { opacity: 0.7 }),
    // The gaff on the wall, leaning on two pegs (or, once taken, the pegs and the pale mark where it hung for a century).
    g(
      { transform: `translate(${gx + 40} ${gBottom}) rotate(-9)` },
      path(ell(10, -120, 7, 7) + ell(10, -380, 7, 7), OAK_DARK),
      gaffHere
        ? g(
            {},
            path('M-6 0L-7 -470H7L6 0Z', SHADOW, { opacity: 0.3, transform: 'translate(10 6)' }),
            path('M-6 0L-7 -470H7L6 0Z', 'url(#adva-uh-gaff)'),
            path(box(-7, -22, 14, 22) + box(-9, -478, 18, 28), IRON),
            line('M0 -478V-512M0 -466q-32 0 -32 -32q0 -16 12 -20', IRON, 7),
            path('M-26 -524l-6 -10l14 4Z M-4 -510l4 -14l4 14Z', IRON),
            line(range(3).map((i) => seg(-8, -478 + i * 9, 8, -478 + i * 9)).join(''), '#4a5058', 1.4),
            line('M-6 0L-7 -470M-2 -480V-508M-2 -470q-26 0 -26 -28', RIM, 2, { opacity: 0.85 })
          )
        : g(
            {},
            path('M-7 0L-8 -478H8L7 0Z', '#8c877d', { opacity: 0.3 }),
            line('M0 -478V-512M0 -466q-32 0 -32 -32q0 -16 12 -20', '#8c877d', 6, { opacity: 0.25 }),
            line(ell(10, -120, 7, 7) + ell(10, -380, 7, 7), RIM, 1.5, { opacity: 0.5 })
          )
    ),
    // The floor.
    rect(0, floorY, 1600, 900 - floorY, 'url(#adva-uh-floor)'),
    rect(0, floorY, 1600, 4, '#1c1712'),
    line(floorLines, '#1a130e', 2.2),
    line(grain(0, floorY + 20, 1600, 180, 10, 4312), '#2e241b', 1.2, { opacity: 0.6 }),
    ellipse(760, 760, 300, 46, '#5a4038', { opacity: 0.7 }),
    line(ell(760, 760, 280, 40) + ell(760, 760, 240, 32), '#7a5a48', 2, { opacity: 0.6 }),
    // The way down to the old square: steps through the floor, the hatch thrown back, lake-light rising.
    ellipse(sq.x + sq.w / 2, sq.y + 80, 240, 110, 'url(#adva-uh-below)'),
    stairWell(sq.x + 10, sq.x + sq.w - 10, sq.y + sq.h + 4, sq.y + 14, 34, 5, 4313),
    path(wellD, '#7fb5b3', { opacity: 0.06 }),
    path(`M${sq.x + 44} ${sq.y + 14}H${sq.x + sq.w - 44}L${sq.x + sq.w - 60} ${sq.y - 30}H${sq.x + 60}Z`, '#4f3a29'),
    line(range(5).map((i) => seg(sq.x + 70 + i * 44, sq.y - 30, sq.x + 56 + i * 48, sq.y + 14)).join(''), '#2a1f17', 1.6),
    path(box(sq.x + 80, sq.y + 4, 30, 10) + box(sq.x + sq.w - 110, sq.y + 4, 30, 10), IRON),
    line(ell(sq.x + sq.w / 2, sq.y - 14, 14, 6), IRON, 4),
    line(`M${sq.x + 60} ${sq.y - 30}H${sq.x + sq.w - 60}`, OAK_LIT, 1.3, { opacity: 0.5 }),
    line(`M${sq.x + 6} ${sq.y + sq.h + 4}L${sq.x + 44} ${sq.y + 14}H${sq.x + sq.w - 44}L${sq.x + sq.w - 6} ${sq.y + sq.h + 4}`, RIM, 2.5, { opacity: 0.7 }),
    // The table, a chair, and the echo of the night keeper sitting where he sat, his arms on the open log.
    ellipse(ecx, ec.y + 170, 180, 230, 'url(#adva-uh-echo)'),
    path(`M${ecx - 62} ${tTop}V330Q${ecx} 312 ${ecx + 62} 330V${tTop}h-10V346Q${ecx} 332 ${ecx - 52} 346V${tTop}Z`, '#3a2c21'),
    line(`M${ecx - 62} ${tTop}V330Q${ecx} 312 ${ecx + 62} 330V${tTop}`, OAK_LIT, 1.2, { opacity: 0.4 }),
    g(
      {},
      path(`M${ecx - 40} ${floorY}Q${ecx - 52} 650 ${ecx - 60} ${tTop + 30}H${ecx + 60}Q${ecx + 52} 650 ${ecx + 40} ${floorY}Q${ecx + 20} 680 ${ecx} ${floorY - 6}Q${ecx - 20} 680 ${ecx - 40} ${floorY}Z`, ECHO, { opacity: 0.1 }),
      path(`M${ecx - 66} ${tTop + 30}Q${ecx - 72} 452 ${ecx - 50} 410Q${ecx - 28} 394 ${ecx} 394Q${ecx + 28} 394 ${ecx + 50} 410Q${ecx + 72} 452 ${ecx + 66} ${tTop + 30}Z`, ECHO, { opacity: 0.3 }),
      path(`M${ecx - 28} 396L${ecx - 14} 430L${ecx} 402L${ecx + 14} 430L${ecx + 28} 396Q${ecx} 384 ${ecx - 28} 396Z`, '#8296a6', { opacity: 0.45 }),
      line(`M${ecx} 402V${tTop}M${ecx - 46} 470Q${ecx - 30} 440 ${ecx - 12} 432`, '#7f93a3', 1.6, { opacity: 0.5 }),
      path(range(3).map((i) => ell(ecx + 10, 450 + i * 30, 3, 3)).join(''), '#e6eef2', { opacity: 0.45 }),
      path(`M${ecx - 8} 394v-14h16v14Z`, ECHO, { opacity: 0.3 }),
      ellipse(ecx, 350, 25, 31, ECHO, { opacity: 0.36 }),
      path(`M${ecx - 29} 338Q${ecx - 27} 306 ${ecx} 304Q${ecx + 27} 306 ${ecx + 29} 338Q${ecx} 330 ${ecx - 29} 338Z M${ecx - 31} 338q31 -8 62 0q-31 6 -62 0Z`, '#8a9eae', { opacity: 0.5 }),
      line(`M${ecx - 13} 352q5 3 10 0M${ecx + 3} 352q5 3 10 0M${ecx - 8} 370q8 -4 16 0`, '#4f6272', 1.8, { opacity: 0.6 }),
      line(`M${ecx - 66} ${tTop + 30}Q${ecx - 72} 452 ${ecx - 50} 410Q${ecx - 28} 394 ${ecx} 394Q${ecx + 28} 394 ${ecx + 50} 410Q${ecx + 72} 452 ${ecx + 66} ${tTop + 30}M${ecx - 25} 350a25 31 0 0 1 50 0`, '#eef4f7', 1.4, { opacity: 0.45 }),
      line(`M${ecx - 20} 302q-10 -30 6 -50t0 -46M${ecx + 14} 300q14 -26 0 -48t8 -40M${ecx + 52} 410q24 -30 14 -60M${ecx - 52} 412q-20 -26 -10 -56`, ECHO, 1.4, { opacity: 0.22 })
    ),
    line(`M${ecx - 50} 410Q${ecx - 28} 394 ${ecx} 394Q${ecx + 28} 394 ${ecx + 50} 410M${ecx - 29} 338Q${ecx - 27} 306 ${ecx} 304Q${ecx + 27} 306 ${ecx + 29} 338`, RIM, 1.6, { opacity: 0.55 }),
    ellipse((tx0 + tx1) / 2, floorY + 4, 190, 10, SHADOW, { opacity: 0.45 }),
    path(box(tx0 + 20, tTop + 40, 18, floorY - tTop - 40) + box(tx1 - 38, tTop + 40, 18, floorY - tTop - 40), '#33261b'),
    path(`M${tx0} ${tTop + 40}L${tx0 + 26} ${tTop}H${tx1 - 26}L${tx1} ${tTop + 40}Z`, '#6b4f38'),
    line(grain(tx0 + 30, tTop + 4, tx1 - tx0 - 60, 32, 3, 4315), '#4a3626', 1.2),
    rect(tx0 - 4, tTop + 40, tx1 - tx0 + 8, 22, OAK),
    line(`M${tx0 - 4} ${tTop + 41}h${tx1 - tx0 + 8}`, OAK_LIT, 1.4, { opacity: 0.6 }),
    path(`M${ecx - 70} ${tTop + 30}l10 -24l70 2l-6 26Z`, PAPER),
    path(`M${ecx + 4} ${tTop + 34}l6 -26l70 -2l4 24Z`, '#cbbf9e'),
    line(range(4).map((i) => seg(ecx - 58 + i * 2, tTop + 12 + i * 5, ecx - 8, tTop + 13 + i * 5) + seg(ecx + 16, tTop + 12 + i * 5, ecx + 70 - i, tTop + 11 + i * 5)).join(''), FADED_INK, 1, { opacity: 0.6 }),
    path(`M${ecx + 100} ${tTop + 30}v-30h26v30Z`, '#6a737a'),
    line(`M${ecx + 126} ${tTop + 8}q12 0 12 10q0 8 -12 8`, '#6a737a', 3),
    path(`M${ecx - 130} ${tTop + 30}v-8h22v8Z M${ecx - 123} ${tTop + 22}v-26h8v26Z`, '#8f7440'),
    // His forearms on the table, hands resting on the log.
    line(`M${ecx - 58} 430Q${ecx - 76} 500 ${ecx - 58} ${tTop + 12}L${ecx - 22} ${tTop + 20}M${ecx + 58} 430Q${ecx + 76} 500 ${ecx + 58} ${tTop + 12}L${ecx + 22} ${tTop + 20}`, ECHO, 18, { opacity: 0.28 }),
    path(ell(ecx - 18, tTop + 20, 12, 7) + ell(ecx + 18, tTop + 20, 12, 7), ECHO, { opacity: 0.4 }),
    line(`M${ecx - 58} 430Q${ecx - 76} 500 ${ecx - 58} ${tTop + 12}M${ecx + 58} 430Q${ecx + 76} 500 ${ecx + 58} ${tTop + 12}`, '#eef4f7', 1.2, { opacity: 0.35, transform: 'translate(-8 0)' }),
    // Our lamp, and the room's dark edges.
    ellipse(760, 760, 760, 360, 'url(#adva-uh-lamp)'),
    rect(0, 0, 1600, 900, 'url(#adva-uh-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// The old square

/** The tower-and-key emblem cast into the bell: a little tower with battlements, a key across it. */
export function towerKey(x: number, y: number, k: number): { body: string; key: string } {
  const body = `M${x - 14 * k} ${y + 24 * k}V${y - 16 * k}h${6 * k}v${-6 * k}h${5 * k}v${6 * k}h${6 * k}v${-6 * k}h${5 * k}v${6 * k}h${6 * k}V${y + 24 * k}Z`;
  const key = ell(x - 24 * k, y + 6 * k, 7 * k, 7 * k) + seg(x - 17 * k, y + 6 * k, x + 26 * k, y + 6 * k) + `M${x + 18 * k} ${y + 6 * k}v${8 * k}M${x + 25 * k} ${y + 6 * k}v${10 * k}`;
  return { body, key };
}

export function oldSquare(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES['old-square'];
  const levered = isSet(state, 'gate-levered') || isSet(state, 'foundry-open');
  const open = isSet(state, 'foundry-open');
  const groundY = 600;

  // Cobbles in perspective rows.
  let cobbles = '';
  for (let y = groundY + 6, row = 0; y < 910; row++) {
    const ry = 2.5 + (y - groundY) * 0.05;
    const rx = ry * 2.2;
    for (let x = -rx + (row % 2) * rx * 1.15, i = 0; x < 1620; x += rx * 2.6, i++) {
      if (hash(i, row + 4400) < 0.2) continue;
      cobbles += ell(x + (hash(i, row) - 0.5) * rx * 0.5, y, rx * (0.8 + hash(i, row + 60) * 0.3), ry);
    }
    y += ry * 2.4;
  }

  // The keeper's house, its back door onto the square up a few steps.
  const ho = s.house;
  const hdx = ho.x + 40;
  const hdw = ho.w - 80;
  const hdTop = ho.y + 70;
  const hdBottom = ho.y + ho.h - 44;

  // The foundry and its gate.
  const ga = s.gate;
  const gx = ga.x + 40;
  const gw = ga.w - 80;
  const gSpring = ga.y + gw / 2 + 20;
  const gBottom = ga.y + ga.h;
  const gr = grille(gx, gw, gSpring, gBottom, open);
  const gateD = archD(gx, gw, gSpring, gBottom) + 'Z';
  const barY = gBottom - 190;

  // The bell, lying on its side.
  const b = s.bell;
  const bcx = b.x + b.w / 2 + 10;
  const bcy = b.y + b.h / 2 + 40;
  const bellD = 'M-58 -150Q-88 -150 -90 -108Q-90 -56 -94 -10Q-102 70 -150 118Q-162 134 -146 140H146Q162 134 150 118Q102 70 94 -10Q90 -56 90 -108Q88 -150 58 -150Z';
  const tk = towerKey(0, 0, 2);
  const crack = 'M52 140L44 104L58 70L40 30L50 -6L34 -40L42 -80L30 -118L34 -150';

  return g(
    { class: 'adva-old-square' },
    defs(
      linear('adva-uq-lake', LAKE),
      radial('adva-uq-lakeglow', LAKE_GLOW),
      linear('adva-uq-ground', [[0, '#3a3834'], [1, '#26241f']]),
      linear('adva-uq-bronze', [[0, '#3c3a2a'], [0.35, '#7a6a3e'], [0.55, '#9a8450'], [1, '#3a3426']], false),
      linear('adva-uq-mouth', [[0, '#050505'], [1, '#1d1a12']], false),
      linear('adva-uq-dark', [[0, '#050607'], [1, '#121315']]),
      ...(open ? [linear('adva-uq-foundry', [[0, '#0d0d0e'], [0.6, '#24201b'], [1, '#3a3026']])] : []),
      radial('adva-uq-cold', [[0, '#d88a4a', 0.12], [1, '#d88a4a', 0]]),
      radial('adva-uq-backglow', [[0, ECHO, 0.35], [1, ECHO, 0]]),
      radial('adva-uq-lamp', CARRIED_GLOW),
      radial('adva-uq-vignette', VIGNETTE),
      clip('adva-uq-gate', gateD)
    ),
    rect(0, 0, 1600, 900, VAULT_DARK),
    lakeAbove('adva-uq-lake', 'adva-uq-lakeglow', 0, 0, 1600, groundY, 4401),
    // The vault over the square: a great arch at the back, diagonal ribs to a boss overhead.
    lakeRib(70, 1530, groundY - 30, 470, 40, '#383c44'),
    line('M800 -60Q300 120 -40 620M800 -60Q1300 120 1640 620', '#2f333a', 64),
    line('M800 -60Q300 120 -40 620M800 -60Q1300 120 1640 620', TOWN_JOINT, 64, { 'stroke-dasharray': '2 44', 'stroke-linecap': 'butt' }),
    line('M790 -20Q300 160 -40 660M810 -20Q1300 160 1640 660', WALL_LIT, 1.6, { opacity: 0.35 }),
    line('M800 -60Q300 120 -40 620M800 -60Q1300 120 1640 620', LAKE_GLINT, 1.2, { opacity: 0.25, transform: 'translate(0 -32)' }),
    // Houses across the square, small under the arch.
    path('M280 600V420L360 370L440 420V400H520V360L560 330L600 360V380H680V420L740 380L800 420H880V350L930 310L980 350V380L1050 340L1100 380V420H1200V600Z', '#34373e'),
    line('M280 470H1200M280 520H1200M280 560H1200', '#2a2d33', 1.2),
    path(box(320, 450, 16, 22) + box(372, 450, 16, 22) + box(440, 430, 16, 22) + box(540, 400, 14, 22) + box(620, 400, 14, 22) + box(700, 440, 14, 22) + box(760, 440, 14, 22) + box(900, 380, 14, 22) + box(940, 380, 14, 22) + box(1020, 420, 16, 24) + box(1070, 420, 16, 24) + box(1120, 460, 16, 22) + box(1150, 520, 18, 80) + box(820, 530, 22, 70) + box(480, 530, 20, 70), '#111317'),
    line('M280 420L360 370L440 420M520 360L560 330L600 360M680 420L740 380L800 420M880 350L930 310L980 350M1000 380L1050 340L1100 380', WALL_LIT, 1.2, { opacity: 0.3 }),
    path(box(260, 580, 960, 24), '#2b2d32'),
    path(box(120, 520, 40, 80) + box(1440, 520, 40, 80), '#43474f'),
    // The ground: cobbles, puddles of lake-light.
    rect(0, groundY, 1600, 900 - groundY, 'url(#adva-uq-ground)'),
    path(cobbles, '#4f4c46', { opacity: 0.85 }),
    line(cobbles, '#7a766c', 0.8, { opacity: 0.25, transform: 'translate(0 -1)' }),
    path(ell(380, 780, 120, 12) + ell(1080, 700, 90, 9) + ell(1260, 850, 140, 14), '#1e2a2e', { opacity: 0.8 }),
    line(ell(380, 780, 50, 5) + ell(1080, 700, 30, 3), '#9fc4c8', 1, { opacity: 0.4 }),
    // The night keeper's house: its back door up three steps, a pale glow in the window.
    rect(0, 140, ho.x + ho.w + 20, ho.y + ho.h - 140, '#4a4648'),
    line(masonry(0, 140, ho.x + ho.w + 20, ho.y + ho.h - 140, 26, 50, 4402), '#2f2c2f', 1.3),
    path(`M-20 150L${ho.x + ho.w + 40} 150L${ho.x + ho.w + 10} 110H-20Z`, '#3a3438'),
    line(`M-20 150H${ho.x + ho.w + 40}`, WALL_LIT, 1.4, { opacity: 0.4 }),
    ellipse(ho.x + ho.w / 2, 260, 90, 70, 'url(#adva-uq-backglow)'),
    rect(ho.x + ho.w / 2 - 30, 220, 60, 76, '#2a3238'),
    rect(ho.x + ho.w / 2 - 30, 220, 60, 76, '#a9c0cc', { opacity: 0.35 }),
    line(`M${ho.x + ho.w / 2} 220v76M${ho.x + ho.w / 2 - 30} 256h60`, '#2a211a', 4),
    rect(ho.x + ho.w / 2 - 38, 214, 76, 88, 'none', { stroke: '#2a211a', 'stroke-width': 6 }),
    path(box(hdx - 20, hdTop - 20, hdw + 40, hdBottom - hdTop + 20), '#5c5d62'),
    path(`M${hdx} ${hdBottom}V${hdTop + 40}Q${hdx} ${hdTop} ${hdx + hdw / 2} ${hdTop}Q${hdx + hdw} ${hdTop} ${hdx + hdw} ${hdTop + 40}V${hdBottom}Z`, '#3f2e21'),
    line(boards(hdx, hdTop, hdw, hdBottom - hdTop, 25, 4403, true).seams, '#241a13', 2),
    path(box(hdx, hdTop + 60, hdw, 12) + box(hdx, hdBottom - 70, hdw, 12), '#2b2724'),
    line(ell(hdx + hdw - 22, hdTop + 130, 7, 7), '#a8823b', 3),
    path(box(ho.x + 10, hdBottom, ho.w - 20, 14) + box(ho.x, hdBottom + 14, ho.w, 15) + box(ho.x - 10, hdBottom + 29, ho.w + 20, 15), '#6a6f78'),
    line(`M${ho.x + 10} ${hdBottom + 1}h${ho.w - 20}M${ho.x} ${hdBottom + 15}h${ho.w}M${ho.x - 10} ${hdBottom + 30}h${ho.w + 20}`, WALL_LIT, 1.5, { opacity: 0.55 }),
    line(`M${hdx} ${hdBottom}V${hdTop + 40}Q${hdx} ${hdTop} ${hdx + hdw / 2} ${hdTop}Q${hdx + hdw} ${hdTop} ${hdx + hdw} ${hdTop + 40}V${hdBottom}`, RIM, 2.5, { opacity: 0.7 }),
    // The foundry: brick walls, two stacks rising into the vault.
    rect(ga.x - 30, 160, 1630 - ga.x, gBottom - 160, '#4a3a33'),
    line(masonry(ga.x - 30, 170, 1630 - ga.x, gBottom - 170, 14, 34, 4404), '#30251f', 1),
    rect(ga.x - 40, 150, 1640 - ga.x, 20, '#3a2d27'),
    path(box(ga.x - 10, -20, 60, 172) + box(ga.x + ga.w - 30, -20, 70, 172), '#45352e'),
    line(masonry(ga.x - 10, -20, 60, 172, 14, 30, 4405) + masonry(ga.x + ga.w - 30, -20, 70, 172, 14, 30, 4406), '#2c221d', 1),
    line(`M${ga.x - 10} -20V152M${ga.x + ga.w - 30} -20V152`, '#8a7064', 1.4, { opacity: 0.4 }),
    line(`M${ga.x - 40} 151H1600`, '#8a7064', 1.4, { opacity: 0.4 }),
    // The gate: arch, darkness or the cold foundry behind, the bar, the iron leaves.
    archRing(gx, gw, gSpring, gBottom, 34, 13, '#5a4a42'),
    path(gateD, open ? 'url(#adva-uq-foundry)' : 'url(#adva-uq-dark)'),
    g(
      { 'clip-path': 'url(#adva-uq-gate)', opacity: open ? 1 : 0.35 },
      path(`M${gx + 20} ${gBottom}V${gBottom - 110}Q${gx + 20} ${gBottom - 170} ${gx + 80} ${gBottom - 170}Q${gx + 140} ${gBottom - 170} ${gx + 140} ${gBottom - 110}V${gBottom}Z M${gx + 150} ${gBottom}V${gBottom - 90}Q${gx + 150} ${gBottom - 140} ${gx + 200} ${gBottom - 140}Q${gx + 250} ${gBottom - 140} ${gx + 250} ${gBottom - 90}V${gBottom}Z`, '#2b2522'),
      path(`M${gx + 56} ${gBottom}V${gBottom - 60}Q${gx + 56} ${gBottom - 84} ${gx + 80} ${gBottom - 84}Q${gx + 104} ${gBottom - 84} ${gx + 104} ${gBottom - 60}V${gBottom}Z M${gx + 180} ${gBottom}V${gBottom - 50}Q${gx + 180} ${gBottom - 70} ${gx + 200} ${gBottom - 70}Q${gx + 220} ${gBottom - 70} ${gx + 220} ${gBottom - 50}V${gBottom}Z`, '#070606'),
      line(`M${gx + 20} ${gBottom - 110}Q${gx + 20} ${gBottom - 170} ${gx + 80} ${gBottom - 170}Q${gx + 140} ${gBottom - 170} ${gx + 140} ${gBottom - 110}M${gx + 150} ${gBottom - 90}Q${gx + 150} ${gBottom - 140} ${gx + 200} ${gBottom - 140}Q${gx + 250} ${gBottom - 140} ${gx + 250} ${gBottom - 90}`, '#6a5446', 1.5),
      line(`M${gx + 120} ${gSpring - 40}V${gBottom - 200}`, IRON, 3),
      path(`M${gx + 100} ${gBottom - 200}h40l-8 30h-24Z`, '#2b2724'),
      ellipse(gx + 80, gBottom - 30, 80, 30, 'url(#adva-uq-cold)')
    ),
    levered
      ? g(
          {},
          path(`M${gx + 10} ${gBottom - 4}L${gx + gw + 40} ${gBottom - 46}L${gx + gw + 44} ${gBottom - 24}L${gx + 14} ${gBottom + 16}Z`, '#4a3828'),
          line(`M${gx + 10} ${gBottom - 4}L${gx + gw + 40} ${gBottom - 46}`, '#8a6c4e', 1.6),
          line(grain(gx + 20, gBottom - 40, gw, 30, 2, 4407), '#2e2219', 1.2, { transform: `rotate(-8 ${gx + gw / 2} ${gBottom - 20})` })
        )
      : g(
          {},
          path(box(gx - 4, barY - 10, 18, 44) + box(gx + gw - 14, barY - 10, 18, 44), IRON),
          path(box(gx - 16, barY, gw + 32, 26), '#4a3828'),
          line(grain(gx - 16, barY + 2, gw + 32, 22, 2, 4407), '#2e2219', 1.2),
          line(`M${gx - 16} ${barY + 1}h${gw + 32}`, '#8a6c4e', 1.6)
        ),
    line(gr.fan + gr.leaves, '#1c1e22', 5),
    line(gr.rails, '#1c1e22', 7),
    line(gr.leaves, IRON_LIT, 1.2, { opacity: 0.4, transform: 'translate(-1.5 0)' }),
    path(box(ga.x + 10, gBottom - 2, ga.w - 20, 12), '#5f6571'),
    line(archD(gx, gw, gSpring, gBottom), RIM, 2.5, { opacity: 0.7 }),
    // Sand and broken moulds by the foundry wall.
    path(mound(gBottom + 10, ga.x - 120, ga.x + 20, 10, 40, 30, 4408), '#6a5a48'),
    path('M1100 760l40 -30l30 16l-20 34Z M1150 790l50 -10l10 20l-50 10Z', '#5a4a3c'),
    // The great bell, cracked, lying on its side on timber skids.
    path(`M${bcx - 220} ${bcy + 150}l420 -40l6 22l-420 40Z M${bcx - 200} ${bcy + 190}l400 -30l4 18l-400 30Z`, '#3a2c21'),
    line(`M${bcx - 220} ${bcy + 150}l420 -40M${bcx - 200} ${bcy + 190}l400 -30`, '#7a6248', 1.6, { opacity: 0.6 }),
    ellipse(bcx + 10, bcy + 160, 240, 34, SHADOW, { opacity: 0.55 }),
    g(
      { transform: `translate(${bcx} ${bcy}) rotate(-66)` },
      path(bellD, 'url(#adva-uq-bronze)'),
      path('M-28 -150Q-28 -184 0 -184Q28 -184 28 -150', 'none', { stroke: '#5a4e30', 'stroke-width': 12 }),
      path(box(-64, -158, 128, 10), '#4a4028'),
      line('M-90 -40Q0 -52 90 -40M-112 70Q0 56 112 70M-140 118Q0 104 140 118', '#3a3426', 3, { opacity: 0.8 }),
      line('M-90 -38Q0 -50 90 -38M-112 72Q0 58 112 72', '#c9b27a', 1.2, { opacity: 0.4 }),
      path(ell(0, 136, 150, 34), 'url(#adva-uq-mouth)'),
      line(ell(0, 136, 150, 34), '#5a4e30', 4),
      path(ell(-44, 20, 52, 52), '#5a4e30', { opacity: 0.5 }),
      line(ell(-44, 20, 52, 52), '#c9b27a', 1.4, { opacity: 0.45 }),
      path(tk.body, '#3f3622', { transform: 'translate(-44 14) rotate(66)' }),
      line(tk.key, '#3f3622', 5, { transform: 'translate(-44 14) rotate(66)' }),
      line(tk.body + tk.key, '#e0cc94', 1.3, { transform: 'translate(-45.5 12.5) rotate(66)', opacity: 0.6 }),
      line(crack, '#0d0c08', 6),
      line(crack, '#c9b27a', 1.2, { transform: 'translate(3 0)', opacity: 0.5 }),
      line('M-58 -150Q-88 -150 -90 -108Q-90 -56 -94 -10Q-102 70 -150 118', RIM, 2.5, { opacity: 0.75 })
    ),
    // Our lamp, drips from the vault.
    drips([[620, 160, 820], [1000, 120, 860], [240, 200, 880]], 4409),
    ellipse(700, 840, 760, 340, 'url(#adva-uq-lamp)'),
    rect(0, 0, 1600, 900, 'url(#adva-uq-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// The foundry: the master of works' abandoned foundry under the lake. Brick as seen from the old square, cold
// furnaces, patterns and moulds, a casting pit filled with grey silt.

export const BRICK = '#4a3a33';
export const BRICK_JOINT = '#30251f';
export const BRICK_LIT = '#8a7064';
export const BRICK_STONE = '#5a4a42';
export const FIREBRICK = '#6e5c4b'; // the paler bricks that wall up the great furnace's mouth
export const SOOT = '#120f0d';
export const SAND = '#6a5a48';
export const SAND_LIT = '#9a8668';
export const SILT = '#6d6a62';
export const SILT_DARK = '#3d3b36';
export const SILT_LIT = '#aaa598';
export const PATTERN = '#8a6a4a'; // the pattern maker's pale wood
export const PATTERN_DARK = '#4f3a28';
export const PATTERN_LIT = '#d0ae82';
export const HOUND_EYE = '#e4e8d6';
export const SOOT_FALL: readonly Stop[] = [[0, SOOT, 0.85], [0.55, SOOT, 0.35], [1, SOOT, 0]];

/** A sooty brick barrel vault seen from below: everything above the curve from (-20, foot) over (800, crown), with arched courses and staggered joints. */
export function brickVault(fill: string, foot: number, crown: number, seed: number): SVGGElement {
  const curve = (dy: number): string => `M-20 ${foot - dy}Q800 ${crown - dy} 1620 ${foot - dy}`;
  const yAt = (x: number, dy: number): number => {
    const t = (x + 20) / 1640;
    return (1 - t) * (1 - t) * (foot - dy) + 2 * t * (1 - t) * (crown - dy) + t * t * (foot - dy);
  };
  let courses = '';
  let joints = '';
  for (let k = 1; k <= 9; k++) {
    courses += curve(k * 22);
    for (let i = 0; i < 27; i++) {
      const x = i * 62 + (k % 2) * 31 + hash(i, seed + k) * 12;
      const y = yAt(x, k * 22);
      joints += seg(x, y, x, y + 22);
    }
  }
  return g(
    {},
    path(`M-20 -20H1620V${foot}Q800 ${crown} -20 ${foot}Z`, `url(#${fill})`),
    line(courses, '#0c0a09', 1.6, { opacity: 0.8 }),
    line(joints, '#0c0a09', 1.3, { opacity: 0.7 }),
    line(curve(0), BRICK_STONE, 20),
    line(curve(9), BRICK_LIT, 1.6, { opacity: 0.45 }),
    line(curve(-10), SHADOW, 3, { opacity: 0.5 })
  );
}

/** A round vent in a vault, barred with iron, the lake hanging dark above it. Its gradients and clip carry `id` as prefix. */
export function lakeVent(id: string, cx: number, cy: number, rx: number, ry: number, seed: number): SVGGElement {
  const bars =
    range(5)
      .map((i) => {
        const x = cx - rx + (2 * rx * (i + 1)) / 6;
        const h = ry * Math.sqrt(1 - ((x - cx) / rx) ** 2);
        return seg(x, cy - h, x, cy + h);
      })
      .join('') + seg(cx - rx, cy, cx + rx, cy);
  const ring = range(14)
    .map((i) => {
      const a = (Math.PI * 2 * i) / 14;
      return seg(cx + rx * Math.cos(a), cy + ry * Math.sin(a), cx + (rx + 18) * Math.cos(a), cy + (ry + 12) * Math.sin(a));
    })
    .join('');
  return g(
    {},
    defs(clip(`${id}-clip`, ell(cx, cy, rx, ry)), linear(`${id}-lake`, LAKE), radial(`${id}-glow`, LAKE_GLOW)),
    path(ell(cx, cy, rx + 18, ry + 12), '#2c2420'),
    line(ring, '#120f0d', 1.4),
    g({ 'clip-path': `url(#${id}-clip)` }, lakeAbove(`${id}-lake`, `${id}-glow`, cx - rx, cy - ry, cx + rx, cy + ry, seed)),
    line(bars, IRON, 5),
    line(bars, IRON_LIT, 1, { opacity: 0.4, transform: 'translate(-1.5 0)' }),
    line(ell(cx, cy, rx, ry), '#0b0d10', 4),
    line(`M${r1(cx - rx - 17)} ${cy}A${rx + 17} ${ry + 11} 0 0 0 ${r1(cx + rx + 17)} ${cy}`, BRICK_LIT, 1.4, { opacity: 0.45 }),
    line(`M${cx - rx} ${cy}A${rx} ${ry} 0 0 0 ${cx + rx} ${cy}`, LAKE_GLINT, 1.3, { opacity: 0.35, transform: 'translate(0 -3)' })
  );
}

/** A bell silhouette standing on `base`, centred on x: crown, shoulder, waist and flared lip. */
export function bellD(x: number, base: number, w: number, h: number): string {
  const t = base - h;
  const p = (dx: number, dy: number): string => `${r1(x + dx * w)} ${r1(t + dy * h)}`;
  return (
    `M${p(-0.25, 0)}Q${p(-0.34, 0)} ${p(-0.34, 0.16)}C${p(-0.34, 0.52)} ${p(-0.31, 0.7)} ${p(-0.45, 0.88)}Q${p(-0.52, 0.96)} ${p(-0.5, 1)}` +
    `H${r1(x + 0.5 * w)}Q${p(0.52, 0.96)} ${p(0.45, 0.88)}C${p(0.31, 0.7)} ${p(0.34, 0.52)} ${p(0.34, 0.16)}Q${p(0.34, 0)} ${p(0.25, 0)}Z`
  );
}

/**
 * The silt hound in profile, facing left, feet at the origin (about 470 wide, 290 high). One body of grey silt:
 * a heavy hump over the shoulders, the head carried low, a ragged belly dripping, legs that run down into
 * puddles instead of paws, and a thick tail dragging into the silt it came from.
 */
export const HOUND_BODY =
  'M-215 -92C-200 -110 -175 -122 -150 -128Q-138 -148 -116 -148Q-100 -148 -92 -170Q-84 -240 -40 -276Q0 -294 40 -272Q110 -234 160 -214Q196 -204 204 -176' +
  'Q230 -140 238 -70Q242 -30 254 -8Q236 -2 226 -20Q216 -60 206 -118Q202 -100 196 -82L214 -40Q220 -18 206 -8Q224 2 196 2H160Q150 -2 166 -12L176 -50Q160 -82 140 -98' +
  'Q118 -110 100 -102Q84 -82 74 -102Q58 -84 46 -106Q30 -86 18 -108Q2 -88 -12 -112Q-30 -114 -44 -100L-52 -40Q-56 -14 -44 -8Q-28 2 -60 2H-98Q-106 -2 -88 -12' +
  'L-86 -60Q-88 -100 -100 -110Q-120 -100 -140 -84Q-170 -72 -200 -78Q-216 -80 -215 -92Z';
/** Its far legs, a step behind the near ones. */
export const HOUND_FAR = 'M-112 -104L-128 -44Q-134 -14 -124 -8Q-110 2 -138 2H-170Q-178 -2 -160 -12L-148 -56L-138 -100Z M108 -150Q140 -110 150 -60L140 -10Q156 2 130 2H100Q92 -2 108 -12L116 -56Q108 -90 84 -110Z';
export const HOUND_BACK = 'M204 -176Q196 -204 160 -214Q110 -234 40 -272Q0 -294 -40 -276Q-84 -240 -92 -170Q-100 -148 -116 -148Q-138 -148 -150 -128C-175 -122 -200 -110 -215 -92';
/** Points along its back, from the hips to the neck (for the wet ridge and the streaks running down the flank). */
export const HOUND_SPINE: readonly (readonly [number, number])[] = [[180, -200], [150, -218], [110, -236], [70, -256], [36, -274], [0, -286], [-34, -278], [-62, -256], [-82, -222]];

export function silthound(step: number, seed: number): SVGGElement {
  const intent = ((step % 4) + 4) % 4; // growl, lunge, snap, sink
  const snap = intent === 2;
  // Wet streaks running down the flank from the ridge; ragged tufts of silt standing along the spine.
  let streaks = '';
  let tufts = '';
  HOUND_SPINE.forEach(([x, y], i) => {
    const sx = x + hash(i, seed) * 14 - 7;
    const len = 30 + hash(i, seed + 1) * 80;
    streaks += `M${r1(sx)} ${r1(y + 16)}q${r1((hash(i, seed + 2) - 0.5) * 10)} ${r1(len / 2)} ${r1(-2 + hash(i, seed + 3) * 4)} ${r1(len)}`;
    // A wet clump slumping backwards off the ridge.
    const h = 6 + hash(i, seed + 4) * 9;
    tufts += `M${r1(x - 9)} ${r1(y + 6)}Q${r1(x - 6)} ${r1(y - h)} ${r1(x + 6)} ${r1(y - h + 2)}Q${r1(x + 14)} ${r1(y - h + 6)} ${r1(x + 12)} ${r1(y + 10)}Z`;
  });
  // Silt dripping from the belly and the jaw: hanging strands with a drop at the end, and drops falling.
  const strands = [[-196, -78], [-160, -74], [-110, -106], [-30, -112], [10, -104], [44, -100], [76, -98], [112, -104], [232, -60]]
    .map(([x = 0, y = 0], i) => {
      const len = 10 + hash(i, seed + 6) * 26;
      return `M${x} ${y}q-2 ${r1(len / 2)} 0 ${r1(len)}`;
    })
    .join('');
  const drops = [[-196, -78], [-110, -106], [10, -104], [76, -98], [232, -60], [-30, -112]]
    .map(([x = 0, y = 0], i) => {
      const at = y + 14 + hash(i, seed + 6) * 26;
      const fall = at + 14 + hash(i, seed + 7) * 40;
      return `M${x} ${r1(at)}q-3 7 0 10q3 -3 0 -10Z` + `M${x + 1} ${r1(fall)}q-2.5 5 0 7q2.5 -2 0 -7Z`;
    })
    .join('');
  const puddles = ell(-74, 0, 44, 6) + ell(-150, 0, 40, 6) + ell(122, 0, 36, 5) + ell(184, 0, 40, 6) + ell(250, -4, 24, 4);
  // The jaw: shut in a growl (a few blunt nubs of silt showing), wide in a snap.
  const jaw = snap
    ? g(
        {},
        path('M-214 -96Q-238 -70 -222 -40Q-190 -46 -146 -82Z', '#5f5c55'),
        path('M-210 -92Q-222 -70 -214 -50Q-186 -56 -150 -86Z', '#161513'),
        path('M-206 -90l5 9l4 -10Z M-192 -88l4 8l4 -9Z M-178 -86l4 7l4 -8Z M-204 -56l5 -8l4 8Z M-190 -60l4 -7l4 7Z', '#c9c4b6'),
        line('M-214 -96Q-238 -70 -222 -40Q-190 -46 -146 -82', SILT_LIT, 1.2, { opacity: 0.5 })
      )
    : g({}, line('M-212 -90Q-186 -86 -146 -84', '#161513', 3.5), path('M-200 -89l4 8l4 -8Z M-186 -87l4 7l4 -7Z M-172 -86l3 6l3 -6Z', '#c9c4b6', { opacity: 0.9 }));
  // Lunge: crouched low on bent legs, leaning in; snap: thrown forward; growl and sink: standing.
  const pose = intent === 1 ? 'translate(10 0) scale(1.02 0.78) skewX(10)' : snap ? 'translate(-26 -6) rotate(-5)' : '';
  return g(
    {},
    ellipse(-150, -118, 80, 44, 'url(#adva-fp-eyes)'),
    path(puddles, SILT_DARK, { opacity: 0.85 }),
    line(ell(-74, 0, 58, 9) + ell(184, 0, 52, 9) + ell(-150, 0, 50, 8), SILT_LIT, 1, { opacity: 0.3 }),
    g(
      { transform: pose },
      path(HOUND_FAR, '#45433e'),
      path(tufts, '#6f6c63'),
      path(HOUND_BODY, 'url(#adva-fp-hound)'),
      path('M-140 -84Q-120 -100 -100 -110Q-30 -114 18 -108Q60 -96 100 -102Q130 -110 150 -90L176 -50Q160 -30 166 -12H-100Z', '#2b2a26', { opacity: 0.32 }),
      line(streaks, '#45433e', 2.4, { opacity: 0.45 }),
      line(streaks, SILT_LIT, 1, { opacity: 0.22, transform: 'translate(-3 0)' }),
      // Heavy brow over the eyes, a flattened nub of an ear.
      path('M-170 -128Q-150 -146 -118 -140Q-124 -132 -134 -128Q-150 -128 -170 -128Z M-104 -150q12 -10 26 -4q-8 12 -24 12Z', '#4f4d47'),
      jaw,
      // Eyes: two narrow pale slits, the only thing about it that is not silt.
      path(ell(-160, -118, 8, 2.2) + ell(-138, -124, 6, 1.8), HOUND_EYE),
      line(HOUND_BACK, RIM, 2.2, { opacity: 0.55 }),
      line('M-215 -92C-200 -110 -175 -122 -150 -128', SILT_LIT, 1.2, { opacity: 0.5 }),
      line(strands, '#6f6c63', 3),
      path(drops, SILT_LIT, { opacity: 0.7 })
    )
  );
}

// ---------------------------------------------------------------------------------------------------------
// The foundry hall

export function foundryHall(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES['foundry-hall'];
  const open = isSet(state, 'furnace-open');
  const floorY = 700;

  // The great furnace: a brick beehive on a plinth, its flue rising into the vault.
  const fu = s.furnace;
  const cx = fu.x + fu.w / 2;
  const fx0 = fu.x + 20;
  const fx1 = fu.x + fu.w - 20;
  const fBase = fu.y + fu.h - 10;
  const shoulder = fu.y + 250;
  const apex = fu.y + 24;
  const outline = `M${fx0} ${fBase}V${shoulder}C${fx0} ${shoulder - 150} ${cx - 120} ${apex} ${cx} ${apex}C${cx + 120} ${apex} ${fx1} ${shoulder - 150} ${fx1} ${shoulder}V${fBase}Z`;
  // Courses bow with the round of the furnace: up above eye height, down below it.
  const eye = 500;
  let courses = '';
  let joints = '';
  for (let y = apex + 10, r = 0; y < fBase; y += 16, r++) {
    const b = (y - eye) * 0.06;
    courses += `M${fx0 - 30} ${y}Q${cx} ${r1(y + 2 * b)} ${fx1 + 30} ${y}`;
    for (let x = fx0 + (r % 2) * 17 + hash(r, 5001) * 8; x < fx1; x += 34) {
      const t = (x - fx0 + 30) / (fx1 - fx0 + 60);
      const yc = y + 4 * b * t * (1 - t);
      joints += seg(x, yc, x, yc + 16);
    }
  }
  const hoop = (y: number): string => `M${fx0 - 30} ${y}Q${cx} ${r1(y + 0.12 * (y - eye))} ${fx1 + 30} ${y}`;
  const hoops = hoop(370) + hoop(470) + hoop(642);
  const straps = seg(fx0 + 44, shoulder - 40, fx0 + 44, fBase) + seg(fx1 - 44, shoulder - 40, fx1 - 44, fBase);
  const bolts = range(5).map((i) => ell(fx0 + 44, shoulder - 20 + i * 48, 3.4, 3.4) + ell(fx1 - 44, shoulder - 20 + i * 48, 3.4, 3.4)).join('');
  const mw = 184;
  const mx = cx - mw / 2;
  const mSpring = fBase - 104;
  const mTop = mSpring - mw / 2;
  const mouth = archD(mx, mw, mSpring, fBase) + 'Z';
  const holes = archD(fx0 + 12, 56, fBase - 28, fBase) + 'Z' + archD(fx1 - 68, 56, fBase - 28, fBase) + 'Z';

  // The door to the office, in the near wall on the left: a low opening under a lintel cut with the master's seal.
  const of = s.office;
  const ox = of.x + 40;
  const ow = of.w - 80;
  const oTop = of.y + 130;
  const oBottom = of.y + of.h;
  const lintel = { x: of.x, y: of.y + 56, w: of.w, h: 64 };
  const tk = towerKey(lintel.x + lintel.w / 2 + 2, lintel.y + 31, 0.98);

  // The way down to the casting pit: steps cut into the floor, a rail round it, the crane's chain over it.
  const pt = s.pit;
  const pNear = pt.y + pt.h;
  const pFar = floorY + 26;
  const pBottom = pFar + 62;
  const hole = `M${pt.x - 10} ${pNear}L${pt.x + 32} ${pFar}H${pt.x + pt.w - 8}L${pt.x + pt.w + 34} ${pNear}Z`;
  const posts = [pt.x + 14, pt.x + 150, pt.x + pt.w - 8];
  const sag = (a: number, b: number): string => `M${a} 662Q${(a + b) / 2} 690 ${b} 662`;

  // The open furnace: the walled-up mouth swung inward on hidden hinges, steps climbing away behind it.
  const passage = range(7)
    .map((i) => {
      const y = fBase - 8 - i * 20;
      const inset = 26 + i * 9;
      return box(mx + inset, y - 6, mw - 2 * inset, 6);
    })
    .join('');

  return g(
    { class: 'adva-foundry-hall' },
    defs(
      linear('adva-ff-vault', [[0, '#0d0b0a'], [1, '#2a211d']]),
      linear('adva-ff-soot', SOOT_FALL),
      linear('adva-ff-floor', [[0, '#3a322b'], [1, '#221d19']]),
      linear('adva-ff-dome', [[0, '#2c221d'], [0.38, '#5c4a3d'], [0.62, '#4c3c32'], [1, '#221a16']], false),
      linear('adva-ff-flue', [[0, '#241c18'], [0.4, '#4a3a33'], [1, '#1c1512']], false),
      linear('adva-ff-cold', [[0, '#060505'], [1, '#1a1512']]),
      linear('adva-ff-bronze', [[0, '#3c3a2a'], [0.4, '#7a6a3e'], [0.6, '#8a7648'], [1, '#3a3426']], false),
      ...(open ? [linear('adva-ff-pass', [[0, '#3c4c50'], [0.45, '#161a1b'], [1, '#0a0909']]), radial('adva-ff-way', WATCH_GLOW)] : []),
      radial('adva-ff-pool', [[0, '#7fb5b3', 0.24], [1, '#7fb5b3', 0]]),
      radial('adva-ff-lamp', CARRIED_GLOW),
      radial('adva-ff-vignette', VIGNETTE),
      clip('adva-ff-furnace', outline),
      clip('adva-ff-mouth', mouth),
      clip('adva-ff-hole', hole),
      linear('adva-ff-pit', [[0, '#3a2d27'], [1, '#0e0b0a']]),
      linear('adva-ff-silt', [[0, '#3a3934'], [1, '#55534c']])
    ),
    rect(0, 0, 1600, 900, VAULT_DARK),
    // The back wall: brick, soot thickest high up, the silt line of the years under water.
    rect(0, 150, 1600, floorY - 150, BRICK),
    line(masonry(0, 150, 1600, floorY - 150, 14, 34, 5002), BRICK_JOINT, 1),
    line(masonry(0, 150, 1600, floorY - 150, 14, 34, 5002), BRICK_LIT, 0.8, { opacity: 0.18, transform: 'translate(1 1.5)' }),
    path(range(9).map((i) => box(i * 200 - 20 + hash(i, 5003) * 60, 150, 40, floorY - 150)).join(''), '#433530'),
    rect(0, 150, 1600, 360, 'url(#adva-ff-soot)'),
    path('M0 396Q800 390 1600 400V700H0Z', '#2a2e2a', { opacity: 0.18 }),
    line(weedHang(0, 1600, 398, 60, 18, 5004), '#4f5546', 1.3, { opacity: 0.45 }),
    // The vault: sooted brick, iron ties, the crane rail; two vents with the lake dark above them.
    brickVault('adva-ff-vault', 230, 30, 5005),
    lakeVent('adva-ff-v1', 300, 96, 74, 32, 5006),
    lakeVent('adva-ff-v2', 1290, 88, 84, 34, 5007),
    path(box(-20, 168, 1640, 22), '#24272c'),
    path(range(40).map((i) => ell(i * 42 + 10, 179, 2.2, 2.2)).join(''), '#5b6069'),
    line('M-20 169H1620', IRON_LIT, 1.4, { opacity: 0.45 }),
    // The flue of the great furnace, rising into the vault.
    rect(cx - 46, -20, 92, apex + 40, 'url(#adva-ff-flue)'),
    line(masonry(cx - 46, -20, 92, apex + 40, 14, 30, 5008), '#1c1512', 1),
    path(box(cx - 54, 150, 108, 16) + box(cx - 52, 40, 104, 10), IRON),
    line(`M${cx - 54} 151h108M${cx - 52} 41h104`, IRON_LIT, 1.2, { opacity: 0.5 }),
    // The floor: worn brick and iron plates, drifted moulding sand.
    rect(0, floorY, 1600, 900 - floorY, 'url(#adva-ff-floor)'),
    rect(0, floorY, 1600, 5, '#16120f'),
    line(flagstones(floorY + 6, 800, 420, 5009), '#17130f', 1.8),
    line(flagstones(floorY + 6, 800, 420, 5009), '#7a6a5a', 1, { transform: 'translate(0 2)', opacity: 0.25 }),
    ellipse(300, floorY + 70, 240, 70, 'url(#adva-ff-pool)'),
    ellipse(1290, floorY + 40, 260, 70, 'url(#adva-ff-pool)'),
    path(mound(floorY + 160, 300, 640, 14, 46, 34, 5010) + mound(floorY + 110, 960, 1180, 8, 26, 30, 5011), SAND),
    line(mound(floorY + 160, 300, 640, 14, 46, 34, 5010).replace(/L[^Z]*Z/, ''), SAND_LIT, 1.4, { opacity: 0.5 }),
    path(pebbles(80, 1200, floorY + 20, 890, 30, 5012, 8), '#4f4239'),
    // The near wall on the left, and the low door through it to the office.
    rect(0, 150, of.x + of.w + 30, oBottom - 150, '#4f3e36'),
    line(masonry(0, 150, of.x + of.w + 30, oBottom - 150, 14, 34, 5013), BRICK_JOINT, 1),
    rect(0, 150, of.x + of.w + 30, 300, 'url(#adva-ff-soot)'),
    path(`M${of.x + of.w + 30} 150h18V${oBottom - 14}l-18 14Z`, '#2a201b'),
    line(`M${of.x + of.w + 30} 150V${oBottom}`, BRICK_LIT, 1.4, { opacity: 0.4 }),
    path(box(ox - 20, oTop, 20, oBottom - oTop) + box(ox + ow, oTop, 20, oBottom - oTop), BRICK_STONE),
    path(box(ox, oTop, ow, oBottom - oTop), '#0a0908'),
    path(bellD(ox + 40, oBottom - 120, 50, 44) + bellD(ox + 92, oBottom - 120, 34, 30) + box(ox, oBottom - 120, ow, 8), '#1c1713'),
    path(`M${ox + ow} ${oTop}L${ox + ow - 34} ${oTop + 14}V${oBottom - 10}L${ox + ow} ${oBottom}Z`, DARK_WOOD),
    line(`M${ox + ow - 12} ${oTop + 6}V${oBottom - 4}M${ox + ow - 24} ${oTop + 10}V${oBottom - 7}`, '#241a13', 1.6),
    path(box(lintel.x, lintel.y, lintel.w, lintel.h), '#6a5c52'),
    line(`M${lintel.x} ${lintel.y + 1}h${lintel.w}`, WALL_LIT, 1.4, { opacity: 0.45 }),
    path(box(lintel.x + 50, lintel.y + 8, lintel.w - 100, lintel.h - 16), '#54473f'),
    line(`M${lintel.x + 50} ${lintel.y + lintel.h - 8}V${lintel.y + 8}H${lintel.x + lintel.w - 50}`, '#2e2420', 2),
    path(tk.body, '#2e2420'),
    line(tk.key, '#2e2420', 4.4),
    line(tk.body, '#b0a290', 1, { transform: 'translate(1.5 1.5)', opacity: 0.45 }),
    path(box(of.x - 6, oBottom, of.w + 12, 12), '#5f5048'),
    line(`M${ox - 20} ${oBottom}V${oTop}H${ox + ow + 20}V${oBottom}`, RIM, 2.5, { opacity: 0.7 }),
    // A rack of tools on the wall: tongs, a skimmer, a ladle, a rake for the sand.
    path(box(366, 300, 180, 12), OAK_DARK),
    line('M368 301h176', OAK_LIT, 1.2, { opacity: 0.4 }),
    line('M392 306L380 520M398 306L410 520M380 520l-6 18M410 520l6 18M446 306V540M492 306V500M528 306L540 470', IRON, 4),
    path(ell(446, 552, 16, 6) + 'M480 500h24l-4 26q-8 6 -16 0Z' + box(532, 466, 16, 14), '#2a2d32'),
    line(ell(446, 552, 16, 6), IRON_LIT, 1, { opacity: 0.4 }),
    // The great bellows on its trestle, its nozzle in the furnace's side.
    line('M396 672L384 700M520 640L530 700M396 672H526', OAK_DARK, 7),
    path('M372 560L552 600L556 610L376 578Z', '#4f3a29'),
    path('M376 578Q340 616 376 652L556 618L556 610Z', '#3a2a20'),
    line('M376 590Q352 616 376 640M420 594Q404 616 420 636M466 600Q456 616 466 630M510 606Q504 614 510 622', '#241a13', 1.6),
    path('M372 668L552 626L556 618L376 652Z', '#4f3a29'),
    line('M372 560L552 600M372 668L552 626', OAK_LIT, 1.2, { opacity: 0.45 }),
    path(`M552 606L${fx0 + 4} 610V620L552 620Z`, IRON),
    line('M380 566L346 440', OAK_DARK, 7),
    line(chainLinks(346, 190, 340, 320, 346, 436, 18), IRON, 2),
    // The great furnace.
    path(box(fu.x, fBase, fu.w, 14) + box(fu.x - 14, fBase + 14, fu.w + 28, 16), BRICK_STONE),
    line(`M${fu.x} ${fBase + 1}h${fu.w}M${fu.x - 14} ${fBase + 15}h${fu.w + 28}`, BRICK_LIT, 1.4, { opacity: 0.5 }),
    path(outline, 'url(#adva-ff-dome)'),
    g(
      { 'clip-path': 'url(#adva-ff-furnace)' },
      line(courses + joints, '#241b17', 1.2, { opacity: 0.85 }),
      line(courses, BRICK_LIT, 0.8, { opacity: 0.2, transform: 'translate(0 1.5)' }),
      rect(fu.x, apex, fu.w, 200, 'url(#adva-ff-soot)'),
      line(hoops, IRON, 9),
      line(hoops, IRON_LIT, 1.3, { opacity: 0.45, transform: 'translate(0 -4)' }),
      line(straps, IRON, 7),
      path(bolts, '#6a6f78')
    ),
    path(holes, 'url(#adva-ff-cold)'),
    path(mound(fBase, fx0 + 16, fx0 + 64, 4, 10, 8, 5014) + mound(fBase, fx1 - 64, fx1 - 16, 4, 10, 8, 5015), '#8a857c'),
    archRing(mx, mw, mSpring, fBase, 26, 11, BRICK_STONE),
    ...(open
      ? [
          path(mouth, 'url(#adva-ff-pass)'),
          g(
            { 'clip-path': 'url(#adva-ff-mouth)' },
            ellipse(cx + 10, mTop + 10, 120, 90, 'url(#adva-ff-way)'),
            path(passage, '#5d6368'),
            line(passage.replace(/v6h[-\d.]+Z/g, ''), COLD_LIGHT, 1, { opacity: 0.35 }),
            path(`M${mx} ${fBase}V${mSpring}Q${mx + 4} ${mTop + 6} ${mx + 48} ${mTop + 26}V${fBase - 20}Z`, FIREBRICK),
            line(range(9).map((i) => seg(mx, mSpring - 40 + i * 20, mx + 48, mSpring - 30 + i * 18)).join(''), '#4a3c30', 1.2),
            line(`M${mx + 48} ${mTop + 26}V${fBase - 20}`, '#a89480', 1.6, { opacity: 0.6 })
          ),
          line(archD(mx, mw, mSpring, fBase), COLD_LIGHT, 1.4, { opacity: 0.35, transform: 'translate(0 3)' }),
          ellipse(cx, fBase + 40, 220, 36, 'url(#adva-ff-way)')
        ]
      : [
          path(mouth, FIREBRICK),
          g(
            { 'clip-path': 'url(#adva-ff-mouth)' },
            line(masonry(mx, mTop, mw, fBase - mTop, 13, 28, 5016), '#463a2f', 1.3),
            path(range(8).map((i) => ell(mx + 20 + hash(i, 5017) * (mw - 40), mTop + 30 + hash(i, 5018) * (fBase - mTop - 40), 6 + hash(i, 5019) * 10, 3)).join(''), '#9a8a74', { opacity: 0.45 }),
            rect(mx, mTop, mw, 60, 'url(#adva-ff-soot)')
          )
        ]),
    line(archD(mx, mw, mSpring, fBase), RIM, 2.5, { opacity: 0.75 }),
    line(`M${fx0} ${fBase}V${shoulder}C${fx0} ${shoulder - 150} ${cx - 120} ${apex} ${cx} ${apex}`, RIM, 2.2, { opacity: 0.55 }),
    // Three bells, cast and never hung, still waiting on short chains from the crane rail.
    line([1060, 1150, 1240].map((x, i) => seg(x, 190, x, 236 + i * 14)).join(''), IRON, 3),
    path(bellD(1060, 300, 64, 64) + bellD(1150, 330, 80, 80) + bellD(1240, 344, 70, 70), 'url(#adva-ff-bronze)'),
    path(ell(1060, 300, 32, 6) + ell(1150, 330, 40, 7) + ell(1240, 344, 35, 6), '#1a160f'),
    line(`M1046 248Q1040 270 1036 290M1132 266Q1124 300 1120 320M1224 290Q1216 316 1212 334`, '#c9b27a', 1.2, { opacity: 0.4 }),
    // A smaller furnace, cold, its lid off; a crucible standing by it; a small bell left lying.
    path('M1010 690V590C1010 520 1060 486 1110 486C1160 486 1210 520 1210 590V690Z', '#3e302a'),
    line('M1012 600Q1110 610 1208 600M1020 540Q1110 532 1200 540M1050 504Q1110 498 1170 504', '#241b17', 1.4),
    line('M1010 640Q1110 652 1210 640', IRON, 7),
    path(archD(1080, 60, 664, 690) + 'Z', '#080706'),
    path(ell(1110, 486, 40, 9), '#0c0a09'),
    path('M1176 470l58 -14l6 10l-58 16Z', IRON),
    line('M1010 690V590C1010 520 1060 486 1110 486', BRICK_LIT, 1.4, { opacity: 0.35 }),
    path('M1080 760l8 -64h56l8 64q-36 10 -72 0Z', '#3a3a3c'),
    path(ell(1116, 696, 28, 7), '#1a1a1b'),
    line('M1088 696l-8 64M1080 760q36 10 72 0', '#8a8f96', 1.4, { opacity: 0.4 }),
    g(
      { transform: 'translate(900 842) rotate(-70)' },
      path(bellD(0, 0, 110, 96), 'url(#adva-ff-bronze)'),
      line('M-22 -96q0 -14 22 -14q22 0 22 14', '#4a4028', 8),
      line('M-38 -30Q0 -36 38 -30', '#3a3426', 2.5),
      path(ell(0, 0, 55, 12), '#120f0d'),
      line(ell(0, 0, 55, 12), '#6a5a3a', 3)
    ),
    // Abandoned in the sand: half a mould, a shovel, a pair of tongs.
    path('M380 856q20 -60 96 -64q76 4 96 64Z', '#7a6a58'),
    path('M408 856q16 -38 68 -40q52 2 68 40Z', '#3a3029'),
    line('M380 856q20 -60 96 -64q76 4 96 64', '#a89478', 1.4, { opacity: 0.55 }),
    line('M610 860L668 742M780 880l60 -46M790 840l50 36', OAK_DARK, 6),
    path('M660 740l22 -8l12 -30l-26 4Z', '#3b3f45'),
    // The pit: steps going down through the floor, a railing round it, the crane's chain and hook above.
    path(hole, '#0b0908'),
    g(
      { 'clip-path': 'url(#adva-ff-hole)' },
      rect(pt.x - 20, pFar, pt.w + 60, pBottom - pFar, 'url(#adva-ff-pit)'),
      line(masonry(pt.x - 20, pFar, pt.w + 60, pBottom - pFar, 10, 26, 5023), '#140f0d', 1),
      path(`M${pt.x - 20} ${pBottom}H${pt.x + pt.w + 40}V${pNear}H${pt.x - 20}Z`, 'url(#adva-ff-silt)'),
      line(ell(pt.x + 210, pBottom + 16, 22, 4) + ell(pt.x + 210, pBottom + 16, 50, 8) + ell(pt.x + 210, pBottom + 16, 84, 12), SILT_LIT, 1, { opacity: 0.45 }),
      path(`M${pt.x + pt.w + 34} ${pNear}L${pt.x + pt.w - 8} ${pFar}V${pBottom}L${pt.x + pt.w + 6} ${pNear}Z`, '#1a1412')
    ),
    stairWell(pt.x - 6, pt.x + 150, pNear, pBottom + 4, 26, 4, 5021),
    line(`M${pt.x + 34} ${pFar + 2}H${pt.x + pt.w - 8}`, BRICK_LIT, 1.4, { opacity: 0.4 }),
    line(posts.map((x) => seg(x, 640, x, pFar + 2)).join(''), IRON, 6),
    line(sag(posts[0] ?? 0, posts[1] ?? 0) + sag(posts[1] ?? 0, posts[2] ?? 0), IRON, 3),
    line(posts.map((x) => seg(x - 4, 640, x + 4, 640)).join('') + sag(posts[0] ?? 0, posts[1] ?? 0) + sag(posts[1] ?? 0, posts[2] ?? 0), RIM, 1.6, { opacity: 0.7 }),
    line(`M${pt.x - 10} ${pNear}L${pt.x + 32} ${pFar}H${pt.x + pt.w - 8}L${pt.x + pt.w + 34} ${pNear}`, RIM, 2.5, { opacity: 0.7 }),
    path(box(1376, 162, 64, 34), '#1d2025'),
    path(ell(1390, 198, 8, 8) + ell(1426, 198, 8, 8), '#3b3f45'),
    line(chainLinks(1408, 200, 1404, 380, 1408, 548, 30), IRON, 2.2),
    line('M1408 552v14q0 22 -20 22q-16 0 -18 -16', IRON, 7),
    // Drips from the vents; our lamp; the dark edges.
    drips([[300, 130, 760], [1290, 124, 742], [880, 220, 860]], 5022),
    ellipse(640, 820, 760, 360, 'url(#adva-ff-lamp)'),
    rect(0, 0, 1600, 900, 'url(#adva-ff-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// The master's office

/** A sign burnt into a pattern: one of five marks, centred on (x, y). */
export function patternSign(kind: number, x: number, y: number): string {
  switch (kind % 5) {
    case 0:
      return ell(x, y, 6, 6) + ell(x, y, 1.2, 1.2);
    case 1:
      return ell(x, y, 6, 6) + seg(x, y - 6, x, y + 6) + seg(x - 6, y, x + 6, y);
    case 2:
      return `M${x - 7} ${y - 3}q3.5 -5 7 0t7 0M${x - 7} ${y + 3}q3.5 -5 7 0t7 0`;
    case 3:
      return `M${x - 6} ${y + 5}L${x} ${y - 6}L${x + 6} ${y + 5}Z` + ell(x, y + 1, 1.2, 1.2);
    default:
      return `M${x} ${y - 7}L${x + 6} ${y}L${x} ${y + 7}L${x - 6} ${y}Z`;
  }
}

export function office(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.office;
  const taken = has(state, 'box-key');
  const floorY = 700;

  // The rack of patterns: three bays, three shelves.
  const mo = s.moulds;
  const rx0 = mo.x + 6;
  const rx1 = mo.x + mo.w - 6;
  const shelfY = [mo.y + 112, mo.y + 254, mo.y + mo.h - 4] as const;
  const uprights = [rx0, (rx0 + rx1) / 2, rx1];
  // The dam bell's mould: the largest, standing mouth-down on the bottom shelf in the right bay.
  const dam = { x: mo.x + 390, base: shelfY[2], w: 190, h: 136 };

  // The patterns on the shelves: bells of many sizes, flanges, a wheel, an elbow, core boxes; each with its sign.
  let bells = '';
  let crowns = '';
  let bellLit = '';
  let signs = '';
  let boxes = '';
  [
    [252, 0, 46, 56], [306, 0, 34, 40], [346, 0, 54, 74], [534, 0, 40, 50], [580, 0, 30, 34],
    [262, 1, 70, 94], [338, 1, 56, 70], [528, 1, 84, 112], [612, 1, 50, 64], [262, 2, 74, 100]
  ].forEach(([x = 0, row = 0, w = 0, h = 0], i) => {
    const base = row === 0 ? shelfY[0] : row === 1 ? shelfY[1] : shelfY[2];
    bells += bellD(x + w / 2, base, w, h);
    crowns += `M${r1(x + w * 0.38)} ${r1(base - h)}q0 ${r1(-h * 0.14)} ${r1(w * 0.12)} ${r1(-h * 0.14)}q${r1(w * 0.12)} 0 ${r1(w * 0.12)} ${r1(h * 0.14)}`;
    bellLit += `M${r1(x + w * 0.2)} ${base - 2}Q${r1(x + w * 0.12)} ${r1(base - h * 0.5)} ${r1(x + w * 0.24)} ${base - h + 2}`;
    signs += patternSign(i, x + w / 2, base - h * 0.45);
  });
  // A flange and a spoked wheel pattern, an elbow, and stacked core boxes.
  const flange = ell(448, shelfY[0] - 30, 28, 28);
  const holes = range(6).map((i) => ell(448 + 18 * Math.cos((i * Math.PI) / 3), shelfY[0] - 30 + 18 * Math.sin((i * Math.PI) / 3), 3, 3)).join('') + ell(448, shelfY[0] - 30, 9, 9);
  const wheel = ell(670, shelfY[0] - 44, 40, 40);
  const spokes = range(6).map((i) => seg(670, shelfY[0] - 44, 670 + 36 * Math.cos((i * Math.PI) / 3), shelfY[0] - 44 + 36 * Math.sin((i * Math.PI) / 3))).join('');
  boxes += box(400, shelfY[1] - 40, 70, 40) + box(408, shelfY[1] - 72, 54, 32) + box(360, shelfY[2] - 50, 100, 50) + box(372, shelfY[2] - 86, 76, 36);
  signs += patternSign(1, 435, shelfY[1] - 20) + patternSign(3, 410, shelfY[2] - 25);

  // The mould itself (local coordinates: mouth on y = 0, crown at -h).
  const tk = towerKey(0, -dam.h * 0.5, 0.78);
  const mould = (lying: boolean): SVGGElement =>
    g(
      { transform: lying ? `translate(${dam.x + 54} ${floorY - dam.w / 2 + 4}) rotate(-90)` : `translate(${dam.x} ${dam.base})` },
      path(bellD(0, 0, dam.w, dam.h), 'url(#adva-fo-wood)'),
      line(`M-30 ${-dam.h}Q-30 ${-dam.h - 18} 0 ${-dam.h - 18}Q30 ${-dam.h - 18} 30 ${-dam.h}`, PATTERN_DARK, 9),
      line(`M0 ${-dam.h}V0M${-dam.w * 0.37} ${-dam.h * 0.62}Q0 ${-dam.h * 0.68} ${dam.w * 0.37} ${-dam.h * 0.62}M${-dam.w * 0.45} ${-dam.h * 0.14}Q0 ${-dam.h * 0.2} ${dam.w * 0.45} ${-dam.h * 0.14}`, PATTERN_DARK, 2),
      path(ell(-dam.w * 0.3, -dam.h * 0.38, 4, 4) + ell(dam.w * 0.3, -dam.h * 0.38, 4, 4) + ell(-dam.w * 0.34, -dam.h * 0.86, 3.5, 3.5) + ell(dam.w * 0.34, -dam.h * 0.86, 3.5, 3.5), PATTERN_DARK),
      path(ell(0, -dam.h * 0.47, 30, 30), '#6e5238'),
      line(ell(0, -dam.h * 0.47, 30, 30), PATTERN_LIT, 1.4, { opacity: 0.6 }),
      path(tk.body, '#2e2016'),
      line(tk.key, '#2e2016', 3.2),
      ...(lying
        ? [path(ell(0, 0, dam.w * 0.48, 22), '#120d09'), path(`M${-dam.w * 0.4} 0Q0 -20 ${dam.w * 0.4} 0Q0 12 ${-dam.w * 0.4} 0Z`, '#2a1e15'), line(ell(0, 0, dam.w * 0.48, 22), PATTERN_LIT, 2, { opacity: 0.7 })]
        : [line(`M${-dam.w * 0.44} 0H${dam.w * 0.44}`, PATTERN_DARK, 3)]),
      line(bellD(0, 0, dam.w, dam.h).slice(0, bellD(0, 0, dam.w, dam.h).indexOf('H')), RIM, 2.5, { opacity: 0.85 })
    );

  // The desk: a pigeonhole rack on a broad top, two pedestals of drawers; soot over everything.
  const de = s.desk;
  const dTop = de.y + 94;
  const dx0 = de.x + 6;
  const dx1 = de.x + de.w - 6;
  const pigeon = range(6).map((i) => seg(dx0 + 40 + i * 60, de.y + 4, dx0 + 40 + i * 60, dTop - 30)).join('') + seg(dx0 + 30, de.y + 34, dx1 - 30, de.y + 34);
  const papers = 'M960 572l96 -8l10 22l-100 10Z M1060 568l88 4l-6 26l-92 -6Z M1150 576l70 -10l14 20l-74 12Z';
  const ink = range(4).map((i) => seg(972, 578 + i * 4, 1040 - i * 6, 574 + i * 4) + seg(1164, 580 + i * 4, 1214 - i * 4, 573 + i * 4)).join('');

  // The door back to the hall.
  const dr = s.door;
  const ddx = dr.x + 22;
  const ddw = dr.w - 44;
  const ddTop = dr.y + 26;
  const leaf = boards(ddx + 40, ddTop, ddw - 40, floorY - ddTop, 26, 5101, true);

  const floorLines = range(30).map((i) => seg(800 + (-900 + i * 120 - 800) * 0.3, floorY, -900 + i * 120, 900)).join('');

  return g(
    { class: 'adva-office' },
    defs(
      linear('adva-fo-wall', [[0, '#2f2724'], [1, '#463a33']]),
      linear('adva-fo-soot', SOOT_FALL),
      linear('adva-fo-floor', [[0, '#33291f'], [1, '#1e1813']]),
      linear('adva-fo-wood', [[0, '#5c4430'], [0.35, PATTERN], [0.7, '#7a5c40'], [1, '#4a3626']], false),
      linear('adva-fo-lake', LAKE),
      radial('adva-fo-lakeglow', LAKE_GLOW),
      radial('adva-fo-pool', [[0, '#7fb5b3', 0.22], [1, '#7fb5b3', 0]]),
      radial('adva-fo-lamp', CARRIED_GLOW),
      radial('adva-fo-vignette', VIGNETTE),
      clip('adva-fo-win', box(780, 110, 120, 80))
    ),
    // Brick walls under a sooted plaster skin, a beamed ceiling.
    rect(0, 0, 1600, floorY, 'url(#adva-fo-wall)'),
    line(masonry(0, 80, 1600, floorY - 80, 14, 34, 5102), '#2a221e', 1, { opacity: 0.55 }),
    path(range(12).map((i) => box(hash(i, 5103) * 1500, 120 + hash(i, 5104) * 380, 60 + hash(i, 5105) * 120, 30 + hash(i, 5106) * 50)).join(''), '#5a4c42', { opacity: 0.35 }),
    rect(0, 70, 1600, 260, 'url(#adva-fo-soot)'),
    line('M0 404Q800 398 1600 408', SILT_LINE, 1.4, { opacity: 0.2 }),
    rect(0, 0, 1600, 70, '#1a1410'),
    path(range(6).map((i) => box(i * 300 - 40, 60, 46, 30)).join(''), '#2a2019'),
    line(range(6).map((i) => seg(i * 300 - 40, 61, i * 300 + 6, 61)).join(''), OAK_LIT, 1.2, { opacity: 0.35 }),
    // A barred vent high in the wall: the lake beyond it.
    g({ 'clip-path': 'url(#adva-fo-win)' }, lakeAbove('adva-fo-lake', 'adva-fo-lakeglow', 780, 110, 900, 190, 5107)),
    rect(774, 104, 132, 92, 'none', { stroke: BRICK_STONE, 'stroke-width': 12 }),
    line('M810 110V190M840 110V190M870 110V190', IRON, 5),
    line('M768 202H912', BRICK_LIT, 2, { opacity: 0.5 }),
    ellipse(840, 260, 200, 120, 'url(#adva-fo-pool)'),
    // A drawing pinned to the wall: a bell's section, its profile struck with compasses.
    path('M960 250l220 -6l6 168l-224 6Z', '#b9ab8c'),
    path('M1180 244l6 30l-26 -28Z', '#8f8268'),
    line(`${bellD(1074, 396, 120, 120)}M1014 396H1134M1074 276V404M1000 300h20M1000 396h20M1010 300V396`, '#4a4236', 1.4, { opacity: 0.8 }),
    line(`M1036 280a60 60 0 0 1 76 0`, '#4a4236', 1, { opacity: 0.6, 'stroke-dasharray': '4 4' }),
    path(ell(966, 256, 4, 4) + ell(1176, 250, 4, 4), '#8f7440'),
    // The rack of patterns.
    path(uprights.map((x) => box(x - 8, mo.y + 4, 16, floorY - mo.y - 4)).join(''), OAK_DARK),
    path(box(rx0 - 14, mo.y, rx1 - rx0 + 28, 14), OAK),
    path(bells, 'url(#adva-fo-wood)'),
    line(bells, PATTERN_DARK, 1.6),
    line(crowns, PATTERN_DARK, 4),
    line(bellLit, PATTERN_LIT, 1.4, { opacity: 0.55 }),
    path(flange + wheel, PATTERN),
    path(holes, '#2a1e15'),
    line(ell(670, shelfY[0] - 44, 28, 28) + spokes, PATTERN_DARK, 5),
    line('M560 260q0 -36 36 -36h20', PATTERN, 18),
    line('M560 260q0 -36 36 -36h20', PATTERN_DARK, 1.4, { transform: 'translate(0 8)', opacity: 0.6 }),
    path(boxes, '#7a5c40'),
    line(boxes, PATTERN_DARK, 1.6),
    line(signs, '#2e2016', 2),
    path(shelfY.map((y) => box(rx0 - 14, y, rx1 - rx0 + 28, 12)).join(''), OAK),
    line(shelfY.map((y) => seg(rx0 - 13, y + 1, rx1 + 13, y + 1)).join(''), OAK_LIT, 1.3, { opacity: 0.55 }),
    path(shelfY.map((y) => box(rx0 - 14, y - 3, rx1 - rx0 + 28, 3)).join(''), '#2b2420', { opacity: 0.55 }),
    ...(taken
      ? [
          // The mould lifted down and left lying, its hollow empty; on the shelf, the clean place where it stood.
          path(box(dam.x - dam.w * 0.46, dam.base - 4, dam.w * 0.92, 4), '#a08a6c'),
          ellipse(dam.x + 54 - dam.h * 0.5, floorY + 6, dam.h * 0.8, 12, SHADOW, { opacity: 0.5 }),
          mould(true)
        ]
      : [ellipse(dam.x, dam.base, dam.w * 0.5, 5, SHADOW, { opacity: 0.4 }), mould(false)]),
    line(`M${rx0 - 14} ${floorY}V${mo.y}H${rx1 + 14}V${floorY}`, RIM, 2, { opacity: 0.55 }),
    // The floor: boards under soot and drifted sand, our prints.
    rect(0, floorY, 1600, 900 - floorY, 'url(#adva-fo-floor)'),
    rect(0, floorY, 1600, 4, '#14100c'),
    line(floorLines, '#17110c', 2),
    line(grain(0, floorY + 20, 1600, 180, 10, 5108), '#2b2119', 1.2, { opacity: 0.6 }),
    path(mound(floorY + 30, 1320, 1600, 8, 22, 30, 5109), '#4a3e32', { opacity: 0.8 }),
    line(mound(floorY + 30, 1320, 1600, 8, 22, 30, 5109).replace(/L[^Z]*Z/, ''), SAND, 1.2, { opacity: 0.5 }),
    // The master's lamp, cold on its chain over the desk; cobwebs in the corners.
    line(chainLinks(1240, 70, 1240, 140, 1240, 214, 10), IRON, 2),
    path('M1222 216h36l-6 -10h-24Z M1226 216l-4 40h36l-4 -40Z', '#2a2d32'),
    path('M1230 222h20l2 30h-24Z', '#6f6450', { opacity: 0.6 }),
    rect(1216, 256, 48, 6, '#1d2025', { rx: 2 }),
    line('M0 70l110 0l-110 80Z M0 100l60 -30M1600 70l-120 0l120 90Z M1600 110l-70 -40', '#9a9690', 0.8, { opacity: 0.3 }),
    path(soles([[1320, 820, 1.2], [1250, 780, 1.1], [1180, 850, 1.2], [1100, 800, 1.1], [1030, 860, 1.2]]), '#3e342b', { opacity: 0.7 }),
    // The desk and its chair.
    ellipse((dx0 + dx1) / 2, floorY + 4, 220, 12, SHADOW, { opacity: 0.45 }),
    path(box(dx0 + 14, de.y, dx1 - dx0 - 28, dTop - de.y), '#3f2e21'),
    line(pigeon, '#241a13', 4),
    path(range(5).map((i) => ell(dx0 + 70 + i * 60, de.y + 24, 12 + (i % 2) * 4, 7)).join('') + range(4).map((i) => box(dx0 + 50 + i * 70 + (i % 2) * 20, de.y + 44, 22, 18)).join(''), '#a99c80'),
    path(`M${dx0 - 4} ${dTop}H${dx1 + 4}V${dTop + 22}H${dx0 - 4}Z`, OAK),
    path(`M${dx0} ${dTop - 12}H${dx1}L${dx1 + 4} ${dTop}H${dx0 - 4}Z`, '#5c4430'),
    path(box(dx0 + 4, dTop + 22, 120, floorY - dTop - 22) + box(dx1 - 124, dTop + 22, 120, floorY - dTop - 22), '#3a2c21'),
    line(range(3).map((i) => seg(dx0 + 4, dTop + 56 + i * 38, dx0 + 124, dTop + 56 + i * 38) + seg(dx1 - 124, dTop + 56 + i * 38, dx1 - 4, dTop + 56 + i * 38)).join(''), '#241a13', 2),
    path(range(3).map((i) => box(dx0 + 54, dTop + 36 + i * 38, 20, 5) + box(dx1 - 74, dTop + 36 + i * 38, 20, 5)).join(''), BRASS_DARK),
    path(papers, PAPER),
    line(ink, FADED_INK, 1, { opacity: 0.6 }),
    // The master's sketch of the hound: one note with its shape drawn small.
    path('M1064 528l92 -4l6 36l-96 6Z', '#cbbf9e'),
    line(HOUND_BODY, '#3a3228', 6, { transform: 'translate(1110 556) scale(0.15)' }),
    path(`M${dx0 + 20} ${dTop - 12}h22v-14h-22Z`, '#1c1a18'),
    line(`M${dx0 + 34} ${dTop - 26}l22 -40`, '#d8ccb0', 2),
    line(`M${dx1 - 60} ${dTop - 12}l12 -40l12 40`, '#8d8f93', 2),
    path(`M${dx1 - 30} ${dTop - 12}v-8h14v8Z M${dx1 - 26} ${dTop - 20}v-18h6v18Z`, '#c9b98e'),
    path(`M${dx0} ${dTop - 12}H${dx1}L${dx1 + 4} ${dTop}H${dx0 - 4}Z`, '#1b1714', { opacity: 0.28 }),
    line(`M${dx0 - 4} ${dTop + 1}H${dx1 + 4}M${dx0 + 14} ${dTop - 12}V${de.y}H${dx1 - 14}V${dTop - 12}`, RIM, 2, { opacity: 0.7 }),
    ellipse(890, floorY + 2, 60, 6, SHADOW, { opacity: 0.45 }),
    path('M846 700L852 600H860L856 700Z M920 700L926 600H934L930 700Z M838 586L846 450H858L852 586Z', '#2e231a'),
    path('M840 586H944L940 602H836Z', '#4a3626'),
    path('M848 470H858L856 500H846Z M846 520H856L854 540H844Z', '#3a2c21'),
    line('M840 587H944M846 451l-6 136', OAK_LIT, 1.3, { opacity: 0.45 }),
    // The door to the hall, ajar on the dark beyond.
    rect(ddx - 18, ddTop - 18, ddw + 36, floorY - ddTop + 18, DARK_WOOD),
    rect(ddx, ddTop, ddw, floorY - ddTop, '#0a0908'),
    path(`M${ddx + 6} ${floorY}V${ddTop + 200}C${ddx + 6} ${ddTop + 130} ${ddx + 30} ${ddTop + 110} ${ddx + 40} ${ddTop + 110}V${floorY}Z`, '#1f1916'),
    rect(ddx + 40, ddTop, ddw - 40, floorY - ddTop, '#4f3a29'),
    line(leaf.seams, '#2a1f17', 2.5),
    line(leaf.grain, '#3c2c20', 1.2),
    path(box(ddx + 40, ddTop + 50, ddw - 40, 14) + box(ddx + 40, floorY - 90, ddw - 40, 14), '#2b2724'),
    path(`M${ddx + 50} ${ddTop + 190}h14v10h-14Z`, '#8d8f93'),
    line(`M${ddx} ${floorY}V${ddTop}H${ddx + ddw}V${floorY}`, RIM, 2.5, { opacity: 0.7 }),
    // Our lamp, and the edges of the room.
    ellipse(780, 760, 760, 360, 'url(#adva-fo-lamp)'),
    rect(0, 0, 1600, 900, 'url(#adva-fo-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// The casting pit

export function castingPit(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES['casting-pit'];
  const gone = isSet(state, 'hound-gone');
  const boxOpen = isSet(state, 'box-open');
  const intent = (state.flags['hound-step'] ?? 0) % 4;
  const rimY = 190;
  const siltY = 650;

  // The stair up the left wall to the hall floor.
  const st = s.stairs;
  const steps = 10;
  const rise = (st.y + st.h - (rimY + 10)) / steps;
  const run = (st.w - 20) / steps;
  const sx = st.x + st.w;
  const sBottom = st.y + st.h;
  let profile = `M${sx} ${sBottom}`;
  let noses = '';
  let treads = '';
  for (let k = 0; k < steps; k++) {
    const x = sx - k * run;
    const y = sBottom - (k + 1) * rise;
    profile += `V${r1(y)}H${r1(x - run)}`;
    noses += seg(x, y, x - run, y);
    treads += box(x - run, y, run, 8);
  }
  profile += `H-20V${sBottom}Z`;

  // The hound, in the middle of the pit; once beaten, only a heap of silt settling there.
  const hd = s.hound;
  const hx = hd.x + hd.w / 2 - 14;
  const hFoot = hd.y + hd.h - 8;
  const heap = mound(hFoot + 6, hd.x + 30, hd.x + hd.w - 20, 16, 64, 26, 5201);

  // The strongbox, half sunk at the far side.
  const sb = s.strongbox;
  const bx0 = sb.x + 20;
  const bx1 = sb.x + sb.w - 50;
  const bTop = sb.y + 50;
  const bBottom = sb.y + 180;
  const dx = 28;
  const dy = -30;
  const front = box(bx0, bTop, bx1 - bx0, bBottom - bTop);
  const topFace = `M${bx0} ${bTop}L${bx0 + dx} ${bTop + dy}H${bx1 + dx}L${bx1} ${bTop}Z`;
  const side = `M${bx1} ${bTop}L${bx1 + dx} ${bTop + dy}V${bBottom + dy}L${bx1} ${bBottom}Z`;
  const rivets = range(9).map((i) => ell(bx0 + 10 + i * ((bx1 - bx0 - 20) / 8), bTop + 10, 2.6, 2.6) + ell(bx0 + 10 + i * ((bx1 - bx0 - 20) / 8), bBottom - 40, 2.6, 2.6)).join('');
  const lx = (bx0 + bx1) / 2;
  const lidH = 150;

  return g(
    { class: 'adva-casting-pit' },
    defs(
      linear('adva-fp-vault', [[0, '#0c0a09'], [1, '#1f1916']]),
      linear('adva-fp-wall', [[0, '#2a211d'], [0.5, BRICK], [1, '#3d3a33']]),
      linear('adva-fp-soot', SOOT_FALL),
      linear('adva-fp-silt', [[0, '#55534c'], [1, '#2e2d29']]),
      ...(gone ? [] : [linear('adva-fp-hound', [[0, '#8c887d'], [0.5, '#6c6961'], [1, '#3e3c37']]), radial('adva-fp-eyes', [[0, HOUND_EYE, 0.22], [1, HOUND_EYE, 0]])]),
      linear('adva-fp-loam', [[0, '#3c2e25'], [0.4, '#7a6250'], [1, '#3a2c22']], false),
      linear('adva-fp-iron', [[0, '#3c4148'], [1, '#1e2226']]),
      radial('adva-fp-pool', [[0, '#7fb5b3', 0.22], [1, '#7fb5b3', 0]]),
      radial('adva-fp-lamp', CARRIED_GLOW),
      radial('adva-fp-vignette', VIGNETTE),
      ...(!gone && intent === 3 ? [clip('adva-fp-sink', box(hd.x - 60, 0, hd.w + 120, hFoot - 20))] : [])
    ),
    rect(0, 0, 1600, 900, VAULT_DARK),
    // The hall above the pit: its vault, a vent onto the lake, the railing along the edge.
    brickVault('adva-fp-vault', 150, -60, 5202),
    lakeVent('adva-fp-v', 1000, 60, 96, 30, 5203),
    line(range(8).map((i) => seg(80 + i * 220, 120, 80 + i * 220, rimY)).join('') + range(7).map((i) => `M${80 + i * 220} 136Q${190 + i * 220} 160 ${300 + i * 220} 136`).join(''), '#15171a', 5),
    path(box(-20, 112, 1640, 20), '#1d2025'),
    line('M-20 113H1620', IRON_LIT, 1.2, { opacity: 0.35 }),
    path(box(438, 128, 64, 26), '#1d2025'),
    path(box(-20, rimY - 8, 1640, 22), BRICK_STONE),
    line(`M-20 ${rimY - 7}H1620`, BRICK_LIT, 1.6, { opacity: 0.5 }),
    // The walls of the pit: brick, soot above, the bands left by the silt as it rose and fell.
    rect(-20, rimY + 14, 1640, siltY - rimY, 'url(#adva-fp-wall)'),
    line(masonry(-20, rimY + 14, 1640, siltY - rimY, 14, 34, 5204), BRICK_JOINT, 1),
    path([620, 1010, 1420].map((x) => box(x, rimY + 14, 44, siltY - rimY)).join(''), '#3f322c'),
    line([620, 1010, 1420].map((x) => seg(x + 1, rimY + 14, x + 1, siltY)).join(''), BRICK_LIT, 1.3, { opacity: 0.35 }),
    line([620, 1010, 1420].map((x) => seg(x + 44, rimY + 14, x + 44, siltY)).join(''), SHADOW, 3, { opacity: 0.4 }),
    rect(-20, rimY + 14, 1640, 200, 'url(#adva-fp-soot)'),
    line('M0 420Q800 412 1600 424M0 470Q800 464 1600 474M0 520Q800 516 1600 526', SILT_LINE, 1.4, { opacity: 0.22 }),
    path('M-20 526Q800 516 1620 526V660H-20Z', SILT_DARK, { opacity: 0.35 }),
    line(weedHang(0, 1600, 528, 70, 22, 5205), '#4f5546', 1.3, { opacity: 0.5 }),
    // A culvert in the back wall, silt slumping out of it.
    archRing(1080, 120, 560, siltY + 10, 22, 9, BRICK_STONE),
    path(archD(1080, 120, 560, siltY + 10) + 'Z', '#0a0908'),
    path(`M1084 ${siltY + 10}Q1100 600 1140 596Q1180 600 1196 ${siltY + 10}Q1240 ${siltY + 30} 1280 ${siltY + 40}H1000Q1040 ${siltY + 30} 1084 ${siltY + 10}Z`, SILT),
    line(`M1090 ${siltY}Q1110 606 1140 602Q1172 606 1190 ${siltY}`, SILT_LIT, 1.2, { opacity: 0.45 }),
    // The chain from the crane above, hanging into the pit.
    line(chainLinks(470, rimY - 40, 466, 300, 470, 404, 18), IRON, 2.2),
    line('M470 408v14q0 22 -20 22q-16 0 -18 -16', IRON, 7),
    // Things left from the last casting: iron flasks stacked by the wall, the loam cope of a great bell half buried.
    path(box(1460, 560, 130, 34) + box(1470, 594, 120, 30) + box(1452, 624, 140, 34), 'url(#adva-fp-iron)'),
    line('M1460 561h130M1470 595h120M1452 625h140', IRON_LIT, 1.2, { opacity: 0.45 }),
    path(range(6).map((i) => ell(1474 + i * 22, 577, 3, 3) + ell(1466 + i * 24, 641, 3, 3)).join(''), '#6a6f78'),
    path(bellD(440, siltY + 30, 280, 240), 'url(#adva-fp-loam)'),
    line(`M362 ${siltY - 150}Q440 ${siltY - 162} 518 ${siltY - 150}M352 ${siltY - 60}Q440 ${siltY - 74} 528 ${siltY - 60}`, IRON, 7),
    line(`M362 ${siltY - 152}Q440 ${siltY - 164} 518 ${siltY - 152}`, IRON_LIT, 1.2, { opacity: 0.4 }),
    line(`M470 ${siltY - 210}l-10 40l14 30l-12 44l10 40l-8 50`, '#1e1612', 3),
    path(`M410 ${siltY - 210}h60l-6 -22h-48Z`, '#5a4636'),
    line(bellD(440, siltY + 30, 280, 240).slice(0, bellD(440, siltY + 30, 280, 240).indexOf('H')), '#b89a80', 1.4, { opacity: 0.5 }),
    // A great ladle on its side, its lip crusted.
    path(`M600 ${siltY + 6}q-6 -50 40 -56q50 2 56 50Z`, '#2a2d32'),
    path(ell(648, siltY - 2, 46, 10), '#121416'),
    line(`M694 ${siltY - 20}l120 -40`, IRON, 8),
    // The silt floor.
    rect(-20, siltY, 1640, 900 - siltY, 'url(#adva-fp-silt)'),
    path(mound(siltY + 2, -20, 1620, 6, 18, 60, 5206), '#5d5b54'),
    mudFloor(0, 1600, siltY + 14, 890, 44, 5207, SILT_DARK),
    ellipse(1000, siltY + 80, 340, 90, 'url(#adva-fp-pool)'),
    // The stair.
    path(`M${sx} ${sBottom}L-20 ${rimY - 30}V${rimY + 40}L${sx + 20} ${sBottom}Z`, SHADOW, { opacity: 0.3 }),
    path(profile, '#5c524b', { stroke: '#2a221e', 'stroke-width': 3 }),
    line(masonry(-20, rimY + 10, sx + 20, sBottom - rimY - 10, 22, 48, 5208), '#3a312b', 1.2, { opacity: 0.9 }),
    path(treads, '#7a6e64'),
    line(noses, RIM, 2, { opacity: 0.7 }),
    line(`M${sx - 6} ${sBottom - 110}L${st.x + 10} ${rimY - 70}M${sx - 6} ${sBottom - 110}V${sBottom - rise}M${sx - run * 5} ${sBottom - rise * 5 - 104}V${sBottom - rise * 5}`, IRON, 5),
    path(mound(sBottom + 4, st.x + 60, sx + 80, 10, 40, 24, 5209), SILT),
    // The strongbox: iron, banded and riveted, sunk to the hasp on one side.
    ellipse((bx0 + bx1) / 2 + 20, bBottom - 30, 170, 20, SHADOW, { opacity: 0.4 }),
    path(front, 'url(#adva-fp-iron)'),
    path(side, '#1b1e22'),
    line(seg(bx0 + 48, bTop, bx0 + 48, bBottom) + seg(bx1 - 48, bTop, bx1 - 48, bBottom), '#16191c', 10),
    path(rivets, '#6a6f78'),
    path(ell(bx1 + dx / 2, bTop + 50, 8, 12), 'none', { stroke: IRON_LIT, 'stroke-width': 3 }),
    ...(boxOpen
      ? [
          // The lid thrown back, the box open on the master's letter; the key in the lock.
          path(`M${bx0} ${bTop}L${bx0 + dx} ${bTop + dy}H${bx1 + dx}L${bx1} ${bTop}Z`, '#07080a'),
          path(`M${bx0 + 6} ${bTop - 2}L${bx0 + dx} ${bTop + dy + 6}V${bTop + dy + 28}L${bx0 + 6} ${bTop + 20}Z`, '#2a2e33'),
          path(`M${bx0 + 30} ${bTop - 4}l70 -18l66 6l-62 20Z`, PAPER),
          line(`M${bx0 + 46} ${bTop - 8}l46 -12M${bx0 + 56} ${bTop - 4}l50 -12M${bx0 + 100} ${bTop - 2}l42 -10`, FADED_INK, 1, { opacity: 0.6 }),
          path(`M${bx0 + dx} ${bTop + dy}L${bx0 + dx + 10} ${bTop + dy - lidH}H${bx1 + dx + 10}L${bx1 + dx} ${bTop + dy}Z`, '#30353b'),
          line(seg(bx0 + dx + 48, bTop + dy, bx0 + dx + 56, bTop + dy - lidH) + seg(bx1 + dx - 48, bTop + dy, bx1 + dx - 40, bTop + dy - lidH), '#16191c', 9),
          path(`M${lx + dx - 9} ${bTop + dy - 30}h18v-36h-18Z`, '#1d2025'),
          path(`M${lx - 10} ${bTop + 26}h20v26h-20Z`, '#1d2025'),
          line(`M${lx} ${bTop + 40}h16`, KEY_IRON, 3),
          line(ell(lx + 22, bTop + 40, 6, 6), KEY_IRON, 3),
          line(`M${bx0 + dx} ${bTop + dy}L${bx0 + dx + 10} ${bTop + dy - lidH}H${bx1 + dx + 10}L${bx1 + dx} ${bTop + dy}M${bx0} ${bBottom - 40}V${bTop}H${bx1}`, RIM, 2.4, { opacity: 0.8 })
        ]
      : [
          // Shut: the lid, its hasp down over the lock.
          path(topFace, '#3e434a'),
          path(box(bx0, bTop, bx1 - bx0, 14), '#2a2e33'),
          line(seg(bx0 + 48, bTop, bx0 + 48 + dx, bTop + dy) + seg(bx1 - 48, bTop, bx1 - 48 + dx, bTop + dy), '#16191c', 10),
          path(`M${lx - 12} ${bTop}h24v40h-24Z`, '#1d2025'),
          path(`M${lx - 3} ${bTop + 22}a3 3 0 1 1 6 0l2 10h-10Z`, '#050607'),
          line(`M${bx0} ${bTop}L${bx0 + dx} ${bTop + dy}H${bx1 + dx}L${bx1} ${bTop}M${bx0} ${bBottom - 40}V${bTop}H${bx1}`, RIM, 2.4, { opacity: 0.8 })
        ]),
    line(`M${bx1 + dx} ${bTop + dy}V${bBottom + dy - 30}`, IRON_LIT, 1.2, { opacity: 0.4 }),
    path(mound(bBottom + 6, bx0 - 40, bx1 + dx + 30, 20, 70, 26, 5210), SILT),
    line(mound(bBottom + 6, bx0 - 40, bx1 + dx + 30, 20, 70, 26, 5210).replace(/L[^Z]*Z/, ''), SILT_LIT, 1.3, { opacity: 0.5 }),
    // The hound, or what is left of it.
    ...(gone
      ? [
          path(heap, SILT),
          path(range(7).map((i) => ell(hd.x + 70 + i * 48 + hash(i, 5211) * 20, hFoot - 20 - hash(i, 5212) * 30, 12 + hash(i, 5213) * 10, 7 + hash(i, 5214) * 5)).join(''), '#7a776e'),
          line(heap.replace(/L[^Z]*Z/, ''), SILT_LIT, 1.4, { opacity: 0.5 }),
          line(ell(hx, hFoot + 12, 120, 12) + ell(hx, hFoot + 12, 200, 20), SILT_LIT, 1, { opacity: 0.3 }),
          path(range(5).map((i) => `M${hd.x + 100 + i * 60} ${r1(hFoot - 40 + hash(i, 5215) * 30)}q-3 7 0 10q3 -3 0 -10Z`).join(''), SILT_LIT, { opacity: 0.6 })
        ]
      : intent === 3
        ? [
            // Sinking: only its back and its eyes above the silt.
            g({ 'clip-path': 'url(#adva-fp-sink)' }, g({ transform: `translate(${hx} ${hFoot + 77}) scale(0.92)` }, silthound(intent, 5216))),
            path(mound(hFoot - 14, hd.x + 10, hd.x + hd.w - 10, 6, 22, 24, 5217), SILT),
            line(mound(hFoot - 14, hd.x + 10, hd.x + hd.w - 10, 6, 22, 24, 5217).replace(/L[^Z]*Z/, ''), SILT_LIT, 1.2, { opacity: 0.45 }),
            line(ell(hx, hFoot - 6, 200, 16) + ell(hx, hFoot, 250, 24), SILT_LIT, 1.1, { opacity: 0.35 })
          ]
        : [
            g({ transform: `translate(${hx} ${hFoot}) scale(0.92)` }, silthound(intent, 5216)),
            ...(intent === 0 ? [line(`M${hd.x - 20} ${hFoot + 10}q-14 -10 0 -20M${hd.x - 40} ${hFoot + 14}q-20 -16 0 -30`, SILT_LIT, 1.4, { opacity: 0.45 })] : [])
          ]),
    // Our lamp from the foot of the stair; drips from the vent.
    drips([[1000, 90, 870], [640, 200, 880]], 5218),
    ellipse(360, 800, 760, 380, 'url(#adva-fp-lamp)'),
    rect(0, 0, 1600, 900, 'url(#adva-fp-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 6: the drowned council chamber, reached through the passage behind the great furnace. Oak panelling
// gone black with damp, brass gone brown, seep water running down every wall and standing on every floor; the
// lake presses on the windows and the dome. The town's arms: a tower standing above the water.

export const PANEL = '#3f2f23';
export const PANEL_DARK = '#241a13';
export const PANEL_LIT = '#8f7558';
export const PANEL_FIELD = '#4a372a';
export const SEEP = '#9cc0c6'; // seep water catching the light
export const WET = '#161c1e';
export const SHADE = '#b3bcc2'; // the clerk's shade: grey, thin, see-through
export const SHADE_LIT = '#e8eef1';
export const SHADE_DARK = '#59646c';
export const INK = '#10131a';
export const PLATE = '#a08245'; // the brass name plates
export const SLIP = '#cfc3a4';
export const SHADE_FILL: readonly Stop[] = [[0, SHADE, 0.5], [0.7, SHADE, 0.34], [1, SHADE, 0]];
export const SHADE_AURA: readonly Stop[] = [[0, SHADE_LIT, 0.22], [0.5, SHADE_LIT, 0.07], [1, SHADE_LIT, 0]];

/** The town's arms: a shield with a tower (battlements, an arched door, a window) standing above three waves; centred on (cx, cy), 80k wide. */
export function townArms(cx: number, cy: number, k: number): { shield: string; tower: string; waves: string } {
  const p = (x: number, y: number): string => `${r1(cx + x * k)} ${r1(cy + y * k)}`;
  const shield = `M${p(-40, -50)}L${p(40, -50)}L${p(40, 6)}Q${p(40, 42)} ${p(0, 60)}Q${p(-40, 42)} ${p(-40, 6)}Z`;
  const tower =
    `M${p(-13, 18)}L${p(-13, -22)}L${p(-18, -24)}L${p(-18, -38)}L${p(-11, -38)}L${p(-11, -32)}L${p(-4, -32)}L${p(-4, -38)}L${p(4, -38)}L${p(4, -32)}L${p(11, -32)}L${p(11, -38)}L${p(18, -38)}L${p(18, -24)}L${p(13, -22)}L${p(13, 18)}Z` +
    `M${p(-5, 18)}L${p(-5, 8)}Q${p(-5, 1)} ${p(0, 1)}Q${p(5, 1)} ${p(5, 8)}L${p(5, 18)}Z` +
    `M${p(-3, -20)}L${p(3, -20)}L${p(3, -9)}L${p(-3, -9)}Z`;
  const wave = (y: number, half: number): string => {
    const n = Math.max(2, Math.round(half / 8));
    const step = (2 * half * k) / n;
    let d = `M${p(-half, y)}`;
    for (let i = 0; i < n; i++) d += `q${r1(step / 2)} ${r1(-5 * k)} ${r1(step)} 0`;
    return d;
  };
  return { shield, tower, waves: wave(27, 32) + wave(37, 28) + wave(47, 18) };
}

/** The arms carved in relief (or cast): a sunk shield, the raised tower and waves, light catching their upper edges. */
export function armsRelief(cx: number, cy: number, k: number, ground: string, relief: string, lit: string): SVGGElement {
  const a = townArms(cx, cy, k);
  const w = Math.max(1, 3 * k);
  return g(
    {},
    path(a.shield, ground),
    line(a.shield, SHADOW, w, { opacity: 0.55 }),
    line(a.shield, lit, 1.2, { opacity: 0.35, transform: 'translate(-1 -1)' }),
    path(a.tower, relief, { 'fill-rule': 'evenodd' }),
    line(a.waves, relief, w * 1.2),
    line(a.tower + a.waves, lit, 1.1, { opacity: 0.5, transform: 'translate(-1 -1.2)' })
  );
}

/** Raised-and-fielded panels in a grid: the sunk border round each panel and the raised field inside it, with lit and shadowed bevels. */
export function panelling(x0: number, x1: number, top: number, bottom: number, cols: number, rows: number, inset = 14): { sunk: string; field: string; lit: string; dark: string } {
  const pw = (x1 - x0) / cols;
  const ph = (bottom - top) / rows;
  let sunk = '';
  let field = '';
  let lit = '';
  let dark = '';
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const x = x0 + i * pw + inset;
      const y = top + j * ph + inset;
      const w = pw - 2 * inset;
      const h = ph - 2 * inset;
      sunk += box(x, y, w, h);
      field += box(x + 9, y + 9, w - 18, h - 18);
      dark += `M${r1(x)} ${r1(y + h)}V${r1(y)}H${r1(x + w)}` + `M${r1(x + w - 9)} ${r1(y + 9)}V${r1(y + h - 9)}H${r1(x + 9)}`;
      lit += `M${r1(x + w)} ${r1(y)}V${r1(y + h)}H${r1(x)}` + `M${r1(x + 9)} ${r1(y + h - 9)}V${r1(y + 9)}H${r1(x + w - 9)}`;
    }
  return { sunk, field, lit, dark };
}

/** Seep water running down a wall: wavering wet streaks from the top band, each ending in a drop. */
export function seepTrails(x0: number, x1: number, top: number, bottom: number, count: number, seed: number): { stains: string; shine: string; drops: string } {
  let stains = '';
  let shine = '';
  let drops = '';
  for (let i = 0; i < count; i++) {
    const x = x0 + (x1 - x0) * hash(i, seed);
    const y0 = top + (bottom - top) * hash(i, seed + 1) * 0.3;
    const len = (bottom - y0) * (0.35 + hash(i, seed + 2) * 0.65);
    const wob = (hash(i, seed + 3) - 0.5) * 14;
    const d = `M${r1(x)} ${r1(y0)}q${r1(wob)} ${r1(len * 0.35)} ${r1(wob * 0.3)} ${r1(len * 0.6)}t${r1(-wob * 0.4)} ${r1(len * 0.4)}`;
    stains += d;
    if (hash(i, seed + 4) > 0.35) shine += d;
    const ex = x + wob * 0.3 - wob * 0.4;
    drops += `M${r1(ex)} ${r1(y0 + len)}q-3 6 0 8q3 -2 0 -8Z`;
  }
  return { stains, shine, drops };
}

/**
 * The clerk's shade: a thin, stooped figure of grey light in a long clerk's coat with a high collar, sleeve
 * guards and round spectacles, a quill in one hand and a ledger under the other arm; its fingertips are black
 * with ink and its hem thins away into the seep water. 'guard': facing us, the quill raised as if to write;
 * 'aside': stepped back in profile, one open hand showing the way. Feet at (x, foot), about 400 tall.
 */
export function clerkShade(x: number, foot: number, pose: 'guard' | 'aside', fill: string, aura: string): SVGGElement {
  const ns = { 'vector-effect': 'non-scaling-stroke' };
  const ripplesD = ell(0, 0, 30, 4) + ell(0, 1, 58, 8) + ell(0, 2, 90, 12);
  if (pose === 'guard') {
    const coat = 'M-46 -300Q-60 -290 -60 -262L-64 -44Q-52 -22 -40 -8Q-20 4 -4 -8Q12 6 30 -4Q50 -18 64 -44L60 -262Q60 -290 46 -300Q0 -312 -46 -300Z';
    const head = ell(0, -362, 21, 28);
    const quill = 'M-24 -258Q-50 -294 -66 -352Q-58 -318 -44 -290Q-34 -270 -24 -258Z M-24 -258Q-34 -290 -60 -340Q-40 -306 -24 -258Z';
    return g(
      { transform: `translate(${x} ${foot})` },
      ellipse(0, -210, 120, 250, `url(#${aura})`),
      line(ripplesD, SHADE_LIT, 1.2, { opacity: 0.35 }),
      path(coat, `url(#${fill})`),
      line('M0 -296V-40M-30 -230q-6 90 -10 200M30 -230q6 90 10 200', SHADE_DARK, 1.4, { opacity: 0.45 }),
      path(range(6).map((i) => ell(4, -282 + i * 30, 2.4, 2.4)).join(''), SHADE_LIT, { opacity: 0.5 }),
      line('M-40 -8q-6 16 0 30M-12 -4q2 16 -4 32M22 -4q8 14 2 30M50 -22q10 12 6 28', SHADE_LIT, 1.2, { opacity: 0.25 }),
      // Collar, stock, neck and head.
      path('M-24 -302L-28 -332Q-14 -322 0 -320Q14 -322 28 -332L24 -302Q0 -294 -24 -302Z', SHADE, { opacity: 0.5 }),
      path('M-8 -318h16l-3 26h-10Z', SHADE_LIT, { opacity: 0.4 }),
      path('M-8 -320v-16h16v16Z', SHADE, { opacity: 0.4 }),
      path(head, SHADE, { opacity: 0.5 }),
      line('M-20 -372q3 -22 20 -24q17 2 20 24M-14 -384q14 -10 28 0M-21 -366q-6 8 -3 18M21 -366q6 8 3 18', SHADE_LIT, 1.3, { opacity: 0.45 }),
      line('M-12 -362q4 2.5 8 0M4 -362q4 2.5 8 0M0 -360l-2 10h4M-6 -342q6 2 12 0M-15 -348q2 6 6 8M15 -348q-2 6 -6 8', SHADE_DARK, 1.4, { opacity: 0.8 }),
      line(ell(-8, -362, 6.5, 5.5) + ell(8, -362, 6.5, 5.5) + 'M-1.5 -363h3M-14.5 -363l-6 -2M14.5 -363l6 -2', SHADE_LIT, 1.5, { opacity: 0.85 }),
      // Right arm raised with the quill, a sleeve guard over the forearm; the ledger under the left arm.
      line('M-50 -292Q-74 -252 -64 -206Q-46 -214 -28 -246', SHADE, 18, { opacity: 0.45 }),
      line('M-62 -210Q-46 -220 -34 -238', SHADE_DARK, 22, { opacity: 0.3 }),
      line('M-72 -214l14 -12M-50 -238l12 -8M-44 -248l10 -2', SHADE_LIT, 1.4, { opacity: 0.5 }),
      path('M12 -212L60 -220L64 -150L16 -142Z', SHADE_DARK, { opacity: 0.45 }),
      line('M16 -146L62 -154M15 -150L61 -158M14 -154L60 -162', SHADE_LIT, 1, { opacity: 0.4 }),
      line('M50 -292Q74 -250 66 -202Q56 -176 32 -172', SHADE, 18, { opacity: 0.45 }),
      line('M66 -206Q60 -186 44 -176', SHADE_DARK, 22, { opacity: 0.3 }),
      line('M56 -206l20 6M40 -186l14 14', SHADE_LIT, 1.4, { opacity: 0.5 }),
      path(quill, SHADE_LIT, { opacity: 0.5 }),
      line('M-18 -240L-62 -346', SHADE_LIT, 1.4, { opacity: 0.8 }),
      path(ell(-24, -250, 9, 8) + ell(30, -172, 9, 8), SHADE, { opacity: 0.6 }),
      // Ink: fingertips, the nib, a drop about to fall.
      path(ell(-17, -255, 3, 2.6) + ell(-15, -249, 3, 2.6) + ell(-17, -243, 3, 2.4) + ell(38, -176, 3, 2.6) + ell(39, -170, 3, 2.6) + ell(37, -164, 2.6, 2.4) + 'M-18 -240l-3 8l4 -1Z M-20 -224q-2 4 0 6q2 -2 0 -6Z', INK, { opacity: 0.85 }),
      line(coat + head, SHADE_LIT, 1.3, { opacity: 0.5, ...ns })
    );
  }
  const coat = 'M-30 -302Q-56 -290 -58 -252L-60 -44Q-44 -18 -24 -8Q-4 2 14 -6Q32 2 46 -16L36 -250Q34 -282 22 -302Q-4 -312 -30 -302Z';
  const head = ell(22, -354, 21, 28);
  return g(
    { transform: `translate(${x} ${foot})` },
    ellipse(20, -210, 130, 250, `url(#${aura})`),
    line(ripplesD, SHADE_LIT, 1.2, { opacity: 0.35 }),
    path(coat, `url(#${fill})`),
    line('M20 -296L28 -30M-20 -240q-10 100 -20 210', SHADE_DARK, 1.4, { opacity: 0.45 }),
    path(range(6).map((i) => ell(26, -282 + i * 30, 2.4, 2.4)).join(''), SHADE_LIT, { opacity: 0.5 }),
    line('M-44 -18q-8 14 -4 30M-16 -6q0 16 -6 30M14 -4q6 14 2 30M40 -14q10 12 8 26', SHADE_LIT, 1.2, { opacity: 0.25 }),
    // The ledger tucked under the far arm, the quill held low.
    path('M-48 -262L-22 -264L-20 -196L-46 -194Z', SHADE_DARK, { opacity: 0.45 }),
    line('M-20 -290Q-38 -240 -30 -178', SHADE, 18, { opacity: 0.45 }),
    path('M-30 -172Q-12 -136 -2 -84Q-14 -124 -32 -160Z', SHADE_LIT, { opacity: 0.45 }),
    line('M-30 -170L-4 -86', SHADE_LIT, 1.4, { opacity: 0.8 }),
    path(ell(-30, -172, 9, 8), SHADE, { opacity: 0.6 }),
    // Collar, head in profile, bowed a little; the hair tied back.
    path('M-14 -302L-8 -332Q8 -324 26 -326L22 -302Q4 -296 -14 -302Z', SHADE, { opacity: 0.5 }),
    path('M6 -318l8 -16h16l-6 16Z', SHADE, { opacity: 0.4 }),
    path(head, SHADE, { opacity: 0.5 }),
    path('M41 -362l12 13l-11 3Z', SHADE, { opacity: 0.6 }),
    line('M41 -362l12 13l-11 3', SHADE_LIT, 1.2, { opacity: 0.6 }),
    line('M2 -364q8 -26 32 -18M2 -360q-4 12 2 22M2 -350q-16 6 -14 22', SHADE_LIT, 1.3, { opacity: 0.45 }),
    line('M30 -358q4 2.5 8 0M34 -336q5 1 9 -1M26 -342q4 6 10 6M8 -356q4 -4 8 0', SHADE_DARK, 1.4, { opacity: 0.8 }),
    line(ell(35, -357, 6, 5.5) + 'M29 -357L8 -354', SHADE_LIT, 1.5, { opacity: 0.85 }),
    // The near arm held out towards the door, palm open.
    line('M8 -290Q60 -278 106 -262', SHADE, 18, { opacity: 0.45 }),
    line('M60 -278Q84 -270 102 -264', SHADE_DARK, 22, { opacity: 0.3 }),
    path('M104 -272q14 -4 24 -2l18 2q4 3 0 6l-16 -1l16 5q3 3 -1 6l-17 -3l12 7q2 3 -2 5l-16 -6q-12 -3 -18 -12Z', SHADE, { opacity: 0.6 }),
    path(ell(144, -267, 3, 2.6) + ell(144, -259, 3, 2.6) + ell(137, -251, 3, 2.6) + ell(-24, -168, 3, 2.6) + ell(-22, -162, 3, 2.6) + 'M-4 -86l2 8l3 -7Z', INK, { opacity: 0.85 }),
    line(coat + head, SHADE_LIT, 1.3, { opacity: 0.5, ...ns })
  );
}

/** A tall arched window in a wall, the lake pressing on its leaded panes: (x, top of the arch, w, bottom). Returns the opening's path too. */
export function lakeWindow(x: number, top: number, w: number, bottom: number): { opening: string; lead: string; frame: string } {
  const r = w / 2;
  const spring = top + r;
  const opening = `M${r1(x)} ${r1(bottom)}V${r1(spring)}A${r1(r)} ${r1(r)} 0 0 1 ${r1(x + w)} ${r1(spring)}V${r1(bottom)}Z`;
  let lead = '';
  // Diamond quarries: two families of diagonals, and the iron mullion and transoms.
  for (let k = -12; k < 30; k++) {
    const c = top + k * 26;
    lead += seg(x, c, x + w, c + w * 0.8) + seg(x + w, c, x, c + w * 0.8);
  }
  const frame = seg(x + r, spring - r, x + r, bottom) + range(Math.floor((bottom - spring) / 90)).map((i) => seg(x, spring + 40 + i * 90, x + w, spring + 40 + i * 90)).join('');
  return { opening, lead, frame };
}

/** A council chair: an arched crest rail between two posts with finials, a splat, and legs below `seat`; seen from the front or from behind. */
export function councilChair(x: number, top: number, seat: number, foot: number, w: number): { wood: string; dark: string; lit: string } {
  const h = w / 2;
  const wood =
    `M${x - h} ${foot}V${top + 18}Q${x - h} ${top + 2} ${x - h + 6} ${top - 6}Q${x} ${top - 16} ${x + h - 6} ${top - 6}Q${x + h} ${top + 2} ${x + h} ${top + 18}V${foot}H${x + h - 8}V${seat + 10}H${x - h + 8}V${foot}Z` +
    ell(x - h + 3, top - 10, 5, 6) +
    ell(x + h - 3, top - 10, 5, 6);
  const dark = box(x - h + 9, top + 24, w - 18, seat - top - 30) + seg(x - h + 6, top + 20, x + h - 6, top + 20);
  const lit = `M${x - h + 1} ${seat}V${top + 18}Q${x - h + 1} ${top + 3} ${x - h + 7} ${top - 5}Q${x} ${top - 15} ${x + h - 7} ${top - 5}`;
  return { wood, dark, lit };
}

// ---------------------------------------------------------------------------------------------------------
// The antechamber

export function antechamber(): SVGGElement {
  const s = SHAPES.antechamber;
  const floorY = 720;
  const vx = 870;

  // The double doors: an oak architrave, two leaves under a round head, the arms carved across the meeting stiles.
  const dr = s.doors;
  const ox = dr.x + 40;
  const ow = dr.w - 80;
  const oSpring = dr.y + 10 + ow / 2;
  const oTop = dr.y + 10;
  const mid = ox + ow / 2;
  const leafD = `M${ox} ${floorY}V${oSpring}A${ow / 2} ${ow / 2} 0 0 1 ${ox + ow} ${oSpring}V${floorY}Z`;
  const leafPanels = panelling(ox + 8, ox + ow - 8, oSpring + 210, floorY - 14, 2, 2, 16);
  const upper = `M${ox + 24} ${oSpring + 180}V${oSpring}A${ow / 2 - 24} ${ow / 2 - 24} 0 0 1 ${ox + ow - 24} ${oSpring}V${oSpring + 180}Z`;

  // The notice board: cork in an oak frame, curled notices, pins; the summons at the top.
  const bd = s.board;
  const bx = bd.x + 10;
  const by = bd.y + 10;
  const bw = bd.w - 20;
  const bh = bd.h - 20;
  const notices: readonly (readonly [number, number, number, number, number])[] = [
    [bx + 24, by + 120, 92, 116, -4],
    [bx + 128, by + 132, 80, 96, 3],
    [bx + 222, by + 118, 90, 124, -2],
    [bx + 40, by + 200, 70, 60, 6],
    [bx + 180, by + 206, 104, 58, -5]
  ];
  let paper = '';
  let curls = '';
  let writing = '';
  let pins = '';
  notices.forEach(([nx, ny, nw, nh, a], i) => {
    const c = Math.cos((a * Math.PI) / 180);
    const sn = Math.sin((a * Math.PI) / 180);
    const px = (u: number, v: number): number => nx + u * c - v * sn;
    const py = (u: number, v: number): number => ny + u * sn + v * c;
    const pt = (u: number, v: number): string => `${r1(px(u, v))} ${r1(py(u, v))}`;
    const curl = 14 + hash(i, 6101) * 14;
    paper += `M${pt(0, 0)}L${pt(nw, 0)}L${pt(nw, nh - curl)}Q${pt(nw - curl * 0.2, nh - curl * 0.3)} ${pt(nw - curl, nh)}L${pt(0, nh)}Z`;
    curls += `M${pt(nw, nh - curl)}Q${pt(nw - curl * 0.9, nh - curl * 0.9)} ${pt(nw - curl, nh)}Q${pt(nw - curl * 0.2, nh - curl * 0.3)} ${pt(nw, nh - curl)}Z`;
    for (let l = 0; l < Math.floor((nh - 30) / 11); l++) {
      const len = (nw - 24) * (0.5 + hash(l, 6102 + i) * 0.5);
      writing += `M${pt(12, 18 + l * 11)}L${pt(12 + len, 18 + l * 11)}`;
    }
    pins += ell(px(nw / 2, 6), py(nw / 2, 6), 4, 4);
  });
  // The summons, pinned at the top: wider, heavier hand, a seal, and a rough scraped patch where the signature was.
  const sx = bx + 92;
  const sy = by + 16;
  const sw = 170;
  const sh = 92;
  const summons = `M${sx} ${sy}H${sx + sw}V${sy + sh - 16}Q${sx + sw - 4} ${sy + sh - 4} ${sx + sw - 18} ${sy + sh}H${sx}Z`;
  const summonsLines = range(4).map((l) => seg(sx + 16, sy + 18 + l * 12, sx + sw - 16 - (l === 3 ? 60 : hash(l, 6103) * 20), sy + 18 + l * 12)).join('');
  const scrape = `M${sx + 92} ${sy + 66}q16 -6 34 -2q18 -4 30 4l-2 14q-16 4 -30 0q-18 4 -32 -2Z`;
  const scratches = range(9).map((i) => seg(sx + 96 + i * 7, sy + 64 + hash(i, 6104) * 4, sx + 90 + i * 7 + hash(i, 6105) * 6, sy + 80 + hash(i, 6106) * 4)).join('');

  // The coat stand: two posts and a rail with seven hooks; six heavy wet coats, the first hook bare.
  const co = s.coats;
  const px0 = co.x + 12;
  const px1 = co.x + co.w - 12;
  const railY = co.y + 34;
  const hookX = range(7).map((i) => px0 + 18 + (i * (px1 - px0 - 36)) / 6);
  const hooks = hookX.map((hx) => `M${r1(hx)} ${railY + 4}v18q0 12 11 12q9 0 10 -9`).join('');
  const COATS = ['#3d4552', '#4f4031', '#37463b', '#4b3539', '#3f4858', '#534833'] as const;
  const coatD = (hx: number, i: number): { body: string; folds: string; wet: string; lit: string; collar: string; sleeve: string } => {
    const len = 320 + hash(i, 6110) * 50;
    const top = railY + 22;
    const w = 40 + hash(i, 6111) * 8;
    const hem = top + len;
    const body =
      `M${r1(hx - 8)} ${top}Q${r1(hx - w + 6)} ${top + 4} ${r1(hx - w)} ${top + 34}L${r1(hx - w - 14)} ${r1(hem - 6)}` +
      `Q${r1(hx - w / 2)} ${r1(hem + 10)} ${r1(hx - 4)} ${r1(hem)}Q${r1(hx + w / 2)} ${r1(hem + 12)} ${r1(hx + w + 12)} ${r1(hem - 4)}L${r1(hx + w)} ${top + 34}Q${r1(hx + w - 6)} ${top + 4} ${r1(hx + 8)} ${top}Z`;
    const collar = `M${r1(hx - 10)} ${top - 4}Q${r1(hx - 30)} ${top + 6} ${r1(hx - 24)} ${top + 34}L${r1(hx - 2)} ${top + 70}L${r1(hx + 22)} ${top + 34}Q${r1(hx + 30)} ${top + 6} ${r1(hx + 10)} ${top - 4}Z`;
    const sleeve = `M${r1(hx - w + 2)} ${top + 36}Q${r1(hx - w - 10)} ${top + 120} ${r1(hx - w - 4)} ${top + 200}l18 4Q${r1(hx - w + 10)} ${top + 120} ${r1(hx - w + 16)} ${top + 40}Z`;
    const folds = range(3).map((f) => `M${r1(hx - w * 0.5 + f * w * 0.55)} ${top + 80}q${r1((hash(f, i + 6112) - 0.5) * 12)} ${r1(len * 0.4)} ${r1((f - 1) * 8)} ${r1(len - 86)}`).join('');
    const wet = `M${r1(hx - w - 10)} ${r1(hem - 90)}Q${r1(hx)} ${r1(hem - 70)} ${r1(hx + w + 8)} ${r1(hem - 94)}L${r1(hx + w + 12)} ${r1(hem - 4)}Q${r1(hx + w / 2)} ${r1(hem + 12)} ${r1(hx - 4)} ${r1(hem)}Q${r1(hx - w / 2)} ${r1(hem + 10)} ${r1(hx - w - 14)} ${r1(hem - 6)}Z`;
    const lit = `M${r1(hx - 8)} ${top}Q${r1(hx - w + 6)} ${top + 4} ${r1(hx - w)} ${top + 34}L${r1(hx - w - 14)} ${r1(hem - 6)}`;
    return { body, folds, wet, lit, collar, sleeve };
  };
  const coats = [1, 2, 3, 4, 5, 6].map((i) => ({ i, ...coatD(hookX[i] ?? 0, i) }));
  const coatDrops = coats
    .map(({ i }) => {
      const hx = hookX[i] ?? 0;
      const yb = railY + 22 + 320 + hash(i, 6110) * 50 + 14;
      return `M${r1(hx - 6)} ${r1(yb)}q-3 6 0 8q3 -2 0 -8Z` + `M${r1(hx + 14)} ${r1(yb + 22 + hash(i, 6113) * 30)}q-3 6 0 8q3 -2 0 -8Z`;
    })
    .join('');

  // The panel we came through, swung open on the dark passage.
  const pnX = 40;
  const pnW = 140;
  const seep = seepTrails(0, 1600, 104, floorY - 20, 22, 6120);
  const walls = panelling(0, 1600, 112, 470, 8, 1, 18);
  const dado = panelling(0, 1600, 492, floorY - 10, 16, 1, 10);
  const floorLines =
    range(26).map((i) => seg(vx + (-1200 + i * 130 - vx) * 0.25, floorY, -1200 + i * 130, 900)).join('') +
    [0, 26, 60, 108, 172].map((d) => seg(0, floorY + d, 1600, floorY + d)).join('');

  return g(
    { class: 'adva-antechamber' },
    defs(
      linear('adva-ka-wall', [[0, '#2a211a'], [1, '#3a2b20']]),
      linear('adva-ka-floor', [[0, '#30353a'], [1, '#14171a']]),
      linear('adva-ka-pass', [[0, '#050505'], [1, '#1a1512']], false),
      linear('adva-ka-cork', [[0, '#7a5f3f'], [1, '#5c4630']]),
      linear('adva-ka-oak', [[0, '#3c2b1f'], [0.5, '#56402e'], [1, '#34261b']], false),
      linear('adva-ka-lake', LAKE),
      radial('adva-ka-lakeglow', LAKE_GLOW),
      radial('adva-ka-cold', [[0, '#9cc0c6', 0.22], [1, '#9cc0c6', 0]]),
      radial('adva-ka-ember', [[0, '#d88a4a', 0.14], [1, '#d88a4a', 0]]),
      radial('adva-ka-lamp', CARRIED_GLOW),
      radial('adva-ka-vignette', VIGNETTE),
      clip('adva-ka-oculi', ell(120, 60, 46, 46) + ell(1500, 60, 46, 46))
    ),
    // Panelled walls, black with damp, under a coffered ceiling.
    rect(0, 0, 1600, floorY, 'url(#adva-ka-wall)'),
    path(walls.sunk + dado.sunk, PANEL_DARK),
    path(walls.field + dado.field, PANEL_FIELD),
    line(walls.lit + dado.lit, PANEL_LIT, 1.2, { opacity: 0.35 }),
    line(walls.dark + dado.dark, '#140f0b', 1.6, { opacity: 0.8 }),
    rect(0, 470, 1600, 22, PANEL),
    line('M0 471H1600M0 491H1600', PANEL_LIT, 1.3, { opacity: 0.45 }),
    rect(0, 96, 1600, 16, PANEL),
    line('M0 97H1600', PANEL_LIT, 1.3, { opacity: 0.45 }),
    rect(0, 0, 1600, 96, '#1a1511'),
    path(range(9).map((i) => box(i * 200 - 40, 0, 26, 96)).join(''), '#251c15'),
    line(range(9).map((i) => seg(i * 200 - 40, 0, i * 200 - 40, 96)).join(''), PANEL_LIT, 1.1, { opacity: 0.3 }),
    line('M0 30H1600M0 64H1600', '#100c09', 2, { opacity: 0.6 }),
    line('M0 32H1600M0 66H1600', PANEL_LIT, 1, { opacity: 0.18 }),
    // Two round lights high in the wall: the lake pressing on them.
    g({ 'clip-path': 'url(#adva-ka-oculi)' }, lakeAbove('adva-ka-lake', 'adva-ka-lakeglow', 60, 0, 1560, 120, 6121)),
    line(ell(120, 60, 46, 46) + ell(1500, 60, 46, 46), '#2a211a', 10),
    line('M120 14V106M74 60H166M1500 14V106M1454 60H1546', '#1d2023', 4),
    ellipse(120, 160, 120, 90, 'url(#adva-ka-cold)'),
    ellipse(1500, 160, 120, 90, 'url(#adva-ka-cold)'),
    // Seep water down the panelling.
    line(seep.stains, WET, 7, { opacity: 0.35 }),
    line(seep.shine, SEEP, 1.1, { opacity: 0.35 }),
    path(seep.drops, SEEP, { opacity: 0.6 }),
    // The panel we came through, swung open on the passage.
    path(box(pnX, 130, pnW, floorY - 130), 'url(#adva-ka-pass)'),
    path(box(pnX + 30, 140, pnW - 30, floorY - 150), '#2a211c', { opacity: 0.55 }),
    line(masonry(pnX + 30, 140, pnW - 30, floorY - 150, 14, 34, 6122), '#120e0b', 1.2, { opacity: 0.8 }),
    ellipse(pnX + 90, floorY - 60, 90, 120, 'url(#adva-ka-ember)'),
    path(`M${pnX} ${floorY}l30 -40h${pnW - 30}V${floorY}Z`, '#1d1916'),
    line(`M${pnX + 30} ${floorY - 40}h${pnW - 30}`, BRICK_LIT, 1.2, { opacity: 0.35 }),
    path(`M${pnX + pnW} 130L${pnX + pnW + 34} 112V${floorY + 10}L${pnX + pnW} ${floorY}Z`, PANEL),
    line(`M${pnX + pnW + 10} 150V${floorY - 10}M${pnX + pnW + 24} 140V${floorY}`, PANEL_DARK, 2),
    line(`M${pnX + pnW + 34} 112V${floorY + 10}`, PANEL_LIT, 1.2, { opacity: 0.4 }),
    path(soles([[pnX + 100, floorY + 40, 0.9], [pnX + 170, floorY + 70, 1], [pnX + 250, floorY + 110, 1.1]]), '#0d1011', { opacity: 0.6 }),
    // Brass sconces either side of the doors, their candles long drowned.
    ...[dr.x - 40, dr.x + dr.w + 40].map((cx) =>
      g(
        {},
        path(ell(cx, 400, 14, 26), BRASS_DARK),
        line(ell(cx, 400, 9, 19), '#3a2d14', 1.4),
        line(`M${cx} 412q0 22 ${cx < 800 ? 22 : -22} 22q${cx < 800 ? 12 : -12} 0 ${cx < 800 ? 12 : -12} -30`, BRASS_DARK, 5),
        path(`M${cx + (cx < 800 ? 20 : -44)} 382h24l-4 6h-16Z`, BRASS_DARK),
        path(`M${cx + (cx < 800 ? 26 : -38)} 382v-34h12v34Z`, '#b9ae94'),
        line(`M${cx + (cx < 800 ? 27 : -37)} 352v14M${cx + (cx < 800 ? 37 : -27)} 350v24`, '#d8ccb0', 2.4, { opacity: 0.8 }),
        line(`M${cx + (cx < 800 ? 32 : -32)} 348v-6`, '#1c1a18', 1.6),
        line(`M${cx - 13} 392a14 26 0 0 1 10 -16`, BRASS_LIT, 1.3, { opacity: 0.6 })
      )
    ),
    // The double doors.
    path(`M${dr.x} ${floorY}V${oSpring}A${dr.w / 2} ${dr.w / 2} 0 0 1 ${dr.x + dr.w} ${oSpring}V${floorY}Z`, PANEL),
    line(`M${dr.x + 10} ${floorY}V${oSpring}A${dr.w / 2 - 10} ${dr.w / 2 - 10} 0 0 1 ${dr.x + dr.w - 10} ${oSpring}V${floorY}`, PANEL_DARK, 3),
    path(`M${mid - 18} ${oTop - 12}h36l-6 34h-24Z`, PANEL_FIELD),
    path(leafD, 'url(#adva-ka-oak)'),
    path(leafPanels.sunk + upper, PANEL_DARK),
    path(leafPanels.field, PANEL_FIELD),
    line(leafPanels.lit, PANEL_LIT, 1.2, { opacity: 0.4 }),
    line(leafPanels.dark, '#140f0b', 1.6, { opacity: 0.8 }),
    path(`M${ox + 34} ${oSpring + 170}V${oSpring}A${ow / 2 - 34} ${ow / 2 - 34} 0 0 1 ${ox + ow - 34} ${oSpring}V${oSpring + 170}Z`, '#3a2b20'),
    armsRelief(mid, oSpring + 60, 1.75, '#2f2219', '#6e553e', '#c9a77c'),
    line(`M${mid} ${oTop}V${floorY}`, '#140f0b', 3),
    path(ell(mid - 20, 520, 13, 13) + ell(mid + 20, 520, 13, 13), 'none', { stroke: BRASS_DARK, 'stroke-width': 5 }),
    path(box(mid - 30, 500, 16, 20) + box(mid + 14, 500, 16, 20), BRASS_DARK),
    line(`M${mid - 33} 520a13 13 0 0 1 13 -13M${mid + 7} 520a13 13 0 0 1 13 -13`, BRASS_LIT, 1.4, { opacity: 0.7 }),
    path(box(ox + 4, floorY - 60, ow - 8, 10), '#1d1612', { opacity: 0.6 }),
    line(`M${ox} ${floorY}V${oSpring}A${ow / 2} ${ow / 2} 0 0 1 ${ox + ow} ${oSpring}V${floorY}`, RIM, 2.5, { opacity: 0.75 }),
    // Two worn steps before the doors.
    path(box(dr.x - 10, floorY, dr.w + 20, 18) + box(dr.x - 30, floorY + 18, dr.w + 60, 20), '#4b4a47'),
    line(`M${dr.x - 10} ${floorY + 1}h${dr.w + 20}M${dr.x - 30} ${floorY + 19}h${dr.w + 60}`, '#9a968e', 1.4, { opacity: 0.5 }),
    // The bench under the notice board.
    path(`M${bd.x - 20} 640h${bd.w + 40}v14h${-bd.w - 40}Z`, PANEL),
    path(box(bd.x, 654, 16, floorY - 654) + box(bd.x + bd.w - 16, 654, 16, floorY - 654) + box(bd.x + bd.w / 2 - 8, 654, 16, floorY - 654), PANEL_DARK),
    line(`M${bd.x - 20} 641h${bd.w + 40}`, PANEL_LIT, 1.3, { opacity: 0.5 }),
    path(`M${bd.x + 40} 640v-18l70 -4v22Z`, '#3a3129'),
    line(`M${bd.x + 40} 622l70 -4`, '#6a5a48', 1.2, { opacity: 0.5 }),
    // The notice board.
    rect(bd.x, bd.y, bd.w, bd.h, PANEL_DARK),
    rect(bx, by, bw, bh, 'url(#adva-ka-cork)'),
    path(pebbles(bx + 4, bx + bw - 4, by + 4, by + bh - 4, 70, 6123, 2), '#4f3c28', { opacity: 0.6 }),
    path(range(6).map((i) => ell(bx + 20 + hash(i, 6124) * (bw - 40), by + 30 + hash(i, 6125) * (bh - 60), 3, 3)).join(''), '#2a211a'),
    path(paper, PAPER),
    path(curls, '#a8997a'),
    line(writing, FADED_INK, 1.2, { opacity: 0.55 }),
    path(summons, '#ddd2b6'),
    line(summonsLines, '#2e2a24', 1.6, { opacity: 0.75 }),
    line(`M${sx + 16} ${sy + 66}h60`, '#2e2a24', 1.4, { opacity: 0.6 }),
    path(scrape, '#bdb196'),
    line(scratches, '#8a7d62', 1, { opacity: 0.8 }),
    path(ell(sx + 50, sy + 76, 10, 10), '#5a2a22'),
    line(ell(sx + 50, sy + 76, 6, 6), '#8a4a3a', 1, { opacity: 0.7 }),
    path(pins + ell(sx + 12, sy + 6, 4, 4) + ell(sx + sw - 12, sy + 6, 4, 4), '#8d8f93'),
    line(`M${sx} ${sy + sh}H${sx + sw - 18}Q${sx + sw - 4} ${sy + sh - 4} ${sx + sw} ${sy + sh - 16}`, SHADOW, 3, { opacity: 0.35, transform: 'translate(2 3)' }),
    line(box(bd.x, bd.y, bd.w, bd.h), RIM, 2.5, { opacity: 0.7 }),
    line(`M${sx} ${sy + sh}V${sy}H${sx + sw}`, RIM, 1.5, { opacity: 0.6 }),
    // The coat stand.
    ellipse((px0 + px1) / 2, floorY + 2, 140, 10, SHADOW, { opacity: 0.5 }),
    path(box(px0 - 10, floorY - 16, px1 - px0 + 20, 16), '#2a2d31'),
    path(`M${px0 - 4} ${floorY - 14}h${px1 - px0 + 8}v8h${-(px1 - px0 + 8)}Z`, '#121618'),
    line(ripples(px0, px1, floorY - 12, floorY - 8, 4, 6126), SEEP, 1, { opacity: 0.5 }),
    path(box(px0 - 6, co.y + 10, 12, floorY - co.y - 26) + box(px1 - 6, co.y + 10, 12, floorY - co.y - 26) + ell(px0, co.y + 6, 9, 9) + ell(px1, co.y + 6, 9, 9), PANEL),
    path(box(px0 - 8, railY - 8, px1 - px0 + 16, 16), PANEL),
    line(`M${px0 - 8} ${railY - 7}h${px1 - px0 + 16}M${px0 - 5} ${floorY - 16}V${co.y + 10}`, PANEL_LIT, 1.3, { opacity: 0.5 }),
    line(hooks, BRASS_DARK, 4),
    ...coats.map(({ i, body, sleeve }) => g({}, path(body, COATS[i - 1] ?? '#333'), path(sleeve, '#000', { opacity: 0.22 }))),
    path(coats.map((c) => c.collar).join(''), '#000', { opacity: 0.28 }),
    line(coats.map((c) => c.collar).join(''), '#8d949c', 1, { opacity: 0.35 }),
    line(coats.map((c) => c.folds).join(''), '#111416', 2.4, { opacity: 0.55 }),
    path(coats.map((c) => c.wet).join(''), '#07090b', { opacity: 0.45 }),
    line(coats.map((c) => c.lit).join(''), '#a4acb5', 1.4, { opacity: 0.55 }),
    path(coats.map(({ i }) => range(3).map((b) => ell((hookX[i] ?? 0) + 4, railY + 110 + b * 46, 2.4, 2.4)).join('')).join(''), BRASS_DARK),
    path(coatDrops, SEEP, { opacity: 0.75 }),
    path(ell(hookX[0] ?? 0, railY + 4, 6, 6), BRASS_DARK),
    line(`M${r1(hookX[0] ?? 0)} ${railY + 4}v18q0 12 11 12q9 0 10 -9`, BRASS_LIT, 2, { opacity: 0.9 }),
    line(`M${px0 - 8} ${railY + 8}V${railY - 8}h${px1 - px0 + 16}V${railY + 8}M${px0 - 6} ${floorY - 16}V${co.y + 10}`, RIM, 2, { opacity: 0.7 }),
    // The floor: wet flags, the doors and the coats mirrored in standing water.
    rect(0, floorY, 1600, 900 - floorY, 'url(#adva-ka-floor)'),
    rect(0, floorY, 1600, 3, '#0b0d0e'),
    line(floorLines, '#0b0d0e', 1.8, { opacity: 0.8 }),
    path(ell(870, 820, 520, 54) + ell(1300, 770, 180, 20) + ell(300, 800, 220, 26), WET, { opacity: 0.7 }),
    g(
      { transform: `translate(0 ${r1((floorY + 38) * 1.45)}) scale(1 -0.45)`, opacity: 0.3 },
      path(leafD, '#6a4f38'),
      armsRelief(mid, oSpring + 60, 1.75, '#2f2219', '#8a6a4e', '#c9a77c'),
      line(`M${ox} ${floorY}V${oSpring}A${ow / 2} ${ow / 2} 0 0 1 ${ox + ow} ${oSpring}V${floorY}M${mid} ${oTop}V${floorY}`, RIM, 2)
    ),
    g(
      { transform: `translate(0 ${r1(floorY * 1.5)}) scale(1 -0.5)`, opacity: 0.22 },
      path(coats.map((c) => c.body).join(''), '#3d4552'),
      path(box(px0 - 6, co.y + 10, 12, floorY - co.y - 26) + box(px1 - 6, co.y + 10, 12, floorY - co.y - 26), PANEL)
    ),
    line(range(18).map((i) => seg(400 + i * 60 + hash(i, 6129) * 30, floorY + 30 + hash(i, 6130) * 120, 440 + i * 60 + hash(i, 6129) * 30, floorY + 30 + hash(i, 6130) * 120)).join(''), SEEP, 1, { opacity: 0.25 }),
    line(ripples(300, 1500, floorY + 30, 880, 26, 6127), SEEP, 1.1, { opacity: 0.3 }),
    drips([[600, 96, 800], [1080, 96, 760], [1300, 96, 820]], 6128),
    ellipse(800, 800, 760, 340, 'url(#adva-ka-lamp)'),
    rect(0, 0, 1600, 900, 'url(#adva-ka-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// The council chamber

export function chamber(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.chamber;
  const open = isSet(state, 'records-open');
  // The round wall's foot, seen from inside: a curve from the near left to the near right, highest at the back.
  const baseD = (dy: number): string => `M-20 ${740 + dy}Q800 ${380 + dy * 1.5} 1620 ${740 + dy}`;
  const baseAt = (x: number): number => {
    const t = (x + 20) / 1640;
    return (1 - t) * (1 - t) * 740 + 2 * t * (1 - t) * 380 + t * t * 740;
  };
  const cornice = (dy: number): string => `M-20 ${150 + dy}Q800 ${40 + dy} 1620 ${150 + dy}`;
  const corniceAt = (x: number): number => {
    const t = (x + 20) / 1640;
    return (1 - t) * (1 - t) * 150 + 2 * t * (1 - t) * 40 + t * t * 150;
  };

  // The dome: glass between iron ribs, the lake pressing on it.
  const ribs = range(17)
    .map((i) => {
      const x = -60 + i * 107;
      const y = corniceAt(x);
      return seg(x, y, 800 + (x - 800) * 0.15, y - 520);
    })
    .join('');
  const rings = [30, 70].map((d) => `M-20 ${150 - d}Q800 ${40 - d * 1.7} 1620 ${150 - d}`).join('');

  // Tall windows round the wall.
  const wins = [
    { x: 92, w: 116 },
    { x: 330, w: 100 },
    { x: 1150, w: 100 },
    { x: 1300, w: 90 }
  ].map((w) => ({ ...w, top: corniceAt(w.x + w.w / 2) + 40, bottom: baseAt(w.x + w.w / 2) - 130 }));
  const panes = wins.map((w) => lakeWindow(w.x, w.top, w.w, w.bottom));
  const winClip = panes.map((p) => p.opening).join('');
  const pilasters = [20, 260, 480, 1080, 1270, 1420].map((x) => ({ x, top: corniceAt(x) + 14, bottom: baseAt(x) }));
  const wainscot = (dy: number): string => `M-20 ${620 + dy}Q800 ${260 + dy} 1620 ${620 + dy}`;
  const seep = seepTrails(0, 1600, 120, 560, 24, 6201);

  // The gallery at the back: a landing before the doors to the antechamber, steps fanning down to the floor.
  const an = s.antechamber;
  const landY = an.y + an.h;
  const dx = an.x + 60;
  const dw = an.w - 120;
  const dSpring = an.y + 10 + dw / 2;
  const dMid = dx + dw / 2;
  const steps = range(5).map((k) => ({ y: landY + k * 24, x0: 610 - k * 16, x1: 990 + k * 16 }));

  // The council table and its seven chairs.
  const tb = s.table;
  const tFar = tb.y + 80;
  const tNear = tb.y + 128;
  const tx0 = tb.x + 60;
  const tx1 = tb.x + tb.w - 40;
  const farX = [650, 820, 990];
  const nearX = [620, 800, 980];
  const farChairs = farX.map((x) => councilChair(x, tFar - 66, tFar + 10, tFar + 10, 64));
  const nearChairs = nearX.map((x) => councilChair(x, tNear - 12, tNear + 120, tNear + 160, 78));
  const head = councilChair(tb.x + 74, tb.y - 92, tNear + 6, tNear + 104, 74);
  const plates = farX.map((x) => box(x - 13, tFar - 64, 26, 9)).join('') + nearX.map((x) => box(x - 16, tNear - 10, 32, 11)).join('');
  const plateLines = farX.map((x) => seg(x - 8, tFar - 60, x + 8, tFar - 60) + seg(x - 6, tFar - 57, x + 4, tFar - 57)).join('') + nearX.map((x) => seg(x - 11, tNear - 6, x + 11, tNear - 6) + seg(x - 9, tNear - 2, x + 5, tNear - 2)).join('');
  const hx = tb.x + 74;
  const hy = tb.y - 66;

  // The lectern with the minutes book.
  const mi = s.minutes;
  const lx = mi.x + mi.w / 2;
  const desk = `M${mi.x + 14} ${mi.y + 66}L${mi.x + mi.w - 10} ${mi.y + 36}L${mi.x + mi.w - 4} ${mi.y + 104}L${mi.x + 6} ${mi.y + 130}Z`;
  const leftPage = `M${mi.x + 26} ${mi.y + 58}Q${mi.x + 70} ${mi.y + 42} ${lx - 2} ${mi.y + 52}L${lx} ${mi.y + 108}Q${mi.x + 68} ${mi.y + 102} ${mi.x + 20} ${mi.y + 118}Z`;
  const rightPage = `M${lx + 4} ${mi.y + 50}Q${mi.x + 150} ${mi.y + 36} ${mi.x + mi.w - 22} ${mi.y + 32}L${mi.x + mi.w - 18} ${mi.y + 92}Q${mi.x + 150} ${mi.y + 94} ${lx + 6} ${mi.y + 106}Z`;
  const stub = `M${lx + 2} ${mi.y + 50}L${lx + 16} ${mi.y + 34}L${lx + 18} ${mi.y + 92}L${lx + 4} ${mi.y + 106}Z`;
  const entry = range(6).map((l) => seg(mi.x + 32 + l * 0.6, mi.y + 64 + l * 8.5, lx - 10 - (l === 5 ? 36 : hash(l, 6202) * 12), mi.y + 60 + l * 8.5)).join('');

  // The clerk's high desk beside the records door, the door itself.
  const re = s.records;
  const rx = re.x + 30;
  const rw = re.w - 60;
  const rSpring = re.y + 40 + rw / 2;
  const rBottom = re.y + re.h;
  const cl = s.clerk;

  return g(
    { class: 'adva-chamber' },
    defs(
      linear('adva-kc-lake', LAKE),
      radial('adva-kc-lakeglow', LAKE_GLOW),
      linear('adva-kc-wall', [[0, '#2e3331'], [1, '#3d4240']]),
      linear('adva-kc-floor', [[0, '#2a2d2e'], [1, '#141718']]),
      linear('adva-kc-table', [[0, '#5a4330'], [1, '#3b2b1f']]),
      linear('adva-kc-dark', [[0, '#050607'], [1, '#14181a']]),
      linear('adva-kc-shade', SHADE_FILL),
      radial('adva-kc-aura', SHADE_AURA),
      radial('adva-kc-cold', [[0, '#8fc0c4', 0.3], [1, '#8fc0c4', 0]]),
      radial('adva-kc-lamp', CARRIED_GLOW),
      radial('adva-kc-vignette', VIGNETTE),
      clip('adva-kc-dome', `M-20 -20H1620V150Q800 40 -20 150Z`),
      clip('adva-kc-wins', winClip)
    ),
    // The round wall: plaster above, oak wainscot below, pilasters between the windows.
    rect(0, 0, 1600, 900, 'url(#adva-kc-wall)'),
    path(range(16).map((i) => box(hash(i, 6203) * 1560, 160 + hash(i, 6204) * 300, 30 + hash(i, 6205) * 80, 14 + hash(i, 6206) * 40)).join(''), '#323735', { opacity: 0.6 }),
    path(`${wainscot(0)}V900H-20Z`, PANEL),
    line(range(30).map((i) => {
      const x = -20 + i * 56;
      return seg(x, baseAt(x) - 120 + 10, x, baseAt(x) - 4);
    }).join(''), PANEL_DARK, 2.5),
    line(wainscot(0), PANEL_LIT, 1.5, { opacity: 0.5 }),
    line(wainscot(8), PANEL_DARK, 6),
    // The windows: the lake hard against the glass, the leading bowed, water running down beneath.
    g({ 'clip-path': 'url(#adva-kc-wins)' }, lakeAbove('adva-kc-lake', 'adva-kc-lakeglow', 60, 100, 1420, 640, 6207)),
    ...wins.map((w) => ellipse(w.x + w.w / 2, (w.top + w.bottom) / 2, w.w * 1.6, (w.bottom - w.top) * 0.75, 'url(#adva-kc-cold)')),
    g({ 'clip-path': 'url(#adva-kc-wins)' }, line(panes.map((p) => p.lead).join(''), '#0f1416', 1.6, { opacity: 0.85 })),
    line(panes.map((p) => p.frame).join(''), '#1d2224', 5),
    line(panes.map((p) => p.opening).join(''), '#5a5f5c', 9),
    line(panes.map((p) => p.opening).join(''), '#a3aaa6', 1.2, { opacity: 0.35, transform: 'translate(-3 -2)' }),
    line(`M${wins[1]?.x ?? 0} ${(wins[1]?.top ?? 0) + 140}l30 24l14 -10l26 30M${(wins[2]?.x ?? 0) + 20} ${(wins[2]?.top ?? 0) + 200}l20 30l26 -6`, SEEP, 1.4, { opacity: 0.8 }),
    path(wins.map((w) => box(w.x - 14, w.bottom, w.w + 28, 12)).join(''), '#5a5f5c'),
    line(seep.stains, WET, 7, { opacity: 0.3 }),
    line(seep.shine, SEEP, 1.1, { opacity: 0.35 }),
    path(seep.drops, SEEP, { opacity: 0.6 }),
    path(pilasters.map((p) => box(p.x - 16, p.top, 32, p.bottom - p.top)).join(''), '#4a4f4c'),
    line(pilasters.map((p) => seg(p.x - 15, p.top, p.x - 15, p.bottom) + seg(p.x - 6, p.top + 20, p.x - 6, p.bottom - 20) + seg(p.x + 6, p.top + 20, p.x + 6, p.bottom - 20)).join(''), '#2c302e', 1.4),
    line(pilasters.map((p) => seg(p.x - 16, p.top + 1, p.x - 16, p.bottom)).join(''), '#a3aaa6', 1.2, { opacity: 0.3 }),
    // The dome: glass between iron ribs, the lake pressing down on it; the cornice round its foot.
    g(
      { 'clip-path': 'url(#adva-kc-dome)' },
      lakeAbove('adva-kc-lake', 'adva-kc-lakeglow', -20, -20, 1620, 150, 6208),
      line(rings, '#141a1d', 5),
      line(ribs, '#1b2023', 14),
      line(ribs, '#6d7a80', 1.2, { opacity: 0.3, transform: 'translate(-6 0)' }),
      line('M620 40l40 -20l30 10M1040 30l26 14l20 -8', SEEP, 1.4, { opacity: 0.7 })
    ),
    line(cornice(0), '#4f5350', 26),
    line(cornice(10), '#262a29', 6),
    line(cornice(-12), '#a3aaa6', 1.4, { opacity: 0.4 }),
    line(range(40).map((i) => {
      const x = -20 + i * 42;
      return seg(x, corniceAt(x) - 10, x, corniceAt(x) + 8);
    }).join(''), '#2c302e', 3),
    // The gallery and the doors back to the antechamber.
    path(`M540 ${landY}H1060V${landY + 30}H540Z`, '#4a4d4c'),
    path(steps.map((st) => `M${st.x0} ${st.y}H${st.x1}L${st.x1 + 10} ${st.y + 24}H${st.x0 - 10}Z`).join(''), '#565957'),
    path(`M${dMid - 64} ${landY}H${dMid + 64}L${dMid + 84} ${landY + 120}H${dMid - 84}Z`, '#4a2b27'),
    line(`M${dMid - 54} ${landY}L${dMid - 72} ${landY + 120}M${dMid + 54} ${landY}L${dMid + 72} ${landY + 120}`, '#8a6a3a', 2, { opacity: 0.6 }),
    path(`M${dMid - 30} ${landY + 30}l26 -6l40 4l-20 10Z M${dMid + 10} ${landY + 80}l30 4l-14 10l-30 -4Z`, '#2a1917', { opacity: 0.8 }),
    line(steps.map((st) => seg(st.x0, st.y + 1, st.x1, st.y + 1)).join(''), '#a3aaa6', 1.3, { opacity: 0.45 }),
    line(steps.map((st, k) => range(6).map((j) => seg(st.x0 + 40 + j * 64 + (k % 2) * 30, st.y + 2, st.x0 + 40 + j * 64 + (k % 2) * 30 - 2, st.y + 23)).join('')).join(''), '#3c3f3e', 1.2, { opacity: 0.7 }),
    line(steps.map((st) => seg(st.x0 - 10, st.y + 24, st.x1 + 10, st.y + 24)).join(''), '#232625', 2),
    path(`M548 ${landY - 50}h100v8h-100Z M952 ${landY - 50}h100v8h-100Z`, '#4f5350'),
    line(range(5).map((i) => seg(556 + i * 22, landY - 42, 556 + i * 22, landY) + seg(960 + i * 22, landY - 42, 960 + i * 22, landY)).join(''), '#3a3e3c', 6),
    path(`M${dx - 22} ${landY}V${dSpring}A${dw / 2 + 22} ${dw / 2 + 22} 0 0 1 ${dx + dw + 22} ${dSpring}V${landY}Z`, PANEL),
    path(`M${dx} ${landY}V${dSpring}A${dw / 2} ${dw / 2} 0 0 1 ${dx + dw} ${dSpring}V${landY}Z`, '#4a372a'),
    line(boards(dx, an.y, dw, landY - an.y, 30, 6209, true).grain, PANEL_DARK, 1.2, { opacity: 0.8 }),
    path(box(dx + 16, dSpring + 76, dw / 2 - 26, 30) + box(dMid + 10, dSpring + 76, dw / 2 - 26, 30) + box(dx + 16, dSpring + 116, dw / 2 - 26, 48) + box(dMid + 10, dSpring + 116, dw / 2 - 26, 48), PANEL_DARK, { opacity: 0.7 }),
    line(`M${dx + 16} ${dSpring + 164}h${dw / 2 - 26}M${dMid + 10} ${dSpring + 164}h${dw / 2 - 26}M${dx + 16} ${dSpring + 106}h${dw / 2 - 26}M${dMid + 10} ${dSpring + 106}h${dw / 2 - 26}`, PANEL_LIT, 1.1, { opacity: 0.45 }),
    armsRelief(dMid, dSpring + 6, 0.8, '#2f2219', '#6e553e', '#c9a77c'),
    line(`M${dMid} ${an.y + 10}V${landY}`, '#140f0b', 2.5),
    path(ell(dMid - 10, dSpring + 120, 5, 5) + ell(dMid + 10, dSpring + 120, 5, 5), BRASS),
    line(`M${dx} ${landY}V${dSpring}A${dw / 2} ${dw / 2} 0 0 1 ${dx + dw} ${dSpring}V${landY}`, RIM, 2.2, { opacity: 0.7 }),
    // The floor: rings of wet flags, the windows mirrored in standing water.
    path(`${baseD(0)}V920H-20Z`, 'url(#adva-kc-floor)'),
    line(baseD(0), '#0b0d0e', 3),
    line([40, 95, 165, 250].map((d) => baseD(d)).join(''), '#0d1011', 1.8, { opacity: 0.8 }),
    line(range(22).map((i) => {
      const x = -300 + i * 100;
      const y = baseAt(Math.max(-20, Math.min(1620, x)));
      return seg(x, y, 800 + (x - 800) * 2.6, 960);
    }).join(''), '#0d1011', 1.6, { opacity: 0.7 }),
    ...wins.map((w) => ellipse(w.x + w.w / 2 + (w.x < 800 ? 40 : -40), w.bottom + 250, w.w * 0.4, 70, 'url(#adva-kc-cold)')),
    line(wins.map((w) => range(4).map((k) => seg(w.x + w.w * 0.3 + (w.x < 800 ? 40 : -40), w.bottom + 200 + k * 26, w.x + w.w * 0.7 + (w.x < 800 ? 40 : -40), w.bottom + 200 + k * 26)).join('')).join(''), SEEP, 1, { opacity: 0.25 }),
    path(ell(300, 820, 240, 30) + ell(1250, 800, 220, 26) + ell(800, 880, 300, 24), WET, { opacity: 0.7 }),
    line(ripples(100, 1500, 760, 890, 24, 6210), SEEP, 1.1, { opacity: 0.3 }),
    // The lectern and the minutes book.
    ellipse(lx, mi.y + mi.h, 110, 10, SHADOW, { opacity: 0.5 }),
    path(`M${lx - 70} ${mi.y + mi.h}l14 -24h112l14 24Z`, PANEL_DARK),
    path(`M${lx - 15} ${mi.y + mi.h - 24}V${mi.y + 130}h30V${mi.y + mi.h - 24}Z`, PANEL),
    path(ell(lx, mi.y + 170, 22, 9) + ell(lx, mi.y + 260, 24, 10) + ell(lx, mi.y + mi.h - 40, 26, 10), PANEL_DARK),
    line(`M${lx - 14} ${mi.y + mi.h - 24}V${mi.y + 130}`, PANEL_LIT, 1.3, { opacity: 0.45 }),
    path(desk, PANEL),
    path(`M${mi.x + 6} ${mi.y + 130}L${mi.x + mi.w - 4} ${mi.y + 104}V${mi.y + 116}L${mi.x + 6} ${mi.y + 142}Z`, PANEL_DARK),
    path(`M${mi.x + 18} ${mi.y + 124}L${lx} ${mi.y + 114}L${mi.x + mi.w - 14} ${mi.y + 98}V${mi.y + 106}L${lx} ${mi.y + 122}L${mi.x + 18} ${mi.y + 132}Z`, '#4a2e24'),
    path(`M${mi.x + 20} ${mi.y + 118}L${lx} ${mi.y + 108}L${lx} ${mi.y + 116}L${mi.x + 20} ${mi.y + 126}Z M${lx + 6} ${mi.y + 106}L${mi.x + mi.w - 18} ${mi.y + 92}V${mi.y + 100}L${lx + 6} ${mi.y + 114}Z`, '#b8ab8c'),
    path(leftPage, PAPER),
    path(rightPage, '#cbbf9e'),
    line(entry, FADED_INK, 1.4, { opacity: 0.75 }),
    path(`M${lx + 16} ${mi.y + 38}L${lx + 30} ${mi.y + 40}L${lx + 30} ${mi.y + 96}L${lx + 18} ${mi.y + 92}Z`, '#6a604c', { opacity: 0.45 }),
    path(stub, '#efe6cf'),
    line(`M${lx + 16} ${mi.y + 34}L${lx + 18} ${mi.y + 92}`, '#5a5040', 1.6),
    line(`M${lx + 6} ${mi.y + 60}l6 -6M${lx + 6} ${mi.y + 74}l7 -7`, FADED_INK, 1, { opacity: 0.6 }),
    line(`M${lx} ${mi.y + 116}q-6 40 2 70M${lx + 8} ${mi.y + 114}q4 34 -2 60`, '#6a2e2a', 3),
    line(`M${lx + 2} ${mi.y + 50}L${lx + 16} ${mi.y + 34}L${lx + 18} ${mi.y + 92}M${mi.x + 14} ${mi.y + 66}L${mi.x + mi.w - 10} ${mi.y + 36}M${mi.x + 26} ${mi.y + 58}Q${mi.x + 70} ${mi.y + 42} ${lx - 2} ${mi.y + 52}M${lx + 4} ${mi.y + 50}Q${mi.x + 150} ${mi.y + 36} ${mi.x + mi.w - 22} ${mi.y + 32}`, RIM, 2, { opacity: 0.7 }),
    // The high chair at the head of the table: no plate, only the four nail holes and the clean wood where it was.
    path(head.wood, '#3a2a1e'),
    path(head.dark, '#22180f', { opacity: 0.8 }),
    path(`M${hx - 34} ${tb.y - 96}Q${hx - 40} ${tb.y - 116} ${hx - 22} ${tb.y - 120}Q${hx - 10} ${tb.y - 150} ${hx} ${tb.y - 152}Q${hx + 10} ${tb.y - 150} ${hx + 22} ${tb.y - 120}Q${hx + 40} ${tb.y - 116} ${hx + 34} ${tb.y - 96}Z`, '#3a2a1e'),
    path(ell(hx, tb.y - 160, 7, 9), '#3a2a1e'),
    line(`M${hx - 26} ${tb.y - 110}q10 -6 14 -20M${hx + 26} ${tb.y - 110}q-10 -6 -14 -20M${hx - 6} ${tb.y - 128}h12`, '#22180f', 1.6),
    path(`M${hx - 62} ${tb.y + 8}h28v14h-28Z M${hx + 34} ${tb.y + 8}h28v14h-28Z`, '#3a2a1e'),
    path(ell(hx - 62, tb.y + 15, 8, 9) + ell(hx + 62, tb.y + 15, 8, 9), '#3a2a1e'),
    line(`M${hx - 50} ${tb.y + 22}V${tb.y + 70}M${hx + 50} ${tb.y + 22}V${tb.y + 70}`, '#3a2a1e', 7),
    line(head.lit, PANEL_LIT, 1.3, { opacity: 0.5 }),
    path(box(hx - 17, hy, 34, 13), '#7a5e44'),
    path(ell(hx - 13, hy + 3, 1.6, 1.6) + ell(hx + 13, hy + 3, 1.6, 1.6) + ell(hx - 13, hy + 10, 1.6, 1.6) + ell(hx + 13, hy + 10, 1.6, 1.6), '#0c0907'),
    line(`M${hx - 18} ${hy + 14}l6 -4M${hx + 18} ${hy - 1}l-5 4`, '#1c140e', 1.2),
    // The far chairs, then the table.
    ...farChairs.map((c) => path(c.wood, '#3a2a1e')),
    path(farChairs.map((c) => c.dark).join(''), '#22180f', { opacity: 0.8 }),
    line(farChairs.map((c) => c.lit).join(''), PANEL_LIT, 1.2, { opacity: 0.45 }),
    ellipse((tx0 + tx1) / 2, tb.y + tb.h - 6, 400, 16, SHADOW, { opacity: 0.5 }),
    path(box(tx0 - 10, tNear + 24, 22, tb.h - 152) + box(tx1 - 12, tNear + 24, 22, tb.h - 152), PANEL_DARK),
    path(ell(tx0 + 1, tNear + 70, 16, 10) + ell(tx1 - 1, tNear + 70, 16, 10), PANEL_DARK),
    path(`M${tx0 + 40} ${tFar}H${tx1 - 40}L${tx1} ${tNear}H${tx0}Z`, 'url(#adva-kc-table)'),
    line(grain(tx0 + 40, tFar + 4, tx1 - tx0 - 80, tNear - tFar - 8, 5, 6211), '#33251a', 1.1, { opacity: 0.8 }),
    path(box(tx0 - 6, tNear, tx1 - tx0 + 12, 24), PANEL),
    line(`M${tx0 - 6} ${tNear + 1}h${tx1 - tx0 + 12}`, PANEL_LIT, 1.4, { opacity: 0.6 }),
    path(ell(760, tFar + 26, 120, 10) + ell(980, tFar + 30, 60, 6), '#24282a', { opacity: 0.6 }),
    line(ell(760, tFar + 26, 70, 5), SEEP, 1, { opacity: 0.4 }),
    // On the table: papers before each seat, inkwells, a candlestick fallen on its side.
    path(farX.map((x) => `M${x - 26} ${tFar + 8}l46 -2l4 14l-48 2Z`).join('') + nearX.map((x) => `M${x - 30} ${tNear - 22}l54 -3l6 16l-58 3Z`).join(''), PAPER, { opacity: 0.85 }),
    path(farX.map((x) => box(x + 28, tFar + 2, 10, 8)).join('') + nearX.map((x) => box(x + 36, tNear - 26, 12, 10)).join(''), '#1d2025'),
    path(`M880 ${tFar + 14}l90 10l-2 8l-90 -10Z`, BRASS_DARK),
    path(ell(970, tFar + 28, 12, 6), BRASS_DARK),
    // The six brass plates (the head chair's is gone).
    path(plates, PLATE),
    line(plateLines, '#4a3a1a', 1, { opacity: 0.8 }),
    line(farX.map((x) => seg(x - 13, tFar - 64, x + 13, tFar - 64)).join('') + nearX.map((x) => seg(x - 16, tNear - 10, x + 16, tNear - 10)).join(''), BRASS_LIT, 1.2, { opacity: 0.7 }),
    // The near chairs, their backs to us.
    ...nearChairs.map((c) => path(c.wood, '#3a2a1e')),
    path(nearChairs.map((c) => c.dark).join(''), '#22180f', { opacity: 0.8 }),
    line(nearChairs.map((c) => c.lit).join(''), PANEL_LIT, 1.3, { opacity: 0.5 }),
    path(nearX.map((x) => box(x - 16, tNear - 10, 32, 11)).join(''), PLATE),
    line(nearX.map((x) => seg(x - 11, tNear - 6, x + 11, tNear - 6) + seg(x - 9, tNear - 2, x + 5, tNear - 2)).join(''), '#4a3a1a', 1, { opacity: 0.8 }),
    line(`M${tx0 - 6} ${tNear + 24}V${tNear}L${tx0 + 40} ${tFar}H${tx1 - 40}L${tx1 + 6} ${tNear}V${tNear + 24}M${hx - 37} ${tFar}V${tb.y - 96}Q${hx - 40} ${tb.y - 116} ${hx - 22} ${tb.y - 120}Q${hx - 10} ${tb.y - 150} ${hx} ${tb.y - 152}`, RIM, 2, { opacity: 0.65 }),
    // The clerk's high desk by the records door.
    path(`M${cl.x + 10} 560l90 -14l4 16l-94 14Z`, PANEL),
    path(box(cl.x + 16, 574, 10, 140) + box(cl.x + 94, 562, 10, 150), PANEL_DARK),
    path(`M${cl.x + 22} 552l70 -10v-8l-70 10Z`, '#b8ab8c'),
    path(box(cl.x + 80, 528, 14, 12), '#1d2025'),
    line(`M${cl.x + 10} 561l90 -14`, PANEL_LIT, 1.2, { opacity: 0.5 }),
    // The records door: shut behind the shade, or standing ajar on the dark room.
    path(`M${rx - 20} ${rBottom}V${rSpring}A${rw / 2 + 20} ${rw / 2 + 20} 0 0 1 ${rx + rw + 20} ${rSpring}V${rBottom}Z`, '#4f5350'),
    line(voussoirs(rx + rw / 2, rSpring, rw / 2, 20, 7), '#2c302e', 1.6),
    path(`M${rx} ${rBottom}V${rSpring}A${rw / 2} ${rw / 2} 0 0 1 ${rx + rw} ${rSpring}V${rBottom}Z`, open ? 'url(#adva-kc-dark)' : PANEL),
    ...(open
      ? [
          line(range(5).map((i) => seg(rx + 4, rSpring + 40 + i * 70, rx + rw - 30, rSpring + 46 + i * 70)).join(''), '#2a2a26', 4, { opacity: 0.8 }),
          path(range(8).map((i) => box(rx + 6 + (i % 3) * 14, rSpring + 18 + Math.floor(i / 3) * 70, 10, 22)).join(''), '#3a3328', { opacity: 0.7 }),
          path(`M${rx + rw - 22} ${rBottom + 6}V${rSpring - 6}Q${rx + rw - 14} ${rSpring - 30} ${rx + rw} ${rSpring - 34}V${rBottom}Z`, PANEL),
          line(`M${rx + rw - 22} ${rBottom + 6}V${rSpring - 6}`, PANEL_LIT, 1.4, { opacity: 0.6 }),
          path(`M${rx} ${rBottom}L${rx + rw - 22} ${rBottom + 6}L${rx + rw - 60} ${rBottom + 40}L${rx - 30} ${rBottom + 34}Z`, '#8fc0c4', { opacity: 0.06 })
        ]
      : [
          line(boards(rx, rSpring - rw / 2, rw, rBottom - rSpring + rw / 2, 20, 6212, true).seams, PANEL_DARK, 2),
          path(box(rx, rSpring + 40, rw, 12) + box(rx, rBottom - 90, rw, 12), '#2b2724'),
          line(ell(rx + 18, rSpring + 200, 8, 8), '#8d8f93', 3),
          path(`M${rx + 14} ${rSpring + 220}h8v14h-8Z`, '#1c1a18')
        ]),
    path(box(rx - 26, rBottom, rw + 52, 10), '#5f6571'),
    line(`M${rx} ${rBottom}V${rSpring}A${rw / 2} ${rw / 2} 0 0 1 ${rx + rw} ${rSpring}V${rBottom}`, RIM, 2.5, { opacity: 0.7 }),
    // The clerk's shade: before the door, or stepped aside from it.
    open ? clerkShade(cl.x + 50, 704, 'aside', 'adva-kc-shade', 'adva-kc-aura') : clerkShade(cl.x + cl.w - 26, 708, 'guard', 'adva-kc-shade', 'adva-kc-aura'),
    drips([[700, 120, 690], [1120, 110, 820], [420, 140, 860]], 6213),
    ellipse(800, 820, 760, 340, 'url(#adva-kc-lamp)'),
    rect(0, 0, 1600, 900, 'url(#adva-kc-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// The records room

export function recordsRoom(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.records;
  const told = isSet(state, 'clerk-told') || isSet(state, 'canal-gate');
  const lifted = isSet(state, 'canal-gate');
  const floorY = 720;

  // Shelves along the back wall, crammed with boxes, bundles tied with tape and ledgers.
  const shX0 = 330;
  const shX1 = 1100;
  const shelfY = [250, 370, 490, 610] as const;
  let boxesD = '';
  let labels = '';
  let bundles = '';
  let tapes = '';
  let sheets = '';
  let ledgers = '';
  shelfY.forEach((y, r) => {
    for (let x = shX0 + 10, i = 0; x < shX1 - 90; i++) {
      const kind = hash(i, 6301 + r);
      if (kind < 0.45) {
        const w = 54 + hash(i, 6302 + r) * 20;
        const h = 70 + hash(i, 6303 + r) * 30;
        boxesD += box(x, y - h, w, h);
        labels += box(x + w * 0.25, y - h + 16, w * 0.5, 14);
        x += w + 4;
      } else if (kind < 0.8) {
        // A stack of document bundles, each tied round with tape.
        const n = 2 + Math.floor(hash(i, 6304 + r) * 3);
        let by = y;
        for (let k = 0; k < n; k++) {
          const bh = 18 + hash(k + i, 6305 + r) * 10;
          const bw = 58 + hash(k + i, 6307 + r) * 10;
          const off = (hash(k + i, 6308 + r) - 0.5) * 8;
          by -= bh;
          bundles += `M${r1(x + off)} ${r1(by + bh)}l2 ${r1(-bh)}h${r1(bw - 4)}l2 ${r1(bh)}Z`;
          tapes += seg(x + off + bw * 0.5, by, x + off + bw * 0.5, by + bh) + `M${r1(x + off + bw * 0.5)} ${r1(by + 3)}l-5 -6M${r1(x + off + bw * 0.5)} ${r1(by + 3)}l6 -5`;
          sheets += range(2).map((l) => seg(x + off + 5, by + bh * (0.35 + l * 0.3), x + off + bw - 5, by + bh * (0.35 + l * 0.3))).join('');
        }
        x += 74;
      } else {
        const w = 70;
        for (let k = 0; k < 4; k++) ledgers += box(x + k * 17, y - 86 + hash(k + i, 6306) * 12, 15, 86 - hash(k + i, 6306) * 12);
        x += w + 4;
      }
    }
  });

  // The door back to the chamber, standing open.
  const dr = s.door;
  const dx = dr.x + 34;
  const dw = dr.w - 68;
  const dSpring = dr.y + 30 + dw / 2;
  const dBottom = dr.y + dr.h;

  // The reading desk and the ballot box with its seven slips.
  const sl = s.slips;
  const dTop = sl.y + 130;
  const bx = sl.x + 40;
  const bw = 150;
  const bTop = dTop - 76;
  const slipAt = (x: number, y: number, a: number): string => {
    const c = Math.cos((a * Math.PI) / 180);
    const sn = Math.sin((a * Math.PI) / 180);
    const p = (u: number, v: number): string => `${r1(x + u * c - v * sn)} ${r1(y + u * sn + v * c * 0.6)}`;
    return `M${p(0, 0)}L${p(44, 0)}L${p(44, 28)}L${p(0, 28)}Z`;
  };
  // Six slips laid out in two rows of three before the box (aye: a filled dot; nay: a ring), the seventh apart.
  const slips6: readonly (readonly [number, number, number, boolean])[] = [
    [sl.x + 200, dTop - 36, -6, true],
    [sl.x + 252, dTop - 34, 4, false],
    [sl.x + 204, dTop - 14, 3, false],
    [sl.x + 254, dTop - 12, -4, true],
    [sl.x + 152, dTop - 14, -10, true],
    [sl.x + 140, dTop - 34, 8, false]
  ];
  const slipsD = slips6.map(([x, y, a]) => slipAt(x, y, a)).join('');
  const ayes = slips6.filter((v) => v[3]).map(([x, y]) => ell(x + 28, y + 8, 3.2, 2.4)).join('');
  const nays = slips6.filter((v) => !v[3]).map(([x, y]) => ell(x + 28, y + 8, 3.4, 2.6)).join('');
  const notches = slips6.map(([x, y], i) => range(i + 2).map((k) => seg(x + 5 + k * 3, y + 3, x + 5 + k * 3, y + 8)).join('') + seg(x + 6, y + 14, x + 22, y + 14)).join('');
  // The seventh: seat one, aye, and no name where the others carry one.
  const s7x = sl.x + 96;
  const s7y = dTop + 6;

  // The water-gate: an arch onto the canal, an iron gate in it, and the great wheel that lifts it.
  const wg = s['water-gate'];
  const ax = wg.x + 130;
  const aw = wg.w - 150;
  const aSpring = wg.y + 40 + aw / 2;
  const aBottom = floorY;
  const archOpen = `M${ax} ${aBottom}V${aSpring}A${aw / 2} ${aw / 2} 0 0 1 ${ax + aw} ${aSpring}V${aBottom}Z`;
  const lift = lifted ? 250 : 0;
  const gateBars =
    range(Math.floor(aw / 26)).map((i) => seg(ax + 14 + i * 26, wg.y + 20 - lift, ax + 14 + i * 26, aBottom + 6 - lift)).join('') +
    [0.2, 0.45, 0.7, 0.92].map((f) => seg(ax, wg.y + 20 + (aBottom - wg.y - 20) * f - lift, ax + aw, wg.y + 20 + (aBottom - wg.y - 20) * f - lift)).join('');
  const gateSpikes = range(Math.floor(aw / 26)).map((i) => `M${ax + 8 + i * 26} ${aBottom + 4 - lift}l6 14l6 -14Z`).join('');
  const wx = wg.x + 70;
  const wy = wg.y + 270;
  const wr = 70;
  const turn = lifted ? Math.PI / 8 : 0;
  const spokes = range(8)
    .map((i) => {
      const a = (i * Math.PI) / 4 + turn;
      return seg(wx + 12 * Math.cos(a), wy + 12 * Math.sin(a), wx + wr * Math.cos(a), wy + wr * Math.sin(a));
    })
    .join('');
  const knobs = range(8)
    .map((i) => {
      const a = (i * Math.PI) / 4 + turn + Math.PI / 8;
      return ell(wx + (wr + 12) * Math.cos(a), wy + (wr + 12) * Math.sin(a), 6, 6);
    })
    .join('');
  const handles = range(8)
    .map((i) => {
      const a = (i * Math.PI) / 4 + turn + Math.PI / 8;
      return seg(wx + wr * Math.cos(a), wy + wr * Math.sin(a), wx + (wr + 10) * Math.cos(a), wy + (wr + 10) * Math.sin(a));
    })
    .join('');
  // The chain through the spokes and its seal lock, or the chain fallen in a heap on the floor.
  const lockX = wx - 4;
  const lockY = wy + 132;
  const chainOn =
    chainLinks(lockX - 12, lockY - 22, wx - 84, wy + 30, wx - 40, wy - 34, 11) +
    chainLinks(wx - 40, wy - 34, wx + 10, wy - 64, wx + 44, wy + 18, 9) +
    chainLinks(wx + 44, wy + 18, wx + 36, wy + 96, lockX + 12, lockY - 22, 8) +
    chainLinks(lockX, lockY + 24, lockX - 30, lockY + 70, wx - 60, floorY - 40, 6);
  const heap = chainLinks(wx - 90, floorY + 30, wx - 40, floorY + 6, wx + 20, floorY + 34, 10) + chainLinks(wx + 20, floorY + 34, wx - 30, floorY + 50, wx - 60, floorY + 22, 8) + chainLinks(wx - 60, floorY + 22, wx - 20, floorY + 14, wx + 40, floorY + 20, 7);

  // Shelving for the canal tunnel beyond the arch and the narrow boat.
  const canalTop = 610;
  const boat = `M${ax + 30} ${canalTop + 54}Q${ax + 70} ${canalTop + 72} ${ax + aw - 20} ${canalTop + 40}L${ax + aw - 10} ${canalTop + 26}Q${ax + aw * 0.55} ${canalTop + 44} ${ax + 40} ${canalTop + 40}Z`;

  const floorLines = flagstones(floorY, 800, 380, 6307);
  const seep = seepTrails(0, 1600, 120, floorY - 20, 18, 6309);

  return g(
    { class: 'adva-records' },
    defs(
      linear('adva-kr-wall', [[0, '#2c302f'], [1, '#3b3f3d']]),
      linear('adva-kr-floor', [[0, '#363938'], [1, '#161817']]),
      linear('adva-kr-canal', [[0, '#04070a'], [0.6, '#0c1a20'], [1, '#14303a']]),
      linear('adva-kr-tunnel', [[0, '#0a0d0f'], [1, '#1c2226']], false),
      linear('adva-kr-chamber', [[0, '#10181b'], [1, '#22343a']]),
      linear('adva-kr-box', [[0, '#5a4630'], [1, '#433323']]),
      linear('adva-kr-lake', LAKE),
      radial('adva-kr-lakeglow', LAKE_GLOW),
      radial('adva-kr-cold', [[0, '#8fc0c4', 0.3], [1, '#8fc0c4', 0]]),
      radial('adva-kr-lamp', CARRIED_GLOW),
      radial('adva-kr-shadow', [[0, SHADOW, 0.55], [0.6, SHADOW, 0.3], [1, SHADOW, 0]]),
      radial('adva-kr-vignette', VIGNETTE),
      clip('adva-kr-arch', archOpen)
    ),
    // A low stone vault over close walls.
    stoneWall(0, 0, 1600, floorY, 34, 70, 6308, '#3a3e3d'),
    path(`M-20 -20H1620V120Q800 40 -20 120Z`, '#202423'),
    line(range(30).map((i) => {
      const x = -20 + i * 58;
      const t = (x + 20) / 1640;
      const y = (1 - t) * (1 - t) * 120 + 2 * t * (1 - t) * 40 + t * t * 120;
      return seg(x, y, 800 + (x - 800) * 0.6, -20);
    }).join(''), '#151817', 1.4),
    line('M-20 120Q800 40 1620 120', '#4f5350', 12),
    line('M-20 112Q800 32 1620 112', WALL_LIT, 1.3, { opacity: 0.35 }),
    line(seep.stains, WET, 7, { opacity: 0.35 }),
    line(seep.shine, SEEP, 1.1, { opacity: 0.3 }),
    // The shelves.
    path(box(shX0 - 16, 140, shX1 - shX0 + 32, floorY - 140), '#1a1512'),
    path(boxesD, 'url(#adva-kr-box)'),
    path(labels, '#b8ab8c', { opacity: 0.8 }),
    line(boxesD, '#2a2017', 1.6),
    path(bundles, '#b3a585'),
    line(bundles, '#6a5e48', 1.2),
    line(sheets, '#8a7e64', 0.9, { opacity: 0.8 }),
    line(tapes, '#6e3a2c', 2, { opacity: 0.8 }),
    path(ledgers, '#4a3e30'),
    line(ledgers, '#2a2017', 1.2),
    path(shelfY.map((y) => box(shX0 - 16, y, shX1 - shX0 + 32, 12)).join('') + box(shX0 - 16, 140, shX1 - shX0 + 32, 14) + box(shX0 - 16, 140, 14, floorY - 140) + box(shX1 + 2, 140, 14, floorY - 140), PANEL),
    line(shelfY.map((y) => seg(shX0 - 16, y + 1, shX1 + 16, y + 1)).join(''), PANEL_LIT, 1.3, { opacity: 0.5 }),
    path(`M${shX0 + 380} ${shelfY[0] - 4}l60 -40l10 6l-56 40Z M${shX0 + 90} ${shelfY[2] - 4}l70 -26l4 10l-68 24Z`, PAPER, { opacity: 0.7 }),
    // The floor: wet flags, papers fallen from the shelves, water running towards the gate.
    rect(0, floorY, 1600, 900 - floorY, 'url(#adva-kr-floor)'),
    rect(0, floorY, 1600, 3, '#0b0d0e'),
    line(floorLines, '#0b0c0c', 2, { opacity: 0.9 }),
    path(ell(600, 800, 260, 30) + ell(1050, 860, 220, 22), WET, { opacity: 0.7 }),
    line(ripples(300, 1200, 770, 890, 16, 6312), SEEP, 1.1, { opacity: 0.3 }),
    path('M420 760l60 -8l8 20l-62 8Z M480 800l70 4l-4 20l-70 -4Z M1000 780l54 -12l10 18l-56 10Z', PAPER, { opacity: 0.6 }),
    // The door back to the chamber, open on its cold light.
    archRing(dx, dw, dSpring, dBottom, 26, 9, '#4f5350'),
    path(`M${dx} ${dBottom}V${dSpring}A${dw / 2} ${dw / 2} 0 0 1 ${dx + dw} ${dSpring}V${dBottom}Z`, 'url(#adva-kr-chamber)'),
    path(`M${dx + 10} ${dBottom}V${dSpring + 140}h${dw - 40}V${dBottom}Z`, '#1a2a2e', { opacity: 0.8 }),
    path(`M${dx + dw * 0.45} ${dSpring + 40}q20 -8 30 20v${dBottom - dSpring - 110}h-30Z`, '#8fc0c4', { opacity: 0.12 }),
    path(`M${dx} ${dBottom}V${dSpring - 4}L${dx + 22} ${dSpring + 10}V${dBottom + 8}Z`, PANEL),
    line(`M${dx + 22} ${dSpring + 10}V${dBottom + 8}`, PANEL_LIT, 1.3, { opacity: 0.5 }),
    path(`M${dx} ${dBottom}L${dx + dw} ${dBottom}L${dx + dw + 60} ${dBottom + 60}L${dx + 20} ${dBottom + 70}Z`, '#8fc0c4', { opacity: 0.06 }),
    line(`M${dx} ${dBottom}V${dSpring}A${dw / 2} ${dw / 2} 0 0 1 ${dx + dw} ${dSpring}V${dBottom}`, RIM, 2.5, { opacity: 0.7 }),
    // The water-gate: the arch, the canal tunnel beyond, the iron gate down in the water or lifted clear.
    archRing(ax, aw, aSpring, aBottom, 34, 11, '#4f5350'),
    g(
      { 'clip-path': 'url(#adva-kr-arch)' },
      rect(ax, wg.y, aw, aBottom - wg.y, 'url(#adva-kr-tunnel)'),
      path(`M${ax} ${wg.y}H${ax + aw}V${canalTop - 40}Q${ax + aw / 2} ${canalTop - 150} ${ax} ${canalTop - 40}Z`, '#0f1315'),
      line(range(5).map((k) => `M${r1(ax + aw * (0.08 + k * 0.07))} ${canalTop}V${r1(canalTop - 120 + k * 10)}A${r1(aw * (0.42 - k * 0.07))} ${r1(aw * (0.42 - k * 0.07))} 0 0 1 ${r1(ax + aw * (0.92 - k * 0.07))} ${r1(canalTop - 120 + k * 10)}V${canalTop}`).join(''), '#2a3338', 2, { opacity: 0.8 }),
      ellipse(ax + aw * 0.5, canalTop - 40, aw * 0.45, 130, 'url(#adva-kr-cold)'),
      path(`M${ax + aw * 0.38} ${canalTop}V${canalTop - 90}A${aw * 0.12} ${aw * 0.12} 0 0 1 ${ax + aw * 0.62} ${canalTop - 90}V${canalTop}Z`, '#3d6a70'),
      path(`M${ax + aw * 0.42} ${canalTop}V${canalTop - 80}A${aw * 0.08} ${aw * 0.08} 0 0 1 ${ax + aw * 0.58} ${canalTop - 80}V${canalTop}Z`, '#7fb5b3', { opacity: 0.5 }),
      rect(ax, canalTop, aw, aBottom - canalTop + 20, 'url(#adva-kr-canal)'),
      line(ripples(ax, ax + aw, canalTop + 6, aBottom, 12, 6310), LAKE_LINE, 1.2, { opacity: 0.45 }),
      line(range(6).map((k) => seg(ax + aw * 0.44 + k * 6, canalTop + 8 + k * 14, ax + aw * 0.44 + k * 6 + 14 + k * 3, canalTop + 8 + k * 14)).join(''), LAKE_GLINT, 1.4, { opacity: 0.5 }),
      ...(lifted
        ? [
            ellipse(ax + aw / 2, canalTop + 50, aw * 0.42, 16, '#04070a', { opacity: 0.7 }),
            path(boat, '#3a2c21'),
            path(`M${ax + 46} ${canalTop + 44}Q${ax + aw * 0.55} ${canalTop + 48} ${ax + aw - 14} ${canalTop + 30}L${ax + aw - 22} ${canalTop + 38}Q${ax + aw * 0.55} ${canalTop + 56} ${ax + 52} ${canalTop + 50}Z`, '#1a130e'),
            line(`M${ax + 40} ${canalTop + 40}Q${ax + aw * 0.55} ${canalTop + 44} ${ax + aw - 10} ${canalTop + 26}`, OAK_LIT, 1.6, { opacity: 0.6 }),
            line(`M${ax + 70} ${canalTop + 30}L${ax + aw - 40} ${canalTop + 6}M${ax + 30} ${canalTop + 54}q-30 10 -40 40`, '#6b5642', 3)
          ]
        : []),
      line(gateBars, '#1c1e22', 7),
      line(gateBars, IRON_LIT, 1.2, { opacity: 0.35, transform: 'translate(-2 0)' }),
      path(gateSpikes, '#1c1e22')
    ),
    path(box(ax - 40, aBottom, aw + 80, 12), '#5f6571'),
    line(`M${ax - 40} ${aBottom + 1}h${aw + 80}`, WALL_LIT, 1.3, { opacity: 0.5 }),
    ...(lifted
      ? [
          path(`M${ax - 10} ${aBottom + 12}Q${ax - 120} ${aBottom + 60} ${ax - 380} ${aBottom + 120}Q${ax - 200} ${aBottom + 150} ${ax + aw + 40} ${aBottom + 140}L${ax + aw + 30} ${aBottom + 12}Z`, '#0e1a1f', { opacity: 0.85 }),
          line(ripples(ax - 300, ax + aw, aBottom + 20, aBottom + 140, 14, 6311), SEEP, 1.2, { opacity: 0.5 }),
          line(`M${ax} ${aBottom + 4}h${aw}`, SEEP, 2, { opacity: 0.6 }),
          line(`M${ax - 10} ${aBottom + 12}Q${ax - 120} ${aBottom + 60} ${ax - 380} ${aBottom + 120}`, SEEP, 1.4, { opacity: 0.45 })
        ]
      : []),
    line(archOpen.slice(0, -1), RIM, 2.5, { opacity: 0.7 }),
    // The lifting gear: a drum over the arch, a chain from it to the gate's head, down to the great wheel.
    path(box(ax + aw / 2 - 40, wg.y - 6, 80, 30), '#26292d'),
    line(chainLinks(ax + aw / 2, wg.y + 24, ax + aw / 2, wg.y + 40 + (lifted ? 0 : 20), ax + aw / 2, wg.y + 60 - lift * 0.1, 3), IRON, 2),
    line(chainLinks(ax + aw / 2 - 40, wg.y + 12, (ax + aw / 2 - 40 + wx) / 2, (wg.y + wy) / 2 - 10, wx, wy - 6, 16), '#1c1e22', 2.6),
    path(box(wx - 16, wy - 16, 32, floorY - wy + 16), '#2f3338'),
    line(`M${wx - 16} ${floorY}V${wy - 16}`, IRON_LIT, 1.2, { opacity: 0.4 }),
    path(ell(wx, wy, wr + 4, wr + 4) + ell(wx, wy, wr - 6, wr - 6), '#2a2e33', { 'fill-rule': 'evenodd' }),
    line(spokes, '#2a2e33', 8),
    line(handles, '#2a2e33', 6),
    path(knobs, '#3a3f46'),
    path(ell(wx, wy, 16, 16), '#1c1e22'),
    line(`M${wx - wr - 3} ${wy}A${wr + 3} ${wr + 3} 0 0 1 ${wx + wr + 3} ${wy}`, IRON_LIT, 1.4, { opacity: 0.45 }),
    line(`M${wx - wr - 4} ${wy}A${wr + 4} ${wr + 4} 0 0 1 ${wx} ${wy - wr - 4}`, RIM, 2.2, { opacity: 0.75 }),
    ...(told
      ? [
          // The chain lies where it fell, the seal lock open beside it.
          ellipse(wx - 30, floorY + 30, 90, 14, SHADOW, { opacity: 0.5 }),
          line(heap, '#15171a', 4.4),
          line(heap, IRON_LIT, 1.2, { opacity: 0.55, transform: 'translate(-1 -1)' }),
          line(`M${wx + 56} ${floorY + 34}q-6 -30 14 -34q18 -2 20 14`, '#3a3f46', 6),
          path(ell(wx + 70, floorY + 44, 22, 20), '#3a3f46'),
          armsRelief(wx + 70, floorY + 44, 0.3, '#2a2e33', '#7d848e', '#c3c8ce')
        ]
      : [
          // The chain through the spokes, its ends joined by the council's seal lock.
          path(ell(wx - 60, floorY - 40, 10, 10) + box(wx - 66, floorY - 56, 12, 8), '#1c1e22'),
          line(chainOn, '#15171a', 4.4),
          line(chainOn, IRON_LIT, 1.2, { opacity: 0.55, transform: 'translate(-1 -1)' }),
          line(`M${lockX - 16} ${lockY - 18}q0 -26 16 -26q16 0 16 26`, '#3a3f46', 6),
          path(ell(lockX, lockY, 26, 26), '#3a3f46'),
          armsRelief(lockX, lockY, 0.36, '#2a2e33', '#7d848e', '#c3c8ce'),
          line(ell(lockX, lockY, 26, 26), RIM, 1.8, { opacity: 0.7 })
        ]),
    crate(1000, 640, 90, 80, 6313),
    crate(380, 650, 110, 70, 6314),
    // The reading desk and the ballot box.
    ellipse(sl.x + sl.w / 2 + 20, sl.y + 120, 230, 170, 'url(#adva-kr-shadow)'),
    ellipse(sl.x + sl.w / 2, floorY + 4, 190, 12, SHADOW, { opacity: 0.5 }),
    path(box(sl.x + 10, dTop + 18, 14, floorY - dTop - 18) + box(sl.x + sl.w - 24, dTop + 18, 14, floorY - dTop - 18), PANEL_DARK),
    path(box(sl.x + 16, floorY - 70, sl.w - 32, 10), PANEL_DARK),
    path(`M${sl.x + 30} ${floorY - 70}v-26l60 -4v30Z M${sl.x + 100} ${floorY - 70}v-20h50v20Z`, '#b3a585', { opacity: 0.8 }),
    path(`M${sl.x} ${dTop}L${sl.x + 16} ${dTop - 40}H${sl.x + sl.w - 16}L${sl.x + sl.w} ${dTop}Z`, '#4f3a2a'),
    line(grain(sl.x + 20, dTop - 36, sl.w - 40, 32, 3, 6315), '#33251a', 1.1),
    path(box(sl.x - 4, dTop, sl.w + 8, 18), PANEL),
    line(`M${sl.x - 4} ${dTop + 1}h${sl.w + 8}`, PANEL_LIT, 1.4, { opacity: 0.6 }),
    // The box: front, side, the lid thrown back on its hinges, the slot in it.
    ellipse(bx + bw / 2 + 10, bTop + 68, bw * 0.65, 8, SHADOW, { opacity: 0.5 }),
    path(box(bx, bTop, bw, 68), '#6b4f36'),
    path(`M${bx + bw} ${bTop}l22 -14v66l-22 16Z`, '#4f3a29'),
    path(`M${bx} ${bTop}l22 -14h${bw}l-22 14Z`, '#120d09'),
    path(`M${bx + 8} ${bTop - 4}l14 -8h${bw - 16}l-14 8Z`, SLIP, { opacity: 0.55 }),
    path(`M${bx + 22} ${bTop - 14}L${bx + 34} ${bTop - 58}H${bx + bw + 34}L${bx + bw + 22} ${bTop - 14}Z`, '#5c4430'),
    path(`M${bx + 22} ${bTop - 14}L${bx + 34} ${bTop - 58}l-6 -2L${bx + 16} ${bTop - 14}Z`, '#3a2a1e'),
    path(`M${bx + 66} ${bTop - 40}h64l-1 6h-64Z`, '#140e0a'),
    path(box(bx + 34, bTop - 20, 16, 7) + box(bx + bw - 6, bTop - 20, 16, 7), BRASS_DARK),
    line(`M${bx + 22} ${bTop - 14}L${bx + 34} ${bTop - 58}H${bx + bw + 34}`, OAK_LIT, 1.3, { opacity: 0.55 }),
    line(grain(bx + 6, bTop + 6, bw - 12, 56, 3, 6316), '#4a3626', 1.2),
    armsRelief(bx + bw / 2, bTop + 32, 0.36, '#4f3a29', '#8a6a4a', PATTERN_LIT),
    path(box(bx + 10, bTop - 2, 14, 6) + box(bx + bw - 24, bTop - 2, 14, 6), BRASS_DARK),
    // The slips.
    path(slipsD, SLIP),
    line(slipsD, '#7a6e56', 1, { opacity: 0.7 }),
    path(ayes, INK),
    line(nays, INK, 1.4),
    line(notches, FADED_INK, 1.1, { opacity: 0.8 }),
    path(`M${s7x} ${s7y}l62 -4l4 34l-62 4Z`, '#ddd2b6'),
    line(`M${s7x + 8} ${s7y + 6}v8`, INK, 1.6),
    path(ell(s7x + 44, s7y + 10, 4.4, 3.4), INK),
    line(`M${s7x + 8} ${s7y + 26}l46 -3`, '#7a6e56', 1, { 'stroke-dasharray': '2 3' }),
    line(`M${sl.x} ${dTop}L${sl.x + 16} ${dTop - 40}H${sl.x + sl.w - 16}L${sl.x + sl.w} ${dTop}M${bx} ${bTop + 68}V${bTop}l22 -14l12 -44H${bx + bw + 34}M${s7x} ${s7y}l62 -4`, RIM, 2, { opacity: 0.7 }),
    // A candle stub, a stool.
    path(`M${sl.x + sl.w - 50} ${dTop - 8}v-8h20v8Z M${sl.x + sl.w - 44} ${dTop - 16}v-22h8v22Z`, '#b9ae94'),
    path('M560 720l6 -70h8l-4 70Z M620 720l-2 -70h8l4 70Z M552 652h86v-12h-86Z', PANEL_DARK),
    drips([[520, 110, 780], [940, 80, 850], [1260, 90, 860]], 6317),
    ellipse(790, 700, 700, 360, 'url(#adva-kr-lamp)'),
    rect(0, 0, 1600, 900, 'url(#adva-kr-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 7: the canals under the drowned old town, reached through the records room's water-gate. Low vaults
// of wet stone over black water, the lake pressing in through broken bays; a lock between the canal head and
// the lower reach, and in the reach the eels.

export const CANAL: readonly Stop[] = [[0, '#10232a'], [0.45, '#0a171d'], [1, '#04080b']];
export const CANAL_LIT = '#6fa3a8';
export const CANAL_STONE = '#41474b';
export const CANAL_JOINT = '#25292c';
export const SLIME = '#3a4733';
export const SLIME_LIT = '#7d8b5e';
export const WETLINE = '#121718';
export const FOAM = '#d9e8e6';
export const ASH = '#b39a74'; // the punt pole: pale ash with an iron shoe
export const ASH_DARK = '#6e5a42';
export const EEL = '#d8d0b2'; // pale as tallow
export const EEL_DARK = '#8a846c';
export const EEL_LIT = '#f4efdc';
export const EEL_MOUTH = '#2a2d2c';
export const GILT = '#c9a04a';
export const GILT_DARK = '#6f5622';
export const GILT_LIT = '#f0d68e';
export const ROBE = '#5b2433';
export const MIST_FILL: readonly Stop[] = [[0, ECHO, 0.46], [0.6, ECHO, 0.28], [1, ECHO, 0]];
export const MIST_AURA: readonly Stop[] = [[0, ECHO, 0.3], [0.5, ECHO, 0.09], [1, ECHO, 0]];
export const COLD_POOL: readonly Stop[] = [[0, COLD_LIGHT, 0.2], [0.6, COLD_LIGHT, 0.06], [1, COLD_LIGHT, 0]];

/** Points along a cubic Bezier (for the eels' bodies and other long curves). */
export function bezPts(p0: readonly [number, number], p1: readonly [number, number], p2: readonly [number, number], p3: readonly [number, number], n: number): [number, number][] {
  return range(n + 1).map((i) => {
    const t = i / n;
    const u = 1 - t;
    return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]];
  });
}

/** A cog's outline: n square teeth round a wheel of radius r. */
export function cogD(cx: number, cy: number, r: number, n: number): string {
  return (
    range(4 * n)
      .map((k) => {
        const a = (k * Math.PI * 2) / (4 * n);
        const rr = k % 4 < 2 ? r + 5 : r;
        return `${k ? 'L' : 'M'}${r1(cx + rr * Math.cos(a))} ${r1(cy + rr * Math.sin(a))}`;
      })
      .join('') + 'Z'
  );
}

/**
 * A paddle gear: a timber post, a cast-iron frame with a pinion and a windlass handle on its spindle, and the
 * toothed rack that lifts the paddle: run up high out of the frame when the paddle is open, down beside the
 * post when it is shut (the pawl then hangs free). Centre x, foot at `base`, the frame on a post `postH` tall.
 */
export function paddleGear(x: number, base: number, postH: number, open: boolean, seed: number): SVGGElement {
  const top = base - postH;
  const fTop = top - 62;
  const cy = top - 34;
  const rackTop = open ? fTop - 170 : fTop - 22;
  const rackBot = Math.min(rackTop + 250, base - 16);
  const teeth = range(Math.floor((rackBot - rackTop - 12) / 10))
    .map((i) => `M${x + 22} ${rackTop + 8 + i * 10}l-5 4l5 4`)
    .join('');
  const pawl = open ? `M${x + 50} ${fTop + 4}L${x + 36} ${fTop + 16}` : `M${x + 50} ${fTop + 4}L${x + 54} ${fTop + 30}`;
  return g(
    {},
    ellipse(x, base + 2, 54, 8, SHADOW, { opacity: 0.5 }),
    path(box(x - 32, base - 14, 64, 16), '#4a4f52'),
    line(`M${x - 32} ${base - 13}h64`, WALL_LIT, 1.2, { opacity: 0.45 }),
    // The rack runs in a guide on the post's side.
    path(box(x + 22, rackTop, 13, rackBot - rackTop) + `M${x + 22} ${rackTop}l6 -8l7 8Z`, '#2c3136'),
    path(teeth, '#2c3136', { stroke: '#2c3136', 'stroke-width': 2 }),
    line(`M${x + 34} ${rackTop + 2}V${rackBot}`, IRON_LIT, 1.3, { opacity: 0.55 }),
    path(box(x - 17, top, 34, postH - 14), OAK),
    line(grain(x - 14, top + 4, 28, postH - 22, 3, seed, true), OAK_DARK, 1.2),
    path(box(x + 18, top + 20, 22, 8) + box(x + 18, base - 60, 22, 8), '#24282c'),
    // The frame, the pinion, the spindle boss and the handle.
    path(`M${x - 30} ${top}L${x - 24} ${fTop}H${x + 46}L${x + 52} ${top}Z`, '#33383d'),
    path(box(x - 34, top - 6, 90, 8) + box(x - 28, fTop - 6, 78, 8), '#24282c'),
    path(cogD(x, cy, 20, 10), '#454b51'),
    path(ell(x, cy, 9, 9), '#1c2024'),
    path(box(x - 4, cy - 4, 8, 8), '#596069'),
    line(`M${x} ${cy}L${x - 40} ${cy + 26}`, '#2a2e33', 7),
    line(`M${x - 40} ${cy + 26}l-6 18`, OAK_LIT, 7),
    line(pawl, '#24282c', 5),
    path(ell(x + 50, fTop + 4, 4, 4), '#596069'),
    line(`M${x - 17} ${base - 14}V${top}M${x - 30} ${top}L${x - 24} ${fTop}H${x + 46}M${x + 22} ${rackBot}V${rackTop}l6 -8l7 8`, RIM, 2, { opacity: 0.7 }),
    line(`M${x - 16} ${cy - 20}a20 20 0 0 1 16 -4`, IRON_LIT, 1.4, { opacity: 0.6 })
  );
}

// ---------------------------------------------------------------------------------------------------------
// The canal quay

/** The lock's water at the upper gate and at the gauge post, for each level (0 empty, 1 half, 2 full). */
export const LOCK_AT_GATE = [702, 634, 568] as const;
export const LOCK_AT_POST = [736, 652, 600] as const;

export function quay(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.quay;
  const fill = isSet(state, 'fill-open');
  const level = Math.max(0, Math.min(2, state.flags['lock-water'] ?? 0));
  const head = state.flags['canal-head'] ?? 0;
  const poleHere = !has(state, 'punt-pole');
  const waterY = 612;
  const nearY = 832;
  const wG = LOCK_AT_GATE[level] ?? 568;
  const wP = LOCK_AT_POST[level] ?? 600;

  // The vaults: an arcade of low arches along the back, one bay broken open to the lake.
  const spans: readonly (readonly [number, number])[] = [[-60, 360], [360, 800], [800, 1240], [1240, 1680]];
  const spring = 250;
  const rise = 104;
  const soffit = `M-60 -20H1680V${spring}` + [...spans].reverse().map(([a, b]) => `A${(b - a) / 2} ${rise} 0 0 0 ${a} ${spring}`).join('') + 'Z';
  // The vault's courses run back from each arch towards the dark.
  const courses = spans
    .map(([a, b]) =>
      range(7)
        .map((k) => {
          const th = (Math.PI * (k + 1)) / 8;
          const x = (a + b) / 2 - ((b - a) / 2) * Math.cos(th);
          const y = spring - rise * Math.sin(th);
          return seg(x, y, (a + b) / 2 + (x - (a + b) / 2) * 0.55, -20);
        })
        .join('')
    )
    .join('');
  const ribs = spans.map(([a, b]) => `M${a} ${spring}A${(b - a) / 2} ${rise} 0 0 1 ${b} ${spring}`).join('');
  const hole = 'M872 40L900 8L960 22L1000 -4L1060 12L1110 -2L1150 30L1172 76L1140 118L1092 132L1040 124L990 140L944 126L900 110L880 78Z';

  // The tunnel back to the water-gate.
  const tx = 572;
  const tw = 196;
  const tSpring = 492;
  const tunnel = `M${tx} ${waterY}V${tSpring}A${tw / 2} ${tw / 2} 0 0 1 ${tx + tw} ${tSpring}V${waterY}Z`;

  // The quay we stand on: a raised platform on the left, its side wall dropping to the water, steps at its foot.
  const edgeX = (y: number): number => 412 + (y - 560) * 0.18;
  const platform = `M-20 560H412L${r1(edgeX(900))} 900H-20Z`;
  const face = `M412 560L${r1(edgeX(900))} 900H${r1(edgeX(900) + 70)}L414 ${waterY}Z`;
  const stepsD = range(5)
    .map((i) => {
      const y = 640 + i * 30;
      const x0 = edgeX(y) + 4;
      return `M${r1(x0)} ${y}h${46 + i * 12}l4 8v22h${-(50 + i * 12)}Z`;
    })
    .join('');
  const treads = range(5).map((i) => seg(edgeX(640 + i * 30) + 4, 640 + i * 30, edgeX(640 + i * 30) + 50 + i * 12, 640 + i * 30)).join('');

  // The boat at the steps.
  const bt = s.boat;
  const hull = `M${bt.x + 26} 706Q${bt.x + 270} 724 ${bt.x + bt.w - 8} 662Q${bt.x + bt.w - 40} 724 ${bt.x + bt.w - 96} 734Q${bt.x + 300} 764 ${bt.x + 32} 756Z`;
  const inside = `M${bt.x + 26} 706L${bt.x + 38} 680Q${bt.x + 270} 690 ${bt.x + bt.w - 8} 662Q${bt.x + 270} 724 ${bt.x + 26} 706Z`;
  const strakes = range(3)
    .map((k) => `M${bt.x + 30} ${718 + k * 12}Q${bt.x + 280} ${736 + k * 10} ${bt.x + bt.w - 30 - k * 24} ${684 + k * 16}`)
    .join('');
  const thwarts = [0.32, 0.62].map((f) => {
    const x = bt.x + 26 + (bt.w - 40) * f;
    return `M${r1(x)} ${r1(712 - 4 * f)}l14 -27h22l-14 27Z`;
  });

  // The pole against the pier.
  const pl = s.pole;
  const pier = { x: 1186, w: 50 };

  // The gauge post and its three notches, the lock's water at its foot.
  const gx = s.gauge.x + 60;
  const notches = [LOCK_AT_POST[2], LOCK_AT_POST[1], 700].map((y) => `M${gx - 14} ${y - 7}l10 7l-10 7Z`).join('');
  const notchCuts = [LOCK_AT_POST[2], LOCK_AT_POST[1], 700].map((y, i) => seg(gx - 4, y, gx + 10 - i * 3, y)).join('');

  // The upper gate of the lock and the lock beyond it.
  const lk = s.lock;
  const gL = lk.x - 8;
  const gR = 1600;
  const gTop = 548;
  const mitre = (gL + gR) / 2 + 6;
  const planks = range(9).map((i) => seg(gL + 20, gTop + 22 + i * 24, gR - 6, gTop + 22 + i * 24)).join('');
  const straps = `M${gL + 22} ${gTop + 30}L${mitre - 8} ${gTop + 200}M${gR - 8} ${gTop + 30}L${mitre + 8} ${gTop + 200}`;
  // While the lock stands below the canal, water squirts through the gate's seams.
  const leaks =
    level < 2 && head > 0
      ? range(5)
          .map((i) => {
            const y = gTop + 28 + i * 24;
            if (y > wG - 10) return '';
            const x = gL + 40 + hash(i, 7120) * (gR - gL - 80);
            return `M${r1(x)} ${y}q${r1(8 + hash(i, 7121) * 10)} 4 ${r1(10 + hash(i, 7122) * 16)} ${r1(wG - y)}`;
          })
          .join('')
      : '';
  const leakFoot =
    level < 2 && head > 0
      ? range(5)
          .map((i) => {
            const y = gTop + 28 + i * 24;
            if (y > wG - 10) return '';
            const x = gL + 40 + hash(i, 7120) * (gR - gL - 80) + 10 + hash(i, 7122) * 16;
            return ell(x, wG + 3, 14, 3);
          })
          .join('')
      : '';
  // The culvert from the upper paddle comes out low in the lock's wing wall.
  const cvX = 1318;
  const cvY = 660;
  const culvert = `M${cvX} ${cvY + 34}V${cvY + 12}a20 20 0 0 1 40 0V${cvY + 34}Z`;
  const gush = fill
    ? wG > cvY + 30
      ? g(
          {},
          path(`M${cvX + 4} ${cvY + 14}Q${cvX + 70} ${cvY + 4} ${cvX + 98} ${wG}H${cvX + 30}Q${cvX + 40} ${cvY + 40} ${cvX + 4} ${cvY + 30}Z`, FOAM, { opacity: 0.55 }),
          line(`M${cvX + 8} ${cvY + 18}Q${cvX + 60} ${cvY + 10} ${cvX + 84} ${wG - 4}M${cvX + 10} ${cvY + 26}Q${cvX + 46} ${cvY + 26} ${cvX + 58} ${wG - 2}`, '#ffffff', 1.6, { opacity: 0.6 }),
          path(ell(cvX + 70, wG + 6, 60, 9) + ell(cvX + 120, wG + 14, 40, 6), FOAM, { opacity: 0.45 })
        )
      : g({}, path(ell(cvX + 30, wG + 10, 64, 12) + ell(cvX + 40, wG + 8, 34, 6), FOAM, { opacity: 0.45 }), line(ell(cvX + 30, wG + 10, 84, 16) + ell(cvX + 30, wG + 12, 110, 22), FOAM, 1.2, { opacity: 0.35 }))
    : g({});

  // Current in the canal while the upper paddle draws water off towards the lock.
  const current = fill
    ? range(12)
        .map((i) => {
          const x = 520 + i * 56 + hash(i, 7123) * 30;
          const y = 770 + hash(i, 7124) * 54;
          const len = 50 + hash(i, 7125) * 40;
          return `M${r1(x)} ${r1(y)}q${r1(len / 2)} ${r1(-8 - hash(i, 7126) * 6)} ${r1(len)} ${r1(-14 - hash(i, 7127) * 8)}`;
        })
        .join('')
    : '';

  const seep = seepTrails(0, 1180, spring, waterY - 40, 16, 7125);
  const floorLines = range(7).map((i) => seg(-20 + i * 70, 560, -120 + i * 86, 900)).join('') + [586, 628, 690, 772, 870].map((y) => seg(-20, y, edgeX(y), y)).join('');

  return g(
    { class: 'adva-quay' },
    defs(
      linear('adva-nq-wall', [[0, '#2a2f32'], [1, '#3b4144']]),
      linear('adva-nq-water', CANAL),
      linear('adva-nq-lock', [[0, '#0c1b20'], [1, '#04080a']]),
      linear('adva-nq-floor', [[0, '#3d4143'], [1, '#202325']]),
      linear('adva-nq-tunnel', [[0, '#07090a'], [1, '#182024']], false),
      linear('adva-nq-gate', [[0, '#46372a'], [0.5, '#6e5640'], [1, '#3e3125']], false),
      linear('adva-nq-lake', LAKE),
      radial('adva-nq-lakeglow', LAKE_GLOW),
      radial('adva-nq-pool', COLD_POOL),
      radial('adva-nq-far', [[0, '#8fc0c4', 0.32], [1, '#8fc0c4', 0]]),
      radial('adva-nq-lamp', CARRIED_GLOW),
      radial('adva-nq-lockglow', [[0, COLD_LIGHT, 0.16], [1, COLD_LIGHT, 0]]),
      radial('adva-nq-vignette', VIGNETTE),
      clip('adva-nq-hole', hole),
      clip('adva-nq-tun', tunnel)
    ),
    // Back wall and the canal's water.
    rect(0, 0, 1600, 900, 'url(#adva-nq-wall)'),
    stoneWall(0, 150, 1600, waterY - 150, 30, 66, 7101, CANAL_STONE),
    line(seep.stains, WET, 7, { opacity: 0.35 }),
    line(seep.shine, SEEP, 1.1, { opacity: 0.3 }),
    path(box(0, waterY - 34, 1600, 34), SLIME, { opacity: 0.55 }),
    line(weedHang(0, 1600, waterY - 34, 70, 26, 7102), SLIME_LIT, 1.3, { opacity: 0.45 }),
    line(`M0 ${waterY - 34}H1600`, WETLINE, 3, { opacity: 0.6 }),
    rect(0, waterY, 1600, 300, 'url(#adva-nq-water)'),
    // The vault: arcade, courses, the broken bay with the lake pressing down through it.
    path(soffit, '#1a1e21'),
    line(courses, '#111416', 1.4, { opacity: 0.45 }),
    g({ 'clip-path': 'url(#adva-nq-hole)' }, lakeAbove('adva-nq-lake', 'adva-nq-lakeglow', 860, -10, 1180, 150, 7103)),
    line(hole, '#2b3033', 6),
    line('M900 110L944 126L990 140L1040 124L1092 132L1140 118', WALL_LIT, 1.3, { opacity: 0.4 }),
    line(ribs, '#50565a', 18),
    line(ribs, WALL_LIT, 1.4, { opacity: 0.35, transform: 'translate(0 9)' }),
    path(box(-10, spring - 6, 30, 20) + box(350, spring - 6, 22, 20) + box(790, spring - 6, 22, 20) + box(1230, spring - 6, 22, 20), '#50565a'),
    lightCone('adva-nq-shaft', 1020, 110, 960, 700, 150, [[0, COLD_LIGHT, 0.16], [0.6, COLD_LIGHT, 0.05], [1, COLD_LIGHT, 0]]),
    ellipse(960, 690, 260, 46, 'url(#adva-nq-pool)'),
    // Mooring rings and an iron ladder in the back wall.
    line(ell(300, waterY - 50, 9, 9) + ell(880, waterY - 50, 9, 9) + 'M1120 300V612M1150 300V612' + range(10).map((i) => seg(1120, 320 + i * 30, 1150, 320 + i * 30)).join(''), IRON, 3.4),
    // The tunnel back to the records room's water-gate, a far cold light at its end.
    archRing(tx, tw, tSpring, waterY, 28, 9, '#50565a'),
    g(
      { 'clip-path': 'url(#adva-nq-tun)' },
      rect(tx, 380, tw, 240, 'url(#adva-nq-tunnel)'),
      line(range(4).map((k) => `M${tx + 20 + k * 18} ${waterY}V${tSpring + 6 + k * 10}A${tw / 2 - 20 - k * 18} ${tw / 2 - 20 - k * 18} 0 0 1 ${tx + tw - 20 - k * 18} ${tSpring + 6 + k * 10}V${waterY}`).join(''), '#2a3236', 2, { opacity: 0.8 }),
      ellipse(tx + tw / 2, waterY - 30, 60, 70, 'url(#adva-nq-far)'),
      path(`M${tx + tw / 2 - 16} ${waterY}V${waterY - 46}a16 16 0 0 1 32 0V${waterY}Z`, '#7fb5b3', { opacity: 0.45 }),
      line(`M${tx + 60} ${waterY - 2}h76`, LAKE_GLINT, 1.4, { opacity: 0.5 })
    ),
    // The canal: ripples, the shaft of lake light on it, the tunnel's light trailing across.
    line(ripples(420, 1180, waterY + 8, nearY, 30, 7104), CANAL_LIT, 1.2, { opacity: 0.35 }),
    line(range(7).map((k) => seg(tx + 70 + k * 4, waterY + 10 + k * 18, tx + 120 + k * 9, waterY + 10 + k * 18)).join(''), LAKE_GLINT, 1.4, { opacity: 0.45 }),
    line(current, FOAM, 1.4, { opacity: 0.55 }),
    // The boat, its reflection and its mooring line.
    g({ transform: `translate(0 ${r1(756 * 2 + 4)}) scale(1 -1)`, opacity: 0.16 }, path(hull, '#6b5642')),
    ellipse(bt.x + bt.w / 2, 744, bt.w / 2 - 20, 14, '#020405', { opacity: 0.6 }),
    path(hull, '#3a2c21'),
    line(strakes, '#21180f', 1.6),
    path(inside, '#17110c'),
    path(thwarts.join(''), '#5a4532'),
    line(thwarts.join(''), OAK_LIT, 1, { opacity: 0.4 }),
    path(`M${bt.x + bt.w - 8} 662l8 -10l-2 14Z`, '#3a2c21'),
    line(`M${bt.x + 26} 706Q${bt.x + 270} 724 ${bt.x + bt.w - 8} 662M${bt.x + 38} 680Q${bt.x + 270} 690 ${bt.x + bt.w - 8} 662`, OAK_LIT, 1.4, { opacity: 0.55 }),
    line(`M${bt.x + 26} 706Q${bt.x + 270} 724 ${bt.x + bt.w - 8} 662`, RIM, 2.2, { opacity: 0.7 }),
    line(ripples(bt.x - 10, bt.x + bt.w, 748, 770, 7, 7105), CANAL_LIT, 1.2, { opacity: 0.5 }),
    // The quay platform, its wall and steps.
    path(face, '#353a3d'),
    line(masonry(412, 560, 140, 340, 26, 50, 7106), CANAL_JOINT, 1.4, { opacity: 0.8 }),
    path(stepsD, '#4b5053'),
    line(treads, WALL_LIT, 1.3, { opacity: 0.5 }),
    path(range(2).map((i) => box(edgeX(760 + i * 30) + 4, 760 + i * 30 + 10, 70 + i * 12, 20)).join(''), SLIME, { opacity: 0.6 }),
    path(platform, 'url(#adva-nq-floor)'),
    line(floorLines, '#17191b', 1.6, { opacity: 0.8 }),
    line(`M-20 560H412L${r1(edgeX(900))} 900`, WALL_LIT, 1.6, { opacity: 0.45 }),
    path(ell(150, 760, 120, 18) + ell(330, 840, 90, 12), WET, { opacity: 0.6 }),
    // A coil of rope and a boathook on the quay.
    line(ell(120, 640, 34, 10) + ell(120, 636, 26, 8) + ell(120, 632, 18, 5), '#7a6a4e', 4),
    line(`M40 790L200 720`, ASH_DARK, 5),
    path(`M200 720l12 -10l-4 12l8 2l-12 4Z`, IRON),
    // The mooring bollard and line.
    path(`M380 704v-30q0 -10 14 -10q14 0 14 10v30Z`, '#2c3034'),
    line(`M394 688Q470 730 ${bt.x + 34} 700`, '#8a7a5c', 3),
    path(ell(394, 704, 18, 5), SHADOW, { opacity: 0.5 }),
    // The upper paddle on its post.
    g({ transform: `translate(${s['fill-paddle'].x + 110} 650) scale(1.3) translate(${-(s['fill-paddle'].x + 110)} -650)` }, paddleGear(s['fill-paddle'].x + 110, 650, 120, fill, 7107)),
    path(box(s['fill-paddle'].x + 70, 662, 80, 14), '#151819'),
    line(range(5).map((i) => seg(s['fill-paddle'].x + 76 + i * 16, 664, s['fill-paddle'].x + 76 + i * 16, 674)).join(''), '#3b4044', 2),
    // The near quay's edge.
    path(box(400, nearY, 800, 900 - nearY), '#383c3f'),
    line(masonry(400, nearY + 14, 800, 60, 40, 110, 7108), CANAL_JOINT, 1.4),
    path(box(400, nearY, 800, 14), '#4f5457'),
    line(`M400 ${nearY + 1}H1200`, WALL_LIT, 1.4, { opacity: 0.5 }),
    // The lock: the head wall over the gate, the wing wall, the gate, the water inside at its level.
    path(box(1236, 250, 364, 650), CANAL_STONE),
    line(masonry(1236, 250, 364, 650, 30, 64, 7109), CANAL_JOINT, 1.4),
    path(box(gL - 4, 500, gR - gL + 4, gTop - 500), '#080b0c'),
    line(`M${gL + 30} ${gTop - 34}h120M${gL + 200} ${gTop - 30}h80`, LAKE_GLINT, 1.2, { opacity: 0.3 }),
    path(box(gL - 14, 474, gR - gL + 14, 28), '#565c60'),
    line(`M${gL - 14} 475H${gR}`, WALL_LIT, 1.4, { opacity: 0.5 }),
    line(range(5).map((i) => seg(gL + 30 + i * 46, 476, gL + 30 + i * 46, 502)).join(''), CANAL_JOINT, 1.4),
    // The gate: two leaves of heavy planks, iron straps, heel and mitre posts, a walkway and rail on top.
    path(box(gL, gTop, gR - gL, 360), 'url(#adva-nq-gate)'),
    line(planks, '#20180f', 1.6),
    line(grain(gL + 20, gTop + 4, gR - gL - 30, 200, 7, 7128), '#3a2d20', 1, { opacity: 0.6 }),
    line(straps, '#1e2226', 7),
    line(straps, IRON_LIT, 1.2, { opacity: 0.35, transform: 'translate(0 -3)' }),
    path(box(gL, gTop, 18, 360) + box(mitre - 8, gTop, 16, 360) + box(gR - 18, gTop, 18, 360), '#2e241b'),
    path(range(6).map((i) => ell(gL + 9, gTop + 30 + i * 40, 2.4, 2.4) + ell(mitre, gTop + 30 + i * 40, 2.4, 2.4)).join(''), '#15181b'),
    path(box(gL - 10, gTop - 12, gR - gL + 20, 16), '#4a3a2c'),
    line(`M${gL - 10} ${gTop - 11}H${gR + 10}`, OAK_LIT, 1.4, { opacity: 0.6 }),
    line(`M${gL - 4} ${gTop - 12}V${gTop - 58}M${mitre} ${gTop - 12}V${gTop - 58}M${gR - 10} ${gTop - 12}V${gTop - 58}M${gL - 4} ${gTop - 56}H${gR}M${gL - 4} ${gTop - 34}H${gR}`, '#202428', 3),
    // The balance beam reaching back over the wing wall.
    path(`M${gL + 12} ${gTop - 4}L1240 ${gTop - 30}V${gTop - 6}L${gL + 12} ${gTop + 16}Z`, '#3a2d22'),
    line(`M${gL + 12} ${gTop - 4}L1240 ${gTop - 30}`, OAK_LIT, 1.3, { opacity: 0.5 }),
    // Black wet below the full line, a band of slime along it.
    path(box(1236, LOCK_AT_GATE[2] - 4, 364, 340), '#06090a', { opacity: 0.25 }),
    line(`M1236 ${LOCK_AT_GATE[2] - 4}H1600`, SLIME_LIT, 3, { opacity: 0.45 }),
    line(`M1236 ${LOCK_AT_GATE[1]}H1600`, SLIME_LIT, 1.6, { opacity: 0.3 }),
    line(weedHang(1240, 1600, LOCK_AT_GATE[2] - 2, 30, 24, 7110), SLIME_LIT, 1.2, { opacity: 0.55 }),
    path(culvert, '#050708'),
    line(`M${cvX - 4} ${cvY + 34}V${cvY + 12}a24 24 0 0 1 48 0V${cvY + 34}`, '#5a6064', 6),
    line(leaks, FOAM, 1.4, { opacity: 0.6 }),
    path(leakFoot, FOAM, { opacity: 0.4 }),
    rect(1236, wG, 364, 900 - wG, 'url(#adva-nq-lock)'),
    line(`M1236 ${wG}H1600`, LAKE_GLINT, 1.6, { opacity: 0.55 }),
    line(ripples(1250, 1600, wG + 8, 900, 12, 7111), CANAL_LIT, 1.2, { opacity: 0.4 }),
    gush,
    ellipse(1440, 600, 220, 160, 'url(#adva-nq-lockglow)'),
    line(`M${gL} ${wG}V${gTop}M${gL - 10} ${gTop - 11}H${gR}M${gL - 4} ${gTop - 56}H${gR}`, RIM, 2.2, { opacity: 0.65 }),
    // The gauge post standing in the lock, its notches, the water at its foot.
    path(box(gx - 14, 300, 28, 600), '#5a4a38'),
    path(box(gx - 18, 292, 36, 14), '#3a2d22'),
    line(grain(gx - 10, 310, 20, 560, 2, 7112, true), '#3e3226', 1.2),
    path(notches, '#15110d'),
    line(notchCuts, '#15110d', 2.4),
    line(`M${gx + 14} 306V900`, '#2a2119', 2),
    rect(gx - 16, wP, 32, 900 - wP, '#0a1418', { opacity: 0.7 }),
    line(ell(gx, wP + 2, 26, 4) + ell(gx, wP + 4, 44, 7), LAKE_GLINT, 1.3, { opacity: 0.55 }),
    line(`M${gx - 14} ${wP}V300H${gx + 14}`, RIM, 2, { opacity: 0.7 }),
    // The pier between the canal and the lock, and the punt pole leaning on it.
    path(box(pier.x, 0, pier.w, 846), '#464c50'),
    line(masonry(pier.x, 0, pier.w, 846, 34, 60, 7113), CANAL_JOINT, 1.4),
    line(`M${pier.x + 1} 0V846`, WALL_LIT, 1.6, { opacity: 0.45 }),
    path(box(pier.x - 6, 830, pier.w + 12, 20), '#3a3e41'),
    ...(poleHere
      ? [
          path(`M${pl.x + 20} ${pl.y + pl.h - 6}L${pl.x + pl.w - 6} ${pl.y + 8}L${pier.x + 2} ${pl.y + 40}L${pl.x + 34} ${pl.y + pl.h - 2}Z`, SHADOW, { opacity: 0.35 }),
          line(`M${pl.x + 18} ${pl.y + pl.h - 8}L${pl.x + pl.w - 6} ${pl.y + 8}`, ASH_DARK, 11),
          line(`M${pl.x + 18} ${pl.y + pl.h - 8}L${pl.x + pl.w - 6} ${pl.y + 8}`, ASH, 7),
          line(`M${pl.x + 18} ${pl.y + pl.h - 8}l${r1((pl.w - 24) * 0.12)} ${r1(-(pl.h - 16) * 0.12)}`, '#2b2f33', 10),
          line(`M${pl.x + 16} ${pl.y + pl.h - 10}L${pl.x + pl.w - 8} ${pl.y + 6}`, RIM, 1.8, { opacity: 0.75 })
        ]
      : [line(`M${pl.x + 20} ${pl.y + pl.h - 6}L${pier.x + 2} ${pl.y + 60}`, WET, 6, { opacity: 0.25 })]),
    drips([[640, 150, 790], [1000, 140, 700], [1400, 160, 820]], 7114),
    ellipse(620, 800, 720, 320, 'url(#adva-nq-lamp)'),
    rect(0, 0, 1600, 900, 'url(#adva-nq-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// The lock chamber

/**
 * Our boat's bow from inside it: the gunwales running forward to the stem, ribs and bottom boards between
 * them, and the water lapping round the stem. `tilt` turns it (degrees) when the boat lurches.
 */
export function bow(tilt: number, seed: number, id: string): SVGGElement {
  const ribsD = range(4)
    .map((i) => {
      const y = 900 - i * 22;
      const half = 230 - i * 52;
      return `M${800 - half} ${y}Q800 ${y + 16} ${800 + half} ${y}`;
    })
    .join('');
  return g(
    { transform: tilt ? `rotate(${tilt} 800 900)` : '' },
    defs(clip(id, 'M572 920L792 820Q800 816 808 820L1028 920Z')),
    line(ripples(560, 1040, 808, 840, 6, seed), CANAL_LIT, 1.2, { opacity: 0.5 }),
    path('M520 920L790 806Q800 800 810 806L1080 920Z', '#2e2219'),
    path('M572 920L792 820Q800 816 808 820L1028 920Z', '#1a130d'),
    line(boards(600, 830, 400, 90, 40, seed).seams, '#0f0b08', 1.4, { 'clip-path': `url(#${id})` }),
    line(ribsD, '#3a2c21', 5),
    path('M786 816L800 780L814 816Z', '#3a2c21'),
    line('M520 920L790 806Q800 800 810 806L1080 920', OAK_LIT, 2, { opacity: 0.6 }),
    line('M800 780L786 816M800 780L814 816', OAK_LIT, 1.2, { opacity: 0.5 })
  );
}

/** The lock's water on the back wall for each level (0 empty, 1 half, 2 full), and the reach's water seen beyond the lower gate. */
export const LOCK_LINE = [830, 740, 650] as const;
export const REACH_LINE = [574, 538, 502] as const;

export function lockChamber(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES['lock-chamber'];
  const level = Math.max(0, Math.min(2, state.flags['lock-water'] ?? 0));
  const reachLevel = Math.max(0, Math.min(2, state.flags['reach-water'] ?? 0));
  const emptying = isSet(state, 'empty-open');
  const hauled = isSet(state, 'weir-open');
  const W = LOCK_LINE[level] ?? 650;
  const RW = REACH_LINE[reachLevel] ?? 502;
  const bl = 340; // back wall's left and right corners
  const br = 1060;
  const top = 120;
  // A point on a wall: x across the picture, Y its height as it would stand on the back wall; the end walls come towards us.
  const endY = (Y: number, x: number): number => (x < bl ? Y + (Y - 380) * 0.35 * ((bl - x) / bl) : x > br ? Y + (Y - 380) * 0.35 * ((x - br) / 540) : Y);
  const P = (x: number, Y: number): string => `${r1(x)} ${r1(endY(Y, x))}`;
  const level3 = (Y: number): string => `M${P(-10, Y)}L${P(bl, Y)}L${P(br, Y)}L${P(1610, Y)}`;
  const quadD = (x0: number, Y0: number, x1: number, Y1: number): string => `M${P(x0, Y0)}L${P(x1, Y0)}L${P(x1, Y1)}L${P(x0, Y1)}Z`;
  const archPts = (x: number, w: number, spring: number, bottom: number, n = 16): string =>
    `M${P(x, bottom)}L${P(x, spring)}` + range(n).map((i) => `L${P(x + w / 2 - (w / 2) * Math.cos((Math.PI * (i + 1)) / n), spring - (w / 2) * Math.sin((Math.PI * (i + 1)) / n))}`).join('') + `L${P(x + w, bottom)}`;

  // The end walls' courses and joints.
  let endJoints = '';
  for (let Y = top + 32; Y < 960; Y += 32) endJoints += `M${P(-10, Y)}L${P(bl, Y)}M${P(br, Y)}L${P(1610, Y)}`;
  for (let r = 0; r * 32 + top < 940; r++) {
    const Y0 = top + r * 32;
    for (let k = 0; k < 6; k++) {
      const xl = 20 + ((k + (r % 2) * 0.5) * bl) / 6 + hash(k, 7201 + r) * 12;
      const xr = br + 30 + ((k + (r % 2) * 0.5) * 540) / 6 + hash(k, 7202 + r) * 12;
      if (xl < bl - 6) endJoints += `M${P(xl, Y0)}L${P(xl, Y0 + 32)}`;
      if (xr < 1600) endJoints += `M${P(xr, Y0)}L${P(xr, Y0 + 32)}`;
    }
  }

  // The water: a level sheet between the walls.
  const waterD = `M${P(-10, W)}L${P(bl, W)}L${P(br, W)}L${P(1610, W)}V910H-10Z`;
  const wetD = `M${P(-10, 650)}L${P(bl, 650)}L${P(br, 650)}L${P(1610, 650)}V910H-10Z`;

  // The lake intake high on the left wall: a round-headed mouth with a grating, the lake pressing behind it.
  const ix = 96;
  const iw = 150;
  const iSpring = 280;
  const iBottom = 392;
  const intakeD = archPts(ix, iw, iSpring, iBottom) + 'Z';
  const intakeRing = archPts(ix - 18, iw + 36, iSpring, iBottom + 8) + 'Z' + intakeD;
  const grate =
    range(6).map((i) => `M${P(ix + 14 + i * 24, 180)}L${P(ix + 14 + i * 24, iBottom)}`).join('') +
    [230, 290, 350].map((Y) => `M${P(ix, Y)}L${P(ix + iw, Y)}`).join('');
  const lever = `M${P(ix + iw / 2 - 6, iBottom + 20)}L${P(ix + iw / 2 + 6, iBottom + 20)}L${P(ix + iw / 2 + 6, iBottom + 44)}L${P(ix + iw / 2 - 6, iBottom + 44)}Z`;
  const leverArm = `M${P(ix + iw / 2, iBottom + 32)}L${P(ix + iw / 2 - 54, iBottom + 4)}`;

  // The upper gate in its arch on the left wall, the tunnel up to the quay behind it.
  const ug = { x: 66, w: 244, spring: 566, sill: 758 };
  const ugArch = archPts(ug.x, ug.w, ug.spring, ug.sill) + 'Z';
  const ugRing = archPts(ug.x - 26, ug.w + 52, ug.spring, ug.sill) + 'Z';
  const ugTop = ug.spring + 28;
  const ugLeaf = quadD(ug.x, ugTop, ug.x + ug.w, ug.sill);
  const ugPlanks = range(7).map((i) => `M${P(ug.x + 10, ugTop + 24 + i * 22)}L${P(ug.x + ug.w - 10, ugTop + 24 + i * 22)}`).join('');
  const ugPosts = quadD(ug.x, ugTop, ug.x + 14, ug.sill) + quadD(ug.x + ug.w / 2 - 7, ugTop, ug.x + ug.w / 2 + 7, ug.sill) + quadD(ug.x + ug.w - 14, ugTop, ug.x + ug.w, ug.sill);
  const ugStraps = `M${P(ug.x + 16, ugTop + 20)}L${P(ug.x + ug.w / 2 - 8, ug.sill - 20)}M${P(ug.x + ug.w - 16, ugTop + 20)}L${P(ug.x + ug.w / 2 + 8, ug.sill - 20)}`;
  const ugBeam = quadD(ug.x - 14, ugTop - 12, ug.x + ug.w + 14, ugTop);
  const ugRail = `M${P(ug.x - 6, ugTop - 12)}L${P(ug.x - 6, ugTop - 50)}L${P(ug.x + ug.w + 6, ugTop - 50)}L${P(ug.x + ug.w + 6, ugTop - 12)}M${P(ug.x + ug.w / 2, ugTop - 12)}L${P(ug.x + ug.w / 2, ugTop - 50)}`;

  // The lower gate on the right wall, the tail arch over it with the reach beyond.
  const lg = { x: 1096, w: 440, top: 600 };
  const tailX = 1110;
  const tailW = 290;
  const tailSpring = 430;
  const tailD = archPts(tailX, tailW, tailSpring, lg.top) + 'Z';
  const tailRing = archPts(tailX - 30, tailW + 60, tailSpring, lg.top) + 'Z';
  const lgLeaf = quadD(lg.x, lg.top, lg.x + lg.w, 960);
  const lgMid = lg.x + lg.w / 2;
  const lgPlanks = range(14).map((i) => `M${P(lg.x + 12, lg.top + 24 + i * 24)}L${P(lg.x + lg.w - 12, lg.top + 24 + i * 24)}`).join('');
  const lgPosts = quadD(lg.x, lg.top, lg.x + 18, 960) + quadD(lgMid - 9, lg.top, lgMid + 9, 960) + quadD(lg.x + lg.w - 18, lg.top, lg.x + lg.w, 960);
  const lgStraps = `M${P(lg.x + 20, lg.top + 20)}L${P(lgMid - 10, lg.top + 250)}M${P(lg.x + lg.w - 20, lg.top + 20)}L${P(lgMid + 10, lg.top + 250)}`;
  const lgBeam = quadD(lg.x - 16, lg.top - 14, lg.x + lg.w + 16, lg.top);
  const lgRail = `M${P(lg.x - 8, lg.top - 14)}L${P(lg.x - 8, lg.top - 52)}L${P(lg.x + lg.w + 8, lg.top - 52)}L${P(lg.x + lg.w + 8, lg.top - 14)}M${P(lgMid, lg.top - 14)}L${P(lgMid, lg.top - 52)}`;
  // While the reach beyond stands higher than the lock, it spurts through the gate's seams.
  const reachY = [830, 740, 650][reachLevel] ?? 650;
  let jets = '';
  let splash = '';
  if (reachY < W)
    for (let i = 0; i < 14; i++) {
      const Y = lg.top + 24 + i * 24;
      if (Y <= reachY || Y >= W - 6) continue;
      for (const f of [0.22, 0.68]) {
        const x = lg.x + lg.w * (f + (hash(i, 7203) - 0.5) * 0.12);
        const y0 = endY(Y, x);
        const yw = endY(W, x - 30);
        jets += `M${r1(x)} ${r1(y0)}q-20 4 -30 ${r1(yw - y0)}`;
        splash += ell(x - 30, yw + 2, 12, 3);
      }
    }
  // Draining through the gate's paddle: a slow whirl on the water by the gate.
  const whirl = emptying && level > 0 ? range(4).map((k) => ell(1170, endY(W, 1170) + 26, 70 - k * 15, 12 - k * 2.6)).join('') + `M1100 ${r1(endY(W, 1100) + 26)}q30 -14 70 0q24 10 0 18` : '';

  // The view through the tail arch: the reach between leaning houses, its water high or low on their steps.
  const viewTop = 240;
  const steps = range(5).map((i) => box(1210 - i * 6, 486 + i * 18, 80 + i * 12, 18)).join('');

  // The weir chain on the right wall: slack in a loop, or hauled taut and made fast on its cleat with the slack coiled.
  const pul = { x: 1480, y: 206 };
  const cleat = { x: 1548, y: 404 };
  const chain = hauled
    ? chainLinks(pul.x - 8, pul.y + 14, (pul.x + cleat.x) / 2 - 10, (pul.y + cleat.y) / 2, cleat.x - 6, cleat.y - 4, 16) +
      chainLinks(cleat.x + 4, cleat.y + 6, cleat.x + 26, cleat.y + 40, cleat.x - 2, cleat.y + 34, 5) +
      chainLinks(cleat.x - 2, cleat.y + 34, cleat.x - 30, cleat.y + 30, cleat.x + 4, cleat.y + 60, 5)
    : chainLinks(pul.x - 8, pul.y + 14, pul.x - 40, 520, cleat.x - 6, cleat.y - 4, 22);
  const ring = hauled ? ell(cleat.x + 4, cleat.y + 74, 9, 12) : ell(cleat.x - 2, cleat.y + 12, 9, 12);

  // The keeper's marks: grooves cut into a dressed panel (a paddle let down, the boat between the gates; the lock
  // falling; the weir chain lifted and a basin that takes two measures of three).
  const mk = s.marks;
  const mx = mk.x + 24;
  const my = mk.y + 26;
  const marks =
    `M${mx + 10} ${my + 6}V${my + 50}M${mx + 2} ${my + 44}h16` +
    `M${mx + 38} ${my + 28}h14l-5 -5M${mx + 52} ${my + 28}l-5 5` +
    `M${mx + 72} ${my + 4}V${my + 52}M${mx + 150} ${my + 4}V${my + 52}M${mx + 82} ${my + 34}q30 14 58 0` +
    `M${mx + 2} ${my + 76}h60v52h-60ZM${mx + 10} ${my + 92}h44M${mx + 10} ${my + 104}h44M${mx + 10} ${my + 116}h44` +
    `M${mx + 78} ${my + 92}l12 14l12 -14M${mx + 90} ${my + 80}v26` +
    `M${mx + 116} ${my + 76}h60v52h-60ZM${mx + 124} ${my + 118}h44` +
    `M${mx + 10} ${my + 150}v40M${mx + 4} ${my + 156}l6 -8l6 8` +
    `M${mx + 42} ${my + 148}q0 40 30 40q30 0 30 -40M${mx + 50} ${my + 168}q11 -6 22 0t22 0M${mx + 50} ${my + 178}q11 -6 22 0t22 0` +
    `M${mx + 124} ${my + 150}h40M${mx + 124} ${my + 164}h40M${mx + 124} ${my + 178}h40M${mx + 120} ${my + 186}l48 -42`;
  const ringsD = ell(mx + 10, my + 168, 4, 6) + ell(mx + 10, my + 180, 4, 6);

  // The lock keeper's echo on the ledge: a woman of mist in an oilskin coat and a sou'wester, one hand closed on a paddle handle that is not there.
  const ec = s.echo;
  const ex = ec.x + 104;
  const foot = 606;
  const coat = 'M-30 -232Q-42 -200 -44 -150L-56 -24Q-46 -8 -30 -14Q-14 -2 4 -12Q22 -2 34 -10Q46 -14 50 -26L40 -150Q38 -204 28 -232Q0 -244 -30 -232Z';
  const hat = 'M-30 -264Q-8 -276 22 -272Q40 -268 50 -244Q44 -238 36 -246Q20 -258 -4 -258Q-22 -258 -30 -264Z M-20 -266Q-18 -294 2 -296Q24 -294 24 -268Z';
  const armOut = 'M-26 -224Q-58 -206 -72 -170Q-76 -160 -70 -156';
  const armDown = 'M26 -224Q42 -190 42 -140';
  const mistTrail = `M-40 -10q-10 20 -2 40M-14 -6q6 24 -4 44M18 -8q10 20 2 38M44 -20q12 18 4 34`;

  const seep = seepTrails(bl, br, top + 10, 640, 16, 7204);

  return g(
    { class: 'adva-lock-chamber' },
    defs(
      linear('adva-nl-water', CANAL),
      linear('adva-nl-wall', [[0, '#2b3033'], [1, '#3d4346']]),
      linear('adva-nl-gate', [[0, '#2e241b'], [0.5, '#4a3a2b'], [1, '#2a2119']], false),
      linear('adva-nl-view', [[0, '#16262b'], [1, '#0c1518']]),
      linear('adva-nl-tun', [[0, '#050607'], [1, '#141b1e']]),
      linear('adva-nl-lake', LAKE),
      radial('adva-nl-lakeglow', LAKE_GLOW),
      linear('adva-nl-mist', MIST_FILL),
      radial('adva-nl-aura', MIST_AURA),
      radial('adva-nl-pool', COLD_POOL),
      radial('adva-nl-lamp', CARRIED_GLOW),
      radial('adva-nl-vignette', VIGNETTE),
      clip('adva-nl-intake', intakeD),
      clip('adva-nl-tail', tailD),
      clip('adva-nl-roof', 'M440 -10L470 30L520 46L600 40L660 70L740 64L800 84L880 66L950 74L990 40L1000 -10Z')
    ),
    // The walls: the long side wall before us, the two ends coming towards us.
    rect(0, 0, 1600, 900, 'url(#adva-nl-wall)'),
    stoneWall(bl, top, br - bl, 800, 32, 72, 7205, CANAL_STONE),
    path(`M${P(-10, top)}L${P(bl, top)}V910H-10Z`, '#363b3e'),
    path(`M${P(br, top)}L${P(1610, top)}V910H${br}Z`, '#3a3f43'),
    line(endJoints, CANAL_JOINT, 1.5),
    line(`M${bl} ${top}V900M${br} ${top}V900`, '#1c1f21', 4),
    line(`M${bl + 2} ${top}V900M${br - 2} ${top}V900`, WALL_LIT, 1.2, { opacity: 0.35 }),
    line(seep.stains, WET, 7, { opacity: 0.35 }),
    line(seep.shine, SEEP, 1.1, { opacity: 0.3 }),
    // The roof: a low vault, broken open in one place onto the lake.
    path(`M-10 -10H1610V${r1(endY(top, 1610))}L${P(br, top)}L${P(bl, top)}L${P(-10, top)}Z`, '#171b1d'),
    line(range(9).map((i) => seg(bl + i * 90, top, 710 + (bl + i * 90 - 710) * 1.5, -10)).join('') + seg(bl, top, -10, 20) + seg(br, top, 1610, 20), '#0f1213', 1.6),
    g({ 'clip-path': 'url(#adva-nl-roof)' }, lakeAbove('adva-nl-lake', 'adva-nl-lakeglow', 420, -10, 1000, 100, 7206)),
    line('M440 -10L470 30L520 46L600 40L660 70L740 64L800 84L880 66L950 74L990 40L1000 -10', '#2b3134', 7),
    line('M470 30L520 46L600 40L660 70L740 64L800 84L880 66L950 74', WALL_LIT, 1.2, { opacity: 0.35, transform: 'translate(0 4)' }),
    path(level3(top) + `L${P(1610, top + 18)}L${P(br, top + 18)}L${P(bl, top + 18)}L${P(-10, top + 18)}Z`, '#4f5559'),
    line(level3(top), WALL_LIT, 1.4, { opacity: 0.45 }),
    ellipse(710, 200, 300, 120, 'url(#adva-nl-pool)'),
    // The wet below the full line, the slime along it, a scum line where the lock often stands half full.
    path(wetD, '#050808', { opacity: 0.42 }),
    line(level3(652), SLIME, 9, { opacity: 0.8 }),
    line(level3(646), SLIME_LIT, 1.6, { opacity: 0.45 }),
    line(weedHang(bl, br, 654, 40, 26, 7207), SLIME_LIT, 1.2, { opacity: 0.5 }),
    line(level3(740), SLIME_LIT, 1.4, { opacity: 0.3 }),
    // The keeper's marks.
    path(box(mk.x + 8, mk.y + 8, mk.w - 16, mk.h - 16), '#4c5256'),
    line(box(mk.x + 8, mk.y + 8, mk.w - 16, mk.h - 16), '#2a2e31', 3),
    line(marks + ringsD, '#16191b', 3.4),
    line(marks + ringsD, WALL_LIT, 1, { opacity: 0.4, transform: 'translate(1 1.6)' }),
    line(`M${mk.x + 8} ${mk.y + mk.h - 8}V${mk.y + 8}H${mk.x + mk.w - 8}`, RIM, 2, { opacity: 0.6 }),
    // An iron ladder down the wall, and the ledge the keeper stood on.
    line(`M1006 ${top + 20}V900M1034 ${top + 20}V900` + range(26).map((i) => seg(1006, top + 40 + i * 30, 1034, top + 40 + i * 30)).join(''), IRON, 3.2),
    line(`M1005 ${top + 20}V900`, IRON_LIT, 1, { opacity: 0.4 }),
    path(`M600 ${foot}H${br}V${foot + 18}H600Z`, '#53595d'),
    path(`M600 ${foot + 18}H${br}V${foot + 26}H600Z`, '#202426'),
    line(`M600 ${foot + 1}H${br}`, WALL_LIT, 1.4, { opacity: 0.5 }),
    // The lake intake and its lever.
    path(intakeRing, '#52585c', { 'fill-rule': 'evenodd' }),
    g({ 'clip-path': 'url(#adva-nl-intake)' }, rect(60, 120, 240, 320, '#0b1a20'), lakeAbove('adva-nl-lake', 'adva-nl-lakeglow', 60, 150, 280, 420, 7208)),
    g({ 'clip-path': 'url(#adva-nl-intake)' }, line(grate, '#1c2024', 6), line(grate, IRON_LIT, 1, { opacity: 0.35, transform: 'translate(-2 0)' })),
    path(lever, '#2a2e33'),
    line(leverArm, '#2a2e33', 7),
    path(ell(ix + iw / 2 - 54, endY(iBottom + 4, ix + iw / 2 - 54), 8, 8), '#3a3f46'),
    line(seepTrails(ix, ix + iw, endY(iBottom, ix + iw), 640, 7, 7209).stains, '#0b0e0f', 6, { opacity: 0.4 }),
    line(intakeD.slice(0, -1) + leverArm, RIM, 2, { opacity: 0.65 }),
    // The upper gate in its arch.
    path(ugRing, '#4d5357'),
    path(ugArch, 'url(#adva-nl-tun)'),
    ellipse(ug.x + ug.w / 2, endY(ug.spring, ug.x + ug.w / 2) - 10, 70, 40, 'url(#adva-nl-pool)'),
    path(ugLeaf, 'url(#adva-nl-gate)'),
    line(ugPlanks, '#1d160f', 1.6),
    path(ugPosts, '#2a2119'),
    line(ugStraps, '#1e2226', 6),
    path(ugBeam, '#4a3a2c'),
    line(ugRail, '#202428', 3),
    path(quadD(ug.x - 26, ug.sill, ug.x + ug.w + 26, 980), CANAL_STONE),
    line(range(5).map((i) => `M${P(ug.x - 26, ug.sill + 22 + i * 26)}L${P(ug.x + ug.w + 26, ug.sill + 22 + i * 26)}`).join(''), CANAL_JOINT, 1.5),
    path(`M${P(ug.x - 26, 650)}L${P(ug.x + ug.w + 26, 650)}L${P(ug.x + ug.w + 26, 980)}L${P(ug.x - 26, 980)}Z`, '#050808', { opacity: 0.38 }),
    line(`M${P(ug.x, W)}L${P(ug.x, ugTop)}L${P(ug.x + ug.w, ugTop)}` + ugRail, RIM, 2, { opacity: 0.6 }),
    // The tail arch and the reach beyond the lower gate.
    path(tailRing, '#4d5357'),
    g(
      { 'clip-path': 'url(#adva-nl-tail)' },
      rect(tailX - 40, viewTop, tailW + 120, 420, 'url(#adva-nl-view)'),
      lakeAbove('adva-nl-lake', 'adva-nl-lakeglow', tailX - 40, viewTop, tailX + tailW + 60, 380, 7210),
      path(`M${tailX - 40} 640V420L${tailX + 30} 380L${tailX + 90} 400V640Z M${tailX + tailW + 60} 640V360L${tailX + tailW - 20} 400L${tailX + tailW - 60} 384V640Z`, '#1f292d'),
      path(`M${tailX + 80} 640V430L${tailX + 140} 404L${tailX + 210} 432V640Z`, '#273236'),
      path(box(1222, 444, 40, 42) + box(tailX + 10, 430, 16, 24) + box(tailX + tailW, 420, 14, 22), '#0b1113'),
      path(steps, '#3b4448'),
      line(range(5).map((i) => seg(1210 - i * 6, 486 + i * 18, 1290 + i * 6, 486 + i * 18)).join(''), WALL_LIT, 1, { opacity: 0.4 }),
      path(box(tailX - 40, RW - 14, tailW + 120, 10), SLIME, { opacity: 0.5 }),
      rect(tailX - 40, RW, tailW + 120, 200, '#0a171c'),
      line(`M${tailX - 40} ${RW}h${tailW + 120}`, LAKE_GLINT, 1.4, { opacity: 0.55 }),
      line(ripples(tailX - 30, tailX + tailW + 50, RW + 6, RW + 60, 8, 7211), CANAL_LIT, 1, { opacity: 0.4 })
    ),
    line(tailD.slice(0, -1), '#2a2f32', 3),
    // The lower gate, its walkway and rail, the paddle gear on its beam.
    path(lgLeaf, 'url(#adva-nl-gate)'),
    line(lgPlanks, '#1d160f', 1.6),
    path(lgPosts, '#2a2119'),
    line(lgStraps, '#1e2226', 7),
    line(lgStraps, IRON_LIT, 1.1, { opacity: 0.3, transform: 'translate(0 -3)' }),
    path(`M${P(lg.x, 650)}L${P(lg.x + lg.w, 650)}L${P(lg.x + lg.w, 960)}L${P(lg.x, 960)}Z`, '#050808', { opacity: 0.4 }),
    line(`M${P(lg.x, 652)}L${P(lg.x + lg.w, 652)}`, SLIME_LIT, 2.4, { opacity: 0.45 }),
    path(lgBeam, '#4a3a2c'),
    line(`M${P(lg.x - 16, lg.top - 14)}L${P(lg.x + lg.w + 16, lg.top - 14)}`, OAK_LIT, 1.4, { opacity: 0.55 }),
    line(lgRail, '#202428', 3),
    line(jets, FOAM, 2.6, { opacity: 0.45 }),
    line(jets, '#ffffff', 1, { opacity: 0.6 }),
    g({ transform: `translate(${s['empty-paddle'].x + 100} ${r1(endY(lg.top - 12, s['empty-paddle'].x + 100))}) scale(1.15) translate(${-(s['empty-paddle'].x + 100)} ${-r1(endY(lg.top - 12, s['empty-paddle'].x + 100))})` }, paddleGear(s['empty-paddle'].x + 100, r1(endY(lg.top - 12, s['empty-paddle'].x + 100)), 34, emptying, 7212)),
    line(`M${P(lg.x, W)}L${P(lg.x, lg.top)}L${P(lg.x + lg.w, lg.top)}`, RIM, 2, { opacity: 0.6 }),
    // The weir chain: a pulley block on the wall, the chain into the wall towards the weir, the hauling end.
    path(`M${pul.x - 22} ${pul.y - 30}h44v18h-44Z M${pul.x - 6} ${pul.y - 12}h12v10h-12Z`, '#2a2e33'),
    line(`M${pul.x + 10} ${pul.y}L${pul.x + 70} ${pul.y - 26}`, IRON, 4),
    path(ell(pul.x + 74, pul.y - 28, 10, 8), '#07090a'),
    path(ell(pul.x, pul.y, 18, 18), '#3a3f46'),
    path(ell(pul.x, pul.y, 6, 6), '#1c2024'),
    path(`M${cleat.x - 20} ${cleat.y - 4}h40v8h-40Z M${cleat.x - 4} ${cleat.y + 4}h8v14h-8Z`, '#2a2e33'),
    line(chain, '#15171a', 3.2),
    line(chain, IRON_LIT, 1, { opacity: 0.5, transform: 'translate(-1 -1)' }),
    line(ring, '#2a2e33', 4),
    line(`M${pul.x - 18} ${pul.y}a18 18 0 0 1 18 -18` + ring, RIM, 1.8, { opacity: 0.75 }),
    // The water in the lock, the gates' foam and the whirl over the paddle.
    path(waterD, 'url(#adva-nl-water)'),
    line(level3(W), LAKE_GLINT, 1.6, { opacity: 0.55 }),
    line(ripples(0, 1600, endY(W, 0) + 10, 900, 22, 7213), CANAL_LIT, 1.2, { opacity: 0.35 }),
    path(splash, FOAM, { opacity: 0.5 }),
    line(whirl, FOAM, 1.4, { opacity: 0.5 }),
    // The keeper's echo.
    g(
      { transform: `translate(${ex} ${foot})` },
      ellipse(0, -150, 110, 190, 'url(#adva-nl-aura)'),
      line(mistTrail, ECHO, 8, { opacity: 0.1 }),
      line(mistTrail, ECHO, 1.2, { opacity: 0.22 }),
      path(coat, 'url(#adva-nl-mist)'),
      // The oilskin's sheen, its seams, toggles and belt.
      line('M-20 -220Q-26 -150 -34 -40M14 -224Q18 -150 24 -30M-4 -228V-20', '#eef4f7', 1.2, { opacity: 0.35 }),
      line('M-42 -150Q2 -140 42 -150', '#7f93a3', 4, { opacity: 0.5 }),
      path(range(4).map((i) => box(-6, -212 + i * 26, 12, 4)).join(''), '#e6eef2', { opacity: 0.5 }),
      path('M-18 -236L-24 -252Q0 -244 24 -252L20 -234Q0 -228 -18 -236Z', ECHO, { opacity: 0.45 }),
      path(ell(0, -246, 13, 17), ECHO, { opacity: 0.45 }),
      line('M-8 -248q4 3 8 0M3 -248q4 3 8 0M1 -244l-2 6h3M-4 -234q5 2 10 0', '#4f6272', 1.5, { opacity: 0.7 }),
      line('M-12 -258q-8 10 -6 24M12 -258q6 10 4 22M-14 -240q-10 16 -4 30', '#eef4f7', 1.2, { opacity: 0.35 }),
      path(hat, '#a9bac6', { opacity: 0.55 }),
      line(armOut, ECHO, 16, { opacity: 0.38 }),
      line(armDown, ECHO, 15, { opacity: 0.34 }),
      path('M-80 -168q-6 -14 6 -18q14 -4 18 8q2 10 -8 14q-12 4 -16 -4Z M38 -146q-4 12 4 18q10 2 10 -10Z', ECHO, { opacity: 0.55 }),
      line('M-78 -176q6 -4 12 0M-80 -168q8 -4 16 0', '#4f6272', 1.2, { opacity: 0.5 }),
      line(coat + 'M-30 -264Q-8 -276 22 -272Q40 -268 50 -244', '#eef4f7', 1.3, { opacity: 0.5 }),
      line('M-60 -290q-6 -20 4 -36M30 -300q10 -20 0 -40M48 -240q20 -24 12 -50', ECHO, 1.3, { opacity: 0.22 }),
      line('M-30 -264Q-8 -276 22 -272Q40 -268 50 -244M-30 -232Q0 -244 28 -232', RIM, 1.6, { opacity: 0.55 })
    ),
    bow(0, 7214, 'adva-nl-bow'),
    drips([[560, top + 20, 880], [880, top + 20, 870], [1220, 200, 890]], 7215),
    ellipse(800, 860, 700, 300, 'url(#adva-nl-lamp)'),
    rect(0, 0, 1600, 900, 'url(#adva-nl-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// The lower reach

/** A tapering body along a centre line (head first): its outline, and the line of its back fin. */
export function eelD(pts: readonly (readonly [number, number])[], w: number, tail = true): { body: string; fin: string } {
  const n = pts.length;
  const left: string[] = [];
  const right: string[] = [];
  const fin: string[] = [];
  for (let i = 0; i < n; i++) {
    const [x, y] = pts[i] ?? [0, 0];
    const [xa, ya] = pts[Math.max(0, i - 1)] ?? [0, 0];
    const [xb, yb] = pts[Math.min(n - 1, i + 1)] ?? [0, 0];
    const len = Math.hypot(xb - xa, yb - ya) || 1;
    const nx = -(yb - ya) / len;
    const ny = (xb - xa) / len;
    const t = i / (n - 1);
    const half = (w / 2) * (t < 0.1 ? 0.62 + 3.8 * t : tail ? Math.max(0.06, Math.pow((1 - t) / 0.9, 0.8)) : 1 + 0.2 * t);
    left.push(`${r1(x + nx * half)} ${r1(y + ny * half)}`);
    right.push(`${r1(x - nx * half)} ${r1(y - ny * half)}`);
    if (t > 0.18) fin.push(`${r1(x + nx * half * 1.25)} ${r1(y + ny * half * 1.25)}`);
  }
  return { body: `M${left.join('L')}L${right.reverse().join('L')}Z`, fin: fin.length ? `M${fin.join('L')}` : '' };
}

/** Points along part of an ellipse (for eels circling under the boat), from angle a0 to a1. */
export const loopPts = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n: number): [number, number][] =>
  range(n + 1).map((i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });

/** An eel's head with its jaws open, pointing left from the origin (where the neck joins), about 70 long. */
export function eelHead(): SVGGElement {
  return g(
    {},
    path('M-4 -2Q-34 -8 -60 -8Q-52 10 -56 28Q-30 10 -4 4Z', EEL_MOUTH),
    path('M10 -18Q-10 -24 -34 -23Q-58 -21 -72 -12Q-68 -5 -56 -6Q-30 -7 -6 -1Q4 2 12 6Z', EEL),
    path('M10 8Q-12 6 -30 16Q-46 26 -60 31Q-62 24 -52 18Q-30 4 -6 2Z', EEL_DARK),
    path('M-20 -6l2 6l3 -6Z M-30 -7l2 6l3 -6Z M-40 -7l2 6l3 -6Z M-50 -7l2 5l3 -5Z M-24 10l3 -6l2 6Z M-34 16l3 -6l2 6Z M-44 21l3 -5l2 5Z', EEL_LIT),
    path('M8 4q14 12 2 26q-8 -12 -2 -26Z', EEL_DARK, { opacity: 0.8 }),
    path(ell(-40, -15, 3.4, 2.6), '#15160f'),
    path(ell(-41, -16, 1, 0.8), EEL_LIT),
    line('M2 -14q6 8 2 16M-3 -15q5 8 1 16', EEL_DARK, 1.4, { opacity: 0.7 }),
    line('M10 -18Q-10 -24 -34 -23Q-58 -21 -72 -12', EEL_LIT, 1.4, { opacity: 0.8 })
  );
}

export function reach(state: Readonly<AdventureState>): SVGGElement {
  const s = SHAPES.reach;
  const gone = isSet(state, 'eels-gone');
  const step = ((state.flags['eel-step'] ?? 0) % 3 + 3) % 3; // circle, rise, drag
  const V = [700, 418] as const;
  // The left bank's houses: facades receding to the far end, each leaning out over the water at its own angle.
  const L = { x: -20, top: 20, base: 724 };
  const at = (u: number, v: number, lean: number): [number, number] => {
    const x = toward(L.x, V[0], u);
    const t = toward(L.top, V[1], u);
    const b = toward(L.base, V[1], u);
    return [r1(x + lean * (1 - v) * (1 - u * 0.6)), r1(t + (b - t) * v)];
  };
  const houses: readonly (readonly [number, number, number, number])[] = [
    [0, 0.2, 0.08, 70],
    [0.2, 0.37, -0.02, 40],
    [0.37, 0.52, 0.12, 96],
    [0.52, 0.66, 0.04, 30],
    [0.66, 0.78, 0.1, 64]
  ];
  const walls = ['', '', ''];
  let courses = '';
  let windows = '';
  let shutters = '';
  let sills = '';
  let roofs = '';
  let roofTiles = '';
  let doors = '';
  let edges = '';
  houses.forEach(([u0, u1, lift, lean], i) => {
    const q = (a: number, b: number, v0: number, v1: number): string => {
      const p = [at(a, v0, lean), at(b, v0, lean), at(b, v1, lean), at(a, v1, lean)];
      return `M${p.map((pt) => pt.join(' ')).join('L')}Z`;
    };
    walls[i % 3] += q(u0, u1, lift, 1);
    const [rx0, ry0] = at(u0, lift, lean);
    const [rx1, ry1] = at(u1, lift, lean);
    const peak = r1(Math.min(ry0, ry1) - 70 * (1 - u0 * 0.8));
    const px = r1((rx0 + rx1) / 2 + lean * 0.3);
    roofs += `M${rx0 - 8} ${ry0 + 4}L${px} ${peak}L${rx1 + 6} ${ry1 + 2}Z`;
    for (let k = 1; k < 5; k++) roofTiles += seg(toward(rx0 - 8, px, k / 5), toward(ry0 + 4, peak, k / 5), toward(rx1 + 6, px, k / 5), toward(ry1 + 2, peak, k / 5));
    if (i % 2 === 0) roofs += box(px + 10, peak + 6, 16, 34);
    edges += `M${rx0} ${ry0}L${at(u0, 1, lean).join(' ')}`;
    for (let v = lift + 0.05; v < 0.98; v += 0.05) courses += `M${at(u0, v, lean).join(' ')}L${at(u1, v, lean).join(' ')}`;
    for (let c = 0; c < 2; c++) {
      const w0 = u0 + (u1 - u0) * (0.18 + c * 0.42);
      const w1 = w0 + (u1 - u0) * 0.24;
      for (let r = 0; r < 3; r++) {
        if (hash(i * 7 + c * 3 + r, 7301) < 0.15) continue;
        const v0 = lift + 0.08 + r * ((0.62 - lift) / 3);
        windows += q(w0, w1, v0, v0 + 0.1);
        sills += q(w0 - 0.006, w1 + 0.006, v0 + 0.1, v0 + 0.112);
        // Here and there a shutter hangs from one hinge.
        if (hash(i * 5 + c + r, 7320) > 0.7) {
          const [sx, sy] = at(w1, v0, lean);
          shutters += `M${sx} ${sy}l${r1(14 * (1 - w0))} 6l${r1(-4 * (1 - w0))} ${r1(46 * (1 - w0))}l${r1(-12 * (1 - w0))} -8Z`;
        }
      }
    }
    // A door at the water, its threshold awash.
    doors += q(u0 + (u1 - u0) * 0.4, u0 + (u1 - u0) * 0.62, 0.78, 1);
  });
  const baseAt = (x: number): number => L.base + ((V[1] - L.base) * (x - L.x)) / (V[0] - L.x);

  // The right bank: two far facades, then the old rock jutting out with the tunnel into it.
  const rockD = 'M1150 -10L1172 80L1150 190L1176 300L1152 420L1170 520L1150 640L1600 770V-10Z';
  const facets = 'M1172 80L1260 40L1300 140L1176 300Z M1152 420L1240 380L1250 520L1170 520Z M1500 60L1600 30V260L1540 220Z M1530 520L1600 500V680L1560 660Z';
  const strata = range(9).map((i) => `M1160 ${60 + i * 70}q120 ${-30 + hash(i, 7302) * 20} 240 ${-10 - hash(i, 7303) * 20}t220 ${-10 + hash(i, 7304) * 16}`).join('');
  const tn = s.tunnel;
  const tx = tn.x + 70;
  const tw = 230;
  const tSpring = 452;
  const tBottom = 640;
  const mouth = `M${tx} ${tBottom}V${tSpring}A${tw / 2} ${tw / 2 + 10} 0 0 1 ${tx + tw} ${tSpring}V${tBottom}Z`;
  // Great rough blocks framing the mouth, older than any masonry in the town.
  const blocks = [
    `M${tx - 40} ${tBottom}V${tSpring + 60}L${tx - 6} ${tSpring + 50}L${tx} ${tBottom}Z`,
    `M${tx - 44} ${tSpring + 54}L${tx - 50} ${tSpring - 30}L${tx + 10} ${tSpring - 50}L${tx + 4} ${tSpring + 46}Z`,
    `M${tx - 40} ${tSpring - 36}L${tx - 10} ${tSpring - 110}L${tx + 70} ${tSpring - 140}L${tx + 60} ${tSpring - 80}L${tx + 10} ${tSpring - 50}Z`,
    `M${tx + 66} ${tSpring - 142}L${tx + 170} ${tSpring - 150}L${tx + 166} ${tSpring - 96}L${tx + 60} ${tSpring - 82}Z`,
    `M${tx + 172} ${tSpring - 148}L${tx + 262} ${tSpring - 104}L${tx + 236} ${tSpring - 34}L${tx + 168} ${tSpring - 94}Z`,
    `M${tx + 238} ${tSpring - 30}L${tx + 276} ${tSpring - 40}L${tx + 270} ${tSpring + 60}L${tx + 230} ${tSpring + 50}Z`,
    `M${tx + 230} ${tSpring + 56}L${tx + 272} ${tSpring + 64}L${tx + 268} ${tBottom}H${tx + 230}Z`
  ].join('');
  const tSteps = range(6)
    .map((i) => {
      const y = tBottom + i * 22;
      const w = tw + 30 + i * 26;
      return `M${r1(tx + tw / 2 - w / 2)} ${y}h${w}l${4 + i} 22h${-(w + 8 + 2 * i)}Z`;
    })
    .join('');
  const tTreads = range(6).map((i) => seg(tx + tw / 2 - (tw + 30 + i * 26) / 2, tBottom + i * 22, tx + tw / 2 + (tw + 30 + i * 26) / 2, tBottom + i * 22)).join('');
  const innerSteps = range(4).map((i) => box(tx + 40 + i * 10, tBottom - 26 - i * 22, tw - 80 - i * 20, 6)).join('');
  const waterline = 712;

  // The wreck: the First Councillor's boat, keel up, half sunk against the left bank.
  const wr = s.wreck;
  const hull = `M${wr.x + 14} 694Q${wr.x + 30} 612 ${wr.x + 150} 594Q${wr.x + 260} 584 ${wr.x + 296} 618L${wr.x + 300} 694Z`;
  const hullPlanks = range(4).map((k) => `M${wr.x + 24 + k * 6} ${680 - k * 18}Q${wr.x + 150} ${640 - k * 22} ${wr.x + 292} ${664 - k * 14}`).join('');
  const transom = `M${wr.x + 266} 604L${wr.x + 314} 616L${wr.x + 318} 700L${wr.x + 258} 700Z`;
  const silt = ell(wr.x + 120, 606, 40, 8) + ell(wr.x + 210, 600, 30, 6) + ell(wr.x + 70, 630, 24, 6);
  const flakes = range(12).map((i) => box(wr.x + 30 + i * 22 + hash(i, 7305) * 8, 682 + hash(i, 7306) * 4, 8 + hash(i, 7307) * 10, 4)).join('');
  const robe = `M${wr.x + 312} 622q12 4 10 26q-2 20 6 36l-10 -6l-4 12l-8 -10l-6 10q2 -40 12 -68Z`;

  // The eels.
  let eels: SVGElement[] = [];
  const under = (a0: number, k: number): { body: string; fin: string } => eelD(loopPts(830, 700, 230, 54, a0, a0 - 1.9, 22).map(([x, y]) => [x, y + k] as [number, number]), 30);
  if (!gone) {
    const swim = step === 0 ? [under(0.4, 0), under(2.5, 6), under(4.6, -4)] : [under(1.2, 8), under(3.6, -2)];
    const ring = line(ell(830, 700, 250, 62) + ell(830, 702, 200, 46), CANAL_LIT, 1.2, { opacity: 0.35 });
    const below = g(
      {},
      path(swim.map((e) => e.body).join(''), EEL, { opacity: 0.3 }),
      line(swim.map((e) => e.fin).join(''), EEL_LIT, 1.2, { opacity: 0.25 }),
      line(swim.map((e) => e.body).join(''), '#0a1418', 2, { opacity: 0.3 })
    );
    if (step === 0) {
      // Circling under the boat: pale shapes below the surface, a fin and a wake breaking it.
      eels = [
        ring,
        below,
        path('M1010 694q14 -16 34 -14q-12 6 -16 16Z M700 744q14 -14 30 -12q-10 6 -14 14Z', EEL, { opacity: 0.9 }),
        line('M1046 690l50 -8M1046 696l52 6M732 740l46 -6M732 746l46 8', FOAM, 1.2, { opacity: 0.45 })
      ];
    } else if (step === 1) {
      // A head rising beside the boat, jaws open.
      const neck = eelD(bezPts([852, 598], [890, 630], [940, 690], [904, 774], 16), 46, false);
      eels = [
        ring,
        below,
        path(ell(900, 770, 70, 14), FOAM, { opacity: 0.35 }),
        line(ell(900, 772, 100, 20) + ell(900, 774, 132, 28), FOAM, 1.2, { opacity: 0.4 }),
        path(neck.body, EEL),
        line(neck.fin, EEL_DARK, 2, { opacity: 0.6 }),
        line('M870 640q30 40 40 120', EEL_LIT, 1.4, { opacity: 0.5 }),
        line('M884 660q18 10 26 30M892 690q14 10 18 30', EEL_DARK, 1.2, { opacity: 0.45 }),
        g({ transform: 'translate(852 598) rotate(-34) scale(1.45)' }, eelHead()),
        path('M904 700q-3 7 0 10q3 -3 0 -10Z M926 724q-3 7 0 10q3 -3 0 -10Z M880 740q-3 7 0 10q3 -3 0 -10Z', DROP, { opacity: 0.8 })
      ];
    } else {
      // Coils round the pole where it enters the water, dragging at it; the pole's foot pale under the surface.
      const p0 = [1100, 920] as const;
      const p1 = [640, 600] as const;
      const on = (u: number): [number, number] => [toward(p0[0], p1[0], u), toward(p0[1], p1[1], u)];
      const th = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
      const nx = -Math.sin(th);
      const ny = Math.cos(th);
      const phi = r1((th * 180) / Math.PI + 90);
      const coil = (u: number, sweep: 0 | 1): string => {
        const [x, y] = on(u);
        return `M${r1(x - 30 * nx)} ${r1(y - 30 * ny)}A30 11 ${phi} 0 ${sweep} ${r1(x + 30 * nx)} ${r1(y + 30 * ny)}`;
      };
      const us = [0.44, 0.52, 0.6];
      const [wx, wy] = on(0.66);
      const tailBody = eelD(bezPts([wx - 20, wy + 10], [wx - 90, wy + 50], [wx - 200, wy + 20], [wx - 280, wy + 60], 14), 28);
      eels = [
        below,
        path(tailBody.body, EEL, { opacity: 0.4 }),
        line(`M${r1(wx)} ${r1(wy)}L${p1[0]} ${p1[1]}`, ASH, 6, { opacity: 0.3 }),
        line(us.map((u) => coil(u + 0.04, 0)).join(''), EEL_DARK, 17),
        line(`M${p0[0]} ${p0[1]}L${r1(wx)} ${r1(wy)}`, ASH_DARK, 12),
        line(`M${p0[0]} ${p0[1]}L${r1(wx)} ${r1(wy)}`, ASH, 7),
        line(us.map((u) => coil(u, 1)).join(''), EEL, 18),
        line(us.map((u) => coil(u, 1)).join(''), EEL_LIT, 1.4, { opacity: 0.6, transform: 'translate(-2 -3)' }),
        line(range(5).map((i) => `M${r1(wx - 120 + i * 50)} ${r1(wy + 8 + (i % 2) * 10)}q${10 + i * 2} -12 ${24 + i * 3} -2`).join('') + ell(wx - 10, wy + 6, 70, 12), FOAM, 1.6, { opacity: 0.55 }),
        path('M700 690q-3 7 0 10q3 -3 0 -10Z M760 676q-3 7 0 10q3 -3 0 -10Z M900 740q-3 7 0 10q3 -3 0 -10Z', DROP, { opacity: 0.8 })
      ];
    }
  }

  const reflections = range(10).map((i) => box(40 + i * 60 + hash(i, 7308) * 20, baseAt(60 + i * 60) + 4, 6 + hash(i, 7309) * 10, 40 + hash(i, 7310) * 80)).join('');

  return g(
    { class: 'adva-reach' },
    defs(
      linear('adva-nr-water', CANAL),
      linear('adva-nr-lake', LAKE),
      radial('adva-nr-lakeglow', LAKE_GLOW),
      linear('adva-nr-tun', [[0, '#030405'], [1, '#12171a']]),
      linear('adva-nr-rock', [[0, '#3a3a36'], [1, '#2a2b28']], false),
      radial('adva-nr-pool', COLD_POOL),
      radial('adva-nr-lamp', CARRIED_GLOW),
      radial('adva-nr-vignette', VIGNETTE)
    ),
    rect(0, 0, 1600, 900, '#0b1215'),
    // The lake overhead, held up by stone ribs between the houses.
    lakeAbove('adva-nr-lake', 'adva-nr-lakeglow', 0, 0, 1600, 460, 7311),
    lakeRib(260, 1250, 330, 300, 30, TOWN_STONE),
    lakeRib(500, 980, 396, 150, 16, TOWN_STONE),
    // The far end of the reach: small house fronts and a low bridge.
    path(`M600 ${V[1] + 14}V360L630 340L660 360V330H720L740 312L770 336V${V[1] + 14}Z`, '#252b30'),
    path(box(612, 372, 8, 10) + box(684, 350, 8, 12) + box(748, 356, 8, 10), '#0b0f11'),
    path(`M590 ${V[1] - 6}Q700 380 810 ${V[1] - 6}V${V[1] + 4}Q700 392 590 ${V[1] + 4}Z`, '#30373c'),
    // The right bank beyond the rock: two narrow fronts leaning the other way.
    path(`M1180 640L774 424L766 330L800 300L840 318L850 250L930 200L1000 236L1010 160L1110 110L1180 140Z`, '#30373c'),
    path(`M850 250L930 200L1000 236L1010 160L1110 110L1180 140L1180 156L1110 126L1010 176L1000 252L930 216L850 266Z`, '#1f2529'),
    line(range(12).map((i) => seg(772, 336 + i * 8, 1180, 176 + i * 40)).join(''), TOWN_JOINT, 1.2),
    line('M850 250V560M1000 236V600', '#1c2125', 3),
    path(`M870 290l40 -8v40l-40 8Z M940 276l40 -8v40l-40 8Z M1030 236l56 -14v56l-56 14Z M870 380l40 -8v40l-40 8Z M1030 340l56 -14v56l-56 14Z M1040 470l50 -12v80l-50 12Z`, '#0b0f11'),
    line('M1030 236l56 -14M870 290l40 -8M1030 340l56 -14', '#6a7079', 2),
    path(`M774 424L1180 640V600L774 410Z`, '#1d2419', { opacity: 0.7 }),
    // The left bank: leaning houses, a line of weed where the water stood.
    path(walls[0] ?? '', TOWN_STONE),
    path(walls[1] ?? '', '#555a62'),
    path(walls[2] ?? '', '#45484d'),
    path(roofs, '#23292e'),
    line(roofTiles, '#14181b', 1.4),
    line(courses, TOWN_JOINT, 1.2, { opacity: 0.8 }),
    path(windows + doors, '#0b0f11'),
    path(shutters, '#3a3029'),
    path(sills, '#6a7079'),
    line(edges, WALL_LIT, 1.4, { opacity: 0.4 }),
    path(`M${L.x} ${L.base - 64}L${V[0]} ${V[1]}L${L.x} ${L.base}Z`, '#1d2419', { opacity: 0.7 }),
    line(`M${L.x} ${L.base - 64}L${V[0]} ${V[1]}`, SILT_LINE, 1.4, { opacity: 0.35 }),
    // The water.
    path(`M${L.x} ${L.base}L${V[0]} ${V[1]}L774 424L1180 640L1600 770V910H-20Z`, 'url(#adva-nr-water)'),
    path(reflections, TOWN_STONE, { opacity: 0.18 }),
    ellipse(860, 560, 340, 60, 'url(#adva-nr-pool)'),
    line(ripples(80, 1500, V[1] + 30, 900, 34, 7312), CANAL_LIT, 1.2, { opacity: gone ? 0.25 : 0.4 }),
    line(range(6).map((k) => seg(700 + k * 30, V[1] + 30 + k * 30, 760 + k * 48, V[1] + 30 + k * 30)).join(''), LAKE_GLINT, 1.2, { opacity: 0.35 }),
    // The rock and the tunnel into it, its steps rising out of the water.
    path(rockD, 'url(#adva-nr-rock)'),
    path(facets, '#45453f', { opacity: 0.8 }),
    line(strata, '#1d1e1b', 1.6, { opacity: 0.7 }),
    line(cracks(1180, 1560, 80, 600, 12, 7313), '#151613', 1.3, { opacity: 0.7 }),
    line('M1150 -10L1172 80L1150 190L1176 300L1152 420L1170 520L1150 640', '#7c7a6e', 1.6, { opacity: 0.45 }),
    path(blocks, '#4a4a43'),
    line(blocks, '#1b1c19', 2.2),
    line(range(14).map((i) => seg(tx - 30 + hash(i, 7314) * 300, tSpring - 140 + hash(i, 7315) * 200, tx - 24 + hash(i, 7314) * 300, tSpring - 132 + hash(i, 7315) * 200)).join(''), '#26271f', 1.2, { opacity: 0.6 }),
    path(mouth, 'url(#adva-nr-tun)'),
    path(innerSteps, '#1d2022'),
    line(innerSteps, '#4a4e50', 1, { opacity: 0.6 }),
    path(tSteps, '#4e4f4a'),
    line(tTreads, '#8a887c', 1.4, { opacity: 0.55 }),
    path(box(tx - 70, waterline, tw + 160, 120), '#0a1418', { opacity: 0.7 }),
    line(ripples(tx - 60, tx + tw + 80, waterline + 4, waterline + 60, 6, 7316), CANAL_LIT, 1.2, { opacity: 0.5 }),
    line(ell(tx - 22, tBottom + 10, 9, 9), IRON, 3.2),
    line(`M${tx} ${tBottom}V${tSpring}A${tw / 2} ${tw / 2 + 10} 0 0 1 ${tx + tw} ${tSpring}V${tBottom}` + tTreads, RIM, 2, { opacity: 0.65 }),
    // The wreck.
    path(ell(wr.x + 160, 696, 170, 14), '#04080a', { opacity: 0.6 }),
    g({ transform: `translate(0 ${694 * 2}) scale(1 -1)`, opacity: 0.08 }, path(hull, GILT_DARK)),
    path(hull, '#2c2520'),
    line(hullPlanks, '#15110d', 1.4),
    line(`M${wr.x + 30} 640Q${wr.x + 150} 588 ${wr.x + 290} 616`, '#3f352c', 6),
    path(silt, MUD_LIT, { opacity: 0.45 }),
    path(transom, '#3a2e24'),
    g({ transform: `rotate(180 ${wr.x + 288} 652)` }, armsRelief(wr.x + 288, 652, 0.4, '#2c241d', GILT, GILT_LIT)),
    line(`M${wr.x + 16} 688H${wr.x + 300}`, GILT, 3, { 'stroke-dasharray': '18 6 7 9 26 5' }),
    path(flakes, GILT_DARK, { opacity: 0.7 }),
    path(robe, ROBE),
    line(`M${wr.x + 312} 622q12 4 10 26q-2 20 6 36`, '#a77c3a', 1.4, { opacity: 0.7 }),
    path(ell(wr.x + 314, 622, 2.6, 2.6), '#15110d'),
    line(`M${wr.x + 40} 616L${wr.x + 290} 588`, '#5a4a38', 5),
    line(`M${wr.x + 290} 588l14 -2q6 4 0 10l-6 -2`, IRON, 3),
    line(`M${wr.x + 40} 616l18 -4`, '#8a7656', 5, { 'stroke-dasharray': '4 3' }),
    line(hull.slice(0, hull.indexOf('L')) + `M${wr.x + 266} 604L${wr.x + 314} 616L${wr.x + 318} 700`, RIM, 2, { opacity: 0.65 }),
    line(ripples(wr.x - 20, wr.x + 340, 696, 740, 8, 7317), CANAL_LIT, 1.2, { opacity: 0.45 }),
    // The eels, and our boat.
    ...eels,
    bow(!gone && step === 2 ? 3 : 0, 7318, 'adva-nr-bow'),
    drips([[420, 200, 760], [1100, 220, 820]], 7319),
    ellipse(800, 860, 700, 300, 'url(#adva-nr-lamp)'),
    rect(0, 0, 1600, 900, 'url(#adva-nr-vignette)')
  );
}

/** Alternating herb colours for hanging bundles. */
export function i2c(seed: number): string {
  return seed % 2 ? '#7f8a5a' : '#8f8456';
}

const SCENES: Readonly<Record<string, (state: Readonly<AdventureState>) => SVGGElement>> = {
  jetty,
  square,
  hut,
  landing,
  lane,
  boathouse,
  tower,
  gatehouse,
  gate,
  hall,
  lodge,
  gallery,
  gauges,
  stair,
  'reading-room': readingRoom,
  cell,
  catalogue,
  stacks,
  'stair-foot': stairFoot,
  street,
  house: keeperHouse,
  'old-square': oldSquare,
  'foundry-hall': foundryHall,
  office,
  'casting-pit': castingPit,
  antechamber,
  chamber,
  records: recordsRoom,
  quay,
  'lock-chamber': lockChamber,
  reach,
  // Chapters 8–13, drawn in their own modules.
  ...ART_LATE_A,
  ...ART_LATE_B,
  ...ART_LATE_C,
  ...ART_NORTH,
  ...ART_DEEP,
  ...ART_FINALE
};

export const prologueArt: ArtProvider = {
  render(scene: Scene, state: Readonly<AdventureState>): SVGElement {
    const draw = SCENES[scene.id];
    return draw ? draw(state) : g({});
  }
};
