import type { AdventureState } from '@wp/adventure-engine';
import {
  BRASS,
  BRASS_DARK,
  BRASS_LIT,
  CARRIED_GLOW,
  DARK_WOOD,
  IRON,
  IRON_LIT,
  LAMP_GLOW,
  PAPER,
  RIM,
  SHADOW,
  VIGNETTE,
  boards,
  box,
  cloud,
  defs,
  ell,
  ellipse,
  g,
  has,
  hash,
  isSet,
  line,
  linear,
  masonry,
  path,
  r1,
  radial,
  range,
  rect,
  seg,
  smoke,
  stoneWall
} from './art';
import { NORTH_SHAPES } from './north';

/**
 * Chapters 14–17 of Adventure A, the beginning of the second season: the pass, the winter village, the ice road and the
 * dam of ice. The same paper diorama as the first season in a winter light: slate-blue sky, snow with blue shadows, warm
 * windows. What the player has done shows by shape: the top stone of each cairn (pointed, flat, none), the loads on
 * either bank, the wolf's four poses, the signs pressed in, the tripod's footing. Things you can use carry a warm rim.
 * No `<text>` and no randomness (scatter uses a hash). Ids start with `adva-n`.
 */

type S_ = Readonly<AdventureState>;
type Stop = Parameters<typeof linear>[1][number];
const S = NORTH_SHAPES;
export const SNOW = '#e4ebf1';
export const SNOW_LIT = '#f8fbfd';
export const SNOW_BLUE = '#a9bccd';
export const SNOW_DEEP = '#7d93a9';
export const ICE = '#a8cddb';
export const ICE_LIT = '#e2f4f8';
export const ICE_DEEP = '#4d7f97';
export const STONE_D = '#3c444f';
export const STONE = '#59626e';
export const STONE_L = '#8b95a1';
export const BLACK_LAKE = '#070b12';
export const SKY: readonly Stop[] = [[0, '#4d6078'], [0.55, '#8b9db1'], [1, '#d2dbe3']];
export const DUSK_SKY: readonly Stop[] = [[0, '#28344a'], [0.6, '#5a6b85'], [1, '#b3a7a6']];
export const WINDOW: readonly Stop[] = [[0, '#ffd28a', 0.6], [0.4, '#ffbe6c', 0.2], [1, '#ffbe6c', 0]];
export const DAY_LIGHT: readonly Stop[] = [[0, '#e8f2fa', 0.5], [1, '#e8f2fa', 0]];
const flag = (s: S_, f: string): number => s.flags[f] ?? 0;

/** A ragged ridge from x0 to x1 between two heights, closed at `base` (one path). */
export const ridge = (x0: number, x1: number, lo: number, hi: number, base: number, n: number, seed: number): string => {
  const pts = range(n + 1).map((i) => `${r1(x0 + ((x1 - x0) * i) / n)} ${r1(i % 2 === 0 ? lo - hash(i, seed) * 40 : hi + hash(i, seed + 1) * (lo - hi) * 0.5)}`);
  return `M${x0} ${base}L${pts.join('L')}L${x1} ${base}Z`;
};
/** Drifts: soft waves of snow (one path from edge to edge). */
export const drift = (y: number, amp: number, n: number, seed: number, bottom = 900): string =>
  `M-10 ${bottom}V${y}` + range(n).map((i) => `q${r1(1620 / n / 2)} ${r1((i % 2 === 0 ? -1 : 1) * amp * (0.5 + hash(i, seed)))} ${r1(1620 / n)} 0`).join('') + `V${bottom}Z`;
/** Snow in the air (one path). */
export const flakes = (count: number, seed: number, y1 = 880): string => range(count).map((i) => ell(hash(i, seed) * 1600, 20 + hash(i, seed + 1) * y1, 1.8 + hash(i, seed + 2) * 2.6, 1.8 + hash(i, seed + 2) * 2.6)).join('');
/** Fine wind lines over snow. */
export const windLines = (count: number, y0: number, y1: number, seed: number): string =>
  range(count).map((i) => { const x = hash(i, seed) * 1500; const y = y0 + hash(i, seed + 1) * (y1 - y0); return `M${r1(x)} ${r1(y)}q${r1(30 + hash(i, seed + 2) * 40)} ${r1(-6 + hash(i, seed + 3) * 12)} ${r1(70 + hash(i, seed + 4) * 90)} 0`; }).join('');
/** The guild's compass rose. */
export const rose = (cx: number, cy: number, r: number): string => range(8).map((i) => { const a = (i * Math.PI) / 4; const k = i % 2 === 0 ? 1 : 0.55; return `M${r1(cx)} ${r1(cy)}L${r1(cx + Math.sin(a - 0.3) * r * 0.24)} ${r1(cy - Math.cos(a - 0.3) * r * 0.24)}L${r1(cx + Math.sin(a) * r * k)} ${r1(cy - Math.cos(a) * r * k)}L${r1(cx + Math.sin(a + 0.3) * r * 0.24)} ${r1(cy - Math.cos(a + 0.3) * r * 0.24)}Z`; }).join('');
/** The first keepers' three signs, drawn as strokes round (x, y). */
export const keepersSign = (kind: 'wave' | 'tower' | 'key', x: number, y: number, k = 1): string =>
  kind === 'wave'
    ? [-14, 2, 18].map((dy) => `M${r1(x - 32 * k)} ${r1(y + dy * k)}q${r1(16 * k)} ${r1(-18 * k)} ${r1(32 * k)} 0t${r1(32 * k)} 0`).join('')
    : kind === 'tower'
      ? `M${r1(x - 20 * k)} ${r1(y + 32 * k)}V${r1(y - 18 * k)}H${r1(x - 26 * k)}V${r1(y - 34 * k)}M${r1(x + 20 * k)} ${r1(y + 32 * k)}V${r1(y - 18 * k)}H${r1(x + 26 * k)}V${r1(y - 34 * k)}M${r1(x - 9 * k)} ${r1(y - 34 * k)}V${r1(y - 18 * k)}H${r1(x + 9 * k)}V${r1(y - 34 * k)}M${r1(x - 28 * k)} ${r1(y + 32 * k)}H${r1(x + 28 * k)}`
      : ell(x, y - 18 * k, 14 * k, 14 * k) + `M${r1(x)} ${r1(y - 4 * k)}V${r1(y + 34 * k)}M${r1(x)} ${r1(y + 20 * k)}h${r1(16 * k)}M${r1(x)} ${r1(y + 34 * k)}h${r1(22 * k)}`;

export interface Folk {
  readonly coat: string;
  readonly trim: string;
  readonly hair: string;
  readonly hood?: boolean;
  readonly apron?: string;
  readonly shawl?: string;
}
/** A person of the valley, standing: `h` is the height, `foot` the ground. */
export function folk(x: number, foot: number, h: number, f: Folk, cls: string): SVGGElement {
  const k = h / 300;
  const X = (v: number): number => r1(x + v * k);
  const Y = (v: number): number => r1(foot - v * k);
  return g(
    { class: cls },
    ellipse(x, foot + 2, 78 * k, 10 * k, SHADOW, { opacity: 0.32 }),
    path(`M${X(-28)} ${Y(0)}h${r1(22 * k)}V${Y(60)}h${r1(-22 * k)}ZM${X(6)} ${Y(0)}h${r1(22 * k)}V${Y(60)}h${r1(-22 * k)}Z`, '#2a2624'),
    path(`M${X(-54)} ${Y(38)}Q${X(-46)} ${Y(150)} ${X(-34)} ${Y(222)}Q${X(0)} ${Y(240)} ${X(34)} ${Y(222)}Q${X(46)} ${Y(150)} ${X(54)} ${Y(38)}Q${X(0)} ${Y(26)} ${X(-54)} ${Y(38)}Z`, f.coat, { stroke: '#1c1a1b', 'stroke-width': 2 }),
    f.apron ? path(`M${X(-26)} ${Y(48)}L${X(-20)} ${Y(180)}H${X(20)}L${X(26)} ${Y(48)}Z`, f.apron) : g({}),
    line(`M${X(-34)} ${Y(208)}Q${X(-62)} ${Y(160)} ${X(-44)} ${Y(112)}M${X(34)} ${Y(208)}Q${X(62)} ${Y(160)} ${X(44)} ${Y(112)}`, f.coat, r1(24 * k)),
    path(ell(X(-43), Y(106), 10 * k, 11 * k) + ell(X(43), Y(106), 10 * k, 11 * k), '#d3ab8c'),
    f.shawl ? path(`M${X(-44)} ${Y(222)}Q${X(0)} ${Y(180)} ${X(44)} ${Y(222)}Q${X(30)} ${Y(250)} ${X(0)} ${Y(250)}T${X(-44)} ${Y(222)}ZM${X(-10)} ${Y(206)}L${X(4)} ${Y(140)}L${X(22)} ${Y(206)}Z`, f.shawl) : line(`M${X(-22)} ${Y(228)}Q${X(0)} ${Y(214)} ${X(22)} ${Y(228)}`, f.trim, r1(12 * k)),
    ellipse(x, Y(262), 25 * k, 30 * k, '#d9b596'),
    path(f.hood ? `M${X(-34)} ${Y(226)}Q${X(-46)} ${Y(306)} ${X(0)} ${Y(308)}T${X(34)} ${Y(226)}Q${X(26)} ${Y(284)} ${X(0)} ${Y(286)}T${X(-34)} ${Y(226)}Z` : `M${X(-27)} ${Y(258)}Q${X(-32)} ${Y(300)} ${X(0)} ${Y(300)}T${X(27)} ${Y(258)}Q${X(18)} ${Y(282)} ${X(0)} ${Y(282)}T${X(-27)} ${Y(258)}Z`, f.hair),
    path(ell(X(-9), Y(260), 2.6 * k, 3.2 * k) + ell(X(9), Y(260), 2.6 * k, 3.2 * k), '#1c1a1b'),
    line(`M${X(38)} ${Y(216)}Q${X(58)} ${Y(160)} ${X(54)} ${Y(44)}`, RIM, 2, { opacity: 0.6 })
  );
}
export const ASSESSOR: Folk = { coat: '#33476b', trim: '#b9a05c', hair: '#4a3626' };
export const BELL_KEEPER: Folk = { coat: '#4c3a48', trim: '#7d5a5a', hair: '#d8d5d0', shawl: '#8a5b4e' };
export const INNKEEPER: Folk = { coat: '#6a5640', trim: '#c9b58d', hair: '#8d7a64', apron: '#cfc5b2' };
export const SMITH: Folk = { coat: '#4a4442', trim: '#8a5a3a', hair: '#6d3a24', apron: '#3a2a22' };
/** You: the apprentice in a long grey hooded coat, seen from behind (no face, no gender). */
export function apprentice(x: number, foot: number, h: number): SVGGElement {
  const k = h / 300;
  const X = (v: number): number => r1(x + v * k);
  const Y = (v: number): number => r1(foot - v * k);
  return g(
    { class: 'adva-n-you' },
    ellipse(x, foot + 2, 70 * k, 9 * k, SHADOW, { opacity: 0.3 }),
    path(`M${X(-24)} ${Y(0)}h${r1(20 * k)}V${Y(50)}h${r1(-20 * k)}ZM${X(5)} ${Y(0)}h${r1(20 * k)}V${Y(50)}h${r1(-20 * k)}Z`, '#26282e'),
    path(`M${X(-50)} ${Y(34)}Q${X(-44)} ${Y(170)} ${X(-30)} ${Y(226)}Q${X(-34)} ${Y(302)} ${X(0)} ${Y(304)}T${X(30)} ${Y(226)}Q${X(44)} ${Y(170)} ${X(50)} ${Y(34)}Z`, '#5b6472', { stroke: '#23262d', 'stroke-width': 2 }),
    line(`M${X(0)} ${Y(214)}V${Y(40)}M${X(-28)} ${Y(222)}Q${X(0)} ${Y(200)} ${X(28)} ${Y(222)}`, '#3d4450', 3),
    path(`M${X(-26)} ${Y(190)}h${r1(52 * k)}v${r1(62 * k)}h${r1(-52 * k)}Z`, '#7a5a3c', { stroke: '#3a2a1e', 'stroke-width': 2 }),
    line(`M${X(31)} ${Y(290)}Q${X(40)} ${Y(170)} ${X(48)} ${Y(40)}`, RIM, 2, { opacity: 0.55 })
  );
}

/** A house under snow: wall, roof with a thick white cap, lit windows. */
export function snowHouse(x: number, w: number, eave: number, base: number, peak: number, wall: string, seed: number, windows: readonly (readonly [number, number])[], chimney: number): SVGGElement {
  const b = boards(x, eave, w, base - eave, 26, seed, false);
  const cx = x + w / 2;
  return g(
    {},
    path(box(chimney, peak - 6, 34, 90), '#4a4648'),
    path(smoke(chimney + 17, peak - 30, seed + 5, 6), '#d9dfe6', { opacity: 0.35 }),
    path(`M${x} ${base}V${eave}L${cx} ${peak + 24}L${x + w} ${eave}V${base}Z`, wall, { stroke: '#241f1f', 'stroke-width': 3 }),
    line(b.seams, '#2b2422', 2, { opacity: 0.6 }),
    path(`M${x - 30} ${eave + 14}L${cx} ${peak}L${x + w + 30} ${eave + 14}Q${x + w + 34} ${eave - 16} ${x + w + 4} ${eave - 26}L${cx} ${peak - 36}L${x - 4} ${eave - 26}Q${x - 34} ${eave - 16} ${x - 30} ${eave + 14}Z`, SNOW),
    line(`M${x - 28} ${eave + 14}L${cx} ${peak + 2}L${x + w + 28} ${eave + 14}`, SNOW_BLUE, 5),
    path(range(Math.floor(w / 34)).map((i) => `M${r1(x + 8 + i * 34)} ${eave + 6}l5 ${r1(16 + hash(i, seed + 7) * 26)}l5 ${r1(-16 - hash(i, seed + 7) * 26)}Z`).join(''), ICE_LIT, { opacity: 0.8 }),
    path(windows.map(([wx, wy]) => ell(wx + 23, wy + 28, 80, 66)).join(''), 'url(#adva-n-win)'),
    path(windows.map(([wx, wy]) => box(wx, wy, 46, 56)).join(''), '#f4bd68', { stroke: DARK_WOOD, 'stroke-width': 6 }),
    line(windows.map(([wx, wy]) => seg(wx + 23, wy, wx + 23, wy + 56) + seg(wx, wy + 28, wx + 46, wy + 28)).join(''), DARK_WOOD, 3.5),
    path(windows.map(([wx, wy]) => `M${wx - 6} ${wy + 60}q29 -16 58 0Z`).join(''), SNOW_LIT)
  );
}
/** A plank door in its frame; `rim` marks it as usable. */
export function plankDoor(x: number, y: number, w: number, h: number, wood: string, seed: number): SVGGElement {
  const b = boards(x + 12, y + 12, w - 24, h - 12, 30, seed, true);
  return g(
    {},
    path(box(x, y, w, h), '#241c18'),
    path(box(x + 12, y + 12, w - 24, h - 12), wood),
    line(b.seams, '#241c18', 3),
    line(b.grain, '#241c18', 1, { opacity: 0.4 }),
    line(seg(x + 14, y + h * 0.24, x + w - 14, y + h * 0.24) + seg(x + 14, y + h * 0.76, x + w - 14, y + h * 0.76), IRON, 9),
    path(ell(x + w - 34, y + h * 0.52, 9, 9), BRASS),
    line(`M${x} ${y + h}V${y}H${x + w}`, RIM, 2.5, { opacity: 0.85 })
  );
}
/** A room: walls, floor boards, a beam ceiling and a corner of light. */
export function room(id: string, wall: string, floor: string, seed: number, stone = false): SVGElement[] {
  const w = boards(0, 90, 1600, 640, stone ? 60 : 54, seed, true);
  const f = boards(0, 730, 1600, 170, 34, seed + 1, false);
  return [
    defs(radial(`${id}-lamp`, LAMP_GLOW), radial(`${id}-vig`, VIGNETTE), radial('adva-n-win', WINDOW), radial(`${id}-day`, DAY_LIGHT)),
    stone ? stoneWall(0, 60, 1600, 680, 54, 96, seed, wall) : g({}, rect(0, 60, 1600, 680, wall), line(w.seams, '#1d1613', 3), line(w.grain, '#1d1613', 1, { opacity: 0.35 })),
    rect(0, 0, 1600, 70, '#1f1814'),
    path(range(6).map((i) => box(40 + i * 290, 0, 54, 104)).join(''), '#33261d', { stroke: '#17110e', 'stroke-width': 3 }),
    rect(0, 730, 1600, 170, floor),
    line(f.seams, '#17110e', 3),
    line(f.grain, '#17110e', 1, { opacity: 0.4 }),
    rect(0, 722, 1600, 12, '#17110e')
  ];
}
export const vignette = (id: string): SVGElement => rect(0, 0, 1600, 900, `url(#${id}-vig)`);
/** A pot of embers. */
export const emberPot = (x: number, base: number, k: number): SVGGElement =>
  g({}, ellipse(x, base - 58 * k, 110 * k, 90 * k, 'url(#adva-n-ember)'), path(`M${r1(x - 40 * k)} ${r1(base - 56 * k)}Q${r1(x - 54 * k)} ${r1(base)} ${r1(x - 24 * k)} ${base}H${r1(x + 24 * k)}Q${r1(x + 54 * k)} ${r1(base)} ${r1(x + 40 * k)} ${r1(base - 56 * k)}Z`, '#8a4f36', { stroke: '#3b2018', 'stroke-width': 3 }), ellipse(x, base - 56 * k, 40 * k, 12 * k, '#ff9a3c', { stroke: '#3b2018', 'stroke-width': 3 }), path(ell(x - 14 * k, base - 58 * k, 8 * k, 5 * k) + ell(x + 12 * k, base - 54 * k, 9 * k, 5 * k), '#ffe08a'));
export const EMBER: readonly Stop[] = [[0, '#ffb35c', 0.55], [1, '#ffb35c', 0]];
/** A bundle of pitch sticks; a bundle of candles. */
const pitchBundle = (x: number, base: number, k: number): SVGGElement => g({}, path(range(5).map((i) => box(x - 50 * k + i * 21 * k, base - (64 + (i % 2) * 8) * k, 15 * k, (64 + (i % 2) * 8) * k)).join(''), '#6b4a2e', { stroke: '#2a1c12', 'stroke-width': 2 }), path(range(5).map((i) => ell(x - 42.5 * k + i * 21 * k, base - (66 + (i % 2) * 8) * k, 11 * k, 13 * k)).join(''), '#16110e'), line(seg(x - 52 * k, base - 24 * k, x + 52 * k, base - 24 * k), '#c0a070', 7 * k));
const candleBundle = (x: number, base: number, k: number): SVGGElement => g({}, path(range(5).map((i) => box(x - 48 * k + i * 20 * k, base - (58 + (i % 3) * 6) * k, 16 * k, (58 + (i % 3) * 6) * k)).join(''), '#efe0ae', { stroke: '#8d7a45', 'stroke-width': 2 }), line(range(5).map((i) => seg(x - 40 * k + i * 20 * k, base - (58 + (i % 3) * 6) * k, x - 38 * k + i * 20 * k, base - (70 + (i % 3) * 6) * k)).join(''), '#3a3228', 3), line(seg(x - 50 * k, base - 24 * k, x + 50 * k, base - 24 * k), '#8a3a34', 6 * k));

// ---------------------------------------------------------------------------------------------------------
// Chapter 14

/** The cairns of the carved rule: pointed top to the rock, flat to the pine, none with the wind. */
export function carvedRule(x: number, y: number): string {
  const stack = (cx: number, by: number): string => ell(cx, by, 30, 10) + ell(cx, by - 18, 23, 9) + ell(cx, by - 34, 17, 8);
  const rows = [0, 1, 2].map((i) => y + 78 + i * 94);
  return (
    rows.map((by) => stack(x + 80, by) + seg(x + 130, by - 20, x + 220, by - 20) + `M${x + 206} ${by - 30}l16 10l-16 10`).join('') +
    `M${x + 64} ${rows[0]! - 44}L${x + 80} ${rows[0]! - 74}L${x + 96} ${rows[0]! - 44}Z` +
    box(x + 58, rows[1]! - 54, 44, 9) +
    `M${x + 246} ${rows[0]! + 6}l10 -52l26 -16l30 14l14 54Z` +
    `M${x + 286} ${rows[1]! - 62}l-26 30h12l-20 28h68l-20 -28h12ZM${x + 286} ${rows[1]! - 4}v14` +
    range(3).map((i) => `M${x + 244} ${rows[2]! - 38 + i * 18}q22 -14 44 0t44 0`).join('')
  );
}

function wayHut(state: S_): SVGGElement {
  const s = S['way-hut'];
  const framesHere = !has(state, 'frames');
  const strapsHere = !has(state, 'straps');
  const ch = s.chest;
  const L = s.letter;
  return g(
    { class: 'adva-way-hut' },
    ...room('adva-nh', '#4f535b', '#4a3a2c', 9500, true),
    // A small window, snow against the glass.
    rect(620, 170, 200, 170, '#241c18'),
    rect(634, 184, 172, 142, '#b9cbd9'),
    path('M634 326V270Q690 236 740 268T806 250V326Z', SNOW_LIT),
    line('M720 184V326M634 255H806', '#241c18', 9),
    ellipse(720, 420, 420, 320, 'url(#adva-nh-day)'),
    // The carved wall.
    path(box(s.wall.x, s.wall.y, s.wall.w, s.wall.h), '#646a73', { stroke: STONE_D, 'stroke-width': 5 }),
    line(carvedRule(s.wall.x + 10, s.wall.y - 4), '#20242b', 7),
    line(carvedRule(s.wall.x + 10, s.wall.y - 4), '#a9b2bd', 2, { transform: 'translate(3 3)', opacity: 0.8 }),
    line(`M${s.wall.x} ${s.wall.y + s.wall.h}V${s.wall.y}H${s.wall.x + s.wall.w}`, RIM, 2.5, { opacity: 0.8 }),
    // The ash frames on their nail.
    path(ell(1100, 196, 7, 7), IRON_LIT),
    framesHere
      ? g({ class: 'adva-n-frames' }, line(ell(1062, 312, 40, 112) + ell(1140, 312, 40, 112), '#c8a878', 11), line(range(5).map((i) => seg(1030 + Math.abs(2 - i) * 6, 238 + i * 36, 1094 - Math.abs(2 - i) * 6, 252 + i * 36) + seg(1108 + Math.abs(2 - i) * 6, 252 + i * 36, 1172 - Math.abs(2 - i) * 6, 238 + i * 36)).join(''), '#8a7250', 3), line(ell(1062, 312, 46, 118), RIM, 2, { opacity: 0.7 }))
      : g({}),
    // The cold stove.
    path(box(860, 380, 34, 220) + box(812, 560, 130, 150), '#26282c', { stroke: '#121315', 'stroke-width': 4 }),
    path(box(838, 610, 78, 50), '#0c0d0f', { stroke: IRON_LIT, 'stroke-width': 3 }),
    // The table with the letter.
    path('M560 610H900L930 648H530Z', '#6b4e36', { stroke: '#2a1d14', 'stroke-width': 4 }),
    path(box(556, 648, 24, 160) + box(880, 648, 24, 160), '#3e2c1f'),
    path(`M${L.x + 30} ${L.y + 104}L${L.x + 60} ${L.y + 70}H${L.x + 200}L${L.x + 190} ${L.y + 112}Z`, PAPER, { stroke: '#8d8064', 'stroke-width': 2 }),
    line(range(3).map((i) => seg(L.x + 74, L.y + 80 + i * 9, L.x + 160 - i * 14, L.y + 81 + i * 9)).join(''), '#5a5242', 2),
    ellipse(L.x + 174, L.y + 98, 14, 9, '#8a2a24'),
    path(rose(L.x + 174, L.y + 98, 9), '#e08a7a'),
    line(`M${L.x + 30} ${L.y + 104}L${L.x + 60} ${L.y + 70}H${L.x + 200}`, RIM, 2.5),
    // The chest, open; the straps on the blanket until taken.
    ellipse(ch.x + 150, ch.y + 182, 170, 12, SHADOW, { opacity: 0.45 }),
    path(`M${ch.x} ${ch.y + 60}L${ch.x + 16} ${ch.y - 6}H${ch.x + 284}L${ch.x + 300} ${ch.y + 60}Z`, '#5a3f2a', { stroke: '#241811', 'stroke-width': 4 }),
    path(box(ch.x, ch.y + 60, 300, 120), '#74532f', { stroke: '#241811', 'stroke-width': 4 }),
    path(`M${ch.x + 14} ${ch.y + 62}Q${ch.x + 90} ${ch.y + 26} ${ch.x + 170} ${ch.y + 50}T${ch.x + 286} ${ch.y + 62}Z`, '#7b8794'),
    strapsHere ? g({ class: 'adva-n-straps' }, line(`M${ch.x + 60} ${ch.y + 48}q40 -30 80 0t80 -6M${ch.x + 74} ${ch.y + 56}q50 -18 90 -4t70 -8`, '#4a2c18', 11), path(box(ch.x + 134, ch.y + 34, 16, 14) + box(ch.x + 206, ch.y + 30, 16, 14), BRASS)) : g({}),
    line(seg(ch.x + 40, ch.y + 60, ch.x + 40, ch.y + 180) + seg(ch.x + 260, ch.y + 60, ch.x + 260, ch.y + 180), IRON, 10),
    line(`M${ch.x} ${ch.y + 60}H${ch.x + 300}`, RIM, 2.5),
    plankDoor(s.door.x, s.door.y, s.door.w, s.door.h, '#5d4632', 9510),
    // Snow blown in under the door.
    path('M1270 800Q1330 752 1400 768T1560 760L1600 800V850H1250Z', SNOW),
    path('M1270 800Q1330 752 1400 768T1560 760', 'none', { stroke: SNOW_LIT, 'stroke-width': 4 }),
    vignette('adva-nh')
  );
}

function snowfield(state: S_): SVGGElement {
  const s = S.snowfield;
  const n = flag(state, 'cairn');
  const cx = s.cairn.x + 140;
  const stone = (y: number, rx: number, ry: number, fill: string, dx = 0): SVGElement => ellipse(cx + dx, y, rx, ry, fill, { stroke: '#2a313a', 'stroke-width': 3 });
  return g(
    { class: 'adva-snowfield' },
    defs(linear('adva-nf-sky', [[0, '#9fb0c0'], [1, '#e9eff4']]), linear('adva-nf-snow', [[0, SNOW_LIT], [1, '#c3d1de']]), radial('adva-nf-vig', VIGNETTE)),
    rect(0, 0, 1600, 900, 'url(#adva-nf-sky)'),
    // The gap between two peaks, a lighter sky in it.
    path('M330 470L560 130L640 180L720 90L772 240L800 262L834 232L900 70L980 170L1060 120L1300 470Z', '#8495a8'),
    path('M560 130L640 180L720 90L740 150L690 200L650 230L600 210L540 260ZM900 70L980 170L1060 120L1100 190L1030 220L960 240L890 180Z', SNOW_LIT),
    path('M740 300L772 240L800 262L834 232L870 300Q800 330 740 300Z', '#f6fafc'),
    line('M720 90L772 240L800 262L834 232L900 70', RIM, 3, { opacity: 0.8 }),
    path(drift(440, 40, 6, 9521), '#cfdae4'),
    // The lone pine.
    line('M196 508Q188 400 214 300Q232 240 206 190', '#4a3a30', 18),
    path('M206 160Q150 210 120 214Q160 230 190 226Q130 280 100 286Q160 304 206 288Q140 350 104 362Q180 380 232 344Q290 350 304 330Q262 320 246 286Q290 280 296 262Q250 256 236 222Q270 214 268 200Q232 196 206 160Z', '#3c5148', { stroke: '#22302a', 'stroke-width': 3 }),
    path('M206 160Q176 196 140 212Q180 208 208 196Q240 206 268 200Q232 196 206 160ZM110 284Q160 270 206 262Q250 268 296 262Q250 250 206 240Q160 256 110 284ZM116 356Q180 344 226 324Q270 336 302 328Q260 310 220 306Q160 330 116 356Z', SNOW_LIT),
    // The black rock.
    path('M1296 486L1316 350L1372 252L1424 226L1480 290L1520 372L1552 486Z', '#20262f', { stroke: '#12161c', 'stroke-width': 4 }),
    line('M1372 252L1390 350L1360 486M1424 226L1440 330L1476 420L1470 486M1480 290L1500 400', '#46505d', 4),
    line('M1296 486L1316 350L1372 252L1424 226', RIM, 3, { opacity: 0.7 }),
    path(drift(500, 46, 5, 9523), '#dbe4ec'),
    path(drift(600, 50, 4, 9525), 'url(#adva-nf-snow)'),
    line(windLines(26, 520, 880, 9527), SNOW_BLUE, 3, { opacity: 0.7 }),
    // The streamer: straight out in the wind, towards the gap.
    line(seg(446, 690, 446, 340), '#4e3b2c', 12),
    path('M450 346L560 306L640 296L600 318L648 330L562 338L450 382Z', '#b03a32', { stroke: '#5a1a16', 'stroke-width': 3, class: 'adva-n-streamer' }),
    line('M452 364Q520 330 600 318', '#e08a7a', 3),
    path('M392 700Q446 660 500 700Z', SNOW_LIT),
    // The cairn; its top stone tells the way on.
    ellipse(cx, 716, 170, 22, SNOW_DEEP, { opacity: 0.5 }),
    stone(690, 128, 36, STONE),
    stone(636, 108, 32, STONE_L, -8),
    stone(586, 88, 28, STONE, 6),
    stone(542, 70, 24, STONE_L, -4),
    stone(506, 54, 19, STONE),
    g(
      { class: 'adva-n-top', 'data-top': n === 0 ? 'pointed' : n === 1 ? 'flat' : 'none' },
      n === 0 ? path(`M${cx - 38} 492L${cx - 4} 408L${cx + 34} 492Z`, '#737f8d', { stroke: '#2a313a', 'stroke-width': 4 }) : n === 1 ? path(`M${cx - 74} 478L${cx + 70} 470L${cx + 78} 488L${cx - 70} 496Z`, '#737f8d', { stroke: '#2a313a', 'stroke-width': 4 }) : ellipse(cx, 492, 30, 8, '#2a313a'),
      n === 0 ? line(`M${cx - 38} 492L${cx - 4} 408`, RIM, 3) : n === 1 ? line(`M${cx - 74} 478L${cx + 70} 470`, RIM, 3) : g({})
    ),
    path(`M${cx - 150} 712Q${cx - 60} 676 ${cx + 20} 700T${cx + 160} 710L${cx + 150} 730H${cx - 150}Z`, SNOW_LIT),
    // Your tracks back to the hut.
    path(range(9).map((i) => ell(80 + i * 46, 850 - i * 13 + (i % 2) * 18, 24 - i, 8 - i * 0.4)).join(''), SNOW_DEEP, { opacity: 0.75 }),
    path(flakes(90, 9529), '#ffffff', { opacity: 0.9 }),
    rect(0, 0, 1600, 900, 'url(#adva-nf-vig)', { opacity: 0.35 })
  );
}

function overlook(): SVGGElement {
  const roofs = range(16).map((i) => [(i % 8 < 4 ? 440 : 680) + (i % 8) * 60 + hash(i, 9531) * 20, 520 + Math.floor(i / 8) * 46 + hash(i, 9532) * 14, 18 + hash(i, 9533) * 10] as const);
  const d = S.overlook.dam;
  return g(
    { class: 'adva-overlook' },
    defs(linear('adva-no-sky', DUSK_SKY), linear('adva-no-dam', [[0, ICE_LIT], [1, ICE]]), linear('adva-no-river', [[0, ICE], [1, ICE_LIT]]), radial('adva-no-lamp', WINDOW), radial('adva-no-vig', VIGNETTE)),
    rect(0, 0, 1600, 900, 'url(#adva-no-sky)'),
    path(cloud(120, 90, 420, 9534) + cloud(1050, 70, 460, 9535), '#6d7c93', { opacity: 0.8 }),
    path(ridge(-20, 1620, 240, 40, 560, 12, 9536), '#6f8097'),
    path(ridge(-20, 1620, 300, 130, 560, 9, 9538), '#8ea0b5'),
    // The black water behind the dam, and the dam across the valley's head.
    path(`M${d.x - 10} ${d.y + 66}Q${d.x + 240} ${d.y + 40} ${d.x + d.w + 10} ${d.y + 66}V${d.y + 100}H${d.x - 10}Z`, BLACK_LAKE),
    path(`M${d.x} ${d.y + 84}H${d.x + d.w}L${d.x + d.w - 50} ${d.y + 226}H${d.x + 50}Z`, 'url(#adva-no-dam)', { stroke: ICE_DEEP, 'stroke-width': 3 }),
    line(range(5).map((i) => seg(d.x + 8 + i * 9, d.y + 110 + i * 24, d.x + d.w - 8 - i * 9, d.y + 110 + i * 24)).join('') + range(12).map((i) => seg(d.x + 40 + i * 36, d.y + 86 + (i % 2) * 24, d.x + 42 + i * 35, d.y + 110 + (i % 2) * 24)).join(''), STONE, 4, { opacity: 0.8 }),
    line(`M${d.x} ${d.y + 84}H${d.x + d.w}`, RIM, 3),
    // The valley's sides and floor.
    path('M-10 260L240 330L450 250L560 150L622 324L450 470L380 660L-10 900Z', '#9db0c3'),
    path('M1610 240L1330 330L1150 250L1040 150L984 324L1150 470L1220 660L1610 900Z', '#aebfcf'),
    path('M-10 260L240 330L300 366L160 380L40 340L-10 350ZM1610 240L1330 330L1280 356L1420 380L1610 330Z', SNOW_LIT),
    path('M440 460L600 320H1010L1150 460L1240 900H300Z', '#d7e1ea'),
    path('M770 322Q740 380 800 430T780 540T860 640T780 900H1010Q950 740 940 640T880 540T880 430T830 322Z', 'url(#adva-no-river)', { stroke: ICE_DEEP, 'stroke-width': 2 }),
    // Thirty roofs, smoke over them, lit windows.
    path(roofs.map(([x, y, r]) => box(x - r * 0.8, y, r * 1.6, r)).join(''), '#463b3c'),
    path(roofs.map(([x, y, r]) => `M${r1(x - r * 1.2)} ${r1(y + 3)}L${r1(x)} ${r1(y - r)}L${r1(x + r * 1.2)} ${r1(y + 3)}Z`).join(''), SNOW_LIT, { stroke: SNOW_DEEP, 'stroke-width': 2 }),
    path(roofs.map(([x, y]) => ell(x, y + 9, 16, 14)).join(''), 'url(#adva-no-lamp)'),
    path(roofs.map(([x, y]) => box(x - 4, y + 6, 8, 8)).join(''), '#ffcf7d'),
    path(range(6).map((i) => smoke(490 + i * 90, 470 + (i % 2) * 20, 9540 + i, 4)).join(''), '#e6ebf0', { opacity: 0.3 }),
    // The bell house and the toll house with its flag.
    path(box(690, 470, 34, 90) + 'M682 472L707 422L732 472Z', '#3a3236'),
    path('M682 472L707 422L732 472L707 454Z', SNOW_LIT),
    line(seg(1000, 500, 1000, 430), '#3a3236', 4),
    path('M1002 432h34l-8 10l8 10h-34Z', '#33476b'),
    // The ledge you stand on, the box, the track down.
    path('M-10 790Q300 720 620 760T1190 700T1610 640V900H-10Z', SNOW),
    path('M-10 790Q300 720 620 760T1190 700T1610 640', 'none', { stroke: SNOW_LIT, 'stroke-width': 7 }),
    path('M1330 900Q1360 780 1300 720Q1240 660 1290 600Q1330 560 1270 520L1300 516Q1390 566 1350 616Q1310 660 1390 720Q1480 790 1500 900Z', '#b9c8d6'),
    line('M1330 900Q1360 780 1300 720Q1240 660 1290 600Q1330 560 1270 520', RIM, 3, { opacity: 0.8 }),
    path(range(8).map((i) => ell(1420 - i * 9 + (i % 2) * 22, 870 - i * 36, 11 - i * 0.8, 5 - i * 0.3)).join(''), SNOW_DEEP),
    path(box(1150, 690, 90, 60), '#6b4e36', { stroke: '#2a1d14', 'stroke-width': 3 }),
    path('M1144 692Q1195 664 1246 692Z', SNOW_LIT),
    apprentice(330, 868, 250),
    rect(0, 0, 1600, 900, 'url(#adva-no-vig)', { opacity: 0.6 })
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 15

function mootSquare(state: S_): SVGGElement {
  const s = S['moot-square'];
  const b = s.board;
  const gt = s['ice-gate'];
  const gb = boards(gt.x + 14, gt.y + 30, gt.w - 14, gt.h - 40, 36, 9551, true);
  return g(
    { class: 'adva-moot-square' },
    defs(linear('adva-ns-sky', SKY), linear('adva-ns-ground', [[0, '#d5dfe8'], [1, '#aebfcf']]), radial('adva-n-win', WINDOW), radial('adva-n-ember', EMBER), radial('adva-ns-vig', VIGNETTE)),
    rect(0, 0, 1600, 900, 'url(#adva-ns-sky)'),
    path(cloud(260, 60, 420, 9552) + cloud(980, 90, 380, 9553), '#b7c4d1', { opacity: 0.8 }),
    path(ridge(-20, 1620, 330, 120, 640, 11, 9554), '#9aabbe'),
    // The white wall at the valley's head, over the roofs.
    path('M900 250H1290L1268 330H922Z', ICE_LIT, { stroke: ICE_DEEP, 'stroke-width': 2 }),
    line('M906 276H1284M912 302H1278', STONE, 3, { opacity: 0.6 }),
    snowHouse(20, 330, 320, 742, 190, '#6d4c3a', 9560, [[250, 420]], 250),
    snowHouse(352, 250, 350, 726, 240, '#5d6672', 9562, [[376, 300]], 540),
    // The toll house's flag with the rose.
    line(seg(566, 350, 566, 236), '#3a3236', 6),
    path('M569 240h96l-16 27l16 27h-96Z', '#33476b', { stroke: '#1a2438', 'stroke-width': 2 }),
    path(rose(606, 267, 20), '#d9c27a'),
    plankDoor(s['inn-door'].x + 60, 440, 130, 302, '#7a5634', 9564),
    plankDoor(s['toll-door'].x + 40, 440, 120, 286, '#46587a', 9566),
    // The bell house: tall, narrow, its bell under a white cap.
    path(box(1226, 210, 178, 520), '#5b5048', { stroke: '#241f1f', 'stroke-width': 3 }),
    line(masonry(1226, 210, 178, 520, 34, 58, 9568), '#332c28', 2),
    path('M1206 214L1315 90L1424 214Z', SNOW, { stroke: SNOW_BLUE, 'stroke-width': 4 }),
    path('M1262 330V262Q1315 216 1368 262V330Z', '#14100f'),
    path('M1288 320Q1290 268 1315 262Q1340 268 1342 320Z', '#8a7440', { stroke: '#3a2f18', 'stroke-width': 3 }),
    plankDoor(s['bell-door'].x + 14, 470, 122, 260, '#5a4232', 9570),
    // Ground: trodden snow.
    path(drift(722, 14, 7, 9571), 'url(#adva-ns-ground)'),
    line(windLines(22, 760, 890, 9573), SNOW_LIT, 4),
    path(range(20).map((i) => ell(560 + hash(i, 9575) * 700, 770 + hash(i, 9576) * 110, 12, 5)).join(''), SNOW_DEEP, { opacity: 0.6 }),
    // The board with the charter behind glass.
    path(box(b.x + 20, b.y + 40, 16, 380) + box(b.x + b.w - 36, b.y + 40, 16, 380), '#4f3f30'),
    path(`M${b.x - 14} ${b.y + 34}L${b.x + 130} ${b.y - 26}L${b.x + b.w + 14} ${b.y + 34}Z`, SNOW, { stroke: SNOW_BLUE, 'stroke-width': 3 }),
    path(box(b.x, b.y + 34, b.w, 220), '#6d563f', { stroke: '#2c2119', 'stroke-width': 5 }),
    path(box(b.x + 40, b.y + 62, 180, 160), '#d9c79c', { stroke: BRASS, 'stroke-width': 6 }),
    line(range(5).map((i) => seg(b.x + 62, b.y + 88 + i * 20, b.x + 198 - (i % 2) * 30, b.y + 88 + i * 20)).join(''), '#6a5a3c', 3),
    ellipse(b.x + 178, b.y + 200, 15, 15, '#8a2a24'),
    line(`M${b.x + 52} ${b.y + 150}L${b.x + 110} ${b.y + 72}M${b.x + 70} ${b.y + 166}L${b.x + 150} ${b.y + 74}`, '#ffffff', 4, { opacity: 0.35 }),
    line(`M${b.x} ${b.y + 254}V${b.y + 34}H${b.x + b.w}`, RIM, 2.5),
    // The smithy's open roof, the fire, the smith and the sled with what it carries.
    path(box(950, 420, 16, 380) + box(1186, 420, 16, 380), '#4a3626'),
    path('M930 428L1076 366L1222 428V444H930Z', SNOW, { stroke: SNOW_BLUE, 'stroke-width': 3 }),
    ellipse(1160, 640, 150, 120, 'url(#adva-n-ember)'),
    path(box(1126, 660, 74, 120), '#3b3f46', { stroke: '#17191c', 'stroke-width': 3 }),
    path('M1132 660Q1140 626 1154 640Q1160 600 1174 636Q1190 620 1194 660Z', '#ff9a3c'),
    folk(1060, 806, 330, SMITH, 'adva-n-smith'),
    g(
      { class: 'adva-n-sled', 'data-pitch': flag(state, 'pitch-loaded'), 'data-candles': flag(state, 'candles-loaded') },
      line('M1216 866H1420Q1452 866 1456 834M1250 866V828M1390 866V828', '#4a3322', 10),
      path(box(1222, 812, 210, 20), '#8a6440', { stroke: '#2f2015', 'stroke-width': 3 }),
      isSet(state, 'pitch-loaded') ? pitchBundle(1278, 812, 0.8) : g({}),
      isSet(state, 'candles-loaded') ? candleBundle(1376, 812, 0.8) : g({})
    ),
    // The gate to the ice road.
    path(box(gt.x, gt.y, 26, gt.h + 10) + box(gt.x + gt.w - 14, gt.y, 26, gt.h + 10) + box(gt.x - 10, gt.y - 14, gt.w + 30, 30), '#3e2e22'),
    path(box(gt.x + 14, gt.y + 30, gt.w - 14, gt.h - 40), '#6a4d34', { stroke: '#241a12', 'stroke-width': 4 }),
    line(gb.seams, '#241a12', 4),
    line(`M${gt.x + 16} ${gt.y + gt.h - 40}L${gt.x + gt.w - 4} ${gt.y + 60}`, '#4a3423', 20),
    path(box(gt.x + 26, gt.y + 210, 44, 56), IRON, { stroke: IRON_LIT, 'stroke-width': 3 }),
    path(ell(gt.x + 48, gt.y + 230, 6, 6) + box(gt.x + 45, gt.y + 232, 6, 18), BRASS_LIT),
    path(`M${gt.x - 14} ${gt.y - 12}Q${gt.x + 85} ${gt.y - 48} ${gt.x + gt.w + 20} ${gt.y - 12}Z`, SNOW_LIT),
    line(`M${gt.x} ${gt.y + gt.h}V${gt.y}`, RIM, 2.5),
    path(flakes(40, 9577), '#ffffff', { opacity: 0.8 }),
    rect(0, 0, 1600, 900, 'url(#adva-ns-vig)', { opacity: 0.4 })
  );
}

function inn(): SVGGElement {
  const s = S.inn;
  const c = s.candles;
  return g(
    { class: 'adva-inn' },
    ...room('adva-ni', '#6a4c33', '#553c28', 9600),
    // The stove, warm, and the boots before it.
    ellipse(930, 480, 420, 320, 'url(#adva-ni-lamp)'),
    path(box(884, 60, 44, 300), '#2c2e33', { stroke: '#121315', 'stroke-width': 3 }),
    path('M800 640V400Q906 330 1012 400V640Z', '#7d8a92', { stroke: '#2e3439', 'stroke-width': 5 }),
    line(range(4).map((i) => seg(804, 440 + i * 50, 1008, 440 + i * 50)).join('') + range(4).map((i) => seg(842 + i * 44, 390, 842 + i * 44, 640)).join(''), '#4d575e', 3),
    path(box(860, 520, 92, 70), '#1a0f0a', { stroke: IRON, 'stroke-width': 7 }),
    path('M868 588Q876 548 890 562Q898 530 912 558Q930 540 944 588Z', '#ffa03c'),
    path(box(784, 640, 244, 22), '#3a3f45'),
    ellipse(930, 776, 110, 10, SHADOW, { opacity: 0.4 }),
    path('M858 646h44v78q34 6 38 40h-86q6 -60 4 -118ZM944 650h44v76q34 6 38 40h-86q6 -58 4 -116Z', '#5a3626', { stroke: '#24140d', 'stroke-width': 3, class: 'adva-n-boots' }),
    path(ell(880, 672, 9, 9) + ell(966, 676, 9, 9), BRASS_LIT),
    line('M854 764h88M940 766h88', RIM, 3),
    // Shelf with mugs, the box of candles.
    path(box(1070, 474, 270, 16), '#3a291c'),
    path(box(c.x, c.y + 70, c.w, 104), '#8a6440', { stroke: '#2f2015', 'stroke-width': 4 }),
    path(range(8).map((i) => box(c.x + 12 + i * 23, c.y + 14 + (i % 3) * 10, 17, 74 - (i % 3) * 10)).join(''), '#efe0ae', { stroke: '#8d7a45', 'stroke-width': 2 }),
    line(range(8).map((i) => seg(c.x + 20 + i * 23, c.y + 14 + (i % 3) * 10, c.x + 22 + i * 23, c.y + 2 + (i % 3) * 10)).join(''), '#3a3228', 3),
    line(`M${c.x} ${c.y + 70}H${c.x + c.w}`, RIM, 2.5),
    // The three old men, turned to their mugs.
    path('M1096 730Q1090 640 1130 620Q1176 640 1170 730ZM1186 730Q1180 640 1220 620Q1266 640 1260 730ZM1276 730Q1270 640 1310 620Q1346 640 1344 730Z', '#4b4a50', { stroke: '#1d1c20', 'stroke-width': 3 }),
    path(ell(1132, 596, 25, 28) + ell(1222, 596, 25, 28) + ell(1310, 596, 25, 28), '#c79f81'),
    path('M1106 590q2 -36 26 -36t28 36q-26 -14 -54 0ZM1196 590q2 -36 26 -36t28 36q-26 -14 -54 0ZM1284 590q2 -36 26 -36t28 36q-26 -14 -54 0Z', '#a9a49c'),
    path('M1060 730H1346L1360 764H1046Z', '#7a5a3c', { stroke: '#2a1d14', 'stroke-width': 4 }),
    path(box(1120, 706, 26, 30) + box(1208, 706, 26, 30) + box(1298, 706, 26, 30), '#9a8f80'),
    // The innkeeper behind the counter, the guest book open on it.
    folk(s.innkeeper.x + 115, 800, 440, INNKEEPER, 'adva-n-innkeeper'),
    path('M60 640H770L800 690H40Z', '#8a6440', { stroke: '#2a1d14', 'stroke-width': 4 }),
    path(box(60, 690, 720, 190), '#5c402a', { stroke: '#2a1d14', 'stroke-width': 4 }),
    line(range(6).map((i) => seg(180 + i * 110, 694, 180 + i * 110, 876)).join(''), '#3a281a', 4),
    path('M520 650L560 590H630L624 656ZM740 650L700 590H630L624 656Z', PAPER, { stroke: '#6e5f42', 'stroke-width': 3 }),
    line(range(5).map((i) => seg(566 - i * 5, 602 + i * 10, 614, 603 + i * 10) + seg(642, 603 + i * 10, 692 + i * 5, 602 + i * 10)).join(''), '#5a5242', 2.5),
    line('M520 650L560 590H700L740 650', RIM, 2.5),
    path(box(120, 596, 42, 46) + box(176, 602, 38, 40), '#a89b88', { stroke: '#4a4238', 'stroke-width': 3 }),
    // A lamp over the counter.
    line(seg(420, 90, 420, 190), IRON, 5),
    ellipse(420, 236, 240, 190, 'url(#adva-ni-lamp)'),
    path('M394 190h52l12 60h-76Z', '#e8b45c', { stroke: IRON, 'stroke-width': 5 }),
    plankDoor(s.out.x, s.out.y, s.out.w, s.out.h, '#6a4a32', 9610),
    vignette('adva-ni')
  );
}

function tollHouse(state: S_): SVGGElement {
  const s = S['toll-house'];
  const here = !has(state, 'sighting-glass');
  const c = s['glass-case'];
  const v = s.survey;
  return g(
    { class: 'adva-toll-house' },
    ...room('adva-nt', '#7a7568', '#4c4037', 9620),
    // Shelves of blue surveys, all alike; the clock.
    path(box(110, 120, 380, 12) + box(110, 230, 380, 12), '#3a2f26'),
    path(range(15).map((i) => box(122 + i * 24, 150 + hash(i, 9622) * 8, 19, 80 - hash(i, 9622) * 8)).join('') + range(13).map((i) => box(122 + i * 24, 262, 19, 70)).join(''), '#3b5684', { stroke: '#1c2b47', 'stroke-width': 2 }),
    path(box(110, 330, 380, 12), '#3a2f26'),
    ellipse(660, 210, 74, 74, '#e9e2cf', { stroke: '#3a2f26', 'stroke-width': 12 }),
    line(range(12).map((i) => { const a = (i * Math.PI) / 6; return seg(660 + Math.sin(a) * 54, 210 - Math.cos(a) * 54, 660 + Math.sin(a) * 62, 210 - Math.cos(a) * 62); }).join('') + seg(660, 210, 660, 164) + seg(660, 210, 690, 226), '#2a221b', 5),
    // The guild's rose on the wall.
    ellipse(1120, 220, 92, 92, '#33476b', { stroke: BRASS, 'stroke-width': 8 }),
    path(rose(1120, 220, 72), BRASS_LIT, { stroke: BRASS_DARK, 'stroke-width': 2 }),
    // A window with snow light.
    rect(810, 140, 170, 200, '#2a221b'),
    rect(824, 154, 142, 172, '#c5d5e2'),
    path('M824 326V290Q880 268 966 296V326Z', SNOW_LIT),
    line('M895 154V326M824 240H966', '#2a221b', 8),
    ellipse(895, 420, 380, 300, 'url(#adva-nt-day)'),
    folk(s.assessor.x + 120, 780, 440, ASSESSOR, 'adva-n-assessor'),
    path(rose(s.assessor.x + 98, 456, 11), BRASS_LIT),
    // The desk with the bound survey, the pen beside it.
    path('M500 640H1090L1120 690H470Z', '#7d5a3a', { stroke: '#2a1d14', 'stroke-width': 4 }),
    path(box(490, 690, 610, 170), '#5a3f29', { stroke: '#2a1d14', 'stroke-width': 4 }),
    path(box(530, 716, 160, 60) + box(900, 716, 160, 60), '#6d4d33', { stroke: '#2a1d14', 'stroke-width': 3 }),
    path(`M${v.x} ${v.y + 156}L${v.x + 34} ${v.y + 84}H${v.x + 210}L${v.x + 232} ${v.y + 156}Z`, '#33476b', { stroke: '#1a2438', 'stroke-width': 3 }),
    path(`M${v.x + 16} ${v.y + 148}L${v.x + 46} ${v.y + 90}H${v.x + 200}L${v.x + 216} ${v.y + 148}Z`, '#efe8d4'),
    line(range(5).map((i) => seg(v.x + 52 - i * 5, v.y + 98 + i * 9, v.x + 192 + i * 3, v.y + 98 + i * 9)).join(''), '#4a4a52', 3),
    line(seg(v.x + 130, v.y + 144, v.x + 206, v.y + 144), '#8a2a24', 3),
    line(seg(v.x + 250, v.y + 150, v.x + 292, v.y + 96), '#e8e4da', 8),
    line(`M${v.x} ${v.y + 156}L${v.x + 34} ${v.y + 84}H${v.x + 210}`, RIM, 2.5),
    // The side table with the instrument case.
    path('M120 620H440L456 652H104Z', '#7d5a3a', { stroke: '#2a1d14', 'stroke-width': 4 }),
    path(box(130, 652, 20, 180) + box(410, 652, 20, 180), '#3e2c1f'),
    path(`M${c.x} ${c.y + 120}L${c.x + 14} ${c.y + 10}H${c.x + 246}L${c.x + 260} ${c.y + 120}Z`, '#3a2c22', { stroke: '#17110d', 'stroke-width': 4 }),
    path(`M${c.x + 18} ${c.y + 112}L${c.x + 28} ${c.y + 22}H${c.x + 232}L${c.x + 242} ${c.y + 112}Z`, '#6a2436'),
    path(`M${c.x} ${c.y + 120}H${c.x + 260}L${c.x + 270} ${c.y + 226}H${c.x - 10}Z`, '#6a2436', { stroke: '#17110d', 'stroke-width': 4 }),
    g(
      { class: 'adva-n-glass', 'data-here': here ? 1 : 0 },
      here
        ? g({}, path(box(c.x + 40, c.y + 150, 100, 34) + box(c.x + 140, c.y + 156, 70, 22) + box(c.x + 28, c.y + 144, 14, 46), BRASS, { stroke: BRASS_DARK, 'stroke-width': 3 }), line(seg(c.x + 46, c.y + 158, c.x + 204, c.y + 160), BRASS_LIT, 4))
        : path(box(c.x + 28, c.y + 146, 184, 42), '#431321', { rx: 8 })
    ),
    line(`M${c.x} ${c.y + 120}H${c.x + 260}`, RIM, 2.5),
    // Two packed bags by the door.
    path('M1170 850V730Q1230 700 1290 730V850ZM1252 868V770Q1300 746 1346 770V868Z', '#6d4a30', { stroke: '#2a1a10', 'stroke-width': 4 }),
    line('M1206 722q24 -34 48 0M1282 762q18 -26 36 0M1172 782h118M1254 814h92', '#2a1a10', 6),
    plankDoor(s.out.x, s.out.y, s.out.w, s.out.h, '#46587a', 9630),
    vignette('adva-nt')
  );
}

function bellHouse(state: S_): SVGGElement {
  const s = S['bell-house'];
  const bx = 990;
  return g(
    { class: 'adva-bell-house' },
    ...room('adva-nb', '#4a423d', '#43352a', 9640, true),
    defs(radial('adva-n-ember', EMBER)),
    // The dark up under the roof, and the bell with its three signs.
    path('M720 0H1260L1230 420Q990 480 750 420Z', '#0f0c0b', { opacity: 0.85 }),
    path(box(740, 40, 500, 34), '#4a3626', { stroke: '#17110d', 'stroke-width': 4 }),
    path(`M${bx - 26} 74h52v30h-52Z`, IRON),
    path(`M${bx - 150} 360Q${bx - 116} 320 ${bx - 104} 210Q${bx - 92} 104 ${bx} 100Q${bx + 92} 104 ${bx + 104} 210Q${bx + 116} 320 ${bx + 150} 360Z`, '#5d5236', { stroke: '#211c10', 'stroke-width': 5, class: 'adva-n-bell' }),
    path(`M${bx - 150} 360Q${bx} 396 ${bx + 150} 360L${bx + 144} 344Q${bx} 376 ${bx - 144} 344Z`, '#8d7c4c'),
    line(keepersSign('wave', bx - 78, 304, 0.7) + keepersSign('tower', bx, 312, 0.7) + keepersSign('key', bx + 78, 304, 0.7), '#c9b47a', 4),
    line(`M${bx - 90} 190Q${bx - 84} 120 ${bx - 10} 112`, RIM, 3, { opacity: 0.8 }),
    ellipse(bx, 376, 18, 24, '#2c2614'),
    // The rope down to her hand.
    line(`M${bx} 392V600Q${bx - 10} 720 ${bx - 170} 690T660 652`, '#b99a68', 13),
    line(range(14).map((i) => `M${bx - 6} ${404 + i * 17}l12 9`).join(''), '#6e5836', 3),
    ellipse(620, 640, 420, 260, 'url(#adva-nb-lamp)'),
    // A bench, the bell keeper, the embers at her feet.
    path(box(400, 690, 420, 26) + box(430, 716, 26, 100) + box(770, 716, 26, 100), '#5a4030', { stroke: '#1d130d', 'stroke-width': 4 }),
    folk(s['bell-keeper'].x + 115, 806, 430, BELL_KEEPER, 'adva-n-bell-keeper'),
    has(state, 'ice-key') ? g({}) : emberPot(760, 860, 1.15),
    // Shutters and a narrow window: blue dusk.
    path('M180 200H300V430H180Z', '#1a1411'),
    path(box(192, 212, 96, 206), '#7d92ac'),
    path('M192 418V384Q240 362 288 388V418Z', SNOW_LIT),
    line('M240 212V418M192 314H288', '#1a1411', 7),
    path(range(3).map((i) => box(120, 540 + i * 76, 220, 12)).join(''), '#3a291c'),
    path(range(7).map((i) => box(134 + i * 28, 500 + (i % 2) * 6, 16, 40 - (i % 2) * 6)).join(''), '#efe0ae', { stroke: '#8d7a45', 'stroke-width': 2 }),
    path(ell(190, 604, 22, 12) + ell(270, 602, 26, 14) + ell(210, 680, 28, 12), '#8d7864'),
    plankDoor(s.out.x, s.out.y, s.out.w, s.out.h, '#5a4232', 9650),
    vignette('adva-nb')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 16

function riverIce(state: S_): SVGGElement {
  const s = S['river-ice'];
  const far = (f: string): boolean => isSet(state, f);
  const place = (near: { readonly x: number; readonly y: number; readonly h: number }, farS: { readonly x: number; readonly y: number; readonly h: number }, over: boolean): [number, number] => {
    const p = over ? farS : near;
    return [p.x + 80, p.y + p.h - 14];
  };
  const [fx, fy] = place(s['fire-near'], s['fire-far'], far('fire-over'));
  const [px, py] = place(s['pitch-near'], s['pitch-far'], far('pitch-over'));
  const [cx, cy] = place(s['candles-near'], s['candles-far'], far('candles-over'));
  const you = far('self-over') ? 1130 : 470;
  return g(
    { class: 'adva-river-ice' },
    defs(linear('adva-nr-sky', SKY), linear('adva-nr-ice', [[0, '#a3b7c4'], [0.5, '#7d97a8'], [1, '#93aabb']]), radial('adva-n-ember', EMBER), radial('adva-nr-vig', VIGNETTE)),
    rect(0, 0, 1600, 900, 'url(#adva-nr-sky)'),
    path(ridge(-20, 1620, 300, 80, 620, 10, 9660), '#8b9db2'),
    path(ridge(-20, 1620, 340, 180, 620, 7, 9662), '#a7b7c8'),
    path('M560 210H1000L980 300H580Z', ICE_LIT, { stroke: ICE_DEEP, 'stroke-width': 2 }),
    line('M566 236H994M572 262H988', STONE, 3, { opacity: 0.6 }),
    // The river, grey, with dark veins; both banks white.
    path('M620 330H980L1090 900H510Z', 'url(#adva-nr-ice)'),
    line('M640 380Q720 420 800 396T970 440M600 520Q700 480 780 540T1000 520M580 660Q700 720 820 660T1060 700M560 800Q720 760 860 820T1080 800M760 396L740 470L790 540M880 420L900 500L840 560L870 650M700 690L730 770L690 840', '#4a6172', 4, { opacity: 0.75 }),
    line('M650 440h60M860 470h80M620 600h70M900 610h90M640 760h90M880 750h80', ICE_LIT, 4, { opacity: 0.8 }),
    path('M-10 380Q300 330 640 330L510 900H-10Z', SNOW),
    path('M1610 370Q1300 330 960 330L1090 900H1610Z', SNOW),
    line('M640 330L510 900M960 330L1090 900', SNOW_LIT, 9),
    line(windLines(16, 420, 880, 9664), SNOW_BLUE, 3, { opacity: 0.6 }),
    // The sled left on the near bank; the road between the drifts on the far one.
    line('M60 880H270Q300 880 304 850M96 880V846M236 880V846', '#4a3322', 9),
    path(box(66, 830, 216, 18), '#8a6440', { stroke: '#2f2015', 'stroke-width': 3 }),
    path('M1390 590Q1440 450 1420 330Q1440 270 1480 250H1520Q1500 330 1530 420T1590 590Z', '#b9c8d6'),
    path('M1330 560Q1370 380 1440 300Q1420 420 1410 560ZM1610 560Q1590 400 1530 290Q1530 420 1560 560Z', SNOW_LIT, { stroke: SNOW_BLUE, 'stroke-width': 3 }),
    line('M1390 590Q1440 450 1420 330Q1440 270 1480 250', RIM, 3, { opacity: 0.8 }),
    // The loads, each on its bank.
    path(ell(fx, fy + 4, 60, 9) + ell(px, py + 4, 60, 9) + ell(cx, cy + 4, 60, 9), SNOW_DEEP, { opacity: 0.6 }),
    g({ class: 'adva-n-load-fire', 'data-over': far('fire-over') ? 1 : 0 }, emberPot(fx, fy, 1.1)),
    g({ class: 'adva-n-load-pitch', 'data-over': far('pitch-over') ? 1 : 0 }, pitchBundle(px, py, 1.1)),
    g({ class: 'adva-n-load-candles', 'data-over': far('candles-over') ? 1 : 0 }, candleBundle(cx, cy, 1.1)),
    // The way over with empty hands: a row of prints.
    path(range(9).map((i) => ell(620 + i * 46, 770 + (i % 2) * 16, 14, 6)).join(''), '#5d7787', { opacity: 0.9 }),
    line('M604 806H1010', RIM, 2.5, { opacity: 0.7, 'stroke-dasharray': '18 12' }),
    g({ class: 'adva-n-you-at', 'data-over': far('self-over') ? 1 : 0 }, apprentice(you, 650, 230)),
    path(flakes(36, 9666), '#ffffff', { opacity: 0.8 }),
    rect(0, 0, 1600, 900, 'url(#adva-nr-vig)', { opacity: 0.4 })
  );
}

/** The wolf's four poses: head and body as one shape, drawn round (800, 700). */
const WOLF_POSES: readonly { readonly body: string; readonly legs: string; readonly eye: readonly [number, number] }[] = [
  // It circles: side on, head low.
  { body: 'M650 560Q640 500 700 486Q800 460 900 480Q960 470 1000 500L1050 480L1046 516L1084 540L1030 562L990 560Q950 600 880 596Q760 610 700 600Q640 640 610 620Q640 600 650 560Z', legs: 'M700 590L680 690M740 598L752 696M900 592L890 694M940 580L966 692', eye: [1030, 522] },
  // It breathes: head up, jaws open.
  { body: 'M660 600Q650 520 710 500Q800 470 880 480Q900 420 950 400L956 366L984 396L1040 400L1000 420L1040 452L980 456Q960 520 940 560Q880 610 780 606Q700 620 640 660Q640 630 660 600Z', legs: 'M706 600L690 694M750 604L756 696M880 592L872 696M922 574L940 694', eye: [976, 414] },
  // It springs: stretched out in the air, towards you.
  { body: 'M640 470Q700 410 800 420Q880 396 940 420L980 390L986 426L1030 452L980 470Q940 500 860 496Q760 510 700 500Q640 540 590 520Q620 500 640 470Z', legs: 'M700 494L610 580M740 498L670 600M900 488L1000 560M930 476L1050 530', eye: [980, 440] },
  // It lands: legs spread, head turned aside.
  { body: 'M640 620Q640 560 710 550Q800 536 880 552Q930 540 960 566L1000 546L996 580L1020 606L970 616Q930 650 850 646Q740 654 690 646Q640 680 606 664Q632 646 640 620Z', legs: 'M690 640L610 706M740 648L700 708M880 642L940 708M930 630L1030 700', eye: [972, 588] }
];

function wolfIce(state: S_): SVGGElement {
  const gone = isSet(state, 'wolf-gone');
  const step = Math.min(flag(state, 'wolf-step'), 3);
  const fear = flag(state, 'wolf-fear');
  const torch = has(state, 'torch');
  const pose = WOLF_POSES[step] ?? WOLF_POSES[0]!;
  const spikes = range(18 - fear * 5).map((i) => { const x = 680 + i * 17; const y = [492, 508, 424, 552][step]! + hash(i, 9671) * 18; return `M${x} ${r1(y + 12)}l${r1(-14 - hash(i, 9672) * 12)} ${r1(-26 - hash(i, 9673) * 22)}l18 14Z`; }).join('');
  return g(
    { class: 'adva-wolf-ice' },
    defs(linear('adva-nw-sky', DUSK_SKY), linear('adva-nw-road', [[0, '#c3d1de'], [1, '#8ea4b9']]), linear('adva-nw-wolf', [[0, SNOW_LIT], [1, '#8fb3c9']]), radial('adva-nw-torch', CARRIED_GLOW), radial('adva-nw-vig', VIGNETTE)),
    rect(0, 0, 1600, 900, 'url(#adva-nw-sky)'),
    path(ridge(-20, 1620, 280, 60, 620, 11, 9674), '#6f8097'),
    path('M1040 120H1600V330H1010Z', ICE_LIT, { stroke: ICE_DEEP, 'stroke-width': 3 }),
    line('M1034 160H1600M1028 204H1600M1022 248H1600M1016 292H1600' + range(9).map((i) => seg(1090 + i * 60, 120 + (i % 2) * 40, 1086 + i * 60, 160 + (i % 2) * 40)).join(''), STONE, 4, { opacity: 0.6 }),
    // The road between two walls of snow.
    path('M420 900L1230 330H1400L1280 900Z', 'url(#adva-nw-road)'),
    path('M-10 260Q240 300 520 340Q860 330 1230 330L420 900H-10Z', SNOW),
    path('M-10 260Q240 300 520 340Q860 330 1230 330L1100 422Q700 420 420 520T-10 560Z', SNOW_LIT),
    path('M1610 300Q1500 330 1400 330L1280 900H1610Z', SNOW),
    path('M1610 300Q1500 330 1400 330L1380 430Q1480 460 1610 440Z', SNOW_LIT),
    line(windLines(20, 480, 880, 9676), SNOW_BLUE, 3, { opacity: 0.6 }),
    line('M1230 330L1160 380M1400 330L1386 400', RIM, 3),
    gone
      ? g({ class: 'adva-n-wolf', 'data-pose': 'gone' }, ellipse(820, 706, 190, 30, '#5b7486'), ellipse(800, 700, 120, 15, '#9db9c9'), path(smoke(760, 660, 9678, 6) + smoke(860, 670, 9679, 5), '#eef3f7', { opacity: 0.4 }), path(range(7).map((i) => ell(680 + i * 44, 716 + hash(i, 9680) * 18, 9, 5)).join(''), ICE_LIT))
      : g(
          // Its poses are drawn facing away; turned round, it looks at you and the fire.
          { class: 'adva-n-wolf', 'data-pose': ['circle', 'breathe', 'spring', 'land'][step] as string, transform: 'translate(1640 0) scale(-1 1)' },
          ellipse(820, 708, 230, 20, SHADOW, { opacity: step === 2 ? 0.2 : 0.38 }),
          line(pose.legs, '#9fbccf', 26),
          line(pose.legs, SNOW_LIT, 9, { opacity: 0.7 }),
          path(pose.body, 'url(#adva-nw-wolf)', { stroke: '#4d6f88', 'stroke-width': 4 }),
          path(spikes, ICE_LIT, { stroke: '#7ea3ba', 'stroke-width': 2 }),
          ellipse(pose.eye[0], pose.eye[1], 9, 7, '#0a1420'),
          ellipse(pose.eye[0] + 2, pose.eye[1] - 2, 3, 2.5, '#bfe6f4'),
          step === 1 ? path(range(7).map((i) => ell(1060 + i * 26, 440 + (i % 3) * 16 + i * 6, 18 + i * 4, 12 + i * 3)).join(''), '#ffffff', { opacity: 0.55, class: 'adva-n-breath' }) : g({}),
          step === 3 ? line('M600 716Q560 700 530 716M1040 708Q1080 690 1110 706', SNOW_LIT, 9) : g({})
        ),
    // You, with the torch once it burns.
    torch && !gone ? ellipse(378, 520, 300, 260, 'url(#adva-nw-torch)') : g({}),
    torch && !gone ? g({ class: 'adva-n-torch' }, line(seg(330, 700, 392, 500), '#6b4a2e', 11), path('M366 506Q350 450 386 430Q384 400 402 384Q408 420 424 440Q440 476 410 510Z', '#ff9a3c'), path('M380 502Q374 464 394 444Q408 470 402 504Z', '#ffe69a')) : g({}),
    apprentice(300, 876, 330),
    path(flakes(46, 9682), '#ffffff', { opacity: 0.8 }),
    rect(0, 0, 1600, 900, 'url(#adva-nw-vig)', { opacity: 0.6 })
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 17

function damFoot(state: S_): SVGGElement {
  const s = S['dam-foot'];
  const pressed = flag(state, 'signs');
  const open = pressed >= 3;
  const lit = state.clues.includes('old-marks');
  const d = s.door;
  const L = s.lintel;
  const p = s.plaque;
  const signStone = (kind: 'wave' | 'tower' | 'key', n: number): SVGGElement => {
    const b = s[kind];
    const isIn = pressed > n;
    const inset = isIn ? 12 : 0;
    return g(
      { class: `adva-n-sign-${kind}`, 'data-in': isIn ? 1 : 0 },
      path(box(b.x, b.y, b.w, b.h), '#10151c'),
      path(box(b.x + inset, b.y + inset, b.w - inset * 2, b.h - inset * 2), isIn ? '#38424f' : STONE, { stroke: isIn ? '#1a212a' : STONE_L, 'stroke-width': 4 }),
      line(keepersSign(kind, b.x + b.w / 2, b.y + b.h / 2, isIn ? 1.1 : 1.3), isIn ? '#7f8d9c' : SNOW_LIT, 6),
      isIn ? g({}) : line(`M${b.x} ${b.y + b.h}V${b.y}H${b.x + b.w}`, RIM, 3)
    );
  };
  return g(
    { class: 'adva-dam-foot' },
    defs(linear('adva-nd-ice', [[0, '#d5edf4'], [0.5, '#8fc0d2'], [1, '#4c7f98']]), linear('adva-nd-warm', [[0, '#ffdca6'], [1, '#c98a4a']]), radial('adva-nd-blue', [[0, '#c8f0ff', 0.55], [1, '#c8f0ff', 0]]), radial('adva-nd-candle', LAMP_GLOW), radial('adva-nd-vig', VIGNETTE)),
    // The wall: courses of ice blocks with dark stone between.
    rect(0, 0, 1600, 790, 'url(#adva-nd-ice)'),
    path(range(5).map((i) => box(0, 86 + i * 158, 1600, 30)).join(''), STONE_D),
    line(range(5).map((i) => masonry(0, 86 + i * 158, 1600, 30, 30, 90, 9690 + i)).join(''), '#20262e', 3),
    line(range(5).map((r) => range(9).map((i) => seg(90 + i * 190 + (r % 2) * 95, 116 + r * 158, 84 + i * 190 + (r % 2) * 95, 244 + r * 158)).join('')).join(''), '#3f7087', 4, { opacity: 0.6 }),
    path(range(6).map((i) => ell(120 + i * 290, 190 + (i % 3) * 170, 150, 90)).join(''), 'url(#adva-nd-blue)'),
    line('M620 0Q600 120 640 210T610 400M1440 40Q1470 140 1430 240M260 620Q300 680 280 780', ICE_LIT, 5, { opacity: 0.7 }),
    path(range(24).map((i) => `M${30 + i * 68} 116l7 ${r1(24 + hash(i, 9696) * 60)}l8 ${r1(-24 - hash(i, 9696) * 60)}Z`).join(''), '#f0fafd', { opacity: 0.85 }),
    // Iron rungs up to the crown.
    line(seg(s.ladder.x + 30, 0, s.ladder.x + 30, 760) + seg(s.ladder.x + 120, 0, s.ladder.x + 120, 760), IRON, 9),
    line(range(15).map((i) => seg(s.ladder.x + 22, 40 + i * 50, s.ladder.x + 128, 40 + i * 50)).join(''), IRON_LIT, 11),
    line(seg(s.ladder.x + 24, 0, s.ladder.x + 24, 760), RIM, 2.5),
    // The niche with the slate plaque: dark, or lit by a candle on its ledge.
    path(`M${p.x} ${p.y + p.h}V${p.y + 60}Q${p.x + 130} ${p.y - 50} ${p.x + p.w} ${p.y + 60}V${p.y + p.h}Z`, '#0d1319', { stroke: STONE_D, 'stroke-width': 12 }),
    g(
      { class: 'adva-n-plaque', 'data-lit': lit ? 1 : 0 },
      lit ? ellipse(p.x + 130, p.y + 110, 230, 190, 'url(#adva-nd-candle)') : g({}),
      path(box(p.x + 46, p.y + 44, 168, 126), lit ? '#5d6873' : '#1d242c', { stroke: lit ? '#97a3ae' : '#2a323b', 'stroke-width': 4 }),
      lit ? line(range(5).map((i) => seg(p.x + 64, p.y + 68 + i * 20, p.x + 194 - (i % 2) * 24, p.y + 68 + i * 20)).join(''), '#dfe6ea', 3) : g({}),
      lit ? g({}, path(box(p.x + 222, p.y + 156, 16, 54), '#efe0ae'), path(`M${p.x + 230} ${p.y + 156}q-12 -18 0 -36q12 18 0 36Z`, '#ffcf6a')) : g({})
    ),
    path(box(p.x - 6, p.y + p.h - 12, p.w + 12, 22), STONE),
    line(`M${p.x - 6} ${p.y + p.h - 12}H${p.x + p.w + 6}`, RIM, 2.5),
    // The lintel with its notches and small signs.
    path(box(L.x, L.y, L.w, L.h), STONE, { stroke: '#20262e', 'stroke-width': 6 }),
    line(keepersSign('wave', L.x + 74, L.y + 54, 0.75) + keepersSign('tower', L.x + 224, L.y + 56, 0.75) + keepersSign('key', L.x + 372, L.y + 52, 0.75), '#1c222a', 5),
    path([[118, 1], [268, 2], [410, 3]].flatMap(([x, n]) => range(n as number).map((i) => box(L.x + (x as number) + i * 18, L.y + 36, 9, 42))).join(''), '#11161c'),
    line(`M${L.x} ${L.y}H${L.x + L.w}`, RIM, 2.5),
    // The door of black stone: shut, or ajar on warm air.
    path(box(d.x, d.y, d.w, d.h), '#0b0f15', { stroke: '#1d252e', 'stroke-width': 10 }),
    g(
      { class: 'adva-n-door', 'data-open': open ? 1 : 0 },
      open ? path(box(d.x + 10, d.y + 10, 90, d.h - 10), 'url(#adva-nd-warm)') : g({}),
      path(box(d.x + (open ? 90 : 14), d.y + 14, d.w - (open ? 104 : 28), d.h - 14), '#1d242d', { stroke: '#3a4552', 'stroke-width': 4 }),
      open ? path(smoke(d.x + 60, d.y + 120, 9698, 6), '#fff3dc', { opacity: 0.35 }) : g({})
    ),
    line(`M${d.x + 130} ${d.y + 120}q110 -60 220 0M${d.x + 130} ${d.y + 380}q110 60 220 0`, '#39444f', 5),
    signStone('wave', 0),
    signStone('tower', 1),
    signStone('key', 2),
    // Snow at the foot of the wall.
    path(drift(780, 26, 6, 9700), SNOW),
    path(drift(812, 20, 5, 9702), SNOW_LIT),
    apprentice(660, 872, 250),
    rect(0, 0, 1600, 900, 'url(#adva-nd-vig)', { opacity: 0.6 })
  );
}

function damCrown(state: S_): SVGGElement {
  const s = S['dam-crown'];
  const farEnd = isSet(state, 'stand');
  const tx = farEnd ? 1150 : 420;
  const done = [1, 2, 3].filter((n) => isSet(state, `sight-${n}`));
  const b = s['field-book'];
  const footing = (x: number): string => box(x - 60, 690, 120, 18);
  const stake = (x: number, y: number, h: number, lean: number, cls: string): SVGGElement =>
    g({ class: cls }, line(seg(x, y + h, x + lean, y), IRON, 18), line(seg(x - 5, y + h, x + lean - 5, y), IRON_LIT, 5), path(ell(x + lean, y, 17, 17), '#b03a32', { stroke: '#5a1a16', 'stroke-width': 3 }), path(`M${x - 44} ${y + h + 8}Q${x} ${y + h - 26} ${x + 44} ${y + h + 8}Z`, SNOW_LIT), line(seg(x + lean - 17, y - 5, x + lean + 6, y - 16), RIM, 3));
  return g(
    { class: 'adva-dam-crown' },
    defs(linear('adva-nc-sky', DUSK_SKY), linear('adva-nc-lake', [[0, '#131b28'], [1, BLACK_LAKE]]), linear('adva-nc-ice', [[0, ICE_LIT], [1, '#9cc4d4']]), radial('adva-nc-vig', VIGNETTE)),
    rect(0, 0, 1600, 900, 'url(#adva-nc-sky)'),
    path(ridge(-20, 1620, 190, 10, 330, 11, 9710), '#7788a0'),
    path(ridge(-20, 1620, 230, 110, 330, 8, 9712), '#93a4b9'),
    // Marks cut in the rock on the far side, one for each stake.
    path('M-10 210L170 190L220 330H-10ZM1610 200L1440 180L1390 330H1610Z', '#4a5563'),
    line('M120 230v40M100 250h40M1500 226v40M1480 246h40M1004 262v34M987 279h34', '#f4e6c2', 6),
    // The black water: no ripple, no reflection.
    path('M-10 270H1610V430Q800 570 -10 430Z', 'url(#adva-nc-lake)'),
    line('M-10 270H1610', '#33425a', 3),
    // The crown, bending down the valley in the middle.
    path('M-10 420Q800 560 1610 420V900H-10Z', 'url(#adva-nc-ice)'),
    path('M-10 420Q800 560 1610 420V452Q800 592 -10 452Z', STONE_D),
    line('M-10 420Q800 560 1610 420', SNOW_LIT, 6),
    line('M300 480L280 900M620 516L610 900M980 516L990 900M1300 480L1320 900M-10 640Q800 760 1610 640M-10 780Q800 880 1610 780', '#5f95aa', 4, { opacity: 0.6 }),
    line('M760 530L790 600L750 680L800 760M800 640L860 700', '#2c5367', 6, { class: 'adva-n-crack' }),
    line(windLines(18, 620, 890, 9714), SNOW_LIT, 4, { opacity: 0.8 }),
    stake(s['stake-1'].x + 60, s['stake-1'].y + 24, 230, 6, 'adva-n-stake-1'),
    stake(s['stake-2'].x + 60, s['stake-2'].y + 20, 190, 34, 'adva-n-stake-2'),
    stake(s['stake-3'].x + 60, s['stake-3'].y + 24, 230, 6, 'adva-n-stake-3'),
    // Two footings; the tripod on one of them, you behind it.
    path(footing(420) + footing(1150), STONE, { stroke: '#20262e', 'stroke-width': 3 }),
    g(
      { class: 'adva-n-tripod', 'data-stand': farEnd ? 'far' : 'near' },
      line(`M${tx} 560L${tx - 48} 694M${tx} 560L${tx + 48} 694M${tx} 560V690`, '#6b4e36', 11),
      path(box(tx - 26, 544, 52, 18), BRASS_DARK),
      path(box(tx - 54, 512, 96, 30) + box(tx + 42, 518, 26, 18), BRASS, { stroke: BRASS_DARK, 'stroke-width': 3 }),
      line(seg(tx - 50, 518, tx + 62, 522), BRASS_LIT, 4)
    ),
    line('M500 734Q780 800 1080 734', RIM, 3, { opacity: 0.7, 'stroke-dasharray': '18 12' }),
    // The field book: a line for every stake sighted.
    path(`M${b.x} ${b.y + 110}L${b.x + 14} ${b.y + 20}L${b.x + 76} ${b.y + 34}L${b.x + 138} ${b.y + 20}L${b.x + 150} ${b.y + 110}L${b.x + 76} ${b.y + 120}Z`, '#efe8d4', { stroke: '#6a5a3c', 'stroke-width': 4 }),
    line(seg(b.x + 76, b.y + 34, b.x + 76, b.y + 120), '#a99a78', 3),
    g({ class: 'adva-n-book', 'data-lines': done.length }, line(done.map((n) => seg(b.x + 24, b.y + 32 + n * 20, b.x + 24 + (n === 2 ? 44 : 14), b.y + 34 + n * 20)).join(''), '#8a2a24', 6)),
    line(`M${b.x} ${b.y + 110}L${b.x + 14} ${b.y + 20}`, RIM, 2.5),
    apprentice(farEnd ? 1240 : 340, 800, 230),
    // The rungs down.
    line('M70 900V730M190 900V730M70 760H190M70 800H190M70 840H190M70 880H190', IRON, 10),
    line('M66 730V900', RIM, 2.5),
    path(flakes(30, 9716), '#ffffff', { opacity: 0.7 }),
    rect(0, 0, 1600, 900, 'url(#adva-nc-vig)', { opacity: 0.6 })
  );
}

/** Scenes of Adventure A drawn in this module (registered in `art.ts`); helpers come from `./art`. */
export const ART_NORTH: Readonly<Record<string, (state: S_) => SVGGElement>> = {
  'way-hut': wayHut,
  snowfield,
  overlook,
  'moot-square': mootSquare,
  inn,
  'toll-house': tollHouse,
  'bell-house': bellHouse,
  'river-ice': riverIce,
  'wolf-ice': wolfIce,
  'dam-foot': damFoot,
  'dam-crown': damCrown
};
