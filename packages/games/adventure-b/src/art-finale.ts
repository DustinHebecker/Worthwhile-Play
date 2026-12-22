import { DARK_HAIR, GREY_HAIR, SKIN, brace, chiefFigure, pick, seatedChief, station, wayOut } from './art-layers';
import { FINALE_SHAPES, LAST_RUN, RETUNE } from './finale';
import {
  AMBER,
  EDGE,
  LAMP,
  RIM,
  SEAM,
  SHADOW,
  STEEL_D,
  STEEL_L,
  box,
  effectOf,
  ell,
  ellipse,
  g,
  hash,
  line,
  objectState,
  path,
  polar,
  poly,
  r1,
  range,
  rect,
  sector,
  seg,
  standingYou,
  stripLight,
  type St
} from './art';

/**
 * Code-drawn scenes of chapter 13, the finale, in the station-now style: the calibration bay whole and lit, one layer
 * again. Time objects show their state by shape and position: the run's needle on its five steps, the interlock's pointer
 * at *cut* (a line with a gap), between, at *fold* (a bent line) or past it; the run's column at eight, at eleven or
 * broken off, the line sagging, tight or singing (sound arcs), the fold's eye wide, half, narrow or a closed scar, the
 * pylon plumb, leaning or coming back (strokes trail behind it). A held thing gets a dashed brace ring. Marks and effect
 * glyphs are left to the engine view. No `<text>` and no randomness.
 */

const S = FINALE_SHAPES;
const BRASS = '#b8904f';
const BRASS_D = '#6d532d';
const FAR_GREEN = '#7fae5c';

/** The interlock's two signs: a line with a gap (cut), a line bent over (fold), centred on (x, y). */
const cutSign = (x: number, y: number, k = 1): string => seg(x - 34 * k, y, x - 9 * k, y) + seg(x + 9 * k, y, x + 34 * k, y) + seg(x - 8 * k, y - 14 * k, x - 2 * k, y + 14 * k);
const foldSign = (x: number, y: number, k = 1): string => `M${r1(x - 34 * k)} ${r1(y + 12 * k)}H${r1(x + 24 * k)}q${r1(14 * k)} ${r1(-12 * k)} 0 ${r1(-24 * k)}H${r1(x - 20 * k)}`;
/** An open eye of folded space round (cx, cy). */
const eye = (cx: number, cy: number, rx: number, ry: number): string => `M${r1(cx)} ${r1(cy - ry)}Q${r1(cx + rx * 1.3)} ${r1(cy)} ${r1(cx)} ${r1(cy + ry)}Q${r1(cx - rx * 1.3)} ${r1(cy)} ${r1(cx)} ${r1(cy - ry)}Z`;

// ---------------------------------------------------------------------------------------------------------
// The calibration bay, one again (hub)

function lastBay(state: St): SVGGElement {
  const s = S['last-bay'];
  const tuned = (state.time?.stages['retune'] ?? 0) > 0;
  const healed = (state.flags['healed'] ?? 0) > 0;
  const cx = s.rig.x + s.rig.w / 2;
  const cy = s.rig.y + 235;
  const lg = s.log;
  const co = s.console;
  const pn = s.panel;
  const ch = s.chiefs;
  const dr = s.door;
  const lf = s['last-fold'];
  return g(
    { class: 'advb-last-bay' },
    ...station('advb-lb', 251, 690),
    stripLight(1220, 46, 240, true, 'advb-lb-glow'),
    // The rig, whole: the open fold faint inside it until it is healed.
    path(poly([[cx - 160, 720], [cx - 110, 600], [cx + 110, 600], [cx + 160, 720]]), STEEL_D, { stroke: SEAM, 'stroke-width': 4 }),
    ellipse(cx, cy, 176, 226, 'none', { stroke: '#3a4658', 'stroke-width': 44 }),
    ellipse(cx, cy, 176, 226, 'none', { stroke: '#232c39', 'stroke-width': 10, 'stroke-dasharray': '22 30' }),
    g(
      { class: 'advb-last-rig-fold', 'data-open': healed ? 0 : 1 },
      healed ? g({}) : path(eye(cx, cy, 70, 170), LAMP, { opacity: 0.35 }),
      healed ? g({}) : line(eye(cx, cy, 70, 170) + eye(cx, cy, 34, 120), LAMP, 4, { opacity: 0.8 })
    ),
    line(`M${cx - 186} ${cy - 40}A186 236 0 0 1 ${cx + 26} ${cy - 234}`, RIM, 3, { opacity: 0.8 }),
    // The log: 2, 4, 6, and 11 — and, healed, a second row below with its eleven underlined.
    rect(lg.x, lg.y, lg.w, lg.h, '#0c2630', { rx: 6, stroke: SEAM, 'stroke-width': 8 }),
    path([2, 4, 6, 11].map((v, i) => box(lg.x + 34 + i * 34, lg.y + 116 - v * 8.4, 22, v * 8.4)).join(''), '#7fd4ea'),
    g(
      { class: 'advb-last-log', 'data-healed': healed ? 1 : 0 },
      healed
        ? g({}, path([2, 4, 6, 11].map((v, i) => box(lg.x + 34 + i * 34, lg.y + 172 - v * 3.6, 22, v * 3.6)).join(''), LAMP), line(foldSign(lg.x + 210, lg.y + 150, 0.8), LAMP, 5))
        : line(cutSign(lg.x + 210, lg.y + 60, 0.8), '#ff8f6b', 5)
    ),
    // Ilo's console.
    path(poly([[co.x, co.y + 90], [co.x + 30, co.y + 20], [co.x + co.w - 30, co.y + 20], [co.x + co.w, co.y + 90], [co.x + co.w, co.y + co.h], [co.x, co.y + co.h]]), STEEL_D, { stroke: SEAM, 'stroke-width': 4 }),
    path(range(8).map((i) => box(co.x + 22 + (i % 4) * 40, co.y + 150 + Math.floor(i / 4) * 34, 28, 16)).join(''), '#33404f'),
    ellipse(co.x + co.w / 2, co.y + 84, 74, 60, 'url(#advb-lb-glow)'),
    ellipse(co.x + co.w / 2, co.y + 84, 28, 22, '#7fd4ea', { stroke: SEAM, 'stroke-width': 7 }),
    // The founders' interlock panel: the sign in its small window, the keyhole, the key once turned.
    rect(pn.x, pn.y, pn.w, pn.h, BRASS_D, { rx: 8, stroke: SEAM, 'stroke-width': 5 }),
    rect(pn.x + 32, pn.y + 24, pn.w - 64, 66, '#0c141c', { rx: 5, stroke: BRASS, 'stroke-width': 4 }),
    line(tuned ? foldSign(pn.x + pn.w / 2, pn.y + 57) : cutSign(pn.x + pn.w / 2, pn.y + 57), LAMP, 6, { class: 'advb-last-panel', 'data-set': tuned ? 'fold' : 'cut' }),
    path(ell(pn.x + pn.w / 2, pn.y + 134, 13, 13) + poly([[pn.x + pn.w / 2 - 6, pn.y + 138], [pn.x + pn.w / 2 + 6, pn.y + 138], [pn.x + pn.w / 2 + 11, pn.y + 172], [pn.x + pn.w / 2 - 11, pn.y + 172]]), '#0a0c10'),
    // The bench, and both chiefs side by side on it.
    ellipse(ch.x + 165, ch.y + ch.h + 6, 190, 16, SHADOW, { opacity: 0.5 }),
    path(box(ch.x, ch.y + 244, ch.w, 24) + box(ch.x + 14, ch.y + 268, 24, 112) + box(ch.x + ch.w - 38, ch.y + 268, 24, 112), STEEL_L, { stroke: SEAM, 'stroke-width': 4 }),
    seatedChief(ch.x + 98, ch.y + 244, 1.3, DARK_HAIR, 'advb-last-young'),
    seatedChief(ch.x + 234, ch.y + 244, 1.3, GREY_HAIR, 'advb-last-old'),
    // The open door to the ring, the lamps burning beyond.
    rect(dr.x, dr.y, dr.w, dr.h, SEAM),
    rect(dr.x + 20, dr.y + 20, dr.w - 40, dr.h - 20, '#6a83a2'),
    rect(dr.x + 20, dr.y + 20, 34, dr.h - 20, STEEL_L),
    ellipse(dr.x + 116, dr.y + 90, 90, 80, 'url(#advb-lb-glow)'),
    // One last small fold over the floor, green at its edges.
    healed
      ? g({ class: 'advb-last-small-fold' }, path(eye(lf.x + lf.w / 2, lf.y + 82, 70, 82), FAR_GREEN, { opacity: 0.55 }), line(eye(lf.x + lf.w / 2, lf.y + 82, 70, 82), LAMP, 5), path(range(8).map((i) => ell(lf.x + lf.w / 2 + (i % 2 === 0 ? -1 : 1) * (58 + hash(i, 253) * 20), lf.y + 40 + i * 12, 13, 6)).join(''), FAR_GREEN))
      : g({}),
    line(`M${lg.x} ${lg.y}H${lg.x + lg.w}M${pn.x} ${pn.y}H${pn.x + pn.w}M${dr.x} ${dr.y}H${dr.x + dr.w}`, RIM, 2.5)
  );
}

// ---------------------------------------------------------------------------------------------------------
// The interlock (hold + hasten at once)

/** The run's needle on its five steps; the third is the last safe one. */
const CLIMB_AT: Readonly<Record<string, number>> = { two: -80, four: -40, six: 0, eight: 40, eleven: 80 };
/** The pointer: cut and fold are the dial's two marks. */
const DIAL_AT: Readonly<Record<string, number>> = { cut: -60, between: 0, fold: 60, past: 150 };

function retune(state: St): SVGGElement {
  const climb = objectState(state, RETUNE, 'climb');
  const dial = objectState(state, RETUNE, 'dial');
  const u = S.retune.run;
  const d = S.retune.dial;
  const ux = u.x + u.w / 2;
  const uy = u.y + 290;
  const dx = d.x + d.w / 2;
  const dy = d.y + d.h / 2;
  const needle = pick(CLIMB_AT, climb, -80);
  const hand = pick(DIAL_AT, dial, -60);
  const [cutX, cutY] = polar(dx, dy, 164, -60);
  const [foldX, foldY] = polar(dx, dy, 164, 60);
  return g(
    { class: 'advb-retune' },
    ...station('advb-rt', 261),
    stripLight(690, 40, 220, true, 'advb-rt-glow'),
    // The opened panel: brass works behind it.
    rect(120, 110, 1280, 540, '#1b1712', { rx: 14, stroke: BRASS_D, 'stroke-width': 12 }),
    line(range(5).map((i) => ell(740 + (i % 2) * 40, 180 + i * 96, 46, 46)).join(''), BRASS_D, 9, { 'stroke-dasharray': '14 8' }),
    path(range(8).map((i) => ell(150 + (i % 4) * 407, i < 4 ? 138 : 622, 9, 9)).join(''), BRASS),
    // The run's gauge: five steps, each with a taller bar; a bracket marks the last safe one.
    path(sector(ux, uy, 150, 216, -100, 100), '#0c2630', { stroke: BRASS, 'stroke-width': 6 }),
    path([2, 4, 6, 8, 11].map((v, i) => sector(ux, uy, 156, 156 + v * 4.6, -88 + i * 40, -72 + i * 40)).join(''), '#7fd4ea'),
    line(`M${ux - 34} ${uy - 236}v-16h68v16`, AMBER, 7, { class: 'advb-retune-safe' }),
    g(
      { class: 'advb-retune-run', 'data-state': climb },
      line(seg(ux, uy, ...polar(ux, uy, 176, needle)), LAMP, 11),
      ellipse(ux, uy, 26, 26, BRASS, { stroke: SEAM, 'stroke-width': 5 })
    ),
    effectOf(state, RETUNE, 'climb') === 'hold' ? brace(ux, uy - 60, 236, 220) : g({}),
    // The dial with its two marks, cut and fold, and the pointer.
    ellipse(dx, dy, 216, 216, BRASS_D, { stroke: SEAM, 'stroke-width': 8 }),
    ellipse(dx, dy, 196, 196, BRASS, { stroke: BRASS_D, 'stroke-width': 6 }),
    line(range(24).map((i) => seg(...polar(dx, dy, 184, i * 15), ...polar(dx, dy, i % 2 === 0 ? 172 : 178, i * 15))).join(''), BRASS_D, 4),
    path(ell(cutX, cutY, 50, 34) + ell(foldX, foldY, 50, 34), '#1b1712', { stroke: BRASS_D, 'stroke-width': 4 }),
    line(cutSign(cutX, cutY) + foldSign(foldX, foldY), LAMP, 6),
    g(
      { class: 'advb-retune-dial', 'data-state': dial, transform: `rotate(${hand} ${dx} ${dy})` },
      path(poly([[dx - 20, dy + 60], [dx - 14, dy - 80], [dx, dy - 120], [dx + 14, dy - 80], [dx + 20, dy + 60]]), STEEL_D, { stroke: SEAM, 'stroke-width': 4 }),
      ellipse(dx, dy, 34, 34, STEEL_L, { stroke: SEAM, 'stroke-width': 5 })
    ),
    // The founders' key in its hole below the dial.
    line(seg(dx, dy + 226, dx, dy + 290) + ell(dx, dy + 312, 24, 22), BRASS, 12),
    path(standingYou(720, 860, 1.05), SKIN, { stroke: SEAM, 'stroke-width': 3 }),
    wayOut()
  );
}

// ---------------------------------------------------------------------------------------------------------
// The last run (four effects at once)

/** The run's column: how high it stands (over: broken off). */
const RUN_H: Readonly<Record<string, number>> = { eight: 220, eleven: 350, over: 60 };
const MOUTH_RX: Readonly<Record<string, number>> = { wide: 190, half: 122, narrow: 54, closed: 0 };
/** The pylon's lean in degrees, and the side its strokes trail on. */
const LEAN_AT: Readonly<Record<string, readonly [number, number]>> = { plumb: [0, 0], leaning: [9, 0], back: [4, 1] };

function lastRun(state: St): SVGGElement {
  const run = objectState(state, LAST_RUN, 'run');
  const lineSt = objectState(state, LAST_RUN, 'line');
  const mouth = objectState(state, LAST_RUN, 'seam-mouth');
  const lean = objectState(state, LAST_RUN, 'lean');
  const s = S['last-run'];
  const rx = s.run.x + s.run.w / 2;
  const base = s.run.y + 400;
  const h = pick(RUN_H, run, 220);
  const lx = s.line.x + s.line.w / 2;
  const fx = s.fold.x + s.fold.w / 2;
  const fy = s.fold.y + s.fold.h / 2;
  const m = pick(MOUTH_RX, mouth, 190);
  const px = s.pylon.x + s.pylon.w / 2;
  const [tilt, trail] = pick(LEAN_AT, lean, [0, 0] as const);
  const held = (o: string): boolean => effectOf(state, LAST_RUN, o) === 'hold';
  return g(
    { class: 'advb-last-run' },
    ...station('advb-lr', 271),
    // Inside the rig: its great ring round everything.
    ellipse(800, 420, 780, 470, 'none', { stroke: '#3a4658', 'stroke-width': 54 }),
    ellipse(800, 420, 780, 470, 'none', { stroke: '#232c39', 'stroke-width': 12, 'stroke-dasharray': '26 34' }),
    // The run's column with its marks at eight and eleven.
    rect(rx - 46, base - 390, 92, 390, '#0c2630', { rx: 10, stroke: SEAM, 'stroke-width': 7 }),
    g(
      { class: 'advb-last-run-column', 'data-state': run },
      rect(rx - 34, base - h, 68, h - 6, '#7fd4ea'),
      run === 'over' ? path(range(6).map((i) => box(rx - 34 + hash(i, 273) * 46, base - 130 - i * 40, 20, 10)).join(''), '#7fd4ea', { opacity: 0.7 }) : line(seg(rx - 60, base - h, rx + 60, base - h), LAMP, 8)
    ),
    line(seg(rx + 54, base - 220, rx + 86, base - 220) + seg(rx + 54, base - 350, rx + 110, base - 350) + seg(rx + 54, base - 336, rx + 110, base - 336), AMBER, 6),
    held('run') ? brace(rx, base - 200, 130, 220) : g({}),
    // The anchor's line: sagging, tight, or singing.
    g(
      { class: 'advb-last-line', 'data-state': lineSt },
      line(lineSt === 'slack' ? `M${lx} 40Q${lx - 80} 240 ${lx} 340T${lx} 640` : seg(lx, 40, lx, 640), LAMP, 9),
      lineSt === 'singing' ? line(range(3).map((i) => `M${lx + 26 + i * 20} ${290 - i * 20}q${20 + i * 6} ${50 + i * 20} 0 ${100 + i * 40}M${lx - 26 - i * 20} ${290 - i * 20}q${-20 - i * 6} ${50 + i * 20} 0 ${100 + i * 40}`).join(''), LAMP, 6) : g({})
    ),
    // The fold of that night: an open eye, closing to a bright scar.
    g(
      { class: 'advb-last-mouth', 'data-state': mouth },
      ellipse(fx, fy, 60 + m, 230, 'url(#advb-lr-glow)'),
      m > 0 ? path(eye(fx, fy, m, 206), '#0d1a18', { stroke: LAMP, 'stroke-width': 7 }) : line(seg(fx, fy - 206, fx, fy + 206), LAMP, 12),
      m > 0 ? line(eye(fx, fy, m * 0.7, 160) + eye(fx, fy, m * 0.4, 110), FAR_GREEN, 5) : g({})
    ),
    // The ninth pylon, standing plumb or swaying about its foot; a plumb line beside it shows by how much.
    line(seg(s.pylon.x - 4, 110, s.pylon.x - 4, 610), EDGE, 3, { 'stroke-dasharray': '10 10' }),
    path(ell(s.pylon.x - 4, 624, 10, 14), EDGE),
    g(
      { class: 'advb-last-pylon', 'data-state': lean, transform: `rotate(${tilt} ${px} 690)` },
      path(poly([[px - 40, 690], [px - 32, 120], [px + 32, 120], [px + 40, 690]]), '#b8c0c9', { stroke: SEAM, 'stroke-width': 5 }),
      ellipse(px, 330, 20, 28, '#9a958a', { stroke: '#6a665e', 'stroke-width': 5 }),
      line(seg(px - 34, 200, px + 34, 200) + seg(px - 38, 560, px + 38, 560), SEAM, 4),
      trail === 0 ? g({}) : line(range(3).map((i) => seg(px + 52 + i * 22, 150 + i * 14, px + 50 + i * 21, 230 + i * 14)).join(''), LAMP, 5)
    ),
    held('lean') ? brace(px, 400, 120, 310) : g({}),
    rect(px - 76, 690, 152, 34, STEEL_D, { stroke: SEAM, 'stroke-width': 5 }),
    path(standingYou(650, 860, 1.05), SKIN, { stroke: SEAM, 'stroke-width': 3 }),
    chiefFigure(1010, 866, 0.68, DARK_HAIR),
    chiefFigure(1100, 866, 0.68, GREY_HAIR),
    wayOut()
  );
}

export const FINALE_ART: Readonly<Record<string, (state: St) => SVGGElement>> = { 'last-bay': lastBay, retune, 'last-run': lastRun };
