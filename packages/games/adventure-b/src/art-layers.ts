import { LAYERS_SHAPES, TWIN_DOORS, TWIN_LAB, TWIN_TANK } from './layers';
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
  hash,
  line,
  linear,
  objectState,
  panels,
  path,
  polar,
  poly,
  r1,
  radial,
  range,
  rect,
  seg,
  standingYou,
  stripLight,
  type St
} from './art';

/**
 * Code-drawn scenes of chapter 11, the station in two layers, in the station-now style of chapters 4 and 9. Your layer is
 * solid steel; hers is pale and see-through with a second outline, and between them stands a seam of bright air — so the
 * two are told apart by outline and place, never by colour alone. Time objects show their state by shape and position:
 * her rod in the air or in pieces on the floor, yours upright in the clamp or in shards, the clamp's jaws ever further
 * apart; the water's height on both sides and the way it runs, both hatches flat or tilted up, you on the sill, the
 * raft, the ledge or out; the doors' gaps and the turn of her wheel, the seam's edge smooth, frayed or torn. A held thing
 * gets a dashed brace ring. Marks and effect glyphs are left to the engine view. No `<text>` and no randomness.
 */

const S = LAYERS_SHAPES;
/** Her layer: pale steel, drawn see-through. */
export const PALE = '#a8bfd8';
export const PALE_D = '#6f88a4';
export const SKIN = '#cfd8e2';
export const DARK_ROD = '#39424f';
export const pick = <T>(table: Readonly<Record<string, T>>, key: string, fallback: T): T => table[key] ?? fallback;

/** A dashed brace ring: the art's sign of a held thing (the view draws the effect glyph). */
export const brace = (cx: number, cy: number, rx: number, ry: number): SVGElement =>
  ellipse(cx, cy, rx, ry, 'none', { stroke: RIM, 'stroke-width': 4, 'stroke-dasharray': '30 16', class: 'advb-brace' });

/** The room, walls to floor, shared by the station-now rooms of chapters 11 to 13. */
export const station = (id: string, seed: number, floor = 720): SVGElement[] => [
  defs(
    linear(`${id}-wall`, [[0, '#1a2230'], [1, '#18202c']]),
    radial(`${id}-glow`, [[0, LAMP, 0.4], [1, LAMP, 0]]),
    linear(`${id}-seam`, [[0, '#e8fbff', 0], [0.5, '#e8fbff', 0.55], [1, '#e8fbff', 0]], false),
    linear(`${id}-floor`, [[0, '#1f2835'], [1, '#0d1118']])
  ),
  rect(0, 0, 1600, 900, `url(#${id}-wall)`),
  panels(0, 40, 1600, floor - 40, 200, seed, '#2e394a'),
  grating(floor, 800, floor - 360, seed + 1, `url(#${id}-floor)`)
];

/** Her layer over the box from `x` on: a pale veil and the wall's seams once more, a hand's breadth off. */
export const herSide = (x: number, y: number, w: number, h: number): SVGElement[] => [
  rect(x, y, w, h, PALE, { opacity: 0.14 }),
  line(range(Math.floor(w / 200) + 1).map((i) => seg(x + 26 + i * 200, y, x + 26 + i * 200, y + h)).join('') + seg(x, y + h * 0.42 + 14, x + w, y + h * 0.42 + 14), PALE, 2, { opacity: 0.4 })
];

/** The seam of bright air: a glowing band with two wavering edges. */
export const seamBand = (id: string, x: number, w: number, y0 = 0, y1 = 900): SVGGElement => {
  const wave = (wx: number, s: number): string => `M${wx} ${y0}` + range(6).map((i) => `q${(i % 2 === 0 ? s : -s) * 16} ${(y1 - y0) / 12} 0 ${(y1 - y0) / 6}`).join('');
  return g({ class: 'advb-seam-band' }, rect(x, y0, w, y1 - y0, `url(#${id}-seam)`), line(wave(x + w * 0.25, 1) + wave(x + w * 0.75, -1), LAMP, 3, { opacity: 0.6 }));
};

/** The chief, standing: grey hair tied up, or dark; `base` is the floor under her feet. */
export const chiefFigure = (x: number, base: number, k: number, hair: string, extra: Record<string, string | number> = {}): SVGGElement =>
  g(
    extra,
    path(
      poly([[x - 40 * k, base], [x - 34 * k, base - 110 * k], [x - 46 * k, base - 214 * k], [x + 46 * k, base - 214 * k], [x + 34 * k, base - 110 * k], [x + 40 * k, base], [x + 10 * k, base], [x, base - 96 * k], [x - 10 * k, base]]),
      '#4b6178',
      { stroke: SEAM, 'stroke-width': 3 }
    ),
    line(seg(x - 46 * k, base - 204 * k, x - 58 * k, base - 116 * k) + seg(x + 46 * k, base - 204 * k, x + 62 * k, base - 128 * k), '#4b6178', r1(18 * k)),
    ellipse(x, base - 250 * k, 25 * k, 30 * k, '#e0cdb8', { stroke: SEAM, 'stroke-width': 3 }),
    path(`M${r1(x - 28 * k)} ${r1(base - 246 * k)}q${r1(-2 * k)} ${r1(-42 * k)} ${r1(28 * k)} ${r1(-42 * k)}t${r1(28 * k)} ${r1(42 * k)}q${r1(-10 * k)} ${r1(-22 * k)} ${r1(-28 * k)} ${r1(-22 * k)}t${r1(-28 * k)} ${r1(22 * k)}Z` + ell(x, base - 292 * k, 13 * k, 11 * k), hair),
    rect(x + 50 * k, base - 142 * k, 34 * k, 20 * k, '#c9d2dc', { rx: 5, stroke: SEAM, 'stroke-width': 2 })
  );
/** The chief, sitting; `seat` is the height of the bench, her feet a leg's length below. */
export const seatedChief = (x: number, seat: number, k: number, hair: string, cls: string): SVGGElement =>
  g(
    { class: cls },
    path(
      poly([[x - 36 * k, seat], [x - 46 * k, seat - 118 * k], [x + 46 * k, seat - 118 * k], [x + 36 * k, seat]]) +
        poly([[x - 40 * k, seat - 16 * k], [x - 4 * k, seat - 16 * k], [x - 8 * k, seat + 96 * k], [x - 36 * k, seat + 96 * k]]) +
        poly([[x + 4 * k, seat - 16 * k], [x + 40 * k, seat - 16 * k], [x + 36 * k, seat + 96 * k], [x + 8 * k, seat + 96 * k]]),
      '#4b6178',
      { stroke: SEAM, 'stroke-width': 3 }
    ),
    line(`M${r1(x - 46 * k)} ${r1(seat - 106 * k)}l${r1(-8 * k)} ${r1(60 * k)}l${r1(40 * k)} ${r1(26 * k)}M${r1(x + 46 * k)} ${r1(seat - 106 * k)}l${r1(8 * k)} ${r1(60 * k)}l${r1(-40 * k)} ${r1(26 * k)}`, '#5d7690', r1(15 * k)),
    ellipse(x, seat - 154 * k, 25 * k, 30 * k, '#e0cdb8', { stroke: SEAM, 'stroke-width': 3 }),
    path(`M${r1(x - 28 * k)} ${r1(seat - 150 * k)}q${r1(-2 * k)} ${r1(-42 * k)} ${r1(28 * k)} ${r1(-42 * k)}t${r1(28 * k)} ${r1(42 * k)}q${r1(-10 * k)} ${r1(-22 * k)} ${r1(-28 * k)} ${r1(-22 * k)}t${r1(-28 * k)} ${r1(22 * k)}Z` + ell(x, seat - 196 * k, 13 * k, 11 * k), hair)
  );
export const GREY_HAIR = '#d9dde2';
export const DARK_HAIR = '#33271f';

const solved = (state: St, room: string): boolean => (state.time?.stages[room] ?? 0) > 0;
/** The way out: a pair of dashed rails towards the viewer. */
export const wayOut = (): SVGElement => line('M40 880L130 740', RIM, 2.5, { opacity: 0.85, 'stroke-dasharray': '18 12' });

// ---------------------------------------------------------------------------------------------------------
// The outer ring, twice (hub)

function seamRing(state: St): SVGGElement {
  const s = S.seam;
  const hasRod = solved(state, 'twin-lab');
  const hasKey = solved(state, 'twin-tank');
  const ready = hasKey && (state.flags['seam-plan'] ?? 0) > 0;
  const w = s.window;
  const th = s['tank-hatch'];
  const ld = s['lab-door'];
  const sd = s['seam-doors'];
  const sp = s.speaker;
  const clock = (cx: number, hour: number, color: string, face: string): SVGElement[] => {
    const [hx, hy] = polar(cx, 185, 58, hour);
    const [mx, my] = polar(cx, 185, 38, 300);
    return [ellipse(cx, 185, 78, 78, face, { stroke: color, 'stroke-width': 9 }), line(range(12).map((i) => seg(...polar(cx, 185, 64, i * 30), ...polar(cx, 185, 70, i * 30))).join('') + seg(cx, 185, hx, hy) + seg(cx, 185, mx, my), color, 5)];
  };
  return g(
    { class: 'advb-seam' },
    ...station('advb-sm', 171),
    stripLight(420, 40, 200, true, 'advb-sm-glow'),
    ...herSide(780, 40, 820, 680),
    // The long window: each star with its paler twin, and one thread of light between them.
    rect(w.x, w.y, w.w, w.h, '#070b14', { stroke: SEAM, 'stroke-width': 10 }),
    path(range(26).map((i) => ell(w.x + 16 + hash(i, 173) * (w.w - 50), w.y + 16 + hash(i, 174) * (w.h - 32), 3, 3)).join(''), '#eef4ff'),
    path(range(26).map((i) => ell(w.x + 30 + hash(i, 173) * (w.w - 50), w.y + 11 + hash(i, 174) * (w.h - 32), 2.2, 2.2)).join(''), '#8fa6c4'),
    line(seg(w.x + 210, w.y + 6, w.x + 190, w.y + w.h - 6), LAMP, 2.5),
    seamBand('advb-sm', 640, 230),
    // Two clocks, hers a beat and a hair ahead.
    ...clock(720, 90, EDGE, '#131b26'),
    ...clock(885, 126, PALE, '#2a3647'),
    // The lab's door, open in both layers.
    rect(ld.x, ld.y, ld.w, ld.h, SEAM),
    rect(ld.x + 20, ld.y + 20, ld.w - 40, ld.h - 20, hasRod ? '#22303f' : '#42566e'),
    path(poly([[ld.x + 20, ld.y + 20], [ld.x + 64, ld.y + 44], [ld.x + 64, ld.y + ld.h], [ld.x + 20, ld.y + ld.h]]), STEEL_L, { stroke: SEAM, 'stroke-width': 3 }),
    rect(ld.x + 14, ld.y - 12, ld.w, ld.h, 'none', { stroke: PALE, 'stroke-width': 2.5, opacity: 0.6 }),
    // The round hatch in the floor: shut, or its lid thrown open once you have the rod.
    g(
      { class: 'advb-seam-hatch', 'data-open': hasRod ? 1 : 0 },
      ellipse(th.x + 130, th.y + 160, 124, 52, STEEL_D, { stroke: SEAM, 'stroke-width': 8 }),
      hasRod ? ellipse(th.x + 130, th.y + 160, 98, 38, '#234c62') : ellipse(th.x + 130, th.y + 156, 98, 38, STEEL_L, { stroke: SEAM, 'stroke-width': 4 }),
      hasRod
        ? g({}, ellipse(th.x + 130, th.y + 76, 98, 62, STEEL_L, { stroke: SEAM, 'stroke-width': 5 }), line(`M${th.x + 60} ${th.y + 162}q35 -14 70 0t70 0`, LAMP, 4))
        : line(ell(th.x + 130, th.y + 156, 30, 12) + seg(th.x + 100, th.y + 156, th.x + 160, th.y + 156), SEAM, 6)
    ),
    // The two pressure doors, one behind the other; the way down shows between them once you may cross.
    g(
      { class: 'advb-seam-doors', 'data-ready': ready ? 1 : 0 },
      rect(sd.x, sd.y, sd.w, sd.h, SEAM, { rx: 10 }),
      rect(sd.x + 22, sd.y + 22, sd.w - 44, sd.h - 22, '#3d5068'),
      rect(sd.x + 22, sd.y + 22, ready ? 80 : 113, sd.h - 22, STEEL_L, { stroke: SEAM, 'stroke-width': 4 }),
      rect(sd.x + (ready ? 168 : 135), sd.y + 22, ready ? 80 : 113, sd.h - 22, PALE_D, { stroke: PALE, 'stroke-width': 3 }),
      line(ell(sd.x + 62, sd.y + 270, 28, 28) + ell(sd.x + 208, sd.y + 270, 28, 28), SEAM, 8)
    ),
    // Ilo's speaker and its paler twin.
    rect(sp.x + 12, sp.y - 8, sp.w, sp.h, 'none', { rx: 12, stroke: PALE, 'stroke-width': 3, opacity: 0.7 }),
    rect(sp.x, sp.y, sp.w, sp.h, SEAM, { rx: 12 }),
    line(range(5).map((i) => seg(sp.x + 26, sp.y + 82 + i * 15, sp.x + sp.w - 26, sp.y + 82 + i * 15)).join(''), '#0b0f15', 5),
    path(ell(sp.x + sp.w / 2, sp.y + 42, 19, 19) + ell(sp.x + sp.w / 2 + 12, sp.y + 34, 12, 12), '#7fd4ea'),
    // The chief, beyond the seam.
    ellipse(s.chief.x + 105, s.chief.y + s.chief.h, 90, 14, SHADOW, { opacity: 0.4 }),
    chiefFigure(s.chief.x + 105, s.chief.y + s.chief.h, 1.28, GREY_HAIR, { opacity: 0.9 }),
    line(`M${ld.x} ${ld.y}H${ld.x + ld.w}M${sd.x} ${sd.y}H${sd.x + sd.w}M${sp.x} ${sp.y}H${sp.x + sp.w}M${w.x} ${w.y}H${w.x + w.w}`, RIM, 2.5)
  );
}

// ---------------------------------------------------------------------------------------------------------
// The shear lab, twice (hasten + hold or rewind)

/** How far the clamp's jaws stand apart. */
const JAWS: Readonly<Record<string, number>> = { rusted: 20, loosening: 34, loose: 52, free: 92 };
/** Shards of a rod round (x, y) (one path). */
const shards = (x: number, y: number, seed: number): string =>
  range(7)
    .map((i) => {
      const sx = x - 110 + i * 34;
      const sy = y - hash(i, seed) * 26;
      return poly([[sx, sy], [sx + 26, sy - 14 + hash(i, seed + 1) * 22], [sx + 34, sy + 6], [sx + 8, sy + 16]]);
    })
    .join('');

function twinLab(state: St): SVGGElement {
  const hers = objectState(state, TWIN_LAB, 'rod-b');
  const yours = objectState(state, TWIN_LAB, 'rod-a');
  const clamp = objectState(state, TWIN_LAB, 'clamp-a');
  const held = effectOf(state, TWIN_LAB, 'rod-b') === 'hold';
  const b = S['twin-lab']['rod-b'];
  const cl = S['twin-lab'].clamp;
  const bx = b.x + b.w / 2;
  const cx = cl.x + cl.w / 2;
  const jaw = pick(JAWS, clamp, 20);
  return g(
    { class: 'advb-twin-lab' },
    ...station('advb-tl', 181),
    stripLight(330, 40, 220, true, 'advb-tl-glow'),
    ...herSide(800, 40, 800, 680),
    // Her shelf, its end torn off the wall, and the same shelf empty in yours.
    path(poly([[b.x + 40, 190], [b.x + 470, 170], [b.x + 470, 194], [b.x + 40, 216]]), PALE_D, { stroke: PALE, 'stroke-width': 3 }),
    rect(140, 176, 560, 20, STEEL_D, { stroke: SEAM, 'stroke-width': 3 }),
    path(range(4).map((i) => box(b.x + 300 + i * 38, 132 - (i % 2) * 12, 26, 42 + (i % 2) * 12)).join(''), PALE_D, { stroke: PALE, 'stroke-width': 2 }),
    path(range(3).map((i) => box(170 + i * 40, 134 - (i % 2) * 10, 28, 42 + (i % 2) * 10)).join(''), STEEL_L, { stroke: SEAM, 'stroke-width': 2 }),
    // Her rod: tumbling through the air, or in pieces on the floor.
    g(
      { class: 'advb-twin-rod-b', 'data-state': hers },
      hers === 'broken'
        ? path(shards(bx, 690, 183), DARK_ROD, { stroke: PALE, 'stroke-width': 3 })
        : g(
            {},
            line(seg(bx - 60, 240, bx - 84, 320) + seg(bx + 10, 230, bx + 4, 300) + seg(bx + 80, 236, bx + 88, 316), PALE, 3, { opacity: 0.6 }),
            path(poly([[bx - 120, 404], [bx + 104, 512], [bx + 116, 484], [bx - 108, 376]]), DARK_ROD, { stroke: PALE, 'stroke-width': 4 }),
            line(seg(bx - 84, 402, bx - 72, 376) + seg(bx + 68, 476, bx + 80, 450), LAMP, 4)
          )
    ),
    held ? brace(bx, 444, 168, 128) : g({}),
    seamBand('advb-tl', 700, 200),
    // The bench with the clamp round the foot of your rod.
    rect(180, 670, 520, 26, STEEL_L, { stroke: SEAM, 'stroke-width': 4 }),
    path(box(210, 696, 34, 150) + box(636, 696, 34, 150), STEEL_D, { stroke: SEAM, 'stroke-width': 3 }),
    g(
      { class: 'advb-twin-rod-a', 'data-state': yours },
      yours === 'shards' ? path(shards(cx, 656, 185), DARK_ROD, { stroke: EDGE, 'stroke-width': 3 }) : g({}, rect(cx - 16, 230, 32, 430, DARK_ROD, { rx: 6, stroke: EDGE, 'stroke-width': 3 }), line(seg(cx - 16, 280, cx + 16, 280) + seg(cx - 16, 400, cx + 16, 400), LAMP, 4))
    ),
    g(
      { class: 'advb-twin-clamp', 'data-state': clamp },
      path(poly([[cx - jaw - 90, 670], [cx - jaw - 90, 500], [cx - jaw, 470], [cx - jaw, 560], [cx - jaw - 40, 580], [cx - jaw - 40, 670]]) + poly([[cx + jaw + 90, 670], [cx + jaw + 90, 500], [cx + jaw, 470], [cx + jaw, 560], [cx + jaw + 40, 580], [cx + jaw + 40, 670]]), '#7a5140', { stroke: SEAM, 'stroke-width': 5 }),
      line(seg(cx - jaw - 130, 540, cx - jaw - 60, 540) + seg(cx + jaw + 60, 540, cx + jaw + 130, 540), '#a8765a', 14),
      path(range(clamp === 'rusted' ? 12 : clamp === 'loosening' ? 7 : clamp === 'loose' ? 3 : 0).map((i) => ell(cx + (i % 2 === 0 ? -1 : 1) * (jaw + 14 + hash(i, 187) * 64), 494 + hash(i, 188) * 150, 6, 5)).join(''), '#c98d63')
    ),
    path(standingYou(750, 850, 1.1), SKIN, { stroke: SEAM, 'stroke-width': 3 }),
    chiefFigure(1430, 800, 1.1, GREY_HAIR, { opacity: 0.75 }),
    wayOut()
  );
}

// ---------------------------------------------------------------------------------------------------------
// The ballast tank, twice (two holds at once)

/** The water's surface in your tank, and which way it runs (1 towards you, -1 towards her, 0 at rest). */
const LEVEL: Readonly<Record<string, readonly [number, number, number]>> = { hers: [740, 380, 0], 'to-you': [580, 540, 1], yours: [380, 740, 0], 'to-her': [540, 580, -1] };

function twinTank(state: St): SVGGElement {
  const water = objectState(state, TWIN_TANK, 'ballast');
  const mine = objectState(state, TWIN_TANK, 'hatch-a');
  const hers = objectState(state, TWIN_TANK, 'hatch-b');
  const rider = objectState(state, TWIN_TANK, 'rider');
  const [ya, yb, way] = pick(LEVEL, water, [740, 380, 0] as const);
  const ha = S['twin-tank']['hatch-a'];
  const hb = S['twin-tank']['hatch-b'];
  const you: Readonly<Record<string, readonly [number, number]>> = { deck: [130, 800], raft: [420, ya - 16], ledge: [250, 330], out: [560, 74] };
  const [yx, yy] = pick(you, rider, [130, 800] as const);
  const hatch = (h: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }, open: boolean, fill: string, rim: string, cls: string): SVGGElement =>
    g(
      { class: cls, 'data-state': open ? 'open' : 'shut' },
      rect(h.x + 20, h.y + 60, h.w - 40, 30, open ? '#dff3ff' : SEAM),
      open ? path(poly([[h.x + 40, h.y + 90], [h.x + h.w - 40, h.y + 90], [h.x + h.w + 20, h.y + 300], [h.x - 20, h.y + 300]]), LAMP, { opacity: 0.13 }) : g({}),
      open
        ? path(poly([[h.x + 30, h.y + 58], [h.x + 60, h.y - 36], [h.x + 84, h.y - 30], [h.x + 56, h.y + 62]]), fill, { stroke: rim, 'stroke-width': 4 })
        : g({}, rect(h.x + 30, h.y + 40, h.w - 60, 28, fill, { stroke: rim, 'stroke-width': 4 }), line(ell(h.x + h.w / 2, h.y + 30, 34, 10), rim, 6))
    );
  return g(
    { class: 'advb-twin-tank' },
    ...station('advb-tt', 191, 800),
    ...herSide(800, 40, 800, 760),
    // The tanks' walls, ribbed, and the sill at the foot of yours.
    line('M200 110V800M720 110V800', SEAM, 16),
    line('M880 110V800M1400 110V800', PALE, 8, { opacity: 0.8 }),
    line(range(5).map((i) => seg(208, 200 + i * 120, 236, 200 + i * 120) + seg(684, 200 + i * 120, 712, 200 + i * 120)).join(''), EDGE, 4),
    line(range(5).map((i) => seg(888, 200 + i * 120, 914, 200 + i * 120) + seg(1366, 200 + i * 120, 1392, 200 + i * 120)).join(''), PALE, 3, { opacity: 0.7 }),
    // One body of water: its height on either side.
    g(
      { class: 'advb-twin-water', 'data-state': water },
      rect(208, ya, 504, 800 - ya, '#2f6480', { opacity: 0.85 }),
      rect(884, yb, 512, 800 - yb, '#4a7f9b', { opacity: 0.6 }),
      line(`M208 ${ya}q63 -16 126 0t126 0t126 0t126 0M884 ${yb}q64 -16 128 0t128 0t128 0t128 0`, '#cfeef8', 5),
      // Which way it runs between the tanks.
      way === 0 ? line('M740 650H860', '#cfeef8', 5, { opacity: 0.5 }) : line(range(3).map((i) => { const x = 760 + i * 34; return `M${x + way * 12} 600l${-way * 24} 50l${way * 24} 50`; }).join(''), '#cfeef8', 7)
    ),
    effectOf(state, TWIN_TANK, 'ballast') === 'hold' ? brace(790, 650, 130, 120) : g({}),
    seamBand('advb-tt', 720, 160, 0, 540),
    hatch(ha, mine === 'open', STEEL_L, SEAM, 'advb-twin-hatch-a'),
    hatch(hb, hers === 'open', PALE_D, PALE, 'advb-twin-hatch-b'),
    effectOf(state, TWIN_TANK, 'hatch-b') === 'hold' ? brace(hb.x + hb.w / 2, hb.y + 46, 190, 72) : g({}),
    // The ledge under your hatch, the founders' chest on the gallery above.
    path(poly([[208, 330], [330, 330], [330, 350], [208, 372]]), STEEL_L, { stroke: SEAM, 'stroke-width': 4 }),
    line(seg(530, 90, 712, 90), STEEL_L, 10),
    path(box(590, 40, 84, 44), '#7a5a34', { stroke: SEAM, 'stroke-width': 4 }),
    line(seg(590, 58, 674, 58) + seg(632, 50, 632, 68), AMBER, 5),
    // The rafts, and the chief on hers.
    rect(320, ya - 16, 220, 22, '#8a6a42', { stroke: SEAM, 'stroke-width': 4 }),
    rect(1080, yb - 16, 220, 22, '#a58c68', { stroke: PALE, 'stroke-width': 4, opacity: 0.8 }),
    chiefFigure(1190, yb - 16, 0.86, GREY_HAIR, { opacity: 0.8 }),
    g({ class: 'advb-twin-rider', 'data-state': rider }, path(standingYou(yx, yy, rider === 'out' ? 0.42 : 1), SKIN, { stroke: SEAM, 'stroke-width': 3 })),
    line('M40 880V740M90 880V740M40 850H90M40 810H90M40 770H90', RIM, 3, { opacity: 0.8 })
  );
}

// ---------------------------------------------------------------------------------------------------------
// The doors in the seam (hold + slow at once)

/** Her door by state: its gap and the turn of its wheel. */
const HER_DOOR: Readonly<Record<string, readonly [number, number]>> = { shut: [0, 0], still: [0, 45], opening: [90, 80], open: [240, 110] };
const GOER_AT: Readonly<Record<string, readonly [number, number, number]>> = { here: [420, 860, 1.15], seam: [785, 800, 1.05], through: [1510, 830, 1.05] };

function twinDoors(state: St): SVGGElement {
  const mine = objectState(state, TWIN_DOORS, 'door-a');
  const hers = objectState(state, TWIN_DOORS, 'door-b');
  const edge = objectState(state, TWIN_DOORS, 'edge');
  const goer = objectState(state, TWIN_DOORS, 'goer');
  const a = S['twin-doors']['door-a'];
  const b = S['twin-doors']['door-b'];
  const e = S['twin-doors'].edge;
  const w = S['twin-doors'].way;
  const [gx, gy, gk] = pick(GOER_AT, goer, [420, 860, 1.15] as const);
  const [gapB, turn] = pick(HER_DOOR, hers, [0, 0] as const);
  const door = (d: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }, gap: number, spin: number, fill: string, rim: string, cls: string, st: string): SVGGElement => {
    const lw = d.w - 40 - gap;
    const wx = d.x + 20 + gap + lw / 2;
    const wy = d.y + 230;
    return g(
      { class: cls, 'data-state': st },
      rect(d.x, d.y, d.w, d.h, SEAM, { rx: 10, stroke: rim, 'stroke-width': 4 }),
      rect(d.x + 20, d.y + 20, d.w - 40, d.h - 20, '#dff3ff', { opacity: 0.75 }),
      rect(d.x + 20 + gap, d.y + 20, lw, d.h - 20, fill, { stroke: SEAM, 'stroke-width': 5 }),
      lw > 100 ? line(ell(wx, wy, 52, 52) + range(4).map((i) => seg(wx, wy, ...polar(wx, wy, 52, spin + i * 90))).join(''), SEAM, 10) : g({})
    );
  };
  // The seam's edge: a smooth line, one with loose threads, or torn right through.
  const ex = e.x + e.w / 2;
  const threads = range(9).map((i) => `M${ex} ${e.y + 24 + i * 34}q${i % 2 === 0 ? 40 : -40} ${8 + hash(i, 203) * 20} ${i % 2 === 0 ? 66 : -66} ${-10 + hash(i, 204) * 40}`).join('');
  return g(
    { class: 'advb-twin-doors' },
    ...station('advb-td', 201),
    stripLight(330, 40, 220, true, 'advb-td-glow'),
    ...herSide(960, 40, 640, 680),
    seamBand('advb-td', 610, 340),
    door(a, mine === 'ajar' ? 130 : 0, mine === 'ajar' ? 60 : 0, STEEL_L, EDGE, 'advb-twin-door-a', mine),
    effectOf(state, TWIN_DOORS, 'door-a') === 'hold' ? brace(a.x + a.w / 2, a.y + a.h / 2, a.w / 2 + 16, a.h / 2 + 14) : g({}),
    door(b, gapB, turn, PALE_D, PALE, 'advb-twin-door-b', hers),
    // The steps across, and down beyond.
    path(poly([[w.x - 20, w.y + 270], [w.x + 40, w.y + 200], [w.x + w.w - 40, w.y + 200], [w.x + w.w + 20, w.y + 270]]), '#5b6b80', { stroke: SEAM, 'stroke-width': 4, opacity: 0.85 }),
    line(range(4).map((i) => seg(w.x + 60 + i * 60, w.y + 204, w.x + 40 + i * 80, w.y + 266)).join(''), SEAM, 3),
    g(
      { class: 'advb-twin-edge', 'data-state': edge },
      edge === 'torn'
        ? g(
            {},
            path(poly([[ex - 12, e.y], [ex + 50, e.y + 60], [ex + 20, e.y + 120], [ex + 86, e.y + 180], [ex + 30, e.y + 250], [ex + 6, e.y + 330], [ex - 50, e.y + 250], [ex - 24, e.y + 190], [ex - 84, e.y + 130], [ex - 36, e.y + 60]]), '#05070c', { stroke: LAMP, 'stroke-width': 6 }),
            line(threads, LAMP, 3)
          )
        : line(`M${ex} ${e.y}q18 82 0 165t0 165`, LAMP, 9),
      edge === 'fraying' ? line(threads, LAMP, 5) : g({})
    ),
    chiefFigure(1380, 800, 0.95, GREY_HAIR, { opacity: 0.75 }),
    g({ class: 'advb-twin-goer', 'data-state': goer }, path(standingYou(gx, gy, gk), SKIN, { stroke: SEAM, 'stroke-width': 3 })),
    line(`M${a.x} ${a.y}H${a.x + a.w}`, RIM, 2.5),
    wayOut()
  );
}

export const LAYERS_ART: Readonly<Record<string, (state: St) => SVGGElement>> = { seam: seamRing, 'twin-lab': twinLab, 'twin-tank': twinTank, 'twin-doors': twinDoors };
