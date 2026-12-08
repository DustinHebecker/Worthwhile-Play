import { HARBOUR_SHAPES, LOCK, WALL, YARD } from './harbour';
import { box, defs, effectOf, ell, ellipse, g, hash, line, linear, objectState, path, poly, r1, radial, range, rect, seg, type St } from './art';

/**
 * Code-drawn scenes of chapter 3, the harbour town, in the same "paper diorama" style as chapters 1–2 (flat shapes in a
 * few depth layers, rim light, texture as fine batched lines): grey stone quays, tarred timber, rope, brass, slate-green
 * water and mud under a pale sea sky. Things you can use carry a pale warm rim. Time objects show their state by shape
 * and position — the crate on the hook, falling or on the quay; the second crane's arm turned away, swinging or across;
 * the cask on the cobbles, in the crate or gone aboard; the tide's height against a gauge of rungs; the gates shut in a
 * V or swung back; the brig along the lock; the fuse's length; the fog bank thick, thinning, broken or gone, the channel
 * marks behind it — never by colour alone; a held thing gets a dashed brace ring. Marks and effect glyphs are left to the
 * engine view. The picture is decoration: the text view says everything. No `<text>` and no randomness.
 */

// ---------------------------------------------------------------------------------------------------------
// Palette

export const SHADOW = '#141a1f';
export const SKY_TOP = '#8ea3b4';
export const SKY_LOW = '#dfe3da';
export const STONE = '#8f8a80';
export const STONE_D = '#5f5b54';
export const STONE_L = '#bdb6a6';
export const TIMBER = '#7a5634';
export const TIMBER_D = '#4a3320';
export const TAR = '#2a2622';
export const ROPE = '#cdb489';
export const WATER = '#55706f';
export const WATER_D = '#3b5250';
export const MUD = '#6e5f48';
export const SAIL = '#e8e0c8';
export const BRASS = '#c9a04a';
export const ROOF = '#7d4a3a';
export const FOG = '#eef0ec';
/** Pale warm rim: marks the things you can use. */
export const RIM = '#fbeec6';

const S = HARBOUR_SHAPES;
/** The entry of a per-state table, or a fallback (the tables cover every state; the fallback keeps the types total). */
export const pick = <T>(table: Readonly<Record<string, T>>, key: string, fallback: T): T => table[key] ?? fallback;

// ---------------------------------------------------------------------------------------------------------
// Shared harbour parts

/** Sea sky with a soft high glow. */
export function sky(id: string, horizon: number): SVGGElement {
  return g(
    {},
    defs(linear(`${id}-sky`, [[0, SKY_TOP], [0.8, SKY_LOW], [1, '#eef0e6']]), radial(`${id}-sun`, [[0, '#fffbe8', 0.7], [1, '#fffbe8', 0]])),
    rect(0, 0, 1600, 900, `url(#${id}-sky)`),
    ellipse(1180, horizon - 120, 300, 140, `url(#${id}-sun)`)
  );
}

/** A row of warehouses: walls, pitched roofs, loading doors (three elements). */
export function warehouses(x0: number, base: number, count: number, w: number, h: number, seed: number): SVGGElement {
  const walls = range(count)
    .map((i) => box(x0 + i * w, base - h - hash(i, seed) * 40, w - 6, h + hash(i, seed) * 40))
    .join('');
  const roofs = range(count)
    .map((i) => {
      const top = base - h - hash(i, seed) * 40;
      return poly([[x0 + i * w - 8, top], [x0 + i * w + w / 2 - 3, top - w * 0.42], [x0 + i * w + w + 2, top]]);
    })
    .join('');
  const doors = range(count)
    .map((i) => box(x0 + i * w + w / 2 - 26, base - h * 0.9 - hash(i, seed) * 40, 46, 62) + box(x0 + i * w + w / 2 - 30, base - 90, 54, 90))
    .join('');
  return g({}, path(walls, '#9a8d78', { stroke: SHADOW, 'stroke-width': 2 }), path(roofs, ROOF, { stroke: SHADOW, 'stroke-width': 2 }), path(doors, TAR));
}

/** Coursed stone: a block, its courses and joints (two elements). */
export function masonry(x: number, y: number, w: number, h: number, seed: number, fill = STONE): SVGGElement {
  let joints = '';
  for (let r = 0; r * 34 < h; r++) {
    joints += seg(x, y + r * 34, x + w, y + r * 34);
    for (let c = 0; c * 90 < w; c++) {
      const jx = x + c * 90 + (r % 2) * 45 + hash(c + r * 7, seed) * 10;
      if (jx < x + w) joints += seg(jx, y + r * 34, jx, Math.min(y + h, y + r * 34 + 34));
    }
  }
  return g({}, rect(x, y, w, h, fill), line(joints, STONE_D, 2, { opacity: 0.7 }));
}

/** A small person (people are present, never in danger). */
export const figure = (x: number, base: number, s = 1): string =>
  ell(x, base - 44 * s, 7 * s, 8 * s) + poly([[x - 11 * s, base], [x - 7 * s, base - 34 * s], [x + 7 * s, base - 34 * s], [x + 11 * s, base]]);

/** A two-masted brig seen from the side; `sails`: furled on the yards, loose (hanging) or set (full). */
export function brig(x: number, waterline: number, s: number, sails: 'furled' | 'loose' | 'set'): SVGGElement {
  const hull = `M${r1(x - 170 * s)} ${r1(waterline - 40 * s)}L${r1(x + 190 * s)} ${r1(waterline - 46 * s)}Q${r1(x + 170 * s)} ${r1(waterline + 18 * s)} ${r1(x + 120 * s)} ${r1(waterline + 22 * s)}L${r1(x - 130 * s)} ${r1(waterline + 22 * s)}Q${r1(x - 168 * s)} ${r1(waterline)} ${r1(x - 170 * s)} ${r1(waterline - 40 * s)}Z`;
  const masts = [x - 60 * s, x + 70 * s];
  const spars = masts.map((m) => seg(m, waterline - 40 * s, m, waterline - 330 * s)).join('') + seg(x + 190 * s, waterline - 46 * s, x + 300 * s, waterline - 110 * s);
  const yards = masts.map((m) => seg(m - 70 * s, waterline - 290 * s, m + 70 * s, waterline - 290 * s) + seg(m - 58 * s, waterline - 200 * s, m + 58 * s, waterline - 200 * s)).join('');
  const canvas =
    sails === 'furled'
      ? masts.map((m) => box(m - 66 * s, waterline - 296 * s, 132 * s, 10 * s) + box(m - 54 * s, waterline - 206 * s, 108 * s, 10 * s)).join('')
      : sails === 'loose'
        ? masts.map((m) => poly([[m - 66 * s, waterline - 290 * s], [m + 66 * s, waterline - 290 * s], [m + 50 * s, waterline - 214 * s], [m - 50 * s, waterline - 214 * s]]) + poly([[m - 54 * s, waterline - 200 * s], [m + 54 * s, waterline - 200 * s], [m + 44 * s, waterline - 120 * s], [m - 44 * s, waterline - 120 * s]])).join('')
        : masts.map((m) => `M${r1(m - 70 * s)} ${r1(waterline - 290 * s)}H${r1(m + 70 * s)}Q${r1(m + 96 * s)} ${r1(waterline - 250 * s)} ${r1(m + 62 * s)} ${r1(waterline - 206 * s)}H${r1(m - 62 * s)}Q${r1(m - 30 * s)} ${r1(waterline - 250 * s)} ${r1(m - 70 * s)} ${r1(waterline - 290 * s)}ZM${r1(m - 58 * s)} ${r1(waterline - 200 * s)}H${r1(m + 58 * s)}Q${r1(m + 84 * s)} ${r1(waterline - 160 * s)} ${r1(m + 50 * s)} ${r1(waterline - 120 * s)}H${r1(m - 50 * s)}Q${r1(m - 22 * s)} ${r1(waterline - 160 * s)} ${r1(m - 58 * s)} ${r1(waterline - 200 * s)}Z`).join('');
  return g(
    {},
    path(hull, TAR, { stroke: SHADOW, 'stroke-width': 2 }),
    line(seg(x - 160 * s, waterline - 22 * s, x + 176 * s, waterline - 28 * s), BRASS, 3 * s, { opacity: 0.8 }),
    line(spars + yards, TIMBER_D, 6 * s),
    path(canvas, SAIL, { stroke: '#9b927a', 'stroke-width': 1.5 })
  );
}

/** A dashed brace ring: the art's sign of a held thing (the view draws the effect glyph). */
export const brace = (cx: number, cy: number, rx: number, ry: number): SVGElement =>
  ellipse(cx, cy, rx, ry, 'none', { stroke: RIM, 'stroke-width': 4, 'stroke-dasharray': '30 16', class: 'advb-brace' });

// ---------------------------------------------------------------------------------------------------------
// Quay (hub)

function quay(state: St): SVGGElement {
  const hl = S.quay.hill;
  const bd = S.quay.board;
  const ms = S.quay.master;
  const yp = S.quay['yard-path'];
  const lp = S.quay['lock-path'];
  const wp = S.quay['wall-path'];
  const brigOut = (state.time?.stages['lock'] ?? 0) > 0;
  const lent = state.items.includes('spyglass');
  // The circle on the hill: every stone standing (the one raised in the Bronze Age a little paler).
  const ccx = hl.x + 250;
  const cby = hl.y + 120;
  const stones = range(9)
    .map((i) => {
      const a = (i / 9) * Math.PI * 2 + 0.4;
      const x = ccx + Math.cos(a) * 70;
      const y = cby + Math.sin(a) * 12;
      return box(x - 4, y - 16, 8, 16);
    })
    .join('');
  const mx = ms.x + ms.w / 2;
  const mb = ms.y + ms.h - 20;
  return g(
    { class: 'advb-quay' },
    sky('advb-y', 420),
    // The hill with the circle on its crest.
    path(`M0 ${hl.y + 260}Q${hl.x + 120} ${hl.y + 120} ${ccx} ${hl.y + 110}Q${hl.x + 420} ${hl.y + 120} 760 ${hl.y + 300}V460H0Z`, '#7f9267'),
    path(stones, STONE_D),
    path(box(ccx + Math.cos(0.4 + (2 / 9) * Math.PI * 2) * 70 - 4, cby + Math.sin(0.4 + (2 / 9) * Math.PI * 2) * 12 - 16, 8, 16), STONE_L, { class: 'advb-quay-new-stone' }),
    line(`M${hl.x + 120} ${hl.y + 170}Q${ccx} ${hl.y + 140} ${hl.x + 380} ${hl.y + 170}`, RIM, 2.5, { opacity: 0.8 }),
    // Warehouses and the town behind the quay.
    warehouses(120, 470, 6, 150, 150, 3),
    // The harbour wall with the signal gun, the bar and its fog far out.
    path(`M${wp.x - 80} 470L${wp.x + 40} ${wp.y + 120}H1600V470Z`, STONE_D),
    masonry(wp.x + 40, wp.y + 120, 1600 - wp.x - 40, 470 - wp.y - 120, 5),
    line(seg(wp.x + 170, wp.y + 110, wp.x + 230, wp.y + 96), BRASS, 10),
    ellipse(1450, wp.y + 40, 150, 34, FOG, { opacity: 0.85 }),
    line(seg(wp.x + 10, wp.y + 230, wp.x + 120, wp.y + 130), RIM, 2.5, { opacity: 0.8, 'stroke-dasharray': '18 12' }),
    // The basin: water, the brig (until she is through the lock), the lock gates and the dry outer harbour.
    rect(0, 470, 1600, 130, WATER),
    line(range(10).map((i) => seg(60 + i * 150, 520 + (i % 3) * 20, 120 + i * 150, 520 + (i % 3) * 20)).join(''), '#a9c0bb', 2, { opacity: 0.6 }),
    brigOut ? g({}) : g({ class: 'advb-quay-brig' }, brig(820, 520, 0.7, 'furled')),
    path(`M${lp.x} 470H1600V600H${lp.x}Z`, brigOut ? WATER_D : MUD, { class: 'advb-quay-outer', 'data-high': brigOut ? 1 : 0 }),
    brigOut ? g({ class: 'advb-quay-brig-out' }, brig(1460, 530, 0.4, 'loose')) : g({}),
    line(seg(lp.x, 470, lp.x + 30, 600) + seg(lp.x + 60, 470, lp.x + 30, 600), TAR, 12),
    line(seg(lp.x - 10, 620, lp.x + lp.w - 30, 620), RIM, 2.5, { opacity: 0.8 }),
    // The quay itself, with casks, a bollard and coiled rope.
    masonry(0, 600, 1600, 300, 7, '#a39d90'),
    line('M0 600H1600', STONE_L, 4),
    path(ell(330, 700, 34, 40) + ell(400, 704, 34, 40) + ell(365, 650, 34, 40) + ell(1450, 740, 40, 46), TIMBER, { stroke: SHADOW, 'stroke-width': 2 }),
    line(range(4).map((i) => seg(296 + (i % 2) * 70, 690 + (i > 1 ? -50 : 0), 364 + (i % 2) * 70, 690 + (i > 1 ? -50 : 0))).join(''), TAR, 4),
    path(ell(1250, 650, 24, 10) + box(1232, 610, 36, 40), TAR),
    path(ell(1110, 680, 50, 16), 'none', { stroke: ROPE, 'stroke-width': 8 }),
    // The lock-keeper's board on its post.
    line(seg(bd.x + bd.w / 2, bd.y + bd.h, bd.x + bd.w / 2, bd.y + 120), TIMBER_D, 12),
    rect(bd.x + 20, bd.y + 20, bd.w - 40, 120, '#d8ccad', { stroke: TIMBER_D, 'stroke-width': 5 }),
    line(range(4).map((i) => seg(bd.x + 40, bd.y + 46 + i * 24, bd.x + bd.w - 40 - (i % 2) * 40, bd.y + 46 + i * 24)).join(''), TAR, 3),
    line(seg(bd.x + 20, bd.y + 20, bd.x + bd.w - 20, bd.y + 20), RIM, 2.5),
    // The harbour master: coat, hat, ledger; the spyglass at her belt unless it is lent out.
    ellipse(mx, mb + 6, 70, 12, SHADOW, { opacity: 0.35 }),
    path(`M${mx - 56} ${mb}Q${mx - 50} ${mb - 160} ${mx - 28} ${mb - 220}H${mx + 28}Q${mx + 50} ${mb - 160} ${mx + 56} ${mb}Z`, '#3f4a5a', { stroke: SHADOW, 'stroke-width': 2 }),
    ellipse(mx, mb - 246, 22, 26, '#d2a888', { stroke: SHADOW, 'stroke-width': 2 }),
    path(`M${mx - 44} ${mb - 262}H${mx + 44}L${mx + 24} ${mb - 272}Q${mx} ${mb - 300} ${mx - 24} ${mb - 272}Z`, TAR),
    rect(mx + 22, mb - 180, 46, 60, '#6b3b2a', { stroke: SHADOW, 'stroke-width': 2 }),
    lent ? g({}) : line(seg(mx - 50, mb - 120, mx - 10, mb - 100), BRASS, 10, { class: 'advb-spyglass' }),
    line(`M${mx - 28} ${mb - 220}H${mx + 28}`, RIM, 2.5),
    // The ways off the quay: to the crane yard (a crate high on a hook), to the lock.
    line(seg(yp.x + 60, yp.y + yp.h, yp.x + 120, yp.y - 300) + seg(yp.x + 120, yp.y - 300, yp.x + 240, yp.y - 200), TIMBER_D, 10),
    rect(yp.x + 216, yp.y - 190, 50, 40, TIMBER, { stroke: SHADOW, 'stroke-width': 2 }),
    line(seg(yp.x + 20, yp.y + yp.h - 20, yp.x + 220, yp.y + 40), RIM, 2.5, { opacity: 0.8, 'stroke-dasharray': '18 12' }),
    path(figure(560, 640, 0.8) + figure(1360, 640, 0.8), '#2f2a26')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Crane yard (room): the crate on the hook, falling or on the quay; the second crane's arm; the cask

const CRATE_AT: Readonly<Record<string, number>> = { hook: 250, falling: 520, ground: 760 };
/** The far end of the second crane's arm per state (it turns about its mast at 880, 210). */
const ARM_AT: Readonly<Record<string, readonly [number, number]>> = { away: [340, 120], swinging: [700, 330], across: [1260, 236] };

function yard(state: St): SVGGElement {
  const crate = objectState(state, YARD, 'crate');
  const arm = objectState(state, YARD, 'arm');
  const cask = objectState(state, YARD, 'cask');
  const held = effectOf(state, YARD, 'arm') === 'hold';
  const ht = S.yard.hatch;
  const ck = S.yard.cask;
  const cx = 1160;
  const cy = pick(CRATE_AT, crate, 250);
  const [ax, ay] = pick(ARM_AT, arm, [340, 120]);
  const crateBox = (y: number): SVGGElement =>
    g(
      {},
      rect(cx - 90, y - 60, 180, 120, TIMBER, { stroke: SHADOW, 'stroke-width': 3 }),
      line(seg(cx - 90, y - 20, cx + 90, y - 20) + seg(cx - 90, y + 20, cx + 90, y + 20) + seg(cx - 90, y - 60, cx + 90, y + 60), TIMBER_D, 3)
    );
  const caskShape = (x: number, y: number, s: number): SVGGElement =>
    g({}, ellipse(x, y, 44 * s, 54 * s, '#8a6238', { stroke: SHADOW, 'stroke-width': 3 }), line(seg(x - 44 * s, y - 22 * s, x + 44 * s, y - 22 * s) + seg(x - 44 * s, y + 22 * s, x + 44 * s, y + 22 * s), TAR, 5 * s));
  return g(
    { class: 'advb-yard' },
    sky('advb-d', 420),
    warehouses(-20, 560, 5, 190, 220, 9),
    // The brig's dark side rising out of the basin, with the open hatch high up.
    path(`M${ht.x - 40} 560V${ht.y + 40}Q${ht.x + 200} ${ht.y - 10} 1600 ${ht.y + 20}V560Z`, TAR),
    rect(ht.x - 60, 540, 1600 - ht.x + 60, 40, WATER),
    line(seg(ht.x - 40, ht.y + 90, 1600, ht.y + 80) + seg(ht.x - 40, ht.y + 160, 1600, ht.y + 150), BRASS, 3, { opacity: 0.6 }),
    rect(ht.x + 70, ht.y + 40, 180, 110, '#14110e', { stroke: TIMBER_D, 'stroke-width': 6 }),
    path(figure(ht.x + 120, ht.y + 150, 0.9) + figure(ht.x + 200, ht.y + 150, 0.9), '#3a2f26'),
    line(seg(ht.x + 70, ht.y + 40, ht.x + 250, ht.y + 40), RIM, 2.5),
    // The cobbled yard.
    path(`M0 560H${ht.x - 60}L${ht.x - 60} 580H1600V900H0Z`, '#8c8577'),
    line(range(9).map((i) => seg(0, 600 + i * 34, 1600, 600 + i * 34)).join('') + range(36).map((i) => seg(i * 44 + (i % 2) * 20, 580, i * 44 + (i % 2) * 20 - 30, 900)).join(''), STONE_D, 2, { opacity: 0.5 }),
    line(`M${ht.x - 60} 580H1600`, STONE_L, 4),
    // The treadwheel crane: wheel, post and jib reaching over to the hook at the hatch.
    ellipse(170, 520, 120, 120, 'none', { stroke: TIMBER_D, 'stroke-width': 14 }),
    line(range(6).map((i) => seg(170, 520, 170 + Math.cos(i * 0.52) * 116, 520 + Math.sin(i * 0.52) * 116) + seg(170, 520, 170 - Math.cos(i * 0.52) * 116, 520 - Math.sin(i * 0.52) * 116)).join(''), TIMBER, 4),
    line(seg(300, 640, 330, 120) + seg(330, 120, cx, 150), TIMBER_D, 16),
    line(seg(cx, 150, cx, crate === 'hook' ? cy - 70 : 200), ROPE, 4),
    path(`M${cx - 10} 200q-12 16 0 26q14 6 16 -10`, 'none', { stroke: '#2b2b2b', 'stroke-width': 6 }),
    // The second crane: its mast and the arm turned where its state puts it; a held arm gets a brace ring.
    line(seg(880, 560, 880, 210), TIMBER_D, 18),
    g(
      { class: 'advb-arm', 'data-state': arm },
      line(seg(880, 210, ax, ay), TIMBER, 14),
      line(seg(880, 196, ax, ay - 10), TIMBER_D, 4),
      line(seg(ax, ay, ax, ay + 60), ROPE, 3),
      held ? brace((880 + ax) / 2, (210 + ay) / 2, Math.abs(ax - 880) / 2 + 60, 70) : g({})
    ),
    // The crate where its state puts it (with the cask riding in it once loaded).
    g(
      { class: 'advb-crate', 'data-state': crate },
      crate === 'ground' ? ellipse(cx, 830, 120, 14, SHADOW, { opacity: 0.4 }) : g({}),
      crate === 'falling' ? line(seg(cx - 120, cy - 120, cx - 120, cy - 40) + seg(cx + 120, cy - 130, cx + 120, cy - 50), '#eef0ea', 3, { opacity: 0.8 }) : g({}),
      crateBox(cy),
      cask === 'crate' ? g({ class: 'advb-cask', 'data-state': cask }, caskShape(cx, cy - 50, 0.8)) : g({})
    ),
    // The cask on the cobbles, or (once aboard) a glimpse of it in the hatch.
    cask === 'quay' ? g({ class: 'advb-cask', 'data-state': cask }, ellipse(ck.x + ck.w / 2, ck.y + 170, 60, 10, SHADOW, { opacity: 0.4 }), caskShape(ck.x + ck.w / 2, ck.y + 110, 1), line(seg(ck.x + 60, ck.y + 40, ck.x + ck.w - 60, ck.y + 40), RIM, 2.5)) : g({}),
    cask === 'aboard' ? g({ class: 'advb-cask', 'data-state': cask }, caskShape(ht.x + 160, ht.y + 110, 0.6)) : g({}),
    // The way back to the quay.
    line('M40 860L160 700', RIM, 2.5, { opacity: 0.85, 'stroke-dasharray': '18 12' })
  );
}

// ---------------------------------------------------------------------------------------------------------
// Lock (room): the tide outside against its gauge, the gates, the brig along the lock

/** The outside water's surface per tide state (the basin stands at 470). */
const TIDE_AT: Readonly<Record<string, number>> = { low: 700, flooding: 630, rising: 550, level: 470, high: 400 };
const BRIG_AT: Readonly<Record<string, number>> = { basin: 470, 'in-gate': 820, through: 1060, out: 1360 };

function lock(state: St): SVGGElement {
  const tide = objectState(state, LOCK, 'tide');
  const gate = objectState(state, LOCK, 'gate');
  const bg = objectState(state, LOCK, 'brig');
  const level = pick(TIDE_AT, tide, 700);
  const bx = pick(BRIG_AT, bg, 470);
  const gt = S.lock.gate;
  const cp = S.lock.capstan;
  const gx = gt.x + gt.w / 2;
  const open = gate === 'open';
  // Gauge rungs on the outer lock wall, so the height reads as a position.
  const rungs = range(9).map((i) => seg(1500, 380 + i * 40, 1560, 380 + i * 40)).join('');
  // The gates: a planked wall across the gap while shut (its mitre seam in the middle), or two leaves swung back
  // against the walls with level water between them.
  const shutD = box(gt.x, 300, gt.w, 500);
  const planks = range(11).map((i) => seg(gt.x, 330 + i * 44, gt.x + gt.w, 330 + i * 44)).join('') + seg(gx, 300, gx, 800);
  const leavesD = box(gt.x - 34, 300, 30, 500) + box(gt.x + gt.w + 4, 300, 30, 500);
  return g(
    { class: 'advb-lock' },
    sky('advb-k', 380),
    warehouses(0, 380, 4, 200, 120, 13),
    // The lock walls and chamber; inside the basin's water stands at 470.
    masonry(0, 380, 1600, 520, 17, STONE_D),
    rect(0, 470, gt.x, 330, WATER),
    // Outside: mud, and the tide at its height.
    rect(gt.x + gt.w, 380, 1600 - gt.x - gt.w, 420, MUD),
    path(range(10).map((i) => ell(1150 + hash(i, 61) * 400, 640 + hash(i, 62) * 140, 20, 6)).join(''), '#4f6b3a', { opacity: 0.8 }),
    g({ class: 'advb-tide', 'data-state': tide }, rect(gt.x + gt.w, level, 1600 - gt.x - gt.w, 800 - level, WATER_D, { opacity: 0.95 }), line(seg(gt.x + gt.w, level, 1600, level), '#b8ccc6', 3)),
    line(rungs, STONE_L, 4),
    line('M0 800H1600', SHADOW, 4),
    masonry(0, 800, 1600, 100, 19, STONE),
    // The gates (see above), then the brig in front of them.
    g(
      { class: 'advb-gate', 'data-state': gate },
      open ? rect(gt.x, 470, gt.w, 330, WATER) : g({}),
      path(open ? leavesD : shutD, TAR, { stroke: SHADOW, 'stroke-width': 3 }),
      open ? g({}) : line(planks, TIMBER, 3, { opacity: 0.7 })
    ),
    // The brig along the lock, her lines to the capstan.
    g({ class: 'advb-brig', 'data-state': bg }, brig(bx, bg === 'out' ? Math.min(level, 470) : 470, 0.8, bg === 'out' ? 'loose' : 'furled')),
    bg === 'out' ? g({}) : line(`M${cp.x + 140} ${cp.y + 60}Q${(cp.x + bx) / 2} ${cp.y - 40} ${bx - 130} 440`, ROPE, 4),
    line(seg(gt.x - 10, 250, gt.x + gt.w + 10, 250), RIM, 2.5),
    // The capstan with its bars, the keeper and the crew.
    ellipse(cp.x + 140, cp.y + 110, 70, 26, TIMBER_D),
    rect(cp.x + 104, cp.y + 30, 72, 80, TIMBER, { stroke: SHADOW, 'stroke-width': 3 }),
    line(seg(cp.x + 20, cp.y + 50, cp.x + 260, cp.y + 70) + seg(cp.x + 60, cp.y + 90, cp.x + 220, cp.y + 30), TIMBER_D, 8),
    path(figure(cp.x + 30, cp.y + 150, 1) + figure(cp.x + 250, cp.y + 150, 1) + figure(cp.x + 140, cp.y + 175, 1.05), '#2f2a26'),
    line(seg(cp.x + 40, cp.y + 20, cp.x + 240, cp.y + 20), RIM, 2.5),
    line('M40 860L150 720', RIM, 2.5, { opacity: 0.85, 'stroke-dasharray': '18 12' })
  );
}

// ---------------------------------------------------------------------------------------------------------
// Harbour wall (room): the fuse's length, the fog on the bar, the brig waiting, sailing or back at anchor

/** Where the burning end of the fuse is (it runs along the parapet to the gun's breech at 800). */
const FUSE_AT: Readonly<Record<string, number>> = { long: 540, short: 740, fired: 800 };
/** The fog bank: how many puffs remain, and how opaque. */
const FOG_AT: Readonly<Record<string, readonly [number, number]>> = { thick: [9, 0.95], thinning: [7, 0.75], clearing: [4, 0.6], clear: [0, 0] };
/** The brig: x, waterline, scale and sails (out past the bar she is further away, so smaller and higher). */
const SHIP_AT: Readonly<Record<string, readonly [number, number, number, 'furled' | 'loose' | 'set']>> = {
  waiting: [380, 520, 0.55, 'loose'],
  sailing: [1420, 452, 0.32, 'set'],
  back: [240, 520, 0.5, 'furled']
};

function wall(state: St): SVGGElement {
  // Once solved (the chapter's end), the wall shows the outcome: the gun fired, the bar clear, the brig under sail.
  const done = (state.time?.stages['wall'] ?? 0) > 0;
  const fuse = done ? 'fired' : objectState(state, WALL, 'fuse');
  const fog = done ? 'clear' : objectState(state, WALL, 'fog');
  const ship = done ? 'sailing' : objectState(state, WALL, 'ship');
  const held = effectOf(state, WALL, 'fuse') === 'hold';
  const end = pick(FUSE_AT, fuse, 540);
  const [puffs, opacity] = pick(FOG_AT, fog, [9, 0.95]);
  const [sx, sy, ss, sails] = pick(SHIP_AT, ship, [380, 520, 0.55, 'loose']);
  const br = S.wall.bar;
  const gn = S.wall.gun;
  const fogD = range(puffs)
    .map((i) => ell(br.x + 30 + ((i * 53) % 420) + hash(i, 71) * 30, br.y + 240 + ((i * 37) % 150), 90 + hash(i, 72) * 40, 46 + hash(i, 73) * 20))
    .join('');
  // The channel marks on the bar: two striped posts with a cross on top (shape, not colour, says what they are).
  const posts = [br.x + 140, br.x + 320];
  const marks = posts.map((x) => box(x - 8, 360, 16, 140)).join('');
  const stripes = posts.map((x) => range(3).map((k) => seg(x - 8, 380 + k * 40, x + 8, 400 + k * 40)).join('') + seg(x - 22, 346, x + 22, 374) + seg(x + 22, 346, x - 22, 374)).join('');
  return g(
    { class: 'advb-wall' },
    sky('advb-w', 420),
    // The open sea and the outer harbour below the wall.
    rect(0, 420, 1600, 300, WATER),
    line(range(14).map((i) => seg(40 + i * 115, 460 + (i % 4) * 50, 100 + i * 115, 460 + (i % 4) * 50)).join(''), '#a9c0bb', 2, { opacity: 0.6 }),
    path(`M${br.x - 40} 470Q${br.x + 200} 430 1600 460V520Q${br.x + 200} 500 ${br.x - 40} 520Z`, '#b9a77d'),
    path(marks, '#f2efe6', { stroke: SHADOW, 'stroke-width': 2 }),
    line(stripes, TAR, 6),
    // The brig where her state puts her.
    g({ class: 'advb-ship', 'data-state': ship }, brig(sx, sy, ss, sails)),
    // The fog bank over the bar (the art's opacity follows its state; puffs count it too).
    g({ class: 'advb-fog', 'data-state': fog }, puffs > 0 ? path(fogD, FOG, { opacity }) : g({})),
    // The parapet: the gun on its carriage, the fuse along the stones to its breech.
    masonry(0, 540, 1600, 360, 23),
    line('M0 540H1600', STONE_L, 5),
    ellipse(gn.x + 120, gn.y + 170, 70, 24, SHADOW, { opacity: 0.4 }),
    rect(gn.x + 40, gn.y + 110, 170, 60, TIMBER, { stroke: SHADOW, 'stroke-width': 3 }),
    path(ell(gn.x + 70, gn.y + 172, 26, 26) + ell(gn.x + 180, gn.y + 172, 26, 26), TIMBER_D),
    path(`M${gn.x + 60} ${gn.y + 120}L${gn.x + 300} ${gn.y + 80}L${gn.x + 304} ${gn.y + 112}L${gn.x + 60} ${gn.y + 150}Z`, BRASS, { stroke: SHADOW, 'stroke-width': 3 }),
    fuse === 'fired' ? path(ell(gn.x + 340, gn.y + 90, 46, 30) + ell(gn.x + 390, gn.y + 70, 36, 24), '#dcdcd4', { opacity: 0.85, class: 'advb-smoke' }) : g({}),
    g(
      { class: 'advb-fuse', 'data-state': fuse },
      fuse === 'fired' ? g({}) : line(`M${end} 640Q${(end + 800) / 2} 660 800 ${gn.y + 150}`, ROPE, 5),
      fuse === 'fired' ? g({}) : ellipse(end, 640, 12, 12, '#f2a33a', { stroke: '#7a2f12', 'stroke-width': 3 }),
      held ? brace(end, 640, 60, 40) : g({})
    ),
    line(seg(500, 700, 960, 700), RIM, 2.5, { opacity: 0.7 }),
    // The gunner, standing well back.
    path(figure(1250, 540, 1.1), '#2f2a26'),
    line('M40 860L150 720', RIM, 2.5, { opacity: 0.85, 'stroke-dasharray': '18 12' })
  );
}

export const HARBOUR_ART: Readonly<Record<string, (state: St) => SVGGElement>> = { quay, yard, lock, wall };
