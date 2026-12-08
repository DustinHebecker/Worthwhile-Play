import { HARBOUR_LATE_SHAPES, LATE_LOCK, LATE_WALL, LATE_YARD } from './harbour-late';
import { box, effectOf, ell, ellipse, g, hash, line, objectState, path, poly, r1, range, rect, seg, type St } from './art';
import {
  BRASS,
  MUD,
  RIM,
  ROPE,
  SHADOW,
  STONE,
  STONE_D,
  STONE_L,
  TAR,
  TIMBER,
  TIMBER_D,
  WATER,
  WATER_D,
  brace,
  brig,
  figure,
  masonry,
  pick,
  sky,
  warehouses
} from './art-harbour';

/**
 * Code-drawn scenes of chapter 7, the harbour decades later, in the style of chapter 3's harbour (`art-harbour.ts`, whose
 * palette and parts it reuses): the same quay, wall, yard and lock, older — iron bollards and an iron crane, weed and
 * rust, patched planks, a dry dock beside the lock. Time objects show their state by shape and position — the stern's
 * planks fast, gapped with rust streaks, split in a V over the locker or fallen on the rocks; the flood's height against
 * a gauge of rungs; the log in the shut locker, loose in the gap, held high, under water or among the rocks; the jib's
 * heading round its turntable (its tip over the sheds, the stacks, the slip, the lighter, the gate or the basin) and the
 * keel block hanging, half lowered or on the lighter; the tide's height on the dock wall and the brig on the mud, sunk
 * and heeled, afloat outside the sill, in the dock, on the blocks or carried back out — never by colour alone; a held
 * thing gets a dashed brace ring. Marks and effect glyphs are left to the engine view. The picture is decoration: the
 * text view says everything. No `<text>` and no randomness.
 */

const S = HARBOUR_LATE_SHAPES;
const RUST = '#8a4b2a';
const IRON = '#3d4247';
const WEED = '#4f6b3a';
const LOG = '#c8b27a';
const GORSE = '#a19a3a';

/** Gauge rungs on a wall at x, from y0 down (the water's height reads as a position). */
const rungs = (x: number, y0: number, count: number, step: number): string => range(count).map((i) => seg(x, y0 + i * step, x + 50, y0 + i * step)).join('');
/** The log in its oilcloth: a small wrapped bundle with a cord (two elements). */
const bundle = (x: number, y: number, s = 1): SVGGElement =>
  g({}, rect(x - 46 * s, y - 30 * s, 92 * s, 60 * s, LOG, { stroke: SHADOW, 'stroke-width': 3, rx: 8 }), line(seg(x - 46 * s, y, x + 46 * s, y) + seg(x, y - 30 * s, x, y + 30 * s), TIMBER_D, 4));

// ---------------------------------------------------------------------------------------------------------
// Quay, decades later (hub)

function lateQuay(state: St): SVGGElement {
  const hl = S['late-quay'].hill;
  const ms = S['late-quay'].master;
  const bg = S['late-quay'].brig;
  const yp = S['late-quay']['yard-path'];
  const lp = S['late-quay']['lock-path'];
  const wp = S['late-quay']['wall-path'];
  const holdsLog = state.items.includes('log');
  const blocksLaid = (state.time?.stages['late-yard'] ?? 0) > 0;
  const sternWhole = (state.time?.stages['late-wall'] ?? 0) > 0;
  const ccx = hl.x + 250;
  const cby = hl.y + 120;
  const stones = range(9)
    .map((i) => {
      const a = (i / 9) * Math.PI * 2 + 0.4;
      return box(ccx + Math.cos(a) * 70 - 4, cby + Math.sin(a) * 12 - 16, 8, 16);
    })
    .join('');
  const mx = ms.x + ms.w / 2;
  const mb = ms.y + ms.h - 20;
  const bx = bg.x + bg.w / 2;
  return g(
    { class: 'advb-late-quay' },
    sky('advb-lq', 420),
    // The hill with the circle, gorse grown round the stone you raised.
    path(`M0 ${hl.y + 260}Q${hl.x + 120} ${hl.y + 120} ${ccx} ${hl.y + 110}Q${hl.x + 420} ${hl.y + 120} 760 ${hl.y + 300}V460H0Z`, '#7f9267'),
    path(stones, STONE_D),
    path(ell(ccx + Math.cos(0.4 + (2 / 9) * Math.PI * 2) * 70, cby + Math.sin(0.4 + (2 / 9) * Math.PI * 2) * 12, 22, 10), GORSE),
    line(`M${hl.x + 120} ${hl.y + 170}Q${ccx} ${hl.y + 140} ${hl.x + 380} ${hl.y + 170}`, RIM, 2.5, { opacity: 0.8 }),
    // Taller warehouses than forty years ago.
    warehouses(120, 470, 6, 150, 190, 41),
    // The harbour wall, and at its foot the old brig heeled over on the rocks, patched, her stern to the wall.
    masonry(wp.x + 40, wp.y + 160, 1600 - wp.x - 40, 470 - wp.y - 160, 43),
    line(seg(wp.x + 10, wp.y + 220, wp.x + 120, wp.y + 150), RIM, 2.5, { opacity: 0.8, 'stroke-dasharray': '18 12' }),
    rect(0, 470, 1600, 130, WATER),
    path(range(6).map((i) => ell(bg.x + 40 + i * 70, bg.y + bg.h - 10 + (i % 2) * 8, 46, 18)).join(''), STONE_D),
    g(
      { class: 'advb-late-quay-brig', 'data-stern': sternWhole ? 'mended' : 'waiting', transform: `rotate(-9 ${bx} ${bg.y + bg.h - 20})` },
      brig(bx, bg.y + bg.h - 20, 0.85, 'furled'),
      line(range(4).map((i) => seg(bx - 70 + i * 44, bg.y + bg.h - 60, bx - 40 + i * 44, bg.y + bg.h - 34)).join(''), TIMBER, 5)
    ),
    line(seg(bg.x + 20, bg.y + bg.h + 20, bg.x + bg.w - 20, bg.y + bg.h + 20), RIM, 2.5, { opacity: 0.8 }),
    // The lock and the new dry dock beside it; once the yard has set the block, the keel blocks lie on its floor.
    rect(lp.x - 20, 470, lp.w + 40, 130, MUD),
    path(box(lp.x, 520, lp.w, 70), WATER_D),
    g({ class: 'advb-late-quay-dock', 'data-blocks': blocksLaid ? 1 : 0 }, blocksLaid ? path(range(5).map((i) => box(lp.x + 30 + i * 52, 560, 30, 22)).join(''), TIMBER_D) : g({})),
    line(seg(lp.x, 610, lp.x + lp.w, 610), RIM, 2.5, { opacity: 0.8 }),
    // The quay: iron bollards now.
    masonry(0, 600, 1600, 300, 47, '#a39d90'),
    line('M0 600H1600', STONE_L, 4),
    path(ell(1250, 650, 22, 9) + box(1234, 612, 32, 38) + ell(500, 650, 22, 9) + box(484, 612, 32, 38), IRON),
    // The harbour master, old: coat, hat, ledger, the spyglass at his belt; the log in his hands once you bring it.
    ellipse(mx, mb + 6, 70, 12, SHADOW, { opacity: 0.35 }),
    path(`M${mx - 54} ${mb}Q${mx - 48} ${mb - 160} ${mx - 26} ${mb - 220}H${mx + 26}Q${mx + 48} ${mb - 160} ${mx + 54} ${mb}Z`, '#4a4f58', { stroke: SHADOW, 'stroke-width': 2 }),
    ellipse(mx, mb - 246, 22, 26, '#d8b49a', { stroke: SHADOW, 'stroke-width': 2 }),
    path(`M${mx - 44} ${mb - 262}H${mx + 44}L${mx + 24} ${mb - 272}Q${mx} ${mb - 300} ${mx - 24} ${mb - 272}Z`, TAR),
    line(seg(mx - 18, mb - 236, mx + 18, mb - 236), '#e8e4dc', 6),
    rect(mx + 22, mb - 180, 46, 60, '#6b3b2a', { stroke: SHADOW, 'stroke-width': 2 }),
    line(seg(mx - 50, mb - 120, mx - 10, mb - 100), BRASS, 10),
    g({ class: 'advb-late-quay-log', 'data-held': holdsLog ? 1 : 0 }, holdsLog ? bundle(mx - 30, mb - 150, 0.6) : g({})),
    line(`M${mx - 26} ${mb - 220}H${mx + 26}`, RIM, 2.5),
    // The ways off the quay: to the shipwrights' yard (the iron crane), to the lock.
    line(seg(yp.x + 80, yp.y + yp.h, yp.x + 110, yp.y - 300) + seg(yp.x + 110, yp.y - 300, yp.x + 260, yp.y - 230), IRON, 10),
    line(seg(yp.x + 20, yp.y + yp.h - 20, yp.x + 220, yp.y + 40), RIM, 2.5, { opacity: 0.8, 'stroke-dasharray': '18 12' }),
    path(figure(560, 640, 0.8) + figure(1360, 640, 0.8), '#2f2a26')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Below the harbour wall (room): the stern, the flood, the log

/** The flood's surface per state (it rises up the rocks and into the hull). */
const FLOOD_AT: Readonly<Record<string, number>> = { dry: 880, creeping: 830, rising: 770, locker: 700, over: 630 };

function lateWall(state: St): SVGGElement {
  // Once solved, the wall shows the outcome: the stern whole again over an empty locker, the log carried off.
  const done = (state.time?.stages['late-wall'] ?? 0) > 0;
  const stern = done ? 'whole' : objectState(state, LATE_WALL, 'stern');
  const flood = done ? 'over' : objectState(state, LATE_WALL, 'flood');
  const logBox = done ? 'gone' : objectState(state, LATE_WALL, 'log-box');
  const st = S['late-wall'].stern;
  const lk = S['late-wall'].locker;
  const level = pick(FLOOD_AT, flood, 880);
  const cx = st.x + st.w / 2;
  // The hull seen from astern: a broad counter with boarded windows, narrowing down to the keel on the rocks.
  const hull = poly([[st.x - 40, st.y - 30], [st.x + st.w + 40, st.y - 30], [st.x + st.w - 20, 760], [cx + 60, 850], [cx - 60, 850], [st.x + 20, 760]]);
  // The stern's planks over the locker: fast, gapped with rust (rotting), opened in a V (split), or fallen onto the rocks.
  const plankAt = (i: number): number => st.y + 110 + i * 46;
  const planks = range(9).map((i) => {
    const y = plankAt(i);
    const x0 = st.x + 10 + Math.max(0, i - 5) * 8;
    const x1 = st.x + st.w - 10 - Math.max(0, i - 5) * 8;
    if (stern === 'split' && i >= 5) return box(x0, y, cx - 120 - (i - 5) * 24 - x0, 38) + box(cx + 120 + (i - 5) * 24, y, x1 - cx - 120 - (i - 5) * 24, 38);
    return box(x0, y, x1 - x0, stern === 'rotting' ? 30 : 40);
  });
  const fallen = range(6).map((i) => poly([[cx - 300 + i * 110, 836 - (i % 2) * 10], [cx - 210 + i * 110, 826], [cx - 206 + i * 110, 846], [cx - 296 + i * 110, 856]])).join('');
  const lx = lk.x + lk.w / 2;
  const ly = lk.y + 30;
  // Where the log is: in the shut locker (behind the planks), loose in the gap, held high, under water, among the rocks.
  const logAt: Readonly<Record<string, readonly [number, number]>> = { shut: [lx, ly], loose: [lx, ly - 30], carried: [240, 470], soaked: [lx, ly + 10], lost: [cx + 330, 820] };
  const [gx, gy] = pick(logAt, logBox, [lx, ly]);
  return g(
    { class: 'advb-late-wall' },
    sky('advb-lw', 300),
    // Open water beyond, the rocks with weed at the wall's foot.
    rect(360, 560, 1240, 340, WATER_D),
    path(range(9).map((i) => ell(380 + i * 140 + hash(i, 81) * 30, 866 + hash(i, 82) * 16, 96, 38)).join(''), STONE_D),
    path(range(7).map((i) => ell(420 + i * 170, 842, 40, 8)).join(''), WEED, { opacity: 0.8 }),
    // The old brig's hull, astern, heeled on the rocks; windows boarded up.
    path(hull, TAR, { stroke: SHADOW, 'stroke-width': 3 }),
    path(box(st.x + 60, st.y, 120, 64) + box(st.x + st.w - 180, st.y, 120, 64), TIMBER_D),
    line(seg(st.x + 60, st.y + 32, st.x + 180, st.y + 32) + seg(st.x + st.w - 180, st.y + 32, st.x + st.w - 60, st.y + 32) + seg(st.x - 40, st.y - 30, st.x + st.w + 40, st.y - 30), TIMBER, 6),
    // The captain's locker low in the stern, behind the planks, and the log in it (the planks cover both while fast).
    rect(lk.x, lk.y - 70, lk.w, 150, '#120f0c'),
    logBox === 'shut' || logBox === 'loose' || logBox === 'soaked' ? g({ class: 'advb-log-box', 'data-state': logBox }, bundle(gx, gy, logBox === 'loose' ? 1.1 : 0.9)) : g({}),
    g(
      { class: 'advb-stern', 'data-state': stern },
      stern === 'broken' ? path(fallen, TIMBER, { stroke: SHADOW, 'stroke-width': 2 }) : path(planks.join(''), stern === 'rotting' ? '#5a4330' : TIMBER, { stroke: SHADOW, 'stroke-width': 2 }),
      stern === 'rotting' ? line(range(6).map((i) => seg(st.x + 60 + i * 80, plankAt(0), st.x + 66 + i * 80, plankAt(8) + 30)).join(''), RUST, 5, { opacity: 0.85 }) : g({}),
      stern === 'whole' ? line(range(6).map((i) => seg(st.x + 60 + i * 80, plankAt(0) + 6, st.x + 60 + i * 80, plankAt(8) + 34)).join(''), IRON, 3) : g({})
    ),
    line(seg(lk.x, lk.y + 160, lk.x + lk.w, lk.y + 160), RIM, 2.5, { opacity: 0.8 }),
    // The flood at its height: the water, its line, and the gauge of rungs on the hull.
    g({ class: 'advb-flood', 'data-state': flood }, rect(360, level, 1240, 900 - level, WATER, { opacity: 0.8 }), line(seg(360, level, 1600, level), '#b8ccc6', 3)),
    line(rungs(st.x + st.w + 70, 600, 6, 50), STONE_L, 4),
    line(seg(1140, 580, 1560, 580), RIM, 2.5, { opacity: 0.6 }),
    // The harbour wall with its iron rungs.
    masonry(0, 0, 360, 900, 51),
    line(rungs(250, 120, 14, 50), IRON, 6),
    // Held high above the water (by the rungs), or fallen among the rocks; a soaked log drips.
    logBox === 'carried' || logBox === 'lost' ? g({ class: 'advb-log-box', 'data-state': logBox }, bundle(gx, gy, 1.1)) : g({}),
    logBox === 'soaked' ? line(range(4).map((i) => seg(gx - 30 + i * 20, gy + 36, gx - 30 + i * 20, gy + 70)).join(''), '#b8ccc6', 4, { class: 'advb-drips' }) : g({}),
    // The way back up.
    line('M40 860L160 720', RIM, 2.5, { opacity: 0.85, 'stroke-dasharray': '18 12' })
  );
}

// ---------------------------------------------------------------------------------------------------------
// Shipwrights' yard (room): the jib's heading, the keel block, the lighter

/** The jib's heading in degrees (0 = towards the lighter's side), one sixth of a turn apart, in the order it slews. */
const HEADING: Readonly<Record<string, number>> = { sheds: 205, stacks: 265, slip: 325, lighter: 25, gate: 85, basin: 145 };
const PIVOT: readonly [number, number] = [800, 340];

function lateYard(state: St): SVGGElement {
  const done = (state.time?.stages['late-yard'] ?? 0) > 0;
  const jib = objectState(state, LATE_YARD, 'jib');
  const block = done ? 'landed' : objectState(state, LATE_YARD, 'block');
  const held = effectOf(state, LATE_YARD, 'jib') === 'hold';
  const lt = S['late-yard'].lighter;
  const wn = S['late-yard'].winch;
  const [px, py] = PIVOT;
  const deg = pick(HEADING, done ? 'lighter' : jib, 205);
  const tx = px + Math.cos((deg * Math.PI) / 180) * 380;
  const ty = py + Math.sin((deg * Math.PI) / 180) * 120 - 160;
  // Where the block is: hanging under the tip, half lowered, or on the lighter's deck.
  const bx = block === 'landed' ? lt.x + lt.w / 2 : tx;
  const by = block === 'landed' ? lt.y + 40 : block === 'lowered' ? ty + 260 : ty + 130;
  return g(
    { class: 'advb-late-yard' },
    sky('advb-ly', 420),
    warehouses(-20, 560, 5, 190, 240, 53),
    // The basin with the lighter at its edge, and the paved yard with stacks of timber.
    rect(1000, 520, 600, 380, WATER),
    path(`M${lt.x} ${lt.y + 60}H${lt.x + lt.w}L${lt.x + lt.w - 40} ${lt.y + 140}H${lt.x + 40}Z`, TIMBER_D, { stroke: SHADOW, 'stroke-width': 3 }),
    line(seg(lt.x + 20, lt.y + 60, lt.x + lt.w - 20, lt.y + 60), RIM, 2.5),
    path(`M0 560H1000V900H0Z`, '#8c8577'),
    line(range(8).map((i) => seg(0, 600 + i * 40, 1000, 600 + i * 40)).join(''), STONE_D, 2, { opacity: 0.5 }),
    path(range(3).map((i) => box(60 + i * 90, 600 - i * 26, 260 - i * 60, 26)).join(''), TIMBER, { stroke: SHADOW, 'stroke-width': 2 }),
    // The headings round the turntable: six iron studs on its rim, one of them towards the lighter.
    ellipse(px, py + 230, 200, 60, IRON, { stroke: SHADOW, 'stroke-width': 3 }),
    path(Object.values(HEADING).map((d) => ell(px + Math.cos((d * Math.PI) / 180) * 180, py + 230 + Math.sin((d * Math.PI) / 180) * 52, 9, 6)).join(''), STONE_L),
    line(seg(px, py + 230, px + Math.cos((deg * Math.PI) / 180) * 170, py + 230 + Math.sin((deg * Math.PI) / 180) * 48), RIM, 8, { class: 'advb-jib-pointer' }),
    line(seg(px, py + 230, px, py - 160), IRON, 22),
    // The jib at its heading (seen from the yard, its tip swings round the mast), a held jib with a brace ring.
    g(
      { class: 'advb-jib', 'data-state': done ? 'lighter' : jib },
      line(seg(px, py - 150, tx, ty), IRON, 14),
      line(seg(px, py - 200, tx, ty) + seg(px, py - 200, px, py - 150), RUST, 3),
      held ? brace((px + tx) / 2, (py - 150 + ty) / 2, Math.abs(tx - px) / 2 + 70, 60) : g({})
    ),
    // The block on its hook, its rope from the jib's tip (once landed, it sits on the lighter, the hook up again).
    g(
      { class: 'advb-block', 'data-state': block },
      line(seg(tx, ty, tx, block === 'landed' ? ty + 90 : by - 40), ROPE, 4),
      rect(bx - 70, by - 40, 140, 70, TIMBER, { stroke: SHADOW, 'stroke-width': 3 })
    ),
    // The winch at the crane's foot and two shipwrights.
    rect(wn.x + 60, wn.y + 120, 120, 90, IRON, { stroke: SHADOW, 'stroke-width': 3 }),
    ellipse(wn.x + 120, wn.y + 165, 34, 34, 'none', { stroke: STONE_L, 'stroke-width': 6 }),
    line(seg(wn.x + 60, wn.y + 110, wn.x + 180, wn.y + 110), RIM, 2.5),
    path(figure(wn.x + 30, wn.y + 260, 1) + figure(lt.x + 120, lt.y + 60, 0.9), '#2f2a26'),
    line('M40 860L160 700', RIM, 2.5, { opacity: 0.85, 'stroke-dasharray': '18 12' })
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lock and dry dock (room): the tide's height, the brig's place

/** The water's surface per tide state, outside and in the dock (the dock fills and empties with the tide). */
const LATE_TIDE_AT: Readonly<Record<string, number>> = { low: 800, flooding: 690, high: 580, ebbing: 660, ebbed: 790 };
/** The brig: x, waterline offset from the mud (or the water), heel in degrees. */
const BRIG_PLACE: Readonly<Record<string, readonly [number, number, number]>> = {
  mud: [1200, 770, -4],
  settling: [1200, 800, -9],
  sunk: [1200, 840, -16],
  afloat: [1180, 0, 0],
  docked: [520, 0, 0],
  blocks: [520, 700, 0],
  stranded: [1380, 790, -12]
};

function lateLock(state: St): SVGGElement {
  const done = (state.time?.stages['late-lock'] ?? 0) > 0;
  const tide = done ? 'low' : objectState(state, LATE_LOCK, 'late-tide');
  const bg = done ? 'blocks' : objectState(state, LATE_LOCK, 'old-brig');
  const held = effectOf(state, LATE_LOCK, 'old-brig') === 'hold';
  const level = pick(LATE_TIDE_AT, tide, 800);
  const [bx, wl, heel] = pick(BRIG_PLACE, bg, [1200, 770, -4]);
  const waterline = wl === 0 ? level : wl;
  const dk = S['late-lock'].dock;
  const cp = S['late-lock'].capstan;
  const sill = dk.x + dk.w;
  return g(
    { class: 'advb-late-lock' },
    sky('advb-ll', 380),
    warehouses(0, 380, 4, 200, 150, 57),
    masonry(0, 380, 1600, 520, 59, STONE_D),
    // The dock: walls, the keel blocks on its floor, the sill at its mouth; outside, the mud.
    rect(dk.x, dk.y, dk.w, 840 - dk.y, '#4a463f'),
    path(range(5).map((i) => box(dk.x + 60 + i * 96, 790, 56, 34)).join(''), TIMBER, { stroke: SHADOW, 'stroke-width': 2 }),
    rect(sill, dk.y, 1600 - sill, 300, WATER),
    path(`M${sill} 700Q${sill + 300} 690 1600 720V840H${sill}Z`, MUD),
    path(range(8).map((i) => ell(sill + 80 + hash(i, 91) * 600, 780 + hash(i, 92) * 50, 22, 6)).join(''), WEED, { opacity: 0.8 }),
    // The tide at its height, in the dock and outside alike, and the gauge on the dock wall.
    g({ class: 'advb-late-tide', 'data-state': tide }, rect(dk.x, level, 1600 - dk.x, 840 - level, WATER_D, { opacity: 0.9 }), line(seg(dk.x, level, 1600, level), '#b8ccc6', 3)),
    line(rungs(dk.x + 10, 560, 7, 40), STONE_L, 4),
    rect(sill - 12, 740, 24, 100, STONE, { stroke: SHADOW, 'stroke-width': 2 }),
    line(seg(sill - 30, 730, sill + 30, 730), RIM, 2.5),
    masonry(0, 840, 1600, 60, 61, STONE),
    // The brig where her state puts her, heeled on the mud or upright afloat; held, a brace ring.
    g(
      { class: 'advb-old-brig', 'data-state': bg, transform: `rotate(${heel} ${bx} ${waterline})` },
      brig(bx, waterline, 0.75, 'furled'),
      line(range(4).map((i) => seg(bx - 80 + i * 50, waterline - 26, bx - 50 + i * 50, waterline - 6)).join(''), TIMBER, 5),
      held ? brace(bx, waterline - 100, 230, 150) : g({})
    ),
    // The capstan on the dock wall with its warp to her bow (while she is not yet out of reach).
    ellipse(cp.x + 110, cp.y + 120, 60, 22, TIMBER_D),
    rect(cp.x + 80, cp.y + 50, 60, 70, TIMBER, { stroke: SHADOW, 'stroke-width': 3 }),
    line(seg(cp.x + 10, cp.y + 70, cp.x + 210, cp.y + 90) + seg(cp.x + 40, cp.y + 110, cp.x + 180, cp.y + 50), TIMBER_D, 8),
    bg === 'stranded' || bg === 'sunk' ? g({}) : line(`M${cp.x + 140} ${cp.y + 90}Q${r1((cp.x + bx) / 2)} ${cp.y + 200} ${r1(bx - 150)} ${r1(waterline - 40)}`, ROPE, 4),
    line(seg(cp.x + 20, cp.y + 30, cp.x + 200, cp.y + 30), RIM, 2.5),
    path(figure(cp.x + 20, cp.y + 160, 1) + figure(cp.x + 210, cp.y + 160, 1), '#2f2a26'),
    line('M40 860L150 720', RIM, 2.5, { opacity: 0.85, 'stroke-dasharray': '18 12' })
  );
}

export const HARBOUR_LATE_ART: Readonly<Record<string, (state: St) => SVGGElement>> = {
  'late-quay': lateQuay,
  'late-wall': lateWall,
  'late-yard': lateYard,
  'late-lock': lateLock
};
