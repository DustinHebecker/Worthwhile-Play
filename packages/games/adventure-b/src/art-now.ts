import { NOW_SHAPES, LIFT, SHEAR, STORES } from './now';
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
  defs,
  effectOf,
  ell,
  ellipse,
  g,
  grating,
  line,
  linear,
  objectState,
  panels,
  path,
  polar,
  poly,
  radial,
  range,
  rect,
  sector,
  seg,
  stripLight,
  turned,
  type St
} from './art';

/**
 * Code-drawn scenes of chapter 4, the station now, changed — the chapter-1 station style (steel panels, seams and
 * rivets, strip lights, a pale cyan rim on the things you can use), but lit and steady: every strip light burns, and
 * the warm grey of the hill's stone shows in the anchor's ninth pylon. Time objects show their state by shape and
 * position — the trolley's place on its rail and the swing of its hook, the canister along the belt, on the hook or
 * under the hopper's shut lid; the cage's height in the shaft and the resin in the brake shoe (a wet bead, a smaller
 * tacky one, a hard block, crumbs); the port's place on the turning core ring, the cell's charge bars, the shield's
 * height over the gantry, your place on the gantry, in the port or through — never by colour alone; a held thing gets
 * a dashed brace ring. Marks and effect glyphs are left to the engine view. No `<text>` and no randomness.
 */

const S = NOW_SHAPES;
const STONE = '#9a958a';
const STONE_D = '#6a665e';
const pick = <T>(table: Readonly<Record<string, T>>, key: string, fallback: T): T => table[key] ?? fallback;

/** A dashed brace ring: the art's sign of a held thing (the view draws the effect glyph). */
const brace = (cx: number, cy: number, rx: number, ry: number): SVGElement =>
  ellipse(cx, cy, rx, ry, 'none', { stroke: RIM, 'stroke-width': 4, 'stroke-dasharray': '30 16', class: 'advb-brace' });

/** A person seen from behind, standing (`s` scales). */
const person = (x: number, base: number, s = 1): string =>
  ell(x, base - 150 * s, 22 * s, 25 * s) + poly([[x - 34 * s, base], [x - 28 * s, base - 120 * s], [x + 28 * s, base - 120 * s], [x + 34 * s, base]]);

// ---------------------------------------------------------------------------------------------------------
// Spine (hub)

function spine(state: St): SVGGElement {
  const bh = S.spine.bulkhead;
  const sd = S.spine['stores-door'];
  const an = S.spine.anchor;
  const cs = S.spine.case;
  const sp = S.spine.speaker;
  const ld = S.spine['lift-door'];
  const third = (state.flags['capacity'] ?? 0) >= 3;
  const storesDone = (state.time?.stages['stores'] ?? 0) > 0;
  const braked = (state.time?.stages['lift'] ?? 0) > 0;
  const acx = an.x + an.w / 2;
  const acy = an.y + 400;
  // Nine pylons on an ellipse seen from the front: the ninth, nearest you, is the pale one with the hill's stone.
  const at = (i: number): [number, number] => [acx + Math.cos(((90 + i * 40) * Math.PI) / 180) * 210, acy + Math.sin(((90 + i * 40) * Math.PI) / 180) * 56];
  const pylon = (i: number): string => {
    const [x, y] = at(i);
    const h = 250 + (y - acy) * 1.4;
    return box(x - 15, y - h, 30, h);
  };
  const back = range(8).map((i) => i + 1).filter((i) => at(i)[1] < acy);
  const front = range(8).map((i) => i + 1).filter((i) => at(i)[1] >= acy);
  const [nx, ny] = at(0);
  const nh = 250 + (ny - acy) * 1.4;
  return g(
    { class: 'advb-spine' },
    defs(
      linear('advb-sp-wall', [[0, '#1a2230'], [0.6, '#283345'], [1, '#18202c']]),
      radial('advb-sp-glow', [[0, LAMP, 0.4], [1, LAMP, 0]]),
      radial('advb-sp-coil', [[0, '#e8fbff', 0.9], [0.4, '#7fd4ea', 0.5], [1, '#7fd4ea', 0]]),
      radial('advb-sp-stone', [[0, '#fff4d8', 0.8], [1, '#fff4d8', 0]]),
      linear('advb-sp-floor', [[0, '#1f2835'], [1, '#0d1118']])
    ),
    rect(0, 0, 1600, 900, 'url(#advb-sp-wall)'),
    rect(0, 0, 1600, 70, '#0e131b'),
    stripLight(520, 56, 560, true, 'advb-sp-glow'),
    panels(0, 70, 1600, 650, 200, 41, '#2e394a'),
    grating(720, 800, 360, 43, 'url(#advb-sp-floor)'),
    // The bulkhead back to the bay, open in its straight frame; the bay's light beyond.
    rect(bh.x, bh.y, bh.w, bh.h, SEAM),
    rect(bh.x + 24, bh.y + 24, bh.w - 48, bh.h - 24, '#3d5068'),
    path(`M${bh.x + 24} ${bh.y + 24}L${bh.x + 70} ${bh.y + 44}V${bh.y + bh.h}H${bh.x + 24}Z`, STEEL_L, { stroke: SEAM, 'stroke-width': 3 }),
    // The stores door: shut, or standing open once the resin is fetched.
    rect(sd.x, sd.y, sd.w, sd.h, SEAM, { rx: 6 }),
    storesDone
      ? g({ class: 'advb-stores-door', 'data-open': 1 }, rect(sd.x + 16, sd.y + 16, sd.w - 32, sd.h - 16, '#3a4a60'), rect(sd.x + 16, sd.y + 16, 40, sd.h - 16, STEEL_L))
      : g({ class: 'advb-stores-door', 'data-open': 0 }, rect(sd.x + 16, sd.y + 16, sd.w - 32, sd.h - 16, STEEL_L), line(seg(sd.x + sd.w / 2, sd.y + 16, sd.x + sd.w / 2, sd.y + sd.h), SEAM, 4)),
    line(`M${bh.x} ${bh.y}H${bh.x + bh.w}M${sd.x} ${sd.y}H${sd.x + sd.w}`, RIM, 2.5),
    // The anchor: the back pylons, the humming coil, the front pylons, the ninth pylon with the stone behind its port.
    ellipse(acx, acy + 10, 260, 74, SHADOW, { opacity: 0.5 }),
    path(back.map(pylon).join(''), STEEL_D, { stroke: SEAM, 'stroke-width': 3 }),
    ellipse(acx, acy - 140, 120, 170, 'url(#advb-sp-coil)'),
    rect(acx - 26, acy - 290, 52, 290, '#5b6b80', { stroke: SEAM, 'stroke-width': 3 }),
    line(ell(acx, acy - 150, 46, 110) + ell(acx, acy - 150, 76, 130), '#a9e6f5', 3, { opacity: 0.6 }),
    path(front.map(pylon).join(''), STEEL_L, { stroke: SEAM, 'stroke-width': 3 }),
    line(`M${acx - 210} ${acy}A210 56 0 0 0 ${acx + 210} ${acy}`, EDGE, 5),
    g(
      { class: 'advb-ninth', 'data-third': third ? 1 : 0 },
      third ? ellipse(nx, ny - nh / 2, 80, 80, 'url(#advb-sp-stone)') : g({}),
      rect(nx - 17, ny - nh, 34, nh, '#b8c0c9', { stroke: SEAM, 'stroke-width': 3 }),
      ellipse(nx, ny - nh / 2, 12, 16, STONE, { stroke: STONE_D, 'stroke-width': 4 }),
      line(seg(nx - 17, ny - nh, nx + 17, ny - nh), RIM, 2.5)
    ),
    // The glass case with the brig's logbook.
    rect(cs.x + 30, cs.y + 120, cs.w - 60, cs.h - 120, STEEL_D, { stroke: SEAM, 'stroke-width': 3 }),
    rect(cs.x + 20, cs.y + 20, cs.w - 40, 100, '#a9e6f5', { opacity: 0.12, stroke: EDGE, 'stroke-width': 2 }),
    path(`M${cs.x + 50} ${cs.y + 110}L${cs.x + 100} ${cs.y + 96}L${cs.x + 150} ${cs.y + 110}L${cs.x + 150} ${cs.y + 118}L${cs.x + 100} ${cs.y + 106}L${cs.x + 50} ${cs.y + 118}Z`, '#d8ccb0', { stroke: '#6b5232', 'stroke-width': 3 }),
    line(`M${cs.x + 20} ${cs.y + 20}H${cs.x + cs.w - 20}`, RIM, 2.5),
    // Ilo's speaker.
    rect(sp.x, sp.y, sp.w, sp.h, SEAM, { rx: 12 }),
    line(range(5).map((i) => seg(sp.x + 26, sp.y + 76 + i * 14, sp.x + sp.w - 26, sp.y + 76 + i * 14)).join(''), '#0b0f15', 5),
    ellipse(sp.x + sp.w / 2, sp.y + 42, 18, 18, '#7fd4ea'),
    line(`M${sp.x} ${sp.y}H${sp.x + sp.w}`, RIM, 2.5),
    // The core lift: the cage sunk low in the doorway, or braked level with the landing.
    rect(ld.x, ld.y, ld.w, ld.h, SEAM),
    rect(ld.x + 20, ld.y + 20, ld.w - 40, ld.h - 40, '#0a0e14'),
    g(
      { class: 'advb-spine-cage', 'data-braked': braked ? 1 : 0 },
      rect(ld.x + 34, ld.y + (braked ? 40 : 300), ld.w - 68, braked ? ld.h - 80 : ld.h - 320, '#4a5a70', { stroke: SEAM, 'stroke-width': 4 }),
      line(range(5).map((i) => seg(ld.x + 62 + i * 24, ld.y + (braked ? 56 : 316), ld.x + 62 + i * 24, ld.y + ld.h - 36)).join(''), SEAM, 4)
    ),
    rect(ld.x, ld.y + ld.h - 20, ld.w, 20, AMBER, { opacity: 0.8 }),
    line(`M${ld.x} ${ld.y}H${ld.x + ld.w}`, RIM, 2.5)
  );
}

// ---------------------------------------------------------------------------------------------------------
// Stores

const TROLLEY_X: Readonly<Record<string, number>> = { over: 670, leaving: 860, away: 1000, returning: 820 };
/** Hook swing (degrees): it trails behind the moving trolley. */
const HOOK_SWING: Readonly<Record<string, number>> = { over: 0, leaving: -14, away: 0, returning: 14 };
const CANISTER_X: Readonly<Record<string, number>> = { rack: 250, belt: 470, under: 670, chute: 1200, hooked: 670, lifted: 670 };

function stores(state: St): SVGGElement {
  const trolley = objectState(state, STORES, 'trolley');
  const canister = objectState(state, STORES, 'canister');
  const hook = objectState(state, STORES, 'hook');
  const held = effectOf(state, STORES, 'trolley') === 'hold';
  const hp = S.stores.hopper;
  const tx = pick(TROLLEY_X, trolley, 670);
  const swing = pick(HOOK_SWING, trolley, 0);
  const beltY = 600;
  const cx = pick(CANISTER_X, canister, 670);
  // The canister's top: on the belt, on the hook (lifted higher), sliding down the chute.
  const cy = canister === 'lifted' ? 300 : canister === 'chute' ? 620 : beltY - 120;
  const hookY = hook === 'on' || canister === 'hooked' ? beltY - 140 : canister === 'lifted' ? 280 : 300;
  const inHopper = canister === 'hopper';
  return g(
    { class: 'advb-stores' },
    defs(linear('advb-st-wall', [[0, '#18202b'], [1, '#262f3e']]), radial('advb-st-glow', [[0, LAMP, 0.35], [1, LAMP, 0]]), linear('advb-st-floor', [[0, '#1d2531'], [1, '#0c1017']])),
    rect(0, 0, 1600, 900, 'url(#advb-st-wall)'),
    ...[160, 760].map((x) => stripLight(x, 30, 220, true, 'advb-st-glow')),
    panels(0, 50, 1600, 620, 180, 51, '#2a3443'),
    // Racks of canisters along the back wall.
    path(range(14).map((i) => box(40 + i * 110, 300 + (i % 2) * 6, 70, 110)).join(''), '#3b4a5e', { stroke: SEAM, 'stroke-width': 3 }),
    line(seg(20, 420, 1580, 420) + seg(20, 290, 1580, 290), STEEL_D, 10),
    grating(680, 800, 380, 53, 'url(#advb-st-floor)'),
    // The hoist rail and its trolley (with the hook on its chain).
    line(seg(300, 110, 1060, 110), SEAM, 18),
    g(
      { class: 'advb-trolley', 'data-state': trolley, transform: `translate(${tx} 0)` },
      rect(-70, 80, 140, 60, STEEL_L, { stroke: SEAM, 'stroke-width': 4 }),
      path(ell(-40, 112, 14, 14) + ell(40, 112, 14, 14), SEAM),
      held ? brace(0, 110, 110, 60) : g({}),
      g(
        { class: 'advb-hook', 'data-state': hook, transform: `rotate(${swing} 0 140)` },
        line(`M0 140V${hookY}`, '#c9d2dc', 5, { 'stroke-dasharray': '10 6' }),
        line(`M-14 ${hookY}a14 14 0 1 0 28 0`, '#c9d2dc', 8)
      )
    ),
    // The sorting belt from the rack to the chute, and the recycler's hopper at its end.
    rect(180, beltY, 900, 40, '#1b222c', { rx: 20, stroke: SEAM, 'stroke-width': 4 }),
    line(range(18).map((i) => seg(200 + i * 50, beltY + 8, 220 + i * 50, beltY + 32)).join(''), '#3a4658', 3),
    path(poly([[1080, beltY], [1280, beltY + 160], [1280, beltY + 200], [1080, beltY + 40]]), STEEL_D, { stroke: SEAM, 'stroke-width': 3 }),
    rect(hp.x, hp.y + 160, hp.w, hp.h - 160, STEEL_D, { stroke: SEAM, 'stroke-width': 4 }),
    g(
      { class: 'advb-hopper', 'data-shut': inHopper ? 1 : 0 },
      inHopper ? rect(hp.x - 10, hp.y + 140, hp.w + 20, 26, STEEL_L, { stroke: SEAM, 'stroke-width': 3 }) : path(poly([[hp.x, hp.y + 160], [hp.x - 60, hp.y + 40], [hp.x - 40, hp.y + 30], [hp.x + 20, hp.y + 150]]), STEEL_L, { stroke: SEAM, 'stroke-width': 3 })
    ),
    line(`M${hp.x} ${hp.y + 160}H${hp.x + hp.w}`, RIM, 2.5),
    // The canister (hidden under the hopper's lid once it falls in).
    inHopper
      ? g({ class: 'advb-canister', 'data-state': canister })
      : g(
          { class: 'advb-canister', 'data-state': canister, transform: canister === 'chute' ? `rotate(38 ${cx} ${cy + 60})` : '' },
          rect(cx - 50, cy, 100, 120, '#8fa3b9', { rx: 14, stroke: SEAM, 'stroke-width': 4 }),
          line(seg(cx - 50, cy + 40, cx + 50, cy + 40) + seg(cx - 50, cy + 80, cx + 50, cy + 80), AMBER, 6),
          ellipse(cx, cy - 6, 14, 10, 'none', { stroke: '#c9d2dc', 'stroke-width': 5 })
        ),
    line(`M180 ${beltY}H1080`, RIM, 2.5, { opacity: 0.8 }),
    // The way back.
    line('M40 860L150 720', RIM, 2.5, { opacity: 0.85, 'stroke-dasharray': '18 12' })
  );
}

// ---------------------------------------------------------------------------------------------------------
// Core lift

const CAGE_Y: Readonly<Record<string, number>> = { landing: 180, braked: 180, sinking: 400, foot: 640 };

function lift(state: St): SVGGElement {
  const cage = objectState(state, LIFT, 'cage');
  const resin = objectState(state, LIFT, 'resin');
  const held = effectOf(state, LIFT, 'cage') === 'hold';
  const cg = S.lift.cage;
  const rl = S.lift.rail;
  const top = pick(CAGE_Y, cage, 180);
  const shoeY = top + 260;
  const sx = rl.x + rl.w / 2;
  const fill: Readonly<Record<string, SVGElement>> = {
    none: g({}),
    wet: ellipse(sx, shoeY + 40, 50, 30, '#d6b25a', { opacity: 0.85 }),
    tacky: ellipse(sx, shoeY + 44, 40, 24, '#b08a3c'),
    hard: rect(sx - 48, shoeY + 14, 96, 56, '#8c6a2c', { stroke: SEAM, 'stroke-width': 3 }),
    crumbled: path(range(6).map((i) => box(sx - 50 + i * 18, shoeY + 50 + (i % 2) * 10, 12, 10)).join(''), '#8c6a2c')
  };
  return g(
    { class: 'advb-lift' },
    defs(linear('advb-li-wall', [[0, '#141a24'], [1, '#202836']]), radial('advb-li-core', [[0, '#e8fbff', 0.8], [0.5, '#7fd4ea', 0.35], [1, '#7fd4ea', 0]]), radial('advb-li-glow', [[0, LAMP, 0.35], [1, LAMP, 0]])),
    rect(0, 0, 1600, 900, 'url(#advb-li-wall)'),
    stripLight(120, 30, 260, true, 'advb-li-glow'),
    // The shaft: dark walls, guide rails, the core's light far below.
    rect(520, 0, 820, 900, '#080b10'),
    ellipse(930, 900, 420, 160, 'url(#advb-li-core)'),
    line(seg(540, 0, 540, 900) + seg(1020, 0, 1020, 900) + seg(1300, 0, 1300, 900), STEEL_D, 14),
    line(range(10).map((i) => seg(520, 40 + i * 90, 1340, 40 + i * 90)).join(''), '#151b25', 3),
    // The landing you stand on.
    panels(0, 60, 520, 560, 130, 61, '#2a3443'),
    rect(0, 620, 560, 280, '#1c2431'),
    line('M0 620H560', EDGE, 2),
    rect(440, 620, 120, 24, AMBER, { opacity: 0.8 }),
    // The cage at its height in the shaft.
    g(
      { class: 'advb-cage', 'data-state': cage, transform: `translate(0 ${top - 180})` },
      rect(cg.x, 180, cg.w, 440, '#3a4a60', { stroke: SEAM, 'stroke-width': 5 }),
      line(range(7).map((i) => seg(cg.x + 30 + i * 64, 196, cg.x + 30 + i * 64, 604)).join('') + seg(cg.x, 400, cg.x + cg.w, 400), SEAM, 6),
      line(seg(cg.x + cg.w / 2, -1000, cg.x + cg.w / 2, 180), '#5b6b80', 6),
      line(`M${cg.x} 180H${cg.x + cg.w}`, RIM, 2.5),
      held ? brace(cg.x + cg.w / 2, 400, 260, 280) : g({})
    ),
    // The brake rail, and the shoe on it, joined to the cage by an arm (it rides with the cage); the resin in it.
    line(seg(sx, 0, sx, 900), '#7f8c9b', 10),
    line(seg(cg.x + cg.w, shoeY + 40, sx - 60, shoeY + 40), STEEL_L, 14),
    g(
      { class: 'advb-resin', 'data-state': resin },
      path(`M${sx - 60} ${shoeY}V${shoeY + 80}H${sx + 60}V${shoeY}`, 'none', { stroke: '#c9d2dc', 'stroke-width': 8 }),
      fill[resin] ?? g({}),
      line(`M${sx - 60} ${shoeY}H${sx + 60}`, RIM, 2.5)
    ),
    line('M40 860L150 720', RIM, 2.5, { opacity: 0.85, 'stroke-dasharray': '18 12' })
  );
}

// ---------------------------------------------------------------------------------------------------------
// Shear core

const PORT_DEG: Readonly<Record<string, number>> = { aligned: 270, turning: 0, away: 90, returning: 180 };
const SHIELD_Y: Readonly<Record<string, number>> = { open: 60, lowering: 200, low: 330, shut: 470 };
const CELL_BARS: Readonly<Record<string, number>> = { flat: 0, low: 1, half: 2, full: 4 };
const TECH_X: Readonly<Record<string, number>> = { gantry: 300, port: 820, through: 1010 };

function shear(state: St): SVGGElement {
  // Once solved, the room stays in its finished state: you are through, at the full recorder; the ring has stopped.
  const done = (state.time?.stages['shear'] ?? 0) > 0;
  const port = done ? 'aligned' : objectState(state, SHEAR, 'port-ring');
  const shield = done ? 'low' : objectState(state, SHEAR, 'shield');
  const cell = done ? 'full' : objectState(state, SHEAR, 'cell');
  const tech = done ? 'through' : objectState(state, SHEAR, 'tech');
  const held = effectOf(state, SHEAR, 'port-ring') === 'hold';
  const rcx = 1100;
  const rcy = 420;
  const deg = pick(PORT_DEG, port, 270);
  const sy = pick(SHIELD_Y, shield, 60);
  const bars = pick(CELL_BARS, cell, 0);
  const tx = pick(TECH_X, tech, 300);
  const sh = S.shear.shield;
  const [px, py] = polar(rcx, rcy, 300, 0);
  return g(
    { class: 'advb-shear' },
    defs(linear('advb-sh-wall', [[0, '#10151d'], [1, '#1c2431']]), radial('advb-sh-heart', [[0, '#e8fbff', 0.9], [0.4, '#7fd4ea', 0.4], [1, '#7fd4ea', 0]]), radial('advb-sh-glow', [[0, LAMP, 0.35], [1, LAMP, 0]])),
    rect(0, 0, 1600, 900, 'url(#advb-sh-wall)'),
    stripLight(80, 30, 240, true, 'advb-sh-glow'),
    // Ribs of the chamber wall behind the ring.
    line(range(8).map((i) => seg(700 + i * 120, 0, 760 + i * 110, 900)).join(''), '#232c3a', 10),
    ellipse(rcx, rcy, 340, 340, '#0d121a'),
    ellipse(rcx, rcy, 330, 330, 'url(#advb-sh-heart)'),
    ellipse(rcx, rcy, 362, 362, 'none', { stroke: SEAM, 'stroke-width': 16 }),
    // The core ring with its port (a gap in the rim), turning.
    g(
      { class: 'advb-port-ring', 'data-state': port },
      turned(
        deg,
        rcx,
        rcy,
        path(sector(rcx, rcy, 250, 340, 18, 342), '#3a4a60', { stroke: SEAM, 'stroke-width': 5 }),
        line(range(12).map((i) => { const [x0, y0] = polar(rcx, rcy, 256, 30 + i * 26); const [x1, y1] = polar(rcx, rcy, 334, 30 + i * 26); return seg(x0, y0, x1, y1); }).join(''), SEAM, 4),
        ellipse(px, py, 40, 40, 'none', { stroke: RIM, 'stroke-width': 3 })
      ),
      held ? brace(rcx, rcy, 370, 370) : g({})
    ),
    // The recorder in the heart, its cell with charge bars.
    rect(rcx - 70, rcy - 90, 140, 180, STEEL_D, { rx: 18, stroke: SEAM, 'stroke-width': 4 }),
    ellipse(rcx, rcy - 40, 28, 28, '#0c2630', { stroke: EDGE, 'stroke-width': 3 }),
    g({ class: 'advb-cell', 'data-state': cell }, rect(rcx - 44, rcy + 20, 88, 50, '#0c2630', { stroke: EDGE, 'stroke-width': 3 }), bars > 0 ? path(range(bars).map((i) => box(rcx - 38 + i * 20, rcy + 28, 14, 34)).join(''), '#7fd4ea') : g({})),
    // The gantry from the door to the ring's rim.
    rect(0, 560, 820, 40, STEEL_L, { stroke: SEAM, 'stroke-width': 4 }),
    // The gantry's railing, and the cell's contact below the port.
    line(`M0 470H760${range(8).map((i) => `M${20 + i * 100} 470V560`).join('')}`, '#3e4c5e', 6),
    rect(rcx - 300, rcy + 60, 46, 20, AMBER, { stroke: SEAM, 'stroke-width': 3 }),
    line(range(16).map((i) => seg(i * 52, 600, i * 52 + 20, 700)).join(''), STEEL_D, 6),
    line('M0 560H820', RIM, 2.5),
    // The housing's shield on its guides, at its height over the gantry.
    line(seg(sh.x + 10, 20, sh.x + 10, 560) + seg(sh.x + sh.w - 10, 20, sh.x + sh.w - 10, 560), SEAM, 14),
    g(
      { class: 'advb-shield', 'data-state': shield },
      rect(sh.x + 20, sy - 120, sh.w - 40, 210, '#566a84', { stroke: SEAM, 'stroke-width': 5 }),
      path(range(5).map((i) => poly([[sh.x + 30 + i * 44, sy + 90], [sh.x + 52 + i * 44, sy + 90], [sh.x + 74 + i * 44, sy + 60], [sh.x + 52 + i * 44, sy + 60]])).join(''), AMBER, { opacity: 0.85 })
    ),
    // You: on the gantry, in the port, or through at the recorder.
    path(person(tx, tech === 'port' ? 600 : tech === 'through' ? 520 : 560, tech === 'port' ? 0.7 : 0.9), '#0b0f15', { class: 'advb-tech', 'data-state': tech }),
    line('M40 860L150 720', RIM, 2.5, { opacity: 0.85, 'stroke-dasharray': '18 12' })
  );
}

export const NOW_ART: Readonly<Record<string, (state: St) => SVGGElement>> = { spine, stores, lift, shear };
