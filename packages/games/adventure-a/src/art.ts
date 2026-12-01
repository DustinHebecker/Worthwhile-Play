import { svg, type ArtProvider, type AdventureState, type Scene } from '@wp/adventure-engine';
import { SHAPES } from './structure';

/**
 * Code-drawn scenes for Adventure A (owner decision Q1: vector art drawn in code, swappable later).
 * Style: a "paper diorama" — flat shapes in several depth layers, a restricted dusk palette, crisp edges with
 * rim highlights, and texture drawn as fine lines (wood grain, stone joints, roof tiles). Mist is only a light
 * hint near the horizon. Objects are drawn where the structure puts their hotspots (`SHAPES`) and carry a
 * warmer rim light than the decoration around them; a changed state (lamp taken, chain open, oil taken)
 * changes the picture. Pictures carry no information that the text does not: they are decoration for
 * sighted players. Irregular scatter uses a deterministic hash, so a scene always draws the same.
 *
 * Texture is batched into few `<path>` elements with many sub-paths, which keeps the node count low.
 */

type Attrs = Record<string, string | number>;
type Stop = readonly [number, string, number?];

const g = (attrs: Attrs, ...children: SVGElement[]): SVGGElement => {
  const el = svg('g', attrs);
  el.append(...children);
  return el;
};
const rect = (x: number, y: number, w: number, h: number, fill: string, extra: Attrs = {}) => svg('rect', { x, y, width: w, height: h, fill, ...extra });
const path = (d: string, fill: string, extra: Attrs = {}) => svg('path', { d, fill, ...extra });
const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string, extra: Attrs = {}) => svg('ellipse', { cx, cy, rx, ry, fill, ...extra });
/** A stroked, unfilled path (texture lines, ropes, outlines). */
const line = (d: string, color: string, width: number, extra: Attrs = {}) =>
  path(d, 'none', { stroke: color, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...extra });

function linear(id: string, stops: readonly Stop[], vertical = true): SVGLinearGradientElement {
  const grad = svg('linearGradient', vertical ? { id, x1: 0, y1: 0, x2: 0, y2: 1 } : { id, x1: 0, y1: 0, x2: 1, y2: 0 });
  for (const [offset, color, opacity] of stops) grad.append(svg('stop', { offset, 'stop-color': color, 'stop-opacity': opacity ?? 1 }));
  return grad;
}
function radial(id: string, stops: readonly Stop[]): SVGRadialGradientElement {
  const grad = svg('radialGradient', { id });
  for (const [offset, color, opacity] of stops) grad.append(svg('stop', { offset, 'stop-color': color, 'stop-opacity': opacity ?? 1 }));
  return grad;
}
const defs = (...children: SVGElement[]): SVGDefsElement => {
  const d = svg('defs');
  d.append(...children);
  return d;
};
function clip(id: string, d: string): SVGClipPathElement {
  const c = svg('clipPath', { id });
  c.append(path(d, '#000'));
  return c;
}

// ---------------------------------------------------------------------------------------------------------
// Geometry helpers (all return path data strings, so many shapes share one element).

const r1 = (v: number): number => Math.round(v * 10) / 10;
const range = (count: number): number[] => Array.from({ length: count }, (_, i) => i);
/** Deterministic pseudo-random value in [0, 1) for decorative scatter. */
const hash = (i: number, k = 0): number => {
  const v = Math.sin(i * 127.1 + k * 311.7 + 0.5) * 43758.5453;
  return v - Math.floor(v);
};
const seg = (x1: number, y1: number, x2: number, y2: number): string => `M${r1(x1)} ${r1(y1)}L${r1(x2)} ${r1(y2)}`;
const ell = (cx: number, cy: number, rx: number, ry: number): string =>
  `M${r1(cx - rx)} ${r1(cy)}a${r1(rx)} ${r1(ry)} 0 1 0 ${r1(2 * rx)} 0a${r1(rx)} ${r1(ry)} 0 1 0 ${r1(-2 * rx)} 0Z`;
const box = (x: number, y: number, w: number, h: number): string => `M${r1(x)} ${r1(y)}h${r1(w)}v${r1(h)}h${r1(-w)}Z`;

/** Gently wavy grain lines inside a box (horizontal unless `vertical`). */
function grain(x: number, y: number, w: number, h: number, count: number, seed: number, vertical = false): string {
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
function boards(x: number, y: number, w: number, h: number, boardW: number, seed: number, vertical = true): { seams: string; grain: string } {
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
function masonry(x: number, y: number, w: number, h: number, rowH: number, stoneW: number, seed: number): string {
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
function tiles(xl0: number, xr0: number, y0: number, xl1: number, xr1: number, y1: number, rowH: number, tileW: number): string {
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
const cloud = (x: number, y: number, w: number, seed: number): string =>
  range(5)
    .map((i) => ell(x + w * (0.12 + i * 0.19), y - hash(i, seed) * w * 0.06, w * (0.12 + hash(i, seed + 1) * 0.06), w * (0.045 + hash(i, seed + 2) * 0.03)))
    .join('') + ell(x + w / 2, y + w * 0.02, w * 0.5, w * 0.035);

/** Small birds in flight as two-arc strokes. */
const birds = (pts: readonly (readonly [number, number, number])[]): string =>
  pts.map(([x, y, s]) => `M${x - s} ${y}q${s / 2} ${-s * 0.6} ${s} 0q${s / 2} ${-s * 0.6} ${s} 0`).join('');

/** Grass tufts scattered along a line from (x0, y0) to (x1, y1). */
function tufts(x0: number, y0: number, x1: number, y1: number, count: number, size: number, seed: number): string {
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
function reeds(x0: number, x1: number, base: number, minH: number, maxH: number, count: number, seed: number): { stems: string; heads: string } {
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
function ripples(x0: number, x1: number, y0: number, y1: number, count: number, seed: number): string {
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
function chainLinks(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, count: number): string {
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
const smoke = (x: number, y: number, seed: number, count = 6): string =>
  range(count)
    .map((i) => ell(x + i * i * 2.6 + (hash(i, seed) - 0.5) * 6, y - i * 18, 5 + i * 2.4, 4 + i * 1.6))
    .join('');

/** A window with frame, glazing bars and sill; lit windows glow warm. */
function windowPane(x: number, y: number, w: number, h: number, lit: boolean, frame = '#2a211a'): SVGGElement {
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
function barrel(x: number, base: number, w: number, h: number, seed: number): SVGGElement {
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
function crate(x: number, y: number, w: number, h: number, seed: number): SVGGElement {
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

const SHADOW = '#0b0d12';
const DARK_WOOD = '#3a2c21';
const RIM = '#f2d3a0'; // warm rim light: marks objects you can interact with

/** A soft horizontal mist band (a light hint only). */
const mist = (id: string, y: number, h: number, opacity: number) => rect(-50, y, 1700, h, `url(#${id})`, { opacity, rx: h / 2 });

// ---------------------------------------------------------------------------------------------------------
// Jetty

/** Drowned towers far out in the lake (the goal of the adventure). */
function towers(): SVGGElement {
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

function jetty(state: Readonly<AdventureState>): SVGGElement {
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
function backHouse(h: House): SVGGElement {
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

function square(state: Readonly<AdventureState>): SVGGElement {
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

function hut(state: Readonly<AdventureState>): SVGGElement {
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

const has = (state: Readonly<AdventureState>, item: string): boolean => state.items.includes(item) || state.used.includes(item);
const isSet = (state: Readonly<AdventureState>, flag: string): boolean => (state.flags[flag] ?? 0) > 0;

const DUSK: readonly Stop[] = [[0, '#212a3c'], [0.45, '#4c5370'], [0.82, '#a98479'], [1, '#e2b48c']];
const MIST: readonly Stop[] = [[0, '#e3e6eb', 0], [0.3, '#e3e6eb', 1], [0.7, '#e3e6eb', 1], [1, '#e3e6eb', 0]];
const WIN_GLOW: readonly Stop[] = [[0, '#ffc06a', 0.45], [1, '#ffc06a', 0]];
const JOINT = '#3f3b37';
const STONE_LIT = '#9a938a';
const WEED = '#56633f';
const IRON = '#2f343b';
const STAIN = '#2d3129';

/** Dry cracks in a mud flat: short zigzags with a side branch, larger towards the viewer (`y1`). */
function cracks(x0: number, x1: number, y0: number, y1: number, count: number, seed: number): string {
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
function pebbles(x0: number, x1: number, y0: number, y1: number, count: number, seed: number, size = 6): string {
  return range(count)
    .map((i) => {
      const v = hash(i, seed + 1);
      const s = size * (0.4 + v) * (0.6 + hash(i, seed + 2) * 0.6);
      return ell(x0 + (x1 - x0) * hash(i, seed), y0 + (y1 - y0) * v, s, s * 0.45);
    })
    .join('');
}

/** Strands of dried weed hanging down from a line. */
function weedHang(x0: number, x1: number, y: number, count: number, len: number, seed: number): string {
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
const prints = (pts: readonly (readonly [number, number])[]): string => pts.map(([x, y]) => `M${x} ${y}l-6 -7M${x} ${y}l0 -9M${x} ${y}l6 -7M${x} ${y}l0 3`).join('');

/** An empty window opening in a drowned house: dark hole, a rotten frame remnant and a stone sill. */
function emptyWindow(x: number, y: number, w: number, h: number, seed: number): SVGGElement {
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
function shoreHouse(h: ShoreHouse): SVGGElement {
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
function damFace(x0: number, x1: number, top: number, bottom: number, seed: number, far = false): SVGGElement {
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

function landing(state: Readonly<AdventureState>): SVGGElement {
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
    path('M560 560 Q700 470 880 430 L1170 400 L1600 370 L1600 600 L560 600 Z', '#3b3d36'),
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
    path('M0 860 Q300 846 600 862 T1170 858 L1170 900 L0 900 Z', '#221d19'),
    line(reeds(1110, 1200, 905, 70, 140, 7, 1171).stems, '#1d2018', 3),
    path(reeds(1110, 1200, 905, 70, 140, 7, 1171).heads, '#2b1f16')
  );
}

/** Alternating herb colours for hanging bundles. */
function i2c(seed: number): string {
  return seed % 2 ? '#7f8a5a' : '#8f8456';
}

const SCENES: Readonly<Record<string, (state: Readonly<AdventureState>) => SVGGElement>> = { jetty, square, hut, landing };

export const prologueArt: ArtProvider = {
  render(scene: Scene, state: Readonly<AdventureState>): SVGElement {
    const draw = SCENES[scene.id];
    return draw ? draw(state) : g({});
  }
};
