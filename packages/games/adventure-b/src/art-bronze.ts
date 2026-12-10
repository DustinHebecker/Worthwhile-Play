import { BRONZE_SHAPES, CIRCLE, QUARRY, RIVER } from './bronze';
import { defs, effectOf, ell, ellipse, g, hash, line, linear, objectState, path, poly, r1, radial, range, rect, seg, standingYou, type St } from './art';

/**
 * Code-drawn scenes of chapter 2, the Bronze-Age site, in chapter 1's "paper diorama" style (flat shapes in a few depth
 * layers, rim light, texture as fine batched lines) moved outdoors: earth, grass, grey stone, timber and river water
 * under a late-afternoon sky. Things you can use carry a pale warm rim. Time objects show their state by shape and
 * position — the slab at the brink, across the crack or broken in it; the raft along the river or broken on the rocks;
 * the boulder along its groove; the stone lying, standing, leaning or fallen; the pit empty, filled or packed — never
 * by colour alone; a held stone gets a dashed brace ring. Marks and effect glyphs are left to the engine view. The
 * picture is decoration: the text view says everything. No `<text>` and no randomness (scatter uses a hash).
 */

// ---------------------------------------------------------------------------------------------------------
// Palette (exported: chapter 8, the hill generations later, reuses it in art-bronze-late.ts)

export const SHADOW = '#1c140c';
export const SKY_TOP = '#5d7894';
export const SKY_LOW = '#efc996';
export const HILL_FAR = '#7d8c8a';
export const GRASS = '#6f7f3e';
export const GRASS_D = '#4e5b2a';
export const GRASS_L = '#93a150';
export const EARTH = '#7b5a39';
export const EARTH_D = '#563d25';
export const STONE = '#8e8d86';
export const STONE_D = '#5f5e58';
export const STONE_L = '#b8b5a8';
export const ROCK = '#a39a86';
export const ROCK_D = '#776f5e';
export const TIMBER = '#8a6237';
export const TIMBER_D = '#5a3d20';
export const ROPE = '#d2b98a';
export const WATER = '#5f8296';
export const WATER_D = '#3f5f72';
export const FOAM = '#eef3f2';
export const THATCH = '#b48e4f';
export const PAINT_RED = '#9c3b26';
export const PAINT_BLACK = '#2a2018';
export const HIDE = '#d9bf93';
export const FIRE = '#f0a43a';
/** Pale warm rim: marks the things you can use. */
export const RIM = '#fbeec6';

const S = BRONZE_SHAPES;
/** The entry of a per-state table, or a fallback (the tables cover every state; the fallback keeps the types total). */
export const pick = <T>(table: Readonly<Record<string, T>>, key: string, fallback: T): T => table[key] ?? fallback;

// ---------------------------------------------------------------------------------------------------------
// Shared outdoor parts

/** Sky with a low sun glow, and two layers of distant hills. */
export function sky(id: string, horizon: number): SVGGElement {
  const far = `M0 ${horizon}` + range(9).map((i) => `Q${i * 200 + 100} ${horizon - 50 - hash(i, 3) * 60} ${(i + 1) * 200} ${horizon - hash(i + 1, 3) * 20}`).join('') + 'V900H0Z';
  const near = `M0 ${horizon + 40}` + range(6).map((i) => `Q${i * 280 + 140} ${horizon - 10 - hash(i, 5) * 50} ${(i + 1) * 280} ${horizon + 30 - hash(i + 1, 5) * 20}`).join('') + 'V900H0Z';
  return g(
    {},
    defs(linear(`${id}-sky`, [[0, SKY_TOP], [0.75, SKY_LOW], [1, '#f3d8ad']]), radial(`${id}-sun`, [[0, '#fff3d6', 0.8], [1, '#fff3d6', 0]])),
    rect(0, 0, 1600, 900, `url(#${id}-sky)`),
    ellipse(1240, horizon - 30, 260, 150, `url(#${id}-sun)`),
    path(far, HILL_FAR, { opacity: 0.55 }),
    path(near, '#7c8b62', { opacity: 0.7 })
  );
}

/** Tufts of grass along a band (one element). */
export function tufts(x0: number, x1: number, y0: number, y1: number, count: number, seed: number, color = GRASS_D): SVGPathElement {
  const d = range(count)
    .map((i) => {
      const x = x0 + hash(i, seed) * (x1 - x0);
      const y = y0 + hash(i, seed + 1) * (y1 - y0);
      const h = 8 + hash(i, seed + 2) * 14;
      return seg(x, y, x - 4, y - h) + seg(x, y, x + 1, y - h * 1.2) + seg(x, y, x + 5, y - h * 0.9);
    })
    .join('');
  return line(d, color, 2, { opacity: 0.8 });
}

/** A trodden path of earth (a way out of the scene): a soft band widening towards the viewer, with a rim. */
export function trail(pts: readonly (readonly [number, number])[], width: number): SVGGElement {
  const d = `M${pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L')}`;
  const last = pts[pts.length - 1] as readonly [number, number];
  const first = pts[0] as readonly [number, number];
  return g(
    {},
    line(d, '#8f7150', width * 2.4, { opacity: 0.35 }),
    line(d, '#a8875c', width * 1.5, { opacity: 0.75 }),
    line(range(5).map((i) => { const t = (i + 0.5) / 5; const x = first[0] + (last[0] - first[0]) * t; const y = first[1] + (last[1] - first[1]) * t; return seg(x - width * 0.4, y, x - width * 0.1, y + 3); }).join(''), EARTH_D, 2, { opacity: 0.5 }),
    line(d, RIM, 2.5, { opacity: 0.85, 'stroke-dasharray': '18 12' })
  );
}

/** A standing stone: a slightly irregular slab with a lit edge (cx at its foot). */
export function standing(cx: number, base: number, w: number, h: number, seed: number): string {
  const t = hash(seed, 9) * 8 - 4;
  return poly([
    [cx - w / 2, base],
    [cx - w / 2 + 4, base - h * 0.7],
    [cx - w / 4 + t, base - h],
    [cx + w / 4 + t, base - h + 6],
    [cx + w / 2 - 3, base - h * 0.6],
    [cx + w / 2, base]
  ]);
}

/** A small person seen from afar (people are present, never in danger). */
export const figure = (x: number, base: number, s = 1): string =>
  ell(x, base - 44 * s, 7 * s, 8 * s) + poly([[x - 11 * s, base], [x - 7 * s, base - 34 * s], [x + 7 * s, base - 34 * s], [x + 11 * s, base]]);

/** Loose fist-sized stones in a pile or a ring (one element). */
export const pebbles = (cx: number, cy: number, rx: number, ry: number, count: number, seed: number): string =>
  range(count)
    .map((i) => {
      const a = hash(i, seed) * Math.PI * 2;
      const d = Math.sqrt(hash(i, seed + 1));
      return ell(cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, 9 + hash(i, seed + 2) * 5, 6 + hash(i, seed + 3) * 3);
    })
    .join('');

// ---------------------------------------------------------------------------------------------------------
// Hill settlement

function hill(state: St): SVGGElement {
  const cp = S.hill['circle-path'];
  const hd = S.hill.hide;
  const el = S.hill.elder;
  const beamUp = (state.time?.stages['river'] ?? 0) > 0;
  const packersUp = (state.time?.stages['quarry'] ?? 0) > 0;
  const ccx = cp.x + cp.w / 2;
  const cbase = cp.y + 200;

  // The circle on the crest: nine old stones on an ellipse, one gap at the front; the new stone lying by it.
  const ring = range(10)
    .filter((i) => i !== 2)
    .map((i) => {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      const x = ccx + Math.cos(a) * 190;
      const y = cbase - 30 + Math.sin(a) * 34;
      const back = Math.sin(a) < 0;
      return { x, y, w: back ? 24 : 32, h: back ? 46 : 64, back, i };
    });
  const backStones = ring.filter((s) => s.back).map((s) => standing(s.x, s.y, s.w, s.h, s.i)).join('');
  const frontStones = ring.filter((s) => !s.back).map((s) => standing(s.x, s.y, s.w, s.h, s.i)).join('');
  const gapX = ccx + Math.cos((2 / 10) * Math.PI * 2 + 0.3) * 190;
  const gapY = cbase - 30 + Math.sin((2 / 10) * Math.PI * 2 + 0.3) * 34;

  // Three huts: round walls, conical thatch, a dark door.
  const huts = [
    [470, 520, 150],
    [1010, 560, 170],
    [300, 640, 120]
  ] as const;
  const hutWalls = huts.map(([x, y, w]) => `M${x - w / 2} ${y}V${y - w * 0.32}H${x + w / 2}V${y}Z`).join('');
  const roofs = huts.map(([x, y, w]) => poly([[x - w / 2 - 14, y - w * 0.3], [x, y - w * 0.95], [x + w / 2 + 14, y - w * 0.3]])).join('');
  const thatch = huts
    .map(([x, y, w]) => range(7).map((k) => seg(x, y - w * 0.95, x - w / 2 - 10 + (k * (w + 20)) / 6, y - w * 0.3)).join(''))
    .join('');
  const doors = huts.map(([x, y, w]) => `M${x - w * 0.1} ${y}V${y - w * 0.22}Q${x} ${y - w * 0.3} ${x + w * 0.1} ${y - w * 0.22}V${y}Z`).join('');

  // The painted hide on its frame, with pictographs: cracked floor + stones, river arrow + hand, frame + boulder.
  const hx = hd.x + 30;
  const hy = hd.y + 30;
  const hw = hd.w - 60;
  const hh = hd.h - 90;
  const hideD = `M${hx} ${hy + 10}Q${hx + hw / 2} ${hy - 12} ${hx + hw} ${hy + 8}Q${hx + hw + 14} ${hy + hh / 2} ${hx + hw - 4} ${hy + hh}Q${hx + hw / 2} ${hy + hh + 16} ${hx + 6} ${hy + hh - 4}Q${hx - 12} ${hy + hh / 2} ${hx} ${hy + 10}Z`;
  const p1 = seg(hx + 20, hy + 70, hx + 40, hy + 40) + seg(hx + 40, hy + 40, hx + 32, hy + 30) + seg(hx + 32, hy + 30, hx + 52, hy + 14);
  const p1stones = ell(hx + 70, hy + 36, 7, 5) + ell(hx + 86, hy + 40, 7, 5) + ell(hx + 78, hy + 28, 7, 5);
  const p2 = `M${hx + 130} ${hy + 20}Q${hx + 170} ${hy + 50} ${hx + 215} ${hy + 60}` + seg(hx + 215, hy + 60, hx + 200, hy + 48) + seg(hx + 215, hy + 60, hx + 198, hy + 68);
  const p2beam = seg(hx + 140, hy + 78, hx + 200, hy + 86);
  const hand = `M${hx + 160} ${hy + 30}l6 26l6 -30l4 30l6 -28l2 30l8 -14l-4 24q-12 10 -26 0z`;
  const p3 = seg(hx + 40, hy + 180, hx + 80, hy + 110) + seg(hx + 80, hy + 110, hx + 120, hy + 180) + `M${hx + 80} ${hy + 112}Q${hx + 130} ${hy + 120} ${hx + 160} ${hy + 160}`;
  const p3stone = poly([[hx + 70, hy + 180], [hx + 74, hy + 140], [hx + 88, hy + 140], [hx + 92, hy + 180]]);
  const p3boulder = ell(hx + 170, hy + 168, 14, 14);

  // The elder: cloak, head, staff, the bronze pin; the hearth beside her.
  const ex = el.x + el.w / 2;
  const eb = el.y + el.h - 20;
  const cloak = `M${ex - 58} ${eb}Q${ex - 52} ${eb - 140} ${ex - 26} ${eb - 210}Q${ex} ${eb - 226} ${ex + 26} ${eb - 210}Q${ex + 52} ${eb - 140} ${ex + 58} ${eb}Z`;
  const fire = `M${ex - 140} ${eb - 6}q-14 -40 6 -70q4 30 14 36q2 -40 18 -54q2 46 16 54q8 -18 4 -34q22 30 4 68z`;

  const qp = S.hill['quarry-path'];
  const rp = S.hill['river-path'];

  return g(
    { class: 'advb-hill' },
    sky('advb-h', 330),
    // The crest under the circle and the hill's long slope down to the paths.
    path(`M0 520Q420 330 ${cp.x - 40} 300Q${ccx} 240 ${cp.x + cp.w + 60} 300Q1520 340 1600 420V900H0Z`, GRASS),
    path(`M0 640Q500 520 900 560T1600 600V900H0Z`, GRASS_L, { opacity: 0.35 }),
    tufts(0, 1600, 440, 880, 70, 11),
    // Stone circle (back stones, the gap and the new stone, front stones).
    ellipse(ccx, cbase - 22, 220, 46, GRASS_D, { opacity: 0.45 }),
    path(backStones, STONE_D),
    g(
      { class: 'advb-hill-new', 'data-raised': 0 },
      path(poly([[gapX - 60, gapY + 14], [gapX + 34, gapY - 2], [gapX + 40, gapY + 12], [gapX - 56, gapY + 26]]), STONE_L, { stroke: SHADOW, 'stroke-width': 2 })
    ),
    path(frontStones, STONE, { stroke: SHADOW, 'stroke-width': 2 }),
    line(ring.filter((s) => !s.back).map((s) => seg(s.x - s.w / 2 + 4, s.y - s.h * 0.7, s.x - s.w / 4, s.y - s.h + 2)).join(''), STONE_L, 2.5),
    // Once the beam is up, the lifting frame stands over the gap; the packing stones wait beside it.
    beamUp
      ? g({ class: 'advb-hill-frame' }, line(seg(gapX - 40, gapY + 10, gapX, gapY - 90) + seg(gapX + 40, gapY + 10, gapX, gapY - 90), TIMBER_D, 6))
      : g({}),
    packersUp ? path(pebbles(gapX + 70, gapY + 16, 18, 6, 7, 4), STONE_D, { class: 'advb-hill-packers' }) : g({}),
    line(`M${cp.x + 30} ${cbase + 40}Q${ccx} ${cbase + 10} ${cp.x + cp.w - 30} ${cbase + 40}`, RIM, 2.5, { opacity: 0.8 }),
    // Huts with smoke.
    ...huts.map(([x, y, w]) => ellipse(x, y + 4, w * 0.62, 12, SHADOW, { opacity: 0.35 })),
    path(hutWalls, '#9c7a52', { stroke: SHADOW, 'stroke-width': 2 }),
    path(roofs, THATCH, { stroke: '#6e5428', 'stroke-width': 2 }),
    line(thatch, '#8c6c38', 1.5, { opacity: 0.8 }),
    path(doors, '#2d2114'),
    line(range(14).map((i) => seg(1120 + i * 22, 640 - i * 6, 1120 + i * 22, 600 - i * 6)).join('') + 'M1118 626L1410 548M1118 612L1410 534', TIMBER_D, 3),
    path(figure(880, 600, 0.9) + figure(1210, 560, 0.85) + figure(250, 560, 0.8), '#3b2c22'),
    line(range(3).map((i) => `M${600 + i * 14} ${640}q-24 -60 4 -120q26 -50 -4 -110`).join(''), '#e8e2d6', 6, { opacity: 0.25 }),
    // The painted hide on its drying frame.
    line(seg(hd.x + 10, hd.y + hd.h, hd.x + 20, hd.y) + seg(hd.x + hd.w - 10, hd.y + hd.h, hd.x + hd.w - 20, hd.y) + seg(hd.x, hd.y + 16, hd.x + hd.w, hd.y + 16), TIMBER_D, 9),
    line(range(8).map((i) => seg(hx + (i * hw) / 7, hy + (i % 2) * 4, hx + (i * hw) / 7, hd.y + 16)).join(''), ROPE, 1.5),
    path(hideD, HIDE, { stroke: '#8f6f45', 'stroke-width': 3 }),
    line(p1 + p2 + p2beam + p3, PAINT_BLACK, 4),
    path(p1stones + p3stone + p3boulder, PAINT_RED),
    path(hand, PAINT_RED, { opacity: 0.9 }),
    line(`M${hx} ${hy + 10}Q${hx + hw / 2} ${hy - 12} ${hx + hw} ${hy + 8}`, RIM, 2.5),
    // The hearth and the elder.
    ellipse(ex - 120, eb + 2, 60, 14, SHADOW, { opacity: 0.4 }),
    path(pebbles(ex - 120, eb - 2, 46, 8, 9, 7), STONE_D),
    path(fire, FIRE, { opacity: 0.9 }),
    ellipse(ex, eb + 4, 70, 12, SHADOW, { opacity: 0.4 }),
    line(seg(ex + 62, eb, ex + 50, eb - 250), TIMBER_D, 7),
    path(cloak, '#6d4a37', { stroke: SHADOW, 'stroke-width': 2 }),
    path(`M${ex - 30} ${eb - 190}Q${ex} ${eb - 120} ${ex + 30} ${eb - 190}L${ex + 22} ${eb - 206}Q${ex} ${eb - 196} ${ex - 22} ${eb - 206}Z`, '#8b5f45'),
    ellipse(ex, eb - 238, 22, 26, '#c79a72', { stroke: SHADOW, 'stroke-width': 2 }),
    path(`M${ex - 24} ${eb - 240}Q${ex} ${eb - 280} ${ex + 24} ${eb - 240}Q${ex + 30} ${eb - 200} ${ex + 18} ${eb - 190}Q${ex + 16} ${eb - 236} ${ex} ${eb - 256}Q${ex - 16} ${eb - 236} ${ex - 18} ${eb - 190}Q${ex - 30} ${eb - 200} ${ex - 24} ${eb - 240}Z`, '#d9d4c8'),
    ellipse(ex + 16, eb - 196, 6, 6, '#d6a24a', { stroke: SHADOW, 'stroke-width': 1.5 }),
    line(`M${ex - 26} ${eb - 210}Q${ex} ${eb - 226} ${ex + 26} ${eb - 210}`, RIM, 2.5),
    // Paths down: to the quarry (pale cut rock below) and to the river (a glint of water and reeds).
    // The quarry's lip below the hill: a jagged cut of pale rock with its strata.
    path(`M${qp.x - 20} ${qp.y + qp.h}L${qp.x - 20} ${qp.y + 90}L${qp.x + 40} ${qp.y + 70}L${qp.x + 90} ${qp.y + 96}L${qp.x + 150} ${qp.y + 74}L${qp.x + 230} ${qp.y + 100}L${qp.x + qp.w} ${qp.y + 130}V${qp.y + qp.h}Z`, ROCK),
    path(`M${qp.x - 20} ${qp.y + 130}H${qp.x + qp.w}V${qp.y + qp.h}H${qp.x - 20}Z`, ROCK_D, { opacity: 0.45 }),
    line(range(3).map((i) => seg(qp.x - 20, qp.y + 110 + i * 22, qp.x + qp.w, qp.y + 140 + i * 18)).join(''), ROCK_D, 2),
    trail([[qp.x + 280, qp.y + 10], [qp.x + 170, qp.y + 60], [qp.x + 120, qp.y + 140]], 22),
    path(`M${rp.x} ${rp.y + rp.h}Q${rp.x + 120} ${rp.y + 140} ${rp.x + rp.w} ${rp.y + 120}V${rp.y + rp.h}Z`, WATER),
    line(range(4).map((i) => seg(rp.x + 60 + i * 60, rp.y + 200 + (i % 2) * 20, rp.x + 100 + i * 60, rp.y + 196 + (i % 2) * 20)).join(''), FOAM, 2, { opacity: 0.6 }),
    tufts(rp.x, rp.x + rp.w, rp.y + 110, rp.y + 160, 18, 23, GRASS_D),
    trail([[rp.x + 10, rp.y + 10], [rp.x + 90, rp.y + 70], [rp.x + 150, rp.y + 130]], 22)
  );
}

// ---------------------------------------------------------------------------------------------------------
// Quarry (room): the slab at the brink, across the crack, or broken in it; your place on the slope

/** Where the slab lies in each state (a quadrilateral) — the picture follows the state. */
const SLAB_AT: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
  brink: [[250, 232], [448, 216], [462, 262], [262, 282]],
  across: [[930, 600], [1190, 592], [1194, 634], [934, 644]],
  cracked: [[1012, 700], [1062, 690], [1060, 790], [1018, 800]]
};
const CLIMBER_AT: Readonly<Record<string, readonly [number, number]>> = { top: [170, 330], foot: [880, 800], over: [1300, 810] };

function quarry(state: St): SVGGElement {
  const slab = objectState(state, QUARRY, 'slab');
  const stake = objectState(state, QUARRY, 'stake');
  const climber = objectState(state, QUARRY, 'climber');
  const st = S.quarry.stake;
  const [cx, cy] = pick(CLIMBER_AT, climber, [170, 330]);
  const slabPts = pick(SLAB_AT, slab, []);
  const stakeX = st.x + 90;
  const stakeY = st.y + 110;
  const slabEnd = slabPts[0] as readonly [number, number];
  // Strata lines across the cut walls.
  const strata = range(9).map((i) => `M0 ${120 + i * 46 + hash(i, 4) * 10}Q800 ${100 + i * 50} 1600 ${130 + i * 44}`).join('');
  const toolMarks = range(40)
    .map((i) => {
      const x = hash(i, 8) * 1600;
      const y = 80 + hash(i, 9) * 380;
      return seg(x, y, x + 6, y + 18);
    })
    .join('');
  const crack = `M1000 560L1030 610L1012 660L1040 720L1022 800L1050 900H1150L1122 820L1140 740L1118 670L1134 610L1110 560Z`;

  return g(
    { class: 'advb-quarry' },
    defs(linear('advb-q-sky', [[0, SKY_TOP], [1, SKY_LOW]]), linear('advb-q-crack', [[0, '#2a2117'], [1, '#0d0906']]), linear('advb-q-wall', [[0, '#b3a88f'], [1, '#857b66']])),
    rect(0, 0, 1600, 900, 'url(#advb-q-sky)'),
    // The cut walls of the quarry bowl, with strata and tool marks.
    path('M0 60Q400 30 800 70T1600 50V560H0Z', 'url(#advb-q-wall)'),
    path('M1120 60Q1300 200 1600 180V560H1200Z', ROCK_D, { opacity: 0.25 }),
    line(strata, ROCK_D, 2.5, { opacity: 0.7 }),
    line(toolMarks, ROCK_D, 2, { opacity: 0.5 }),
    tufts(0, 1600, 50, 80, 30, 31, GRASS),
    // The quarry floor on both sides of the crack, with chips and cut blocks lying about.
    path('M0 560H1600V900H0Z', '#b9ae95'),
    line('M560 560H1000M1110 560H1600', STONE_L, 3),
    path(range(14).map((i) => ell(600 + hash(i, 21) * 980, 600 + hash(i, 22) * 280, 5 + hash(i, 23) * 6, 3 + hash(i, 24) * 3)).join(''), ROCK_D, { opacity: 0.6 }),
    path(poly([[640, 640], [760, 630], [770, 690], [650, 700]]) + poly([[1440, 800], [1580, 790], [1590, 860], [1450, 868]]), STONE, { stroke: SHADOW, 'stroke-width': 2 }),
    line(seg(640, 640, 760, 630) + seg(1440, 800, 1580, 790), STONE_L, 2.5),
    // The top ledge and the cut cliff below it; the scree slope from the brink down to the crack.
    path('M0 330H520L600 560H0Z', '#8d8471'),
    line(range(6).map((i) => seg(0, 370 + i * 34, 540 + i * 12, 370 + i * 34)).join(''), ROCK_D, 2.5, { opacity: 0.6 }),
    path('M0 280H520L540 330H0Z', '#c2b89f'),
    line('M0 280H520', STONE_L, 3),
    path('M470 300L560 290L980 800L960 880L860 880Z', '#a69a80'),
    line(range(16).map((i) => { const t = i / 15; const x = 520 + t * 420; const y = 310 + t * 500; return seg(x - 30 + hash(i, 25) * 20, y, x + 30, y + 6); }).join(''), ROCK_D, 3, { opacity: 0.7 }),
    path(range(12).map((i) => { const t = hash(i, 26); return ell(520 + t * 420 + hash(i, 27) * 40, 320 + t * 500, 8, 5); }).join(''), STONE_D, { opacity: 0.7 }),
    tufts(0, 520, 270, 290, 16, 33, GRASS_D),
    path(crack, 'url(#advb-q-crack)'),
    line('M1000 560L1030 610L1012 660L1040 720L1022 800L1050 900', '#3a2d1e', 3),
    // The packing stones stacked beyond the crack.
    path(pebbles(1400, 680, 120, 50, 26, 13), STONE, { stroke: STONE_D, 'stroke-width': 2 }),
    line(range(6).map((i) => seg(1300 + i * 40, 640, 1310 + i * 40, 636)).join(''), RIM, 2, { opacity: 0.7 }),
    // The stake and its rope (taut to the slab while tied; loose in the grass once freed).
    line(seg(stakeX, stakeY + 40, stakeX + 6, stakeY - 70), TIMBER_D, 16),
    line(seg(stakeX - 2, stakeY - 70, stakeX + 8, stakeY - 70), TIMBER, 10),
    stake === 'tied'
      ? line(`M${stakeX + 4} ${stakeY - 30}Q${(stakeX + slabEnd[0]) / 2} ${stakeY - 40} ${slabEnd[0] + 10} ${slabEnd[1] + 10}`, ROPE, 4, { class: 'advb-rope', 'data-state': stake })
      : line(`M${stakeX + 4} ${stakeY - 30}q30 60 70 40q40 -10 60 30q10 30 -40 30`, ROPE, 4, { class: 'advb-rope', 'data-state': stake }),
    line(seg(st.x + 30, st.y + 10, st.x + st.w - 30, st.y + 10), RIM, 2.5),
    // The slab where its state puts it.
    g(
      { class: 'advb-slab', 'data-state': slab },
      ellipse((slabPts[0]?.[0] ?? 0) / 2 + (slabPts[2]?.[0] ?? 0) / 2, (slabPts[2]?.[1] ?? 0) + 8, 120, 10, SHADOW, { opacity: 0.35 }),
      slab === 'brink' ? ellipse(356, 282, 70, 9, TIMBER_D) : g({}),
      slab === 'cracked'
        ? path(poly([[990, 720], [1040, 700], [1046, 760], [998, 772]]) + poly([[1050, 760], [1100, 744], [1096, 800], [1056, 808]]), STONE, { stroke: SHADOW, 'stroke-width': 3 })
        : path(poly(slabPts), STONE, { stroke: SHADOW, 'stroke-width': 3 }),
      slab === 'cracked' ? g({}) : line(seg(slabPts[0]?.[0] ?? 0, slabPts[0]?.[1] ?? 0, slabPts[1]?.[0] ?? 0, slabPts[1]?.[1] ?? 0), STONE_L, 3)
    ),
    // The way back up: steps cut into the rock.
    line(range(5).map((i) => seg(60 + i * 26, 180 - i * 30, 120 + i * 26, 180 - i * 30)).join(''), STONE_L, 6),
    line('M50 190L180 50', RIM, 2.5, { opacity: 0.8 }),
    // You, standing where you are, the tuner raised; a soft glow on the ground under you.
    g(
      { class: 'advb-you', 'data-at': climber },
      ellipse(cx, cy, 70, 20, '#fff1c8', { opacity: 0.35 }),
      path(standingYou(cx, cy, 0.8), '#3b3129', { stroke: '#fff1c8', 'stroke-width': 2.5, 'stroke-linejoin': 'round' })
    )
  );
}

// ---------------------------------------------------------------------------------------------------------
// River bend (room): the raft along the river, the beam on the bank, on the raft, or ashore

/** Raft position and scale along the river (far = small). */
const RAFT_AT: Readonly<Record<string, readonly [number, number, number]>> = {
  landing: [250, 250, 0.45],
  midstream: [600, 370, 0.65],
  bend: [880, 600, 0.9],
  rapids: [1240, 540, 0.85],
  broken: [1400, 600, 0.85]
};

function raftShape(x: number, y: number, s: number, broken: boolean): SVGGElement {
  const logs = range(5)
    .map((i) => {
      const dx = broken ? (hash(i, 41) - 0.5) * 120 * s : 0;
      const dy = broken ? (hash(i, 42) - 0.5) * 50 * s : 0;
      const ang = broken ? (hash(i, 43) - 0.5) * 50 : 0;
      const lx = x - 80 * s + dx;
      const ly = y - 30 * s + i * 14 * s + dy;
      return `M${r1(lx)} ${r1(ly)}l${r1(160 * s * Math.cos((ang * Math.PI) / 180))} ${r1(160 * s * Math.sin((ang * Math.PI) / 180))}`;
    })
    .join('');
  return g({}, ellipse(x, y + 26 * s, 100 * s, 18 * s, WATER_D, { opacity: 0.6 }), line(logs, TIMBER, 13 * s), line(logs, TIMBER_D, 3 * s, { opacity: 0.6, transform: `translate(0 ${r1(4 * s)})` }), broken ? g({}) : line(seg(x - 60 * s, y - 34 * s, x - 60 * s, y + 30 * s) + seg(x + 60 * s, y - 34 * s, x + 60 * s, y + 30 * s), ROPE, 3 * s));
}

function river(state: St): SVGGElement {
  const raft = objectState(state, RIVER, 'raft');
  const beam = objectState(state, RIVER, 'beam');
  const [rx, ry, rs] = pick(RAFT_AT, raft, [250, 250, 0.45]);
  const bm = S.river.beam;
  const ld = S.river.landing;
  const water = 'M300 190Q420 160 560 200Q900 300 1120 400Q1350 450 1600 430V720Q1300 700 1100 690Q900 680 700 600Q480 470 300 260Z';
  const flow = range(14)
    .map((i) => {
      const t = i / 13;
      const x = 360 + t * 1150;
      const y = 230 + t * 360 + hash(i, 51) * 50;
      return `M${r1(x)} ${r1(y)}q${r1(20 + t * 30)} ${r1(6 + t * 8)} ${r1(40 + t * 60)} 0`;
    })
    .join('');
  const rocks = ell(1330, 560, 46, 22) + ell(1430, 610, 60, 26) + ell(1500, 540, 38, 18) + ell(1380, 640, 30, 14);
  const foam = range(10).map((i) => `M${1290 + hash(i, 61) * 240} ${520 + hash(i, 62) * 140}q14 -10 28 0`).join('');
  const reeds = range(30)
    .map((i) => {
      const x = 240 + hash(i, 71) * 1360;
      const y = 700 + hash(i, 72) * 40;
      return seg(x, y, x - 6 + hash(i, 73) * 12, y - 50 - hash(i, 74) * 40);
    })
    .join('');
  const beamAt = (x: number, y: number, len: number, s: number): SVGGElement =>
    g({}, line(seg(x - len / 2, y, x + len / 2, y - 8 * s), '#7a542c', 18 * s), line(seg(x - len / 2, y - 6 * s, x + len / 2, y - 14 * s), '#a3784a', 4 * s));

  return g(
    { class: 'advb-river' },
    sky('advb-r', 260),
    // The far bank with alders, the near bank where you stand.
    path('M0 270Q260 200 300 190L300 260Q480 470 700 600Q300 560 0 600Z', GRASS),
    path('M560 200Q900 300 1120 400Q1350 450 1600 430V330Q1300 360 1100 300Q850 210 560 170Z', GRASS_D),
    path(range(7).map((i) => ell(640 + i * 150, 230 + i * 30 - hash(i, 81) * 20, 46, 60)).join(''), '#46562a'),
    path(water, WATER),
    line(flow, '#cfe0e6', 2.5, { opacity: 0.55 }),
    path(rocks, STONE_D, { stroke: SHADOW, 'stroke-width': 2 }),
    line(foam, FOAM, 3, { opacity: 0.85 }),
    path('M0 600Q300 560 700 600Q900 680 1100 690Q1300 700 1600 720V900H0Z', GRASS),
    line(reeds, '#5c6a34', 3),
    path(range(8).map((i) => ell(980 + hash(i, 75) * 560, 760 + hash(i, 76) * 110, 16 + hash(i, 77) * 14, 9 + hash(i, 78) * 6)).join(''), STONE_D, { opacity: 0.8 }),
    tufts(0, 1600, 760, 890, 40, 83),
    // The landing upstream with two of the people waiting (and the beam ashore, once it is).
    line(seg(ld.x + 60, ld.y + 150, ld.x + 250, ld.y + 120) + seg(ld.x + 90, ld.y + 160, ld.x + 90, ld.y + 120) + seg(ld.x + 220, ld.y + 130, ld.x + 220, ld.y + 100), TIMBER_D, 7),
    path(figure(ld.x + 120, ld.y + 140, 0.7) + figure(ld.x + 170, ld.y + 134, 0.7), '#3b2c22'),
    beam === 'ashore' ? g({ class: 'advb-beam', 'data-state': beam }, beamAt(ld.x + 150, ld.y + 160, 120, 0.5)) : g({}),
    line(seg(ld.x + 40, ld.y + 175, ld.x + 280, ld.y + 140), RIM, 2, { opacity: 0.7 }),
    // The raft where the current (or a rewind) has it; the beam rides on it once loaded.
    g({ class: 'advb-raft', 'data-state': raft }, raftShape(rx, ry, rs, raft === 'broken'), beam === 'loaded' ? g({ class: 'advb-beam', 'data-state': beam }, beamAt(rx, ry - 6 * rs, 200 * rs, rs)) : g({})),
    // The beam on the bank.
    beam === 'bank'
      ? g({ class: 'advb-beam', 'data-state': beam }, ellipse(bm.x + bm.w / 2, bm.y + 92, 220, 14, SHADOW, { opacity: 0.35 }), beamAt(bm.x + bm.w / 2, bm.y + 80, 380, 1), line(seg(bm.x + 40, bm.y + 60, bm.x + bm.w - 40, bm.y + 52), RIM, 2.5))
      : g({}),
    // The path back up.
    trail([[180, 880], [120, 780], [140, 700]], 24)
  );
}

// ---------------------------------------------------------------------------------------------------------
// Stone circle (room): the stone lying, standing, leaning, fallen or set; the boulder along its groove

/** The new stone in each state: polygon of its outline. */
const STONE_AT: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
  lying: [[440, 600], [460, 560], [800, 610], [796, 650]],
  upright: [[750, 660], [758, 300], [800, 262], [866, 290], [872, 660]],
  set: [[750, 660], [758, 300], [800, 262], [866, 290], [872, 660]],
  leaning: [[760, 660], [870, 330], [920, 300], [970, 350], [880, 670]],
  down: [[820, 640], [840, 600], [1100, 700], [1086, 744]]
};
/** Where the rope leaves the stone's head, per state. */
const HEAD_AT: Readonly<Record<string, readonly [number, number]>> = { lying: [452, 572], upright: [806, 268], set: [806, 268], leaning: [924, 306], down: [1096, 716] };
const RAMMER_AT: Readonly<Record<string, readonly [number, number]>> = { chocked: [1450, 330], 'at-pit': [1070, 610], taut: [1270, 770], below: [1470, 850] };

function circle(state: St): SVGGElement {
  const stone = objectState(state, CIRCLE, 'stone');
  const pit = objectState(state, CIRCLE, 'pit');
  const rammer = objectState(state, CIRCLE, 'rammer');
  const chock = objectState(state, CIRCLE, 'chock');
  const held = effectOf(state, CIRCLE, 'stone') === 'hold';
  const pt = S.circle.pit;
  const ch = S.circle.chock;
  const pcx = pt.x + pt.w / 2;
  const pcy = pt.y + 50;
  const [bx, by] = pick(RAMMER_AT, rammer, [1450, 330]);
  const [hx, hy] = pick(HEAD_AT, stone, [452, 572]);
  const outline = pick(STONE_AT, stone, []);
  const apex: readonly [number, number] = [810, 150];
  // The old ring behind: stones on an ellipse around the crest, the people standing among them.
  const old = range(11)
    .map((i) => {
      const a = Math.PI + (i / 10) * Math.PI;
      return { x: 800 + Math.cos(a) * 640, y: 470 + Math.sin(a) * 150, i };
    })
    .filter((s) => Math.abs(s.x - 810) > 120);
  const oldStones = old.map((s) => standing(s.x, s.y, 54, 140 + hash(s.i, 91) * 40, s.i)).join('');
  const people = figure(300, 500, 1) + figure(345, 492, 0.95) + figure(1300, 500, 1) + figure(1250, 494, 0.9) + figure(560, 380, 0.8);
  const taut = rammer === 'taut' || rammer === 'at-pit';
  const rope =
    rammer === 'below'
      ? `M${hx} ${hy}L${apex[0]} ${apex[1]}Q${apex[0] + 120} ${apex[1] + 300} ${apex[0] + 200} ${apex[1] + 520}`
      : taut
        ? `M${hx} ${hy}L${apex[0]} ${apex[1]}L${bx} ${by - 40}`
        : `M${hx} ${hy}L${apex[0]} ${apex[1]}Q${(apex[0] + bx) / 2} ${apex[1] + 80} ${bx} ${by - 40}`;
  const groove = 'M1460 260Q1300 420 1090 560Q1040 620 1180 720Q1350 820 1500 880';
  const packed = pit === 'packed';

  return g(
    { class: 'advb-circle' },
    sky('advb-c', 420),
    path('M0 480Q400 420 800 430T1600 480V900H0Z', GRASS),
    tufts(0, 1600, 480, 890, 60, 93),
    path(oldStones, STONE, { stroke: SHADOW, 'stroke-width': 2 }),
    line(old.map((s) => seg(s.x - 22, s.y - 90, s.x - 10, s.y - 130)).join(''), STONE_L, 2.5),
    path(people, '#3b2c22', { opacity: 0.9 }),
    // The boulder's groove down the slope, past the pit.
    line(groove, EARTH_D, 30, { opacity: 0.5 }),
    line(groove, EARTH, 18, { opacity: 0.6 }),
    // The pit: empty, filled with loose packing, or rammed tight.
    g(
      { class: 'advb-pit', 'data-state': pit },
      ellipse(pcx, pcy, 150, 44, EARTH_D),
      ellipse(pcx, pcy - 4, 132, 34, '#2d1f12'),
      pit === 'open' ? g({}) : path(pebbles(pcx, pcy - 2, packed ? 118 : 108, packed ? 20 : 28, packed ? 26 : 18, packed ? 97 : 95), packed ? STONE_D : STONE, { stroke: SHADOW, 'stroke-width': 1.5 }),
      packed ? ellipse(pcx, pcy - 2, 124, 26, 'none', { stroke: EARTH_D, 'stroke-width': 6 }) : g({}),
      line(`M${pcx - 140} ${pcy + 30}Q${pcx} ${pcy + 60} ${pcx + 140} ${pcy + 30}`, RIM, 2.5)
    ),
    // The frame of beams over the pit.
    line(seg(640, 720, apex[0], apex[1]) + seg(990, 720, apex[0], apex[1]), TIMBER_D, 12),
    line(seg(640, 720, apex[0], apex[1]), TIMBER, 4, { transform: 'translate(-3 0)' }),
    line(seg(700, 520, 920, 520), TIMBER_D, 8),
    // The new stone where its state puts it; a held stone gets a dashed brace ring.
    g(
      { class: 'advb-stone', 'data-state': stone },
      ellipse(stone === 'down' ? 960 : stone === 'lying' ? 620 : 812, stone === 'down' ? 730 : 664, 130, 14, SHADOW, { opacity: 0.35 }),
      path(poly(outline), STONE_L, { stroke: SHADOW, 'stroke-width': 3 }),
      line(seg(outline[0]?.[0] ?? 0, outline[0]?.[1] ?? 0, outline[1]?.[0] ?? 0, outline[1]?.[1] ?? 0), '#d8d4c6', 3),
      held ? ellipse(812, 470, 110, 230, 'none', { stroke: RIM, 'stroke-width': 4, 'stroke-dasharray': '30 16', class: 'advb-brace' }) : g({})
    ),
    // The rope from the stone's head over the frame to the boulder.
    line(rope, ROPE, 4, { class: 'advb-rope', 'data-taut': taut ? 1 : 0 }),
    // The chock, in place under the boulder or knocked into the grass.
    g(
      { class: 'advb-chock', 'data-state': chock },
      chock === 'in'
        ? path(poly([[ch.x + 40, ch.y + 110], [ch.x + 140, ch.y + 70], [ch.x + 150, ch.y + 110]]), TIMBER, { stroke: SHADOW, 'stroke-width': 2 })
        : path(poly([[ch.x + 10, ch.y + 120], [ch.x + 90, ch.y + 116], [ch.x + 70, ch.y + 92]]), TIMBER, { stroke: SHADOW, 'stroke-width': 2 }),
      line(seg(ch.x + 20, ch.y + 128, ch.x + 150, ch.y + 128), RIM, 2.5)
    ),
    // The boulder along its groove.
    g(
      { class: 'advb-rammer', 'data-state': rammer },
      ellipse(bx, by + 46, 60, 12, SHADOW, { opacity: 0.35 }),
      ellipse(bx, by, 58, 54, '#8a8478', { stroke: SHADOW, 'stroke-width': 3 }),
      line(`M${bx - 40} ${by - 20}Q${bx - 20} ${by - 44} ${bx + 10} ${by - 46}`, STONE_L, 3),
      line(seg(bx - 30, by + 10, bx + 20, by + 24) + seg(bx - 6, by - 20, bx + 30, by - 6), STONE_D, 2)
    ),
    // The path down.
    trail([[180, 880], [120, 790], [150, 710]], 24)
  );
}

export const BRONZE_ART: Readonly<Record<string, (state: St) => SVGGElement>> = { hill, quarry, river, circle };
