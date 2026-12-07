import { svg, type AdventureState } from '@wp/adventure-engine';
import {
  BLACK_WATER,
  CARRIED_GLOW,
  COLD_LIGHT,
  ECHO,
  LAKE,
  LAKE_GLINT,
  LAKE_LINE,
  RIM,
  VIGNETTE,
  cracks,
  defs,
  ell,
  armsRelief,
  ellipse,
  flagstones,
  g,
  has,
  hash,
  isSet,
  line,
  linear,
  masonry,
  path,
  pebbles,
  r1,
  radial,
  range,
  rect,
  ripples,
  seg,
  toward
} from './art';
import { LATE_SHAPES } from './late';

/**
 * Adventure A, chapters 8–9 (first half): the old shafts below the town and the echo halls. Same paper-diorama
 * style as `art.ts` (layered flat shapes, texture batched into few paths, a warm rim light only on hotspot
 * objects). The older people's site is cut into warm brown rock and carved with three signs (wave, tower, key)
 * drawn as shapes, never letters; the echo halls are lit by cold lake light.
 *
 * Note: `art.ts` imports this module, so nothing imported from `./art` may be used at module level here (only
 * inside the scene functions); the colour literals below are plain strings for that reason.
 */

type Stop = readonly [number, string, number?];
type Pt = readonly [number, number];

// The rock of the old site: warm brown-grey, cut by hand.
const ROCK = '#4a443b';
const ROCK_DARK = '#2c2823';
const ROCK_DEEP = '#14120f';
const ROCK_LIT = '#9a907c';
const ROCK_JOINT = '#1d1a16';
const CARVE = '#1b1815'; // a carved groove
const CARVE_LIT = '#b4a88f'; // its lit lower edge
const DUST = '#6a6152';
const DUST_LIT = '#a89c86';
const RELIEF_FACE = '#6f685b'; // the turning stones
const RELIEF_LIT = '#c9bea4';
// The blind guardian: smooth grey stone.
const GUARD_LIT = '#c6c8c5';
const GUARD_DARK = '#3f4244';
const RUBBLE = '#6d665b'; // the loose stones (pebbles) by the gallery wall
// The echo hall: bronze mirrors, a crystal.
const BRONZE = '#9a6a34';
const BRONZE_DARK = '#4e3417';
const BRONZE_LIT = '#e8bd7c';
const CRYSTAL_DARK = '#2e2b3d';
const CRYSTAL_FACET = '#4a4662';
const CRYSTAL_LIT = '#c9f2e6';
const ECHO_LIT = '#eef6fa';
const HALL_JOINT = '#22262b';
const HALL_LIT = '#8f98a3';
// The warden's shade: blue-grey, colder than the clerk.
const WARDEN = '#9aa6bd';
const WARDEN_LIT = '#e2e8f5';
const WARDEN_DARK = '#3c4458';
const WARDEN_EYE = '#f4f8ff';
const DRESSED = '#3d3a3a'; // the council's dressed masonry
const DRESSED_JOINT = '#1f1d1e';
const DRESSED_LIT = '#8d8784';
const GATE_IRON = '#24272c';
const GATE_LIT = '#6f7680';

// ---------------------------------------------------------------------------------------------------------
// Shared bits of the old site: the three signs, notches, tool marks, spirals.

/** One of the three signs of the old people, centred on (x, y), about 2s tall: 0 wave, 1 tower, 2 key (stroke paths). */
function signD(kind: number, x: number, y: number, s: number): string {
  if (kind === 0) {
    const row = (yy: number, n: number, x0: number): string =>
      `M${r1(x0)} ${r1(yy)}` + range(n).map((i) => `q${r1(s / 4)} ${r1((i % 2 ? 1 : -1) * s * 0.34)} ${r1(s / 2)} 0`).join('');
    return row(y - s * 0.5, 4, x - s) + row(y + s * 0.05, 4, x - s) + row(y + s * 0.6, 4, x - s);
  }
  if (kind === 1) {
    const m = s * 0.22;
    const x0 = x - s * 0.55;
    const top = y - s * 0.75;
    const low = y - s * 0.5;
    return (
      `M${r1(x0)} ${r1(y + s)}V${r1(top)}h${r1(m)}V${r1(low)}h${r1(m)}V${r1(top)}h${r1(m)}V${r1(low)}h${r1(m)}V${r1(top)}h${r1(m)}V${r1(y + s)}Z` +
      `M${r1(x - s * 0.17)} ${r1(y + s)}V${r1(y + s * 0.6)}a${r1(s * 0.17)} ${r1(s * 0.17)} 0 0 1 ${r1(s * 0.34)} 0V${r1(y + s)}` +
      seg(x, y - s * 0.25, x, y + s * 0.15)
    );
  }
  return (
    ell(x, y - s * 0.55, s * 0.3, s * 0.3) +
    seg(x, y - s * 0.25, x, y + s) +
    `M${r1(x)} ${r1(y + s * 0.5)}h${r1(s * 0.36)}v${r1(s * 0.18)}h${r1(-s * 0.16)}v${r1(s * 0.14)}h${r1(s * 0.16)}v${r1(s * 0.18)}h${r1(-s * 0.36)}`
  );
}

/** A row of n vertical notches centred on x, from y down h. */
const notchD = (n: number, x: number, y: number, h: number, gap = 14): string =>
  range(n)
    .map((i) => seg(x + (i - (n - 1) / 2) * gap, y, x + (i - (n - 1) / 2) * gap, y + h))
    .join('');

/** A groove cut into stone: a dark cut and its lit lower lip. */
const incised = (d: string, w: number): SVGElement[] => [
  line(d, ROCK_DEEP, w + 2.5, { opacity: 0.45 }),
  line(d, CARVE, w),
  line(d, CARVE_LIT, Math.max(1, r1(w * 0.3)), { transform: 'translate(1.2 1.8)', opacity: 0.45 })
];

/** A sign standing proud of the stone: its cast shadow, the raised band and a lit upper edge. */
const raised = (d: string, w: number, face: string, lit: string): SVGElement[] => [
  line(d, ROCK_DEEP, w, { transform: 'translate(3 4)', opacity: 0.65 }),
  line(d, face, w),
  line(d, lit, 1.8, { transform: 'translate(-1.6 -1.8)', opacity: 0.75 })
];

/** Short slanted chisel marks, in loose rows. */
function toolMarks(x0: number, x1: number, y0: number, y1: number, count: number, seed: number, len = 10): string {
  return range(count)
    .map((i) => {
      const x = x0 + (x1 - x0) * hash(i, seed);
      const y = y0 + (y1 - y0) * hash(i, seed + 1);
      const l = len * (0.6 + hash(i, seed + 2) * 0.8);
      const a = 0.5 + hash(i, seed + 3) * 0.5;
      return `M${r1(x)} ${r1(y)}l${r1(l * a)} ${r1(l)}`;
    })
    .join('');
}

/** A carved spiral: `turns` turns out to radius r. */
function spiralD(cx: number, cy: number, r: number, turns: number, dir = 1): string {
  const n = Math.round(turns * 14);
  return range(n + 1)
    .map((i) => {
      const t = i / n;
      const a = dir * t * turns * Math.PI * 2;
      return `${i ? 'L' : 'M'}${r1(cx + Math.cos(a) * r * t)} ${r1(cy + Math.sin(a) * r * t)}`;
    })
    .join('');
}

/** A boot print in the dust, toe to the right. */
const bootD = (x: number, y: number, s: number): string =>
  `M${r1(x - 4 * s)} ${r1(y - 3.6 * s)}Q${r1(x + 22 * s)} ${r1(y - 6.5 * s)} ${r1(x + 20 * s)} ${r1(y)}Q${r1(x + 22 * s)} ${r1(y + 6.5 * s)} ${r1(x - 4 * s)} ${r1(y + 3.6 * s)}Z` + ell(x - 13 * s, y, 6 * s, 4.2 * s);

/** A plain box path. */
const box2 = (x: number, y: number, w: number, h: number): string => `M${r1(x)} ${r1(y)}h${r1(w)}v${r1(h)}h${r1(-w)}Z`;

/** A rough block outline around (cx, cy), half-sizes w/h, jittered by seed. */
function blockD(cx: number, cy: number, w: number, h: number, seed: number): string {
  const j = (k: number): number => (hash(k, seed) - 0.5) * 0.3;
  return (
    `M${r1(cx - w * (1 + j(1)))} ${r1(cy + h * (0.6 + j(2)))}` +
    `L${r1(cx - w * (0.8 + j(3)))} ${r1(cy - h * (0.7 + j(4)))}` +
    `L${r1(cx + w * (0.1 + j(5)))} ${r1(cy - h * (1 + j(6)))}` +
    `L${r1(cx + w * (0.9 + j(7)))} ${r1(cy - h * (0.5 + j(8)))}` +
    `L${r1(cx + w * (1 + j(9)))} ${r1(cy + h * (0.6 + j(10)))}` +
    `L${r1(cx)} ${r1(cy + h * (1 + j(11)))}Z`
  );
}

const userRadial = (id: string, cx: number, cy: number, r: number, stops: readonly Stop[]): SVGRadialGradientElement => {
  const grad = svg('radialGradient', { id, gradientUnits: 'userSpaceOnUse', cx, cy, r });
  for (const [offset, color, opacity] of stops) grad.append(svg('stop', { offset, 'stop-color': color, 'stop-opacity': opacity ?? 1 }));
  return grad;
};

// ---------------------------------------------------------------------------------------------------------
// Chapter 8: the shaft mouth

function shaftMouth(): SVGGElement {
  const s = LATE_SHAPES['shaft-mouth'];
  const cv = s.carving;
  const dr = s['relief-door'];
  // The round chamber: the floor meets the wall along a curve that rises to the back.
  const joint = (x: number): number => {
    const t = (x + 20) / 1640;
    return 780 - 440 * t * (1 - t);
  };
  // Courses of the round wall: sagging above eye level (470), arching below it.
  const strata = [30, 96, 160, 226, 300, 380, 520, 590]
    .map((c, i) => {
      const side = c < 470 ? c - (470 - c) * 0.7 : c + (c - 470) * 0.9;
      return `M-20 ${r1(side + hash(i, 8001) * 10)}Q800 ${r1(2 * c - side)} 1620 ${r1(side - hash(i, 8002) * 10)}`;
    })
    .join('');
  const channels = range(15)
    .map((i) => {
      const x = 30 + i * 112 + hash(i, 8003) * 40;
      return `M${r1(x)} -10Q${r1(x + (hash(i, 8004) - 0.5) * 24)} 300 ${r1(x + (hash(i, 8005) - 0.5) * 10)} ${r1(joint(x))}`;
    })
    .join('');

  // The carving: a sunken field in a rough frame, the three signs stacked (wave at the bottom) with their notches.
  const frame = `M${cv.x + 8} ${cv.y + 6}L${cv.x + cv.w - 6} ${cv.y}L${cv.x + cv.w} ${cv.y + cv.h - 4}L${cv.x + 2} ${cv.y + cv.h}Z`;
  const fx0 = cv.x + 36;
  const fx1 = cv.x + cv.w - 34;
  const fy0 = cv.y + 24;
  const fy1 = cv.y + cv.h - 22;
  const rows: readonly (readonly [number, number])[] = [
    [0, 372],
    [1, 280],
    [2, 188]
  ];
  const signs = rows.map(([k, y]) => signD(k, 800, y - 8, 30)).join('');
  const notches = rows.map(([k, y]) => notchD(k + 1, 800, y + 30, 14, 16)).join('');
  const sideSpirals = [210, 290, 370].map((y, i) => spiralD(640, y, 28, 2.2, i % 2 ? -1 : 1) + spiralD(960, y, 28, 2.2, i % 2 ? 1 : -1)).join('');
  const zigzag = [700, 900]
    .map((x) => `M${x} ${fy0 + 8}` + range(13).map((i) => `L${x + (i % 2 ? 10 : -10)} ${fy0 + 8 + (i + 1) * 18}`).join(''))
    .join('');
  const chips = range(9)
    .map((i) => {
      const x = fx0 + (fx1 - fx0) * hash(i, 8006);
      const y = fy0 + (fy1 - fy0) * hash(i, 8007);
      return `M${r1(x)} ${r1(y)}l${r1(6 + hash(i, 8008) * 10)} 3l-4 ${r1(5 + hash(i, 8009) * 6)}Z`;
    })
    .join('');

  // The doorway: a trapezoid between two great uprights, a lintel and a relieving triangle above it.
  const bl = [dr.x + 82, 740] as const;
  const br = [dr.x + 218, 740] as const;
  const tl = [dr.x + 100, 420] as const;
  const tr = [dr.x + 200, 420] as const;
  const opening = `M${bl[0]} ${bl[1]}L${tl[0]} ${tl[1]}L${tr[0]} ${tr[1]}L${br[0]} ${br[1]}Z`;
  const uprights =
    `M${dr.x + 24} 748L${bl[0]} ${bl[1]}L${tl[0]} ${tl[1]}L${dr.x + 50} 410Z` +
    `M${br[0]} ${br[1]}L${dr.x + 280} 748L${dr.x + 252} 410L${tr[0]} ${tr[1]}Z`;
  const lintel = `M${dr.x + 20} 414L${dr.x + 290} 406L${dr.x + 298} 334L${dr.x + 16} 344Z`;
  const relieving = `M${dr.x + 70} 340L${dr.x + 150} 270L${dr.x + 230} 336Z`;
  const corbels = range(4)
    .map((i) => seg(dr.x + 70 + i * 20, 340 - i * 17.5, dr.x + 230 - i * 20, 336 - i * 16.5))
    .join('');
  const slab = `M${dr.x + 282} 752L${dr.x + 334} 748L${dr.x + 352} 430L${dr.x + 300} 424Z`;

  // The floor: dust drifts, a stone-ringed shaft, the century-old footprints to the doorway.
  const prints = range(12)
    .map((i) => {
      const t = (i + 0.5) / 12;
      const x = (1 - t) ** 3 * 700 + 3 * (1 - t) ** 2 * t * 880 + 3 * (1 - t) * t * t * 1100 + t ** 3 * (dr.x + 150);
      const y = (1 - t) ** 3 * 905 + 3 * (1 - t) ** 2 * t * 820 + 3 * (1 - t) * t * t * 770 + t ** 3 * 752;
      const k = 1.3 - 0.65 * t;
      return bootD(x, y + (i % 2 ? 9 : -9) * k, k);
    })
    .join('');
  const shaftRing = range(16)
    .map((i) => {
      const a = (i / 16) * Math.PI * 2;
      return seg(330 + Math.cos(a) * 148, 822 + Math.sin(a) * 40, 330 + Math.cos(a) * 176, 822 + Math.sin(a) * 52);
    })
    .join('');

  return g(
    { class: 'adva-shaft-mouth' },
    defs(
      linear('adva-sm-wall', [[0, '#191714'], [0.3, '#36312a'], [0.72, '#4d463c'], [1, '#3a352e']]),
      linear('adva-sm-floor', [[0, '#4f483d'], [1, '#262220']]),
      linear('adva-sm-door', [[0, '#040404'], [0.7, '#100e0b'], [1, '#1d1a15']]),
      linear('adva-sm-shaft', [[0, '#020203'], [1, '#2a2620']]),
      radial('adva-sm-hole', [[0, '#020203'], [0.7, '#0b0a09'], [1, '#221f1a']]),
      radial('adva-sm-lamp', CARRIED_GLOW),
      radial('adva-sm-vignette', VIGNETTE)
    ),
    rect(0, 0, 1600, 900, ROCK_DEEP),
    // The round wall, cut by hand: courses, chisel channels, tool marks and cracks.
    path('M-20 -20H1620V780Q800 560 -20 780Z', 'url(#adva-sm-wall)'),
    line(strata, ROCK_JOINT, 2.2, { opacity: 0.75, 'stroke-dasharray': '160 14 60 22' }),
    line(strata, ROCK_LIT, 1, { opacity: 0.18, transform: 'translate(0 3)' }),
    line(channels, ROCK_JOINT, 1.6, { opacity: 0.45 }),
    line(toolMarks(0, 1600, 0, 700, 260, 8010), ROCK_JOINT, 1.4, { opacity: 0.5 }),
    line(toolMarks(0, 1600, 0, 700, 120, 8011, 8), ROCK_LIT, 1, { opacity: 0.16 }),
    line(cracks(20, 1580, 80, 640, 10, 8012), ROCK_DEEP, 1.3, { opacity: 0.7 }),
    // Old shafts: two in the vault, a round one in the left wall with footholds below it, one high on the right.
    ellipse(330, 74, 104, 34, ROCK_DARK),
    ellipse(330, 68, 92, 27, 'url(#adva-sm-hole)'),
    ellipse(338, 58, 56, 15, '#08080a'),
    ellipse(342, 52, 28, 7, '#020203'),
    line('M238 72A92 27 0 0 0 422 72', ROCK_LIT, 1.6, { opacity: 0.45 }),
    ellipse(1040, 30, 130, 40, ROCK_DARK),
    ellipse(1040, 24, 118, 32, 'url(#adva-sm-hole)'),
    ellipse(1050, 12, 70, 16, '#050506'),
    line('M922 28A118 32 0 0 0 1158 28', ROCK_LIT, 1.6, { opacity: 0.45 }),
    path('M66 452Q60 350 150 344Q240 350 236 452Q236 556 150 562Q66 556 66 452Z', ROCK_DARK),
    ellipse(150, 452, 74, 98, 'url(#adva-sm-hole)'),
    ellipse(162, 450, 44, 62, '#060607'),
    line('M78 470Q80 548 150 552Q214 546 224 470', ROCK_LIT, 1.6, { opacity: 0.4 }),
    path(range(4).map((i) => box2(124 + (i % 2) * 40, 586 + i * 44, 20, 9)).join(''), '#0d0c0a'),
    line(range(4).map((i) => seg(124 + (i % 2) * 40, 596 + i * 44, 144 + (i % 2) * 40, 596 + i * 44)).join(''), ROCK_LIT, 1.2, { opacity: 0.4 }),
    ellipse(1560, 236, 52, 66, ROCK_DARK),
    ellipse(1564, 236, 42, 56, 'url(#adva-sm-hole)'),
    // The floor.
    path('M-20 780Q800 560 1620 780V920H-20Z', 'url(#adva-sm-floor)'),
    line('M-20 780Q800 560 1620 780', ROCK_DEEP, 4, { opacity: 0.7 }),
    line('M-20 786Q800 568 1620 786', DUST_LIT, 1.4, { opacity: 0.3 }),
    line(ripples(40, 1560, 700, 900, 26, 8013), DUST_LIT, 1.2, { opacity: 0.22 }),
    path(pebbles(0, 1600, 690, 900, 46, 8014, 6), DUST),
    path(pebbles(0, 1600, 690, 900, 46, 8014, 6), ROCK_DEEP, { opacity: 0.35, transform: 'translate(1 2)' }),
    path(blockD(80, 700, 46, 24, 8015) + blockD(1520, 770, 60, 30, 8016) + blockD(560, 690, 30, 16, 8017), ROCK),
    line(blockD(80, 700, 46, 24, 8015) + blockD(1520, 770, 60, 30, 8016) + blockD(560, 690, 30, 16, 8017), ROCK_LIT, 1.2, { opacity: 0.45 }),
    // The floor shaft, ringed with worn stones.
    ellipse(330, 826, 182, 56, ROCK_DARK),
    ellipse(330, 822, 176, 52, ROCK),
    line(shaftRing, ROCK_JOINT, 1.8),
    ellipse(330, 822, 148, 40, 'url(#adva-sm-shaft)'),
    path('M182 822A148 40 0 0 1 478 822Q330 800 182 822Z', '#2c2822', { opacity: 0.9 }),
    ellipse(338, 830, 96, 22, '#030304'),
    line('M156 836A176 52 0 0 0 506 836', ROCK_LIT, 1.8, { opacity: 0.45 }),
    // Footprints: one man's, a century old.
    line('M700 905C880 820 1100 770 1330 752', DUST_LIT, 40, { opacity: 0.06 }),
    line(prints, DUST_LIT, 2.4, { opacity: 0.35, transform: 'translate(0 1.8)' }),
    path(prints, '#16130f', { opacity: 0.8 }),
    // Shards of an old clay pot by the wall.
    path('M620 712l22 -10l10 14l-20 8Z M660 720l16 -4l4 10l-14 4Z M600 726q14 -12 26 -2l-6 8Z', '#7a5a40'),
    line('M622 711l20 -9M662 719l14 -4', '#b08a66', 1.2, { opacity: 0.6 }),
    // The carving.
    path(frame, '#4f483d'),
    line(toolMarks(cv.x, cv.x + cv.w, cv.y, cv.y + cv.h, 40, 8018, 7), ROCK_JOINT, 1.2, { opacity: 0.5 }),
    path(`M${fx0} ${fy0}H${fx1}V${fy1}H${fx0}Z`, '#39342c'),
    line(`M${fx0} ${fy1}V${fy0}H${fx1}`, ROCK_DEEP, 5, { opacity: 0.7 }),
    line(`M${fx0} ${fy1}H${fx1}V${fy0}`, ROCK_LIT, 2, { opacity: 0.45 }),
    ...incised(sideSpirals + zigzag, 3.4),
    ...incised(signs, 6),
    ...incised(notches, 5),
    path(chips, '#221e19', { opacity: 0.8 }),
    line(cracks(fx0, fx1, fy0 + 20, fy1 - 20, 4, 8019), ROCK_DEEP, 1.2, { opacity: 0.8 }),
    line(range(3).map((i) => seg(fx0 + 4, fy1 - 2 - i * 92, fx1 - 4, fy1 - 2 - i * 92)).join(''), DUST_LIT, 1.4, { opacity: 0.25 }),
    line(frame, RIM, 2, { opacity: 0.6 }),
    // The doorway, and the slab that once sealed it, leaning aside.
    path(opening, 'url(#adva-sm-door)'),
    path(`M${dr.x + 126} 740V612h36v128Z`, '#1c1915'),
    line(signD(0, dr.x + 144, 660, 12), '#2e2a24', 2),
    path(`M${dr.x + 60} 748L${dr.x + 240} 748L${dr.x + 230} 762L${dr.x + 70} 762Z`, '#5c5447'),
    path(uprights, ROCK),
    line(toolMarks(dr.x + 20, dr.x + 280, 420, 740, 34, 8020, 9), ROCK_JOINT, 1.3, { opacity: 0.55 }),
    path(lintel, '#554e43'),
    path(relieving, '#0a0908'),
    line(corbels, ROCK, 6),
    line(spiralD(dr.x + 150, 316, 12, 1.6), CARVE_LIT, 1.4, { opacity: 0.5 }),
    line(lintel, ROCK_JOINT, 2),
    path(slab, '#5a5246'),
    line(toolMarks(dr.x + 284, dr.x + 346, 440, 740, 16, 8021, 8), ROCK_JOINT, 1.2, { opacity: 0.6 }),
    line(`M${dr.x + 300} 424L${dr.x + 282} 752`, ROCK_LIT, 1.4, { opacity: 0.45 }),
    line(`M${bl[0]} ${bl[1]}L${tl[0]} ${tl[1]}L${tr[0]} ${tr[1]}L${br[0]} ${br[1]}M${dr.x + 20} 414L${dr.x + 16} 344L${dr.x + 298} 334`, RIM, 2, { opacity: 0.65 }),
    ellipse(760, 900, 780, 400, 'url(#adva-sm-lamp)'),
    rect(0, 0, 1600, 900, 'url(#adva-sm-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 8: the relief hall

function reliefHall(state: Readonly<AdventureState>): SVGGElement {
  const s = LATE_SHAPES['relief-hall'];
  const V = [800, 400] as const;
  const wall = { x0: 150, x1: 1450, top: 110, base: 540 };
  const sideAt = (x: number, y: number, tx: number): number => V[1] + (y - V[1]) * ((tx - V[0]) / (x - V[0]));
  const lTop = sideAt(wall.x0, wall.top, -20);
  const lBase = sideAt(wall.x0, wall.base, -20);
  // Ceiling slabs and side-wall courses, running to the vanishing point.
  const k = (-20 - V[1]) / (wall.top - V[1]);
  const ceilJoints = range(11)
    .map((i) => {
      const x = wall.x0 + i * 130;
      return seg(x, wall.top, V[0] + (x - V[0]) * k, -20);
    })
    .join('');
  const sideCourses = range(7)
    .map((i) => {
      const y = wall.top + ((i + 1) * (wall.base - wall.top)) / 8;
      return seg(wall.x0, y, -20, sideAt(wall.x0, y, -20)) + seg(wall.x1, y, 1620, sideAt(wall.x1, y, 1620));
    })
    .join('');
  // A worn frieze of the three signs along the back wall.
  const frieze = range(18)
    .map((i) => signD(i % 3, 196 + i * 71, 160, 13))
    .join('');

  const stones = (['stone-1', 'stone-2', 'stone-3'] as const).map((id, i) => {
    const sh = s[id];
    const cx = sh.x + sh.w / 2;
    const sign = (((state.flags[`relief-${i + 1}`] ?? 0) % 3) + 3) % 3;
    const face = `M${cx - 86} 596L${cx - 74} 284L${cx + 74} 284L${cx + 86} 596Z`;
    const cap = `M${cx - 86} 286L${cx - 82} 264Q${cx} 250 ${cx + 82} 264L${cx + 86} 286Z`;
    const side = i === 0 ? `M${cx + 86} 596L${cx + 74} 284L${cx + 98} 278L${cx + 110} 586Z` : i === 2 ? `M${cx - 86} 596L${cx - 74} 284L${cx - 98} 278L${cx - 110} 586Z` : '';
    const sideHint = i === 0 ? `M${cx + 92} 400q8 -12 12 -4M${cx + 94} 440q8 -12 12 -4M${cx + 96} 360V330` : `M${cx - 92} 400q-8 -12 -12 -4M${cx - 94} 360V330h-8`;
    const drumFront = `M${cx - 104} 598V630A104 18 0 0 0 ${cx + 104} 630V598A104 18 0 0 1 ${cx - 104} 598Z`;
    return g(
      {},
      line(ell(cx, 636, 128, 26), ROCK_DEEP, 3, { opacity: 0.55 }),
      line(ell(cx, 638, 116, 22), DUST_LIT, 1, { opacity: 0.2 }),
      path(drumFront, '#3a352d'),
      ellipse(cx, 598, 104, 18, '#575045'),
      ...incised(notchD(i + 1, cx, 606, 18, 16), 4),
      ...(side ? [path(side, '#3e3931'), line(sideHint, CARVE, 3, { opacity: 0.7 })] : []),
      path(face, 'url(#adva-rh-stone)'),
      path(cap, '#7a7264'),
      line(`M${cx - 82} 286H${cx + 82}`, ROCK_DEEP, 3, { opacity: 0.6 }),
      line(toolMarks(cx - 70, cx + 60, 300, 580, 26, 8100 + i * 7, 8), ROCK_JOINT, 1.2, { opacity: 0.5 }),
      line(cracks(cx - 60, cx + 40, 300, 560, 2, 8110 + i), ROCK_DEEP, 1.1, { opacity: 0.6 }),
      ...incised(`M${cx - 70} 580L${cx - 60} 300H${cx + 60}L${cx + 70} 580Z`, 2.4),
      ...raised(signD(sign, cx, 430, 64), 12, RELIEF_FACE, RELIEF_LIT),
      line(face + cap, RIM, 2, { opacity: 0.6 })
    );
  });

  // The slab in the floor.
  const dr = s.door;
  const slab = `M${dr.x + 36} 676H${dr.x + dr.w - 36}L${dr.x + dr.w - 8} 848H${dr.x + 8}Z`;
  const slabIn = `M${dr.x + 50} 686H${dr.x + dr.w - 50}L${dr.x + dr.w - 26} 836H${dr.x + 26}Z`;
  const cx = dr.x + dr.w / 2;

  // The doorway back, in a pier of rock at the near left.
  const bk = s.back;
  const pier = `M-20 590L${bk.x + 222} 604L${bk.x + 222} 920H-20Z`;
  const opening = `M${bk.x + 34} 862L${bk.x + 48} 676H${bk.x + 160}L${bk.x + 174} 862Z`;

  return g(
    { class: 'adva-relief-hall' },
    defs(
      linear('adva-rh-stone', [[0, '#7a7366'], [0.45, '#6a6356'], [1, '#4a453c']], false),
      linear('adva-rh-wall', [[0, '#2f2b25'], [1, '#4a443a']]),
      linear('adva-rh-floor', [[0, '#3f3a32'], [1, '#2a2622']]),
      linear('adva-rh-dark', [[0, '#050505'], [1, '#1a1713']]),
      radial('adva-rh-lamp', CARRIED_GLOW),
      radial('adva-rh-vignette', VIGNETTE)
    ),
    rect(0, 0, 1600, 900, ROCK_DEEP),
    // Ceiling of great slabs, two lintel beams across.
    path(`M-20 -20H1620V${r1(lTop)}L${wall.x1} ${wall.top}H${wall.x0}L-20 ${r1(lTop)}Z`, '#26221d'),
    line(ceilJoints, ROCK_DEEP, 2),
    path(`M${wall.x0 - 60} 80H${wall.x1 + 60}V104H${wall.x0 - 60}Z M${wall.x0 - 170} 20H${wall.x1 + 170}V54H${wall.x0 - 170}Z`, '#3a352d'),
    line(`M${wall.x0 - 60} 104H${wall.x1 + 60}M${wall.x0 - 170} 54H${wall.x1 + 170}`, ROCK_LIT, 1.6, { opacity: 0.35 }),
    // Side walls and back wall.
    path(`M-20 ${r1(lTop)}L${wall.x0} ${wall.top}V${wall.base}L-20 ${r1(lBase)}Z M1620 ${r1(lTop)}L${wall.x1} ${wall.top}V${wall.base}L1620 ${r1(lBase)}Z`, '#36322b'),
    line(sideCourses + seg(60, sideAt(wall.x0, wall.top, 60), 60, sideAt(wall.x0, wall.base, 60)) + seg(1540, sideAt(wall.x1, wall.top, 1540), 1540, sideAt(wall.x1, wall.base, 1540)), ROCK_JOINT, 1.6),
    rect(wall.x0, wall.top, wall.x1 - wall.x0, wall.base - wall.top, 'url(#adva-rh-wall)'),
    line(masonry(wall.x0, 200, wall.x1 - wall.x0, wall.base - 200, 68, 170, 8120), ROCK_LIT, 1, { opacity: 0.16, transform: 'translate(1.5 2)' }),
    line(masonry(wall.x0, 200, wall.x1 - wall.x0, wall.base - 200, 68, 170, 8120), ROCK_JOINT, 1.8),
    line(toolMarks(wall.x0, wall.x1, wall.top, wall.base, 140, 8121, 8), ROCK_JOINT, 1.1, { opacity: 0.45 }),
    path(`M${wall.x0} 128H${wall.x1}V196H${wall.x0}Z`, '#3e3930'),
    line(`M${wall.x0} 130H${wall.x1}M${wall.x0} 194H${wall.x1}`, ROCK_DEEP, 3, { opacity: 0.6 }),
    ...incised(frieze, 2.6),
    // Tally marks cut between the stones.
    ...incised(range(4).map((i) => notchD(5, 205 + i * 410, 300 + (i % 2) * 40, 26, 9) + seg(180 + i * 410, 316 + (i % 2) * 40, 230 + i * 410, 310 + (i % 2) * 40)).join(''), 2.4),
    line(`M${wall.x0} ${wall.top}V${wall.base}M${wall.x1} ${wall.top}V${wall.base}`, ROCK_DEEP, 3, { opacity: 0.6 }),
    // The floor.
    path(`M-20 ${r1(lBase)}L${wall.x0} ${wall.base}H${wall.x1}L1620 ${r1(lBase)}V920H-20Z`, 'url(#adva-rh-floor)'),
    line(flagstones(wall.base, V[0], V[1], 8122), ROCK_JOINT, 1.6, { opacity: 0.8 }),
    line(`M-20 ${r1(lBase)}L${wall.x0} ${wall.base}H${wall.x1}L1620 ${r1(lBase)}`, ROCK_DEEP, 4, { opacity: 0.7 }),
    path(pebbles(0, 1600, 560, 900, 30, 8123, 5), DUST, { opacity: 0.7 }),
    // The slab in the floor between the stones.
    path(`M${dr.x + 30} 672H${dr.x + dr.w - 30}L${dr.x + dr.w - 2} 852H${dr.x + 2}Z`, '#0d0c0a'),
    path(slab, '#4f493f'),
    path(slabIn, '#575045'),
    line(toolMarks(dr.x + 40, dr.x + dr.w - 40, 690, 830, 22, 8124, 7), ROCK_JOINT, 1.1, { opacity: 0.5 }),
    ...incised(ell(cx, 762, 92, 44) + spiralD(cx, 762, 34, 2.4) + seg(cx - 132, 762, cx - 96, 762) + seg(cx + 96, 762, cx + 132, 762), 3),
    line(`M${dr.x + 36} 676H${dr.x + dr.w - 36}`, ROCK_LIT, 1.6, { opacity: 0.45 }),
    line(slab, RIM, 2, { opacity: 0.55 }),
    // The three turning stones.
    ...stones,
    // The doorway back to the shaft mouth.
    path(pier, '#3a352e'),
    line(masonry(-20, 606, bk.x + 242, 314, 64, 120, 8125), ROCK_JOINT, 1.6),
    line(toolMarks(-20, bk.x + 222, 610, 900, 40, 8126, 8), ROCK_JOINT, 1.1, { opacity: 0.45 }),
    path(opening, 'url(#adva-rh-dark)'),
    path(`M${bk.x + 30} 676L${bk.x + 26} 640H${bk.x + 182}L${bk.x + 178} 676Z`, '#575045'),
    path(`M${bk.x + 60} 862L${bk.x + 70} 820H${bk.x + 140}L${bk.x + 150} 862Z`, '#1e1b16'),
    path(pebbles(bk.x + 70, bk.x + 140, 826, 858, 6, 8127, 4), DUST, { opacity: 0.4 }),
    line(`M-20 590L${bk.x + 222} 604V920`, ROCK_LIT, 1.4, { opacity: 0.35 }),
    line(`M${bk.x + 34} 862L${bk.x + 48} 676H${bk.x + 160}L${bk.x + 174} 862M${bk.x + 26} 640H${bk.x + 182}`, RIM, 2, { opacity: 0.6 }),
    ellipse(800, 900, 820, 420, 'url(#adva-rh-lamp)'),
    rect(0, 0, 1600, 900, 'url(#adva-rh-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 8: the guardian's gallery

/**
 * The blind guardian: a tall column-bodied figure of grey stone on a plinth, a short mantle over broad
 * shoulders, the arms carved down its sides with the hands laid flat together, a band of notches at the hem.
 * Its face is smooth, with no eyes; great spiral ears stand out on both sides of its head. 'front': the head
 * faces us; 'turned': the head swings to our left and down, toward the side shaft. Feet at the origin, about
 * 520 tall.
 */
function guardianFigure(turned: boolean): SVGGElement {
  const ns = { 'vector-effect': 'non-scaling-stroke' };
  const body = 'M-80 -40C-86 -160 -96 -300 -92 -368Q-90 -398 -60 -408H60Q90 -398 92 -368C96 -300 86 -160 80 -40Z';
  const mantle = 'M-100 -356Q-102 -402 -62 -414Q0 -426 62 -414Q102 -402 100 -356Q50 -336 0 -344Q-50 -336 -100 -356Z';
  const arms = 'M-90 -360Q-100 -300 -96 -236Q-60 -214 -26 -206M90 -360Q100 -300 96 -236Q60 -214 26 -206';
  const hands = 'M-40 -216Q-20 -228 2 -222Q14 -212 6 -196Q-18 -188 -40 -196Z M40 -216Q20 -228 -2 -222Q-14 -212 -6 -196Q18 -188 40 -196Z';
  const pleats = 'M-56 -186Q-60 -110 -58 -50M-28 -188Q-30 -110 -28 -48M0 -184V-46M28 -188Q30 -110 28 -48M56 -186Q60 -110 58 -50';
  const hem = 'M-80 -74Q0 -64 80 -74M-80 -56Q0 -46 80 -56';
  const plinth = 'M-122 0V-34L-110 -48H110L122 -34V0Z';
  // The head: front, or turned in profile toward the shaft.
  const head = turned
    ? g(
        {},
        path('M-26 -440V-406H26V-440Z', 'url(#adva-gg-stone)'),
        line('M-22 -436Q0 -420 22 -412', GUARD_DARK, 1.6, { opacity: 0.6, ...ns }),
        g(
          { transform: 'translate(-6 0) rotate(-16 0 -432)' },
          path('M-36 -468Q-40 -516 2 -522Q42 -518 42 -470Q42 -430 8 -424Q-14 -424 -26 -436L-40 -452L-48 -476L-38 -482Z', 'url(#adva-gg-stone)'),
          path('M-40 -506Q0 -548 40 -506Q0 -518 -40 -506Z', '#8e908f'),
          path(ell(22, -470, 12, 24), '#7d7f7e'),
          line(spiralD(22, -470, 10, 1.8) + 'M-46 -486Q-30 -492 -12 -488M-40 -448Q-30 -446 -22 -450', GUARD_DARK, 1.6, { opacity: 0.8, ...ns }),
          line('M-26 -436L-40 -452L-48 -476L-38 -482L-36 -468Q-40 -516 2 -522', RIM, 1.8, { opacity: 0.6, ...ns })
        )
      )
    : g(
        {},
        path('M-26 -436V-406H26V-436Z', 'url(#adva-gg-stone)'),
        path(ell(0, -470, 44, 52), 'url(#adva-gg-stone)'),
        path('M-42 -506Q0 -550 42 -506Q0 -518 -42 -506Z', '#8e908f'),
        path(ell(-52, -468, 13, 25) + ell(52, -468, 13, 25), '#7d7f7e'),
        line(spiralD(-52, -468, 10, 1.8, -1) + spiralD(52, -468, 10, 1.8), GUARD_DARK, 1.6, { opacity: 0.8, ...ns }),
        // A smooth face: brow, nose ridge and a closed mouth, and shallow hollows where eyes should be.
        path(ell(-17, -478, 12, 7) + ell(17, -478, 12, 7), GUARD_DARK, { opacity: 0.2 }),
        line('M-30 -490Q0 -500 30 -490M0 -488V-460q-6 4 0 7M-12 -442Q0 -444 12 -442', GUARD_DARK, 1.6, { opacity: 0.75, ...ns }),
        line('M-30 -488Q-16 -484 -6 -486', GUARD_LIT, 1.2, { opacity: 0.6, ...ns }),
        line('M-44 -470A44 52 0 0 1 0 -522', RIM, 1.8, { opacity: 0.6, ...ns })
      );
  return g(
    {},
    path(plinth, '#4d4f50'),
    path('M-110 -48H110L122 -34H-122Z', '#6d6f6f'),
    line(seg(-122, -34, 122, -34) + seg(-60, -34, -64, 0) + seg(54, -34, 58, 0), GUARD_DARK, 1.6),
    path(body, 'url(#adva-gg-stone)'),
    line(pleats + hem, GUARD_DARK, 2, { opacity: 0.6 }),
    line(notchD(16, 0, -70, 12, 9), GUARD_DARK, 2, { opacity: 0.6 }),
    line(arms, GUARD_DARK, 30, { opacity: 0.25 }),
    line(arms, '#7a7c7c', 24),
    line(arms, GUARD_LIT, 1.4, { opacity: 0.5, transform: 'translate(-8 0)' }),
    path(hands, '#868888'),
    line('M-34 -212L-6 -214M-34 -204L-4 -206M34 -212L6 -214M34 -204L4 -206', GUARD_DARK, 1.4, { opacity: 0.7 }),
    path(mantle, '#888a89'),
    line('M-100 -356Q-50 -336 0 -344Q50 -336 100 -356', GUARD_DARK, 2, { opacity: 0.6 }),
    // A collar of notches on the mantle, a wave band at the hem, old cracks and a little pale lichen.
    line(notchD(11, 0, -352, 10, 9), GUARD_DARK, 2.2, { opacity: 0.55 }),
    line(signD(0, -40, -112, 12) + signD(0, 40, -112, 12), GUARD_DARK, 2, { opacity: 0.5 }),
    line('M-50 -320l10 18l-6 14l12 20M44 -150l-8 22l10 12M-20 -90l6 -16l14 -4', GUARD_DARK, 1.3, { opacity: 0.75 }),
    path(range(10).map((i) => ell(-60 + hash(i, 8202) * 120, -330 + hash(i, 8203) * 260, 1.5 + hash(i, 8204) * 2, 1 + hash(i, 8204) * 1.5)).join(''), '#a3aa8e', { opacity: 0.3 }),
    // Broad stone feet on the plinth.
    path('M-56 -48Q-60 -30 -30 -30Q-10 -32 -12 -48Z M56 -48Q60 -30 30 -30Q10 -32 12 -48Z', '#727474'),
    line('M-48 -36v-6M-38 -34v-7M-28 -34v-7M48 -36v-6M38 -34v-7M28 -34v-7', GUARD_DARK, 1.2, { opacity: 0.7 }),
    line(body, GUARD_DARK, 3, { opacity: 0.6 }),
    head,
    line('M-93 -340C-94 -280 -86 -160 -80 -40M-100 -356Q-102 -402 -62 -414Q0 -426 62 -414', RIM, 2, { opacity: 0.55 })
  );
}

function guardianGallery(state: Readonly<AdventureState>): SVGGElement {
  const s = LATE_SHAPES['guardian-gallery'];
  const turned = isSet(state, 'guardian-turned');
  const V = [1000, 430] as const;
  const end = { x0: 520, top: 170, base: 660 };
  const at = (y: number, x: number): number => V[1] + (y - V[1]) * ((x - V[0]) / (end.x0 - V[0]));
  const lTop = at(end.top, -20);
  const lBase = at(end.base, -20);
  // Pilasters down the left wall, one niche between each pair with a carved sign.
  const pil = [40, 250, 380, 456] as const;
  const pilasters = pil
    .map((x, i) => {
      const w = 54 - i * 11;
      return `M${x} ${r1(at(end.top, x))}L${x + w} ${r1(at(end.top, x + w))}V${r1(at(end.base, x + w))}L${x} ${r1(at(end.base, x))}Z`;
    })
    .join('');
  const niches = (
    [
      [130, 60],
      [306, 40],
      [412, 26]
    ] as const
  )
    .map(([x, w]) => {
      const t = at(end.top + 150, x);
      const b = at(end.base - 160, x);
      return `M${x} ${r1(b)}V${r1(t)}L${x + w / 2} ${r1(t - w * 0.6)}L${x + w} ${r1(at(end.top + 150, x + w))}V${r1(at(end.base - 160, x + w))}Z`;
    })
    .join('');
  const courses = range(9)
    .map((i) => {
      const y = end.top + ((i + 1) * (end.base - end.top)) / 10;
      return seg(-20, at(y, -20), end.x0, y);
    })
    .join('');
  const ceiling = range(12)
    .map((i) => {
      const x = end.x0 + i * 100;
      return seg(x, end.top, V[0] + (x - V[0]) * 2.4, end.top - (V[1] - end.top) * 1.4);
    })
    .join('');
  // The corbelled passage at the far end; a pale light deep within.
  const ps = s.passage;
  const px0 = ps.x + 50;
  const px1 = ps.x + ps.w - 50;
  const steps = range(5)
    .map((i) => `L${px0 + 14 + i * 18} ${330 - i * 18}L${px0 + 32 + i * 18} ${330 - i * 18}`)
    .join('');
  const stepsR = range(5)
    .map((i) => `L${px1 - 32 - (4 - i) * 18} ${330 - (4 - i) * 18}L${px1 - 14 - (4 - i) * 18} ${330 - (4 - i) * 18}`)
    .join('');
  const passage = `M${px0} ${end.base}V330${steps}${stepsR}L${px1} 330V${end.base}Z`;
  // The side shaft at the foot of the left wall.
  const w = s.well;
  const wx = w.x + w.w / 2;
  const wy = w.y + 124;
  const rimStones = range(14)
    .map((i) => {
      const a = (i / 14) * Math.PI * 2 + 0.2;
      return seg(wx + Math.cos(a) * 128, wy + Math.sin(a) * 36, wx + Math.cos(a) * 156, wy + Math.sin(a) * 48);
    })
    .join('');
  // The loose stones.
  const rb = s.rubble;
  const heap = range(15)
    .map((i) => {
      const u = hash(i, 8210);
      const row = i < 6 ? 0 : i < 11 ? 1 : 2;
      const along = i < 6 ? i / 5 : i < 11 ? (i - 6) / 4 : (i - 11) / 3;
      const cx = rb.x + 40 + (rb.w - 80) * (along * (1 - row * 0.3) + row * 0.15);
      const cy = rb.y + 120 - row * 26 + u * 10;
      return blockD(cx, cy, 22 - row * 3 + u * 8, 13 - row * 2 + u * 4, 8211 + i);
    })
    .join('');
  const pebblesHere = !has(state, 'pebbles');

  return g(
    { class: 'adva-guardian-gallery' },
    defs(
      linear('adva-gg-stone', [[0, '#4f5254'], [0.28, '#8d8f8e'], [0.62, '#717474'], [1, '#3c3f41']], false),
      linear('adva-gg-end', [[0, '#2a2621'], [1, '#463f36']]),
      linear('adva-gg-floor', [[0, '#3a352d'], [1, '#221f1b']]),
      linear('adva-gg-pass', [[0, '#040404'], [1, '#16130f']]),
      linear('adva-gg-shaft', [[0, '#2c2822'], [0.5, '#0c0b0a'], [1, '#020202']]),
      userRadial('adva-gg-far', 1390, 520, 120, [[0, COLD_LIGHT, 0.55], [0.4, COLD_LIGHT, 0.14], [1, COLD_LIGHT, 0]]),
      radial('adva-gg-lamp', CARRIED_GLOW),
      radial('adva-gg-vignette', VIGNETTE)
    ),
    rect(0, 0, 1600, 900, ROCK_DEEP),
    // The ceiling: long slabs running down the gallery.
    path(`M-20 -20H1620V${end.top}H${end.x0}L-20 ${r1(lTop)}Z`, '#221f1a'),
    line(ceiling, ROCK_DEEP, 2),
    // The end wall: great blocks, a frieze of signs.
    rect(end.x0, end.top, 1120, end.base - end.top, 'url(#adva-gg-end)'),
    line(masonry(end.x0, end.top, 1120, end.base - end.top, 82, 190, 8212), ROCK_LIT, 1, { opacity: 0.14, transform: 'translate(1.5 2)' }),
    line(masonry(end.x0, end.top, 1120, end.base - end.top, 82, 190, 8212), ROCK_JOINT, 2),
    line(toolMarks(end.x0, 1600, end.top, end.base, 120, 8213, 8), ROCK_JOINT, 1.1, { opacity: 0.45 }),
    ...incised(range(9).map((i) => signD(i % 3, 560 + i * 72, 214, 14)).join('') + `M${end.x0} 188H1600M${end.x0} 242H1600`, 2.6),
    // The guardian's shadow, thrown up the end wall by our lamp.
    path('M700 660C690 520 676 380 690 300Q700 250 740 240Q744 180 800 172Q856 180 860 240Q900 250 910 300C924 380 910 520 900 660Z', ROCK_DEEP, { opacity: 0.4 }),
    // The passage.
    path(passage, 'url(#adva-gg-pass)'),
    path(`M${px0 + 70} ${end.base - 20}V470H${px1 - 70}V${end.base - 20}Z`, '#20262a'),
    ellipse(1390, 520, 120, 140, 'url(#adva-gg-far)'),
    path(`M${px0 - 20} ${end.base}H${px1 + 20}L${px1 + 50} 740H${px0 - 50}Z`, '#3f3a31'),
    line(`M${px0 - 20} ${end.base}H${px1 + 20}M${px0 - 36} 700H${px1 + 36}`, ROCK_LIT, 1.4, { opacity: 0.4 }),
    line(passage.replace(/Z$/, ''), RIM, 2, { opacity: 0.6 }),
    // The floor.
    path(`M-20 ${r1(lBase)}L${end.x0} ${end.base}H1620V920H-20Z`, 'url(#adva-gg-floor)'),
    line(flagstones(end.base, V[0], V[1], 8214), ROCK_JOINT, 1.6, { opacity: 0.8 }),
    path(pebbles(560, 1600, 680, 900, 30, 8215, 5), DUST, { opacity: 0.6 }),
    // The left wall: courses, pilasters, niches with signs.
    path(`M-20 ${r1(lTop)}L${end.x0} ${end.top}V${end.base}L-20 ${r1(lBase)}Z`, '#38332b'),
    line(courses, ROCK_JOINT, 1.8),
    line(toolMarks(0, end.x0, 0, 860, 70, 8216, 9), ROCK_JOINT, 1.1, { opacity: 0.45 }),
    path(niches, '#14120f'),
    ...incised(signD(2, 160, at(end.top + 250, 160), 18) + signD(1, 326, at(end.top + 240, 326), 12) + signD(0, 425, at(end.top + 230, 425), 8), 2.4),
    path(pilasters, '#4a443a'),
    line(pilasters, ROCK_LIT, 1.4, { opacity: 0.35 }),
    line(`M${end.x0} ${end.top}V${end.base}`, ROCK_DEEP, 4, { opacity: 0.6 }),
    // The side shaft, ringed with stones.
    ellipse(wx, wy + 4, 162, 52, ROCK_DARK),
    ellipse(wx, wy, 156, 48, '#4f483d'),
    line(rimStones, ROCK_JOINT, 1.8),
    ellipse(wx, wy, 128, 36, 'url(#adva-gg-shaft)'),
    ellipse(wx + 6, wy + 8, 80, 18, '#010101'),
    ...incised(signD(0, wx, wy + 38, 9), 2),
    line(`M${wx - 156} ${wy}A156 48 0 0 0 ${wx + 156} ${wy}`, RIM, 2, { opacity: 0.6 }),
    ...(turned
      ? [
          line(
            `M${wx - 60} ${wy - 40}Q${wx} ${wy - 64} ${wx + 60} ${wy - 40}M${wx - 90} ${wy - 66}Q${wx} ${wy - 100} ${wx + 90} ${wy - 66}M${wx - 120} ${wy - 94}Q${wx} ${wy - 138} ${wx + 120} ${wy - 94}`,
            DUST_LIT,
            1.6,
            { opacity: 0.35, 'stroke-dasharray': '10 8' }
          )
        ]
      : []),
    // The guardian.
    g({ transform: `translate(${s.guardian.x + s.guardian.w / 2} 716)` }, guardianFigure(turned)),
    // The loose stones, or the scuff where they lay.
    ...(pebblesHere
      ? [
          ellipse(rb.x + rb.w / 2, rb.y + 132, 120, 18, ROCK_DEEP, { opacity: 0.5 }),
          path(heap, RUBBLE),
          line(heap, ROCK_JOINT, 1.4),
          line(heap, ROCK_LIT, 1.2, { opacity: 0.4, transform: 'translate(-1 -1.5)' }),
          path(pebbles(rb.x + 10, rb.x + rb.w - 10, rb.y + 110, rb.y + 150, 20, 8217, 5), RUBBLE),
          line(`M${rb.x + 30} ${rb.y + 100}Q${rb.x + rb.w / 2} ${rb.y + 50} ${rb.x + rb.w - 30} ${rb.y + 104}`, RIM, 2, { opacity: 0.55 })
        ]
      : [ellipse(rb.x + rb.w / 2, rb.y + 126, 100, 14, '#2a2621', { opacity: 0.6 }), path(pebbles(rb.x + 40, rb.x + rb.w - 40, rb.y + 116, rb.y + 140, 5, 8218, 3), DUST)]),
    ellipse(700, 900, 820, 420, 'url(#adva-gg-lamp)'),
    rect(0, 0, 1600, 900, 'url(#adva-gg-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 9: the echo hall

/** Unit vector from a to b. */
const unit = (a: Pt, b: Pt): [number, number] => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dx, dy) || 1;
  return [dx / l, dy / l];
};

/**
 * A bronze mirror on a pivot at c, turned so that light from `from` leaves toward `to`: the disc's face
 * bisects the two directions. A post rises from `foot` to the hub (or the pillar carries it).
 */
function mirror(id: string, c: Pt, from: Pt, to: Pt, foot: number | null, lit: boolean): SVGGElement {
  const a = unit(c, from);
  const b = unit(c, to);
  const nx = a[0] + b[0];
  const ny = a[1] + b[1];
  // Rotate the disc so that its local -y axis points along the face's normal.
  const ang = r1((Math.atan2(nx, -ny) * 180) / Math.PI);
  const R = 58;
  const [cx, cy] = c;
  return g(
    {},
    ...(foot === null
      ? []
      : [
          path(`M${cx - 34} ${foot}L${cx - 14} ${foot - 20}H${cx + 14}L${cx + 34} ${foot}Z`, BRONZE_DARK),
          line(`M${cx} ${foot - 18}V${cy + 10}`, BRONZE_DARK, 10),
          line(`M${cx - 3} ${foot - 18}V${cy + 10}`, BRONZE_LIT, 1.4, { opacity: 0.5 }),
          // A quadrant with two detents on the post: the two angles it can take.
          line(`M${cx - 30} ${cy + 64}A40 40 0 0 1 ${cx + 30} ${cy + 64}`, BRONZE, 3),
          path(ell(cx - 30, cy + 64, 4, 4) + ell(cx + 30, cy + 64, 4, 4), BRONZE_LIT)
        ]),
    g(
      { transform: `translate(${cx} ${cy}) rotate(${ang})` },
      ellipse(0, 6, R + 4, 26, BRONZE_DARK),
      ellipse(0, 0, R + 4, 26, BRONZE),
      ellipse(0, -3, R - 4, 21, `url(#${id})`),
      line(`M${-R + 14} -10Q0 -24 ${R - 14} -10`, BRONZE_LIT, 2, { opacity: 0.8 }),
      line(`M${R + 2} 6l18 4`, BRONZE_DARK, 6),
      line(`M${-R + 22} 2Q0 -6 ${R - 30} 4`, BRONZE_DARK, 1.4, { opacity: 0.4 }),
      ...(lit ? [path(`M${-R + 12} -6Q-6 -18 ${R - 16} -8Q-4 -10 ${-R + 12} -6Z`, '#ffffff', { opacity: 0.85 }), ellipse(-6, -6, 26, 7, COLD_LIGHT, { opacity: 0.45 })] : []),
      line(ell(0, 0, R + 4, 26), RIM, 1.8, { opacity: 0.65 })
    ),
    // The pivot pin behind the disc, its two ends standing out at the rim.
    path(ell(cx, cy + 24, 6, 6), BRONZE_DARK),
    line(`M${cx - 4} ${cy + 22}l3 -2`, BRONZE_LIT, 1.4, { opacity: 0.8 })
  );
}

/** A council member made of light, seated at a table that is not there: 0 faces us, ±1 in profile, 2 its back to us. */
function echoFigure(x: number, foot: number, k: number, facing: -1 | 0 | 1 | 2): SVGGElement {
  const ns = { 'vector-effect': 'non-scaling-stroke' };
  const d = facing === -1 ? -1 : 1;
  let body: string;
  let head: string;
  let hands = '';
  let lines: string;
  if (facing === 0) {
    body = 'M-34 -196Q-42 -150 -38 -96L-42 0H-10L-8 -80H8L10 0H42L38 -96Q42 -150 34 -196Q0 -208 -34 -196Z';
    head = ell(0, -228, 17, 21);
    hands = ell(-15, -118, 9, 6) + ell(15, -118, 9, 6);
    lines = 'M-30 -186Q-38 -140 -18 -122M30 -186Q38 -140 18 -122M-12 -196Q0 -186 12 -196M0 -186V-100M-8 -232q3 2 6 0M2 -232q3 2 6 0';
  } else if (facing === 2) {
    body = 'M-40 -194Q-48 -150 -42 -90Q0 -80 42 -90Q48 -150 40 -194Q0 -210 -40 -194Z';
    head = ell(0, -226, 18, 21);
    lines = 'M0 -196V-96M-30 -150q30 8 60 0';
  } else {
    body = `M${-26 * d} -196Q${-34 * d} -150 ${-24 * d} -96H${46 * d}L${44 * d} 0H${26 * d}L${24 * d} -80H${-20 * d}Q${-30 * d} -96 ${-28 * d} -110Q${-38 * d} -160 ${-22 * d} -198Q${2 * d} -206 ${22 * d} -196Z`;
    head = ell(6 * d, -228, 16, 20) + `M${20 * d} -232l${7 * d} 6l${-7 * d} 2Z`;
    hands = ell(56 * d, -118, 9, 6);
    lines = `M${4 * d} -186Q${24 * d} -150 ${52 * d} -120M${-10 * d} -238q${14 * d} -8 ${28 * d} 0`;
  }
  return g(
    { transform: `translate(${x} ${foot}) scale(${k})` },
    path(body, ECHO, { opacity: 0.34 }),
    path(head, ECHO, { opacity: 0.46 }),
    ...(hands ? [path(hands, ECHO_LIT, { opacity: 0.55 })] : []),
    line(lines, ECHO_LIT, 1.1, { opacity: 0.45, ...ns }),
    line(body + head, ECHO_LIT, 1.3, { opacity: 0.6, ...ns }),
    line('M-20 -150V-40M6 -190V-60M24 -170V-30', ECHO_LIT, 1, { opacity: 0.25, 'stroke-dasharray': '6 10', ...ns })
  );
}

function echoHall(state: Readonly<AdventureState>): SVGGElement {
  const s = LATE_SHAPES['echo-hall'];
  const m1 = isSet(state, 'mirror-1');
  const m2 = isSet(state, 'mirror-2');
  const m3 = isSet(state, 'mirror-3');
  const lit = isSet(state, 'crystal-lit');
  const lens = has(state, 'lens');
  const V = [800, 300] as const;
  const W = { x0: 270, x1: 1330, spring: 260, base: 560 };
  // Through the vanishing point: where a line from V through (x, y) meets the vertical at tx.
  const sideAt = (x: number, y: number, tx: number): number => V[1] + (y - V[1]) * ((tx - V[0]) / (x - V[0]));
  const lTop = sideAt(W.x0, W.spring, -20);
  const lBase = sideAt(W.x0, W.base, -20);
  // The barrel vault: the far arch over the back wall, transverse ribs scaled about the vanishing point.
  const arch = (k: number): string => {
    const xl = r1(V[0] + (W.x0 - V[0]) * k);
    const xr = r1(V[0] + (W.x1 - V[0]) * k);
    const y = r1(V[1] + (W.spring - V[1]) * k);
    return `M${xl} ${y}A${r1(530 * k)} ${r1(200 * k)} 0 0 1 ${xr} ${y}`;
  };
  const ribs = [1.3, 1.75, 2.5].map(arch).join('');
  const vaultJoints = range(13)
    .map((i) => {
      const th = (Math.PI * (i + 1)) / 14;
      const x = 800 - 530 * Math.cos(th);
      const y = W.spring - 200 * Math.sin(th);
      return seg(x, y, V[0] + (x - V[0]) * 3, V[1] + (y - V[1]) * 3);
    })
    .join('');
  const vaultCourses = range(9)
    .map((i) => arch(1.08 + i * 0.22))
    .join('');

  // The light shaft through the vault, the lake at its top.
  const shaft = 'M130 338L64 64L158 58L312 302Z';
  const S: Pt = [110, 66];
  // Mirrors, crystal and the beam's possible ends.
  const c1: Pt = [s['mirror-1'].x + 80, 480];
  const c2: Pt = [s['mirror-2'].x + 80, 262];
  const c3: Pt = [s['mirror-3'].x + 80, 480];
  const floorSpot: Pt = [520, 700];
  const vaultSpot: Pt = [960, 76];
  const backSpot: Pt = [330, 232];
  const cr = s.crystal;
  const C: Pt = [cr.x + cr.w / 2, lens ? 688 : 640]; // the crystal's tip, or the empty setting once it is taken
  const pts: Pt[] = [S, c1];
  if (!m1) pts.push(floorSpot);
  else {
    pts.push(c2);
    if (!m2) pts.push(vaultSpot);
    else pts.push(c3, m3 ? backSpot : C);
  }
  const beamD = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('');
  const last = pts[pts.length - 1] ?? S;
  const toCrystal = last === C;

  // The crystal: a cluster of hexagonal points in a carved collar, dark or glowing; or the empty setting.
  const ccx = C[0];
  const ccy = 690;
  const crystal = `M${ccx - 30} ${ccy}L${ccx - 34} ${ccy - 56}L${ccx - 6} ${ccy - 96}L${ccx + 18} ${ccy - 60}L${ccx + 22} ${ccy}Z M${ccx + 10} ${ccy}L${ccx + 30} ${ccy - 42}L${ccx + 48} ${ccy - 30}L${ccx + 40} ${ccy}Z M${ccx - 28} ${ccy}L${ccx - 52} ${ccy - 30}L${ccx - 40} ${ccy - 44}L${ccx - 22} ${ccy - 16}Z`;
  const facets = `M${ccx - 6} ${ccy - 96}L${ccx - 4} ${ccy}L${ccx + 22} ${ccy}L${ccx + 18} ${ccy - 60}Z M${ccx + 30} ${ccy - 42}L${ccx + 36} ${ccy}H${ccx + 40}L${ccx + 48} ${ccy - 30}Z`;
  const rings = range(4)
    .map((i) => ell(ccx, ccy + 4, 100 + i * 70, 24 + i * 14))
    .join('');

  // The council of the flood night, seated round a table that is not there.
  const council = lit
    ? [
        line(ell(800, 452, 250, 40), ECHO_LIT, 1, { opacity: 0.16, 'stroke-dasharray': '3 14' }),
        echoFigure(690, 500, 0.7, 0),
        echoFigure(800, 494, 0.68, 0),
        echoFigure(910, 500, 0.7, 0),
        echoFigure(530, 530, 0.84, 1),
        echoFigure(1070, 530, 0.84, -1),
        echoFigure(612, 570, 0.94, 2),
        echoFigure(988, 570, 0.94, 2),
        // What lay on the table: papers, an inkwell and a candle, all of light, hanging at its height.
        path('M720 424l40 -6l8 12l-40 6Z M850 418l36 4l-4 12l-36 -4Z M790 412h20v6h-20Z', ECHO_LIT, { opacity: 0.45 }),
        line('M800 412V386M800 386q-5 -8 0 -16q5 8 0 16', ECHO_LIT, 1.4, { opacity: 0.6 }),
        line('M600 436Q800 410 1000 436M640 452Q800 476 960 452', ECHO_LIT, 1, { opacity: 0.2, 'stroke-dasharray': '4 12' })
      ]
    : [];

  return g(
    { class: 'adva-echo-hall' },
    defs(
      linear('adva-eh-vault', [[0, '#0c0f12'], [1, '#262c33']]),
      linear('adva-eh-wall', [[0, '#2a2f35'], [1, '#3e444c']]),
      linear('adva-eh-floor', [[0, '#353a41'], [1, '#15181c']]),
      linear('adva-eh-shaft', [[0, '#2d4a4f'], [0.45, '#14222a'], [1, '#090d10']]),
      linear('adva-eh-lake', LAKE),
      linear('adva-eh-dark', [[0, '#020304'], [1, '#0b0d10']]),
      linear('adva-eh-m1', [[0, BRONZE_LIT], [1, BRONZE]]),
      linear('adva-eh-m2', [[0, BRONZE_LIT], [1, BRONZE]]),
      linear('adva-eh-m3', [[0, BRONZE_LIT], [1, BRONZE]]),
      radial('adva-eh-spot', [[0, COLD_LIGHT, 0.55], [0.5, COLD_LIGHT, 0.18], [1, COLD_LIGHT, 0]]),
      ...(lit && !lens ? [radial('adva-eh-glow', [[0, CRYSTAL_LIT, 0.55], [0.35, COLD_LIGHT, 0.2], [1, COLD_LIGHT, 0]])] : []),
      ...(lit ? [radial('adva-eh-hall', [[0, COLD_LIGHT, 0.16], [0.6, COLD_LIGHT, 0.05], [1, COLD_LIGHT, 0]])] : []),
      radial('adva-eh-vignette', VIGNETTE)
    ),
    rect(0, 0, 1600, 900, '#0c1013'),
    // The vault.
    rect(-20, -20, 1640, 520, 'url(#adva-eh-vault)'),
    line(vaultCourses, HALL_JOINT, 1.6, { opacity: 0.9 }),
    line(vaultJoints, HALL_JOINT, 1.4, { opacity: 0.7 }),
    line(ribs, '#353b43', 22),
    line(ribs, HALL_LIT, 1.4, { opacity: 0.3, transform: 'translate(0 10)' }),
    // Side walls, back wall with a blind arcade, carved ears listening along its top.
    path(`M-20 ${r1(lTop)}L${W.x0} ${W.spring}V${W.base}L-20 ${r1(lBase)}Z M1620 ${r1(lTop)}L${W.x1} ${W.spring}V${W.base}L1620 ${r1(lBase)}Z`, '#2c3137'),
    line(
      range(6)
        .map((i) => {
          const y = W.spring + (i + 1) * 46;
          return seg(W.x0, y, -20, sideAt(W.x0, y, -20)) + seg(W.x1, y, 1620, sideAt(W.x1, y, 1620));
        })
        .join(''),
      HALL_JOINT,
      1.5
    ),
    path(`M${W.x0} ${W.base}V${W.spring}A530 200 0 0 1 ${W.x1} ${W.spring}V${W.base}Z`, 'url(#adva-eh-wall)'),
    line(masonry(W.x0, 300, W.x1 - W.x0, W.base - 300, 52, 130, 8301), HALL_JOINT, 1.4),
    path(range(5).map((i) => `M${342 + i * 212} ${W.base}V420A56 56 0 0 1 ${454 + i * 212} 420V${W.base}Z`).join(''), '#1c2025'),
    line(range(5).map((i) => `M${336 + i * 212} ${W.base}V420A62 62 0 0 1 ${460 + i * 212} 420V${W.base}`).join(''), HALL_LIT, 1.4, { opacity: 0.35 }),
    line(range(5).map((i) => spiralD(398 + i * 212, 330, 16, 1.8, i % 2 ? 1 : -1)).join(''), HALL_JOINT, 2.4),
    line(arch(1), '#4b525b', 18),
    line(arch(1), HALL_LIT, 1.4, { opacity: 0.4, transform: 'translate(0 9)' }),
    // The archway out, in the right wall, into darkness.
    path('M1392 590V404Q1404 300 1480 290Q1564 302 1570 440V680Z', 'url(#adva-eh-dark)'),
    line('M1392 590V404Q1404 300 1480 290Q1564 302 1570 440V680', '#4b525b', 22),
    line(
      range(7)
        .map((i) => {
          const t = (i + 1) / 8;
          const x = toward(1392, 1570, t);
          const y = t < 0.5 ? toward(404, 290, t * 2) : toward(290, 440, (t - 0.5) * 2);
          return seg(x - 12, y - 10, x + 12, y + 12);
        })
        .join(''),
      HALL_JOINT,
      1.6
    ),
    path('M1380 596L1586 690L1600 744L1360 610Z', '#2a2f35'),
    line('M1392 590V404Q1404 300 1480 290Q1564 302 1570 440V680', RIM, 2, { opacity: 0.6 }),
    // The floor, with rings cut round the crystal.
    path(`M-20 ${r1(lBase)}L${W.x0} ${W.base}H${W.x1}L1620 ${r1(lBase)}V920H-20Z`, 'url(#adva-eh-floor)'),
    line(flagstones(W.base, V[0], V[1], 8302), HALL_JOINT, 1.4, { opacity: 0.8 }),
    line(`M-20 ${r1(lBase)}L${W.x0} ${W.base}H${W.x1}L1620 ${r1(lBase)}`, '#0a0c0e', 3, { opacity: 0.8 }),
    line(rings, lit ? COLD_LIGHT : HALL_LIT, 1.4, { opacity: lit ? 0.4 : 0.22 }),
    // The light shaft.
    path(shaft, 'url(#adva-eh-shaft)'),
    line(
      range(6)
        .map((i) => {
          const t = (i + 1) / 7;
          return seg(toward(130, 64, t), toward(338, 64, t), toward(312, 158, t), toward(302, 58, t));
        })
        .join(''),
      '#0a0f12',
      1.4,
      { opacity: 0.8 }
    ),
    ellipse(110, 62, 50, 14, 'url(#adva-eh-lake)'),
    line('M70 60q10 -4 20 0t20 0M100 66q10 -4 20 0t20 0', LAKE_LINE, 1.2, { opacity: 0.8 }),
    path(ell(96, 58, 6, 2) + ell(128, 64, 4, 1.5), LAKE_GLINT, { opacity: 0.8 }),
    line('M126 342L316 304', '#4b525b', 10),
    line('M130 338L64 64M312 302L158 58', HALL_JOINT, 2),
    line('M126 344L316 306', RIM, 2, { opacity: 0.6 }),
    // The pillar that carries the second mirror.
    path(`M${c2[0] - 16} ${W.base}V340H${c2[0] + 16}V${W.base}Z`, '#4a5058'),
    path(`M${c2[0] - 26} 344V326H${c2[0] + 26}V344Z M${c2[0] - 24} ${W.base}V${W.base - 14}H${c2[0] + 24}V${W.base}Z`, '#5a616a'),
    line(`M${c2[0] - 10} ${W.base}V344`, HALL_LIT, 1.4, { opacity: 0.45 }),
    line(`M${c2[0]} 326V${c2[1] + 10}`, BRONZE_DARK, 10),
    // The beam of lake light, along its actual path, and a bright patch where it ends.
    ...(lit ? [ellipse(800, 560, 760, 420, 'url(#adva-eh-hall)')] : []),
    line(beamD, COLD_LIGHT, 34, { opacity: 0.07 }),
    line(beamD, COLD_LIGHT, 14, { opacity: 0.16 }),
    line(beamD, COLD_LIGHT, 5, { opacity: 0.35 }),
    line(beamD, '#ffffff', 1.6, { opacity: 0.8 }),
    ...(toCrystal ? [] : [ellipse(last[0], last[1], 54, last === floorSpot ? 16 : 30, 'url(#adva-eh-spot)')]),
    // The crystal, or its empty setting.
    ellipse(ccx, ccy + 2, 76, 22, '#1b1f24'),
    line(
      ell(ccx, ccy + 2, 76, 22) +
        range(10)
          .map((i) => {
            const a = (i / 10) * Math.PI * 2;
            return seg(ccx + Math.cos(a) * 60, ccy + 2 + Math.sin(a) * 17, ccx + Math.cos(a) * 76, ccy + 2 + Math.sin(a) * 22);
          })
          .join(''),
      HALL_JOINT,
      1.6
    ),
    ellipse(ccx, ccy, 56, 15, lens ? BLACK_WATER : '#0d0f12'),
    ...(lens
      ? [line(`M${ccx - 56} ${ccy}A56 15 0 0 0 ${ccx + 56} ${ccy}`, HALL_LIT, 1.4, { opacity: 0.5 })]
      : [
          ...(lit ? [ellipse(ccx, ccy - 40, 300, 240, 'url(#adva-eh-glow)')] : []),
          path(crystal, lit ? CRYSTAL_LIT : CRYSTAL_DARK),
          path(facets, lit ? '#ffffff' : CRYSTAL_FACET, { opacity: lit ? 0.7 : 0.9 }),
          line(crystal, lit ? '#ffffff' : '#7c78a0', 1.4, { opacity: lit ? 0.9 : 0.5 }),
          ...(toCrystal && !lit ? [path(`M${ccx - 6} ${ccy - 110}l4 12l12 2l-12 4l-4 12l-4 -12l-12 -4l12 -2Z`, '#ffffff', { opacity: 0.9 })] : []),
          line(crystal, RIM, 1.6, { opacity: lit ? 0.3 : 0.6 })
        ]),
    // The echoes.
    ...council,
    // The three mirrors, each turned to send the light where its flag says.
    mirror('adva-eh-m1', c1, S, m1 ? c2 : floorSpot, 616, true),
    mirror('adva-eh-m2', c2, c1, m2 ? c3 : vaultSpot, null, m1),
    mirror('adva-eh-m3', c3, c2, m3 ? backSpot : C, 616, m1 && m2),
    rect(0, 0, 1600, 900, 'url(#adva-eh-vignette)')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 9: the warden's hall

/**
 * The warden's shade: a tall figure of blue-grey shadow in a council warden's greatcoat with a shoulder cape,
 * braided front and a chain of office, a stand collar and a tall cap; a staff crowned with a ring. Feet at the
 * origin, about 560 tall. Poses: 0 watching (upright, staff planted, eyes lit), 1 staff swung back over the
 * shoulder, 2 a cold hand reaching out, 3 fading into the dark.
 */
function wardenShade(step: number): SVGGElement {
  const ns = { 'vector-effect': 'non-scaling-stroke' };
  const coat =
    step === 1
      ? 'M-66 -428Q-84 -398 -88 -330L-120 -40Q-96 -10 -74 -22Q-56 0 -34 -16Q-14 4 8 -14Q28 2 48 -18Q68 -8 84 -30L84 -330Q84 -400 70 -428Q0 -446 -66 -428Z'
      : step === 2
        ? 'M-76 -404Q-96 -372 -98 -300L-104 -30Q-82 -8 -62 -18Q-42 4 -22 -14Q0 4 20 -14Q42 4 62 -18Q84 -8 104 -30L84 -310Q82 -380 62 -410Q-6 -428 -76 -404Z'
        : 'M-70 -430Q-86 -400 -88 -330L-100 -30Q-80 -8 -60 -18Q-40 4 -20 -14Q0 4 20 -14Q40 4 60 -18Q80 -8 100 -30L88 -330Q86 -400 70 -430Q0 -446 -70 -430Z';
  const dy = step === 2 ? 22 : 0;
  const dx = step === 2 ? -8 : step === 1 ? 6 : 0;
  const cape = `M${-96 + dx} ${-360 + dy}Q${-92 + dx} ${-420 + dy} ${-60 + dx} ${-440 + dy}Q${dx} ${-456 + dy} ${60 + dx} ${-440 + dy}Q${92 + dx} ${-420 + dy} ${96 + dx} ${-360 + dy}Q${70 + dx} ${-340 + dy} ${40 + dx} ${-350 + dy}Q${dx} ${-340 + dy} ${-40 + dx} ${-350 + dy}Q${-70 + dx} ${-340 + dy} ${-96 + dx} ${-360 + dy}Z`;
  const fx = step === 1 ? 10 : 0; // the face turned a little in the sweep
  const collar = `M${-34 + dx} ${-440 + dy}L${-40 + dx} ${-490 + dy}Q${dx} ${-474 + dy} ${40 + dx} ${-490 + dy}L${34 + dx} ${-440 + dy}Q${dx} ${-432 + dy} ${-34 + dx} ${-440 + dy}Z`;
  const head = ell(dx + fx * 0.4, -500 + dy, 25, 31);
  const cap = `M${-25 + dx} ${-526 + dy}L${-23 + dx} ${-566 + dy}Q${dx} ${-574 + dy} ${23 + dx} ${-566 + dy}L${25 + dx} ${-526 + dy}Q${dx} ${-520 + dy} ${-25 + dx} ${-526 + dy}Z`;
  const braid = range(5)
    .map((i) => `M${-30 + dx} ${r1(-318 + i * 26 + dy * (1 - i / 5))}h22M${8 + dx} ${r1(-318 + i * 26 + dy * (1 - i / 5))}h22`)
    .join('');
  const chain = `M${-52 + dx} ${-420 + dy}Q${dx} ${-352 + dy} ${52 + dx} ${-420 + dy}`;
  // Arms and staff, by pose.
  let arms: string;
  let staff: string;
  let handsD: string;
  if (step === 1) {
    arms = 'M-60 -400Q-10 -424 43 -444M70 -404Q104 -436 101 -498';
    staff = 'M-110 -300L230 -620';
    handsD = ell(43, -444, 12, 10) + ell(101, -498, 12, 10);
  } else if (step === 2) {
    arms = 'M-70 -380Q-140 -330 -188 -262M70 -386Q96 -320 90 -250';
    staff = 'M70 -130L210 -520';
    handsD = 'M-188 -262q-18 4 -30 18l-28 34q-4 8 4 6l30 -28l-26 42q-2 8 6 6l28 -38l-12 44q0 8 8 4l14 -40l2 38q4 6 8 -2l0 -44q6 -18 -4 -38Z' + ell(90, -248, 11, 10);
  } else {
    arms = 'M70 -410Q100 -330 112 -256M-70 -410Q-92 -330 -84 -222';
    staff = 'M114 0V-600';
    handsD = ell(112, -252, 11, 12) + ell(-84, -218, 10, 12);
  }
  const ringAt: Pt = step === 1 ? [240, -636] : step === 2 ? [216, -538] : [114, -618];
  const ring = ell(ringAt[0], ringAt[1], 16, 16) + seg(ringAt[0] - 22, ringAt[1] + 20, ringAt[0] + 22, ringAt[1] + 20);
  const eyes = ell(dx + fx - 10, -503 + dy, 4.5, 1.6) + ell(dx + fx + 10, -503 + dy, 4.5, 1.6);
  const wisps = range(7)
    .map((i) => {
      const x = -90 + i * 30 + hash(i, 8401) * 10;
      const l = 30 + hash(i, 8402) * 50;
      return `M${r1(x)} ${r1(-20 + hash(i, 8403) * 10)}q${r1(-8 + hash(i, 8404) * 16)} ${r1(l * 0.5)} ${r1(-4 + hash(i, 8405) * 8)} ${r1(l)}`;
    })
    .join('');
  const outline = coat + cape + collar + head + cap;
  if (step === 3) {
    // Fading: the shape thinned to bands of shadow, wisps rising off it, the eyes gone dark.
    return g(
      {},
      ellipse(0, -340, 140, 300, 'url(#adva-wd-aura)', { opacity: 0.35 }),
      path(outline, 'url(#adva-wd-fade)'),
      line(staff, WARDEN_DARK, 5, { opacity: 0.22 }),
      line(outline, WARDEN_LIT, 1.2, { opacity: 0.25, 'stroke-dasharray': '10 22', ...ns }),
      line(
        range(9)
          .map((i) => {
            const x = -84 + i * 21;
            const y = -200 - hash(i, 8406) * 300;
            const l = 60 + hash(i, 8407) * 90;
            return `M${r1(x)} ${r1(y)}q${r1((i % 2 ? 1 : -1) * 22)} ${r1(-l * 0.5)} ${r1((i % 2 ? -1 : 1) * 6)} ${r1(-l)}q${r1((i % 2 ? -1 : 1) * 10)} -10 ${r1((i % 2 ? 1 : -1) * 4)} -20`;
          })
          .join(''),
        WARDEN,
        1.6,
        { opacity: 0.35 }
      ),
      path(range(16).map((i) => ell(-120 + hash(i, 8408) * 240, -620 + hash(i, 8409) * 460, 1.6 + hash(i, 8410) * 2, 1.6 + hash(i, 8410) * 2)).join(''), WARDEN_LIT, { opacity: 0.4 })
    );
  }
  // Leaning into the move: forward toward the reaching hand, back away from the swung staff.
  return g(
    step === 2 ? { transform: 'skewX(5)' } : step === 1 ? { transform: 'skewX(-4)' } : {},
    ellipse(dx, -300, 160, 340, 'url(#adva-wd-aura)'),
    line(staff, WARDEN_DARK, 9, { opacity: 0.85 }),
    line(staff, WARDEN_LIT, 1.4, { opacity: 0.5, transform: 'translate(-3 0)' }),
    line(ring, WARDEN_DARK, 6),
    line(ring, WARDEN_LIT, 1.4, { opacity: 0.6 }),
    path(coat, 'url(#adva-wd-shade)'),
    line(wisps, WARDEN, 2, { opacity: 0.35 }),
    line(`M${dx} -340V-40M${-40 + dx} -300Q${-50 + dx} -170 ${-58 + dx} -40M${40 + dx} -300Q${50 + dx} -170 ${58 + dx} -40`, WARDEN_DARK, 1.4, { opacity: 0.55, ...ns }),
    line(braid, WARDEN_LIT, 2, { opacity: 0.5 }),
    // A broad sash with a plain buckle, and the coat's skirts split at the back seam.
    line('M-88 -248Q0 -238 88 -248', WARDEN_DARK, 12, { opacity: 0.45 }),
    path(box2(-13, -256, 26, 18), WARDEN_LIT, { opacity: 0.45 }),
    line('M-6 -100L-14 -20M6 -100L14 -20', '#06070a', 2, { opacity: 0.4 }),
    path(range(5).map((i) => ell(-34 + dx, -318 + i * 26 + dy * (1 - i / 5), 3, 3) + ell(34 + dx, -318 + i * 26 + dy * (1 - i / 5), 3, 3)).join(''), WARDEN_LIT, { opacity: 0.6 }),
    line(arms, WARDEN, 26, { opacity: 0.55 }),
    line(arms, WARDEN_DARK, 1.4, { opacity: 0.6, ...ns }),
    path(cape, WARDEN, { opacity: 0.6 }),
    line(chain, WARDEN_LIT, 2.4, { opacity: 0.7, 'stroke-dasharray': '5 4' }),
    path(ell(dx, -382 + dy, 13, 13), WARDEN_LIT, { opacity: 0.6 }),
    line(ell(dx, -382 + dy, 8, 8), WARDEN_DARK, 1.6),
    path(collar, WARDEN, { opacity: 0.6 }),
    path(head, WARDEN, { opacity: 0.55 }),
    path(ell(dx + fx - 10, -503 + dy, 8, 4.5) + ell(dx + fx + 10, -503 + dy, 8, 4.5), '#0a0c12', { opacity: 0.6 }),
    path(eyes, WARDEN_EYE),
    path(`M${dx + fx - 12} ${-484 + dy}L${dx + fx - 2} ${-446 + dy}L${dx + fx + 12} ${-484 + dy}Q${dx + fx} ${-476 + dy} ${dx + fx - 12} ${-484 + dy}Z`, WARDEN_DARK, { opacity: 0.6 }),
    line(`M${dx + fx - 6} ${-482 + dy}q6 3 12 0M${dx + fx} ${-500 + dy}v10M${dx - 20} ${-490 + dy}q4 12 10 16M${dx + 20} ${-490 + dy}q-4 12 -10 16`, WARDEN_DARK, 1.4, { opacity: 0.7, ...ns }),
    path(cap, WARDEN_DARK, { opacity: 0.85 }),
    line(`M${-25 + dx} ${-534 + dy}Q${dx} ${-528 + dy} ${25 + dx} ${-534 + dy}`, WARDEN_LIT, 2, { opacity: 0.6 }),
    path(ell(dx, -548 + dy, 6, 6), WARDEN_LIT, { opacity: 0.7 }),
    path(handsD, WARDEN, { opacity: 0.75 }),
    line(handsD, WARDEN_LIT, 1.2, { opacity: 0.6, ...ns }),
    line(outline, WARDEN_LIT, 1.4, { opacity: 0.55, ...ns })
  );
}

function wardenHall(state: Readonly<AdventureState>): SVGGElement {
  const s = LATE_SHAPES['warden-hall'];
  const gone = isSet(state, 'shade-gone');
  const step = (((state.flags['shade-step'] ?? 0) % 4) + 4) % 4;
  const V = [1000, 440] as const;
  const end = { x0: 400, top: 150, base: 740 };
  const at = (y: number, x: number): number => V[1] + (y - V[1]) * ((x - V[0]) / (end.x0 - V[0]));
  const lTop = at(end.top, -20);
  const lBase = at(end.base, -20);
  // Buttresses down the left wall, iron rings and chains between them.
  const butt = [0, 190, 300] as const;
  const buttresses = butt
    .map((x, i) => {
      const w = 70 - i * 18;
      return `M${x} ${r1(at(end.top, x))}L${x + w} ${r1(at(end.top, x + w))}V${r1(at(end.base, x + w))}L${x} ${r1(at(end.base, x))}Z`;
    })
    .join('');
  const courses = range(11)
    .map((i) => {
      const y = end.top + ((i + 1) * (end.base - end.top)) / 12;
      return seg(-20, at(y, -20), end.x0, y);
    })
    .join('');
  // Ceiling beams across the hall, iron-strapped.
  const beams = [
    [-20, 46],
    [60, 34],
    [118, 24]
  ] as const;
  const beamD = beams.map(([y, h]) => `M-20 ${y}H1620V${y + h}H-20Z`).join('');
  const straps = beams.map(([y, h]) => range(8).map((i) => `M${100 + i * 200} ${y}v${h}`).join('')).join('');
  // The iron gate in its arch at the end of the hall.
  const gt = s.gate;
  const gx0 = gt.x + 20;
  const gw = gt.w - 40;
  const spring = 370;
  const opening = `M${gx0} ${end.base}V${spring}A${gw / 2} ${gw / 2} 0 0 1 ${gx0 + gw} ${spring}V${end.base}Z`;
  const bars = range(9)
    .map((i) => {
      const x = gx0 + ((i + 1) * gw) / 10;
      const dxC = x - (gx0 + gw / 2);
      const top = spring - Math.sqrt(Math.max(0, (gw / 2) ** 2 - dxC * dxC));
      return `M${r1(x)} ${end.base}V${r1(top + 4)}`;
    })
    .join('');
  const rails = `M${gx0} 470H${gx0 + gw}M${gx0} 620H${gx0 + gw}M${gx0} 720H${gx0 + gw}M${gx0} ${spring}H${gx0 + gw}`;
  const spikes = range(9)
    .map((i) => {
      const x = gx0 + ((i + 1) * gw) / 10;
      return `M${r1(x - 6)} ${spring - 2}L${r1(x)} ${spring - 22}L${r1(x + 6)} ${spring - 2}Z`;
    })
    .join('');
  const ringStones = range(12)
    .map((i) => {
      const a = Math.PI * (i / 11);
      const r = gw / 2;
      const cx = gx0 + r;
      return seg(cx - r * Math.cos(a), spring - r * Math.sin(a), cx - (r + 36) * Math.cos(a), spring - (r + 36) * Math.sin(a));
    })
    .join('');
  const shadeX = s.shade.x + s.shade.w / 2;

  return g(
    { class: 'adva-warden-hall' },
    defs(
      linear('adva-wd-end', [[0, '#252326'], [1, '#3a3739']]),
      linear('adva-wd-floor', [[0, '#2f2d2e'], [1, '#141315']]),
      linear('adva-wd-beyond', [[0, '#020203'], [1, '#0b0b0d']]),
      ...(gone
        ? []
        : [
            linear('adva-wd-shade', [[0, WARDEN, 0.62], [0.72, WARDEN, 0.4], [1, WARDEN, 0]]),
            linear('adva-wd-fade', [[0, WARDEN, 0.32], [0.5, WARDEN, 0.1], [0.8, WARDEN, 0]]),
            radial('adva-wd-aura', [[0, WARDEN_LIT, 0.16], [0.55, WARDEN_LIT, 0.05], [1, WARDEN_LIT, 0]])
          ]),
      userRadial('adva-wd-lens', 760, 940, 820, [[0, COLD_LIGHT, 0.28], [0.45, COLD_LIGHT, 0.08], [1, COLD_LIGHT, 0]]),
      radial('adva-wd-vignette', VIGNETTE)
    ),
    rect(0, 0, 1600, 900, '#08080a'),
    // The end wall of dressed blocks: blind arches, iron rings and a stone bench.
    rect(end.x0, end.top, 1220, end.base - end.top, 'url(#adva-wd-end)'),
    line(masonry(end.x0, end.top, 1220, end.base - end.top, 46, 120, 8410), DRESSED_LIT, 1, { opacity: 0.16, transform: 'translate(1.5 2)' }),
    line(masonry(end.x0, end.top, 1220, end.base - end.top, 46, 120, 8410), DRESSED_JOINT, 1.6),
    path('M470 740V420A100 100 0 0 1 670 420V740Z M930 740V420A100 100 0 0 1 1130 420V740Z', DRESSED),
    line('M470 740V420A100 100 0 0 1 670 420V740M930 740V420A100 100 0 0 1 1130 420V740', DRESSED_JOINT, 3),
    line('M478 740V422A92 92 0 0 1 662 422M938 740V422A92 92 0 0 1 1122 422', DRESSED_LIT, 1.2, { opacity: 0.3 }),
    line(ell(570, 470, 18, 18) + ell(1030, 470, 18, 18) + 'M552 470Q540 560 560 640M1048 470Q1060 560 1040 640', GATE_IRON, 5),
    line(ell(570, 470, 18, 18) + ell(1030, 470, 18, 18), GATE_LIT, 1.2, { opacity: 0.5 }),
    armsRelief(570, 262, 0.7, '#2e2b2c', '#575354', DRESSED_LIT),
    armsRelief(1030, 262, 0.7, '#2e2b2c', '#575354', DRESSED_LIT),
    path(range(20).map((i) => box2(420 + i * 62, 150, 30, 22)).join(''), '#454142'),
    line(range(20).map((i) => `M${420 + i * 62} 172h30`).join(''), DRESSED_LIT, 1.2, { opacity: 0.3 }),
    path('M440 740V690H1220V740Z', '#4a4648'),
    line('M440 690H1220', DRESSED_LIT, 1.4, { opacity: 0.4 }),
    // The gate.
    path(`M${gx0 - 36} ${end.base}V${spring}A${gw / 2 + 36} ${gw / 2 + 36} 0 0 1 ${gx0 + gw + 36} ${spring}V${end.base}Z`, '#4b4749'),
    line(ringStones + range(9).map((i) => seg(gx0 - 36, spring + 40 + i * 40, gx0, spring + 40 + i * 40) + seg(gx0 + gw, spring + 20 + i * 40, gx0 + gw + 36, spring + 20 + i * 40)).join(''), DRESSED_JOINT, 1.8),
    path(opening, 'url(#adva-wd-beyond)'),
    path(`M${gx0 + 60} ${end.base}V520H${gx0 + gw - 60}V${end.base}Z`, '#121214'),
    line(range(5).map((i) => seg(gx0 + 70, 540 + i * 36, gx0 + gw - 70, 540 + i * 36)).join(''), '#1d1d20', 1.6),
    line(bars, GATE_IRON, 8),
    line(bars, GATE_LIT, 1.2, { opacity: 0.45, transform: 'translate(-2.5 0)' }),
    line(rails, GATE_IRON, 10),
    line(rails, GATE_LIT, 1.2, { opacity: 0.4, transform: 'translate(0 -4)' }),
    path(spikes, GATE_IRON),
    path(box2(gx0 + gw / 2 - 24, 560, 48, 64), '#1a1c20'),
    line(ell(gx0 + gw / 2, 600, 14, 14), GATE_LIT, 3),
    path(ell(gx0 + gw / 2, 578, 5, 8), '#050506'),
    line(opening.replace(/Z$/, ''), RIM, 2, { opacity: 0.6 }),
    // The ceiling beams.
    path(beamD, '#2b2622'),
    line(straps, GATE_IRON, 4),
    line(beams.map(([y, h]) => `M-20 ${y + h}H1620`).join(''), DRESSED_LIT, 1.4, { opacity: 0.3 }),
    // The floor.
    path(`M-20 ${r1(lBase)}L${end.x0} ${end.base}H1620V920H-20Z`, 'url(#adva-wd-floor)'),
    line(flagstones(end.base, V[0], V[1], 8411), DRESSED_JOINT, 1.4, { opacity: 0.85 }),
    path(ell(420, 832, 120, 16) + ell(1180, 790, 90, 11) + ell(980, 868, 70, 10), '#232227', { opacity: 0.9 }),
    line('M330 830q90 -8 180 0M1110 788q70 -6 140 0M930 866q50 -6 100 0', COLD_LIGHT, 1.4, { opacity: 0.35 }),
    line('M560 770l30 10l16 -6l22 8M1300 820l-20 8l14 10', GATE_IRON, 4, { 'stroke-dasharray': '7 3' }),
    // The left wall with its buttresses.
    path(`M-20 ${r1(lTop)}L${end.x0} ${end.top}V${end.base}L-20 ${r1(lBase)}Z`, '#2e2b2d'),
    line(courses, DRESSED_JOINT, 1.6),
    path(buttresses, '#3f3b3d'),
    line(buttresses, DRESSED_LIT, 1.4, { opacity: 0.35 }),
    line(ell(130, at(480, 130), 10, 14) + ell(250, at(470, 250), 7, 10) + `M130 ${r1(at(480, 130) + 14)}q-6 60 4 110M250 ${r1(at(470, 250) + 10)}q-4 40 2 74`, GATE_IRON, 4),
    line(`M${end.x0} ${end.top}V${end.base}`, '#050506', 4, { opacity: 0.6 }),
    // The shade before the gate, and its shadow thrown up the wall by the lens.
    ...(gone
      ? [line(`M${shadeX - 70} 744q70 -10 140 0`, WARDEN_DARK, 2, { opacity: 0.3 })]
      : [
          g({ transform: `translate(${shadeX + 40} 740) scale(1.25 1.1)`, opacity: step === 3 ? 0.12 : 0.35 }, path('M-70 -430Q-86 -400 -88 -330L-100 -10H100L88 -330Q86 -400 70 -430L40 -490L25 -566H-25L-40 -490Z', '#020204')),
          g({ transform: `translate(${shadeX} 742)` }, wardenShade(step))
        ]),
    rect(0, 0, 1600, 900, 'url(#adva-wd-lens)'),
    rect(0, 0, 1600, 900, 'url(#adva-wd-vignette)')
  );
}

/** Scenes of Adventure A drawn in this module (registered in `art.ts`); helpers come from `./art`. */
export const ART_LATE_A: Readonly<Record<string, (state: Readonly<AdventureState>) => SVGGElement>> = {
  'shaft-mouth': shaftMouth,
  'relief-hall': reliefHall,
  'guardian-gallery': guardianGallery,
  'echo-hall': echoHall,
  'warden-hall': wardenHall
};
