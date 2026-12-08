import { FOUNDING_SHAPES, HOIST, RAISE, WEDGE } from './founding';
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
  hash,
  line,
  linear,
  objectState,
  path,
  poly,
  radial,
  range,
  rect,
  seg,
  type St
} from './art';

/**
 * Code-drawn scenes of chapter 6, the founding — the station's spine as an open frame of girders under the stars, lamps
 * strung on wires, the anchor ring half built, the founders' workshop of bolted plates; raw steel, grey stone cores,
 * forge-red iron, oak. Each scene stays within 70 elements. Time objects show their state by shape and position —
 * the pallet's height on its rails, the core in your arms, on the pallet or seated in the collar, the collar's gap closing
 * as it cools (its glow only repeats it); the hanging pylon's place over or beside the socket, its foot's height, the
 * grout's ripples (wet), dull skin (stiffening) or cracks (hard); the standing pylon plumb or leaning, the light hammer's
 * and the heavy ram's heights, the signal lever upright or thrown, the wedges' height above the floor as they are driven
 * flush, or lying on the floor once sprung — never by colour alone; a held thing gets a dashed
 * brace ring. Marks and effect glyphs are left to the engine view. No `<text>` and no randomness.
 */

const S = FOUNDING_SHAPES;
const pick = <T>(table: Readonly<Record<string, T>>, key: string, fallback: T): T => table[key] ?? fallback;
const STONE = '#9a958a';
const STONE_L = '#c9c3b5';
const IRON = '#3a3f47';
const OAK = '#8a6a44';
const SKY = '#05070d';

/** A dashed brace ring: the art's sign of a held thing (the view draws the effect glyph). */
const brace = (cx: number, cy: number, rx: number, ry: number): SVGElement =>
  ellipse(cx, cy, rx, ry, 'none', { stroke: RIM, 'stroke-width': 4, 'stroke-dasharray': '30 16', class: 'advb-brace' });

/** A person seen from the front, standing (`s` scales). */
const person = (x: number, base: number, s = 1): string =>
  ell(x, base - 150 * s, 22 * s, 25 * s) + poly([[x - 34 * s, base], [x - 28 * s, base - 120 * s], [x + 28 * s, base - 120 * s], [x + 34 * s, base]]);

/** The open frame: stars beyond, girders as one path, lamps on wires with one glow band. */
function frame(id: string, lampsY: number): SVGElement[] {
  const stars = range(40).map((i) => box(hash(i, 3) * 1600, hash(i, 4) * 620, 2 + (i % 3), 2 + (i % 3))).join('');
  const girders = [0, 260, 540, 820, 1100, 1380, 1600].map((x) => seg(x, 0, x, 900)).join('') + seg(0, 90, 1600, 90) + seg(0, 640, 1600, 640) + range(6).map((i) => seg(i * 280, 90, i * 280 + 280, 640)).join('');
  return [
    defs(linear(`${id}-sky`, [[0, SKY], [1, '#141b28']]), linear(`${id}-glow`, [[0, LAMP, 0.22], [1, LAMP, 0]])),
    rect(0, 0, 1600, 900, `url(#${id}-sky)`),
    path(stars, '#e8eef4', { opacity: 0.8 }),
    line(girders, '#2a3341', 14),
    line(girders, '#46546a', 3, { opacity: 0.6 }),
    rect(0, lampsY - 10, 1600, 110, `url(#${id}-glow)`),
    line(`M0 ${lampsY}Q400 ${lampsY + 40} 800 ${lampsY}T1600 ${lampsY}`, '#1a1f27', 2),
    path(range(6).map((i) => ell(130 + i * 270, lampsY + 18 + (i % 2) * 6, 12, 9)).join(''), LAMP)
  ];
}

// ---------------------------------------------------------------------------------------------------------
// The spine, being built (hub)

function foundSpine(state: St): SVGGElement {
  const s = S['found-spine'];
  const cored = (state.time?.stages['hoist'] ?? 0) > 0;
  const standing = (state.time?.stages['raise'] ?? 0) > 0;
  const open = state.clues.includes('founders-plan');
  const a = s.anchor;
  const cx = a.x + a.w / 2;
  const cy = 780;
  const n = s.ninth;
  const px = n.x + n.w / 2;
  // The eight pylons round the coil on the floor (the ninth place, nearest the gantry, is empty): those behind the coil
  // are drawn before it, those in front after it.
  const places = range(8).map((i) => {
    const deg = (i * 360) / 9 + 200;
    return [cx + 260 * Math.cos((deg * Math.PI) / 180), cy + 70 * Math.sin((deg * Math.PI) / 180)] as const;
  });
  const pylons = (front: boolean) =>
    places
      .filter(([, y]) => y > cy === front)
      .map(([x, y]) => box(x - 22, y - 330, 44, 330))
      .join('');
  const cores = places.map(([x, y]) => ell(x, y - 326, 16, 10)).join('');
  // The ninth pylon: hanging lashed above its socket, its head open or cored; or standing in the socket.
  const foot = standing ? 760 : 650;
  const top = foot - 520;
  const w = s['workshop-door'];
  const e = s.engineer;
  return g(
    { class: 'advb-found-spine' },
    ...frame('advb-fs', 110),
    // The floor of plates, and the socket of the ninth place.
    path(`M0 720H1600V900H0Z`, '#1b222c'),
    line(range(9).map((i) => seg(i * 200, 720, i * 200 - 60, 900)).join(''), '#2c3746', 3),
    rect(px - 80, 740, 160, 30, '#2a2f36', { stroke: SEAM, 'stroke-width': 3 }),
    // The anchor coil and the eight pylons, each with its grey stone core.
    path(pylons(false), STEEL_L, { stroke: SEAM, 'stroke-width': 3 }),
    ellipse(cx, cy, 150, 40, 'none', { stroke: AMBER, 'stroke-width': 10, opacity: 0.8 }),
    ellipse(cx, cy - 6, 120, 30, '#2c3646', { stroke: SEAM, 'stroke-width': 4 }),
    path(pylons(true), STEEL_L, { stroke: SEAM, 'stroke-width': 3 }),
    path(cores, STONE),
    line(`M${a.x} ${a.y + 20}H${a.x + a.w}`, RIM, 2.5),
    // The gantry over the ninth place, its crane hook, and the ninth pylon.
    line(seg(n.x, 900, n.x + 30, n.y) + seg(n.x + n.w, 900, n.x + n.w - 30, n.y) + seg(n.x + 20, n.y + 10, n.x + n.w - 20, n.y + 10), '#3b4656', 16),
    line(seg(px, n.y + 10, px, top), '#b8c2cf', 3),
    g(
      { class: 'advb-ninth', 'data-state': standing ? 'standing' : cored ? 'cored' : 'open' },
      rect(px - 26, top, 52, foot - top, STEEL_L, { stroke: SEAM, 'stroke-width': 3 }),
      ellipse(px, top + 6, 20, 12, cored ? STONE_L : SKY, { stroke: IRON, 'stroke-width': 6 }),
      standing ? g({}) : line(seg(px - 26, top + 160, n.x + 30, top + 140) + seg(px + 26, top + 160, n.x + n.w - 30, top + 140), '#8c7a5a', 3)
    ),
    line(`M${n.x + 20} ${n.y + 10}H${n.x + n.w - 20}`, RIM, 2.5),
    // The workshop hut: its door shut, or open with light inside.
    rect(w.x, w.y, w.w, w.h, '#2b3442', { stroke: SEAM, 'stroke-width': 4 }),
    rect(w.x + 40, w.y + 140, w.w - 80, w.h - 140, open ? '#e9c98a' : '#3d4859', { class: 'advb-workshop-door', 'data-open': open ? 1 : 0 }),
    rect(w.x + 50, w.y + 40, w.w - 100, 60, '#f0d9a6', { opacity: 0.7 }),
    line(`M${w.x} ${w.y}H${w.x + w.w}`, RIM, 2.5),
    // The engineer with his slate.
    path(person(e.x + e.w / 2, e.y + e.h, 1.8), '#5a5148', { stroke: SEAM, 'stroke-width': 3 }),
    rect(e.x + e.w / 2 + 26, e.y + 170, 44, 34, '#2e3236', { stroke: '#d8d4cc', 'stroke-width': 2 }),
    ellipse(cx, 860, 360, 18, SHADOW, { opacity: 0.4 })
  );
}

// ---------------------------------------------------------------------------------------------------------
// The founders' workshop

function workshop(state: St): SVGGElement {
  const s = S.workshop;
  const taken = state.items.includes('ninth-core') || state.used.includes('ninth-core');
  const ch = s.charter;
  const b = s.bench;
  const cr = s.crates;
  const d = s.door;
  const tx = b.x + 260;
  const ty = b.y + 40;
  // Nine crates in three stacks of three; each shows its core — the ninth one, top of the last stack, empty once taken.
  const crate = (i: number): readonly [number, number] => [cr.x + (i % 3) * 124, cr.y + 200 - Math.floor(i / 3) * 96];
  const crates = range(9).map((i) => box(crate(i)[0], crate(i)[1], 116, 90)).join('');
  const coreDots = range(taken ? 8 : 9).map((i) => ell(crate(i)[0] + 58, crate(i)[1] + 30, 30, 14)).join('');
  return g(
    { class: 'advb-workshop' },
    defs(linear('advb-ws-wall', [[0, '#2b2620'], [1, '#3b3328']]), radial('advb-ws-lamp', [[0, '#ffe7b0', 0.5], [1, '#ffe7b0', 0]])),
    rect(0, 0, 1600, 900, 'url(#advb-ws-wall)'),
    line(range(9).map((i) => seg(i * 200, 0, i * 200, 690)).join(''), '#1d1a15', 4),
    rect(0, 690, 1600, 210, '#211d18'),
    ellipse(b.x + 280, b.y - 60, 420, 220, 'url(#advb-ws-lamp)'),
    path(ell(b.x + 280, b.y - 140, 30, 12), '#ffe7b0'),
    // The founding charter: lines of writing and a column of signatures.
    rect(ch.x, ch.y, ch.w, ch.h, '#e8dcc0', { stroke: '#7a6a50', 'stroke-width': 3 }),
    line(range(7).map((i) => seg(ch.x + 24, ch.y + 30 + i * 24, ch.x + ch.w - 24 - (i % 2) * 40, ch.y + 30 + i * 24)).join(''), '#6b5d46', 3),
    line(range(4).map((i) => seg(ch.x + 40 + i * 64, ch.y + ch.h - 34, ch.x + 80 + i * 64, ch.y + ch.h - 44)).join(''), '#3a3226', 3),
    line(`M${ch.x} ${ch.y}H${ch.x + ch.w}`, RIM, 2.5),
    // The bench: the interlock drawing, the new tuner, three new caps by the lathe.
    rect(b.x, b.y + 110, b.w, 34, '#5a4630', { stroke: SEAM, 'stroke-width': 3 }),
    line(seg(b.x + 30, b.y + 144, b.x + 30, 690) + seg(b.x + b.w - 30, b.y + 144, b.x + b.w - 30, 690), '#3d3022', 14),
    rect(b.x + 30, b.y + 40, 170, 70, '#dfe6ee', { transform: `rotate(-4 ${b.x + 115} ${b.y + 75})` }),
    path(ell(b.x + 115, b.y + 75, 26, 26) + ell(b.x + 115, b.y + 75, 10, 10), 'none', { stroke: '#3c5a7a', 'stroke-width': 3 }),
    path(`M${tx - 40} ${ty + 70}L${tx - 30} ${ty + 20}H${tx + 30}L${tx + 40} ${ty + 70}Z`, '#d9b25c', { stroke: '#6b5232', 'stroke-width': 3, class: 'advb-new-tuner' }),
    ellipse(tx, ty + 30, 16, 12, '#bff0ff', { stroke: '#6b5232', 'stroke-width': 2 }),
    path(range(3).map((i) => ell(b.x + 420 + i * 34, b.y + 100, 13, 8)).join(''), '#e2c06a', { stroke: '#6b5232', 'stroke-width': 2 }),
    rect(b.x + 400, b.y + 50, 120, 36, IRON, { rx: 6 }),
    line(`M${b.x} ${b.y + 110}H${b.x + b.w}`, RIM, 2.5),
    // The crates of stone cores.
    path(crates, OAK, { stroke: '#4a3826', 'stroke-width': 4 }),
    path(coreDots, STONE, { class: 'advb-crate-cores', 'data-count': taken ? 8 : 9 }),
    line(`M${cr.x} ${cr.y + 8}H${cr.x + 364}`, RIM, 2.5),
    // The door back out.
    rect(d.x + 10, d.y, d.w - 20, d.h, '#151a22', { stroke: SEAM, 'stroke-width': 4 }),
    path(range(12).map((i) => box(d.x + 24 + hash(i, 9) * (d.w - 50), d.y + 20 + hash(i, 8) * 160, 3, 3)).join(''), '#e8eef4'),
    line(`M${d.x + 10} ${d.y}H${d.x + d.w - 10}`, RIM, 2.5),
    ellipse(b.x + 280, 700, 340, 16, SHADOW, { opacity: 0.4 })
  );
}

// ---------------------------------------------------------------------------------------------------------
// On the gantry (hold + rewind, riding)

const PALLET_Y: Readonly<Record<string, number>> = { top: 200, slipping: 470, floor: 760 };
/** The collar's open gap as it cools (half-angle in degrees, at the top): wide, still wide, closing, shut. */
const COLLAR_GAP: Readonly<Record<string, number>> = { glowing: 42, hot: 28, warm: 14, cold: 0 };
/** An elliptical ring with a gap of half-angle `gap` degrees at its top (a closed ring when `gap` is 0). */
const gapRing = (cx: number, cy: number, rx: number, ry: number, gap: number): string => {
  if (gap <= 0) return ell(cx, cy, rx, ry);
  const at = (deg: number): string => `${Math.round((cx + rx * Math.sin((deg * Math.PI) / 180)) * 10) / 10} ${Math.round((cy - ry * Math.cos((deg * Math.PI) / 180)) * 10) / 10}`;
  return `M${at(gap)}A${rx} ${ry} 0 1 1 ${at(-gap)}`;
};
const COLLAR_FILL: Readonly<Record<string, string>> = { glowing: '#ff9a3a', hot: '#d8662c', warm: '#8a4a34', cold: IRON };

function hoist(state: St): SVGGElement {
  const s = S.hoist;
  const done = (state.time?.stages['hoist'] ?? 0) > 0;
  const pallet = done ? 'top' : objectState(state, HOIST, 'pallet');
  const core = done ? 'seated' : objectState(state, HOIST, 'hoist-core');
  const collar = done ? 'cold' : objectState(state, HOIST, 'collar');
  const held = effectOf(state, HOIST, 'collar') === 'hold';
  const c = s.collar;
  const hx = c.x + c.w / 2;
  const hy = c.y + c.h / 2;
  const p = s.pallet;
  const py = pick(PALLET_Y, pallet, 200);
  const gap = pick(COLLAR_GAP, collar, 0);
  const pcx = p.x + p.w / 2;
  // The core: in your arms down on the floor, on the pallet (riding), or seated in the collar.
  const [kx, ky] = core === 'seated' ? [hx, hy] : core === 'pallet' ? [pcx, py - 22] : [s.core.x + 110, s.core.y + 120];
  const glow = collar === 'glowing' || collar === 'hot';
  return g(
    { class: 'advb-hoist' },
    ...frame('advb-ho', 40),
    defs(radial('advb-ho-heat', [[0, '#ffb070', 0.7], [1, '#ff7030', 0]])),
    // The hanging pylon, lashed to the gantry, its head at the top; the gantry floor.
    rect(hx - 60, hy, 120, 900 - hy, STEEL_L, { stroke: SEAM, 'stroke-width': 4 }),
    line(seg(hx - 60, 420, hx - 160, 360) + seg(hx + 60, 420, hx + 160, 360) + seg(hx - 60, 640, hx - 160, 600), '#8c7a5a', 4),
    rect(0, 820, 1600, 80, '#1e252f'),
    line('M0 820H1600', '#56677d', 2),
    // The lift's rails and its pallet, at the head, slipping or down on the floor.
    line(seg(p.x + 40, p.y, p.x + 40, p.y + p.h) + seg(p.x + p.w - 40, p.y, p.x + p.w - 40, p.y + p.h), '#5b6b80', 10),
    g(
      { class: 'advb-pallet', 'data-state': pallet },
      rect(p.x + 20, py, p.w - 40, 26, '#7a6a50', { stroke: SEAM, 'stroke-width': 3 }),
      pallet === 'slipping' ? line(range(3).map((i) => seg(p.x + 60 + i * 80, py - 30, p.x + 60 + i * 80, py - 80)).join(''), '#c8e4ee', 4, { opacity: 0.6 }) : g({})
    ),
    // The collar round the head: a ring whose gap closes as it cools; heat glow while it is hot.
    glow ? ellipse(hx, hy, 140, 110, 'url(#advb-ho-heat)') : g({}),
    g(
      { class: 'advb-collar', 'data-state': collar, 'data-gap': gap },
      path(gapRing(hx, hy, 76, 44, gap), 'none', { stroke: pick(COLLAR_FILL, collar, IRON), 'stroke-width': 22 })
    ),
    held ? brace(hx, hy, 130, 100) : g({}),
    // You, on the gantry floor, and the pale stone core (in your arms while you carry it).
    path(person(s.core.x + 60, 820, 1.2), '#0b0f15'),
    g({ class: 'advb-hoist-core', 'data-state': core }, ellipse(kx, ky, 34, 20, STONE_L, { stroke: '#6b665c', 'stroke-width': 3 })),
    line(`M${c.x} ${c.y + 10}H${c.x + c.w}M${p.x + 20} ${py}H${p.x + p.w - 20}`, RIM, 2.5),
    rect(s.back.x + 20, s.back.y + 20, s.back.w - 40, s.back.h - 40, '#05080c', { rx: 8 }),
    line(`M${s.back.x + 20} ${s.back.y + 20}H${s.back.x + s.back.w - 20}`, RIM, 2.5)
  );
}

// ---------------------------------------------------------------------------------------------------------
// At the socket (hold + slow)

/** The hanging pylon's sideways place: over the socket, swinging off, swung away, swinging back. */
const SWING_DX: Readonly<Record<string, number>> = { over: 0, drifting: 70, away: 170, returning: 110 };
const FOOT_Y: Readonly<Record<string, number>> = { hanging: 640, lowered: 720, seated: 780 };

function raise(state: St): SVGGElement {
  const s = S.raise;
  const done = (state.time?.stages['raise'] ?? 0) > 0;
  const swing = done ? 'over' : objectState(state, RAISE, 'swing');
  const grout = done ? 'hard' : objectState(state, RAISE, 'grout');
  const foot = done ? 'seated' : objectState(state, RAISE, 'foot');
  const held = effectOf(state, RAISE, 'swing') === 'hold';
  const so = s.socket;
  const sx = so.x + so.w / 2;
  const dx = pick(SWING_DX, swing, 0);
  const fy = pick(FOOT_Y, foot, 640);
  const px = sx + dx;
  const top = fy - 560;
  const wi = s.winch;
  // The grout: wet (ripples), stiffening (one dull ring), hard (cracks).
  const marks =
    grout === 'wet' ? range(3).map((i) => ell(sx - 110 + i * 110, so.y + 90, 40, 8)).join('') : grout === 'stiff' ? ell(sx, so.y + 90, 120, 12) : seg(sx - 150, so.y + 70, sx - 60, so.y + 110) + seg(sx + 40, so.y + 60, sx + 150, so.y + 120) + seg(sx - 20, so.y + 120, sx + 30, so.y + 80);
  return g(
    { class: 'advb-raise' },
    ...frame('advb-ra', 60),
    rect(0, 700, 1600, 200, '#1b222c'),
    line('M0 700H1600', '#56677d', 2),
    // The socket and its grout.
    rect(so.x, so.y + 20, so.w, so.h - 40, '#2a2f36', { stroke: SEAM, 'stroke-width': 4 }),
    g({ class: 'advb-grout', 'data-state': grout }, rect(so.x + 20, so.y + 40, so.w - 40, 90, grout === 'wet' ? '#8d8a82' : grout === 'stiff' ? '#77746d' : '#5f5d58'), line(marks, grout === 'wet' ? '#c9c6bd' : '#3a3834', 3)),
    line(`M${so.x} ${so.y + 20}H${so.x + so.w}`, RIM, 2.5),
    // The crane's cable and the swinging pylon (its seated core at the head), with its foot's height.
    line(seg(sx, 0, px, top), '#b8c2cf', 4),
    g(
      { class: 'advb-swing', 'data-state': swing, 'data-foot': foot },
      rect(px - 60, top, 120, fy - top, STEEL_L, { stroke: SEAM, 'stroke-width': 4 }),
      ellipse(px, top + 20, 34, 20, STONE_L, { stroke: IRON, 'stroke-width': 8 }),
      swing === 'drifting' || swing === 'returning' ? line(range(3).map((i) => seg(px + (swing === 'drifting' ? -80 : 80), 240 + i * 60, px + (swing === 'drifting' ? -140 : 140), 240 + i * 60)).join(''), '#c8e4ee', 4, { opacity: 0.6 }) : g({})
    ),
    held ? brace(px, top + 280, 140, 320) : g({}),
    // The winch: a drum and its crank.
    rect(wi.x + 40, wi.y + 120, wi.w - 80, 140, STEEL_D, { rx: 20, stroke: SEAM, 'stroke-width': 4 }),
    ellipse(wi.x + wi.w / 2, wi.y + 190, 60, 60, '#5b6b80', { stroke: SEAM, 'stroke-width': 4 }),
    line(seg(wi.x + wi.w / 2, wi.y + 190, wi.x + wi.w / 2 + 70, wi.y + 120), AMBER, 10),
    line(`M${wi.x + 40} ${wi.y + 120}H${wi.x + wi.w - 40}`, RIM, 2.5),
    rect(s.back.x + 20, s.back.y + 20, s.back.w - 40, s.back.h - 40, '#05080c', { rx: 8 }),
    line(`M${s.back.x + 20} ${s.back.y + 20}H${s.back.x + s.back.w - 20}`, RIM, 2.5)
  );
}

// ---------------------------------------------------------------------------------------------------------
// At the pylon's foot (hold + slow + hasten, capacity 3)

/** How far the wedges still stand out above the floor (driven home they sink flush); sprung, they lie on the floor. */
const WEDGE_H: Readonly<Record<string, number>> = { loose: 60, driven: 24, locked: 4, sprung: 0 };
/** The heights of the light hammer's and the heavy ram's weights as they fall. */
const HAMMER_Y: Readonly<Record<string, number>> = { raised: 140, tipping: 230, falling: 400, struck: 560 };
const RAM_Y: Readonly<Record<string, number>> = { raised: 110, sliding: 250, falling: 400, struck: 540 };

/** A drop hammer's frame with its weight at height `y` (`w` wide); a blow shakes the floor. */
function dropHammer(cls: string, state: string, x0: number, x1: number, top: number, y: number, w: number, h: number, foot: number): SVGElement[] {
  const cx = (x0 + x1) / 2;
  return [
    line(seg(x0 + 30, foot, x0 + 30, top) + seg(x1 - 30, foot, x1 - 30, top) + seg(x0 + 10, top + 10, x1 - 10, top + 10), '#3b4656', 14),
    line(seg(cx, top + 10, cx, y), '#b8c2cf', 3),
    g(
      { class: cls, 'data-state': state },
      rect(cx - w / 2, y, w, h, IRON, { stroke: SEAM, 'stroke-width': 4 }),
      state === 'struck' ? line(range(3).map((i) => seg(cx - 110 + i * 90, foot + 30, cx - 80 + i * 90, foot + 60)).join(''), '#c8e4ee', 4, { opacity: 0.7 }) : g({})
    ),
    line(`M${x0 + 10} ${top + 10}H${x1 - 10}`, RIM, 2.5)
  ];
}

function wedge(state: St): SVGGElement {
  const s = S.wedge;
  const done = (state.time?.stages['wedge'] ?? 0) > 0;
  const wedges = done ? 'locked' : objectState(state, WEDGE, 'wedges');
  const sway = done ? 'plumb' : objectState(state, WEDGE, 'sway');
  const hammer = done ? 'struck' : objectState(state, WEDGE, 'hammer');
  const ram = done ? 'struck' : objectState(state, WEDGE, 'ram');
  const signal = done ? 'pulled' : objectState(state, WEDGE, 'signal');
  const held = effectOf(state, WEDGE, 'sway') === 'hold';
  const py = s.pylon;
  const fx = py.x + py.w / 2;
  const foot = 700;
  const tilt = sway === 'leaning' ? 6 : 0;
  // The head of the pylon after its lean (rotated about the foot).
  const gx = fx + (foot - py.y - 120) * Math.sin((tilt * Math.PI) / 180);
  const gy = foot - (foot - py.y - 120) * Math.cos((tilt * Math.PI) / 180);
  const wh = pick(WEDGE_H, wedges, 60);
  // Wedges: two on each side of the foot, standing out by their height — or, sprung, lying on the floor beside it.
  const wedgePath =
    wedges === 'sprung'
      ? [-1, 1].map((side) => poly([[fx + side * 150, foot + 40], [fx + side * 210, foot + 30], [fx + side * 206, foot + 46]]) + poly([[fx + side * 240, foot + 70], [fx + side * 300, foot + 56], [fx + side * 298, foot + 74]])).join('')
      : [-1, 1].flatMap((side) => [0, 1].map((k) => poly([[fx + side * (76 + k * 34), foot], [fx + side * (76 + k * 34 + 26), foot], [fx + side * (76 + k * 34 + 13), foot - wh]]))).join('');
  const lv = s.signal;
  const lx = lv.x + lv.w / 2;
  const lean = signal === 'pulled' ? 40 : -10;
  return g(
    { class: 'advb-wedge' },
    ...frame('advb-we', 50),
    rect(0, foot, 1600, 900 - foot, '#1b222c'),
    line(`M0 ${foot}H1600`, '#56677d', 2),
    // The standing pylon (plumb or leaning on its guy lines) with its core and, once locked, your diamond on it.
    g(
      { class: 'advb-sway', 'data-state': sway, transform: `rotate(${tilt} ${fx} ${foot})` },
      rect(fx - 60, py.y + 40, 120, foot - py.y - 40, STEEL_L, { stroke: SEAM, 'stroke-width': 4 }),
      ellipse(fx, py.y + 60, 34, 20, STONE_L, { stroke: IRON, 'stroke-width': 8 }),
      done ? path(poly([[fx, py.y + 44], [fx + 12, py.y + 60], [fx, py.y + 76], [fx - 12, py.y + 60]]), '#fff3d8', { class: 'advb-your-mark' }) : g({})
    ),
    // The guy lines from the pylon's head (where its lean puts it) to their anchors on the floor.
    line(seg(gx - 50, gy, 120, foot) + seg(gx + 50, gy, 1560, foot), '#8c7a5a', 3),
    held ? brace(fx, 380, 180, 340) : g({}),
    // The wedges round the foot.
    g({ class: 'advb-wedges', 'data-state': wedges }, path(wedgePath, OAK, { stroke: '#4a3826', 'stroke-width': 3 })),
    line(`M${s.wedges.x} ${foot + 4}H${s.wedges.x + s.wedges.w}`, RIM, 2.5),
    // The heavy pile ram on one side, the light hammer on the other: each weight at its height.
    ...dropHammer('advb-ram', ram, s.ram.x, s.ram.x + s.ram.w, s.ram.y, pick(RAM_Y, ram, 110), 180, 150, foot),
    ...dropHammer('advb-hammer', hammer, s.hammer.x, s.hammer.x + s.hammer.w, s.hammer.y, pick(HAMMER_Y, hammer, 140), 110, 90, foot),
    // The signal lever: upright and ready, or thrown.
    g({ class: 'advb-signal', 'data-state': signal }, line(seg(lx, foot - 20, lx + 120 * Math.sin((lean * Math.PI) / 180), foot - 20 - 120 * Math.cos((lean * Math.PI) / 180)), AMBER, 10)),
    rect(lx - 30, foot - 30, 60, 30, STEEL_D, { stroke: SEAM, 'stroke-width': 3 }),
    line(`M${lx - 30} ${foot - 30}H${lx + 30}`, RIM, 2.5),
    rect(s.back.x + 20, s.back.y + 20, s.back.w - 40, s.back.h - 40, '#05080c', { rx: 8 }),
    line(`M${s.back.x + 20} ${s.back.y + 20}H${s.back.x + s.back.w - 20}`, RIM, 2.5),
    ellipse(fx, foot + 20, 240, 14, SHADOW, { opacity: 0.4 }),
    line(`M${fx - 140} ${foot + 2}H${fx + 140}`, EDGE, 2, { opacity: 0.5 })
  );
}

export const FOUNDING_ART: Readonly<Record<string, (state: St) => SVGGElement>> = {
  'found-spine': foundSpine,
  workshop,
  hoist,
  raise,
  wedge
};
