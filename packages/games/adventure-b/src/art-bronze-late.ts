import { BRONZE_LATE_SHAPES, CIRCLE_LATE, QUARRY_LATE, RIVER_LATE } from './bronze-late';
import { defs, effectOf, ell, ellipse, g, hash, line, linear, objectState, path, poly, range, rect, seg, standingYou, type St } from './art';
import {
  EARTH,
  EARTH_D,
  FOAM,
  GRASS,
  GRASS_D,
  GRASS_L,
  PAINT_BLACK,
  PAINT_RED,
  RIM,
  ROCK,
  ROCK_D,
  ROPE,
  SHADOW,
  SKY_LOW,
  SKY_TOP,
  STONE,
  STONE_D,
  STONE_L,
  THATCH,
  TIMBER,
  TIMBER_D,
  WATER,
  WATER_D,
  figure,
  pebbles,
  pick,
  sky,
  standing,
  trail,
  tufts
} from './art-bronze';

/**
 * Code-drawn scenes of chapter 8, the hill generations later, in the style of chapter 2's Bronze-Age site
 * (`art-bronze.ts`, whose palette and parts it reuses): the same hill, quarry, river bend and circle, many generations
 * on — more round houses, fields on every slope and no trees, gorse and lichen on the stones, a carved story post, the
 * slope cracked under the circle. Time objects show their state by shape and position, never by colour alone: the young
 * oak in the quarry as a sapling, a young tree, tall under the old oak's boughs, old and leaning, or fallen, the seed
 * basket in your hands, in its fork (empty or heaped with acorns), spilled in the cleft or in your arms; the flood's
 * height at the bend, the willow stakes as bare cuttings, rooted sprigs, a low thicket or tall stems, the bank raw,
 * with one or two layers of silt, or cut back; the hawthorn on the crest in leaf, in flower, in berry or bare, the grove
 * as bare turf, rows of acorns, sprouts, saplings or a wood, the slope's loose block sitting, slumped, sliding or down
 * over the fields, or held by roots. A held thing gets a dashed brace ring. Marks and effect glyphs are left to the
 * engine view. The picture is decoration: the text view says everything. No `<text>` and no randomness.
 */

const S = BRONZE_LATE_SHAPES;
const LICHEN = '#93a07a';
const GORSE = '#a59b39';
const LEAF = '#5d7a3c';
const LEAF_D = '#3f5a2c';
const BARK = '#5e4a33';
const WILLOW = '#9ab062';
const ACORN = '#9a6a2e';
const SILT = '#a8916a';
const BLOSSOM = '#f3efe4';
const BERRY = '#a8322a';

/** A dashed ring round a held thing (decoration; the engine view says "held" in words). */
const brace = (cx: number, cy: number, rx: number, ry: number): SVGElement =>
  ellipse(cx, cy, rx, ry, 'none', { stroke: RIM, 'stroke-width': 4, 'stroke-dasharray': '26 14', class: 'advb-brace' });

/** A tree's crown: a cluster of overlapping blobs round (cx, cy) (one path). */
const crown = (cx: number, cy: number, rx: number, ry: number, seed: number, count = 7): string =>
  range(count)
    .map((i) => {
      const a = (i / count) * Math.PI * 2 + hash(i, seed);
      return ell(cx + Math.cos(a) * rx * 0.55, cy + Math.sin(a) * ry * 0.5, rx * (0.45 + hash(i, seed + 1) * 0.2), ry * (0.45 + hash(i, seed + 2) * 0.2));
    })
    .join('') + ell(cx, cy, rx * 0.6, ry * 0.6);

/** A tapering trunk from (x0, y0) to (x1, y1) (one polygon). */
const trunk = (x0: number, y0: number, x1: number, y1: number, w0: number, w1: number): string => {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  return poly([
    [x0 + nx * w0, y0 + ny * w0],
    [x1 + nx * w1, y1 + ny * w1],
    [x1 - nx * w1, y1 - ny * w1],
    [x0 - nx * w0, y0 - ny * w0]
  ]);
};

/** The keeper's woven seed basket at (x, y) (its rim's middle), heaped with acorns or empty. */
function basketAt(x: number, y: number, full: boolean, s = 1): SVGGElement {
  return g(
    {},
    path(poly([[x - 44 * s, y], [x + 44 * s, y], [x + 32 * s, y + 46 * s], [x - 32 * s, y + 46 * s]]), THATCH, { stroke: TIMBER_D, 'stroke-width': 3 }),
    line(range(4).map((i) => seg(x - 40 * s + i * 6 * s, y + 12 * s + i * 10 * s, x + 40 * s - i * 6 * s, y + 12 * s + i * 10 * s)).join(''), TIMBER_D, 2, { opacity: 0.7 }),
    full ? path(range(9).map((i) => ell(x - 32 * s + i * 8 * s, y - 6 * s - (i % 3) * 5 * s, 6 * s, 7 * s)).join(''), ACORN, { stroke: SHADOW, 'stroke-width': 1.5 }) : g({})
  );
}

// ---------------------------------------------------------------------------------------------------------
// The hill, generations later (hub)

function hillLate(state: St): SVGGElement {
  const st = S['hill-late'].stones;
  const po = S['hill-late'].post;
  const ke = S['hill-late'].keeper;
  const sl = S['hill-late'].slope;
  const qp = S['hill-late']['quarry-path'];
  const rp = S['hill-late']['river-path'];
  const cp = S['hill-late']['circle-path'];
  const basketGiven = state.items.includes('basket') || state.used.includes('basket');
  const bankBuilt = (state.time?.stages['river-late'] ?? 0) > 0;
  const ccx = st.x + st.w / 2;
  const cbase = st.y + 200;
  // The circle on the crest, every stone standing, gorse between them.
  const ring = range(10).map((i) => {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    return { x: ccx + Math.cos(a) * 190, y: cbase - 30 + Math.sin(a) * 34, back: Math.sin(a) < 0, i };
  });
  const back = ring.filter((r) => r.back).map((r) => standing(r.x, r.y, 24, 46, r.i)).join('');
  const front = ring.filter((r) => !r.back).map((r) => standing(r.x, r.y, 32, 64, r.i)).join('');
  const gorse = range(12).map((i) => ell(ccx - 200 + i * 36 + hash(i, 3) * 10, cbase - 6 + hash(i, 4) * 16, 18, 10)).join('');
  // More round huts than in the elder's day, crowding the shoulders.
  const huts = [
    [470, 560, 140],
    [640, 620, 120],
    [1000, 600, 150],
    [300, 670, 110],
    [1150, 660, 120]
  ] as const;
  const walls = huts.map(([x, y, w]) => `M${x - w / 2} ${y}V${y - w * 0.32}H${x + w / 2}V${y}Z`).join('');
  const roofs = huts.map(([x, y, w]) => poly([[x - w / 2 - 12, y - w * 0.3], [x, y - w * 0.92], [x + w / 2 + 12, y - w * 0.3]])).join('');
  const doors = huts.map(([x, y, w]) => `M${x - w * 0.1} ${y}V${y - w * 0.2}Q${x} ${y - w * 0.28} ${x + w * 0.1} ${y - w * 0.2}V${y}Z`).join('');
  // The story post: painted bands, and low down the two strangers with their diamonds by a lying and a standing stone.
  const px = po.x + po.w / 2;
  const pb = po.y + po.h;
  const strangers = figure(px - 30, pb - 40, 0.7) + figure(px + 34, pb - 40, 0.7);
  const diamonds = poly([[px - 14, pb - 74], [px - 8, pb - 82], [px - 2, pb - 74], [px - 8, pb - 66]]) + poly([[px + 50, pb - 74], [px + 56, pb - 82], [px + 62, pb - 74], [px + 56, pb - 66]]);
  // The keeper: cloak, grey hair, the ringed staff.
  const kx = ke.x + ke.w / 2;
  const kb = ke.y + ke.h - 20;
  const cloak = `M${kx - 56} ${kb}Q${kx - 50} ${kb - 140} ${kx - 24} ${kb - 208}Q${kx} ${kb - 222} ${kx + 24} ${kb - 208}Q${kx + 50} ${kb - 140} ${kx + 56} ${kb}Z`;
  return g(
    { class: 'advb-hill-late' },
    sky('advb-hl', 330),
    path(`M0 520Q420 330 ${st.x - 40} 300Q${ccx} 240 ${st.x + st.w + 60} 300Q1520 340 1600 420V900H0Z`, GRASS),
    // Fields on every slope: strips of turned earth and stubble.
    path(range(6).map((i) => poly([[0, 700 + i * 34], [1600, 640 + i * 40], [1600, 656 + i * 40], [0, 716 + i * 34]])).join(''), EARTH, { opacity: 0.45 }),
    tufts(0, 1600, 440, 880, 50, 41),
    // The cracked slope under the circle.
    path(`M${sl.x} ${sl.y + 40}Q${sl.x + sl.w / 2} ${sl.y - 10} ${sl.x + sl.w} ${sl.y + 30}V${sl.y + sl.h}H${sl.x}Z`, GRASS_L, { opacity: 0.6 }),
    line(range(5).map((i) => `M${sl.x + 30 + i * 6} ${sl.y + 50 + i * 34}q${100 + hash(i, 6) * 60} -12 ${200 + hash(i, 7) * 120} 8q80 6 ${120 + i * 10} -4`).join(''), EARTH_D, 4),
    // The circle on the crest, overgrown.
    ellipse(ccx, cbase - 22, 220, 46, GRASS_D, { opacity: 0.45 }),
    path(back, STONE_D),
    path(gorse, GORSE, { opacity: 0.9 }),
    path(front, STONE, { stroke: SHADOW, 'stroke-width': 2 }),
    path(ring.filter((r) => !r.back).map((r) => ell(r.x - 4, r.y - 34, 9, 6)).join(''), LICHEN, { opacity: 0.8 }),
    line(`M${st.x + 30} ${cbase + 40}Q${ccx} ${cbase + 10} ${st.x + st.w - 30} ${cbase + 40}`, RIM, 2.5, { opacity: 0.8 }),
    // Huts.
    path(walls, '#9c7a52', { stroke: SHADOW, 'stroke-width': 2 }),
    path(roofs, THATCH, { stroke: '#6e5428', 'stroke-width': 2 }),
    path(doors, '#2d2114'),
    path(figure(860, 640, 0.8) + figure(1260, 620, 0.8) + figure(220, 700, 0.75), '#3b2c22'),
    // The story post.
    rect(px - 22, po.y, 44, po.h, TIMBER, { stroke: SHADOW, 'stroke-width': 3 }),
    line(range(6).map((i) => seg(px - 22, po.y + 30 + i * 42, px + 22, po.y + 40 + i * 42)).join(''), PAINT_RED, 5),
    line(range(5).map((i) => seg(px - 16, po.y + 50 + i * 42, px + 14, po.y + 56 + i * 42)).join(''), PAINT_BLACK, 3),
    path(strangers, PAINT_BLACK),
    path(diamonds, PAINT_RED),
    line(`M${px - 22} ${po.y}H${px + 22}`, RIM, 2.5),
    // The keeper with her staff; the seed basket at her side until she gives it.
    ellipse(kx, kb + 4, 70, 12, SHADOW, { opacity: 0.4 }),
    line(seg(kx + 60, kb, kx + 50, kb - 260), TIMBER_D, 7),
    line(range(5).map((i) => seg(kx + 44, kb - 220 + i * 12, kx + 58, kb - 218 + i * 12)).join(''), ROPE, 2),
    path(cloak, '#5f5a3c', { stroke: SHADOW, 'stroke-width': 2 }),
    ellipse(kx, kb - 236, 22, 26, '#c79a72', { stroke: SHADOW, 'stroke-width': 2 }),
    path(`M${kx - 24} ${kb - 238}Q${kx} ${kb - 280} ${kx + 24} ${kb - 238}Q${kx + 30} ${kb - 196} ${kx + 18} ${kb - 186}Q${kx + 14} ${kb - 236} ${kx} ${kb - 254}Q${kx - 14} ${kb - 236} ${kx - 18} ${kb - 186}Q${kx - 30} ${kb - 196} ${kx - 24} ${kb - 238}Z`, '#dcd8cf'),
    line(`M${kx - 24} ${kb - 208}Q${kx} ${kb - 222} ${kx + 24} ${kb - 208}`, RIM, 2.5),
    g({ class: 'advb-hill-late-basket', 'data-given': basketGiven ? 1 : 0 }, basketGiven ? g({}) : basketAt(kx - 100, kb - 40, false, 0.8)),
    // Paths: down to the quarry, down to the river bend (its willows once the bank is built), up across the slope.
    path(`M${qp.x - 20} ${qp.y + qp.h}L${qp.x - 20} ${qp.y + 90}L${qp.x + 60} ${qp.y + 70}L${qp.x + 150} ${qp.y + 96}L${qp.x + qp.w} ${qp.y + 120}V${qp.y + qp.h}Z`, ROCK),
    trail([[qp.x + 280, qp.y + 10], [qp.x + 170, qp.y + 60], [qp.x + 120, qp.y + 140]], 22),
    path(`M${rp.x} ${rp.y + rp.h}Q${rp.x + 120} ${rp.y + 140} ${rp.x + rp.w} ${rp.y + 120}V${rp.y + rp.h}Z`, WATER),
    g(
      { class: 'advb-hill-late-bank', 'data-built': bankBuilt ? 1 : 0 },
      bankBuilt ? line(range(6).map((i) => seg(rp.x + 40 + i * 40, rp.y + 150 - i * 4, rp.x + 34 + i * 40, rp.y + 100 - i * 4)).join(''), WILLOW, 6) : g({})
    ),
    trail([[rp.x + 10, rp.y + 10], [rp.x + 90, rp.y + 70], [rp.x + 150, rp.y + 130]], 22),
    trail([[cp.x + 40, cp.y + cp.h - 20], [cp.x + 120, cp.y + 140], [cp.x + 180, cp.y + 40]], 18)
  );
}

// ---------------------------------------------------------------------------------------------------------
// The quarry, generations later (time room: the oak lifts the basket)

/** The young oak per state: its foot, the top of its trunk, the crown's size, and where its fork (the basket) is. */
const OAK_AT: Readonly<Record<string, { top: readonly [number, number]; crown: readonly [number, number]; fork: readonly [number, number] }>> = {
  sapling: { top: [800, 560], crown: [50, 40], fork: [800, 640] },
  young: { top: [800, 400], crown: [110, 80], fork: [800, 520] },
  tall: { top: [800, 250], crown: [170, 90], fork: [800, 360] },
  old: { top: [960, 300], crown: [160, 80], fork: [880, 440] },
  fallen: { top: [1300, 690], crown: [150, 60], fork: [1080, 700] }
};
const OAK_FOOT: readonly [number, number] = [800, 720];

function quarryLate(state: St): SVGGElement {
  const oak = objectState(state, QUARRY_LATE, 'oak');
  const basket = objectState(state, QUARRY_LATE, 'seed-basket');
  const at = pick(OAK_AT, oak, OAK_AT['sapling'] as (typeof OAK_AT)[string]);
  const [tx, ty] = at.top;
  const [rx, ry] = at.crown;
  const [fx, fy] = at.fork;
  const you: readonly [number, number] = [1300, 770];
  const basketPos: Readonly<Record<string, readonly [number, number]>> = { ground: [1190, 720], fork: [fx, fy - 30], full: [fx, fy - 30], spilled: [940, 790], carried: [1250, 660] };
  const [bx, by] = pick(basketPos, basket, [1190, 720]);
  const strata = range(7).map((i) => `M0 ${340 + i * 40 + hash(i, 4) * 10}Q800 ${330 + i * 44} 1600 ${350 + i * 40}`).join('');
  return g(
    { class: 'advb-quarry-late' },
    defs(linear('advb-ql-sky', [[0, SKY_TOP], [1, SKY_LOW]]), linear('advb-ql-cleft', [[0, '#2a2117'], [1, '#0d0906']])),
    rect(0, 0, 1600, 900, 'url(#advb-ql-sky)'),
    // The overgrown cut walls and floor; brambles over the old tool marks.
    path('M0 300Q400 270 800 310T1600 290V720H0Z', '#9c937c'),
    line(strata, ROCK_D, 2.5, { opacity: 0.6 }),
    path(range(10).map((i) => ell(80 + i * 160 + hash(i, 5) * 40, 690 + hash(i, 6) * 20, 70, 26)).join(''), GRASS_D, { opacity: 0.8 }),
    path('M0 720H1600V900H0Z', '#8f8a6c'),
    tufts(0, 1600, 730, 890, 40, 51, GRASS_D),
    // The cleft, and the old slab across it where you stand, deep in moss.
    path('M700 740L760 730L1560 760L1600 800V830L1540 812L760 790L690 770Z', 'url(#advb-ql-cleft)'),
    path(poly([[1000, 744], [1500, 760], [1510, 812], [990, 800]]), STONE, { stroke: SHADOW, 'stroke-width': 3 }),
    path(range(8).map((i) => ell(1030 + i * 60, 760 + (i % 2) * 8, 28, 8)).join(''), LICHEN, { opacity: 0.9 }),
    // The brink above, and the last old oak leaning out from it, its acorns dropping into the cleft.
    path('M0 230H560L600 300H0Z', '#b7ad92'),
    line('M0 230H560', STONE_L, 3),
    path(trunk(140, 240, 600, 100, 36, 16), BARK, { stroke: SHADOW, 'stroke-width': 2 }),
    path(crown(640, 90, 300, 80, 9, 8), LEAF_D),
    path(crown(660, 78, 240, 60, 13, 6), LEAF, { opacity: 0.9 }),
    path(range(7).map((i) => ell(680 + (i % 2) * 30, 200 + i * 76, 5, 6)).join(''), ACORN),
    // The young oak, as its years have run.
    g(
      { class: 'advb-oak', 'data-state': oak },
      oak === 'fallen' ? ellipse(1050, 712, 260, 14, SHADOW, { opacity: 0.35 }) : ellipse(OAK_FOOT[0], OAK_FOOT[1] + 6, 50, 10, SHADOW, { opacity: 0.35 }),
      path(trunk(OAK_FOOT[0], OAK_FOOT[1], tx, ty, oak === 'sapling' ? 8 : 18, oak === 'sapling' ? 4 : 8), BARK, { stroke: SHADOW, 'stroke-width': 2 }),
      line(seg(fx, fy, fx - 40, fy - 50), BARK, oak === 'sapling' ? 4 : 8),
      path(crown(tx, ty, rx, ry, 21, oak === 'sapling' ? 4 : 7), oak === 'old' ? '#6f7a3c' : LEAF)
    ),
    // The seed basket: in your hands, riding in the fork (empty or full), spilled in the cleft, or in your arms.
    g(
      { class: 'advb-seed-basket', 'data-state': basket },
      basket === 'spilled'
        ? path(range(10).map((i) => ell(900 + i * 14, 790 + (i % 3) * 6, 6, 7)).join('') + poly([[960, 760], [1010, 770], [990, 800], [950, 790]]), ACORN, { stroke: SHADOW, 'stroke-width': 1.5 })
        : basketAt(bx, by, basket === 'full' || basket === 'carried', 0.8)
    ),
    // You, on the slab.
    g({ class: 'advb-you' }, ellipse(you[0], you[1], 60, 16, '#fff1c8', { opacity: 0.3 }), path(standingYou(you[0], you[1], 0.75), '#3b3129', { stroke: '#fff1c8', 'stroke-width': 2.5, 'stroke-linejoin': 'round' })),
    // The way back up: steps cut into the rock.
    line(range(5).map((i) => seg(40 + i * 26, 860 - i * 32, 100 + i * 26, 860 - i * 32)).join(''), STONE_L, 6),
    line('M30 870L170 710', RIM, 2.5, { opacity: 0.8 })
  );
}

// ---------------------------------------------------------------------------------------------------------
// The river bend, generations later (time room: two floods' silt behind the willows)

const SURFACE: Readonly<Record<string, number>> = { low: 470, rising: 420, flood: 350, ebbing: 440, spent: 490 };
/** Silt dabs on the old landing (computed per call: `art.ts` and this module import each other). */
const siltDabs = (): string => range(7).map((i) => ell(80 + i * 46, 306 + (i % 2) * 8, 26, 7)).join('');
const BANK_TOP: Readonly<Record<string, number>> = { cut: 640, silting: 630, silted: 620, building: 600, built: 590, washed: 690 };

function riverLate(state: St): SVGGElement {
  const fl = objectState(state, RIVER_LATE, 'bend-flood');
  const bank = objectState(state, RIVER_LATE, 'bank');
  const wi = objectState(state, RIVER_LATE, 'withies');
  const held = effectOf(state, RIVER_LATE, 'withies') === 'hold';
  const surface = pick(SURFACE, fl, 470);
  const top = pick(BANK_TOP, bank, 640);
  const layers = { cut: 0, silting: 1, silted: 1, building: 2, built: 2, washed: 0 }[bank] ?? 0;
  const stakes = range(7).map((i) => 400 + i * 76);
  const base = top - 10;
  const withies =
    wi === 'cuttings'
      ? line(stakes.map((x) => seg(x, base, x + 2, base - 54)).join(''), TIMBER, 6)
      : wi === 'rooted'
        ? g({}, line(stakes.map((x) => seg(x, base, x + 2, base - 60)).join(''), TIMBER, 6), path(stakes.map((x) => ell(x + 8, base - 56, 12, 7) + ell(x - 6, base - 44, 10, 6)).join(''), WILLOW))
        : wi === 'thicket'
          ? path(stakes.map((x) => ell(x, base - 40, 46, 38)).join(''), WILLOW, { stroke: LEAF_D, 'stroke-width': 2 })
          : g({}, line(stakes.map((x) => seg(x, base, x + 10, base - 230)).join(''), TIMBER_D, 6), path(stakes.map((x) => ell(x + 10, base - 230, 40, 60)).join(''), WILLOW, { stroke: LEAF_D, 'stroke-width': 2 }));
  return g(
    { class: 'advb-river-late' },
    sky('advb-rl', 260),
    // The far bank and the hill above.
    path('M0 300Q500 220 1000 260T1600 240V480H0Z', GRASS_D),
    tufts(0, 1600, 260, 330, 30, 61),
    // The river; its surface rises and falls with the flood.
    g({ class: 'advb-bend-flood', 'data-state': fl }, rect(0, surface, 1600, 720 - surface, WATER, { opacity: 0.95 }), line(range(6).map((i) => seg(200 + i * 230, surface + 30 + (i % 2) * 40, 280 + i * 230, surface + 26 + (i % 2) * 40)).join(''), FOAM, 2.5, { opacity: 0.6 })),
    path(`M640 ${surface + 60}H1600V720H640Z`, WATER_D, { opacity: 0.35 }),
    // The old landing upstream, half buried in silt, the people watching.
    path(pebbles(200, 280, 130, 26, 14, 31), STONE, { stroke: STONE_D, 'stroke-width': 2 }),
    path(siltDabs(), SILT, { opacity: 0.8 }),
    path(figure(150, 270, 0.8) + figure(230, 266, 0.8) + figure(300, 272, 0.75), '#3b2c22'),
    // The bank at the hill's foot: raw, with one or two layers of silt behind the fence, or cut back.
    g(
      { class: 'advb-bank', 'data-state': bank },
      path(`M0 ${top}Q500 ${top - 20} 1040 ${top + 10}L1100 900H0Z`, EARTH),
      line(range(4).map((i) => `M20 ${top + 30 + i * 40}Q520 ${top + 12 + i * 40} 1020 ${top + 40 + i * 40}`).join(''), EARTH_D, 3, { opacity: 0.7 }),
      layers > 0 ? path(`M360 ${top - 4}Q640 ${top - 18} 960 ${top - 2}V${top + 14}Q640 ${top + 2} 360 ${top + 14}Z`, SILT) : g({}),
      layers > 1 ? path(`M360 ${top - 22}Q640 ${top - 36} 960 ${top - 20}V${top - 6}Q640 ${top - 20} 360 ${top - 6}Z`, SILT, { stroke: EARTH_D, 'stroke-width': 1.5 }) : g({})
    ),
    tufts(0, 1000, top + 30, 880, 26, 63, GRASS_D),
    // The willow stakes, as their years have run; a held row gets a brace.
    g({ class: 'advb-withies', 'data-state': wi }, withies, held ? brace(628, base - 80, 300, 120) : g({})),
    // You, on the bank, and the path back up.
    g({ class: 'advb-you' }, path(standingYou(1180, 860, 0.7), '#3b3129', { stroke: '#fff1c8', 'stroke-width': 2.5, 'stroke-linejoin': 'round' })),
    trail([[200, 880], [120, 800], [60, 720]], 22)
  );
}

// ---------------------------------------------------------------------------------------------------------
// The slope below the circle (time room: a grove grown through generations, a year held)

const BLOCK_DROP: Readonly<Record<string, number>> = { creeping: 0, slumping: 50, sliding: 120, slid: 260, bound: 0 };

function circleLate(state: St): SVGGElement {
  // Once solved (the chapter's end), the wood stands and the slope is held.
  const solved = (state.time?.stages['circle-late'] ?? 0) > 0;
  const grove = solved ? 'wood' : objectState(state, CIRCLE_LATE, 'grove');
  const season = objectState(state, CIRCLE_LATE, 'seasons');
  const slip = solved ? 'bound' : objectState(state, CIRCLE_LATE, 'slip');
  const yearHeld = effectOf(state, CIRCLE_LATE, 'seasons') === 'hold';
  const gr = S['circle-late'].grove;
  const st = S['circle-late'].stones;
  const yr = S['circle-late'].year;
  const sl = S['circle-late'].slope;
  const drop = pick(BLOCK_DROP, slip, 0);
  // The circle above, the outer stones leaning towards the slope; the raised one with its scratched diamond.
  const stones = range(7).map((i) => standing(st.x + 50 + i * 90, st.y + 200, 40, 90 - (i % 2) * 14, i + 3)).join('');
  const hx = yr.x + yr.w / 2;
  const hb = yr.y + yr.h - 10;
  const boughs = seg(hx, hb, hx, hb - 120) + seg(hx, hb - 90, hx - 70, hb - 170) + seg(hx, hb - 110, hx + 80, hb - 180) + seg(hx, hb - 120, hx + 10, hb - 210);
  const leaves = crown(hx, hb - 160, 120, 70, 71, 6);
  const dots = (count: number, seed: number, r: number): string => range(count).map((i) => ell(hx - 110 + hash(i, seed) * 220, hb - 220 + hash(i, seed + 1) * 120, r, r)).join('');
  const hawthorn =
    season === 'winter'
      ? line(boughs + seg(hx - 70, hb - 170, hx - 100, hb - 200) + seg(hx + 80, hb - 180, hx + 110, hb - 210), BARK, 5)
      : g(
          {},
          path(leaves, season === 'autumn' ? '#8a7a3a' : LEAF, { opacity: season === 'autumn' ? 0.7 : 1 }),
          season === 'summer' ? path(dots(18, 73, 7), BLOSSOM) : season === 'autumn' ? path(dots(22, 75, 6), BERRY) : g({})
        );
  const rows = range(5).map((i) => gr.x + 60 + i * 140);
  const groveArt =
    grove === 'bare'
      ? line(range(4).map((i) => seg(gr.x + 20, gr.y + 80 + i * 50, gr.x + gr.w - 20, gr.y + 60 + i * 50)).join(''), EARTH_D, 3, { opacity: 0.6 })
      : grove === 'seeded'
        ? path(rows.flatMap((x) => range(3).map((k) => ell(x + k * 20, gr.y + 200 + k * 10, 6, 7))).join(''), ACORN)
        : grove === 'seedlings'
          ? line(rows.map((x) => seg(x, gr.y + 220, x, gr.y + 190) + seg(x, gr.y + 196, x + 12, gr.y + 186) + seg(x, gr.y + 200, x - 12, gr.y + 192)).join(''), LEAF, 4)
          : grove === 'saplings'
            ? g({}, line(rows.map((x) => seg(x, gr.y + 240, x, gr.y + 140)).join(''), BARK, 6), path(rows.map((x) => ell(x, gr.y + 130, 36, 30)).join(''), LEAF))
            : g({}, path(rows.map((x) => trunk(x, gr.y + 260, x, gr.y + 80, 14, 7)).join(''), BARK), path(rows.map((x, i) => crown(x, gr.y + 60, 90, 60, 81 + i, 5)).join(''), LEAF_D));
  return g(
    { class: 'advb-circle-late' },
    sky('advb-cl', 300),
    path('M0 300Q600 200 1600 260V900H0Z', GRASS),
    tufts(0, 1600, 300, 880, 40, 91),
    // The circle on the crest.
    path(stones, STONE, { stroke: SHADOW, 'stroke-width': 2 }),
    line(seg(st.x + 400, st.y + 150, st.x + 410, st.y + 140) + seg(st.x + 410, st.y + 140, st.x + 420, st.y + 150) + seg(st.x + 420, st.y + 150, st.x + 410, st.y + 160) + seg(st.x + 410, st.y + 160, st.x + 400, st.y + 150), STONE_D, 2.5),
    path(range(8).map((i) => ell(st.x + 40 + i * 80, st.y + 206, 26, 10)).join(''), GORSE, { opacity: 0.85 }),
    // The hawthorn on the crest shows the season; a held year gets a brace.
    g({ class: 'advb-seasons', 'data-state': season }, line(boughs, BARK, 8), hawthorn, yearHeld ? brace(hx, hb - 130, 140, 120) : g({})),
    // The grove ground across the slope, as its generations have run.
    g(
      { class: 'advb-grove', 'data-state': grove },
      path(`M${gr.x} ${gr.y + 70}Q${gr.x + gr.w / 2} ${gr.y + 20} ${gr.x + gr.w} ${gr.y + 60}L${gr.x + gr.w - 30} ${gr.y + gr.h}Q${gr.x + gr.w / 2} ${gr.y + gr.h + 20} ${gr.x + 20} ${gr.y + gr.h - 10}Z`, EARTH, { opacity: grove === 'bare' ? 0.45 : 0.3 }),
      groveArt
    ),
    // The slope's loose block: sitting, slumped, sliding, down over the fields, or held by roots.
    path(`M${sl.x} ${sl.y + 60}L${sl.x + sl.w} ${sl.y + 20}`, 'none', { stroke: EARTH_D, 'stroke-width': 5, 'stroke-dasharray': '18 10' }),
    g(
      { class: 'advb-slip', 'data-state': slip, transform: `translate(0 ${drop})` },
      path(poly([[sl.x + 20, sl.y + 70], [sl.x + sl.w - 20, sl.y + 30], [sl.x + sl.w - 10, sl.y + 250], [sl.x + 30, sl.y + 290]]), EARTH, { stroke: EARTH_D, 'stroke-width': 4 }),
      path(poly([[sl.x + 20, sl.y + 70], [sl.x + sl.w - 20, sl.y + 30], [sl.x + sl.w - 18, sl.y + 60], [sl.x + 24, sl.y + 100]]), GRASS),
      line(range(3).map((i) => seg(sl.x + 60 + i * 120, sl.y + 90 - i * 12, sl.x + 80 + i * 120, sl.y + 260 - i * 12)).join(''), EARTH_D, 3),
      slip === 'bound' ? line(range(5).map((i) => `M${sl.x + 40 + i * 80} ${sl.y + 80}q20 60 -10 120q-20 40 10 80`).join(''), BARK, 4) : g({})
    ),
    // The fields below, the people standing back at their edge.
    path('M0 780Q800 740 1600 770V900H0Z', EARTH, { opacity: 0.6 }),
    path(figure(1000, 790, 0.8) + figure(1060, 786, 0.8) + figure(1110, 792, 0.75), '#3b2c22'),
    g({ class: 'advb-you' }, path(standingYou(300, 820, 0.7), '#3b3129', { stroke: '#fff1c8', 'stroke-width': 2.5, 'stroke-linejoin': 'round' })),
    trail([[200, 880], [120, 820], [60, 760]], 20)
  );
}

export const BRONZE_LATE_ART: Readonly<Record<string, (state: St) => SVGGElement>> = {
  'hill-late': hillLate,
  'quarry-late': quarryLate,
  'river-late': riverLate,
  'circle-late': circleLate
};
