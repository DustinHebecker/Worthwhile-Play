import type { AdventureState } from '@wp/adventure-engine';
import {
  BRASS,
  BRASS_DARK,
  BRASS_LIT,
  CANAL,
  CARRIED_GLOW,
  COLD_LIGHT,
  COLD_POOL,
  DARK_WOOD,
  ECHO,
  FOAM,
  IRON,
  IRON_LIT,
  LAKE_GLINT,
  MIST_AURA,
  MIST_FILL,
  PAPER,
  RIM,
  SHADOW,
  VIGNETTE,
  WALL_JOINT,
  WALL_LIT,
  WIN_GLOW,
  backHouse,
  barrel,
  birds,
  boards,
  box,
  chainLinks,
  clip,
  cloud,
  cogD,
  creature,
  defs,
  drips,
  ell,
  ellipse,
  flagstones,
  g,
  grain,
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
  ripples,
  seg,
  smoke,
  stoneWall,
  tiles,
  townArms,
  towers,
  tufts,
  windowPane
} from './art';
import { LATE_SHAPES } from './late';

/*
 * Chapters 12–13 of Adventure A: the decision at the great sluice in the core of the dam, and the homecoming to
 * the village square at dawn. Same paper-diorama style as `art.ts`: layered flat shapes, batched texture lines,
 * the warm rim light (RIM) only on things that can be used. Everything is drawn inside functions: this module and
 * `art.ts` import each other, so nothing from `./art` may be read while the modules load.
 */

/** A compass rose: four long points, four short ones, and a ring (the Surveyors' Guild's sign). */
function compassRose(cx: number, cy: number, r: number): { points: string; ring: string } {
  let points = '';
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const len = i % 2 ? r * 0.58 : r;
    const side = i % 2 ? r * 0.14 : r * 0.2;
    const tip = [cx + len * Math.cos(a), cy + len * Math.sin(a)] as const;
    const l = [cx + side * Math.cos(a - Math.PI / 4), cy + side * Math.sin(a - Math.PI / 4)] as const;
    const rr = [cx + side * Math.cos(a + Math.PI / 4), cy + side * Math.sin(a + Math.PI / 4)] as const;
    points += `M${r1(l[0])} ${r1(l[1])}L${r1(tip[0])} ${r1(tip[1])}L${r1(rr[0])} ${r1(rr[1])}L${r1(cx)} ${r1(cy)}Z`;
  }
  return { points, ring: ell(cx, cy, r * 0.72, r * 0.72) };
}

/** A thick ribbon along a centre line of [x, y, width] points (a road): one closed outline. */
function ribbon(pts: readonly (readonly [number, number, number])[]): string {
  const left: string[] = [];
  const right: string[] = [];
  pts.forEach(([x, y, w], i) => {
    const [px, py] = pts[Math.max(0, i - 1)] ?? [x, y];
    const [nx, ny] = pts[Math.min(pts.length - 1, i + 1)] ?? [x, y];
    const dx = nx - px;
    const dy = ny - py;
    const len = Math.hypot(dx, dy) || 1;
    const ox = (-dy / len) * (w / 2);
    const oy = (dx / len) * (w / 2);
    left.push(`${r1(x + ox)} ${r1(y + oy)}`);
    right.unshift(`${r1(x - ox)} ${r1(y - oy)}`);
  });
  return `M${left.join('L')}L${right.join('L')}Z`;
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 12: the core of the dam

const RIVET = '#4b525c';
const GATE_IRON = '#2b3138';
const GATE_PLATE = '#363d46';
const SHAFT_STONE = '#3a3f48';
const MIST_LINE = '#eef4f7';
const MIST_DETAIL = '#7f93a3';
const MIST_FACE = '#4f6272';

/**
 * One of the two great wheels by the sluice: a big iron hand wheel on a geared stand, its drive shaft rising to
 * the line shaft under the roof. The brass plate above shows what it does by shape — the gate let down and the
 * water standing high (close), or the gate held up with the water running under it (open). Until Venn has
 * spoken they stand in the dark: bare silhouettes without plate, light or rim.
 */
function greatWheel(cx: number, kind: 'close' | 'open', lit: boolean, seed: number): SVGGElement {
  const cy = 526;
  const r = 108;
  const base = 712;
  const polar = (a: number, rr: number): readonly [number, number] => [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
  const n = kind === 'close' ? 6 : 8;
  const spokes = range(n)
    .map((i) => {
      const a = (i * 2 * Math.PI) / n + (kind === 'close' ? 0.2 : 0.05);
      return seg(...polar(a, 24), ...polar(a, r - 8));
    })
    .join('');
  const knobs = range(10).map((i) => ell(...polar((i * Math.PI) / 5 + 0.1, r + 18), 8, 8)).join('');
  const stems = range(10)
    .map((i) => {
      const a = (i * Math.PI) / 5 + 0.1;
      return seg(...polar(a, r), ...polar(a, r + 16));
    })
    .join('');
  // The stand: a cast frame on a stone plinth; a bevel box above the wheel turns the drive shaft.
  const stand = `M${cx - 70} ${base - 60}L${cx - 22} ${cy + 20}H${cx + 22}L${cx + 70} ${base - 60}Z`;
  const plinth = box(cx - 96, base - 62, 192, 62);
  const shaft = box(cx - 9, -10, 18, cy - 120 + 10);
  const bevel = box(cx - 34, cy - 156, 68, 40);
  const collars = box(cx - 15, 140, 30, 12) + box(cx - 15, 40, 30, 12);
  if (!lit) {
    return g(
      {},
      ellipse(cx, base + 4, 120, 10, SHADOW, { opacity: 0.5 }),
      path(shaft + bevel + collars + plinth + stand, '#16191d'),
      line(stems + ell(cx, cy, r, r), '#191c21', 14),
      line(spokes, '#191c21', 10),
      path(knobs + ell(cx, cy, 26, 26), '#16191d'),
      line(`M${cx - 96} ${base - 61}h192`, '#2a2f36', 1.5, { opacity: 0.6 })
    );
  }
  const plateY = 304;
  const pw = 150;
  const px = cx - pw / 2;
  // Plate signs: a slot with the gate in it, the water level, an arrow.
  const slot = `M${px + 22} ${plateY + 12}V${plateY + 62}M${px + 70} ${plateY + 12}V${plateY + 62}M${px + 18} ${plateY + 62}H${px + 74}`;
  const gateSign = kind === 'close' ? box(px + 27, plateY + 32, 38, 30) : box(px + 27, plateY + 12, 38, 24);
  const water =
    kind === 'close'
      ? `M${px + 4} ${plateY + 22}q5 -5 10 0M${px + 4} ${plateY + 32}q5 -5 10 0M${px + 76} ${plateY + 56}h10`
      : `M${px + 4} ${plateY + 50}q5 -5 10 0M${px + 26} ${plateY + 52}q6 -6 12 0t12 0t12 0M${px + 76} ${plateY + 52}q5 -5 10 0`;
  const arrow =
    kind === 'close'
      ? `M${px + 114} ${plateY + 14}V${plateY + 58}M${px + 102} ${plateY + 44}L${px + 114} ${plateY + 58}L${px + 126} ${plateY + 44}`
      : `M${px + 114} ${plateY + 58}V${plateY + 14}M${px + 102} ${plateY + 28}L${px + 114} ${plateY + 14}L${px + 126} ${plateY + 28}`;
  const [ax, ay] = polar(3.55, r + 8);
  const [bx, by] = polar(5.25, r + 8);
  const rim = `M${r1(ax)} ${r1(ay)}A${r + 8} ${r + 8} 0 0 1 ${r1(bx)} ${r1(by)}`;
  return g(
    {},
    ellipse(cx, cy - 20, 230, 260, 'url(#adva-hc-catch)'),
    ellipse(cx, base + 4, 120, 10, SHADOW, { opacity: 0.5 }),
    // Drive shaft and bevel box.
    path(shaft, '#2a2f36'),
    line(`M${cx - 5} -10V${cy - 156}`, IRON_LIT, 1.5, { opacity: 0.5 }),
    path(collars + bevel, '#3a4048'),
    path(cogD(cx, cy - 136, 20, 9), '#2b3036', { stroke: '#15181c', 'stroke-width': 2 }),
    line(`M${cx - 34} ${cy - 155}h68M${cx - 15} 41h30M${cx - 15} 141h30`, IRON_LIT, 1.4, { opacity: 0.55 }),
    // Brass plate on two irons.
    line(seg(px + 12, plateY + 70, px + 12, base - 62) + seg(px + pw - 12, plateY + 70, px + pw - 12, base - 62), IRON, 6),
    rect(px, plateY, pw, 72, BRASS, { rx: 6, stroke: BRASS_DARK, 'stroke-width': 3 }),
    path(gateSign, '#3d372f'),
    line(slot + water + arrow, '#3d372f', 3.5),
    line(`M${px + 4} ${plateY + 4}h${pw - 8}`, BRASS_LIT, 1.5, { opacity: 0.8 }),
    // Stand and plinth.
    path(plinth, '#4c525c'),
    line(masonry(cx - 96, base - 60, 192, 60, 30, 48, seed), WALL_JOINT, 1.4),
    line(`M${cx - 96} ${base - 61}h192`, WALL_LIT, 1.4, { opacity: 0.5 }),
    path(stand, '#2f353d'),
    line(`M${cx - 66} ${base - 64}L${cx - 20} ${cy + 22}`, IRON_LIT, 1.2, { opacity: 0.4 }),
    // The wheel.
    line(stems, '#262b31', 6),
    path(knobs, '#3a4048', { stroke: '#16191d', 'stroke-width': 2 }),
    line(spokes, '#262b31', 11),
    line(ell(cx, cy, r, r), '#262b31', 17),
    line(ell(cx, cy, r - 11, r - 11), '#3e454f', 2),
    ellipse(cx, cy, 28, 28, '#3a4048', { stroke: '#16191d', 'stroke-width': 3 }),
    path(range(6).map((i) => `${i ? 'L' : 'M'}${r1(cx + 13 * Math.cos((i * Math.PI) / 3))} ${r1(cy + 13 * Math.sin((i * Math.PI) / 3))}`).join('') + 'Z', '#23272d'),
    line(rim + `M${px} ${plateY + 70}V${plateY + 6}q0 -6 6 -6h${pw - 12}`, RIM, 2.5, { opacity: 0.8 })
  );
}

/** The echo of Tobias Venn, seated on a stone block: a man of mist in a long surveyor's coat, a staff by his shoulder. */
function vennEcho(cx: number): SVGGElement {
  // Drawn around x = 0 and placed by the group's transform.
  const coat =
    'M-62 352Q-80 362 -80 400L-70 492Q-90 550 -100 620L-112 690Q-90 700 -70 692L-64 620Q-62 584 -56 560H56Q62 584 64 620L70 692Q90 700 112 690L100 620Q90 550 70 492L80 400Q80 362 62 352Q34 340 0 342Q-34 340 -62 352Z';
  const lapels = 'M-28 348L-10 420L0 470L10 420L28 348Q14 362 0 364Q-14 362 -28 348Z M-28 348L-48 380L-24 398Z M28 348L48 380L24 398Z';
  const legs = 'M-52 566L-48 650L-46 704H-18L-16 650L-10 566Z M52 566L48 650L46 704H18L16 650L10 566Z';
  const knees = ell(-31, 564, 27, 14) + ell(31, 564, 27, 14);
  const boots = ell(-34, 708, 22, 9) + ell(34, 708, 22, 9);
  const arms = 'M-64 366Q-84 420 -78 478Q-66 530 -28 548M64 366Q84 420 78 478Q66 530 28 548';
  const thighs = 'M-58 540Q-62 556 -56 572H-6Q-2 556 -4 540Z M58 540Q62 556 56 572H6Q2 556 4 540Z';
  const cuffs = ell(-38, 543, 17, 12) + ell(38, 543, 17, 12);
  const hands = ell(-14, 550, 16, 11) + ell(14, 553, 16, 11);
  const head = ell(0, 290, 25, 32);
  const hair = 'M-26 286Q-30 248 0 244Q30 248 26 286Q22 264 0 260Q-22 264 -26 286Z M-26 282Q-34 296 -28 308L-22 296Z M26 282Q34 296 28 308L22 296Z';
  const collar = 'M-24 318Q-28 342 -18 354H18Q28 342 24 318Q0 330 -24 318Z';
  const buttons = range(4).map((i) => ell(-12, 414 + i * 28, 3.2, 3.2) + ell(12, 414 + i * 28, 3.2, 3.2)).join('');
  const pockets = 'M-96 590h30l-1 10h-30Z M66 590h30l1 10h-30Z';
  const seams = 'M-56 404Q-64 500 -70 620M56 404Q64 500 70 620M0 470V560';
  const wisps = 'M-110 690q-14 18 -4 40M-60 700q8 22 -4 44M60 702q-8 20 6 40M108 692q16 16 6 40M-130 600q-26 -10 -30 -40M130 600q24 -14 26 -44';
  const rose = compassRose(40, 400, 15);
  const staff = 'M-142 712L-70 230';
  return g(
    { transform: `translate(${cx} 0)` },
    ellipse(0, 470, 200, 300, 'url(#adva-hc-aura)'),
    line(wisps, ECHO, 7, { opacity: 0.1 }),
    line(wisps, ECHO, 1.2, { opacity: 0.25 }),
    // The surveyor's staff leaning on his shoulder, a sighting compass on its head.
    line(staff, ECHO, 6, { opacity: 0.3 }),
    line(staff, MIST_LINE, 1.2, { opacity: 0.4, transform: 'translate(-2 0)' }),
    path(ell(-70, 222, 15, 6) + 'M-74 216h8v-10h-8Z', ECHO, { opacity: 0.45 }),
    line(ell(-70, 222, 15, 6) + seg(-84, 222, -56, 222), MIST_LINE, 1.1, { opacity: 0.5 }),
    path(coat, 'url(#adva-hc-mist)'),
    path(legs, '#a9bac6', { opacity: 0.5 }),
    path(boots, ECHO, { opacity: 0.38 }),
    path(thighs + knees, '#a9bac6', { opacity: 0.4 }),
    line(legs + boots + knees, MIST_LINE, 1.1, { opacity: 0.45 }),
    path(lapels, '#8a9eae', { opacity: 0.45 }),
    line(seams, MIST_DETAIL, 1.5, { opacity: 0.5 }),
    path(buttons, '#e6eef2', { opacity: 0.5 }),
    path(pockets, MIST_DETAIL, { opacity: 0.35 }),
    line(arms, '#9fb2c0', 28, { opacity: 0.42 }),
    line(arms, MIST_LINE, 1.2, { opacity: 0.45, transform: 'translate(0 -13)' }),
    line(arms, '#5d7182', 1.2, { opacity: 0.45, transform: 'translate(0 13)' }),
    path(cuffs, '#a9bac6', { opacity: 0.45 }),
    path(hands, ECHO, { opacity: 0.5 }),
    line('M-26 556q8 -6 16 0M10 558q8 -6 16 0', MIST_FACE, 1.2, { opacity: 0.5 }),
    // The compass-rose badge on his breast.
    path(rose.ring, ECHO, { opacity: 0.35 }),
    path(rose.points, '#f4f8fa', { opacity: 0.7 }),
    line(rose.ring, MIST_LINE, 1.2, { opacity: 0.6 }),
    // Collar, stock and head.
    path(collar, ECHO, { opacity: 0.42 }),
    path('M-10 334l10 18l10 -18q-10 6 -20 0Z', '#e6eef2', { opacity: 0.5 }),
    path(head, '#d8e4ea', { opacity: 0.45 }),
    path(hair, '#6f8496', { opacity: 0.7 }),
    line('M-20 262q8 -8 20 -10M-8 256q10 -6 22 -2M8 252q10 2 14 12', '#c8d7e0', 1, { opacity: 0.5 }),
    line('M-13 286q6 -4 12 0M3 286q6 -4 12 0M1 292l-3 11h5M-8 312q8 3 16 0M-15 275q6 -3 11 -1M5 274q6 -2 11 1', MIST_FACE, 1.6, { opacity: 0.7 }),
    line(coat + head, MIST_LINE, 1.3, { opacity: 0.5 }),
    line('M-18 246q-12 -22 -2 -44M16 244q14 -20 4 -46M-96 400q-26 -30 -18 -64M96 396q22 -30 14 -62', ECHO, 1.3, { opacity: 0.22 }),
    line('M-62 352Q-34 340 0 342Q34 340 62 352M-25 290a25 32 0 0 1 50 0', RIM, 1.8, { opacity: 0.6 })
  );
}

/** The charter on its stone: a sheet of vellum half unrolled, ruled with faint lines, the town's arms on a hanging seal. */
function charterOnStone(x: number, y: number): SVGGElement {
  const sheet = `M${x + 34} ${y + 10}L${x + 150} ${y + 4}L${x + 164} ${y + 30}L${x + 44} ${y + 38}Z`;
  const roll = `M${x + 22} ${y + 12}Q${x + 14} ${y + 26} ${x + 26} ${y + 40}L${x + 46} ${y + 38}Q${x + 32} ${y + 26} ${x + 38} ${y + 10}Z`;
  const rule = range(5)
    .map((i) => {
      const v = (i + 1) / 6;
      return seg(x + 46 + v * 8, y + 10 + v * 27, x + 148 + v * 14, y + 5 + v * 24);
    })
    .join('');
  const sx = x + 120;
  const sy = y + 72;
  const arms = townArms(sx, sy, 0.3);
  return g(
    {},
    path(sheet, 'url(#adva-hc-parch)'),
    line(rule, '#7a6a4c', 1.1, { opacity: 0.55 }),
    path(roll, '#c7b791'),
    line(`M${x + 26} ${y + 16}Q${x + 20} ${y + 26} ${x + 28} ${y + 38}`, '#8f7f60', 1.4),
    // Ribbon over the stone's edge and the wax seal.
    line(`M${x + 112} ${y + 34}Q${x + 114} ${y + 46} ${x + 118} ${y + 54}M${x + 124} ${y + 34}Q${x + 126} ${y + 46} ${x + 122} ${y + 54}`, '#6e2a2a', 4),
    ellipse(sx, sy, 22, 22, '#7d2a24', { stroke: '#4a1814', 'stroke-width': 3 }),
    path(arms.shield, '#a23a30', { stroke: '#4a1814', 'stroke-width': 1 }),
    path(arms.tower, '#4a1814', { 'fill-rule': 'evenodd' }),
    line(arms.waves, '#4a1814', 1.4),
    line(`M${sx - 18} ${sy - 8}a20 20 0 0 1 16 -12`, '#d98a70', 1.6, { opacity: 0.7 }),
    line(`M${x + 34} ${y + 10}L${x + 150} ${y + 4}L${x + 164} ${y + 30}`, RIM, 2.2, { opacity: 0.85 })
  );
}

export function heartCore(state: Readonly<AdventureState>): SVGGElement {
  const s = LATE_SHAPES['heart-core'];
  const heard = isSet(state, 'heard-venn');
  const charterHere = !has(state, 'charter');
  const floorY = 712;
  const slotL = 500;
  const slotR = 1100;
  const gateTop = 150;
  const gateFoot = 588;
  const kerb = 684;
  const ch = s.charter;
  const stoneTop = ch.y + 60;
  const v = s.venn;

  // The gate: riveted plates, a top girder, a middle stiffener, wet streaks and rust runs.
  const gx0 = slotL + 18;
  const gx1 = slotR - 18;
  const cols = 4;
  const rows = 5;
  const pw = (gx1 - gx0) / cols;
  const ph = (gateFoot - gateTop - 40) / rows;
  let plateJoints = '';
  let rivets = '';
  for (let c = 1; c < cols; c++) {
    const x = gx0 + c * pw;
    plateJoints += seg(x, gateTop + 40, x, gateFoot);
    for (let k = 0; k < 26; k++) rivets += ell(x + 7, gateTop + 48 + k * 15.6, 2.3, 2.3) + ell(x - 7, gateTop + 54 + k * 15.6, 2.3, 2.3);
  }
  for (let rr = 1; rr < rows; rr++) {
    const y = gateTop + 40 + rr * ph;
    plateJoints += seg(gx0, y, gx1, y);
    for (let k = 0; k < 34; k++) rivets += ell(gx0 + 12 + k * 16.6, y - 7, 2.2, 2.2);
  }
  const streaks = range(16)
    .map((i) => {
      const x = gx0 + 20 + hash(i, 9201) * (gx1 - gx0 - 40);
      const y0 = gateTop + 40 + hash(i, 9202) * 120;
      return seg(x, y0, x + (hash(i, 9203) - 0.5) * 6, y0 + 120 + hash(i, 9204) * 260);
    })
    .join('');
  const rust = range(10)
    .map((i) => box(gx0 + 30 + hash(i, 9205) * (gx1 - gx0 - 60), gateTop + 50 + hash(i, 9206) * 300, 4 + hash(i, 9207) * 8, 30 + hash(i, 9208) * 90))
    .join('');

  // The shaft of water falling from above onto the gate's girder, and the jets at its side seals.
  const fall = range(22)
    .map((i) => {
      const x = slotL + 30 + (i + hash(i, 9210)) * ((slotR - slotL - 60) / 22);
      return seg(x, -10, x + (hash(i, 9211) - 0.5) * 8, gateTop - 4);
    })
    .join('');
  const jets = [0.22, 0.48, 0.74]
    .map((t, i) => {
      const y = gateTop + 60 + t * (gateFoot - gateTop - 80);
      return `M${slotL + 4} ${r1(y)}q-30 ${r1(10 + i * 4)} -44 ${r1(60 + i * 10)}M${slotR - 4} ${r1(y + 10)}q30 ${r1(10 + i * 4)} 44 ${r1(60 + i * 10)}`;
    })
    .join('');
  // Under the gate the lake runs out into the basin: a hump of water, foam and spray.
  const gush = `M${gx0} ${gateFoot}H${gx1}Q${gx1 + 10} ${gateFoot + 40} ${slotR} ${kerb - 10}H${slotL}Q${gx0 - 10} ${gateFoot + 40} ${gx0} ${gateFoot}Z`;
  const foam = range(34)
    .map((i) => {
      const x = gx0 - 30 + hash(i, 9212) * (gx1 - gx0 + 60);
      const y = gateFoot + 14 + hash(i, 9213) * 76;
      const len = 30 + hash(i, 9214) * 60;
      return `M${r1(x)} ${r1(y)}q${r1(len / 2)} ${r1(-3 - hash(i, 9215) * 4)} ${r1(len)} 0`;
    })
    .join('');
  const spray = range(26)
    .map((i) => ell(gx0 + hash(i, 9216) * (gx1 - gx0), gateFoot - 4 - hash(i, 9217) * 26, 1.4 + hash(i, 9218) * 2, 1.4 + hash(i, 9218) * 2))
    .join('');
  const topSpray = range(20)
    .map((i) => ell(slotL + 30 + hash(i, 9230) * (slotR - slotL - 60), gateTop - 4 + hash(i, 9231) * 10, 8 + hash(i, 9232) * 16, 3 + hash(i, 9233) * 3))
    .join('');

  // The stone Venn sits on and the stone the charter lies on.
  const seat = box(v.x + 40, 616, v.w - 80, floorY + 6 - 616);
  const seatTop = `M${v.x + 32} 616L${v.x + 52} 598H${v.x + v.w - 52}L${v.x + v.w - 32} 616Z`;
  const chStone = box(ch.x + 8, stoneTop, ch.w - 16, floorY + 8 - stoneTop);
  const chTop = `M${ch.x} ${stoneTop}L${ch.x + 16} ${stoneTop - 42}H${ch.x + ch.w - 16}L${ch.x + ch.w} ${stoneTop}Z`;
  // A surveyor's chain coiled at the foot of his stone.
  const chain = chainLinks(v.x + 250, floorY + 12, v.x + 300, floorY + 30, v.x + 240, floorY + 34, 12);

  return g(
    { class: 'adva-heart-core' },
    defs(
      linear('adva-hc-wall', [[0, '#1b1e23'], [0.5, '#2a2e35'], [1, '#33373e']]),
      linear('adva-hc-dark', [[0, '#07090b', 0.85], [0.6, '#07090b', 0.35], [1, '#07090b', 0]]),
      linear('adva-hc-floor', [[0, '#2c3036'], [1, '#121417']]),
      linear('adva-hc-slot', [[0, '#0a0d10'], [1, '#151a1f']]),
      linear('adva-hc-gate', [[0, '#252b32'], [0.45, '#3a424c'], [1, '#262c33']], false),
      linear('adva-hc-fall', [[0, '#6fa3a8', 0.15], [0.6, '#b4dcd8', 0.42], [1, '#d9e8e6', 0.65]]),
      linear('adva-hc-basin', CANAL),
      linear('adva-hc-mist', MIST_FILL),
      radial('adva-hc-aura', MIST_AURA),
      radial('adva-hc-pool', COLD_POOL),
      radial('adva-hc-lamp', CARRIED_GLOW),
      radial('adva-hc-vignette', VIGNETTE),
      heard ? radial('adva-hc-catch', [[0, COLD_LIGHT, 0.2], [0.55, COLD_LIGHT, 0.07], [1, COLD_LIGHT, 0]]) : g({}),
      charterHere ? linear('adva-hc-parch', [[0, '#e6dab9'], [1, '#c9b98f']]) : g({})
    ),
    // The core: a tall shaft of dressed stone going up into the dark.
    rect(0, 0, 1600, 900, 'url(#adva-hc-wall)'),
    stoneWall(0, 0, 1600, floorY, 46, 124, 9220, SHAFT_STONE),
    rect(0, 0, 1600, 380, 'url(#adva-hc-dark)'),
    // The line shaft under the roof: from the gear head over the gate out to both wheels.
    path(box(-10, 44, 1620, 20) + box(-10, 70, 1620, 10), '#22272d'),
    line('M-10 45h1620M-10 71h1620', IRON_LIT, 1.3, { opacity: 0.4 }),
    path(range(9).map((i) => box(80 + i * 180, 30, 16, 60)).join(''), '#2b3036'),
    // The slot: deep piers, the dark behind the gate.
    rect(slotL, -10, slotR - slotL, kerb + 10, 'url(#adva-hc-slot)'),
    path(box(slotL - 70, -10, 70, floorY + 10) + box(slotR, -10, 70, floorY + 10), '#4a505a'),
    line(range(16).map((i) => seg(slotL - 70, 36 + i * 44, slotL, 36 + i * 44) + seg(slotR, 14 + i * 44, slotR + 70, 14 + i * 44)).join(''), WALL_JOINT, 1.6),
    line(`M${slotL - 69} -10V${floorY}M${slotR + 1} -10V${floorY}`, WALL_LIT, 1.5, { opacity: 0.45 }),
    path(box(slotL - 6, -10, 14, kerb + 10) + box(slotR - 8, -10, 14, kerb + 10), IRON),
    line(`M${slotL - 5} -10V${kerb}M${slotR - 7} -10V${kerb}`, IRON_LIT, 1.2, { opacity: 0.5 }),
    // The water falling down the shaft onto the gate.
    rect(slotL + 10, -10, slotR - slotL - 20, gateTop + 6, 'url(#adva-hc-fall)'),
    line(fall, LAKE_GLINT, 1.6, { opacity: 0.45 }),
    line(fall, '#0e1a1f', 3, { opacity: 0.35, transform: 'translate(7 0)' }),
    // The gear head and the two screw stems that hold the gate.
    path(box(gx0 + 70, 6, 24, gateTop - 6) + box(gx1 - 94, 6, 24, gateTop - 6), '#1f2429'),
    line(range(14).map((i) => seg(gx0 + 70, 14 + i * 10, gx0 + 94, 20 + i * 10) + seg(gx1 - 94, 14 + i * 10, gx1 - 70, 20 + i * 10)).join(''), '#4a525c', 1.6),
    path(box(gx0 + 40, 30, 84, 46) + box(gx1 - 124, 30, 84, 46), '#2f353d'),
    path(cogD(gx0 + 82, 52, 30, 11) + cogD(gx1 - 82, 52, 30, 11), '#262b31', { stroke: '#121417', 'stroke-width': 2 }),
    line(`M${gx0 + 40} 31h84M${gx1 - 124} 31h84`, IRON_LIT, 1.4, { opacity: 0.55 }),
    // The gate.
    rect(gx0, gateTop, gx1 - gx0, gateFoot - gateTop, 'url(#adva-hc-gate)'),
    rect(gx0 - 6, gateTop, gx1 - gx0 + 12, 40, GATE_IRON),
    line(`M${gx0 - 6} ${gateTop + 1}h${gx1 - gx0 + 12}`, IRON_LIT, 2, { opacity: 0.55 }),
    path(range(30).map((i) => ell(gx0 + 6 + i * 19.6, gateTop + 20, 3, 3)).join(''), RIVET),
    line(plateJoints, '#1a1e23', 3),
    line(plateJoints, '#56606b', 1, { opacity: 0.45, transform: 'translate(1.5 2)' }),
    path(rivets, RIVET),
    path(box(gx0 + pw * 2 - 14, gateTop + 40, 28, gateFoot - gateTop - 40), GATE_PLATE),
    line(`M${gx0 + pw * 2 - 13} ${gateTop + 40}V${gateFoot}`, IRON_LIT, 1.3, { opacity: 0.45 }),
    path(rust, '#6a3a1e', { opacity: 0.5 }),
    line(streaks, '#8fb3b8', 1.2, { opacity: 0.3 }),
    path(box(gx0 - 6, gateFoot - 16, gx1 - gx0 + 12, 16), GATE_IRON),
    // Spray at the gate's top and its side seals.
    path(topSpray, FOAM, { opacity: 0.45 }),
    line(jets, FOAM, 3, { opacity: 0.35 }),
    line(jets, LAKE_GLINT, 1, { opacity: 0.6 }),
    // The basin: the run under the gate, foam, the kerb.
    rect(slotL - 70, gateFoot, slotR - slotL + 140, kerb - gateFoot, 'url(#adva-hc-basin)'),
    path(gush, '#2d5a60', { opacity: 0.85 }),
    line(foam, FOAM, 3, { opacity: 0.45 }),
    path(range(12).map((i) => ell(gx0 + hash(i, 9219) * (gx1 - gx0), gateFoot + 8 + hash(i, 9220) * 10, 20 + hash(i, 9221) * 30, 5)).join(''), FOAM, { opacity: 0.55 }),
    path(spray, FOAM, { opacity: 0.6 }),
    line(ripples(slotL - 60, slotR + 60, gateFoot + 40, kerb - 6, 22, 9234), LAKE_GLINT, 1.3, { opacity: 0.45 }),
    ellipse(800, kerb - 40, 520, 200, 'url(#adva-hc-pool)'),
    rect(slotL - 90, kerb, slotR - slotL + 180, floorY - kerb, '#4f555e'),
    line(masonry(slotL - 90, kerb + 2, slotR - slotL + 180, floorY - kerb - 2, 28, 90, 9235), WALL_JOINT, 1.4),
    line(`M${slotL - 90} ${kerb + 1}h${slotR - slotL + 180}`, WALL_LIT, 1.6, { opacity: 0.55 }),
    // Floor.
    rect(0, floorY, 1600, 900 - floorY, 'url(#adva-hc-floor)'),
    rect(0, floorY, 1600, 5, '#121417'),
    line(flagstones(floorY + 5, 800, 380, 9236), '#121417', 2),
    line(flagstones(floorY + 5, 800, 380, 9236), '#6d727c', 1, { transform: 'translate(0 2)', opacity: 0.25 }),
    path(ell(560, 800, 120, 12) + ell(1060, 846, 160, 14) + ell(260, 860, 110, 10), '#3c5a60', { opacity: 0.35 }),
    line(ripples(440, 700, 790, 812, 4, 9237) + ripples(900, 1220, 834, 860, 5, 9238), LAKE_GLINT, 1.1, { opacity: 0.3 }),
    // A drain grating in the floor, the water from the basin talking under it.
    path(box(1250, 790, 190, 34), '#0b0d0f'),
    line(range(10).map((i) => seg(1262 + i * 18, 792, 1258 + i * 18, 822)).join(''), '#3c424b', 4),
    line('M1250 791h190', IRON_LIT, 1.4, { opacity: 0.45 }),
    // The wheels.
    greatWheel(s['close-wheel'].x + s['close-wheel'].w / 2, 'close', heard, 9240),
    greatWheel(s['open-wheel'].x + s['open-wheel'].w / 2, 'open', heard, 9260),
    // Venn's stone and Venn.
    ellipse(v.x + v.w / 2, floorY + 8, 140, 12, SHADOW, { opacity: 0.5 }),
    path(seat, '#454b53'),
    path(seatTop, '#575d66'),
    line(masonry(v.x + 40, 620, v.w - 80, floorY - 620, 32, 74, 9241), WALL_JOINT, 1.3),
    line(`M${v.x + 32} 616L${v.x + 52} 598H${v.x + v.w - 52}`, WALL_LIT, 1.4, { opacity: 0.4 }),
    line(chain, IRON, 2.6),
    line(chain, IRON_LIT, 0.9, { opacity: 0.5, transform: 'translate(-1 -1)' }),
    vennEcho(v.x + v.w / 2),
    // The charter's stone; the charter while it lies there, a clean patch in the grime once it is taken.
    ellipse(ch.x + ch.w / 2, floorY + 10, 110, 10, SHADOW, { opacity: 0.5 }),
    path(chStone, '#545a63'),
    path(chTop, '#666c76'),
    line(masonry(ch.x + 8, stoneTop + 4, ch.w - 16, floorY + 4 - stoneTop, 30, 64, 9242), WALL_JOINT, 1.3),
    line(`M${ch.x} ${stoneTop}L${ch.x + 16} ${stoneTop - 42}H${ch.x + ch.w - 16}`, WALL_LIT, 1.4, { opacity: 0.5 }),
    charterHere
      ? charterOnStone(ch.x + 2, stoneTop - 39)
      : path(`M${ch.x + 36} ${stoneTop - 29}L${ch.x + 152} ${stoneTop - 35}L${ch.x + 166} ${stoneTop - 9}L${ch.x + 46} ${stoneTop - 1}Z`, '#747b85', { opacity: 0.5 }),
    drips([[300, 270, 860], [1280, 250, 820], [700, 300, 880]], 9243),
    ellipse(800, 900, 760, 330, 'url(#adva-hc-lamp)'),
    rect(0, 0, 1600, 900, 'url(#adva-hc-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 13: the village at dawn

interface Dawn {
  sky: readonly (readonly [number, string, number?])[];
  cloudLit: string;
  cloud: string;
  far: string;
  near: string;
  water: string;
  sunlit: boolean;
}

/** The ferry keeper: an old woman in her oiled coat, hood thrown back, her lamp still lit. */
function keeperFigure(cx: number, foot: number): SVGGElement {
  const coat = `M${cx - 58} ${foot - 6}Q${cx - 54} ${foot - 140} ${cx - 50} ${foot - 230}Q${cx - 52} ${foot - 300} ${cx - 34} ${foot - 326}Q${cx} ${foot - 342} ${cx + 34} ${foot - 326}Q${cx + 52} ${foot - 300} ${cx + 50} ${foot - 230}Q${cx + 58} ${foot - 140} ${cx + 64} ${foot - 6}Q${cx} ${foot + 6} ${cx - 58} ${foot - 6}Z`;
  const hood = `M${cx - 40} ${foot - 318}Q${cx - 46} ${foot - 350} ${cx - 26} ${foot - 360}Q${cx} ${foot - 368} ${cx + 26} ${foot - 360}Q${cx + 46} ${foot - 350} ${cx + 40} ${foot - 318}Q${cx} ${foot - 330} ${cx - 40} ${foot - 318}Z`;
  const sheen = `M${cx - 30} ${foot - 300}Q${cx - 40} ${foot - 160} ${cx - 44} ${foot - 20}M${cx + 6} ${foot - 300}Q${cx + 8} ${foot - 160} ${cx + 10} ${foot - 14}M${cx + 34} ${foot - 290}Q${cx + 44} ${foot - 160} ${cx + 52} ${foot - 16}`;
  const arms = `M${cx - 40} ${foot - 300}Q${cx - 60} ${foot - 240} ${cx - 36} ${foot - 196}M${cx + 40} ${foot - 300}Q${cx + 66} ${foot - 250} ${cx + 70} ${foot - 196}`;
  const lx = cx + 76;
  const ly = foot - 170;
  return g(
    {},
    ellipse(cx + 4, foot + 2, 84, 9, SHADOW, { opacity: 0.4 }),
    path(ell(cx - 22, foot - 2, 16, 7) + ell(cx + 26, foot - 2, 16, 7), '#1a1c22'),
    path(coat, '#363c48'),
    line(sheen, '#5a6270', 2, { opacity: 0.7 }),
    line(`M${cx - 28} ${foot - 290}Q${cx - 34} ${foot - 160} ${cx - 36} ${foot - 20}M${cx + 20} ${foot - 296}Q${cx + 26} ${foot - 160} ${cx + 30} ${foot - 16}`, '#22262e', 3),
    line(`M${cx - 52} ${foot - 210}Q${cx} ${foot - 198} ${cx + 52} ${foot - 210}`, '#7a6650', 5),
    path(hood, '#2c313b'),
    line(arms, '#2c313b', 26),
    path(ell(cx - 34, foot - 192, 10, 9) + ell(cx + 70, foot - 194, 10, 9), '#9c8370'),
    // Her face: old, lined, grey hair drawn back into a knot.
    rect(cx - 9, foot - 350, 18, 18, '#8c7262'),
    ellipse(cx, foot - 378, 24, 29, '#a88a72'),
    path(`M${cx - 25} ${foot - 378}Q${cx - 26} ${foot - 410} ${cx} ${foot - 410}Q${cx + 26} ${foot - 410} ${cx + 25} ${foot - 378}Q${cx + 16} ${foot - 396} ${cx} ${foot - 396}Q${cx - 16} ${foot - 396} ${cx - 25} ${foot - 378}Z` + ell(cx - 4, foot - 412, 13, 10), '#b9b6b0'),
    line(`M${cx - 12} ${foot - 380}h7M${cx + 5} ${foot - 380}h7M${cx - 3} ${foot - 374}l-1 8h4M${cx - 8} ${foot - 360}q8 3 16 0M${cx - 16} ${foot - 372}l3 4M${cx + 16} ${foot - 372}l-3 4M${cx - 6} ${foot - 392}q6 -2 12 0`, '#5a4234', 1.6),
    // The lamp, still burning.
    ellipse(lx, ly + 10, 70, 70, 'url(#adva-hm-lamp)'),
    line(`M${cx + 70} ${foot - 196}L${lx} ${ly - 30}`, '#2a211a', 3),
    path(`M${lx - 12} ${ly - 22}L${lx + 12} ${ly - 22}L${lx + 8} ${ly - 30}L${lx - 8} ${ly - 30}Z`, '#2a211a'),
    path(`M${lx - 14} ${ly - 22}L${lx + 14} ${ly - 22}L${lx + 17} ${ly + 22}L${lx - 17} ${ly + 22}Z`, '#ffe3a3', { stroke: '#2a211a', 'stroke-width': 3 }),
    ellipse(lx, ly, 5, 9, '#fff6df'),
    line(`M${lx - 7} ${ly - 21}l-2 42M${lx + 7} ${ly - 21}l2 42`, '#2a211a', 1.8),
    rect(lx - 20, ly + 22, 40, 7, '#2a211a', { rx: 2 }),
    line(`M${cx - 52} ${foot - 8}Q${cx - 54} ${foot - 140} ${cx - 48} ${foot - 232}Q${cx - 50} ${foot - 298} ${cx - 34} ${foot - 324}M${cx - 25} ${foot - 380}Q${cx - 26} ${foot - 410} ${cx} ${foot - 410}`, RIM, 2.5, { opacity: 0.75 })
  );
}

/** The net mender, standing for once: a young man in his brown jacket, thumbs in his belt. */
function menderFigure(cx: number, foot: number): SVGGElement {
  const top = foot - 360;
  return g(
    {},
    ellipse(cx, foot + 2, 74, 8, SHADOW, { opacity: 0.4 }),
    path(`M${cx - 34} ${foot - 160}L${cx - 4} ${foot - 160}L${cx - 6} ${foot - 8}H${cx - 30}Z M${cx + 4} ${foot - 160}L${cx + 34} ${foot - 160}L${cx + 30} ${foot - 8}H${cx + 6}Z`, '#3a3f4a'),
    line(`M${cx - 18} ${foot - 150}V${foot - 14}M${cx + 20} ${foot - 150}V${foot - 14}`, '#2a2e36', 1.5),
    path(ell(cx - 20, foot - 4, 18, 7) + ell(cx + 22, foot - 4, 18, 7), '#1e1a17'),
    path(`M${cx - 50} ${foot - 140}Q${cx - 56} ${foot - 230} ${cx - 44} ${foot - 270}Q${cx - 26} ${foot - 290} ${cx} ${foot - 292}Q${cx + 26} ${foot - 290} ${cx + 44} ${foot - 270}Q${cx + 56} ${foot - 230} ${cx + 50} ${foot - 140}Z`, '#7d6a4a'),
    path(`M${cx - 16} ${foot - 286}L${cx} ${foot - 240}L${cx + 16} ${foot - 286}L${cx + 14} ${foot - 140}H${cx - 14}Z`, '#4e4636'),
    line(`M${cx - 16} ${foot - 286}L${cx - 14} ${foot - 140}M${cx + 16} ${foot - 286}L${cx + 14} ${foot - 140}`, '#5e4e34', 3),
    rect(cx - 50, foot - 164, 100, 12, '#3a2c21'),
    rect(cx - 8, foot - 166, 16, 16, '#8a7448', { rx: 2 }),
    line(`M${cx - 44} ${foot - 268}Q${cx - 66} ${foot - 220} ${cx - 44} ${foot - 172}M${cx + 44} ${foot - 268}Q${cx + 66} ${foot - 220} ${cx + 44} ${foot - 172}`, '#6a5a3e', 22),
    path(ell(cx - 52, foot - 214, 12, 6) + ell(cx + 52, foot - 214, 12, 6), '#5a4a30'),
    line(`M${cx - 46} ${foot - 206}Q${cx - 52} ${foot - 186} ${cx - 42} ${foot - 172}M${cx + 46} ${foot - 206}Q${cx + 52} ${foot - 186} ${cx + 42} ${foot - 172}`, '#b08a6c', 12),
    path(ell(cx - 38, foot - 164, 8, 6) + ell(cx + 38, foot - 164, 8, 6), '#b08a6c'),
    rect(cx - 9, foot - 306, 18, 20, '#9c7a5e'),
    ellipse(cx, top + 34, 23, 27, '#b08a6c'),
    path(`M${cx - 24} ${top + 34}Q${cx - 26} ${top + 2} ${cx} ${top + 2}Q${cx + 28} ${top + 2} ${cx + 25} ${top + 32}Q${cx + 16} ${top + 16} ${cx} ${top + 18}Q${cx - 14} ${top + 18} ${cx - 24} ${top + 34}Z`, '#2a221c'),
    line(`M${cx - 11} ${top + 36}h6M${cx + 5} ${top + 36}h6M${cx - 6} ${top + 50}q6 3 12 0`, '#3a2a20', 2),
    line(`M${cx - 46} ${foot - 140}Q${cx - 56} ${foot - 230} ${cx - 44} ${foot - 270}M${cx - 24} ${top + 34}Q${cx - 26} ${top + 2} ${cx} ${top + 2}`, RIM, 2.5, { opacity: 0.7 })
  );
}

/** The net heaped on the cobbles, floats along its edge. */
function netHeap(x: number, base: number): SVGGElement {
  return g(
    {},
    ellipse(x + 50, base + 2, 64, 7, SHADOW, { opacity: 0.35 }),
    path(`M${x} ${base}Q${x + 6} ${base - 40} ${x + 46} ${base - 46}Q${x + 92} ${base - 42} ${x + 104} ${base}Z`, '#6e6858'),
    line(grain(x + 6, base - 42, 94, 40, 6, 9301) + grain(x + 8, base - 40, 90, 38, 5, 9302, true), '#b3a98f', 1.2),
    path(range(5).map((i) => ell(x + 10 + i * 21, base - 4 - Math.sin(i * 1.3) * 3, 5, 3.5)).join(''), '#b07a45')
  );
}

/** The old warden in his keeper's coat, buttoned for once, on his stick; holding the charter once he has it. */
function wardenFigure(cx: number, foot: number, charter: boolean): SVGGElement {
  const top = foot - 400;
  const hands = charter
    ? g(
        {},
        // The charter rolled up, held to his chest, its seal hanging.
        path(`M${cx - 40} ${foot - 268}L${cx + 30} ${foot - 300}L${cx + 40} ${foot - 284}L${cx - 30} ${foot - 252}Z`, 'url(#adva-hm-parch)'),
        path(ell(cx - 36, foot - 260, 7, 9) + ell(cx + 36, foot - 292, 7, 9), '#c7b791'),
        line(`M${cx + 4} ${foot - 274}q2 18 -2 30`, '#6e2a2a', 3),
        ellipse(cx + 2, foot - 236, 12, 12, '#7d2a24', { stroke: '#4a1814', 'stroke-width': 2 }),
        path(townArms(cx + 2, foot - 236, 0.16).tower, '#4a1814'),
        line(`M${cx - 46} ${foot - 312}Q${cx - 60} ${foot - 270} ${cx - 30} ${foot - 262}M${cx + 46} ${foot - 312}Q${cx + 60} ${foot - 280} ${cx + 26} ${foot - 280}`, '#2f3a4a', 24),
        path(ell(cx - 24, foot - 264, 11, 9) + ell(cx + 20, foot - 282, 11, 9), '#b89a80'),
        line(`M${cx - 40} ${foot - 268}L${cx + 30} ${foot - 300}`, RIM, 2, { opacity: 0.85 })
      )
    : g(
        {},
        line(`M${cx - 46} ${foot - 312}Q${cx - 62} ${foot - 250} ${cx - 58} ${foot - 196}M${cx + 46} ${foot - 312}Q${cx + 58} ${foot - 250} ${cx + 30} ${foot - 210}`, '#2f3a4a', 24),
        path(ell(cx - 58, foot - 190, 11, 10) + ell(cx + 24, foot - 206, 11, 9), '#b89a80')
      );
  return g(
    {},
    ellipse(cx, foot + 2, 84, 9, SHADOW, { opacity: 0.4 }),
    line(`M${cx - 60} ${foot - 190}L${cx - 70} ${foot}`, '#4a3626', 6),
    line(`M${cx - 62} ${foot - 196}q-8 -10 2 -16`, '#4a3626', 6),
    path(ell(cx - 22, foot - 4, 18, 7) + ell(cx + 22, foot - 4, 18, 7), '#1a1714'),
    path(`M${cx - 58} ${foot - 8}Q${cx - 60} ${foot - 160} ${cx - 54} ${foot - 260}Q${cx - 52} ${foot - 318} ${cx - 30} ${foot - 330}Q${cx} ${foot - 338} ${cx + 30} ${foot - 330}Q${cx + 52} ${foot - 318} ${cx + 54} ${foot - 260}Q${cx + 60} ${foot - 160} ${cx + 58} ${foot - 8}Z`, '#2f3a4a'),
    line(`M${cx} ${foot - 326}V${foot - 8}M${cx - 40} ${foot - 200}h22M${cx + 18} ${foot - 200}h22`, '#232c39', 3),
    path(range(6).map((i) => ell(cx + 7, foot - 312 + i * 34, 4.5, 4.5)).join('') + ell(cx - 34, foot - 196, 3, 3) + ell(cx + 34, foot - 196, 3, 3), '#c9a052'),
    path(`M${cx - 30} ${foot - 330}L${cx - 8} ${foot - 300}L${cx} ${foot - 326}L${cx + 8} ${foot - 300}L${cx + 30} ${foot - 330}Q${cx} ${foot - 340} ${cx - 30} ${foot - 330}Z`, '#3e4c60'),
    hands,
    // Head: bald crown, white hair at the sides, a white beard.
    rect(cx - 11, foot - 350, 22, 22, '#a6876c'),
    ellipse(cx, top + 30, 28, 33, '#b89a80'),
    path(`M${cx - 27} ${top + 34}Q${cx - 32} ${top + 6} ${cx - 16} ${top + 2}L${cx - 19} ${top + 26}Z M${cx + 27} ${top + 34}Q${cx + 32} ${top + 6} ${cx + 16} ${top + 2}L${cx + 19} ${top + 26}Z`, '#d8d4cc'),
    path(`M${cx - 23} ${top + 40}Q${cx - 18} ${top + 86} ${cx} ${top + 90}Q${cx + 18} ${top + 86} ${cx + 23} ${top + 40}Q${cx} ${top + 52} ${cx - 23} ${top + 40}Z`, '#d8d4cc'),
    line(`M${cx - 15} ${top + 22}h9M${cx + 6} ${top + 22}h9`, '#e6e2da', 3),
    line(`M${cx - 13} ${top + 30}h6M${cx + 7} ${top + 30}h6M${cx - 1} ${top + 32}l-2 10h4`, '#3a2a20', 2.2),
    line(`M${cx - 52} ${foot - 10}Q${cx - 56} ${foot - 160} ${cx - 52} ${foot - 260}Q${cx - 50} ${foot - 316} ${cx - 30} ${foot - 328}M${cx - 27} ${top + 30}a28 33 0 0 1 56 0`, RIM, 2.5, { opacity: 0.75 })
  );
}

/** The far side of the valley seen over the square's parapet: the lake high or low, and what it shows. */
function valley(high: boolean, d: Dawn): SVGGElement {
  const shoreY = 392;
  if (high) {
    // The lake has come home: water from shore to shore, slow rings where the towers went under, the shore trees standing in the flood.
    return g(
      {},
      rect(560, shoreY, 900, 170, 'url(#adva-hm-lake)'),
      path(range(10).map((i) => ell(600 + i * 88 + hash(i, 9312) * 30, shoreY + 8, 20 + hash(i, 9313) * 12, 4)).join(''), '#3a4148', { opacity: 0.6 }),
      line(ripples(560, 1460, shoreY + 12, 540, 46, 9310), '#c9ccd0', 1.2, { opacity: 0.4 }),
      line(ripples(560, 1460, shoreY + 16, 540, 30, 9311), '#2d3540', 1.6, { opacity: 0.35 }),
      line(ell(900, shoreY + 40, 50, 5) + ell(900, shoreY + 40, 90, 9) + ell(900, shoreY + 40, 130, 13) + ell(1200, shoreY + 34, 36, 4) + ell(1200, shoreY + 34, 66, 7), '#dfe1e3', 1.2, { opacity: 0.45 }),
      path(range(9).map((i) => {
        const x = 610 + i * 96 + hash(i, 9314) * 30;
        return `M${r1(x - 16)} ${shoreY + 2}Q${r1(x - 14)} ${shoreY - 22} ${r1(x)} ${shoreY - 26}Q${r1(x + 14)} ${shoreY - 22} ${r1(x + 16)} ${shoreY + 2}Z`;
      }).join(''), '#323a3a'),
      // People on the old jetty below the square, watching the water come back.
      path(box(646, 494, 78, 5) + range(3).map((i) => box(650 + i * 30, 499, 4, 10)).join(''), '#3a2c21'),
      path(range(3).map((i) => `M${656 + i * 20} 494v-14q3 -5 7 0v14Z` + ell(659.5 + i * 20, 476, 3.5, 4)).join(''), '#22262e'),
      line(ripples(640, 730, 502, 512, 3, 9315), '#d4d6d8', 1, { opacity: 0.45 })
    );
  }
  // The lake stays low: wet lake bed, the drowned towers standing in the air, the archive's roofs shining wet,
  // a narrow run of water, and the low meadows on the near shore already flooded.
  const bed = `M560 ${shoreY}H1460V452Q1200 444 1000 448Q800 454 560 446Z`;
  const roofs = 'M820 426L850 400L880 426Z M872 430L920 390L968 430Z M960 432L990 406L1020 432Z M1040 428L1070 406L1100 428Z M1100 432L1140 398L1180 432Z';
  const walls = box(826, 426, 50, 20) + box(878, 430, 86, 18) + box(964, 432, 52, 16) + box(1044, 428, 52, 18) + box(1104, 432, 72, 16);
  return g(
    {},
    path(bed, '#5f5a50'),
    line(range(4).map((i) => `M560 ${r1(shoreY + 8 + i * 12)}Q1000 ${r1(shoreY + 16 + i * 12)} 1460 ${r1(shoreY + 6 + i * 12)}`).join(''), '#7a7466', 1.4, { opacity: 0.6 }),
    g({ transform: 'translate(260 -40) scale(0.9 1)' }, towers()),
    path(walls, '#4b4f57'),
    path(roofs, '#3c4350'),
    line(roofs, d.sunlit ? '#f3dcb4' : LAKE_GLINT, 1.6, { opacity: 0.85 }),
    path(range(10).map((i) => box(836 + i * 30, 434 + (i % 3) * 3, 6, 8)).join(''), '#262a31'),
    rect(560, 446, 900, 26, 'url(#adva-hm-lake)'),
    line(ripples(560, 1460, 450, 470, 14, 9316), '#f1e2c4', 1.2, { opacity: 0.55 }),
    // Flooded meadows by the near shore: grass and fence posts standing in sheets of bright water.
    path('M560 470H1460V560H560Z', '#5d6a48'),
    path(range(8).map((i) => ell(600 + i * 115 + hash(i, 9317) * 40, 482 + hash(i, 9318) * 16, 44 + hash(i, 9319) * 30, 5 + hash(i, 9320) * 3)).join(''), d.water),
    line(tufts(560, 478, 1460, 478, 40, 10, 9321) + tufts(560, 500, 1460, 500, 40, 12, 9322), '#7d8a5a', 1.4),
    path(range(9).map((i) => box(600 + i * 100, 472 - (i % 2) * 2, 4, 16)).join(''), '#3a2c21'),
    line(range(8).map((i) => seg(602 + i * 100, 477, 702 + i * 100, 477 - ((i + 1) % 2) * 2)).join(''), '#4f3f30', 1.6)
  );
}

export function homecoming(state: Readonly<AdventureState>): SVGGElement {
  const s = LATE_SHAPES.homecoming;
  const high = (state.flags.choice ?? 0) === 1;
  const given = state.used.includes('charter');
  const d: Dawn = high
    ? { sky: [[0, '#4b525e'], [0.55, '#7c828b'], [1, '#b9b6ae']], cloudLit: '#c9c3b8', cloud: '#5b616c', far: '#6e737c', near: '#454b52', water: '#a9adb2', sunlit: false }
    : { sky: [[0, '#5e86ad'], [0.5, '#a9bfcf'], [0.85, '#f2d6a6'], [1, '#f7c98a']], cloudLit: '#fff0d6', cloud: '#e2b39a', far: '#8790a0', near: '#4f5b58', water: '#dfe6ea', sunlit: true };
  const foot = 796;
  const b = { x: 1132, y: 486, w: 256, h: 300 };
  const L = s.letter;

  // Cobbles in perspective rows (as in the square).
  let cobbles = '';
  let cobbleTops = '';
  for (let y = 556, row = 0; y < 915; row++) {
    const ry = 3 + (y - 548) * 0.058;
    const rx = ry * 2.1;
    for (let x = -rx + (row % 2) * rx * 1.15, i = 0; x < 1440; x += rx * 2.3, i++) {
      const jx = (hash(i, row + 9330) - 0.5) * rx * 0.4;
      const jr = 0.85 + hash(i, row + 9380) * 0.3;
      cobbles += ell(x + jx, y, rx * jr, ry * jr);
      if (ry > 7) cobbleTops += `M${r1(x + jx - rx * jr * 0.6)} ${r1(y - ry * jr * 0.35)}q${r1(rx * jr * 0.6)} ${r1(-ry * jr * 0.6)} ${r1(rx * jr * 1.2)} 0`;
    }
    y += ry * 2.25;
  }

  // The main house from the square, its gable end to us (the door behind the keeper).
  const dx = 180;
  const hx0 = dx - 120;
  const hx1 = dx + 310;
  const peak = dx + 95;
  const gable = boards(hx0 + 40, 170, hx1 - hx0 - 80, 140, 22, 9340, true);
  const doorD = `M${dx} 660L${dx} 420Q${dx} 330 ${dx + 95} 330Q${dx + 190} 330 ${dx + 190} 420L${dx + 190} 660Z`;
  const doorB = boards(dx + 10, 340, 170, 320, 34, 9341, true);

  // The well, a little way back between the mender and the warden.
  const wcx = 792;
  const wtop = 520;
  const wellJoints =
    range(3)
      .map((r) => `M${wcx - 68} ${wtop + 30 + r * 22}Q${wcx} ${wtop + 46 + r * 22} ${wcx + 68} ${wtop + 30 + r * 22}`)
      .join('') + range(7).map((i) => seg(wcx - 54 + i * 18, wtop + 18 + (i % 2) * 22, wcx - 54 + i * 18, wtop + 40 + (i % 2) * 22)).join('');

  // The road out: from the square's corner up the hillside, in two bends, to the pass.
  const road = ribbon([[1520, 910, 150], [1490, 800, 120], [1440, 700, 92], [1430, 620, 70], [1500, 548, 54], [1540, 480, 40], [1480, 410, 28], [1450, 350, 18], [1484, 300, 12], [1500, 266, 8]]);
  const roadEdge = 'M1446 900L1432 800L1396 700L1396 620L1472 548L1520 480L1466 410L1442 350L1478 300L1496 266';
  const hill = 'M1300 900L1330 640Q1350 520 1400 430Q1440 330 1470 280L1500 262L1530 276Q1570 300 1610 290V900Z';
  const ruts = 'M1500 900L1470 800L1424 700L1418 620M1548 900L1518 800L1462 700L1446 620';

  // The board: planks, two creature rows, the letter pinned over the lower part.
  const boardB = boards(b.x + 6, b.y + 6, b.w - 12, b.h - 12, (b.h - 12) / 4, 9350, false);
  const notch = (x: number, y: number) => box(x, y, 5, 22);
  const lx = L.x + 16;
  const ly = L.y + 28;
  const lw = L.w - 32;
  const lh = 98;
  const rose = compassRose(lx + lw / 2, ly + lh / 2 + 8, 17);

  return g(
    { class: 'adva-homecoming' },
    defs(
      linear('adva-hm-sky', d.sky),
      linear('adva-hm-ground', high ? [[0, '#5d5a56'], [1, '#3f3c39']] : [[0, '#6e665c'], [1, '#48423b']]),
      linear('adva-hm-lake', high ? [[0, '#8c9198'], [1, '#4d5560']] : [[0, '#b9cbd6'], [1, '#6f8a9a']]),
      linear('adva-hm-hill', high ? [[0, '#596050'], [1, '#3e4339']] : [[0, '#7a8a58'], [1, '#4e5a3c']]),
      linear('adva-hm-board', [[0, '#b6a78c'], [1, '#948670']]),
      linear('adva-hm-well', [[0, '#55504a'], [0.35, '#8e877c'], [1, '#4d4843']], false),
      radial('adva-hm-sun', [[0, '#fff1cf', 0.95], [0.3, '#ffd59a', 0.45], [1, '#ffd59a', 0]]),
      radial('adva-hm-lamp', [[0, '#ffd38a', 0.55], [1, '#ffd38a', 0]]),
      radial('adva-winglow', WIN_GLOW),
      given ? linear('adva-hm-parch', [[0, '#e6dab9'], [1, '#c9b98f']]) : g({}),
      clip('adva-hm-gable', `M${hx0 + 20} 310 L${peak} 190 L${hx1 - 20} 310 Z`)
    ),
    // Sky: grey and low, or clear with the sun coming up over the pass.
    rect(0, 0, 1600, 600, 'url(#adva-hm-sky)'),
    high ? g({}) : ellipse(1500, 250, 360, 300, 'url(#adva-hm-sun)'),
    high ? g({}) : ellipse(1500, 252, 30, 30, '#fff3d6'),
    path(cloud(60, 110, 420, 9360) + cloud(700, 70, 520, 9361) + cloud(1180, 150, 300, 9362), d.cloudLit, { transform: 'translate(0 6)', opacity: 0.85 }),
    path(cloud(60, 110, 420, 9360) + cloud(700, 70, 520, 9361) + cloud(1180, 150, 300, 9362), d.cloud),
    high ? path(cloud(300, 200, 460, 9363) + cloud(980, 180, 420, 9364), '#666c76') : g({}),
    line(birds([[760, 180, 9], [784, 170, 7], [806, 186, 8], [1160, 220, 7]]), '#1e2330', 2.5),
    // Mountains, the pass, the forested far shore.
    path('M-10 330L120 250L220 290L360 200L470 268L600 214L760 300L900 230L1040 286L1180 210L1320 270L1440 232L1500 262L1560 222L1610 240V420H-10Z', d.far),
    line('M120 250L170 274M360 200L400 236M600 214L650 246M900 230L940 256M1180 210L1222 240M1560 222L1590 236', high ? '#959aa2' : '#c8d2de', 2, { opacity: 0.7 }),
    path('M-10 380Q200 330 420 356T860 350T1300 364T1610 340V430H-10Z', d.near),
    path('M540 374' + range(66).map((i) => `q7 ${r1(-8 - hash(i, 9365) * 14)} 14 0`).join('') + 'L1460 400L540 400Z', high ? '#3c4248' : '#40504a'),
    valley(high, d),
    // Back houses, as they stand round the square.
    backHouse({ x: 0, w: 240, ridgeY: 228, eaveY: 300, inset: 40, wall: '#5f5960', roof: '#433c44', seed: 201, windows: [[150, 360, high]], door: 40, chimney: 170 }),
    backHouse({ x: 470, w: 175, ridgeY: 226, eaveY: 292, inset: 34, wall: '#665d5b', roof: '#4b3e3b', seed: 202, windows: [[540, 350, high], [596, 350, false]] }),
    // The parapet at the square's edge.
    rect(645, 512, 760, 40, '#6a645e'),
    line(masonry(645, 514, 760, 38, 19, 46, 9366), '#3f3b37', 1.4),
    rect(640, 506, 770, 10, '#7f786f'),
    line('M640 507h770', high ? '#a39c91' : '#f2dcb4', 1.6, { opacity: 0.7 }),
    // The hillside on the right and the road up it.
    path(hill, 'url(#adva-hm-hill)'),
    path(range(6).map((i) => {
      const x = 1350 + i * 46 + hash(i, 9378) * 20;
      const y = 560 - i * 50 + hash(i, 9379) * 30 + (i > 3 ? 120 : 0);
      return `M${r1(x)} ${r1(y - 70)}L${r1(x - 18)} ${r1(y - 24)}h10L${r1(x - 22)} ${r1(y)}h44L${r1(x + 8)} ${r1(y - 24)}h10Z`;
    }).join(''), high ? '#2f3833' : '#34453a'),
    line(tufts(1330, 640, 1470, 290, 18, 20, 9367) + tufts(1520, 900, 1600, 300, 16, 24, 9368), high ? '#6a7258' : '#8a9662', 1.8),
    path(road, '#7a6550'),
    line(ruts, '#5c4b3a', 3, { opacity: 0.7 }),
    path(range(16).map((i) => ell(1420 + hash(i, 9369) * 120, 880 - i * 34 + hash(i, 9370) * 10, 6 + hash(i, 9371) * 5, 3 + hash(i, 9372) * 2)).join(''), '#8d8476'),
    path(box(1560, 610, 26, 46) + 'M1560 610q13 -14 26 0Z', '#77706a'),
    line('M1566 640l7 -10l7 10M1573 630v18', '#4a4540', 2.5),
    path(range(5).map((i) => box(1360 + i * 6 - i * i * 3, 820 - i * 70, 7, 40 - i * 4)).join(''), '#3e3026'),
    line(roadEdge, RIM, 2, { opacity: 0.65 }),
    // Ground.
    rect(0, 546, 1420, 354, 'url(#adva-hm-ground)'),
    path(cobbles, high ? '#6f6962' : '#7d7468'),
    line(cobbleTops, high ? '#8c857c' : '#b0a28a', 2),
    line(tufts(0, 552, 1300, 552, 34, 14, 9373), '#5d6a48', 1.6),
    // Low sun from the pass: long shadows across the cobbles.
    d.sunlit
      ? path(
          [s.keeper.x + 104, s.mender.x + 100, s.warden.x + 110].map((x) => `M${x + 30} ${foot + 2}L${x - 260} ${foot - 8}Q${x - 280} ${foot + 4} ${x - 256} ${foot + 14}L${x - 30} ${foot + 10}Z`).join('') +
            `M${b.x + 60} ${b.y + b.h + 94}L${b.x - 300} ${b.y + b.h + 80}L${b.x - 290} ${b.y + b.h + 104}L${b.x + 240} ${b.y + b.h + 100}Z` +
            `M${792 + 60} 612L${792 - 260} 600L${792 - 250} 624L${792 - 40} 622Z`,
          SHADOW,
          { opacity: 0.22 }
        )
      : g({}),
    // The main house with its door.
    rect(dx + 165, 200, 38, 80, '#4a3d38'),
    line(masonry(dx + 165, 200, 38, 80, 10, 14, 9374), '#2e2522', 1.3),
    rect(dx + 160, 194, 48, 10, '#2e2522'),
    path(smoke(dx + 184, 172, 9375, 7), '#cfd3d8', { opacity: high ? 0.3 : 0.2 }),
    ellipse(peak, 702, 250, 12, SHADOW, { opacity: 0.35 }),
    path(`M${hx0} 700 L${hx0} 310 L${peak} 172 L${hx1} 310 L${hx1} 700 Z`, '#7c6e63'),
    path(`M${hx0 + 20} 310 L${peak} 190 L${hx1 - 20} 310 Z`, '#5e4a3a'),
    g({ 'clip-path': 'url(#adva-hm-gable)' }, line(gable.seams, '#3a2c21', 1.5), line(gable.grain, '#4d3c2e', 1)),
    ellipse(peak, 255, 18, 18, high ? '#f3c071' : '#9fb7c8', { stroke: DARK_WOOD, 'stroke-width': 6 }),
    line(seg(peak - 18, 255, peak + 18, 255) + seg(peak, 237, peak, 273), DARK_WOOD, 3),
    line(`M${hx0 - 24} 322 L${peak} 166 L${hx1 + 24} 322`, '#2e2420', 18),
    line(`M${peak} 158 L${hx1 + 22} 314`, high ? '#8c7d72' : '#f0d4a8', 2.5, { opacity: 0.8 }),
    path(box(hx0, 306, hx1 - hx0, 12) + box(hx0, 310, 16, 390) + box(hx1 - 16, 310, 16, 390) + box(dx - 14, 318, 14, 342) + box(dx + 190, 318, 14, 342) + box(hx0, 500, dx - 14 - hx0, 12) + box(dx + 204, 500, hx1 - dx - 220, 12), DARK_WOOD),
    line(`M${hx0 + 16} 660 L${dx - 14} 512 M${hx1 - 16} 660 L${dx + 204} 512`, DARK_WOOD, 12),
    windowPane(dx - 92, 392, 44, 56, false),
    windowPane(dx + 218, 392, 44, 56, high),
    rect(hx0, 660, hx1 - hx0, 40, '#6a645e'),
    line(masonry(hx0, 660, hx1 - hx0, 40, 20, 34, 9376), '#3f3b37', 1.8),
    path(doorD, '#2e211a'),
    line(doorB.seams, '#47311f', 2.5),
    line(`M${dx + 10} 450h170M${dx + 10} 590h170`, '#2b2724', 8),
    barrel(hx1 + 40, 704, 46, 66, 9377),
    // The well.
    ellipse(wcx, wtop + 92, 94, 9, SHADOW, { opacity: 0.4 }),
    rect(wcx - 68, wtop - 64, 10, 100, '#4a3626'),
    rect(wcx + 58, wtop - 64, 10, 100, '#4a3626'),
    rect(wcx - 66, wtop - 40, 132, 9, DARK_WOOD, { rx: 4 }),
    line(seg(wcx, wtop - 31, wcx, wtop - 4), '#a08560', 2),
    path(`M${wcx - 11} ${wtop - 4}h22l-3 18h-16Z`, '#6a4c33'),
    path(`M${wcx - 92} ${wtop - 58}L${wcx} ${wtop - 104}L${wcx + 92} ${wtop - 58}Z`, '#4a3b32'),
    line(tiles(wcx, wcx, wtop - 104, wcx - 92, wcx + 92, wtop - 58, 10, 13), '#2e2420', 1.2),
    rect(wcx - 70, wtop + 10, 140, 82, 'url(#adva-hm-well)', { rx: 8 }),
    line(wellJoints, '#3a3632', 1.8),
    ellipse(wcx, wtop + 10, 72, 18, '#8c857b', { stroke: '#4a4640', 'stroke-width': 3 }),
    ellipse(wcx, wtop + 10, 58, 12, '#16191c'),
    // The tally board with the letter.
    ellipse(b.x + b.w / 2, b.y + b.h + 92, 150, 9, SHADOW, { opacity: 0.35 }),
    path(box(b.x + 30, b.y + b.h - 4, 14, 96) + box(b.x + b.w - 44, b.y + b.h - 4, 14, 96), '#4f3f30'),
    path(`M${b.x - 18} ${b.y + 6}L${b.x + b.w / 2} ${b.y - 30}L${b.x + b.w + 18} ${b.y + 6}L${b.x + b.w + 18} ${b.y + 20}L${b.x + b.w / 2} ${b.y - 14}L${b.x - 18} ${b.y + 20}Z`, '#3a2e26'),
    rect(b.x, b.y, b.w, b.h, 'url(#adva-hm-board)', { rx: 8, stroke: '#4f3f30', 'stroke-width': 8 }),
    line(boardB.seams, '#6c604f', 2),
    line(boardB.grain, '#857865', 1.2),
    creature('heron', b.x + 40, b.y + 40, 0.8, '#3d372f'),
    creature('fish', b.x + 40, b.y + 100, 0.8, '#3d372f'),
    path(range(3).map((i) => notch(b.x + 80 + i * 16, b.y + 28)).join('') + range(5).map((i) => notch(b.x + 80 + i * 16, b.y + 88)).join(''), '#6f6658'),
    line(`M${b.x + 6} ${b.y + 8}h${b.w - 12}`, '#d8c8a8', 2, { opacity: 0.6 }),
    ellipse(lx + lw / 2 + 6, ly + lh + 6, lw * 0.5, 6, SHADOW, { opacity: 0.3 }),
    path(box(lx, ly, lw, lh), PAPER),
    line(`M${lx} ${ly}L${lx + lw / 2} ${ly + lh * 0.55}L${lx + lw} ${ly}M${lx} ${ly + lh}L${lx + lw * 0.4} ${ly + lh * 0.48}M${lx + lw} ${ly + lh}L${lx + lw * 0.6} ${ly + lh * 0.48}`, '#a89c80', 1.5),
    line(`M${lx + 14} ${ly + 16}h40M${lx + 14} ${ly + 24}h28`, '#4a4236', 1.6, { opacity: 0.7 }),
    ellipse(lx + lw / 2, ly + lh / 2 + 8, 22, 22, '#8a2a24', { stroke: '#4a1814', 'stroke-width': 2 }),
    path(rose.points, '#c4483c'),
    line(rose.ring, '#4a1814', 1.2),
    path(ell(lx + lw / 2, ly - 2, 3, 3), '#2b2724'),
    line(`M${lx} ${ly + lh}V${ly}H${lx + lw}`, RIM, 2.5, { opacity: 0.85 }),
    // The three of them.
    keeperFigure(s.keeper.x + 104, foot),
    menderFigure(s.mender.x + 100, foot),
    netHeap(s.mender.x + 150, foot + 14),
    wardenFigure(s.warden.x + 110, foot, given)
  );
}

/** Scenes of Adventure A drawn in this module (registered in `art.ts`); helpers come from `./art`. */
export const ART_LATE_C: Readonly<Record<string, (state: Readonly<AdventureState>) => SVGGElement>> = {
  'heart-core': heartCore,
  homecoming
};
