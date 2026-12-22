import { FAR_GARDEN, FAR_HEART, FAR_RING, FAR_SHAPES } from './far';
import {
  AMBER,
  EDGE,
  LAMP,
  RIM,
  SEAM,
  SHADOW,
  STEEL_D,
  box,
  defs,
  effectOf,
  ell,
  ellipse,
  g,
  grating,
  hash,
  line,
  linear,
  objectState,
  panels,
  path,
  poly,
  radial,
  range,
  rect,
  seg,
  standingYou,
  type St
} from './art';

/**
 * Code-drawn scenes of chapter 10, the station far in the future: the chapter-1 station style grown old — rusted panels,
 * roots through the grating, leaves in every seam, a thin green light from cracks in the ceiling. Time objects show their
 * state by shape and position, never by colour alone: the bean vines as a thicket, in flower, in seed (pods), withered
 * (bare hanging stems) or sprouting, your arm at rest, reaching, on the cell or pulling it out; her chart's place on its
 * drift, on the hook or in your hands, the panel's angle across the corridor; the tide's height in the core, the coil's
 * rings lit one by one, the iris closing step by step, the prism growing facet by facet, you at the iris, on the path or
 * in the core. A held thing gets a dashed brace ring. Marks and effect glyphs are left to the engine view. No `<text>`
 * and no randomness.
 */

const S = FAR_SHAPES;
const RUST = '#5a4436';
const RUST_D = '#3b2d26';
const RUST_L = '#7b5d47';
const LEAF = '#5f7f42';
const LEAF_D = '#3d5a30';
const LEAF_L = '#8fae62';
const DRY = '#8a7446';
const ROOT = '#b5a283';
const WORN = '#e6d7a8';
const SKIN = '#cfd8e2';
const pick = <T>(table: Readonly<Record<string, T>>, key: string, fallback: T): T => table[key] ?? fallback;

/** A dashed brace ring: the art's sign of a held thing (the view draws the effect glyph). */
const brace = (cx: number, cy: number, rx: number, ry: number): SVGElement =>
  ellipse(cx, cy, rx, ry, 'none', { stroke: RIM, 'stroke-width': 4, 'stroke-dasharray': '30 16', class: 'advb-brace' });
const diamond = (x: number, y: number, r: number): string => `M${x} ${y - r}L${x + r * 0.7} ${y}L${x} ${y + r}L${x - r * 0.7} ${y}Z`;
/** Leaves scattered over a box (one path). */
const leaves = (x: number, y: number, w: number, h: number, count: number, seed: number, r = 16): string =>
  range(count)
    .map((i) => ell(x + hash(i, seed) * w, y + hash(i, seed + 1) * h, r * (0.7 + hash(i, seed + 2) * 0.7), r * 0.55))
    .join('');
/** Hanging vines: wavy stems from the top edge of a box (one path). */
const vines = (x: number, y: number, w: number, h: number, count: number, seed: number): string =>
  range(count)
    .map((i) => {
      const vx = x + ((i + 0.5) / count) * w;
      const len = h * (0.6 + hash(i, seed) * 0.4);
      return `M${vx} ${y}q${20 - hash(i, seed + 3) * 40} ${len / 2} 0 ${len}`;
    })
    .join('');
/** The rusted walls, cracked ceiling light and grating shared by the far-future rooms. */
const ruin = (id: string, seed: number): SVGElement[] => [
  defs(
    linear(`${id}-wall`, [[0, '#2a2420'], [0.6, '#3a322b'], [1, '#1f1b18']]),
    radial(`${id}-light`, [[0, '#d5e8b4', 0.5], [1, '#d5e8b4', 0]]),
    radial(`${id}-glow`, [[0, '#e8fbff', 0.9], [0.5, '#8fd4e6', 0.45], [1, '#8fd4e6', 0]]),
    linear(`${id}-floor`, [[0, '#2a2622'], [1, '#12100e']])
  ),
  rect(0, 0, 1600, 900, `url(#${id}-wall)`),
  panels(0, 40, 1600, 660, 200, seed, RUST),
  line(range(5).map((i) => `M${180 + i * 310} 0l${30 - hash(i, seed) * 60} 60l${20} 40`).join(''), '#e4f0c8', 5, { opacity: 0.8 }),
  ellipse(800, 60, 900, 260, `url(#${id}-light)`),
  grating(700, 800, 380, seed + 1, `url(#${id}-floor)`)
];

// ---------------------------------------------------------------------------------------------------------
// Calibration bay, far future (hub)

function farBay(state: St): SVGGElement {
  const b = S['far-bay'];
  const lit = (state.flags['ilo-lit'] ?? 0) > 0;
  const tuned = (state.flags['capacity'] ?? 0) >= 4;
  const rcx = b.rig.x + b.rig.w / 2;
  const rcy = b.rig.y + b.rig.h / 2;
  const cx = b.chief.x + b.chief.w / 2;
  const cy = b.chief.y;
  const lx = b.lens.x + b.lens.w / 2;
  const ly = b.lens.y + b.lens.h / 2;
  const hd = b['heart-door'];
  const gd = b['garden-door'];
  const rd = b['ring-door'];
  return g(
    { class: 'advb-far-bay' },
    ...ruin('advb-fb', 111),
    // The rusted rig, moss in its seams, its switch flipped.
    ellipse(rcx, rcy, 150, 240, 'none', { stroke: RUST_D, 'stroke-width': 46 }),
    ellipse(rcx, rcy, 150, 240, 'none', { stroke: RUST_L, 'stroke-width': 30 }),
    path(leaves(b.rig.x, b.rig.y + 380, b.rig.w, 120, 16, 113, 14), LEAF_D),
    rect(rcx - 70, b.rig.y + 470, 140, 60, RUST_D, { stroke: SEAM, 'stroke-width': 4 }),
    path(diamond(rcx, b.rig.y + 500, 14), 'none', { stroke: WORN, 'stroke-width': 3 }),
    // The doorway to the garden, hung with leaves.
    rect(gd.x, gd.y, gd.w, gd.h, SEAM),
    rect(gd.x + 20, gd.y + 20, gd.w - 40, gd.h - 20, '#4d6b38'),
    line(vines(gd.x + 10, gd.y, gd.w - 20, gd.h * 0.8, 7, 115), LEAF_D, 7),
    path(leaves(gd.x, gd.y, gd.w, gd.h * 0.8, 22, 117), LEAF),
    // The ring's pressure door: its panel dark, lit once Ilo is awake.
    rect(rd.x, rd.y, rd.w, rd.h, SEAM, { rx: 8 }),
    rect(rd.x + 16, rd.y + 16, rd.w - 32, rd.h - 16, RUST_L),
    g({ class: 'advb-far-ring-door', 'data-lit': lit ? 1 : 0 }, rect(rd.x + 60, rd.y + 60, rd.w - 120, 40, lit ? '#9fe3f2' : '#1c1a18', { stroke: SEAM, 'stroke-width': 4 }), lit ? line(seg(rd.x + 76, rd.y + 80, rd.x + rd.w - 76, rd.y + 80), '#ffffff', 4) : g({})),
    // Old Ilo's lens: cracked and dim, or clear.
    g(
      { class: 'advb-far-ilo', 'data-lit': lit ? 1 : 0 },
      lit ? ellipse(lx, ly, 100, 100, 'url(#advb-fb-glow)') : g({}),
      ellipse(lx, ly, 54, 54, lit ? '#a9e6f5' : '#4c6470', { stroke: SEAM, 'stroke-width': 8 }),
      line(`M${lx - 30} ${ly - 34}l24 26l-10 20l28 24`, '#20303a', 3)
    ),
    // The hatch to the heart, two diamonds on its rim: shut, or open on the heart's light.
    g(
      { class: 'advb-far-heart-door', 'data-open': tuned ? 1 : 0 },
      ellipse(hd.x + hd.w / 2, hd.y + 220, 110, 46, RUST_D, { stroke: SEAM, 'stroke-width': 6 }),
      ellipse(hd.x + hd.w / 2, hd.y + 220, 80, 30, tuned ? '#cfeef8' : RUST_L),
      path(diamond(hd.x + 60, hd.y + 250, 12) + diamond(hd.x + 90, hd.y + 258, 12), 'none', { stroke: WORN, 'stroke-width': 3 })
    ),
    // Roots up through the grating.
    line(range(6).map((i) => `M${b.roots.x + i * 60} 900q${30 - i * 10} -120 ${50 + i * 8} -${120 + (i % 3) * 40}`).join(''), ROOT, 20, { 'stroke-linecap': 'round' }),
    // The chief on her crate, the worn tuner in her lap.
    rect(cx - 70, cy + 230, 140, 90, RUST_L, { stroke: SEAM, 'stroke-width': 4 }),
    path(poly([[cx - 50, cy + 240], [cx - 38, cy + 110], [cx + 38, cy + 110], [cx + 50, cy + 240]]) + poly([[cx - 40, cy + 220], [cx + 60, cy + 220], [cx + 70, cy + 316], [cx + 30, cy + 316], [cx + 20, cy + 250], [cx - 40, cy + 250]]), '#5b6b80', { stroke: SEAM, 'stroke-width': 3 }),
    ellipse(cx, cy + 74, 30, 34, '#e0cdb8', { stroke: SEAM, 'stroke-width': 3 }),
    path(`M${cx - 34} ${cy + 74}q0 -46 34 -46t34 46q-12 -24 -34 -24t-34 24Z`, '#d9dde2'),
    rect(cx - 4, cy + 200, 46, 24, '#8d99a8', { rx: 8, stroke: SEAM, 'stroke-width': 3 }),
    line(`M${rd.x} ${rd.y}H${rd.x + rd.w}M${gd.x} ${gd.y}H${gd.x + gd.w}`, RIM, 2.5)
  );
}

// ---------------------------------------------------------------------------------------------------------
// Wild garden (hasten, then hold or slow)

/** How far your arm reaches into the vines, by state. */
const ARM: Readonly<Record<string, number>> = { back: 0, reaching: 90, gripping: 170, pulled: 60 };

function farGarden(state: St): SVGGElement {
  const season = objectState(state, FAR_GARDEN, 'vines');
  const reach = objectState(state, FAR_GARDEN, 'reach');
  const held = effectOf(state, FAR_GARDEN, 'vines') === 'hold';
  const v = S['far-garden'].vines;
  const c = S['far-garden'].cell;
  const bd = S['far-garden'].beds;
  const arm = pick(ARM, reach, 0);
  const cellX = c.x + 130 - (reach === 'pulled' ? 90 : 0);
  const cellY = c.y + 70;
  const dry = season === 'withered';
  const green = season === 'thicket' || season === 'flowering' || season === 'seeding';
  return g(
    { class: 'advb-far-garden' },
    ...ruin('advb-fg', 121),
    // The wild beds: racks under leaves.
    line(range(4).map((i) => seg(bd.x, bd.y + 90 + i * 120, bd.x + bd.w, bd.y + 90 + i * 120)).join(''), RUST_L, 12),
    path(leaves(bd.x, bd.y, bd.w, bd.h, 40, 123, 24), LEAF_D),
    path(leaves(bd.x, bd.y, bd.w, bd.h, 26, 125, 18), LEAF),
    // The cell in its pouch.
    rect(cellX - 30, cellY - 40, 60, 80, '#8fa3b9', { rx: 10, stroke: SEAM, 'stroke-width': 4 }),
    line(seg(cellX - 30, cellY - 10, cellX + 30, cellY - 10), AMBER, 6),
    // The vines round it, by season.
    g(
      { class: 'advb-far-vines', 'data-state': season },
      line(vines(v.x, v.y, v.w, v.h + (dry ? 0 : 190), 13, 127), dry ? DRY : LEAF_D, dry ? 5 : 9),
      green ? path(leaves(v.x, v.y + 40, v.w, v.h + 170, 80, 129, 26) + leaves(c.x + 30, c.y - 20, 200, 160, 26, 130, 28), LEAF) : g({}),
      season === 'sprouting' ? path(leaves(v.x, v.y + 40, v.w, v.h, 14, 131, 10), LEAF_L) : g({}),
      season === 'flowering' ? path(range(14).map((i) => ell(v.x + hash(i, 133) * v.w, v.y + 60 + hash(i, 134) * v.h, 11, 11)).join(''), '#f3efe4') : g({}),
      season === 'seeding' ? line(range(12).map((i) => `M${v.x + hash(i, 135) * v.w} ${v.y + 60 + hash(i, 136) * v.h}q14 30 4 60`).join(''), LEAF_L, 12, { 'stroke-linecap': 'round' }) : g({}),
      dry ? path(leaves(v.x, 720, v.w, 60, 16, 137, 12), DRY) : g({})
    ),
    held ? brace(v.x + v.w / 2, v.y + v.h / 2, v.w / 2 + 10, v.h / 2 + 10) : g({}),
    // You, and your arm.
    g(
      { class: 'advb-far-reach', 'data-state': reach },
      path(standingYou(c.x - 150, 840, 1.1), SKIN, { stroke: SEAM, 'stroke-width': 3 }),
      arm > 0 ? line(`M${c.x - 130} 710L${c.x - 60 + arm} ${cellY}`, SKIN, 18, { 'stroke-linecap': 'round' }) : g({})
    ),
    line('M40 860L150 720', RIM, 2.5, { opacity: 0.85, 'stroke-dasharray': '18 12' })
  );
}

// ---------------------------------------------------------------------------------------------------------
// Broken ring (hold + rewind)

/** The chart's place on its drift; hooked it hangs on the line, caught it is in your hands. */
const CHART_AT: Readonly<Record<string, readonly [number, number, number]>> = {
  near: [1050, 560, 8],
  mid: [1180, 500, 24],
  far: [1320, 440, 44],
  breach: [1500, 380, 70],
  hooked: [960, 600, 0],
  caught: [430, 700, 0]
};
const PANEL_TURN: Readonly<Record<string, number>> = { across: 0, turning: 40, clear: 84, back: 130 };

function farRing(state: St): SVGGElement {
  const chart = objectState(state, FAR_RING, 'chart');
  const panel = objectState(state, FAR_RING, 'panel');
  const held = effectOf(state, FAR_RING, 'panel') === 'hold';
  const w = S['far-ring'].window;
  const p = S['far-ring'].panel;
  const [x, y, tilt] = pick(CHART_AT, chart, [1050, 560, 8] as const);
  const px = p.x + p.w / 2;
  const py = p.y + p.h / 2;
  return g(
    { class: 'advb-far-ring' },
    ...ruin('advb-fr', 141),
    // The long window: stars, and the past rippling through the glass.
    rect(w.x, w.y, w.w, w.h, '#070b14', { stroke: SEAM, 'stroke-width': 10 }),
    path(range(40).map((i) => ell(w.x + 10 + hash(i, 143) * (w.w - 20), w.y + 10 + hash(i, 144) * (w.h - 20), 2.4, 2.4)).join(''), '#dfe9ff'),
    line(range(4).map((i) => `M${w.x + 10} ${w.y + 50 + i * 48}q${w.w / 4} -28 ${w.w / 2 - 10} 0t${w.w / 2 - 10} 0`).join(''), '#8fd4e6', 4, { opacity: 0.45 }),
    // The breach at the far end.
    path(poly([[1470, 240], [1600, 200], [1600, 620], [1500, 580], [1520, 480], [1450, 400]]), '#05070c', { stroke: RUST_D, 'stroke-width': 8 }),
    // Scraps hanging in the air.
    path(range(18).map((i) => box(300 + hash(i, 145) * 1100, 360 + hash(i, 146) * 380, 10 + hash(i, 147) * 12, 6)).join(''), RUST_L, { opacity: 0.8 }),
    // The tumbling panel.
    g(
      { class: 'advb-far-panel', 'data-state': panel, transform: `rotate(${pick(PANEL_TURN, panel, 0)} ${px} ${py})` },
      rect(px - 26, py - 140, 52, 280, RUST_L, { stroke: SEAM, 'stroke-width': 5 }),
      line(seg(px - 26, py - 60, px + 26, py - 60) + seg(px - 26, py + 60, px + 26, py + 60), SEAM, 4)
    ),
    held ? brace(px, py, 165, 165) : g({}),
    // Her chart, and your hook line once it has caught.
    chart === 'hooked' ? line(`M470 720Q700 640 ${x - 40} ${y}`, '#d8dde4', 4) : g({}),
    g(
      { class: 'advb-far-chart', 'data-state': chart, transform: `rotate(${tilt} ${x} ${y})` },
      rect(x - 50, y - 36, 100, 72, '#e9dfc4', { stroke: '#8a7a5a', 'stroke-width': 3 }),
      line(seg(x - 34, y - 14, x + 30, y - 22) + seg(x - 34, y + 4, x + 34, y + 6) + seg(x - 30, y + 20, x + 24, y + 16), '#6a5a40', 3)
    ),
    path(standingYou(420, 850, 1.1), SKIN, { stroke: SEAM, 'stroke-width': 3 }),
    line('M40 860L150 720', RIM, 2.5, { opacity: 0.85, 'stroke-dasharray': '18 12' })
  );
}

// ---------------------------------------------------------------------------------------------------------
// The heart (four effects at once)

/** The tide's height in the core column. */
const TIDE_H: Readonly<Record<string, number>> = { slack: 30, rising: 100, full: 190, ebbing: 65 };
const HEAT_RINGS: Readonly<Record<string, number>> = { cool: 1, warm: 3, burst: 5 };
/** The iris's opening (its hole's half-height). */
const IRIS_HOLE: Readonly<Record<string, number>> = { open: 180, wide: 145, narrowing: 110, narrow: 75, closing: 38, shut: 0 };
const PRISM_K: Readonly<Record<string, number>> = { seed: 0.2, budding: 0.45, growing: 0.72, formed: 1 };
const WALKER_AT: Readonly<Record<string, readonly [number, number, number]>> = { door: [330, 830, 1.1], path: [560, 810, 1], core: [800, 720, 0.85] };

function farHeart(state: St): SVGGElement {
  const flow = objectState(state, FAR_HEART, 'flow');
  const heat = objectState(state, FAR_HEART, 'heat');
  const iris = objectState(state, FAR_HEART, 'iris');
  const prism = objectState(state, FAR_HEART, 'prism');
  const walker = objectState(state, FAR_HEART, 'walker');
  const held = effectOf(state, FAR_HEART, 'flow') === 'hold';
  const t = S['far-heart'].tide;
  const c = S['far-heart'].coil;
  const ir = S['far-heart'].iris;
  const pr = S['far-heart'].prism;
  const tcx = t.x + t.w / 2;
  const ccy = c.y + c.h / 2;
  const icx = ir.x + ir.w / 2;
  const icy = ir.y + ir.h / 2;
  const hole = pick(IRIS_HOLE, iris, 180);
  const h = pick(TIDE_H, flow, 30);
  const k = pick(PRISM_K, prism, 0.2);
  const pcx = pr.x + pr.w / 2;
  const pby = pr.y + pr.h;
  const [wx, wy, wk] = pick(WALKER_AT, walker, [330, 830, 1.1] as const);
  return g(
    { class: 'advb-far-heart' },
    ...ruin('advb-fh', 151),
    // The ninth pylon's foot and the anchor's line coming down into the core.
    rect(tcx - 60, 0, 120, 70, '#9aa2ab', { stroke: SEAM, 'stroke-width': 4 }),
    line(seg(tcx, 60, tcx, ccy), LAMP, 6),
    // The tide in the line's column: its height by state.
    g(
      { class: 'advb-far-tide', 'data-state': flow },
      ellipse(tcx, t.y + 200 - h / 2, 90 + h * 0.7, h, 'url(#advb-fh-glow)'),
      line(`M${tcx - 120} ${t.y + 200 - h}q60 -18 120 0t120 0`, '#cfeef8', 5)
    ),
    held ? brace(tcx, t.y + 130, 230, 120) : g({}),
    // The core and its coil: the more rings are lit, the hotter.
    ellipse(tcx, ccy + 130, 210, 40, SHADOW, { opacity: 0.6 }),
    g(
      { class: 'advb-far-coil', 'data-state': heat },
      line(range(5).map((i) => ell(tcx, c.y + 50 + i * 48, 170, 24)).join(''), RUST_D, 12),
      line(range(pick(HEAT_RINGS, heat, 1)).map((i) => ell(tcx, c.y + 242 - i * 48, 170, 24)).join(''), AMBER, 6),
      heat === 'burst' ? path(range(10).map((i) => poly([[tcx, ccy], [tcx + Math.cos(i * 0.63) * 280, ccy + Math.sin(i * 0.63) * 190], [tcx + Math.cos(i * 0.63 + 0.12) * 280, ccy + Math.sin(i * 0.63 + 0.12) * 190]])).join(''), LAMP, { opacity: 0.6 }) : g({})
    ),
    // The path across.
    path(poly([[300, 860], [420, 800], [760, 700], [860, 700], [560, 860]]), RUST_L, { stroke: SEAM, 'stroke-width': 4 }),
    // The iris: a ring of blades round a shrinking hole.
    g(
      { class: 'advb-far-iris', 'data-state': iris },
      ellipse(icx, icy, 134, 200, RUST_L, { stroke: SEAM, 'stroke-width': 8 }),
      line(range(8).map((i) => seg(icx + Math.cos(i * 0.785) * 132, icy + Math.sin(i * 0.785) * 196, icx + Math.cos(i * 0.785 + 0.6) * hole * 0.66, icy + Math.sin(i * 0.785 + 0.6) * hole)).join(''), SEAM, 5),
      hole > 0 ? ellipse(icx, icy, hole * 0.66, hole, '#0e1210', { stroke: EDGE, 'stroke-width': 4 }) : g({})
    ),
    // The reading prism on its stand, growing facet by facet.
    rect(pcx - 50, pby, 100, 40, STEEL_D, { stroke: SEAM, 'stroke-width': 4 }),
    g(
      { class: 'advb-far-prism', 'data-state': prism },
      path(poly([[pcx, pby - 240 * k], [pcx + 80 * k, pby - 80 * k], [pcx + 46 * k, pby], [pcx - 46 * k, pby], [pcx - 80 * k, pby - 80 * k]]), '#cfe8f2', { stroke: '#7fb6c8', 'stroke-width': 4, opacity: 0.92 }),
      line(seg(pcx, pby - 240 * k, pcx, pby) + seg(pcx - 80 * k, pby - 80 * k, pcx, pby - 50 * k) + seg(pcx + 80 * k, pby - 80 * k, pcx, pby - 50 * k), '#7fb6c8', 3)
    ),
    g({ class: 'advb-far-walker', 'data-state': walker }, path(standingYou(wx, wy, wk), SKIN, { stroke: SEAM, 'stroke-width': 3 })),
    line('M40 880L130 740', RIM, 2.5, { opacity: 0.85, 'stroke-dasharray': '18 12' })
  );
}

export const FAR_ART: Readonly<Record<string, (state: St) => SVGGElement>> = { 'far-bay': farBay, 'far-garden': farGarden, 'far-ring': farRing, 'far-heart': farHeart };
