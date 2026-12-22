import { svg, TICKS, type AdventureState, type ArtProvider, type Scene, type TimeRoom } from '@wp/adventure-engine';
import { BRONZE_ART } from './art-bronze';
import { BRONZE_LATE_ART } from './art-bronze-late';
import { FAR_ART } from './art-far';
import { FINALE_ART } from './art-finale';
import { FOUNDING_ART } from './art-founding';
import { HARBOUR_ART } from './art-harbour';
import { HARBOUR_LATE_ART } from './art-harbour-late';
import { JOINT_ART } from './art-joint';
import { LAYERS_ART } from './art-layers';
import { NIGHT_ART } from './art-night';
import { NOW_ART } from './art-now';
import { TRAIL_ART } from './art-trail';
import { DUCT, LAB, SHAPES } from './structure';

/**
 * Code-drawn scenes for Adventure B (owner decision Q1: vector art drawn in code, swappable later).
 * Style: Adventure A's "paper diorama" — flat shapes in a few depth layers, crisp edges with rim light, texture as
 * fine batched lines — moved to a cold station: steel blues, panel seams and rivets, dim strip lights, a few amber
 * warning accents. Things you can use carry a pale cyan rim. Time objects show their state by shape and position
 * (the rotor's gap, the shutter's height, the plate sunk or raised, the clamp up or down), never by colour alone;
 * a held rotor gets a dashed clamp ring. Marks and effect glyphs are left to the engine view, which draws its own
 * mark on every marked time object. The picture is decoration: the text view says everything. No `<text>` and no randomness (scatter uses a hash).
 */

export type Attrs = Record<string, string | number>;
export type Stop = readonly [number, string, number?];
export type St = Readonly<AdventureState>;

export const g = (attrs: Attrs, ...children: SVGElement[]): SVGGElement => {
  const el = svg('g', attrs);
  el.append(...children);
  return el;
};
export const rect = (x: number, y: number, w: number, h: number, fill: string, extra: Attrs = {}) => svg('rect', { x, y, width: w, height: h, fill, ...extra });
export const path = (d: string, fill: string, extra: Attrs = {}) => svg('path', { d, fill, ...extra });
export const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string, extra: Attrs = {}) => svg('ellipse', { cx, cy, rx, ry, fill, ...extra });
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

// ---------------------------------------------------------------------------------------------------------
// Geometry helpers (path data strings, so many shapes share one element).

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
export const poly = (pts: readonly (readonly [number, number])[]): string => `M${pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L')}Z`;
export const rad = (deg: number): number => (deg * Math.PI) / 180;
/** A point at `deg` degrees clockwise from straight up, `r` away from (cx, cy). */
export const polar = (cx: number, cy: number, r: number, deg: number): [number, number] => [cx + r * Math.sin(rad(deg)), cy - r * Math.cos(rad(deg))];
/** Parts drawn pointing up, turned clockwise by `deg`: things that turn while time runs turn round their middle. */
export const turned = (deg: number, cx: number, cy: number, ...parts: SVGElement[]): SVGGElement => g({ transform: `rotate(${deg} ${cx} ${cy})` }, ...parts);
/** A ring sector (annular wedge) from angle a0 to a1, clockwise from up. */
export function sector(cx: number, cy: number, r0: number, r1v: number, a0: number, a1: number): string {
  const [x0, y0] = polar(cx, cy, r1v, a0);
  const [x1, y1] = polar(cx, cy, r1v, a1);
  const [x2, y2] = polar(cx, cy, r0, a1);
  const [x3, y3] = polar(cx, cy, r0, a0);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M${r1(x0)} ${r1(y0)}A${r1v} ${r1v} 0 ${large} 1 ${r1(x1)} ${r1(y1)}L${r1(x2)} ${r1(y2)}A${r0} ${r0} 0 ${large} 0 ${r1(x3)} ${r1(y3)}Z`;
}
/**
 * You, as a small figure (owner playtest 2026-12-08: not a dot): crawling on all fours towards the far end, the
 * tuner in the front hand — one path whose floor line is `fy`, `k` scales. Facing the way on (left to right).
 */
export const crawlingYou = (x: number, fy: number, k = 1): string =>
  ell(x + 54 * k, fy - 66 * k, 14 * k, 15 * k) +
  poly([[x - 52 * k, fy - 60 * k], [x + 38 * k, fy - 70 * k], [x + 42 * k, fy - 46 * k], [x - 48 * k, fy - 38 * k]]) +
  poly([[x + 26 * k, fy - 60 * k], [x + 40 * k, fy - 62 * k], [x + 50 * k, fy - 4 * k], [x + 34 * k, fy - 2 * k]]) +
  poly([[x - 52 * k, fy - 58 * k], [x - 34 * k, fy - 44 * k], [x - 22 * k, fy - 6 * k], [x - 40 * k, fy - 2 * k]]) +
  poly([[x - 40 * k, fy - 2 * k], [x - 24 * k, fy - 14 * k], [x - 92 * k, fy - 12 * k], [x - 94 * k, fy]]) +
  poly([[x + 40 * k, fy - 2 * k], [x + 50 * k, fy - 22 * k], [x + 72 * k, fy - 22 * k], [x + 78 * k, fy - 2 * k]]);

/** You, standing, the tuner raised in one hand (the same figure upright; `fy` is the ground under the feet). */
export const standingYou = (x: number, fy: number, k = 1): string =>
  ell(x, fy - 150 * k, 17 * k, 19 * k) +
  poly([[x - 26 * k, fy - 128 * k], [x + 26 * k, fy - 128 * k], [x + 20 * k, fy - 62 * k], [x - 20 * k, fy - 62 * k]]) +
  poly([[x - 20 * k, fy - 64 * k], [x - 4 * k, fy - 64 * k], [x - 8 * k, fy], [x - 24 * k, fy]]) +
  poly([[x + 4 * k, fy - 64 * k], [x + 20 * k, fy - 64 * k], [x + 24 * k, fy], [x + 8 * k, fy]]) +
  poly([[x + 20 * k, fy - 124 * k], [x + 32 * k, fy - 118 * k], [x + 48 * k, fy - 150 * k], [x + 38 * k, fy - 156 * k]]) +
  poly([[x + 34 * k, fy - 160 * k], [x + 56 * k, fy - 160 * k], [x + 52 * k, fy - 178 * k], [x + 38 * k, fy - 178 * k]]);

/** Rivets along a horizontal or vertical run. */
export const rivets = (x0: number, y0: number, x1: number, y1: number, count: number, r = 2.6): string =>
  range(count)
    .map((i) => ell(x0 + ((x1 - x0) * (i + 0.5)) / count, y0 + ((y1 - y0) * (i + 0.5)) / count, r, r))
    .join('');
/** Fine scratches and stains on a panel. */
export function scuffs(x: number, y: number, w: number, h: number, count: number, seed: number): string {
  return range(count)
    .map((i) => {
      const sx = x + hash(i, seed) * w;
      const sy = y + hash(i, seed + 1) * h;
      const len = 8 + hash(i, seed + 2) * 26;
      const ang = (hash(i, seed + 3) - 0.5) * 0.8;
      return seg(sx, sy, sx + len * Math.cos(ang), sy + len * Math.sin(ang));
    })
    .join('');
}

// ---------------------------------------------------------------------------------------------------------
// Palette

export const SHADOW = '#05070b';
export const STEEL = '#2c3646';
export const STEEL_D = '#1c2431';
export const STEEL_L = '#4a5a70';
export const SEAM = '#121821';
export const EDGE = '#7f93ad';
/** Pale cyan rim: marks the things you can use. */
export const RIM = '#a9e6f5';
export const AMBER = '#e0a03a';
export const LAMP = '#dff3ff';
export const MARK = '#f4e2a8';

// ---------------------------------------------------------------------------------------------------------
// Time objects: state and effect as the art sees them

/** The named state of a time object: from the room in progress, else the current stage's entry state. */
export function objectState(state: St, room: TimeRoom, obj: string): string {
  const def = room.objects.find((o) => o.id === obj);
  if (!def) return '';
  const run = state.time?.room;
  if (run && run.id === room.id && Object.hasOwn(run.objects, obj)) return def.states[Math.floor((run.objects[obj] ?? 0) / ((def.every ?? 2) * TICKS))] ?? (def.states[0] as string);
  const stage = room.stages[state.time?.stages[room.id] ?? 0];
  return stage?.entry?.[obj] ?? (def.states[0] as string);
}
export const effectOf = (state: St, room: TimeRoom, obj: string): string | undefined => {
  const run = state.time?.room;
  return run && run.id === room.id ? run.effects[obj] : undefined;
};

// ---------------------------------------------------------------------------------------------------------
// Shared station parts

/** A ceiling strip light: lit (with glow) or dead. */
export function stripLight(x: number, y: number, w: number, lit: boolean, glowId: string): SVGGElement {
  return g(
    {},
    lit ? ellipse(x + w / 2, y + 40, w * 0.9, 70, `url(#${glowId})`) : g({}),
    rect(x - 6, y - 6, w + 12, 20, SEAM, { rx: 4 }),
    rect(x, y, w, 9, lit ? LAMP : '#3a4352', { rx: 3 })
  );
}

/** Wall panels: a fill, seams, rivet rows and scuffs, in four elements. */
export function panels(x: number, y: number, w: number, h: number, pw: number, seed: number, fill = STEEL): SVGGElement {
  const cols = Math.round(w / pw);
  let seams = '';
  let rv = '';
  for (let i = 1; i < cols; i++) seams += seg(x + i * pw, y, x + i * pw, y + h);
  seams += seg(x, y + h * 0.42, x + w, y + h * 0.42);
  for (let i = 0; i < cols; i++) rv += rivets(x + i * pw + 10, y + 12, x + (i + 1) * pw - 10, y + 12, 4) + rivets(x + i * pw + 10, y + h * 0.42 + 12, x + (i + 1) * pw - 10, y + h * 0.42 + 12, 4);
  return g(
    {},
    rect(x, y, w, h, fill),
    line(seams, SEAM, 3),
    line(seams, EDGE, 1, { transform: 'translate(2 2)', opacity: 0.25 }),
    path(rv, '#5b6b80', { opacity: 0.7 }),
    line(scuffs(x, y, w, h, Math.round(w / 40), seed), '#11161e', 1.2, { opacity: 0.5 })
  );
}

/** Floor grating in perspective towards a vanishing point. */
export function grating(y0: number, vx: number, vy: number, seed: number, fill = '#1a212c'): SVGGElement {
  let rails = '';
  for (let i = -10; i <= 26; i++) {
    const x = i * 80;
    const t = (y0 - vy) / (900 - vy);
    rails += seg(vx + (x - vx) * t, y0, x, 900);
  }
  let rungs = '';
  for (let j = 0; j < 9; j++) {
    const yy = y0 + (900 - y0) * ((j + 1) / 9) ** 1.6;
    rungs += seg(0, yy, 1600, yy);
  }
  return g({}, rect(0, y0, 1600, 900 - y0, fill), line(rails, '#0d1219', 3), line(rungs, '#0d1219', 2.5), line(scuffs(0, y0 + 10, 1600, 900 - y0 - 10, 30, seed), '#2c3746', 1.5, { opacity: 0.6 }));
}

/** Hazard stripes in a box (diagonal bands), clipped by the box itself. */
export function hazard(x: number, y: number, w: number, h: number, id: string): SVGGElement {
  const c = svg('clipPath', { id });
  c.append(rect(x, y, w, h, '#000'));
  const bands = range(Math.ceil((w + h) / 28) + 1)
    .map((i) => poly([[x - h + i * 28, y + h], [x - h + i * 28 + 14, y + h], [x + i * 28 + 14, y], [x + i * 28, y]]))
    .join('');
  return g({}, defs(c), rect(x, y, w, h, '#1b1b18'), g({ 'clip-path': `url(#${id})` }, path(bands, AMBER, { opacity: 0.85 })));
}

// ---------------------------------------------------------------------------------------------------------
// Calibration bay

function bay(state: St): SVGGElement {
  const s = SHAPES.bay;
  const driverTaken = state.items.includes('driver') || state.used.includes('driver');
  const grilleOpen = (state.flags['grille-open'] ?? 0) > 0;
  const holdOn = (state.flags['p-hold'] ?? 0) > 0;
  // Chapter 4: the station, changed — every light burns, the fold's ghost is gone, the bulkhead stands open and straight.
  const changed = (state.flags['brig-sailed'] ?? 0) > 0;
  const c = s.console;
  const lk = s.locker;
  const gr = s.grille;
  const dr = s.door;
  const cx = s.rig.x + s.rig.w / 2;
  const cy = 360;

  const rig = (ghost: boolean): SVGGElement =>
    g(
      ghost ? { transform: 'translate(46 -18)', opacity: 0.13 } : {},
      ellipse(cx, cy, 200, 240, 'none', { stroke: ghost ? LAMP : '#3a4658', 'stroke-width': 46 }),
      ghost
        ? g({})
        : g(
            {},
            ellipse(cx, cy, 200, 240, 'none', { stroke: '#232c39', 'stroke-width': 10, 'stroke-dasharray': '22 30' }),
            ellipse(cx, cy, 224, 264, 'none', { stroke: EDGE, 'stroke-width': 2, opacity: 0.5 }),
            ellipse(cx, cy, 176, 216, 'none', { stroke: SHADOW, 'stroke-width': 6, opacity: 0.8 }),
            // Scorch marks on the inner edge.
            line(range(9).map((i) => { const a = 200 + i * 17 + hash(i, 3) * 8; const [x0, y0] = polar(cx, cy, 176, a); const [x1, y1] = polar(cx, cy, 150 - hash(i, 4) * 30, a + 6); return seg(x0, y0, x1, y1); }).join(''), '#000000', 11, { opacity: 0.35 }),
            line(`M${cx - 210} ${cy - 40}A200 240 0 0 1 ${cx + 30} ${cy - 240}`, RIM, 3, { opacity: 0.7 })
          )
    );

  // The log screen: bars climbing 2, 4, 6 and a spike to 11 cut by a line.
  const lg = s.log;
  const bars = [2, 4, 6, 11].map((v, i) => box(lg.x + 40 + i * 46, lg.y + 160 - v * 12, 30, v * 12)).join('');
  const consoleD = `M${c.x} ${c.y + 120}L${c.x + 40} ${c.y + 30}L${c.x + c.w - 40} ${c.y + 30}L${c.x + c.w} ${c.y + 120}V${c.y + c.h}H${c.x}Z`;

  return g(
    { class: 'advb-bay' },
    defs(
      linear('advb-b-wall', [[0, '#141a24'], [0.6, '#232c3a'], [1, '#151b25']]),
      radial('advb-b-glow', [[0, LAMP, 0.35], [1, LAMP, 0]]),
      radial('advb-b-lens', [[0, '#e8fbff'], [0.4, '#7fd4ea'], [1, '#1d4c5c']]),
      radial('advb-b-pool', [[0, '#7fd4ea', 0.28], [1, '#7fd4ea', 0]]),
      radial('advb-b-shear', [[0, '#a9e6f5', 0.16], [0.7, '#a9e6f5', 0.05], [1, '#a9e6f5', 0]]),
      linear('advb-b-floor', [[0, '#1d2531'], [1, '#0c1017']])
    ),
    rect(0, 0, 1600, 900, 'url(#advb-b-wall)'),
    // Ceiling and lights (half of them dead).
    rect(0, 0, 1600, 100, '#0e131b'),
    line(range(17).map((i) => seg(i * 100, 0, 800 + (i * 100 - 800) * 0.92, 100)).join(''), '#1d2532', 2),
    ...[120, 430, 760, 1090, 1400].map((x, i) => stripLight(x, 86, 150, changed || (i % 2 === 0 && i !== 4), 'advb-b-glow')),
    panels(0, 100, 1600, 560, 160, 11),
    // The bay's round back wall: a darker band and pipes.
    rect(0, 120, 1600, 26, STEEL_D),
    line('M0 168H1600M0 182H1600', '#3d4b5f', 6),
    line('M0 166H1600', EDGE, 1.5, { opacity: 0.4 }),
    grating(660, 800, 380, 21, 'url(#advb-b-floor)'),
    rect(0, 652, 1600, 12, '#0b0f15'),
    line('M0 652H1600', EDGE, 1.5, { opacity: 0.5 }),
    // Calibration rig with a ghost of itself (the fold), base and its rating plate.
    changed ? g({}) : rig(true),
    path(`M${cx - 170} 690L${cx - 120} 590H${cx + 120}L${cx + 170} 690Z`, STEEL_D, { stroke: SEAM, 'stroke-width': 4 }),
    line(`M${cx - 120} 590H${cx + 120}`, EDGE, 2),
    // Inside the ring the air shimmers: the shear, still faintly there.
    ellipse(cx, cy, 170, 210, 'url(#advb-b-shear)'),
    line(ell(cx, cy, 120, 160) + ell(cx + 10, cy - 6, 70, 100) + ell(cx - 6, cy + 4, 30, 44), '#a9e6f5', 1.5, { opacity: 0.25 }),
    rig(false),
    rect(cx - 52, 628, 104, 46, '#b3b9bf', { rx: 4, stroke: SHADOW, 'stroke-width': 3 }),
    path(poly([[cx - 36, 664], [cx - 20, 636], [cx - 4, 664]]), AMBER, { stroke: SHADOW, 'stroke-width': 2 }),
    line(ell(cx + 22, 642, 8, 7) + ell(cx + 22, 658, 10, 8), SHADOW, 3),
    ellipse(cx, 700, 190, 18, SHADOW, { opacity: 0.45 }),
    // Calibration log screen.
    rect(lg.x - 8, lg.y - 8, lg.w + 16, lg.h + 16, SEAM, { rx: 8 }),
    rect(lg.x, lg.y, lg.w, lg.h, '#0c2630', { rx: 4 }),
    line(range(6).map((i) => seg(lg.x + 14, lg.y + 20 + i * 28, lg.x + lg.w - 14, lg.y + 20 + i * 28)).join(''), '#15404d', 1),
    // Chapter 4: the log reaches back to the founding charter (more lines, an older column).
    changed ? path(range(5).map((i) => box(lg.x + 22, lg.y + 30 + i * 26, 70 + (i % 3) * 20, 8)).join(''), '#a9e6f5', { class: 'advb-charter' }) : path(bars, '#7fd4ea'),
    line(seg(lg.x + 172, lg.y + 22, lg.x + 216, lg.y + 34) + seg(lg.x + 170, lg.y + 36, lg.x + 218, lg.y + 22), '#ff8f6b', 5),
    line(`M${lg.x - 8} ${lg.y - 8}H${lg.x + lg.w + 8}`, RIM, 2.5),
    // Tool locker, its door swung open; the driver in its clip until taken.
    ellipse(lk.x + 100, 790, 110, 12, SHADOW, { opacity: 0.5 }),
    rect(lk.x + 10, lk.y, lk.w - 30, lk.h - 10, STEEL_D, { stroke: SEAM, 'stroke-width': 4 }),
    line(range(4).map((i) => seg(lk.x + 26, lk.y + 60 + i * 64, lk.x + lk.w - 36, lk.y + 60 + i * 64)).join(''), '#0d1118', 4),
    path(range(4).map((i) => box(lk.x + 40 + (i % 2) * 60, lk.y + 76 + i * 64, 26, 10)).join(''), '#5b6b80'),
    driverTaken
      ? g({})
      : g({}, line(seg(lk.x + 50, lk.y + 150, lk.x + 130, lk.y + 136), AMBER, 12), line(seg(lk.x + 128, lk.y + 136, lk.x + 160, lk.y + 131), '#c9d2dc', 5), line(seg(lk.x + 50, lk.y + 146, lk.x + 128, lk.y + 132), RIM, 2)),
    path(`M${lk.x + lk.w - 20} ${lk.y}L${lk.x + lk.w + 30} ${lk.y + 30}V${lk.y + lk.h + 4}L${lk.x + lk.w - 20} ${lk.y + lk.h - 10}Z`, STEEL_L, { stroke: SEAM, 'stroke-width': 4 }),
    line(`M${lk.x + lk.w + 10} ${lk.y + 140}V${lk.y + 200}`, SEAM, 6),
    line(`M${lk.x + 10} ${lk.y}H${lk.x + lk.w - 20}`, RIM, 2.5),
    // Console with Ilo's lens; once hold is unsealed, its screen shows the diamond.
    ellipse(c.x + c.w / 2, 650, 170, 14, SHADOW, { opacity: 0.5 }),
    ellipse(c.x + c.w / 2, c.y + 40, 190, 120, 'url(#advb-b-pool)'),
    path(consoleD, STEEL_D, { stroke: SEAM, 'stroke-width': 4 }),
    path(`M${c.x + 40} ${c.y + 30}H${c.x + c.w - 40}L${c.x + c.w} ${c.y + 120}H${c.x}Z`, '#33404f'),
    path(range(10).map((i) => box(c.x + 28 + (i % 5) * 42, c.y + 140 + Math.floor(i / 5) * 30, 30, 14)).join(''), '#151b24'),
    path(range(10).filter((i) => hash(i, 7) > 0.55).map((i) => box(c.x + 34 + (i % 5) * 42, c.y + 144 + Math.floor(i / 5) * 30, 10, 6)).join(''), AMBER),
    rect(c.x + 70, c.y + 210, c.w - 140, 80, '#0c2630', { rx: 6 }),
    holdOn ? path(poly([[c.x + c.w / 2, c.y + 222], [c.x + c.w / 2 + 26, c.y + 250], [c.x + c.w / 2, c.y + 278], [c.x + c.w / 2 - 26, c.y + 250]]), MARK) : line(range(3).map((i) => seg(c.x + 90, c.y + 232 + i * 18, c.x + c.w - 90 - i * 30, c.y + 232 + i * 18)).join(''), '#3b8ea6', 4),
    ellipse(c.x + c.w / 2, c.y + 70, 40, 26, SEAM),
    ellipse(c.x + c.w / 2, c.y + 68, 30, 20, 'url(#advb-b-lens)'),
    line(consoleD.split('V')[0] as string, RIM, 2.5),
    // Bulkhead door in its bent frame; in chapter 4 straight and open on the lit spine.
    changed
      ? g({ class: 'advb-bulkhead', 'data-open': 1 }, rect(dr.x, dr.y, dr.w, dr.h, SEAM), rect(dr.x + 22, dr.y + 24, dr.w - 44, dr.h - 24, '#5b7290'), rect(dr.x + 22, dr.y + 24, 36, dr.h - 24, STEEL_L), line(`M${dr.x} ${dr.y}H${dr.x + dr.w}`, RIM, 2.5))
      : g({ class: 'advb-bulkhead', 'data-open': 0 },
    path(`M${dr.x} ${dr.y}L${dr.x + dr.w} ${dr.y + 18}L${dr.x + dr.w - 8} ${dr.y + dr.h}L${dr.x + 6} ${dr.y + dr.h - 6}Z`, SEAM),
    path(`M${dr.x + 22} ${dr.y + 26}L${dr.x + dr.w - 20} ${dr.y + 40}L${dr.x + dr.w - 26} ${dr.y + dr.h - 20}L${dr.x + 26} ${dr.y + dr.h - 24}Z`, STEEL_L),
    hazard(dr.x + 30, dr.y + dr.h - 70, dr.w - 60, 30, 'advb-b-hz'),
    line(ell(dr.x + dr.w / 2, dr.y + 170, 46, 46) + seg(dr.x + dr.w / 2 - 46, dr.y + 170, dr.x + dr.w / 2 + 46, dr.y + 170) + seg(dr.x + dr.w / 2, dr.y + 124, dr.x + dr.w / 2, dr.y + 216), '#1a212b', 9),
    line(`M${dr.x + 22} ${dr.y + 26}L${dr.x + dr.w - 20} ${dr.y + 40}`, RIM, 2.5),
    line(`M${dr.x + dr.w - 30} ${dr.y + 60}l-30 70l26 40`, SHADOW, 3, { opacity: 0.8 })),
    // Vent grille: screwed shut, or open on the dark duct and its fan.
    rect(gr.x, gr.y, gr.w, gr.h, SEAM, { rx: 6 }),
    grilleOpen
      ? g(
          {},
          rect(gr.x + 14, gr.y + 14, gr.w - 28, gr.h - 28, '#05080c'),
          path(sector(gr.x + gr.w / 2, gr.y + gr.h / 2, 12, 62, 30, 110) + sector(gr.x + gr.w / 2, gr.y + gr.h / 2, 12, 62, 150, 230) + sector(gr.x + gr.w / 2, gr.y + gr.h / 2, 12, 62, 270, 350), '#222b37'),
          path(`M${gr.x - 90} ${gr.y + gr.h}L${gr.x - 60} ${gr.y + 30}H${gr.x + 10}L${gr.x - 10} ${gr.y + gr.h}Z`, STEEL_L, { stroke: SEAM, 'stroke-width': 3 }),
          line(range(6).map((i) => seg(gr.x - 70 + i * 2, gr.y + 46 + i * 20, gr.x - 2 - i * 2, gr.y + 46 + i * 20)).join(''), SEAM, 5)
        )
      : g({}, rect(gr.x + 10, gr.y + 10, gr.w - 20, gr.h - 20, STEEL_L), line(range(6).map((i) => seg(gr.x + 22, gr.y + 28 + i * 22, gr.x + gr.w - 22, gr.y + 28 + i * 22)).join(''), SEAM, 7), path(ell(gr.x + 20, gr.y + 20, 5, 5) + ell(gr.x + gr.w - 20, gr.y + 20, 5, 5) + ell(gr.x + 20, gr.y + gr.h - 20, 5, 5) + ell(gr.x + gr.w - 20, gr.y + gr.h - 20, 5, 5), '#9aa6b5')),
    line(`M${gr.x} ${gr.y}H${gr.x + gr.w}`, RIM, 2.5),
    // Cables on the floor and the spot where you woke.
    line('M300 900Q420 760 560 730T900 760T1180 700', '#0a0d12', 10),
    line('M300 900Q420 760 560 730T900 760T1180 700', '#2c3746', 2, { transform: 'translate(0 -3)' }),
    ellipse(840, 800, 150, 22, '#7fd4ea', { opacity: 0.06 })
  );
}

// ---------------------------------------------------------------------------------------------------------
// Vent duct

/**
 * A rotor with `slots` wide blades of which one is missing (the gap), turned so that the gap points at `gapDeg`
 * (clockwise from up), seen at an angle (squeezed to `sx` of its width). A held rotor gets a dashed clamp ring.
 */
function rotor(cx: number, cy: number, r: number, slots: number, gapDeg: number, held: boolean, sx: number, id: string): SVGGElement {
  const step = 360 / slots;
  let blades = '';
  let edges = '';
  for (let i = 1; i < slots; i++) {
    const a = i * step;
    blades += sector(cx, cy, r * 0.2, r * 0.94, a - step / 2 + 5, a + step / 2 - 5);
    const [x0, y0] = polar(cx, cy, r * 0.24, a - step / 2 + 7);
    const [x1, y1] = polar(cx, cy, r * 0.9, a - step / 2 + 7);
    edges += seg(x0, y0, x1, y1);
  }
  return g(
    { class: `advb-rotor advb-rotor-${id}`, 'data-gap': gapDeg, transform: `translate(${cx} ${cy}) scale(${sx} 1) translate(${-cx} ${-cy})` },
    ellipse(cx, cy, r, r, '#06090d'),
    // The gap: light from the far end shows through it.
    turned(
      gapDeg,
      cx,
      cy,
      path(sector(cx, cy, r * 0.2, r * 0.94, -step / 2 + 5, step / 2 - 5), '#cfeaf3', { opacity: 0.75 }),
      path(blades, '#4d5d72', { stroke: SEAM, 'stroke-width': 4 }),
      line(edges, '#a7bbd2', 3, { opacity: 0.7 })
    ),
    ellipse(cx, cy, r * 0.22, r * 0.22, STEEL_D, { stroke: SEAM, 'stroke-width': 5 }),
    ellipse(cx, cy, r * 0.08, r * 0.08, '#8090a4'),
    ellipse(cx, cy, r, r, 'none', { stroke: held ? MARK : '#3a475a', 'stroke-width': held ? 14 : 10, 'stroke-dasharray': held ? '34 16' : 'none' })
  );
}

const GAP_A: Readonly<Record<string, number>> = { top: 0, falling: 90, open: 180, rising: 270 };
const GAP_B: Readonly<Record<string, number>> = { falling: 60, open: 180, high: 300 };
/** Where you are along the duct floor (you crawl, the tuner's light in your hand). */
const CRAWL_AT: Readonly<Record<string, readonly [number, number]>> = {
  mouth: [330, 600],
  'pushed-a': [300, 612],
  'in-a': [560, 610],
  middle: [800, 606],
  'pushed-b': [770, 614],
  'in-b': [1050, 610],
  end: [1420, 600]
};
/** The duct's inside, seen in a cutaway: ceiling, back wall and floor bands, cut faces above and below. */
const DUCT_TOP = 150;
const DUCT_BOT = 690;

function duct(state: St): SVGGElement {
  const s = SHAPES.duct;
  const fa = objectState(state, DUCT, 'fan-a');
  const fb = objectState(state, DUCT, 'fan-b');
  const me = objectState(state, DUCT, 'crawler');
  const ea = effectOf(state, DUCT, 'fan-a');
  const eb = effectOf(state, DUCT, 'fan-b');
  const A = { x: s['fan-a'].x + s['fan-a'].w / 2, y: 420, r: 250 };
  const B = { x: s['fan-b'].x + s['fan-b'].w / 2, y: 420, r: 230 };
  const [px, py] = CRAWL_AT[me] ?? [330, 600];
  const pushed = me === 'pushed-a' || me === 'pushed-b';
  const ribs = range(16).map((i) => seg(i * 100 + 40, DUCT_TOP + 50, i * 100 + 40, DUCT_BOT - 70)).join('');
  const floorSeams = range(16).map((i) => seg(i * 100 + 40, DUCT_BOT - 70, i * 100 + 10, DUCT_BOT)).join('');
  const ceilSeams = range(16).map((i) => seg(i * 100 + 40, DUCT_TOP + 50, i * 100 + 10, DUCT_TOP)).join('');
  // Cut faces of the duct's walls: hatched bands.
  const hatch = (y0: number, y1: number): string => range(64).map((i) => seg(i * 26, y1, i * 26 + (y1 - y0), y0)).join('');
  const fanFrame = (cx: number, r: number): string => `M${cx - 40} ${DUCT_TOP}V${DUCT_BOT}H${cx + 40}V${DUCT_TOP}Z` + ell(cx, 420, r * 0.5 + 10, r + 10);

  return g(
    { class: 'advb-duct' },
    defs(
      linear('advb-d-back', [[0, '#1d2633'], [1, '#121821']]),
      linear('advb-d-floor', [[0, '#3a4759'], [1, '#222b38']]),
      radial('advb-d-end', [[0, '#f4fbff'], [0.45, '#bfe7f3', 0.8], [1, '#9fd8ea', 0]]),
      radial('advb-d-hand', [[0, '#e8fbff', 0.95], [0.4, '#7fd4ea', 0.5], [1, '#7fd4ea', 0]]),
      linear('advb-d-guts', [[0, '#0b0f15'], [1, '#151b25']])
    ),
    // Station guts around the duct.
    rect(0, 0, 1600, 900, 'url(#advb-d-guts)'),
    line('M0 40H1600M0 70H1600', '#202a37', 14),
    line('M0 36H1600', '#3d4b5f', 2),
    line('M0 800Q400 780 800 810T1600 790M0 840Q500 860 900 830T1600 850', '#1c2430', 16),
    path(range(8).map((i) => box(80 + i * 200, 772, 40, 120)).join(''), '#0e131a'),
    // The inside of the duct.
    rect(0, DUCT_TOP, 1600, DUCT_BOT - DUCT_TOP, 'url(#advb-d-back)'),
    path(`M0 ${DUCT_TOP}H1600L1600 ${DUCT_TOP + 50}H0Z`, '#0f141c'),
    path(`M0 ${DUCT_BOT - 70}H1600V${DUCT_BOT}H0Z`, 'url(#advb-d-floor)'),
    line(ribs, '#0c1117', 4),
    line(ribs, '#3a475a', 1.2, { transform: 'translate(3 0)', opacity: 0.6 }),
    line(floorSeams + ceilSeams, '#0c1117', 3),
    line(`M0 ${DUCT_BOT - 70}H1600`, '#56677d', 2),
    // Light at the far end, then the open grille at the near end.
    ellipse(1460, 420, 260, 330, 'url(#advb-d-end)'),
    rect(1330, DUCT_TOP + 40, 230, DUCT_BOT - DUCT_TOP - 80, '#e2f4fa', { rx: 10, opacity: 0.9 }),
    line(`M1330 ${DUCT_TOP + 40}V${DUCT_BOT - 40}`, RIM, 3),
    rect(s.back.x + 30, s.back.y + 30, s.back.w - 60, s.back.h - 60, '#05070a', { rx: 6 }),
    path(box(s.back.x + 20, s.back.y + 20, s.back.w - 40, s.back.h - 40) + box(s.back.x + 34, s.back.y + 34, s.back.w - 68, s.back.h - 68), STEEL_L, { 'fill-rule': 'evenodd' }),
    line(`M${s.back.x + 20} ${s.back.y + 20}H${s.back.x + s.back.w - 20}`, RIM, 3),
    // Cut faces of the duct's walls (the diorama's section).
    rect(0, DUCT_TOP - 40, 1600, 40, '#2a3442'),
    line(hatch(DUCT_TOP - 40, DUCT_TOP), '#151b24', 3),
    rect(0, DUCT_BOT, 1600, 40, '#2a3442'),
    line(hatch(DUCT_BOT, DUCT_BOT + 40), '#151b24', 3),
    line(`M0 ${DUCT_TOP - 40}H1600M0 ${DUCT_BOT + 40}H1600`, EDGE, 2, { opacity: 0.6 }),
    // Far fan, then near fan, each in its frame.
    path(fanFrame(B.x, B.r), STEEL, { stroke: SEAM, 'stroke-width': 4, 'fill-rule': 'evenodd' }),
    path(rivets(B.x - 26, DUCT_TOP + 20, B.x - 26, DUCT_BOT - 20, 10) + rivets(B.x + 26, DUCT_TOP + 20, B.x + 26, DUCT_BOT - 20, 10), '#6b7c92'),
    rotor(B.x, 420, B.r, 3, GAP_B[fb] ?? 60, eb === 'hold', 0.5, 'b'),
    path(fanFrame(A.x, A.r), STEEL, { stroke: SEAM, 'stroke-width': 4, 'fill-rule': 'evenodd' }),
    path(rivets(A.x - 26, DUCT_TOP + 20, A.x - 26, DUCT_BOT - 20, 10) + rivets(A.x + 26, DUCT_TOP + 20, A.x + 26, DUCT_BOT - 20, 10), '#6b7c92'),
    rotor(A.x, 420, A.r, 4, GAP_A[fa] ?? 0, ea === 'hold', 0.5, 'a'),
    // You, crawling, the tuner's light in your front hand; a pushed-back draft shows as streaks.
    ellipse(px + 70, py + 6, 80, 60, 'url(#advb-d-hand)', { class: 'advb-you', 'data-at': me }),
    path(crawlingYou(px, DUCT_BOT - 70, 1.25), '#3a4a5e', { stroke: '#9fe3f3', 'stroke-width': 3, 'stroke-linejoin': 'round' }),
    pushed ? line(range(4).map((i) => seg(px + 50 + i * 10, py - 60 + i * 26, px + 150 + i * 12, py - 80 + i * 24)).join(''), '#c8e4ee', 4, { opacity: 0.7 }) : g({})
  );
}

// ---------------------------------------------------------------------------------------------------------
// Outer ring

/** A small walking figure (crew in the folded past). */
const walker = (x: number, y: number, k: number, lean: number): string =>
  ell(x, y - 62 * k, 9 * k, 10 * k) + poly([[x - 12 * k, y - 50 * k], [x + 12 * k, y - 50 * k], [x + 9 * k, y - 16 * k], [x - 9 * k, y - 16 * k]]) + poly([[x - 8 * k, y - 18 * k], [x - 2 * k, y - 18 * k], [x - 8 * k + lean * k, y], [x - 14 * k + lean * k, y]]) + poly([[x + 2 * k, y - 18 * k], [x + 8 * k, y - 18 * k], [x + 12 * k - lean * k, y], [x + 6 * k - lean * k, y]]);

function ring(state: St): SVGGElement {
  const s = SHAPES.ring;
  const cardTaken = state.items.includes('card') || state.used.includes('card');
  const slowOn = (state.flags['p-slow'] ?? 0) > 0;
  const coreRead = (state.flags['core-read'] ?? 0) > 0;
  const labDone = (state.time?.stages['lab'] ?? 0) > 0;
  const w = s.window;
  const j = s.jacket;
  const d = s.dock;
  const ld = s['lab-door'];
  const sp = s.speaker;
  const b = s.board;
  const dcx = d.x + d.w / 2;
  // The ceiling curves with the ring.
  const curveTop = 'M0 60Q900 150 1600 40';

  return g(
    { class: 'advb-ring' },
    defs(
      linear('advb-r-wall', [[0, '#151b25'], [1, '#222b38']]),
      linear('advb-r-past', [[0, '#3b4a60'], [0.6, '#596f8a'], [1, '#2e3a4c']]),
      radial('advb-r-glow', [[0, '#ffe9c4', 0.5], [1, '#ffe9c4', 0]]),
      radial('advb-r-lamp', [[0, LAMP, 0.3], [1, LAMP, 0]]),
      radial('advb-r-dock', [[0, '#7fd4ea', 0.35], [1, '#7fd4ea', 0]]),
      linear('advb-r-floor', [[0, '#1b222d'], [1, '#0b0e14']])
    ),
    rect(0, 0, 1600, 900, 'url(#advb-r-wall)'),
    path(`${curveTop}V0H0Z`, '#0d1118'),
    panels(0, 90, 1600, 540, 140, 31, '#283240'),
    grating(630, 800, 330, 61, 'url(#advb-r-floor)'),
    rect(0, 622, 1600, 10, '#0a0d12'),
    line('M0 622H1600', EDGE, 1.5, { opacity: 0.45 }),
    stripLight(260, 70, 120, true, 'advb-r-lamp'),
    stripLight(1000, 82, 120, false, 'advb-r-lamp'),
    // The long window onto the folded corridor: the same ring, years ago — lit, warm, people at work.
    rect(w.x - 14, w.y - 14, w.w + 28, w.h + 28, SEAM, { rx: 22 }),
    rect(w.x, w.y, w.w, w.h, 'url(#advb-r-past)', { rx: 14 }),
    ellipse(w.x + w.w * 0.3, w.y + 50, 200, 90, 'url(#advb-r-glow)'),
    ellipse(w.x + w.w * 0.75, w.y + 50, 200, 90, 'url(#advb-r-glow)'),
    path(range(5).map((i) => box(w.x + 40 + i * 180, w.y + 26, 110, 7)).join(''), '#fff3d8'),
    line(range(9).map((i) => seg(w.x + 30 + i * 105, w.y + 60, w.x + 30 + i * 105, w.y + w.h - 50)).join('') + seg(w.x, w.y + 140, w.x + w.w, w.y + 140), '#2a3648', 2.5, { opacity: 0.7 }),
    path(`M${w.x} ${w.y + w.h - 46}Q${w.x + w.w / 2} ${w.y + w.h - 70} ${w.x + w.w} ${w.y + w.h - 44}V${w.y + w.h}H${w.x}Z`, '#2a3546'),
    path(walker(w.x + 250, w.y + w.h - 52, 1, 4) + walker(w.x + 310, w.y + w.h - 54, 0.95, -3) + walker(w.x + 640, w.y + w.h - 50, 1.05, 5), '#151b26'),
    // The chief among them, years younger: the amber badge on her sleeve, as on the jacket by the wall.
    rect(w.x + 318, w.y + w.h - 100, 7, 10, AMBER),
    rect(w.x, w.y, w.w, w.h, '#a9e6f5', { rx: 14, opacity: 0.06 }),
    line(seg(w.x + 80, w.y + 20, w.x + 30, w.y + 120) + seg(w.x + 130, w.y + 20, w.x + 60, w.y + 160), '#ffffff', 3, { opacity: 0.12 }),
    line(`M${w.x - 14} ${w.y - 14}H${w.x + w.w + 14}`, RIM, 2.5),
    // The notice board: the crew photo (a row of small figures, the chief in the middle with the tuner) and the chief's
    // handwritten run plan (a pale sheet with scribbled lines), pinned in amber.
    rect(b.x, b.y, b.w, b.h, SEAM, { rx: 8 }),
    rect(b.x + 10, b.y + 10, b.w - 20, b.h - 20, '#3a3326', { rx: 4 }),
    rect(b.x + 24, b.y + 30, 110, 80, '#8fa3b9', { transform: `rotate(-3 ${b.x + 79} ${b.y + 70})` }),
    path(walker(b.x + 46, b.y + 104, 0.45, 2) + walker(b.x + 66, b.y + 104, 0.45, -2) + walker(b.x + 79, b.y + 102, 0.5, 1) + walker(b.x + 92, b.y + 104, 0.45, 2) + walker(b.x + 112, b.y + 104, 0.45, -1), '#1c2431', { transform: `rotate(-3 ${b.x + 79} ${b.y + 70})` }),
    rect(b.x + 150, b.y + 24, 78, 120, '#e8eef4', { transform: `rotate(4 ${b.x + 189} ${b.y + 84})` }),
    line(range(6).map((i) => `M${b.x + 160} ${b.y + 44 + i * 16}q10 -5 20 0t20 0t${i % 2 ? 10 : 18} 0`).join(''), '#3b4a60', 2.5, { fill: 'none', transform: `rotate(4 ${b.x + 189} ${b.y + 84})` }),
    path(ell(b.x + 79, b.y + 30, 5, 5) + ell(b.x + 189, b.y + 26, 5, 5), AMBER),
    line(`M${b.x} ${b.y}H${b.x + b.w}`, RIM, 2.5),
    // Ilo's speaker.
    rect(sp.x, sp.y, sp.w, sp.h, SEAM, { rx: 12 }),
    rect(sp.x + 12, sp.y + 12, sp.w - 24, sp.h - 24, STEEL_D, { rx: 8 }),
    line(range(6).map((i) => seg(sp.x + 26, sp.y + 70 + i * 14, sp.x + sp.w - 26, sp.y + 70 + i * 14)).join(''), '#0b0f15', 5),
    ellipse(sp.x + sp.w / 2, sp.y + 40, 17, 17, '#7fd4ea'),
    ellipse(sp.x + sp.w / 2, sp.y + 38, 7, 7, '#e8fbff'),
    line(`M${sp.x} ${sp.y}H${sp.x + sp.w}`, RIM, 2.5),
    // The chief's jacket on a loose panel; the card shows at the pocket until taken.
    path(poly([[j.x - 10, j.y - 10], [j.x + 170, j.y - 30], [j.x + 180, j.y + 40], [j.x, j.y + 50]]), STEEL_L, { stroke: SEAM, 'stroke-width': 4 }),
    // Sleeves, then the body with its collar and zip.
    path(`M${j.x + 34} ${j.y + 40}L${j.x + 8} ${j.y + 90}L${j.x + 2} ${j.y + 250}L${j.x + 34} ${j.y + 256}L${j.x + 48} ${j.y + 110}ZM${j.x + 166} ${j.y + 40}L${j.x + 192} ${j.y + 90}L${j.x + 198} ${j.y + 250}L${j.x + 166} ${j.y + 256}L${j.x + 152} ${j.y + 110}Z`, '#34485c', { stroke: SEAM, 'stroke-width': 4 }),
    path(`M${j.x + 34} ${j.y + 40}L${j.x + 78} ${j.y + 24}L${j.x + 100} ${j.y + 70}L${j.x + 122} ${j.y + 24}L${j.x + 166} ${j.y + 40}L${j.x + 172} ${j.y + 300}L${j.x + 28} ${j.y + 300}Z`, '#3d5368', { stroke: SEAM, 'stroke-width': 4 }),
    line(`M${j.x + 100} ${j.y + 70}V${j.y + 300}M${j.x + 40} ${j.y + 200}H${j.x + 84}M${j.x + 28} ${j.y + 276}H${j.x + 172}`, '#22303f', 4),
    path(poly([[j.x + 170, j.y + 120], [j.x + 192, j.y + 118], [j.x + 194, j.y + 142], [j.x + 172, j.y + 144]]), AMBER),
    cardTaken ? g({}) : g({}, rect(j.x + 112, j.y + 170, 34, 46, '#e8eef4', { rx: 3, transform: `rotate(-8 ${j.x + 129} ${j.y + 193})` }), rect(j.x + 116, j.y + 182, 24, 8, '#3b8ea6', { transform: `rotate(-8 ${j.x + 129} ${j.y + 193})` })),
    line(`M${j.x + 34} ${j.y + 40}L${j.x + 78} ${j.y + 24}M${j.x + 122} ${j.y + 24}L${j.x + 166} ${j.y + 40}`, RIM, 2.5),
    // The tuner dock: a pedestal with a cradle and a card slot; the card, then the core, once placed.
    ellipse(dcx, d.y + d.h - 2, 150, 16, SHADOW, { opacity: 0.5 }),
    ellipse(dcx, d.y + 40, 150, 90, 'url(#advb-r-dock)'),
    path(`M${dcx - 70} ${d.y + d.h}L${dcx - 50} ${d.y + 90}H${dcx + 50}L${dcx + 70} ${d.y + d.h}Z`, STEEL_D, { stroke: SEAM, 'stroke-width': 4 }),
    path(`M${d.x + 20} ${d.y + 50}Q${dcx} ${d.y + 120} ${d.x + d.w - 20} ${d.y + 50}L${d.x + d.w - 40} ${d.y + 96}H${d.x + 40}Z`, STEEL_L, { stroke: SEAM, 'stroke-width': 4 }),
    rect(dcx + 34, d.y + 120, 24, 6, SHADOW),
    slowOn ? rect(dcx + 37, d.y + 100, 18, 24, '#e8eef4') : g({}),
    coreRead ? g({}, rect(dcx - 34, d.y - 10, 68, 80, '#8fa3b9', { rx: 14, stroke: SEAM, 'stroke-width': 4 }), line(seg(dcx - 34, d.y + 14, dcx + 34, d.y + 14) + seg(dcx - 34, d.y + 40, dcx + 34, d.y + 40), '#3b8ea6', 4)) : g({}),
    line(`M${d.x + 20} ${d.y + 50}Q${dcx} ${d.y + 120} ${d.x + d.w - 20} ${d.y + 50}`, RIM, 2.5),
    // The shear lab door, with a port onto its shutter (down once you are out).
    rect(ld.x, ld.y, ld.w, ld.h, SEAM),
    rect(ld.x + 16, ld.y + 16, ld.w - 32, ld.h - 16, STEEL_L),
    hazard(ld.x + 16, ld.y + 16, ld.w - 32, 26, 'advb-r-hz'),
    rect(ld.x + 50, ld.y + 90, ld.w - 100, 120, '#0c141c', { rx: 10 }),
    labDone ? line(range(6).map((i) => seg(ld.x + 56, ld.y + 100 + i * 18, ld.x + ld.w - 56, ld.y + 100 + i * 18)).join(''), '#7c8ea4', 6) : path(box(ld.x + 56, ld.y + 96, ld.w - 112, 24), '#7c8ea4'),
    rect(ld.x + ld.w - 52, ld.y + 260, 16, 60, SEAM, { rx: 6 }),
    line(`M${ld.x} ${ld.y}H${ld.x + ld.w}`, RIM, 2.5)
  );
}

// ---------------------------------------------------------------------------------------------------------
// Shear lab

const SHUTTER_BOTTOM: Readonly<Record<string, number>> = { open: 440, lowering: 560, low: 700, shut: 846 };

function lab(state: St): SVGGElement {
  const s = SHAPES.lab;
  const plate = objectState(state, LAB, 'plate');
  const core = objectState(state, LAB, 'core');
  const shutter = objectState(state, LAB, 'shutter');
  const p = s.plate;
  const c = s.core;
  const sh = s.shutter;
  const dw = s.doorway;
  const pressed = plate === 'pressed';
  const bottom = SHUTTER_BOTTOM[shutter] ?? 440;
  const ccx = c.x + c.w / 2;
  const clampUp = core !== 'clamped';
  const fx0 = sh.x + 20;
  const fx1 = sh.x + sh.w - 20;

  return g(
    { class: 'advb-lab' },
    defs(
      linear('advb-l-wall', [[0, '#121822'], [1, '#1f2834']]),
      radial('advb-l-core', [[0, '#bff0ff', 0.55], [1, '#bff0ff', 0]]),
      linear('advb-l-out', [[0, '#3b4a60'], [1, '#1a2230']]),
      linear('advb-l-floor', [[0, '#1b232e'], [1, '#0a0d13']])
    ),
    rect(0, 0, 1600, 900, 'url(#advb-l-wall)'),
    rect(0, 0, 1600, 70, '#0b0f15'),
    stripLight(560, 52, 220, true, 'advb-l-core'),
    panels(0, 70, 1140, 560, 190, 41, '#252f3c'),
    grating(630, 700, 300, 51, 'url(#advb-l-floor)'),
    rect(0, 624, 1600, 10, '#0a0d12'),
    // The shear chamber's ring on the back wall, behind the cradle (the bay's rig in small), and ceiling pipes.
    ellipse(ccx, c.y + 40, 195, 195, 'none', { stroke: '#1a212c', 'stroke-width': 50 }),
    ellipse(ccx, c.y + 40, 195, 195, 'none', { stroke: '#323e4e', 'stroke-width': 10, 'stroke-dasharray': '18 26' }),
    ellipse(ccx, c.y + 40, 221, 221, 'none', { stroke: EDGE, 'stroke-width': 1.5, opacity: 0.35 }),
    line('M0 96H1140M0 118H1140', '#1c2430', 12),
    line('M0 92H1140', '#3d4b5f', 2),
    path(range(6).map((i) => box(60 + i * 190, 86, 16, 40)).join(''), '#0e131a'),
    // Racks of instruments on the back wall.
    path(range(3).map((i) => box(90 + i * 150, 140, 110, 240)).join(''), STEEL_D, { stroke: SEAM, 'stroke-width': 3 }),
    path(range(12).map((i) => box(104 + (i % 3) * 150, 160 + Math.floor(i / 3) * 56, 82, 30)).join(''), '#151b24'),
    path(range(12).filter((i) => hash(i, 9) > 0.5).map((i) => box(110 + (i % 3) * 150, 168 + Math.floor(i / 3) * 56, 12, 8)).join(''), AMBER),
    // The plate: sunk under your weight (boot prints), or risen once you stepped off.
    path(poly([[p.x, p.y + p.h], [p.x + 40, p.y + 20], [p.x + p.w - 40, p.y + 20], [p.x + p.w, p.y + p.h]]), '#0a0d12'),
    g(
      { class: 'advb-plate', 'data-state': plate, transform: pressed ? 'translate(0 14)' : 'translate(0 0)' },
      path(poly([[p.x + 14, p.y + p.h - 12], [p.x + 50, p.y + 26], [p.x + p.w - 50, p.y + 26], [p.x + p.w - 14, p.y + p.h - 12]]), pressed ? '#3a4656' : '#56677d', { stroke: SEAM, 'stroke-width': 4 }),
      hazard(p.x + 70, p.y + 40, p.w - 140, 18, 'advb-l-hz'),
      line(`M${p.x + 50} ${p.y + 26}H${p.x + p.w - 50}`, RIM, 2.5),
      pressed ? path(`M${p.x + 120} ${p.y + 120}q-12 -40 6 -58q18 4 14 58ZM${p.x + 200} ${p.y + 120}q-4 -54 14 -58q18 18 6 58Z`, '#1b222c') : g({})
    ),
    pressed ? g({}) : path(poly([[p.x + 14, p.y + p.h - 12], [p.x + p.w - 14, p.y + p.h - 12], [p.x + p.w - 10, p.y + p.h + 2], [p.x + 10, p.y + p.h + 2]]), '#0a0d12'),
    // The core in its cradle; the clamp bar across it, or swung up; the cradle empty once you carry the core.
    ellipse(ccx, c.y + c.h + 4, 150, 16, SHADOW, { opacity: 0.5 }),
    path(`M${ccx - 90} ${c.y + c.h}L${ccx - 60} ${c.y + 190}H${ccx + 60}L${ccx + 90} ${c.y + c.h}Z`, STEEL_D, { stroke: SEAM, 'stroke-width': 4 }),
    path(`M${ccx - 110} ${c.y + 190}Q${ccx} ${c.y + 240} ${ccx + 110} ${c.y + 190}L${ccx + 96} ${c.y + 150}Q${ccx} ${c.y + 196} ${ccx - 96} ${c.y + 150}Z`, STEEL_L, { stroke: SEAM, 'stroke-width': 4 }),
    core === 'carried'
      ? g({ class: 'advb-core', 'data-state': core })
      : g(
          { class: 'advb-core', 'data-state': core },
          ellipse(ccx, c.y + 100, 130, 120, 'url(#advb-l-core)'),
          rect(ccx - 48, c.y + 40, 96, 140, '#8fa3b9', { rx: 20, stroke: SEAM, 'stroke-width': 4 }),
          line(seg(ccx - 48, c.y + 80, ccx + 48, c.y + 80) + seg(ccx - 48, c.y + 120, ccx + 48, c.y + 120), '#3b8ea6', 5),
          line(`M${ccx - 40} ${c.y + 46}V${c.y + 170}`, RIM, 2.5)
        ),
    clampUp
      ? line(`M${ccx + 96} ${c.y + 150}L${ccx + 70} ${c.y + 20}`, '#c9d2dc', 14, { class: 'advb-clamp', 'data-up': 1 })
      : line(`M${ccx + 96} ${c.y + 150}L${ccx - 96} ${c.y + 110}`, '#c9d2dc', 14, { class: 'advb-clamp', 'data-up': 0 }),
    // The doorway out to the ring, and the shutter coming down into it.
    rect(sh.x, sh.y, sh.w, dw.y + dw.h - sh.y, SEAM),
    rect(fx0, dw.y - 20, fx1 - fx0, dw.y + dw.h - dw.y + 14, 'url(#advb-l-out)'),
    // Beyond the doorway: the ring's lit corridor wall and floor.
    path(range(3).map((i) => box(fx0 + 30 + i * 100, dw.y + 10, 80, 230)).join(''), '#4a5d76', { opacity: 0.5 }),
    path(`M${fx0} ${dw.y + 300}H${fx1}V${dw.y + dw.h}H${fx0}Z`, '#1f2836'),
    line(`M${fx0} ${dw.y + 300}H${fx1}` + range(5).map((i) => seg(fx0 + 40 + i * 70, dw.y + 300, fx0 + 10 + i * 80, dw.y + dw.h)).join(''), '#5a6e88', 2, { opacity: 0.6 }),
    ellipse((fx0 + fx1) / 2, dw.y + 20, 160, 60, 'url(#advb-l-core)'),
    rect(sh.x, sh.y, sh.w, 140, STEEL_D, { stroke: SEAM, 'stroke-width': 4 }),
    hazard(sh.x + 20, sh.y + 104, sh.w - 40, 24, 'advb-l-hz2'),
    g(
      { class: 'advb-shutter', 'data-state': shutter },
      rect(fx0, sh.y + 130, fx1 - fx0, bottom - sh.y - 130, '#6e8199', { stroke: SEAM, 'stroke-width': 4 }),
      line(range(Math.max(1, Math.floor((bottom - sh.y - 130) / 34))).map((i) => seg(fx0, sh.y + 162 + i * 34, fx1, sh.y + 162 + i * 34)).join(''), '#3e4c5e', 5),
      rect(fx0 - 6, bottom - 18, fx1 - fx0 + 12, 22, '#2b3442', { stroke: SEAM, 'stroke-width': 3 })
    ),
    line(`M${sh.x} ${sh.y}H${sh.x + sh.w}`, RIM, 2.5)
  );
}

const SCENES: Readonly<Record<string, (state: St) => SVGGElement>> = { bay, duct, ring, lab };

export const stationArt: ArtProvider = {
  render(scene: Scene, state: St): SVGElement {
    // Chapters 2–13 live in one module each (art-bronze.ts … art-finale.ts), looked up here, not at import, so the
    // modules may load in any order.
    const draw = SCENES[scene.id] ?? BRONZE_ART[scene.id] ?? HARBOUR_ART[scene.id] ?? NOW_ART[scene.id] ?? NIGHT_ART[scene.id] ?? FOUNDING_ART[scene.id] ?? HARBOUR_LATE_ART[scene.id] ?? BRONZE_LATE_ART[scene.id] ?? TRAIL_ART[scene.id] ?? FAR_ART[scene.id] ?? LAYERS_ART[scene.id] ?? JOINT_ART[scene.id] ?? FINALE_ART[scene.id];
    return draw ? draw(state) : g({});
  }
};
