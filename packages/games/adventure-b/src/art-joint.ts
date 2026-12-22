import { DARK_ROD, GREY_HAIR, PALE, PALE_D, SKIN, brace, chiefFigure, herSide, pick, seamBand, station, wayOut } from './art-layers';
import { IN_STEP, JOINT_SHAPES, SPLICE, THREE_RINGS } from './joint';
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
  type St
} from './art';

/**
 * Code-drawn scenes of chapter 12, the anchor in two layers (style and helpers of `art-layers.ts`: yours solid, hers pale
 * with a second outline). Time objects show their state by shape and position: the steam as a wisp, a jet or a cloud over
 * your planks, the arm over her planks, swinging off, away or coming back (strokes trail behind it), both walkers on
 * their planks; each ring's mark round its circle; the pull as a sagging or a tight line with none to three chevrons, the
 * strand whole or parted, the tie's jaws ever closer, the spark as a stub, a star or an arc. The rings differ by their
 * build too: yours riveted, hers in double outline, the founders' notched. A held thing gets a dashed brace ring. Marks
 * and effect glyphs are left to the engine view. No `<text>` and no randomness.
 */

const S = JOINT_SHAPES;
const BRASS = '#a9834a';
const BRASS_D = '#6d532d';
const solved = (state: St, room: string): boolean => (state.time?.stages[room] ?? 0) > 0;

// ---------------------------------------------------------------------------------------------------------
// The anchor, twice (hub)

function joint(state: St): SVGGElement {
  const s = S.joint;
  const tied = (state.flags['tied'] ?? 0) > 0;
  const walked = solved(state, 'in-step');
  const ringed = solved(state, 'three-rings');
  const an = s.anchor;
  const ax = an.x + an.w / 2;
  const ay = an.y + 330;
  const rx = s.rings.x + s.rings.w / 2;
  const ry = s.rings.y + s.rings.h / 2;
  const cw = s.catwalk;
  const rs = s['ring-stair'];
  const sw = s['splice-way'];
  const off = tied ? 0 : 16;
  // The rings' marks: apart, or together at the pointer.
  const marks = [0, 90, 180].map((a) => (ringed ? 0 : a));
  return g(
    { class: 'advb-joint' },
    ...station('advb-jt', 211),
    ...herSide(960, 40, 640, 680),
    seamBand('advb-jt', 820, 180),
    // The ninth pylon's foot, and the anchor's line coming down out of the dark.
    ellipse(ax, 60, 150, 60, '#0a0e14'),
    path(poly([[ax - 60, 0], [ax + 60, 0], [ax + 40, 130], [ax - 40, 130]]), '#b8c0c9', { stroke: SEAM, 'stroke-width': 4 }),
    ellipse(ax, 300, 90, 220, 'url(#advb-jt-glow)'),
    line(seg(ax, 126, ax, ay - 40), LAMP, 8),
    // The socket in two halves: a hair apart with an empty slot, or joined by the rod.
    g(
      { class: 'advb-joint-socket', 'data-tied': tied ? 1 : 0 },
      path(poly([[ax - 8 - off, ay - 40], [ax - 8 - off, ay + 90], [ax - 130 - off, ay + 90], [ax - 100 - off, ay - 40]]), STEEL_L, { stroke: SEAM, 'stroke-width': 5 }),
      path(poly([[ax + 8 + off, ay - 40 - off], [ax + 8 + off, ay + 90 - off], [ax + 130 + off, ay + 90 - off], [ax + 100 + off, ay - 40 - off]]), PALE_D, { stroke: PALE, 'stroke-width': 4 }),
      tied ? g({}, rect(ax - 86, ay + 14, 172, 28, DARK_ROD, { rx: 6, stroke: LAMP, 'stroke-width': 3 }), line(seg(ax - 56, ay + 14, ax - 56, ay + 42) + seg(ax + 56, ay + 14, ax + 56, ay + 42), LAMP, 5)) : path(box(ax - 90 - off, ay + 14, 76, 26) + box(ax + 14 + off, ay + 14 - off, 76, 26), '#05070c')
    ),
    // The three rings with their marks, and the pointer over them.
    g(
      { class: 'advb-joint-rings', 'data-one': ringed ? 1 : 0 },
      line(ell(rx, ry, 140, 140), EDGE, 14),
      line(ell(rx, ry, 106, 106) + ell(rx, ry, 94, 94), PALE, 5),
      line(ell(rx, ry, 62, 62), BRASS, 14, { 'stroke-dasharray': '16 10' }),
      path(marks.map((a, i) => ell(...polar(rx, ry, [140, 100, 62][i] as number, a), 13, 13)).join(''), LAMP, { stroke: SEAM, 'stroke-width': 3 }),
      path(poly([[rx - 14, ry - 178], [rx + 14, ry - 178], [rx, ry - 154]]), AMBER)
    ),
    // The catwalk over the depth, once in each layer.
    path(poly([[cw.x, cw.y + 330], [cw.x + 90, cw.y + 80], [cw.x + 170, cw.y + 80], [cw.x + 230, cw.y + 330]]), '#070a10'),
    path(poly([[cw.x + 40, cw.y + 330], [cw.x + 104, cw.y + 84], [cw.x + 140, cw.y + 84], [cw.x + 160, cw.y + 330]]), STEEL_L, { stroke: SEAM, 'stroke-width': 4 }),
    line(range(5).map((i) => seg(cw.x + 52 + i * 11, cw.y + 292 - i * 46, cw.x + 156 - i * 4, cw.y + 292 - i * 46)).join(''), SEAM, 4),
    line(seg(cw.x + 26, cw.y + 260, cw.x + 98, cw.y + 20) + seg(cw.x + 176, cw.y + 260, cw.x + 148, cw.y + 20) + seg(cw.x + 26, cw.y + 260, cw.x + 26, cw.y + 330) + seg(cw.x + 176, cw.y + 260, cw.x + 176, cw.y + 330), EDGE, 6),
    line(seg(cw.x + 44, cw.y + 248, cw.x + 112, cw.y + 10) + seg(cw.x + 192, cw.y + 248, cw.x + 162, cw.y + 10), PALE, 3, { opacity: walked ? 0.2 : 0.7, class: 'advb-joint-second-rail' }),
    // The iron stair up to the rings.
    line(range(6).map((i) => `M${rs.x + 20 + i * 30} ${rs.y + 270 - i * 44}h46v-44`).join(''), EDGE, 9),
    line(seg(rs.x + 14, rs.y + 200, rs.x + 190, rs.y - 58), RIM, 3),
    // The passage to the splice: the turning rings' arcs bar it, or it stands open on the line's light.
    rect(sw.x, sw.y, sw.w, sw.h, SEAM, { rx: 10 }),
    g(
      { class: 'advb-joint-way', 'data-open': ringed ? 1 : 0 },
      rect(sw.x + 24, sw.y + 24, sw.w - 48, sw.h - 24, ringed ? '#3f5a74' : '#0d131c'),
      ringed
        ? g({}, ellipse(sw.x + sw.w / 2, sw.y + 300, 90, 170, 'url(#advb-jt-glow)'), line(seg(sw.x + 40, sw.y + 300, sw.x + sw.w - 40, sw.y + 270), LAMP, 7))
        : line(range(3).map((i) => `M${sw.x + 24} ${sw.y + 130 + i * 130}Q${sw.x + sw.w / 2} ${sw.y + 60 + i * 130} ${sw.x + sw.w - 24} ${sw.y + 150 + i * 130}`).join(''), EDGE, 18)
    ),
    ellipse(s.chief.x + 105, s.chief.y + s.chief.h, 90, 14, SHADOW, { opacity: 0.4 }),
    chiefFigure(s.chief.x + 105, s.chief.y + s.chief.h, 1.32, GREY_HAIR, { opacity: ringed ? 0.95 : walked ? 0.8 : 0.6, class: 'advb-joint-chief' }),
    line(`M${sw.x} ${sw.y}H${sw.x + sw.w}`, RIM, 2.5)
  );
}

// ---------------------------------------------------------------------------------------------------------
// The catwalk, in step (hold + slow at once)

/** The five places on both catwalks. */
const PLANK_X: Readonly<Record<string, number>> = { start: 230, first: 480, second: 740, third: 1000, end: 1300 };
/** The arm's hook by state, and the side its strokes trail on. */
const ARM_AT: Readonly<Record<string, readonly [number, number, number]>> = { across: [610, 610, 0], swinging: [960, 470, -1], away: [1200, 240, 0], returning: [1120, 380, 1] };

function inStep(state: St): SVGGElement {
  const steam = objectState(state, IN_STEP, 'steam-a');
  const arm = objectState(state, IN_STEP, 'arm-b');
  const you = objectState(state, IN_STEP, 'you-a');
  const she = objectState(state, IN_STEP, 'she-b');
  const [ax, ay, trail] = pick(ARM_AT, arm, [610, 610, 0] as const);
  const planks = (y: number, fill: string, rim: string): SVGElement[] => [
    path(range(3).map((i) => box(370 + i * 260, y, 220, 24)).join('') + box(110, y, 240, 24) + box(1150, y, 300, 24), fill, { stroke: rim, 'stroke-width': 4 }),
    line(range(6).map((i) => seg(130 + i * 250, y, 130 + i * 250, y - 60)).join('') + seg(110, y - 60, 1450, y - 60), rim, 3, { opacity: 0.6 })
  ];
  return g(
    { class: 'advb-in-step' },
    ...station('advb-is', 221, 860),
    // The depth under both catwalks.
    rect(0, 330, 1600, 530, '#070a10', { opacity: 0.75 }),
    line(range(6).map((i) => seg(100 + i * 280, 860, 240 + i * 224, 420)).join(''), '#141c28', 8),
    rect(0, 530, 1600, 190, PALE, { opacity: 0.1 }),
    // The seam between the layers lies level here.
    line(`M0 524` + range(8).map((i) => `q100 ${i % 2 === 0 ? 16 : -16} 200 0`).join(''), LAMP, 5, { opacity: 0.55, class: 'advb-seam-band' }),
    ...planks(490, STEEL_L, EDGE),
    ...planks(690, PALE_D, PALE),
    // The broken pipe and its steam over your three planks.
    line('M340 116H640M760 116H860', '#4b5a6e', 30),
    line('M640 98v36M760 98v36', SEAM, 8),
    g(
      { class: 'advb-step-steam', 'data-state': steam },
      steam === 'blast'
        ? path(range(22).map((i) => ell(420 + hash(i, 223) * 640, 190 + hash(i, 224) * 280, 58, 44)).join(''), LAMP, { opacity: 0.38 })
        : path(range(steam === 'hiss' ? 7 : 2).map((i) => ell(700 + (i % 2 === 0 ? -1 : 1) * i * 12, 150 + i * 26, 18 + i * 7, 16 + i * 4)).join(''), LAMP, { opacity: 0.45 }),
      steam === 'hiss' ? line(range(5).map((i) => seg(700, 140, 600 + i * 50, 300)).join(''), LAMP, 4, { opacity: 0.6 }) : g({})
    ),
    // The loose crane arm in her layer.
    g(
      { class: 'advb-step-arm', 'data-state': arm },
      line(seg(1080, 110, ax, ay), PALE_D, 26),
      line(seg(1080, 110, ax, ay), PALE, 4),
      ellipse(1080, 110, 34, 34, PALE_D, { stroke: PALE, 'stroke-width': 5 }),
      path(`M${ax - 40} ${ay}h80l-14 44h-52Z`, PALE_D, { stroke: PALE, 'stroke-width': 4 }),
      trail === 0 ? g({}) : line(range(3).map((i) => `M${ax + trail * (54 + i * 26)} ${ay - 30 + i * 6}q${trail * 14} 34 0 64`).join(''), PALE, 5)
    ),
    effectOf(state, IN_STEP, 'arm-b') === 'hold' ? brace(ax, ay + 10, 100, 82) : g({}),
    g({ class: 'advb-step-she', 'data-state': she }, chiefFigure(pick(PLANK_X, she, 230), 690, 0.52, GREY_HAIR, { opacity: 0.85 })),
    g({ class: 'advb-step-you', 'data-state': you }, path(standingYou(pick(PLANK_X, you, 230), 490, 0.95), SKIN, { stroke: SEAM, 'stroke-width': 3 })),
    wayOut()
  );
}

// ---------------------------------------------------------------------------------------------------------
// The three rings (hold + rewind)

const HEADING: Readonly<Record<string, number>> = { mark: 0, past: 90, far: 180, near: 270 };

function threeRings(state: St): SVGGElement {
  const ring = (id: 'ring-a' | 'ring-b' | 'ring-c', body: (cx: number, cy: number, turn: number) => SVGElement[]): SVGGElement => {
    const s = S['three-rings'][id];
    const cx = s.x + s.w / 2;
    const cy = s.y + s.h / 2;
    const st = objectState(state, THREE_RINGS, id);
    const turn = pick(HEADING, st, 0);
    const [mx, my] = polar(cx, cy, 170, turn);
    return g(
      { class: `advb-three-${id}`, 'data-state': st },
      ...body(cx, cy, turn),
      // The bright mark on the ring, and a small spoke so its heading reads from afar.
      line(seg(...polar(cx, cy, 60, turn), ...polar(cx, cy, 140, turn)), LAMP, 6, { opacity: 0.7 }),
      path(`M${r1(mx)} ${r1(my - 26)}L${r1(mx + 20)} ${r1(my)}L${r1(mx)} ${r1(my + 26)}L${r1(mx - 20)} ${r1(my)}Z`, LAMP, { stroke: SEAM, 'stroke-width': 4 }),
      // The pointer over the ring.
      path(poly([[cx - 22, cy - 238], [cx + 22, cy - 238], [cx, cy - 204]]), AMBER, { stroke: SEAM, 'stroke-width': 3 })
    );
  };
  const b = S['three-rings']['ring-b'];
  const c = S['three-rings']['ring-c'];
  return g(
    { class: 'advb-three-rings' },
    ...station('advb-tr', 231, 760),
    ...herSide(560, 40, 480, 720),
    // The line, running through all three.
    ellipse(800, 430, 760, 120, 'url(#advb-tr-glow)', { opacity: 0.6 }),
    line(seg(0, 430, 1600, 430), LAMP, 7, { opacity: 0.8 }),
    path(range(3).map((i) => poly([[250 + i * 490, 760], [280 + i * 490, 640], [340 + i * 490, 640], [370 + i * 490, 760]])).join(''), STEEL_D, { stroke: SEAM, 'stroke-width': 4 }),
    ring('ring-a', (cx, cy, turn) => [line(ell(cx, cy, 170, 170), STEEL_L, 46), line(ell(cx, cy, 192, 192) + ell(cx, cy, 148, 148), SEAM, 4), path(range(12).map((i) => ell(...polar(cx, cy, 170, turn + 15 + i * 30), 6, 6)).join(''), SEAM)]),
    ring('ring-b', (cx, cy, turn) => [line(ell(cx, cy, 170, 170), PALE_D, 40, { opacity: 0.7 }), line(ell(cx, cy, 190, 190) + ell(cx, cy, 150, 150) + ell(cx + 10, cy - 8, 196, 196), PALE, 4), line(range(4).map((i) => seg(...polar(cx, cy, 152, turn + 45 + i * 90), ...polar(cx, cy, 188, turn + 45 + i * 90))).join(''), PALE, 6)]),
    ring('ring-c', (cx, cy, turn) => [line(ell(cx, cy, 170, 170), BRASS, 44), path(range(16).map((i) => sector(cx, cy, 190, 206, turn + 6 + i * 22.5, turn + 17 + i * 22.5)).join(''), BRASS, { stroke: BRASS_D, 'stroke-width': 2 }), line(ell(cx, cy, 148, 148) + ell(cx, cy, 160, 160), BRASS_D, 4)]),
    effectOf(state, THREE_RINGS, 'ring-b') === 'hold' ? brace(b.x + b.w / 2, b.y + b.h / 2, 222, 222) : g({}),
    effectOf(state, THREE_RINGS, 'ring-c') === 'hold' ? brace(c.x + c.w / 2, c.y + c.h / 2, 222, 222) : g({}),
    path(standingYou(540, 860, 1), SKIN, { stroke: SEAM, 'stroke-width': 3 }),
    chiefFigure(900, 860, 0.62, GREY_HAIR, { opacity: 0.85 }),
    wayOut()
  );
}

// ---------------------------------------------------------------------------------------------------------
// The splice (four effects at once)

/** Chevrons on her line, how far it sags, and which way the pull changes. */
const PULL_B: Readonly<Record<string, readonly [number, number, number]>> = { slack: [0, 70, 0], rising: [1, 28, 1], full: [3, 0, 0], ebbing: [2, 28, -1] };
const TIE_OPEN: Readonly<Record<string, number>> = { open: 64, closing: 42, nearly: 20, closed: 0 };

function splice(state: St): SVGGElement {
  const mine = objectState(state, SPLICE, 'pull-a');
  const hers = objectState(state, SPLICE, 'pull-b');
  const strand = objectState(state, SPLICE, 'strand-b');
  const tie = objectState(state, SPLICE, 'tie');
  const spark = objectState(state, SPLICE, 'spark');
  const s = S.splice;
  const [count, sagB, change] = pick(PULL_B, hers, [1, 28, 1] as const);
  const sagA = mine === 'easy' ? 70 : 0;
  const tx = s.tie.x + s.tie.w / 2;
  const kx = s.spark.x + s.spark.w / 2;
  const ky = s.spark.y + 90;
  const open = pick(TIE_OPEN, tie, 64);
  const Y = 390;
  const sx = s.strand.x;
  // A pull's chevrons, pointing away from the splice.
  const chevrons = (x: number, dir: number, n: number): string => range(n).map((i) => `M${x + dir * i * 40} ${Y - 130}l${dir * 24} 34l${-dir * 24} 34`).join('');
  const drum = (x: number, fill: string, rim: string, turn: number): SVGElement[] => [ellipse(x, Y, 74, 96, fill, { stroke: rim, 'stroke-width': 6 }), line(range(3).map((i) => seg(...polar(x, Y, 62, turn + i * 60), ...polar(x, Y, 62, turn + 180 + i * 60))).join(''), rim, 6)];
  const held = (o: string): boolean => effectOf(state, SPLICE, o) === 'hold';
  return g(
    { class: 'advb-splice' },
    ...station('advb-sl', 241),
    ...herSide(850, 40, 750, 680),
    seamBand('advb-sl', 770, 160),
    ellipse(tx, Y, 260, 150, 'url(#advb-sl-glow)', { opacity: 0.6 }),
    // The pull on your side: the line sags, or it is tight with two chevrons.
    g(
      { class: 'advb-splice-pull-a', 'data-state': mine },
      ...drum(230, STEEL_L, SEAM, mine === 'easy' ? 0 : 30),
      line(`M300 ${Y}Q400 ${Y + sagA} 520 ${Y}`, LAMP, 10),
      line(mine === 'easy' ? '' : chevrons(310, -1, 2), LAMP, 9)
    ),
    line(seg(520, Y, sx, Y), LAMP, 10),
    // The pull on her side.
    g(
      { class: 'advb-splice-pull-b', 'data-state': hers },
      ...drum(1370, PALE_D, PALE, count * 20),
      line(`M1140 ${Y}Q1220 ${Y + sagB} 1300 ${Y}`, LAMP, 10),
      line(chevrons(1290, 1, count), LAMP, 9),
      change === 0 ? g({}) : path(poly([[1470, Y - 96 - change * 26], [1450, Y - 96 + change * 8], [1490, Y - 96 + change * 8]]), LAMP)
    ),
    held('pull-b') ? brace(1370, Y - 20, 150, 170) : g({}),
    // The strands of the line in her layer: three, or two and the ends of the third.
    g(
      { class: 'advb-splice-strand', 'data-state': strand },
      line(`M${sx} ${Y}q65 -34 130 0t130 0M${sx} ${Y}q65 34 130 0t130 0`, PALE, 8),
      strand === 'whole' ? line(`M${sx} ${Y}q130 -96 260 0`, LAMP, 11) : line(`M${sx} ${Y}q50 -70 84 -56q30 14 6 34M${sx + 260} ${Y}q-50 -70 -84 -56q-30 14 -6 34`, LAMP, 11)
    ),
    held('strand-b') ? brace(sx + 130, Y - 10, 150, 96) : g({}),
    // The founders' tie: two hinged jaws over and under the line.
    g(
      { class: 'advb-splice-tie', 'data-state': tie },
      rect(tx - 100, Y - 40 - open, 200, 36, BRASS, { rx: 8, stroke: BRASS_D, 'stroke-width': 5 }),
      rect(tx - 100, Y + 4 + open, 200, 36, BRASS, { rx: 8, stroke: BRASS_D, 'stroke-width': 5 }),
      line(seg(tx - 100, Y - 22 - open, tx - 126, Y) + seg(tx - 100, Y + 22 + open, tx - 126, Y), BRASS_D, 16),
      path(ell(tx - 126, Y, 14, 14) + ell(tx + 70, Y - 22 - open, 8, 8) + ell(tx + 70, Y + 22 + open, 8, 8), BRASS_D)
    ),
    // The spark under the tie: a cold stub, a star, or an arc up to the line.
    g(
      { class: 'advb-splice-spark', 'data-state': spark },
      path(poly([[kx - 40, ky + 70], [kx - 14, ky + 8], [kx + 14, ky + 8], [kx + 40, ky + 70]]), STEEL_L, { stroke: SEAM, 'stroke-width': 4 }),
      spark === 'dark' ? ellipse(kx, ky + 2, 10, 10, SEAM) : path(range(8).map((i) => poly([[...polar(kx, ky - 6, spark === 'arc' ? 74 : 42, i * 45)], [...polar(kx, ky - 6, 12, i * 45 + 22)], [...polar(kx, ky - 6, 12, i * 45 - 22)]])).join(''), LAMP),
      spark === 'arc' ? line(`M${kx} ${ky - 20}l-34 -60l44 -30l-36 -60l30 -40`, LAMP, 9) : g({})
    ),
    path(standingYou(430, 850, 1.05), SKIN, { stroke: SEAM, 'stroke-width': 3 }),
    chiefFigure(1120, 850, 0.8, GREY_HAIR, { opacity: 0.85 }),
    wayOut()
  );
}

export const JOINT_ART: Readonly<Record<string, (state: St) => SVGGElement>> = { joint, 'in-step': inStep, 'three-rings': threeRings, splice };
