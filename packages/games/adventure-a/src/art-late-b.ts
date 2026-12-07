import type { AdventureState } from '@wp/adventure-engine';
import {
  g,
  rect,
  path,
  ellipse,
  line,
  linear,
  radial,
  defs,
  clip,
  r1,
  range,
  hash,
  seg,
  ell,
  box,
  masonry,
  flagstones,
  stairWell,
  archRing,
  cracks,
  pebbles,
  keepersMark,
  has,
  isSet,
  RIM,
  SHADOW,
  IRON,
  IRON_LIT,
  WALL_LIT,
  BRASS_DARK,
  CARRIED_GLOW,
  VIGNETTE,
  PANEL,
  PANEL_DARK,
  PANEL_LIT,
  OAK_LIT
} from './art';
import { LATE_SHAPES } from './late';

/**
 * Chapters 10–11 of Adventure A (the wall of names, the dam's guardian before the heart's gate, the
 * counterweight chamber), drawn in the paper-diorama style of `art.ts` and with its helpers. Only literal
 * colours live at module level: `art.ts` imports this module, so its exports are read inside the scene
 * functions only.
 */

type Pt = readonly [number, number];
type Stop = readonly [number, string, number?];
const P = (x: number, y: number): string => `${r1(x)} ${r1(y)}`;
const poly = (pts: readonly Pt[]): string => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${P(x, y)}`).join('') + 'Z';

/** A heavy chain along a quadratic curve: alternating face-on and edge-on links of size k. */
function heavyChain(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, k: number): string {
  const len = Math.hypot(cx - x0, cy - y0) + Math.hypot(x1 - cx, y1 - cy);
  const n = Math.max(2, Math.round(len / (k * 1.7)));
  return range(n + 1)
    .map((i) => {
      const t = i / n;
      const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
      const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
      return i % 2 ? ell(x, y, k * 0.3, k * 0.95) : ell(x, y, k * 0.75, k * 0.5) + ell(x, y, k * 0.32, k * 0.14);
    })
    .join('');
}

// Stone of the memorial hall: a pale, dressed limestone.
const HALL_DARK = '#34322e';
const HALL_LIT = '#b8b0a0';
const CARVE = '#1f1e1b';
const CHAR = '#151413';
const CHAR_LIT = '#6e6962';
const ASH_GREY = '#8f897f';
const VELLUM = '#e4dac2';
const VELLUM_EDGE = '#a89c80';
const HUM: readonly Stop[] = [[0, '#ffb760', 0.55], [0.5, '#ff9c40', 0.18], [1, '#ff9c40', 0]];

/** An abstract carved name: one or two words of small rising and falling strokes, never letters. */
function nameLine(x: number, y: number, len: number, seed: number, k = 1): string {
  let d = '';
  let cx = x;
  const split = len * (0.35 + hash(1, seed) * 0.3);
  const end = x + len;
  let i = 0;
  let gap = false;
  while (cx < end - 4) {
    const w = (5 + hash(i, seed + 2) * 6) * k;
    const a = (3 + hash(i, seed + 3) * 5) * k * (i % 3 === 1 ? -0.6 : 1);
    d += `M${P(cx, y)}q${r1(w / 2)} ${r1(-a)} ${r1(w)} 0`;
    if (hash(i, seed + 4) > 0.72) d += `M${P(cx + w * 0.5, y - Math.abs(a) * 0.5)}v${r1(-5 * k)}`;
    cx += w + 1.5 * k;
    if (!gap && cx > x + split) {
      cx += 8 * k;
      gap = true;
    }
    i++;
  }
  return d;
}

/** Seat-number notches: n short upright cuts. */
const notchMarks = (x: number, y: number, n: number): string => range(n).map((i) => `M${P(x + i * 7, y)}l3 -7l3 7Z`).join('');

/** The guild's compass rose: four long and four short points, each split into a lit and a shaded half, and two rings. */
function compassRose(cx: number, cy: number, r: number): { lit: string; dark: string; rings: string } {
  let lit = '';
  let dark = '';
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4 - Math.PI / 2;
    const len = k % 2 ? r * 0.6 : r;
    const w = k % 2 ? r * 0.13 : r * 0.2;
    const tip: Pt = [cx + len * Math.cos(a), cy + len * Math.sin(a)];
    const l: Pt = [cx + w * Math.cos(a - Math.PI / 2), cy + w * Math.sin(a - Math.PI / 2)];
    const rr: Pt = [cx + w * Math.cos(a + Math.PI / 2), cy + w * Math.sin(a + Math.PI / 2)];
    lit += poly([[cx, cy], tip, l]);
    dark += poly([[cx, cy], tip, rr]);
  }
  return { lit, dark, rings: ell(cx, cy, r * 0.74, r * 0.74) + ell(cx, cy, r * 0.36, r * 0.36) };
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 10: the wall of names

function namesHall(state: Readonly<AdventureState>): SVGGElement {
  const s = LATE_SHAPES['names-hall'];
  const charcoalGone = has(state, 'charcoal');
  const vellumGone = has(state, 'vellum');
  const rubbed = state.clues.includes('rubbing');
  const VX = 800;
  const VY = 330;
  const bl = 320;
  const br = 1280;
  const top = 84;
  const foot = 580;
  // A point on a side wall at depth scale sc (1 at the back wall), standing at height Y as on the back wall.
  const L = (sc: number, Y: number): Pt => [VX - (VX - bl) * sc, VY + (Y - VY) * sc];
  const R = (sc: number, Y: number): Pt => [VX + (br - VX) * sc, VY + (Y - VY) * sc];
  const edge = 800 / 480 + 0.02;

  // Side walls, ceiling and floor.
  const leftWall = poly([L(edge, top), L(1, top), L(1, foot), L(edge, foot)]);
  const rightWall = poly([R(1, top), R(edge, top), R(edge, foot), R(1, foot)]);
  const ceiling = `M-10 -10H1610V${r1(R(edge, top)[1])}L${P(...R(1, top))}L${P(...L(1, top))}L${P(...L(edge, top))}Z`;
  // Coffers: beams running back to the far wall and across.
  let coffers = '';
  for (const f of [0.2, 0.4, 0.6, 0.8]) {
    const x = bl + (br - bl) * f;
    coffers += seg(x, top, VX + (x - VX) * 1.8, VY + (top - VY) * 1.8);
  }
  for (const sc of [1.12, 1.3, 1.52]) coffers += `M${P(...L(sc, top))}L${P(...R(sc, top))}`;

  // Pilasters on the side walls, and rows of names carved between them, running back in perspective.
  const pil = [1.1, 1.3, 1.56];
  const pw = 0.06;
  let pilasters = '';
  let pilLit = '';
  let sideNames = '';
  let sideNotches = '';
  let wreaths = '';
  let ties = '';
  for (const side of [L, R]) {
    pil.forEach((sc) => {
      pilasters += poly([side(sc, top + 10), side(sc + pw, top + 10), side(sc + pw, foot), side(sc, foot)]);
      pilLit += `M${P(...side(sc, foot))}L${P(...side(sc, top + 10))}`;
      const c = side(sc + pw / 2, 290);
      wreaths += ell(c[0], c[1], 17 * sc, 19 * sc);
      ties += `M${P(c[0], c[1] + 18 * sc)}l${r1(-5 * sc)} ${r1(22 * sc)}M${P(c[0], c[1] + 18 * sc)}l${r1(6 * sc)} ${r1(20 * sc)}`;
    });
    const spans: [number, number][] = [[1.01, 1.09], [1.17, 1.29], [1.37, 1.55]];
    spans.forEach(([a, b], si) => {
      for (let r = 0; r < 8; r++) {
        const Y = 160 + r * 50;
        const n = 2 + Math.round((b - a) * 20);
        for (let k = 0; k < n; k++) {
          const t0 = a + ((b - a) * (k + 0.1)) / n;
          const t1 = a + ((b - a) * (k + 0.75)) / n;
          const p0 = side(t0, Y);
          const p1 = side(t1, Y);
          const pn = side(t0 - 0.006, Y);
          sideNames += `M${P(...p0)}L${P(...p1)}`;
          sideNotches += `M${P(pn[0], pn[1] - 8 * t0)}l0 ${r1(9 * t0)}`;
          if (hash(k + r * 9, 9101 + si) > 0.6) sideNames += `M${P((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2)}l0 ${r1(-5 * t0)}`;
        }
      }
    });
  }

  // The wall of names: eight rows, one per council year; six seats per row, each with its notches and a name.
  const w = s.wall;
  const rows = range(8).map((i) => w.y + 34 + i * 50);
  const FLOOD = 5;
  let names = '';
  let notches = '';
  let rules = '';
  let roundels = '';
  let marks = '';
  rows.forEach((y, i) => {
    rules += seg(w.x + 64, y + 9, w.x + w.w - 18, y + 9);
    roundels += ell(w.x + 36, y - 4, 13, 13);
    // Each year's mark is a ring with a hand at its own angle; the flood year carries a wave in its ring.
    if (i === FLOOD) marks += `M${P(w.x + 26, y - 3)}q5 -6 10 0t10 0`;
    else {
      const a = (i * 0.9 + 0.4) % (Math.PI * 2);
      marks += seg(w.x + 36, y - 4, w.x + 36 + 9 * Math.cos(a), y - 4 + 9 * Math.sin(a));
    }
    for (let j = 0; j < 6; j++) {
      const ex = w.x + 72 + j * 134;
      notches += notchMarks(ex, y + 9, j + 1);
      if (i === FLOOD && j === 0) continue;
      const len = 62 + hash(i * 6 + j, 9102) * 44;
      names += nameLine(ex, y, Math.min(len, 118), 9103 + i * 6 + j);
    }
  });
  // Seat one of the flood year, chiselled away to rough stone.
  const fy = rows[FLOOD] ?? 420;
  const cx0 = w.x + 72;
  const chisel = poly([[cx0, fy - 16], [cx0 + 18, fy - 21], [cx0 + 40, fy - 15], [cx0 + 64, fy - 22], [cx0 + 92, fy - 16], [cx0 + 112, fy - 19], [cx0 + 116, fy - 2], [cx0 + 110, fy + 8], [cx0 + 84, fy + 5], [cx0 + 56, fy + 10], [cx0 + 26, fy + 6], [cx0 + 2, fy + 9], [cx0 - 4, fy - 4]]);
  const hack = range(14)
    .map((i) => {
      const x = cx0 + 6 + i * 7.6 + hash(i, 9104) * 4;
      const y = fy - 12 + hash(i, 9105) * 12;
      return `M${P(x, y)}l${r1(4 + hash(i, 9106) * 4)} ${r1(-5 - hash(i, 9107) * 4)}`;
    })
    .join('');
  const chips = pebbles(cx0 - 10, cx0 + 140, w.y + w.h + 8, w.y + w.h + 26, 9, 9108, 4);
  // The rubbing left its trace: charcoal dust rubbed into the cut, and in it the rose that was too deep to chisel.
  const ghost = compassRose(cx0 + 58, fy - 6, 13);

  // The founding stone: a round-headed stele on a plinth, the rose high on it, the inscription below.
  const fs = s['founding-stone'];
  const sx0 = fs.x + 22;
  const sx1 = fs.x + fs.w - 22;
  const sTop = fs.y + 46;
  const sFoot = fs.y + fs.h - 40;
  const scx = (sx0 + sx1) / 2;
  const face = `M${sx0} ${sFoot}V${sTop + 36}Q${scx} ${sTop - 34} ${sx1} ${sTop + 36}V${sFoot}Z`;
  const border = `M${sx0 + 12} ${sFoot - 10}V${sTop + 42}Q${scx} ${sTop - 18} ${sx1 - 12} ${sTop + 42}V${sFoot - 10}Z`;
  const side = `M${sx1} ${sFoot}V${sTop + 36}L${sx1 + 20} ${sTop + 46}V${sFoot + 6}Z`;
  const rose = compassRose(scx, sTop + 96, 64);
  const insY = sTop + 196;
  const inscription =
    nameLine(scx - 72, insY, 144, 9110, 1.3) +
    range(6)
      .map((i) => {
        const half = 54 + hash(i, 9111) * 26;
        return nameLine(scx - half, insY + 34 + i * 24, half * 2, 9112 + i);
      })
      .join('');
  const insRule = seg(scx - 60, insY + 14, scx + 60, insY + 14);

  // The brazier: a cold iron bowl of charcoal on three legs.
  const bz = s.brazier;
  const bcx = bz.x + bz.w / 2;
  const rimY = bz.y + 112;
  const footY = bz.y + bz.h - 10;
  const bowl = `M${bcx - 96} ${rimY}Q${bcx - 86} ${rimY + 46} ${bcx} ${rimY + 52}Q${bcx + 86} ${rimY + 46} ${bcx + 96} ${rimY}Z`;
  const band = `M${bcx - 90} ${rimY + 16}Q${bcx} ${rimY + 34} ${bcx + 90} ${rimY + 16}`;
  const points = range(11)
    .map((i) => {
      const a = Math.PI * (0.08 + (i * 0.84) / 10);
      const x = bcx - 96 * Math.cos(a);
      const y = rimY + 12 * Math.sin(a);
      return `M${P(x - 4, y)}l4 -11l4 11Z`;
    })
    .join('');
  const heap = `M${bcx - 90} ${rimY + 2}Q${bcx - 72} ${rimY - 34} ${bcx - 34} ${rimY - 30}Q${bcx - 8} ${rimY - 56} ${bcx + 24} ${rimY - 38}Q${bcx + 60} ${rimY - 42} ${bcx + 90} ${rimY + 2}Z`;
  const lumps = range(22)
    .map((i) => {
      const x = bcx - 78 + hash(i, 9120) * 156;
      const y = rimY - 4 - hash(i, 9121) * Math.max(4, 34 - Math.abs(x - bcx) * 0.3);
      const r = 5 + hash(i, 9122) * 6;
      return `M${P(x - r, y)}l${r1(r * 0.6)} ${r1(-r * 0.7)}l${r1(r * 1.1)} ${r1(r * 0.2)}l${r1(r * 0.3)} ${r1(r * 0.7)}l${r1(-r)} ${r1(r * 0.4)}Z`;
    })
    .join('');
  const sticks = seg(bcx - 60, rimY - 12, bcx - 18, rimY - 40) + seg(bcx - 10, rimY - 44, bcx + 40, rimY - 30) + seg(bcx + 14, rimY - 20, bcx + 56, rimY - 44);
  const loose = seg(bcx + 50, rimY - 14, bcx + 104, rimY - 62);
  const legs =
    `M${bcx - 6} ${rimY + 96}Q${bcx - 56} ${rimY + 118} ${bcx - 76} ${footY - 8}q-12 -2 -14 8q4 10 16 6` +
    `M${bcx + 6} ${rimY + 96}Q${bcx + 56} ${rimY + 118} ${bcx + 76} ${footY - 8}q12 -2 14 8q-4 10 -16 6`;
  const backLeg = `M${bcx} ${rimY + 100}Q${bcx + 4} ${rimY + 130} ${bcx + 2} ${footY - 18}`;
  const stem = box(bcx - 8, rimY + 48, 16, 56) + ell(bcx, rimY + 76, 16, 7) + ell(bcx, rimY + 100, 12, 6);

  // The lectern with blank vellum.
  const lc = s.lectern;
  const lcx = lc.x + lc.w / 2;
  const deskF = lc.y + 92;
  const deskB = lc.y + 34;
  const desk = `M${lc.x + 8} ${deskF}L${lc.x + lc.w - 8} ${deskF}L${lc.x + lc.w - 24} ${deskB}L${lc.x + 24} ${deskB}Z`;
  const sheetN = vellumGone ? 2 : 3;
  const sheetEdges = range(sheetN)
    .map((i) => seg(lc.x + 32 + i, deskF - 8 + i * 2.4, lc.x + lc.w - 32 - i, deskF - 8 + i * 2.4))
    .join('');
  const sheetTop = `M${lc.x + 32} ${deskF - 8}L${lc.x + lc.w - 32} ${deskF - 8}L${lc.x + lc.w - 44} ${deskB + 8}L${lc.x + 44} ${deskB + 8}Z`;
  const looseSheet = `M${lc.x + lc.w - 46} ${deskF - 20}L${lc.x + lc.w + 8} ${deskF - 38}L${lc.x + lc.w - 2} ${deskB - 6}L${lc.x + lc.w - 56} ${deskB + 12}Z`;
  const column = `M${lcx - 16} ${deskF + 12}h32l-4 ${lc.y + lc.h - deskF - 34}h-24Z`;
  const base = `M${lcx - 64} ${lc.y + lc.h}L${lcx + 64} ${lc.y + lc.h}L${lcx + 50} ${lc.y + lc.h - 22}H${lcx - 50}Z`;

  // The stair down: a well in the floor, a low curb on each side, warm light and a hum rising from below.
  const st = s.stair;
  const sl = st.x + 10;
  const sr = st.x + st.w - 10;
  const nearY = st.y + st.h;
  const farY = st.y + 26;
  const inset = 70;
  const curbL = poly([[sl - 26, nearY], [sl, nearY], [sl + inset, farY], [sl + inset - 16, farY - 8]]);
  const curbR = poly([[sr + 26, nearY], [sr, nearY], [sr - inset, farY], [sr - inset + 16, farY - 8]]);
  const hum = range(3)
    .map((i) => `M${P(VX - 60 - i * 34, farY - 8 - i * 12)}q${60 + i * 34} ${-14 - i * 4} ${120 + i * 68} 0`)
    .join('');
  const rails =
    `M${sl - 14} ${nearY - 60}L${sl + inset - 8} ${farY - 46}M${sr + 14} ${nearY - 60}L${sr - inset + 8} ${farY - 46}` +
    seg(sl - 14, nearY - 60, sl - 14, nearY - 4) +
    seg(sl + inset - 8, farY - 46, sl + inset - 8, farY - 8) +
    seg(sr + 14, nearY - 60, sr + 14, nearY - 4) +
    seg(sr - inset + 8, farY - 46, sr - inset + 8, farY - 8);

  const floorJ = flagstones(foot, VX, VY, 9130);

  return g(
    { class: 'adva-names-hall' },
    defs(
      linear('adva-nh-back', [[0, '#4a4740'], [0.6, '#5f5b53'], [1, '#55524b']]),
      linear('adva-nh-side', [[0, '#4a4740'], [1, '#383530']]),
      linear('adva-nh-floor', [[0, '#3f3c37'], [1, '#1c1b19']]),
      linear('adva-nh-ceil', [[0, '#141311'], [1, '#2a2824']]),
      linear('adva-nh-stele', [[0, '#7b766b'], [1, '#625d54']]),
      linear('adva-nh-bowl', [[0, '#3a3d42'], [1, '#17191c']]),
      linear('adva-nh-desk', [[0, '#4d3a2a'], [1, '#6a5038']]),
      linear('adva-nh-stairglow', [[0, '#ffae58', 0.42], [0.55, '#ff9c40', 0.1], [1, '#ff9c40', 0]]),
      radial('adva-nh-hum', HUM),
      radial('adva-nh-lamp', CARRIED_GLOW),
      radial('adva-nh-wallglow', [[0, '#ffe2b0', 0.16], [1, '#ffe2b0', 0]]),
      radial('adva-nh-vignette', VIGNETTE)
    ),
    // Ceiling, side walls with their pilasters and names, the back wall.
    path(ceiling, 'url(#adva-nh-ceil)'),
    line(coffers, '#0b0a09', 3, { opacity: 0.8 }),
    line(coffers, HALL_LIT, 1, { opacity: 0.14, transform: 'translate(0 3)' }),
    path(leftWall + rightWall, 'url(#adva-nh-side)'),
    line(sideNames, CARVE, 1.6, { opacity: 0.75 }),
    line(sideNotches, CARVE, 1.4, { opacity: 0.7 }),
    path(pilasters, '#56534b'),
    line(pilLit, HALL_LIT, 1.4, { opacity: 0.35 }),
    line(wreaths, '#3a3826', 7, { 'stroke-dasharray': '3 2' }),
    line(wreaths, '#8a8058', 1.6, { opacity: 0.5, 'stroke-dasharray': '2 4' }),
    line(ties, '#1d1b19', 2.4, { opacity: 0.85 }),
    line(`M${P(...L(1, top))}L${P(...L(1, foot))}M${P(...R(1, top))}L${P(...R(1, foot))}`, '#1a1917', 4),
    rect(bl, top, br - bl, foot - top, 'url(#adva-nh-back)'),
    line(masonry(bl, top + 30, br - bl, foot - top - 30, 104, 210, 9131), HALL_DARK, 1.2, { opacity: 0.45 }),
    ellipse(800, 330, 560, 280, 'url(#adva-nh-wallglow)'),
    // Cornice and base course of the wall of names.
    path(box(bl, top, br - bl, 30) + box(bl, foot - 36, br - bl, 36), '#6b675e'),
    line(`M${bl} ${top + 30}H${br}M${bl} ${foot - 36}H${br}`, HALL_DARK, 2.4),
    line(`M${bl} ${top + 2}H${br}M${bl} ${foot - 34}H${br}`, HALL_LIT, 1.3, { opacity: 0.5 }),
    line(range(24).map((i) => seg(bl + 20 + i * 40, top + 8, bl + 20 + i * 40, top + 24)).join(''), HALL_DARK, 3, { opacity: 0.6 }),
    // The names: row rules, year marks, notches and name lines, cut in and catching the light on their lower lips.
    line(rules, CARVE, 1, { opacity: 0.35 }),
    line(roundels + marks + names, HALL_LIT, 1, { opacity: 0.35, transform: 'translate(0.8 1.4)' }),
    line(roundels + marks, CARVE, 2),
    path(notches, CARVE),
    line(notches, HALL_LIT, 1, { opacity: 0.35, transform: 'translate(0.8 1.2)' }),
    line(names, CARVE, 1.9),
    path(chisel, '#45423c'),
    line(hack, '#26241f', 1.6),
    line(hack, HALL_LIT, 1, { opacity: 0.45, transform: 'translate(1 1.5)' }),
    line(chisel, '#2a2824', 1.4),
    ...(rubbed ? [path(chisel, '#16140f', { opacity: 0.55 }), path(ghost.lit + ghost.dark, '#8a8477', { opacity: 0.6 }), line(ghost.rings, '#8a8477', 1, { opacity: 0.6 })] : []),
    path(chips, '#8a857a'),
    line(box(w.x, w.y, w.w, w.h - 4), RIM, 2, { opacity: 0.55 }),
    // The floor.
    path(`M${P(...L(edge, foot))}L${P(...L(1, foot))}H${br}L${P(...R(edge, foot))}V910H-10Z`, 'url(#adva-nh-floor)'),
    line(floorJ, '#121110', 1.8, { opacity: 0.8 }),
    line(`M${P(...L(edge, foot))}L${P(...L(1, foot))}H${br}L${P(...R(edge, foot))}`, '#0c0b0a', 3),
    path(`M${VX - 70} ${foot}L${VX + 70} ${foot}L${VX + 190} 910L${VX - 190} 910Z`, HALL_LIT, { opacity: 0.05 }),
    // The founding stone.
    ellipse(scx + 30, fs.y + fs.h - 4, 150, 16, SHADOW, { opacity: 0.55 }),
    path(`M${fs.x} ${fs.y + fs.h}V${sFoot}H${fs.x + fs.w + 8}L${fs.x + fs.w + 16} ${sFoot + 8}V${fs.y + fs.h}Z`, '#575249'),
    line(`M${fs.x} ${sFoot + 1}H${fs.x + fs.w + 8}`, HALL_LIT, 1.4, { opacity: 0.5 }),
    path(side, '#45413a'),
    path(face, 'url(#adva-nh-stele)'),
    line(border + insRule, '#3a372f', 2.2),
    line(border, HALL_LIT, 1, { opacity: 0.4, transform: 'translate(1 1.5)' }),
    line(rose.rings, '#3a372f', 2.4),
    path(rose.dark, '#4b473e'),
    path(rose.lit, '#a69e8c'),
    line(rose.lit + rose.dark, '#2f2c25', 1.1),
    path(ell(scx, sTop + 96, 6, 6), '#2f2c25'),
    line(inscription, '#2c2922', 1.8),
    line(inscription, HALL_LIT, 0.9, { opacity: 0.4, transform: 'translate(0.8 1.3)' }),
    line(face.slice(0, -1), RIM, 2.4, { opacity: 0.7 }),
    // The stair down.
    stairWell(sl, sr, nearY, farY, inset, 9, 9132),
    path(`M${sl} ${nearY}L${sr} ${nearY}L${sr - inset} ${farY}L${sl + inset} ${farY}Z`, 'url(#adva-nh-stairglow)'),
    ellipse(VX, farY + 10, 170, 46, 'url(#adva-nh-hum)'),
    line(hum, '#ffc27a', 1.3, { opacity: 0.22 }),
    path(curbL + curbR, '#5a564e'),
    line(`M${sl - 26} ${nearY}L${sl + inset - 16} ${farY - 8}M${sr + 26} ${nearY}L${sr - inset + 16} ${farY - 8}`, HALL_LIT, 1.4, { opacity: 0.5 }),
    line(rails, IRON, 4),
    line(`M${sl - 14} ${nearY - 62}L${sl + inset - 8} ${farY - 48}M${sr + 14} ${nearY - 62}L${sr - inset + 8} ${farY - 48}`, IRON_LIT, 1, { opacity: 0.45 }),
    line(`M${sl + inset} ${farY}H${sr - inset}M${sl} ${nearY}L${sl + inset} ${farY}M${sr} ${nearY}L${sr - inset} ${farY}`, RIM, 2.2, { opacity: 0.6 }),
    // The lectern.
    ellipse(lcx + 10, lc.y + lc.h + 2, 90, 10, SHADOW, { opacity: 0.55 }),
    path(base, PANEL_DARK),
    path(column, PANEL),
    line(`M${lcx - 14} ${deskF + 14}v${lc.y + lc.h - deskF - 38}`, PANEL_LIT, 1.2, { opacity: 0.5 }),
    path(`M${lcx - 30} ${deskF + 12}l14 30h32l14 -30Z`, PANEL_DARK),
    path(desk, 'url(#adva-nh-desk)'),
    path(box(lc.x + 4, deskF, lc.w - 8, 12), PANEL),
    line(`M${lc.x + 4} ${deskF + 1}h${lc.w - 8}`, PANEL_LIT, 1.4, { opacity: 0.6 }),
    path(sheetTop, VELLUM),
    line(sheetEdges, VELLUM_EDGE, 1.2),
    ...(vellumGone ? [] : [path(looseSheet, '#ebe2cc'), line(looseSheet, VELLUM_EDGE, 1)]),
    path(`M${lc.x + 30} ${deskB - 2}h22v-12h-22Z`, '#1c1a17'),
    path(ell(lc.x + 41, deskB - 14, 11, 3), '#2c2a26'),
    line(`M${lc.x + 60} ${deskF + 6}l60 -3`, OAK_LIT, 2.4, { opacity: 0.8 }),
    line(desk.slice(0, -1) + `M${lc.x + 4} ${deskF + 12}h${lc.w - 8}`, RIM, 2, { opacity: 0.65 }),
    // The brazier.
    ellipse(bcx, bz.y + bz.h - 8, 120, 14, SHADOW, { opacity: 0.55 }),
    path(ell(bcx + 10, bz.y + bz.h - 14, 60, 8), ASH_GREY, { opacity: 0.3 }),
    line(backLeg, '#1c1e21', 6),
    line(legs, '#2a2d31', 7),
    line(legs, IRON_LIT, 1.1, { opacity: 0.45, transform: 'translate(-2 -1)' }),
    path(stem, '#2a2d31'),
    line(`M${bcx - 6} ${rimY + 50}V${rimY + 104}`, IRON_LIT, 1, { opacity: 0.45 }),
    path(heap, CHAR),
    path(lumps, '#201e1c'),
    line(lumps, CHAR_LIT, 1, { opacity: 0.55 }),
    path(ell(bcx - 20, rimY - 30, 26, 6) + ell(bcx + 44, rimY - 16, 18, 4), ASH_GREY, { opacity: 0.4 }),
    line(sticks, CHAR, 6),
    line(sticks, CHAR_LIT, 1.1, { opacity: 0.6, transform: 'translate(0 -2)' }),
    ...(charcoalGone
      ? [path(ell(bcx + 56, rimY - 10, 12, 4), '#2d2a26'), path(ell(bcx + 60, rimY - 12, 6, 2), ASH_GREY, { opacity: 0.5 })]
      : [line(loose, CHAR, 7), line(loose, CHAR_LIT, 1.2, { opacity: 0.7, transform: 'translate(-1.5 -1.5)' }), line(loose, RIM, 1.4, { opacity: 0.55, transform: 'translate(-3 -2)' })]),
    path(bowl, 'url(#adva-nh-bowl)'),
    line(band, '#101214', 4, { opacity: 0.7 }),
    line(band, IRON_LIT, 1, { opacity: 0.35, transform: 'translate(0 -3)' }),
    line(`M${bcx - 92} ${rimY + 10}Q${bcx - 80} ${rimY + 44} ${bcx - 24} ${rimY + 50}`, IRON_LIT, 1.3, { opacity: 0.45 }),
    path(points, '#2a2d31'),
    line(ell(bcx, rimY, 96, 12), '#3a3e44', 5),
    line(`M${bcx - 96} ${rimY}A96 12 0 0 1 ${bcx + 96} ${rimY}`, IRON_LIT, 1.2, { opacity: 0.5 }),
    line(`M${bcx - 96} ${rimY}A96 12 0 0 0 ${bcx + 96} ${rimY}` + legs, RIM, 2, { opacity: 0.6 }),
    // The carried lamp, and the edges of the picture falling into shadow.
    ellipse(800, 860, 700, 380, 'url(#adva-nh-lamp)'),
    rect(0, 0, 1600, 900, 'url(#adva-nh-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 11: the guardian before the heart's gate

const GSTONE = '#6c6a64';
const GSTONE_DARK = '#3f3d39';
const GSTONE_LIT = '#aaa395';
const CORE = '#ffcf7e';
const CORE_HOT = '#fff4d8';
const CORE_DEEP = '#e08a3a';

/** One of the guardian's arms at its shoulder: rotation `a` of the upper arm (0 = hanging), `b` of the forearm against it. */
function guardianArm(a: number, b: number, open: boolean): SVGGElement {
  const joint = open ? 'url(#adva-hg-joint)' : '#2b2926';
  return g(
    { transform: `rotate(${a})` },
    path(ell(0, 0, 30, 30), joint),
    path('M-38 14Q-42 70 -32 142H32Q42 70 38 14Q0 -2 -38 14Z', GSTONE),
    line('M-38 60Q0 70 38 60M-36 104Q0 114 36 104', GSTONE_DARK, 2),
    line('M-38 14Q-42 70 -32 142', GSTONE_LIT, 1.6, { opacity: 0.55 }),
    g(
      { transform: `translate(0 160) rotate(${b})` },
      path(ell(0, -6, 26, open ? 22 : 12), joint),
      ...(open ? [] : [line('M-22 -4q22 6 44 0', CORE_DEEP, 1.6, { opacity: 0.7 })]),
      path(ell(0, -6, 9, 9), IRON),
      path('M-34 6L34 6L42 122L-42 122Z', GSTONE),
      path('M-36 40L36 40L38 60L-38 60Z', IRON),
      path(range(5).map((i) => ell(-28 + i * 14, 50, 2.2, 2.2)).join(''), IRON_LIT, { opacity: 0.6 }),
      line('M-34 6L-42 122', GSTONE_LIT, 1.6, { opacity: 0.55 }),
      path('M-56 122h112l-6 84q-50 10 -100 0Z', '#5d5b55'),
      line('M-28 124v40M0 124v44M28 124v40M-52 166h104', GSTONE_DARK, 2.2),
      line('M-56 122l6 84', GSTONE_LIT, 1.6, { opacity: 0.5 })
    )
  );
}

/**
 * The dam's guardian: a giant built like the dam itself, of dressed blocks bound with riveted iron, a capstone
 * head with a glowing slit, and in its cracked chest a glowing core. Feet at the origin, about 640 tall.
 * Poses: 0 one arm raised (its joints open and glowing), 1 both fists lifted over its head, 2 leaning in, fists
 * grinding the floor.
 */
function guardianStone(pose: number): SVGGElement {
  const dy = pose === 1 ? 46 : pose === 2 ? 70 : 0;
  const lean = pose === 2 ? 9 : 0;
  const arms: readonly [number, number, number, number] = pose === 0 ? [124, 28, 8, -4] : pose === 1 ? [196, 62, 196, 62] : [14, -16, 2, 8];
  const spread = pose === 2 ? 34 : pose === 1 ? 14 : 0;
  // Legs from the hips (which sink when it crouches) through the knees to fixed feet.
  const hipY = -262 + dy;
  const kneeY = -140 + dy * 0.45;
  const leg = (sx: number): string => {
    const hx = sx * 72;
    const kx = sx * (84 + spread);
    const fx = sx * (92 + spread * 0.6);
    return poly([[hx - 44, hipY], [hx + 44, hipY], [kx + 40, kneeY], [fx + 36, -30], [fx - 36, -30], [kx - 40, kneeY]]);
  };
  const knees = ell(-(84 + spread), kneeY, 30, 14) + ell(84 + spread, kneeY, 30, 14);
  const feetD = [-1, 1]
    .map((sx) => {
      const fx = sx * (92 + spread * 0.6);
      return `M${fx - 66} 0L${fx - 56} -34H${fx + 56}L${fx + 66} 0Z`;
    })
    .join('');
  const torso = 'M-150 -520Q-176 -420 -122 -300H122Q176 -420 150 -520Q0 -548 -150 -520Z';
  const courses =
    'M-160 -470Q0 -486 160 -470M-166 -420Q0 -432 166 -420M-160 -370Q0 -380 160 -370M-142 -330Q0 -338 142 -330' +
    'M-80 -520V-470M40 -522V-470M-20 -470V-420M100 -470V-420M-110 -420V-370M60 -420V-370M-40 -370V-330M90 -370V-330';
  const chestCracks = 'M-22 -470L-6 -446L-30 -428L-8 -404L-24 -380M-6 -446L24 -436L16 -412L40 -396M-8 -404L18 -396L8 -370M-30 -428L-58 -420L-70 -392';
  const head = 'M-62 -528L62 -528L72 -598L44 -644L-44 -644L-72 -598Z';
  const shoulders = ell(-170, -500, 58, 50) + ell(170, -500, 58, 50);
  const bands = 'M-160 -492Q0 -508 160 -492L162 -478Q0 -494 -162 -478Z M-128 -312H128L126 -298H-126Z';
  const rivets = range(11).map((i) => ell(-140 + i * 28, -486 + Math.abs(i - 5) * 0.8, 3, 3)).join('') + range(9).map((i) => ell(-112 + i * 28, -305, 2.6, 2.6)).join('');
  return g(
    {},
    path(leg(-1) + leg(1), GSTONE),
    line(`M${-72 - 44} ${hipY}L${-(84 + spread) - 40} ${kneeY}M${72 - 44} ${hipY}L${84 + spread - 40} ${kneeY}`, GSTONE_LIT, 1.6, { opacity: 0.5 }),
    line(`M-150 ${(hipY + kneeY) / 2}h80M70 ${(hipY + kneeY) / 2}h80M-150 -86h80M70 -86h80`, GSTONE_DARK, 2),
    path(knees, '#2b2926'),
    line(`M${-(84 + spread) - 24} ${kneeY}q24 7 48 0M${84 + spread - 24} ${kneeY}q24 7 48 0`, CORE, 1.6, { opacity: 0.7 }),
    path(feetD, '#55534d'),
    line(feetD, GSTONE_DARK, 2),
    g(
      { transform: `translate(0 ${dy}) rotate(${lean} 0 -262)` },
      path('M-122 -312H122L112 -258H-112Z', '#5a5852'),
      line('M-60 -312V-258M0 -312V-258M60 -312V-258', GSTONE_DARK, 2),
      ellipse(0, -420, 120, 110, 'url(#adva-hg-chest)'),
      path(torso, GSTONE),
      line(courses, GSTONE_DARK, 2),
      line(courses, GSTONE_LIT, 1, { opacity: 0.3, transform: 'translate(1 2)' }),
      path('M-120 -470h4v80h-4Z M70 -500h3v62h-3Z M112 -420h4v74h-4Z M-64 -366h3v40h-3Z M24 -330h3v26h-3Z', '#2f2d29', { opacity: 0.4 }),
      path(ell(-104, -360, 10, 5) + ell(-96, -352, 6, 3) + ell(128, -452, 8, 4) + ell(40, -500, 7, 3), '#66704f', { opacity: 0.55 }),
      line(chestCracks, CORE_DEEP, 7),
      line(chestCracks, CORE, 3),
      line(chestCracks, CORE_HOT, 1.2),
      path('M-16 -444L-2 -462L12 -444L-2 -426Z', CORE_HOT),
      path(bands, IRON),
      path(rivets, IRON_LIT, { opacity: 0.7 }),
      line('M-150 -520Q-176 -420 -122 -300', GSTONE_LIT, 2, { opacity: 0.55 }),
      // The head: a capstone, the glowing slit, a jaw block.
      path('M-34 -540h68v20h-68Z', GSTONE_DARK),
      path(head, '#77746d'),
      line('M0 -644V-604M-44 -644L-30 -604H30L44 -644', GSTONE_DARK, 2),
      path('M-46 -590H46L40 -578H-40Z', '#151311'),
      path('M-38 -588H38L34 -581H-34Z', CORE),
      line('M-30 -585H30', CORE_HOT, 1.6),
      path('M-58 -560H58L52 -530H-52Z', '#57554f'),
      line('M-62 -528L-72 -598L-44 -644', GSTONE_LIT, 1.8, { opacity: 0.6 }),
      g({ transform: 'translate(-175 -500)' }, guardianArm(arms[0], arms[1], pose === 0)),
      g({ transform: 'translate(175 -500) scale(-1 1)' }, guardianArm(arms[2], arms[3], false)),
      path(shoulders, '#64625c'),
      line('M-226 -500a58 50 0 0 1 106 -30M114 -530a58 50 0 0 1 112 30', GSTONE_LIT, 1.8, { opacity: 0.55 }),
      line('M-214 -470q40 -20 90 -6M124 -476q50 -14 90 6', IRON, 6),
      line(torso + head, RIM, 2, { opacity: 0.5 })
    )
  );
}

/** The bare core: a glowing heart in six shell plates. 0 opened (plates thrown wide), 1 gathering a flare, 2 throbbing a pulse. */
function guardianCore(pose: number): SVGGElement {
  const out = pose === 0 ? 46 : pose === 1 ? 2 : 10;
  const turn = pose === 1 ? 30 : 0;
  const ang = (i: number, d: number): number => ((i * 60 + d + turn) * Math.PI) / 180;
  const plates = range(6)
    .map((i) => {
      const a0 = ang(i, 6);
      const a1 = ang(i, 54);
      const am = (a0 + a1) / 2;
      const ox = out * Math.cos(am);
      const oy = out * Math.sin(am);
      return (
        `M${P(ox + 48 * Math.cos(a0), oy + 48 * Math.sin(a0))}L${P(ox + 82 * Math.cos(a0), oy + 82 * Math.sin(a0))}` +
        `A82 82 0 0 1 ${P(ox + 82 * Math.cos(a1), oy + 82 * Math.sin(a1))}L${P(ox + 48 * Math.cos(a1), oy + 48 * Math.sin(a1))}` +
        `A48 48 0 0 0 ${P(ox + 48 * Math.cos(a0), oy + 48 * Math.sin(a0))}Z`
      );
    })
    .join('');
  const plateLit = range(6)
    .map((i) => {
      const a0 = ang(i, 6);
      const a1 = ang(i, 54);
      const am = (a0 + a1) / 2;
      const ox = out * Math.cos(am);
      const oy = out * Math.sin(am);
      return `M${P(ox + 50 * Math.cos(a0), oy + 50 * Math.sin(a0))}A50 50 0 0 1 ${P(ox + 50 * Math.cos(a1), oy + 50 * Math.sin(a1))}`;
    })
    .join('');
  const studs = range(6)
    .map((i) => {
      const am = ang(i, 30);
      return ell((out + 66) * Math.cos(am), (out + 66) * Math.sin(am), 4, 4);
    })
    .join('');
  const ribs = range(6)
    .map((i) => {
      const am = ang(i, 30);
      return seg((out + 52) * Math.cos(am), (out + 52) * Math.sin(am), (out + 80) * Math.cos(am), (out + 80) * Math.sin(am));
    })
    .join('');
  const extra: SVGElement[] = [];
  if (pose === 0) {
    // Opened: steady rays through the wide gaps.
    const rays = range(6)
      .map((i) => {
        const a = ang(i, 0);
        return seg(58 * Math.cos(a), 58 * Math.sin(a), 160 * Math.cos(a), 160 * Math.sin(a));
      })
      .join('');
    extra.push(line(rays, CORE, 6, { opacity: 0.45 }), line(rays, CORE_HOT, 1.8, { opacity: 0.85 }));
  } else if (pose === 1) {
    // Gathering: streaks of light drawn in from all round towards the closed shell.
    const streaks = range(16)
      .map((i) => {
        const a = (i * Math.PI) / 8 + 0.1;
        const r0 = 120 + hash(i, 9201) * 40;
        const rr = r0 + 60 + hash(i, 9202) * 70;
        const c = P(r0 * Math.cos(a), r0 * Math.sin(a));
        return seg(rr * Math.cos(a), rr * Math.sin(a), r0 * Math.cos(a), r0 * Math.sin(a)) + `M${c}l${r1(10 * Math.cos(a + 2.6))} ${r1(10 * Math.sin(a + 2.6))}M${c}l${r1(10 * Math.cos(a - 2.6))} ${r1(10 * Math.sin(a - 2.6))}`;
      })
      .join('');
    extra.push(line(streaks, CORE, 2.4, { opacity: 0.7 }), line(ell(0, 0, 100, 100), CORE_HOT, 2.4, { opacity: 0.6 }), line(ell(0, 0, 110, 110), CORE, 1.4, { opacity: 0.45, 'stroke-dasharray': '6 10' }));
  } else {
    // Throbbing: rings swelling out from it.
    extra.push(line(ell(0, 0, 118, 118) + ell(0, 0, 164, 164), CORE, 3, { opacity: 0.45 }), line(ell(0, 0, 222, 222), CORE, 2, { opacity: 0.22 }));
  }
  const coreR = pose === 0 ? 46 : pose === 1 ? 28 : 40;
  return g(
    {},
    ellipse(0, 0, 260, 260, 'url(#adva-hg-coreglow)', { opacity: pose === 1 ? 1 : 0.8 }),
    ...extra,
    path(ell(0, 0, coreR, coreR), 'url(#adva-hg-orb)'),
    path(ell(0, 0, coreR * 0.4, coreR * 0.4), CORE_HOT),
    path(plates, '#4e4c47'),
    line(plates, '#24221f', 2),
    line(plateLit, CORE, 1.8, { opacity: 0.75 }),
    line(ribs, '#24221f', 1.4),
    path(studs, IRON_LIT)
  );
}

/** The broken shell on the floor: chunks of the torso and limbs, the capstone head on its side, the feet still standing. */
function brokenShell(glowing: boolean): SVGGElement {
  const chunks =
    'M-262 0L-252 -64L-196 -108L-128 -96L-104 -40L-110 0Z' +
    'M-118 0L-96 -86L-30 -132L40 -118L72 -60L60 0Z' +
    'M48 0L66 -70L130 -100L196 -78L214 -30L206 0Z' +
    'M200 0L218 -52L270 -60L300 -20L296 0Z';
  const joints = 'M-240 -40L-150 -60L-110 -40M-60 -110L-40 -40M10 -124L20 -60L66 -48M110 -90L120 -30M150 -94L200 -40M236 -54L250 0';
  const innerCracks = 'M-180 -96L-170 -70L-190 -50M-20 -120L-10 -96L-28 -80L-14 -60M150 -88L140 -64L160 -46';
  const head = 'M-62 -528L62 -528L72 -598L44 -644L-44 -644L-72 -598Z';
  return g(
    {},
    ellipse(0, -6, 340, 34, SHADOW, { opacity: 0.6 }),
    path('M-158 0L-148 -34H-36L-26 0Z M26 0L36 -34H148L158 0Z', '#55534d'),
    path('M-140 -34L-138 -88L-112 -100L-84 -84L-60 -96L-46 -34Z M50 -34L56 -100L80 -86L108 -104L132 -90L140 -34Z', GSTONE),
    path(chunks, GSTONE),
    line(joints, GSTONE_DARK, 2),
    line('M-262 0L-252 -64L-196 -108M-118 0L-96 -86L-30 -132M48 0L66 -70L130 -100', GSTONE_LIT, 1.8, { opacity: 0.55 }),
    path('M-110 -74L-40 -112L-30 -98L-100 -60Z M70 -64L140 -92L146 -80L76 -52Z', IRON),
    line(innerCracks, glowing ? CORE_DEEP : '#26241f', glowing ? 4 : 2.4, { opacity: glowing ? 0.8 : 1 }),
    g({ transform: 'translate(250 -84) rotate(96) scale(0.8) translate(0 586)' }, path(head, '#77746d'), path('M-46 -590H46L40 -578H-40Z', '#151311'), line('M0 -644V-604', GSTONE_DARK, 2)),
    g({ transform: 'translate(-300 -18) rotate(-78)' }, path('M-34 6L34 6L42 122L-42 122Z', GSTONE), path('M-36 40L36 40L38 60L-38 60Z', IRON), line('M-34 6L-42 122', GSTONE_LIT, 1.6, { opacity: 0.55 })),
    path('M-30 10l6 -40h52l10 40Z', '#5d5b55'),
    path(pebbles(-330, 340, -20, 16, 30, 9210, 9), '#57554f'),
    path(pebbles(-300, 300, -14, 18, 22, 9211, 4), GSTONE_LIT, { opacity: 0.4 })
  );
}

function heartGate(state: Readonly<AdventureState>): SVGGElement {
  const s = LATE_SHAPES['heart-gate'];
  const broken = isSet(state, 'stone-broken');
  const gone = isSet(state, 'guardian-gone');
  const stoneStep = Math.max(0, Math.min(2, state.flags['stone-step'] ?? 0));
  const coreStep = Math.max(0, Math.min(2, state.flags['core-step'] ?? 0));
  const floorY = 760;
  const gd = s.guardian;
  const gx = gd.x + gd.w / 2;

  // The great gate: a round-headed arch, two iron-plated leaves, or open on the dark of the heart.
  const ga = s.gate;
  const gw = ga.w;
  const gSpring = ga.y + gw / 2;
  const gBottom = floorY;
  const opening = `M${ga.x} ${gBottom}V${gSpring}A${gw / 2} ${gw / 2} 0 0 1 ${ga.x + gw} ${gSpring}V${gBottom}Z`;
  const gm = ga.x + gw / 2;
  const plates = range(6).map((i) => seg(ga.x, gSpring - 60 + i * 76, ga.x + gw, gSpring - 60 + i * 76)).join('');
  const rivets = range(6)
    .map((i) =>
      range(9)
        .map((k) => ell(ga.x + 16 + k * 31, gSpring - 66 + i * 76, 3, 3))
        .join('')
    )
    .join('');
  const studsV = range(9)
    .map((k) => ell(gm - 8, gSpring - 30 + k * 44, 2.6, 2.6) + ell(gm + 8, gSpring - 30 + k * 44, 2.6, 2.6))
    .join('');
  const leafL = `M${ga.x} ${gBottom}V${gSpring}L${ga.x + 26} ${gSpring + 16}V${gBottom - 10}Z`;
  const leafR = `M${ga.x + gw} ${gBottom}V${gSpring}L${ga.x + gw - 26} ${gSpring + 16}V${gBottom - 10}Z`;
  const innerChains = heavyChain(gm - 60, ga.y + 20, gm - 70, gBottom - 200, gm - 54, gBottom - 60, 9) + heavyChain(gm + 50, ga.y + 30, gm + 44, gBottom - 260, gm + 60, gBottom - 120, 7);

  // The niche the guardian stood in, the girders of the heart's outer chamber, chains hanging from them.
  const nx = gx - 300;
  const nw = 600;
  const nSpring = 330;
  const nry = (nw / 2) * 0.75;
  const niche = `M${nx} ${floorY}V${nSpring}A${nw / 2} ${nry} 0 0 1 ${nx + nw} ${nSpring}V${floorY}Z`;
  const nicheJ = range(13)
    .map((i) => {
      const a = (Math.PI * (i + 0.5)) / 13;
      return seg(gx - (nw / 2) * Math.cos(a), nSpring - nry * Math.sin(a), gx - (nw / 2 + 40) * Math.cos(a), nSpring - (nry + 40) * Math.sin(a));
    })
    .join('');
  const girderRivets = range(40)
    .map((i) => ell(10 + i * 40, 64, 3, 3) + ell(30 + i * 40, 84, 3, 3))
    .join('');
  const struts = range(8)
    .map((i) => `M${i * 220 - 20} 92L${i * 220 + 90} 56M${i * 220 + 90} 92L${i * 220 + 200} 56`)
    .join('');
  const hangChains = heavyChain(400, 92, 380, 260, 420, 380, 10) + heavyChain(1160, 92, 1190, 220, 1150, 300, 10);

  // The way back up: an arch on the left with steps rising into faint warm light.
  const ax = 70;
  const aw = 190;
  const aSpring = 530;
  const stepsD = range(7)
    .map((i) => box(ax + 10 + i * 6, floorY - 20 - i * 22, aw - 20 - i * 12, 22))
    .join('');

  // Floor cracks from the guardian's blows: more of them once the fight has gone on.
  const impact = cracks(gx - 280, gx + 120, floorY + 10, floorY + 110, broken ? 12 : 7, 9220);
  const floorJ = flagstones(floorY, 800, 360, 9221);
  const wallJ = masonry(0, 92, 1600, floorY - 92, 58, 150, 9226);

  // Grinding throws grit and sparks from its fists.
  const sparks = range(14)
    .map((i) => {
      const sx = gx + (i % 2 ? 150 : -150) + (hash(i, 9222) - 0.5) * 50;
      const a = -Math.PI / 2 + (hash(i, 9223) - 0.5) * 2.4;
      const l = 20 + hash(i, 9224) * 46;
      return seg(sx, floorY - 8, sx + l * Math.cos(a), floorY - 8 + l * Math.sin(a));
    })
    .join('');

  const guardianEl: SVGElement[] = gone
    ? [g({ transform: `translate(${gx} ${floorY})` }, brokenShell(false))]
    : broken
      ? [
          g({ transform: `translate(${gx} ${floorY})` }, brokenShell(true)),
          ...(coreStep === 2 ? [line(ell(gx, floorY + 20, 200, 26) + ell(gx, floorY + 34, 330, 44), CORE, 2.4, { opacity: 0.4 }), line(ell(gx, floorY + 48, 470, 62), CORE, 1.6, { opacity: 0.2 })] : []),
          g({ transform: `translate(${gx} ${floorY - 330})` }, guardianCore(coreStep), line(ell(0, 0, 92, 92), RIM, 2, { opacity: 0.5 }))
        ]
      : [
          ellipse(gx, floorY + 4, 230, 22, SHADOW, { opacity: 0.6 }),
          g({ transform: `translate(${gx} ${floorY}) scale(0.92)` }, guardianStone(stoneStep)),
          ...(stoneStep === 2 ? [line(sparks, CORE, 1.8, { opacity: 0.85 }), path(pebbles(gx - 220, gx + 220, floorY - 4, floorY + 20, 16, 9225, 6), '#7a776f')] : [])
        ];

  return g(
    { class: 'adva-heart-gate' },
    defs(
      linear('adva-hg-wall', [[0, '#25272b'], [1, '#34363b']]),
      linear('adva-hg-floor', [[0, '#35363a'], [1, '#141518']]),
      linear('adva-hg-niche', [[0, '#121316'], [1, '#22242a']]),
      linear('adva-hg-leaf', [[0, '#2b2f35'], [0.5, '#3c4148'], [1, '#262a30']], false),
      linear('adva-hg-dark', [[0, '#040506'], [1, '#0d0f12']]),
      linear('adva-hg-stairs', [[0, '#5a4a38'], [1, '#2a2622']]),
      radial('adva-hg-chest', [[0, CORE_HOT, 0.9], [0.4, CORE, 0.5], [1, CORE, 0]]),
      radial('adva-hg-joint', [[0, CORE_HOT], [0.6, CORE], [1, CORE_DEEP]]),
      radial('adva-hg-orb', [[0, CORE_HOT], [0.55, CORE], [1, CORE_DEEP]]),
      radial('adva-hg-coreglow', [[0, CORE, 0.5], [0.4, CORE, 0.16], [1, CORE, 0]]),
      radial('adva-hg-warm', [[0, '#ffcf86', 0.3], [1, '#ffcf86', 0]]),
      radial('adva-hg-lamp', CARRIED_GLOW),
      radial('adva-hg-vignette', VIGNETTE),
      clip('adva-hg-gate', opening),
      clip('adva-hg-arch', `M${ax} ${floorY}V${aSpring}A${aw / 2} ${aw / 2} 0 0 1 ${ax + aw} ${aSpring}V${floorY}Z`)
    ),
    // Walls of great blocks, the girders overhead and the chains hanging from them.
    rect(0, 0, 1600, floorY, 'url(#adva-hg-wall)'),
    line(wallJ, '#16171a', 2),
    line(wallJ, WALL_LIT, 1, { opacity: 0.12, transform: 'translate(1.5 2)' }),
    path(box(-10, -10, 1620, 66), '#0e0f11'),
    line(struts, '#1d2024', 8),
    path(box(-10, 56, 1620, 36), '#2a2e34'),
    path(girderRivets, IRON_LIT, { opacity: 0.4 }),
    line('M-10 57H1610', IRON_LIT, 1.4, { opacity: 0.4 }),
    line(hangChains, '#121417', 5),
    line(hangChains, IRON_LIT, 1, { opacity: 0.4, transform: 'translate(-1 -1)' }),
    path('M404 380l-14 24q14 12 28 0Z M1154 300l-14 24q14 12 28 0Z', '#1d2024'),
    // A pipe along the wall with its flanges.
    path(box(-10, 160, 1620, 34), '#2c3036'),
    path(range(9).map((i) => box(40 + i * 190, 152, 16, 50)).join(''), '#22262b'),
    line('M-10 162H1610', IRON_LIT, 1.2, { opacity: 0.35 }),
    // The guardian's niche.
    path(niche, 'url(#adva-hg-niche)'),
    line(`M${nx - 20} ${floorY}V${nSpring}A${nw / 2 + 20} ${nry + 20} 0 0 1 ${nx + nw + 20} ${nSpring}V${floorY}`, '#3c3f46', 40),
    line(nicheJ, '#1c1e22', 2),
    line(`M${nx - 40} ${floorY}V${nSpring}A${nw / 2 + 40} ${nry + 40} 0 0 1 ${nx + nw + 40} ${nSpring}V${floorY}`, WALL_LIT, 1.4, { opacity: 0.3 }),
    ellipse(gx, 420, 300, 300, 'url(#adva-hg-warm)', { opacity: gone ? 0.2 : broken ? 1 : 0.7 }),
    // The way back up.
    archRing(ax, aw, aSpring, floorY, 30, 9, '#3c3f46'),
    g(
      { 'clip-path': 'url(#adva-hg-arch)' },
      rect(ax, aSpring - aw / 2, aw, floorY, '#0b0c0e'),
      path(stepsD, 'url(#adva-hg-stairs)'),
      line(range(7).map((i) => seg(ax + 10 + i * 6, floorY - 20 - i * 22, ax + aw - 10 - i * 6, floorY - 20 - i * 22)).join(''), '#c9a36e', 1.2, { opacity: 0.4 }),
      ellipse(ax + aw / 2, aSpring - 40, 120, 90, 'url(#adva-hg-warm)')
    ),
    // The floor.
    rect(0, floorY, 1600, 900 - floorY, 'url(#adva-hg-floor)'),
    line(floorJ, '#0c0d0f', 2, { opacity: 0.9 }),
    line(`M0 ${floorY}H1600`, '#0a0b0c', 4),
    line(impact, '#08090a', 2.4),
    line(impact, WALL_LIT, 1, { opacity: 0.18, transform: 'translate(1 2)' }),
    // The gate.
    archRing(ga.x, gw, gSpring, gBottom, 46, 13, '#4a4e56'),
    ...(gone
      ? [
          g(
            { 'clip-path': 'url(#adva-hg-gate)' },
            rect(ga.x, ga.y, gw, gBottom - ga.y, 'url(#adva-hg-dark)'),
            line(innerChains, '#2a2e34', 4),
            line(innerChains, IRON_LIT, 1, { opacity: 0.25 }),
            path(`M${ga.x + 40} ${gBottom}L${gm - 20} ${gBottom - 70}H${gm + 20}L${ga.x + gw - 40} ${gBottom}Z`, '#1a1c20'),
            path(leafL + leafR, 'url(#adva-hg-leaf)'),
            line(`M${ga.x + 26} ${gSpring + 16}V${gBottom - 10}M${ga.x + gw - 26} ${gSpring + 16}V${gBottom - 10}`, IRON_LIT, 1.4, { opacity: 0.5 })
          )
        ]
      : [
          g(
            { 'clip-path': 'url(#adva-hg-gate)' },
            rect(ga.x, ga.y, gw, gBottom - ga.y, 'url(#adva-hg-leaf)'),
            line(plates, '#1a1d21', 2.4),
            line(plates, IRON_LIT, 1, { opacity: 0.3, transform: 'translate(0 2)' }),
            path(rivets + studsV, IRON_LIT, { opacity: 0.5 }),
            line(`M${gm} ${ga.y}V${gBottom}`, '#101215', 4),
            path(ell(gm, gSpring + 150, 62, 62), '#30353c'),
            line(ell(gm, gSpring + 150, 62, 62), '#15171a', 3),
            line(keepersMark(gm, gSpring + 150, 38), '#15171a', 5),
            line(keepersMark(gm, gSpring + 150, 38), IRON_LIT, 1.2, { opacity: 0.5, transform: 'translate(-1 -1.5)' }),
            path(`M${gm - 70} ${gBottom - 150}h140v18h-140Z`, '#1d2024'),
            line(`M${gm - 70} ${gBottom - 150}h140`, IRON_LIT, 1, { opacity: 0.4 })
          )
        ]),
    path(box(ga.x - 50, gBottom, gw + 100, 12), '#4a4e56'),
    line(opening.slice(0, -1), RIM, 2.4, { opacity: 0.7 }),
    // The guardian.
    ...guardianEl,
    ellipse(800, 880, 700, 320, 'url(#adva-hg-lamp)'),
    rect(0, 0, 1600, 900, 'url(#adva-hg-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 11: the counterweight chamber

const LENS = '#e6f2ea';
const LENS_GLOW: readonly Stop[] = [[0, '#f4fbf4', 0.5], [0.3, '#dcefe4', 0.16], [1, '#dcefe4', 0]];

/** A cast-iron kettle weight standing on `base`: a tapered body, a lifting eye on top, n notches cut in its shoulder. */
function ironWeight(cx: number, base: number, w: number, h: number, n: number): { body: string; lit: string; grooves: string; eye: string; eyeTop: number } {
  const t = base - h;
  const body = `M${P(cx - w / 2, base)}L${P(cx - w * 0.44, t + h * 0.22)}Q${P(cx - w * 0.4, t)} ${P(cx - w * 0.22, t)}H${r1(cx + w * 0.22)}Q${P(cx + w * 0.4, t)} ${P(cx + w * 0.44, t + h * 0.22)}L${P(cx + w / 2, base)}Z`;
  const lit = `M${P(cx - w / 2 + 2, base - 2)}L${P(cx - w * 0.44 + 2, t + h * 0.22)}Q${P(cx - w * 0.4 + 2, t + 2)} ${P(cx - w * 0.22, t + 2)}H${r1(cx + w * 0.1)}`;
  const grooves = range(n)
    .map((i) => {
      const x = cx + (i - (n - 1) / 2) * 18;
      return `M${P(x - 6, t + 4)}L${P(x, t + 30)}L${P(x + 6, t + 4)}Z`;
    })
    .join('');
  const er = Math.max(10, w * 0.11);
  const eye = ell(cx, t - er * 0.8, er, er * 0.9);
  return { body, lit, grooves, eye, eyeTop: t - er * 1.7 };
}

function heart(state: Readonly<AdventureState>): SVGGElement {
  const s = LATE_SHAPES.heart;
  const lit = isSet(state, 'heart-lit');
  const small = isSet(state, 'small-hung');
  const mid = isSet(state, 'mid-hung');
  const great = isSet(state, 'great-hung');
  const balanced = (small && mid && !great) || (great && !small && !mid);
  const light = !balanced && !great && !(small && mid);
  // The beam pivots on a trunnion near its left end (a steelyard): the stone load hangs from the short arm, the
  // weights from the long one. Too light and the load end sinks; too heavy and the weight end does.
  const tilt = balanced ? 0 : light ? -3.4 : 3.4;
  const rad = (tilt * Math.PI) / 180;
  const PX = 262;
  const PY = 330;
  const at = (dx: number, dy = 0): Pt => [PX + dx * Math.cos(rad) - dy * Math.sin(rad), PY + dx * Math.sin(rad) + dy * Math.cos(rad)];
  const floorY = 600;
  const soc = s.socket;
  const scx = soc.x + soc.w / 2;
  const scy = soc.y + 92;

  // The beam in its own frame (pivot at the origin): a riveted iron truss with chords, lattice and end caps.
  const bx0 = -150;
  const bx1 = s.beam.x + s.beam.w - PX;
  const chords = box(bx0, -34, bx1 - bx0, 16) + box(bx0, 18, bx1 - bx0, 16);
  let lattice = '';
  for (let x = bx0 + 20; x < bx1 - 70; x += 56) lattice += `M${x} -18L${x + 28} 18L${x + 56} -18`;
  const posts = range(Math.floor((bx1 - bx0) / 112))
    .map((i) => box(bx0 + 40 + i * 112, -18, 8, 36))
    .join('');
  const rivetsB = range(Math.floor((bx1 - bx0) / 24))
    .map((i) => ell(bx0 + 10 + i * 24, -26, 2.4, 2.4) + ell(bx0 + 10 + i * 24, 26, 2.4, 2.4))
    .join('');
  const hooks = {
    small: s['small-weight'].x + s['small-weight'].w / 2 - PX,
    mid: s['mid-weight'].x + s['mid-weight'].w / 2 - PX,
    great: s['great-weight'].x + s['great-weight'].w / 2 - PX,
    load: -120
  };
  const lugs = [hooks.small, hooks.mid, hooks.great, hooks.load].map((x) => `M${x - 10} 34h20l-4 16h-12Z`).join('');

  // The weights: hung on short chains from their lugs, or standing on the floor below, their chains hanging empty.
  const ws = [
    { id: 'small', hung: small, w: 96, h: 112, n: 1, rest: s['small-weight'].y + s['small-weight'].h - 4, drop: 80, hx: hooks.small },
    { id: 'mid', hung: mid, w: 124, h: 150, n: 2, rest: s['mid-weight'].y + s['mid-weight'].h - 4, drop: 72, hx: hooks.mid },
    { id: 'great', hung: great, w: 176, h: 214, n: 3, rest: s['great-weight'].y + s['great-weight'].h - 4, drop: 54, hx: hooks.great }
  ] as const;
  let wBody = '';
  let wLit = '';
  let wGroove = '';
  let wEye = '';
  let wChain = '';
  let wShadow = '';
  let hooksD = '';
  for (const wt of ws) {
    const [hx, hy] = at(wt.hx, 50);
    const base = wt.hung ? hy + wt.drop + wt.h : wt.rest;
    const iw = ironWeight(hx, base, wt.w, wt.h, wt.n);
    wBody += iw.body;
    wLit += iw.lit;
    wGroove += iw.grooves;
    wEye += iw.eye;
    if (wt.hung) {
      wChain += heavyChain(hx, hy, hx, (hy + iw.eyeTop) / 2, hx, iw.eyeTop, 6);
      hooksD += `M${P(hx - 8, iw.eyeTop - 2)}q8 12 16 0`;
    } else {
      // The empty chain hangs from its lug, its hook swinging free.
      const end = hy + 56;
      wChain += heavyChain(hx, hy, hx + 4, (hy + end) / 2, hx + 2, end, 6);
      hooksD += `M${P(hx + 2, end + 4)}v14q0 14 -12 14q-10 0 -10 -10`;
      wShadow += ell(hx, wt.rest + 2, wt.w * 0.7, 9);
    }
  }

  // The load: a dressed stone block on two chains from the short arm, three notches cut in its face.
  const [lx, ly] = at(hooks.load, 50);
  const lTop = ly + 60;
  const load = box(lx - 80, lTop, 160, 196);
  const loadJoints = seg(lx - 80, lTop + 66, lx + 80, lTop + 66) + seg(lx - 80, lTop + 132, lx + 80, lTop + 132) + seg(lx - 14, lTop + 66, lx - 14, lTop + 132) + seg(lx + 30, lTop + 132, lx + 30, lTop + 196) + seg(lx - 50, lTop + 132, lx - 50, lTop + 196);
  const loadNotches = range(3)
    .map((i) => `M${P(lx - 36 + i * 36 - 9, lTop + 6)}L${P(lx - 36 + i * 36, lTop + 44)}L${P(lx - 36 + i * 36 + 9, lTop + 6)}Z`)
    .join('');
  const loadChains = heavyChain(lx, ly, lx - 36, (ly + lTop) / 2, lx - 62, lTop, 6) + heavyChain(lx, ly, lx + 36, (ly + lTop) / 2, lx + 62, lTop, 6);

  // The inner gate: a portal of great stones with an iron grille, raised into its lintel when the beam is level.
  const ig = s['inner-gate'];
  const gx0 = ig.x + 30;
  const gx1 = ig.x + ig.w - 30;
  const gTop = ig.y + 70;
  const gBottom = ig.y + ig.h;
  const lift = balanced ? gBottom - gTop - 26 : 0;
  const pitch = (gx1 - gx0 - 28) / 6;
  const bars =
    range(7)
      .map((i) => seg(gx0 + 14 + i * pitch, gTop - lift, gx0 + 14 + i * pitch, gBottom - 6 - lift))
      .join('') +
    range(4)
      .map((i) => seg(gx0, gTop + 50 + i * 64 - lift, gx1, gTop + 50 + i * 64 - lift))
      .join('');
  const spikes = range(7)
    .map((i) => `M${P(gx0 + 8 + i * pitch, gBottom - 8 - lift)}l6 16l6 -16Z`)
    .join('');
  const portal = `M${ig.x} ${gBottom}V${ig.y + 20}H${ig.x + ig.w}V${gBottom}H${gx1}V${gTop}H${gx0}V${gBottom}Z`;
  const portalJ =
    range(8)
      .map((i) => seg(ig.x, ig.y + 60 + i * 42, gx0, ig.y + 60 + i * 42) + seg(gx1, ig.y + 40 + i * 42, ig.x + ig.w, ig.y + 40 + i * 42))
      .join('') +
    seg(ig.x, gTop, ig.x + ig.w, gTop) +
    seg(ig.x + ig.w / 2 - 40, ig.y + 20, ig.x + ig.w / 2 - 40, gTop) +
    seg(ig.x + ig.w / 2 + 40, ig.y + 20, ig.x + ig.w / 2 + 40, gTop);
  const [cbx, cby] = at(ig.x + ig.w / 2 - PX, 34);
  const gateChain = heavyChain(cbx, cby, ig.x + ig.w / 2 + 4, (cby + ig.y + 20) / 2 + (balanced ? 0 : 14), ig.x + ig.w / 2, ig.y + 14, 5);

  // The chamber: a dome whose ribs run up to the socket, its walls of great blocks.
  const spring = 300;
  const springXs = range(9).map((i) => -100 + i * 225);
  const ribs = springXs.map((x) => `M${x} ${spring}Q${r1(x + (scx - x) * 0.2)} 110 ${scx} ${scy - 40}`).join('');
  const rings = range(3)
    .map((k) => `M-20 ${spring - 50 - k * 70}Q${scx} ${spring - 190 - k * 90} 1620 ${spring - 50 - k * 70}`)
    .join('');
  const piers = springXs.map((x) => box(x - 22, spring, 44, floorY - spring)).join('');
  const caps = springXs.map((x) => box(x - 32, spring - 8, 64, 16)).join('');
  const floorJ = flagstones(floorY, 800, 380, 9301);
  const beamEl = (fill: string, detail: boolean): SVGGElement =>
    g(
      { transform: `translate(${PX} ${PY}) rotate(${tilt})` },
      path(chords, fill),
      ...(detail
        ? [
            line(lattice, '#2a2e34', 7),
            path(posts, '#2a2e34'),
            path(lugs, '#22262b'),
            path(rivetsB, IRON_LIT, { opacity: 0.55 }),
            path(box(bx1 - 18, -40, 22, 80) + box(bx0 - 4, -40, 22, 80), '#24282d'),
            line(`M${bx0} -33H${bx1}`, IRON_LIT, 1.4, { opacity: 0.55 }),
            line(`M${bx0} -34H${bx1}V34H${bx0}Z`, RIM, 2, { opacity: 0.6 })
          ]
        : [line(`M${bx0} -34H${bx1}`, WALL_LIT, 1.2, { opacity: 0.2 })])
    );
  const claws = range(6)
    .map((i) => {
      const a = (i * Math.PI) / 3;
      return `M${P(scx + 50 * Math.cos(a - 0.12), scy + 50 * Math.sin(a - 0.12))}L${P(scx + 66 * Math.cos(a), scy + 66 * Math.sin(a))}L${P(scx + 50 * Math.cos(a + 0.12), scy + 50 * Math.sin(a + 0.12))}Z`;
    })
    .join('');

  if (!lit)
    return g(
      { class: 'adva-heart' },
      defs(radial('adva-ht-lamp', CARRIED_GLOW), radial('adva-ht-vignette', VIGNETTE), radial('adva-ht-glint', [[0, '#9aa6b0', 0.22], [1, '#9aa6b0', 0]])),
      rect(0, 0, 1600, 900, '#050608'),
      line(ribs + rings, '#0b0c0f', 10),
      line(ribs, '#16191d', 1.2, { opacity: 0.6 }),
      path(`M-10 ${floorY}H1610V910H-10Z`, '#08090b'),
      line(floorJ, '#030304', 2, { opacity: 0.8 }),
      // The pier and the beam: only their shapes against the dark.
      path(box(PX - 46, PY + 20, 92, floorY - PY - 20), '#0c0e11'),
      beamEl('#111317', false),
      // The empty socket high above, a faint glint on its ring.
      ellipse(scx, scy, 120, 100, 'url(#adva-ht-glint)'),
      line(`M${scx} ${soc.y - 10}V${scy - 50}`, '#14171b', 10),
      path(ell(scx, scy, 50, 50) + ell(scx, scy, 34, 34), '#14171b', { 'fill-rule': 'evenodd' }),
      path(claws, '#14171b'),
      path(ell(scx, scy, 34, 34), '#020203'),
      line(`M${scx - 50} ${scy}A50 50 0 0 1 ${scx + 50} ${scy}`, WALL_LIT, 1.2, { opacity: 0.3 }),
      line(ell(scx, scy, 52, 52), RIM, 1.8, { opacity: 0.45 }),
      // The inner gate's shape, just made out.
      path(portal, '#0e1013'),
      line(bars, '#121418', 5),
      line(`M${gx0} ${gBottom}V${gTop}H${gx1}V${gBottom}`, RIM, 1.6, { opacity: 0.3 }),
      ellipse(800, 900, 520, 200, 'url(#adva-ht-lamp)'),
      rect(0, 0, 1600, 900, 'url(#adva-ht-vignette)')
    );

  const masonJ = masonry(0, 300, 1600, floorY - 300, 50, 140, 9302);
  return g(
    { class: 'adva-heart' },
    defs(
      linear('adva-ht-wall', [[0, '#1d2025'], [0.5, '#2d3037'], [1, '#33363d']]),
      linear('adva-ht-dome', [[0, '#121418'], [1, '#22252b']]),
      linear('adva-ht-floor', [[0, '#34363b'], [1, '#121316']]),
      linear('adva-ht-pass', [[0, '#120d09'], [1, '#2a1a0e']]),
      linear('adva-ht-iron', [[0, '#3c424a'], [1, '#22262c']]),
      linear('adva-ht-weight', [[0, '#343a42'], [1, '#191c20']], false),
      linear('adva-ht-load', [[0, '#6e6a61'], [1, '#4b4841']]),
      radial('adva-ht-lens', [[0, '#ffffff'], [0.5, LENS], [1, '#a9c8c0']]),
      radial('adva-ht-glow', LENS_GLOW),
      radial('adva-ht-pool', [[0, '#dcefe4', 0.2], [1, '#dcefe4', 0]]),
      radial('adva-ht-core', [[0, '#ffcf7e', 0.6], [1, '#ffcf7e', 0]]),
      radial('adva-ht-lamp', CARRIED_GLOW),
      radial('adva-ht-vignette', VIGNETTE),
      clip('adva-ht-portal', box(gx0, gTop, gx1 - gx0, gBottom - gTop))
    ),
    // The dome and its walls.
    rect(0, 0, 1600, floorY, 'url(#adva-ht-wall)'),
    line(masonJ, '#121417', 1.8),
    line(masonJ, WALL_LIT, 1, { opacity: 0.12, transform: 'translate(1.5 2)' }),
    path(`M-10 -10H1610V${spring}H-10Z`, 'url(#adva-ht-dome)'),
    line(rings, '#0c0d10', 3),
    line(rings, WALL_LIT, 1, { opacity: 0.12, transform: 'translate(0 3)' }),
    line(ribs, '#353941', 22),
    line(ribs, WALL_LIT, 1.4, { opacity: 0.35, transform: 'translate(-10 0)' }),
    line(ribs, SHADOW, 3, { opacity: 0.5, transform: 'translate(10 0)' }),
    path(piers, '#30333a'),
    line(springXs.map((x) => seg(x - 21, spring + 8, x - 21, floorY)).join(''), WALL_LIT, 1.2, { opacity: 0.3 }),
    path(caps, '#3d4048'),
    line(springXs.map((x) => seg(x - 32, spring - 7, x + 32, spring - 7)).join(''), WALL_LIT, 1.2, { opacity: 0.4 }),
    ellipse(scx, scy + 40, 560, 420, 'url(#adva-ht-glow)'),
    // Chains in the dark beyond, hanging from the dome.
    line(heavyChain(560, 140, 540, 320, 570, 480, 7) + heavyChain(1420, 170, 1440, 320, 1400, 440, 7), '#121417', 4),
    // The floor, and the pit the load hangs over.
    rect(0, floorY, 1600, 300, 'url(#adva-ht-floor)'),
    line(floorJ, '#0b0c0e', 2),
    line(`M0 ${floorY}H1600`, '#08090a', 4),
    ellipse(800, 760, 560, 180, 'url(#adva-ht-pool)'),
    path(`M40 ${floorY + 30}H230L250 ${floorY + 90}H20Z`, '#050607'),
    line(`M40 ${floorY + 30}H230L250 ${floorY + 90}`, WALL_LIT, 1.3, { opacity: 0.35 }),
    // The pier and its trunnion.
    path(box(PX - 46, PY + 30, 92, floorY - PY - 30) + box(PX - 64, floorY - 30, 128, 30), '#3b3f46'),
    line(masonry(PX - 46, PY + 30, 92, floorY - PY - 60, 40, 60, 9303), '#1d2024', 1.4),
    line(`M${PX - 46} ${floorY - 30}V${PY + 30}`, WALL_LIT, 1.3, { opacity: 0.4 }),
    // The inner gate.
    path(portal, '#4a4e56'),
    line(portalJ, '#25282d', 1.8),
    line(`M${ig.x} ${gBottom}V${ig.y + 20}H${ig.x + ig.w}`, WALL_LIT, 1.4, { opacity: 0.4 }),
    g(
      { 'clip-path': 'url(#adva-ht-portal)' },
      rect(gx0, gTop, gx1 - gx0, gBottom - gTop, 'url(#adva-ht-pass)'),
      ...(balanced ? [ellipse((gx0 + gx1) / 2, gBottom - 90, 120, 110, 'url(#adva-ht-core)'), path(`M${gx0 + 40} ${gBottom}L${(gx0 + gx1) / 2 - 12} ${gBottom - 120}H${(gx0 + gx1) / 2 + 12}L${gx1 - 40} ${gBottom}Z`, '#3a2a1a')] : []),
      line(bars, '#1a1d21', 7),
      line(bars, IRON_LIT, 1.1, { opacity: 0.4, transform: 'translate(-2 0)' }),
      path(spikes, '#1a1d21')
    ),
    line(`M${gx0} ${gBottom}V${gTop}H${gx1}V${gBottom}`, RIM, 2.2, { opacity: 0.65 }),
    // The chain from the beam to the gate's lifting drum.
    line(gateChain, '#15171a', 3),
    path(box(ig.x + ig.w / 2 - 30, ig.y + 4, 60, 18), '#24282d'),
    // The load, its chains and the beam.
    line(loadChains, '#15171a', 3.6),
    line(loadChains, IRON_LIT, 1, { opacity: 0.45, transform: 'translate(-1 -1)' }),
    path(load, 'url(#adva-ht-load)'),
    line(loadJoints, '#3a372f', 1.8),
    path(loadNotches, '#2a2722'),
    line(loadNotches, '#c9c0ad', 1, { opacity: 0.5 }),
    path(box(lx - 84, lTop - 6, 168, 10), IRON),
    line(`M${lx - 80} ${lTop + 196}V${lTop}H${lx + 80}`, '#c9c0ad', 1.2, { opacity: 0.4 }),
    beamEl('url(#adva-ht-iron)', true),
    path(ell(PX, PY, 34, 34), '#2a2e34'),
    path(ell(PX, PY, 14, 14), IRON_LIT),
    path(`M${PX - 40} ${PY + 30}L${PX - 26} ${PY - 20}H${PX + 26}L${PX + 40} ${PY + 30}Z`, '#30353c', { opacity: 0.85 }),
    line(`M${PX - 40} ${PY + 30}L${PX - 26} ${PY - 20}H${PX + 26}`, IRON_LIT, 1.2, { opacity: 0.5 }),
    // The weights.
    path(wShadow, SHADOW, { opacity: 0.55 }),
    line(wChain, '#15171a', 3.4),
    line(wChain, IRON_LIT, 1, { opacity: 0.5, transform: 'translate(-1 -1)' }),
    line(hooksD, '#1d2024', 4),
    line(wEye, '#22262b', 6),
    path(wBody, 'url(#adva-ht-weight)'),
    path(wGroove, '#0d0f11'),
    line(wGroove, IRON_LIT, 1, { opacity: 0.5 }),
    line(wLit, IRON_LIT, 1.4, { opacity: 0.55 }),
    line(wBody, RIM, 1.8, { opacity: 0.55 }),
    // The socket and the lens, alight.
    line(`M${scx} ${soc.y - 10}V${scy - 50}`, '#2a2e34', 12),
    path(ell(scx, scy, 54, 54) + ell(scx, scy, 38, 38), '#2f343b', { 'fill-rule': 'evenodd' }),
    path(claws, '#2f343b'),
    ellipse(scx, scy, 220, 220, 'url(#adva-ht-glow)'),
    path(ell(scx, scy, 36, 36), 'url(#adva-ht-lens)'),
    line(`M${scx - 20} ${scy - 18}q14 -10 30 -4`, '#ffffff', 2, { opacity: 0.8 }),
    line(ell(scx, scy, 40, 40), BRASS_DARK, 3),
    line(ell(scx, scy, 56, 56), RIM, 2, { opacity: 0.6 }),
    ellipse(800, 900, 620, 240, 'url(#adva-ht-lamp)'),
    rect(0, 0, 1600, 900, 'url(#adva-ht-vignette)')
  );
}

/** Scenes of Adventure A drawn in this module (registered in `art.ts`); helpers come from `./art`. */
export const ART_LATE_B: Readonly<Record<string, (state: Readonly<AdventureState>) => SVGGElement>> = {
  'names-hall': namesHall,
  'heart-gate': heartGate,
  heart
};
