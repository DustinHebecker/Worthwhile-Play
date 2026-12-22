import type { AdventureState } from '@wp/adventure-engine';
import { BRASS, BRASS_DARK, BRASS_LIT, IRON, IRON_LIT, LAMP_GLOW, PAPER, RIM, SHADOW, VIGNETTE, box, defs, drips, ell, ellipse, g, has, hash, isSet, line, linear, masonry, path, r1, radial, range, rect, seg, smoke, stoneWall } from './art';
import { BLACK_LAKE, ICE, ICE_DEEP, ICE_LIT, SNOW_LIT, STONE, STONE_D, STONE_L, apprentice, folk, keepersSign, rose, vignette, type Folk } from './art-north';
import { DEEP_SHAPES, FLOOR, MOMENTS } from './deep';

/**
 * Chapters 18–21 of Adventure A: the inside of the dam of ice, in the winter light and with the figures of `art-north.ts`.
 * State shows by shape: the water's height in both troughs, the plug or the open passage, each stone at its notch and the
 * counterweight over its winch, each candle's height and flame, you on your slab and the figure upside down under its
 * own. Things you can use carry a warm rim. No `<text>` and no randomness (scatter uses a hash). Ids start with `adva-n`.
 */

type S_ = Readonly<AdventureState>;
const S = DEEP_SHAPES;
const COPPER = '#c57a45';
const COPPER_D = '#6d3a1c';
const COPPER_L = '#f0b483';
const WARM = '#7fb9b4';
const WARM_L = '#d4efe6';
const flag = (s: S_, f: string): number => s.flags[f] ?? 0;
const STEAM = '#eef6f8';

/** Walls of old ice: a blue vault with courses, cracks and light standing in it. */
const iceHall = (id: string, seed: number, floor = 760): SVGElement[] => [
  defs(linear(`${id}-ice`, [[0, '#3f6f86'], [0.5, '#79aec1'], [1, '#345c72']]), linear(`${id}-floor`, [[0, '#86b6c6'], [1, '#2f5367']]), radial(`${id}-blue`, [[0, '#d2f3fc', 0.5], [1, '#d2f3fc', 0]]), radial(`${id}-lamp`, LAMP_GLOW), radial(`${id}-vig`, VIGNETTE)),
  rect(0, 0, 1600, 900, `url(#${id}-ice)`),
  path(range(5).map((i) => ell(140 + i * 330, 200 + hash(i, seed) * 300, 190, 130)).join(''), `url(#${id}-blue)`),
  line(range(16).map((i) => { const x = hash(i, seed + 1) * 1600; const y = 60 + hash(i, seed + 2) * 560; return `M${r1(x)} ${r1(y)}l${r1(-20 + hash(i, seed + 3) * 40)} ${r1(50 + hash(i, seed + 4) * 60)}l${r1(-14 + hash(i, seed + 5) * 40)} ${r1(30 + hash(i, seed + 6) * 40)}`; }).join(''), ICE_LIT, 3, { opacity: 0.55 }),
  path(`M0 0H1600V90Q1500 130 1380 96T1120 110T820 92T520 112T240 94T0 120Z`, '#274a5d'),
  path(range(26).map((i) => `M${20 + i * 62} 96l8 ${r1(20 + hash(i, seed + 7) * 60)}l9 ${r1(-20 - hash(i, seed + 7) * 60)}Z`).join(''), ICE_LIT, { opacity: 0.8 }),
  path(`M0 ${floor}Q400 ${floor - 22} 800 ${floor}T1600 ${floor}V900H0Z`, `url(#${id}-floor)`),
  line(`M0 ${floor}Q400 ${floor - 22} 800 ${floor}T1600 ${floor}`, ICE_LIT, 4, { opacity: 0.7 })
];
/** Steps going down (or up) into the dark. */
const steps = (x: number, y: number, w: number, n: number, down: boolean): SVGGElement =>
  g(
    {},
    path(`M${x} ${y + 40}Q${x + w / 2} ${y - 70} ${x + w} ${y + 40}V${y + n * 44 + 30}H${x}Z`, '#12242e', { stroke: STONE_D, 'stroke-width': 12 }),
    path(range(n).map((i) => { const k = down ? n - 1 - i : i; return box(x + 14 + k * 9, y + 50 + i * 44, w - 28 - k * 18, 30); }).join(''), down ? '#3d6072' : '#5b8396', { stroke: '#1a3140', 'stroke-width': 3 }),
    line(`M${x} ${y + n * 44 + 30}V${y + 40}Q${x + w / 2} ${y - 70} ${x + w} ${y + 40}`, RIM, 2.5)
  );

// ---------------------------------------------------------------------------------------------------------
// Chapter 18

function warmGallery(state: S_): SVGGElement {
  const s = S['warm-gallery'];
  const sealHere = !has(state, 'lead-seal');
  const c = s.chalk;
  const p = s.pillar;
  return g(
    { class: 'adva-warm-gallery' },
    ...iceHall('adva-ng', 9800),
    // The rock on the one side, where the spring rises, and the hollow the warmth has eaten.
    path('M380 0Q420 160 560 190L600 240Q500 420 540 780H1160Q1200 460 1120 300Q1260 180 1240 0Z', '#1d3f52', { opacity: 0.8 }),
    path('M420 90L560 60L640 110L600 190L500 200Z', STONE_D, { stroke: '#1b2229', 'stroke-width': 4 }),
    // The new pipe, open at its end; warm water runs from it into the ice.
    line('M560 150H1090', COPPER_D, 44),
    line('M560 150H1090', COPPER, 34),
    line('M566 140H1086', COPPER_L, 6),
    path(box(690, 124, 22, 52) + box(880, 124, 22, 52), COPPER_D),
    path('M780 124V96M768 96h26', 'none', { stroke: IRON_LIT, 'stroke-width': 9 }),
    ellipse(1094, 150, 12, 20, '#241208'),
    path('M1088 160Q1120 190 1112 300Q1130 430 1104 560L1126 770H1080Q1094 430 1084 300Q1096 200 1080 168Z', WARM, { opacity: 0.75 }),
    line('M1096 180Q1110 320 1100 470T1104 760', WARM_L, 5, { opacity: 0.8 }),
    ellipse(1104, 776, 110, 14, WARM_L, { opacity: 0.6 }),
    line('M560 126H1088', RIM, 2.5),
    sealHere ? g({ class: 'adva-n-seal' }, line('M1080 176Q1096 220 1106 268', '#8d949c', 4), ellipse(1106, 306, 40, 42, '#7d858e', { stroke: '#3a4047', 'stroke-width': 4 }), path(rose(1106, 306, 28), '#c9d0d7', { stroke: '#4a5159', 'stroke-width': 1.5 }), line('M1070 290Q1080 268 1106 264', RIM, 3)) : g({}),
    // The pillar: thinner at its waist, wet, carrying everything.
    path(`M${p.x + 10} ${p.y - 60}Q${p.x + 60} ${p.y + 150} ${p.x + 50} ${p.y + 270}Q${p.x + 40} ${p.y + 420} ${p.x - 6} ${p.y + 520}H${p.x + 246}Q${p.x + 200} ${p.y + 420} ${p.x + 190} ${p.y + 270}Q${p.x + 180} ${p.y + 150} ${p.x + 230} ${p.y - 60}Z`, ICE, { stroke: ICE_DEEP, 'stroke-width': 5 }),
    line(`M${p.x + 80} ${p.y + 20}Q${p.x + 96} ${p.y + 200} ${p.x + 84} ${p.y + 460}M${p.x + 150} ${p.y + 60}Q${p.x + 138} ${p.y + 240} ${p.x + 160} ${p.y + 440}`, SNOW_LIT, 7, { opacity: 0.7 }),
    line(`M${p.x + 120} ${p.y + 130}l-18 50l30 40l-14 60`, '#2c5b70', 5),
    drips([[p.x + 60, p.y + 280, 120], [p.x + 184, p.y + 300, 150], [980, 170, 260]], 9803),
    // The slab with the chalk writing.
    path(box(c.x, c.y, c.w, c.h), '#3a434c', { stroke: '#1d242b', 'stroke-width': 8 }),
    line(range(6).map((i) => `M${c.x + 28} ${c.y + 36 + i * 28}` + range(9 - (i % 3)).map((k) => `q8 ${-7 - hash(i * 9 + k, 9805) * 6} 15 0t15 0`).join('')).join(''), '#e8edf0', 3.5),
    line(`M${c.x} ${c.y + c.h}V${c.y}H${c.x + c.w}`, RIM, 2.5),
    steps(s.steps.x + 10, s.steps.y + 40, 300, 8, true),
    path(smoke(1390, 470, 9806, 8) + smoke(1330, 520, 9807, 7), STEAM, { opacity: 0.3 }),
    apprentice(480, 850, 300),
    vignette('adva-ng')
  );
}

/** A trough with its marks: `level` of `max` measures stand in it. */
function trough(cls: string, b: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }, level: number, max: number): SVGGElement {
  const top = b.y + 40;
  const bottom = b.y + b.h - 40;
  const unit = (bottom - top - 16) / max;
  const y = bottom - level * unit;
  return g(
    { class: cls, 'data-level': level },
    ellipse(b.x + b.w / 2, b.y + b.h - 4, b.w * 0.55, 14, SHADOW, { opacity: 0.35 }),
    path(box(b.x + 20, bottom, 44, 44) + box(b.x + b.w - 64, bottom, 44, 44), STONE_D),
    path(`M${b.x} ${top}H${b.x + b.w}L${b.x + b.w - 26} ${bottom}H${b.x + 26}Z`, STONE, { stroke: '#262d35', 'stroke-width': 6 }),
    path(`M${b.x + 20} ${top}H${b.x + b.w - 20}L${b.x + b.w - 42} ${bottom - 12}H${b.x + 42}Z`, '#1a2229'),
    level > 0 ? path(`M${r1(b.x + 20 + ((y - top) / (bottom - top)) * 22)} ${r1(y)}H${r1(b.x + b.w - 20 - ((y - top) / (bottom - top)) * 22)}L${b.x + b.w - 42} ${bottom - 12}H${b.x + 42}Z`, WARM) : g({}),
    level > 0 ? line(`M${r1(b.x + 26 + ((y - top) / (bottom - top)) * 22)} ${r1(y)}q${r1(b.w * 0.2)} -8 ${r1(b.w * 0.4)} 0t${r1(b.w * 0.4)} 0`, WARM_L, 5) : g({}),
    line(range(max).map((i) => seg(b.x + b.w - 96, bottom - (i + 1) * unit, b.x + b.w - 56, bottom - (i + 1) * unit)).join(''), '#f0e6c8', 6),
    line(`M${b.x} ${top}H${b.x + b.w}`, RIM, 3)
  );
}

function meltChamber(state: S_): SVGGElement {
  const s = S['melt-chamber'];
  const open = isSet(state, 'plug-open');
  const tap = (b: { readonly x: number; readonly y: number; readonly w: number }, fish: boolean): SVGGElement => {
    const cx = b.x + b.w / 2;
    return g(
      {},
      line(seg(cx, 90, cx, b.y + 60), BRASS_DARK, 22),
      fish
        ? path(`M${cx - 66} ${b.y + 90}Q${cx - 20} ${b.y + 40} ${cx + 40} ${b.y + 80}L${cx + 72} ${b.y + 56}V${b.y + 124}L${cx + 40} ${b.y + 100}Q${cx - 20} ${b.y + 140} ${cx - 66} ${b.y + 90}Z`, BRASS, { stroke: BRASS_DARK, 'stroke-width': 4 })
        : path(`M${cx - 52} ${b.y + 118}Q${cx - 70} ${b.y + 70} ${cx - 30} ${b.y + 62}Q${cx - 26} ${b.y + 40} ${cx - 8} ${b.y + 58}H${cx + 8}Q${cx + 26} ${b.y + 40} ${cx + 30} ${b.y + 62}Q${cx + 70} ${b.y + 70} ${cx + 52} ${b.y + 118}Z`, BRASS, { stroke: BRASS_DARK, 'stroke-width': 4 }),
      path(fish ? ell(cx - 38, b.y + 84, 5, 5) : ell(cx - 18, b.y + 62, 5, 5) + ell(cx + 18, b.y + 62, 5, 5), '#1c1408'),
      path(box(cx - 9, b.y + (fish ? 108 : 118), 18, 30), BRASS_DARK),
      line(`M${cx - 40} ${b.y + 66}q30 -24 70 -4`, RIM, 3)
    );
  };
  return g(
    { class: 'adva-melt-chamber' },
    ...iceHall('adva-nm', 9810, 700),
    // The far wall of rock with the four small notches, the plug or the passage in it.
    path('M1040 90Q1300 60 1600 110V740H1060Q1000 420 1040 90Z', STONE_D, { stroke: '#1b2229', 'stroke-width': 6 }),
    line(masonry(1060, 110, 540, 620, 68, 130, 9812), '#262d35', 3),
    path(range(4).map((i) => box(1196 + i * 28, 196, 12, 34)).join(''), '#11161b'),
    open
      ? g({ class: 'adva-n-plug', 'data-open': 1 }, path('M1120 740V360Q1260 200 1400 360V740Z', '#0a1218', { stroke: STONE_L, 'stroke-width': 8 }), path('M1160 740V400Q1260 270 1360 400V740Z', '#16303f'), line(range(7).map((i) => seg(1140 + i * 40, 370 - (3 - Math.abs(3 - i)) * 32, 1140 + i * 40, 400 - (3 - Math.abs(3 - i)) * 32)).join(''), ICE_LIT, 7), ellipse(1260, 748, 170, 16, WARM_L, { opacity: 0.5 }))
      : g({ class: 'adva-n-plug', 'data-open': 0 }, path('M1110 744V350Q1250 210 1396 350V744Z', '#c5dde5', { stroke: ICE_DEEP, 'stroke-width': 7 }), path('M1140 720V370Q1200 280 1250 272Q1190 380 1196 720Z', SNOW_LIT, { opacity: 0.6 }), line('M1290 330l20 90l-24 80l30 120', '#8fb3c2', 5), line('M1110 744V350Q1250 210 1396 350', RIM, 3)),
    // The way on beside it shows the same light once it is open.
    open ? path('M1440 740V400Q1505 320 1570 400V740Z', '#1f4458', { stroke: STONE_L, 'stroke-width': 6 }) : path('M1440 740V400Q1505 320 1570 400V740Z', '#343c45', { stroke: '#262d35', 'stroke-width': 6 }),
    open ? line('M1440 740V400Q1505 320 1570 400', RIM, 3) : g({}),
    tap(s['tap-great'], true),
    tap(s['tap-small'], false),
    // The gutter from the great trough to the plug, with its slide.
    path('M480 590L560 690H1120V726H540L460 640Z', STONE, { stroke: '#262d35', 'stroke-width': 5 }),
    line('M500 612L566 704H1116', '#182129', 9),
    trough('adva-n-great', s['great-trough'], flag(state, 'great'), 5),
    trough('adva-n-small', s['small-trough'], flag(state, 'small'), 3),
    // The wooden plug of the small trough; the slide.
    path('M700 716h50l-8 62h-34Z', '#8a6440', { stroke: '#3a2717', 'stroke-width': 4 }),
    line('M725 778v26', '#c9b58d', 6),
    ellipse(725, 820, 60, 12, '#142029'),
    line('M698 716h54', RIM, 3),
    open ? g({}) : g({ class: 'adva-n-slide' }, path(box(940, 470, 26, 220) + box(1000, 470, 26, 220), STONE_D), path(box(958, 560, 50, 160), STONE_L, { stroke: '#262d35', 'stroke-width': 4 }), path(box(934, 452, 98, 24), STONE_L), line('M983 560V430M950 430h66', IRON_LIT, 11), line('M950 424h66', RIM, 3)),
    path(smoke(300, 380, 9813, 8) + smoke(720, 440, 9814, 8) + smoke(1000, 620, 9815, 7) + smoke(480, 260, 9816, 7), STEAM, { opacity: 0.28 }),
    // Steps up again.
    path('M20 900V800H80V770H140V740H200V900Z', '#5b8396', { stroke: '#1a3140', 'stroke-width': 4 }),
    line('M20 800H80V770H140V740H200', RIM, 2.5),
    apprentice(860, 880, 250),
    vignette('adva-nm')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 19

function windingHall(state: S_): SVGGElement {
  const s = S['winding-hall'];
  const h = [1, 2, 3].map((n) => flag(state, `stone-${n}`));
  const sweep = Math.min(flag(state, 'sweep'), 2);
  const done = h[0] === 2 && h[1] === 3 && h[2] === 4;
  const kinds = ['wave', 'tower', 'key'] as const;
  const wx = [405, 705, 1005][sweep] as number;
  const notchY = (n: number): number => 490 - n * 80;
  const gr = s.grille;
  const pl = s.plate;
  return g(
    { class: 'adva-winding-hall' },
    defs(radial('adva-nh2-lamp', LAMP_GLOW), radial('adva-nh2-vig', VIGNETTE), linear('adva-nh2-floor', [[0, '#3d454e'], [1, '#171c21']])),
    stoneWall(0, 0, 1600, 780, 60, 120, 9820, '#454e58'),
    rect(0, 0, 1600, 60, '#14191e'),
    rect(0, 780, 1600, 120, 'url(#adva-nh2-floor)'),
    line('M0 780H1600', '#11161b', 8),
    ellipse(800, 420, 760, 420, 'url(#adva-nh2-lamp)', { opacity: 0.7 }),
    // The carved plate: the stair the stones must stand in.
    path(box(pl.x, pl.y, pl.w, pl.h), '#5f6a75', { stroke: '#20262d', 'stroke-width': 7 }),
    line(range(3).map((i) => box(pl.x + 22 + i * 62, pl.y + 96 - i * 32, 50, 32)).join(''), '#20262d', 4),
    line(keepersSign('wave', pl.x + 47, pl.y + 112, 0.42) + keepersSign('tower', pl.x + 109, pl.y + 80, 0.42) + keepersSign('key', pl.x + 171, pl.y + 48, 0.42), '#dfe6ea', 3),
    line(`M${pl.x + 24} ${pl.y + 176}h170` + ell(pl.x + 40, pl.y + 144, 7, 8) + `M${pl.x + 40} ${pl.y + 152}v18M${pl.x + 26} ${pl.y + 140}l14 16l14 -16`, '#20262d', 3.5),
    line(`M${pl.x} ${pl.y + pl.h}V${pl.y}H${pl.x + pl.w}`, RIM, 2.5),
    // The rail under the roof.
    rect(300, 60, 860, 16, IRON, { stroke: '#0e1216', 'stroke-width': 3 }),
    ...[0, 1, 2].map((i) => {
      const cx = 405 + i * 300;
      const y = notchY(h[i] as number);
      return g(
        { class: `adva-n-stone-${i + 1}`, 'data-notch': h[i] as number },
        // Notches: the first four of the wall's marks, the floor below.
        line(range(4).map((k) => seg(cx + 66, notchY(k + 1) + 20, cx + 100, notchY(k + 1) + 20)).join(''), '#e4d8b4', 7),
        line(seg(cx, 76, cx, y - 40), '#b99a68', 9),
        path(box(cx - 58, y - 40, 116, 74), '#7d8892', { stroke: '#262d35', 'stroke-width': 5 }),
        line(keepersSign(kinds[i] as 'wave', cx, y - 2, 0.85), '#161c22', 5),
        line(`M${cx + 48} ${y + 10}l16 10l-16 10`, '#e4d8b4', 6),
        line(`M${cx - 58} ${y + 34}V${y - 40}H${cx + 58}`, RIM, 2.5)
      );
    }),
    ...[0, 1, 2].map((i) => {
      const cx = 405 + i * 300;
      return g(
        {},
        ellipse(cx, 792, 96, 12, SHADOW, { opacity: 0.5 }),
        path(box(cx - 76, 640, 22, 150) + box(cx + 54, 640, 22, 150), '#4a3626', { stroke: '#1d130c', 'stroke-width': 3 }),
        path(box(cx - 58, 668, 116, 56), '#8a6440', { stroke: '#2f2015', 'stroke-width': 4 }),
        line(range(7).map((k) => seg(cx - 44 + k * 14, 668, cx - 50 + k * 14, 724)).join(''), '#c9b083', 5),
        line(ell(cx + 82, 696, 30, 42) + seg(cx + 82, 654, cx + 82, 738) + seg(cx + 52, 696, cx + 112, 696), IRON_LIT, 8),
        line(keepersSign(kinds[i] as 'wave', cx, 762, 0.5), '#d8dee3', 4),
        line(seg(cx - 76, 640, cx + 76, 640), RIM, 3)
      );
    }),
    // The counterweight over one of the winches.
    g(
      { class: 'adva-n-weight', 'data-over': kinds[sweep] as string },
      line(seg(wx - 72, 70, wx - 84, 546) + seg(wx + 126, 70, wx + 84, 546), IRON, 8),
      path(box(wx - 100, 542, 200, 92), '#14181c', { stroke: '#7c8791', 'stroke-width': 6 }),
      path(box(wx - 100, 542, 200, 18), '#333c45'),
      line(`M${wx - 126} 562q-20 24 0 50M${wx - 146} 554q-28 32 0 66M${wx + 126} 562q20 24 0 50`, '#aeb8c0', 5, { opacity: 0.8 }),
      line(seg(wx - 100, 542, wx + 100, 542), RIM, 3)
    ),
    // The brake.
    path(box(100, 740, 110, 40), '#4a3626', { stroke: '#1d130c', 'stroke-width': 4 }),
    line('M154 748L190 540', '#8a6440', 20),
    path(ell(192, 532, 17, 17), '#8a2a24', { stroke: '#3c0f0c', 'stroke-width': 3 }),
    line('M144 744L180 540', RIM, 3),
    // The grille: three bolts across, or drawn back.
    path(`M${gr.x} ${gr.y + gr.h}V${gr.y + 100}Q${gr.x + 150} ${gr.y - 60} ${gr.x + 300} ${gr.y + 100}V${gr.y + gr.h}Z`, '#0b1116', { stroke: STONE_L, 'stroke-width': 12 }),
    g(
      { class: 'adva-n-grille', 'data-open': done ? 1 : 0 },
      line(range(6).map((i) => seg(gr.x + 34 + i * 46 + (done ? 0 : 0), gr.y + 70 - (i === 0 || i === 5 ? -34 : 0), gr.x + 34 + i * 46, gr.y + gr.h)).join(''), BRASS, 12, { opacity: done ? 0.45 : 1 }),
      line(range(3).map((i) => seg(gr.x + (done ? -34 : 6), gr.y + 200 + i * 130, gr.x + (done ? 40 : 200), gr.y + 200 + i * 130)).join(''), IRON_LIT, 24),
      line(range(3).map((i) => seg(gr.x + (done ? -34 : 6), gr.y + 192 + i * 130, gr.x + (done ? 40 : 200), gr.y + 192 + i * 130)).join(''), BRASS_LIT, 4)
    ),
    line(`M${gr.x} ${gr.y + gr.h}V${gr.y + 100}Q${gr.x + 150} ${gr.y - 60} ${gr.x + 300} ${gr.y + 100}`, RIM, 2.5),
    apprentice(1180, 880, 250),
    vignette('adva-nh2')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 20

const MARIT: Folk = { coat: '#7fa8b8', trim: '#e6f4f8', hair: '#d7ecf2' };
/** Marit in one of her moments: a small dark figure behind the ice. */
const maritThen = (x: number, y: number, k: number): string => ell(x, y - 62 * k, 13 * k, 15 * k) + `M${r1(x - 24 * k)} ${y}Q${r1(x - 20 * k)} ${r1(y - 46 * k)} ${x} ${r1(y - 48 * k)}Q${r1(x + 20 * k)} ${r1(y - 46 * k)} ${r1(x + 24 * k)} ${y}Z`;

function iceWall(state: S_): SVGGElement {
  const n = flag(state, 'moments');
  const all = n >= MOMENTS.length;
  const inside: Record<(typeof MOMENTS)[number], (x: number, y: number) => SVGElement[]> = {
    council: (x, y) => [
      path(`M${x + 20} ${y + 250}H${x + 250}L${x + 262} ${y + 276}H${x + 8}Z`, '#28475a'),
      path(range(7).filter((i) => i !== 3).map((i) => ell(x + 34 + i * 34, y + 196 - (i % 2) * 6, 11, 13) + box(x + 20 + i * 34, y + 210, 28, 44)).join(''), '#3c6177'),
      path(maritThen(x + 136, y + 254, 1), '#142a38'),
      // Three hands are up; hers lies on the table.
      line(`M${x + 36} ${y + 214}L${x + 30} ${y + 150}M${x + 72} ${y + 214}L${x + 80} ${y + 146}M${x + 236} ${y + 214}L${x + 246} ${y + 150}`, '#3c6177', 10),
      line(`M${x + 150} ${y + 222}L${x + 178} ${y + 246}`, '#142a38', 9)
    ],
    boat: (x, y) => [
      path(`M${x + 14} ${y + 200}l30 -46l34 46ZM${x + 190} ${y + 190}l34 -52l36 52Z`, '#3c6177'),
      path(maritThen(x + 120, y + 262, 1), '#142a38'),
      path(`M${x + 40} ${y + 248}H${x + 230}Q${x + 210} ${y + 296} ${x + 170} ${y + 300}H${x + 90}Q${x + 56} ${y + 292} ${x + 40} ${y + 248}Z`, '#28475a', { stroke: '#142a38', 'stroke-width': 4 }),
      path(box(x + 138, y + 222, 34, 24), PAPER),
      line(`M${x + 8} ${y + 292}q32 -14 64 0t64 0t64 0t60 0M${x + 8} ${y + 316}q32 -14 64 0t64 0t64 0t60 0`, ICE_LIT, 4)
    ],
    pass: (x, y) => [
      path(`M${x + 8} ${y + 300}L${x + 90} ${y + 120}L${x + 134} ${y + 200}L${x + 190} ${y + 96}L${x + 262} ${y + 300}Z`, '#3c6177'),
      path(`M${x + 90} ${y + 120}l-22 48l24 -10l18 18l10 -4ZM${x + 190} ${y + 96}l-26 50l28 -8l20 22l8 -6Z`, SNOW_LIT),
      path(ell(x + 214, y + 292, 26, 9) + ell(x + 214, y + 276, 20, 8) + ell(x + 214, y + 262, 14, 7), '#28475a'),
      path(maritThen(x + 104, y + 304, 1.05), '#142a38', { transform: `rotate(12 ${x + 104} ${y + 304})` }),
      line(`M${x + 20} ${y + 230}h60M${x + 150} ${y + 250}h50M${x + 40} ${y + 270}h40`, SNOW_LIT, 4)
    ],
    water: (x, y) => [
      path(`M${x + 8} ${y + 230}Q${x + 130} ${y + 210} ${x + 262} ${y + 240}V${y + 322}H${x + 8}Z`, BLACK_LAKE),
      path(`M${x + 8} ${y + 292}Q${x + 90} ${y + 262} ${x + 170} ${y + 322}H${x + 8}Z`, '#3c6177'),
      path(maritThen(x + 74, y + 292, 0.9), '#142a38'),
      path(box(x + 98, y + 232, 30, 42), PAPER),
      line(range(6).map((i) => seg(x + 103, y + 239 + i * 6, x + 123 - (i % 2) * 5, y + 239 + i * 6)).join(''), '#4a4236', 1.6)
    ]
  };
  // The same candle, burnt down from moment to moment.
  const height = [110, 82, 54, 20];
  return g(
    { class: 'adva-ice-wall' },
    ...iceHall('adva-nw2', 9830),
    ...MOMENTS.map((id, i) => {
      const b = S['ice-wall'][id];
      const lit = n > i;
      const ch = height[i] as number;
      const cx = b.x + 226;
      const base = b.y + 356;
      return g(
        { class: `adva-n-moment-${id}`, 'data-lit': lit ? 1 : 0 },
        path(`M${b.x} ${b.y + 60}Q${b.x + 135} ${b.y - 40} ${b.x + 270} ${b.y + 60}V${b.y + 380}H${b.x}Z`, lit ? '#a9d3df' : '#6b9db1', { stroke: ICE_LIT, 'stroke-width': 7 }),
        lit ? ellipse(cx, base - ch - 20, 190, 180, 'url(#adva-nw2-lamp)') : g({}),
        ...inside[id](b.x, b.y),
        path(box(cx - 12, base - ch, 24, ch), '#efe0ae', { stroke: '#8d7a45', 'stroke-width': 3, class: 'adva-n-candle' }),
        line(seg(cx, base - ch, cx, base - ch - 10), '#2a241a', 4),
        path(box(cx - 28, base, 56, 12), BRASS_DARK),
        lit ? path(`M${cx} ${base - ch - 8}q-17 -22 0 -48q17 26 0 48Z`, '#ffcf6a', { stroke: '#ff9a3c', 'stroke-width': 3 }) : g({}),
        line(`M${b.x} ${b.y + 380}V${b.y + 60}Q${b.x + 135} ${b.y - 40} ${b.x + 270} ${b.y + 60}`, RIM, 2.5)
      );
    }),
    // The way on.
    path('M1320 780V380Q1435 220 1550 380V780Z', '#0c1a23', { stroke: STONE_D, 'stroke-width': 12 }),
    path('M1370 780V420Q1435 320 1500 420V780Z', '#183646'),
    line('M1320 780V380Q1435 220 1550 380', RIM, 2.5),
    // Marit herself, made of light, once all four burn.
    all ? g({ class: 'adva-n-marit' }, ellipse(775, 720, 200, 190, 'url(#adva-nw2-blue)'), g({ opacity: 0.86 }, folk(775, 868, 300, MARIT, 'adva-n-marit-figure')), line('M720 640q-30 40 -20 90M834 630q34 50 18 104', SNOW_LIT, 3, { opacity: 0.8 })) : g({}),
    ellipse(420, 640, 230, 200, 'url(#adva-nw2-lamp)'),
    apprentice(420, 872, 290),
    path(box(466, 690, 12, 34), '#efe0ae'),
    path('M472 690q-10 -14 0 -30q10 16 0 30Z', '#ffcf6a'),
    vignette('adva-nw2')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 21

function firstHall(): SVGGElement {
  const a = S['first-hall']['panel-tell'];
  const b = S['first-hall']['panel-call'];
  const man = (x: number, y: number, k = 1): string => ell(x, y - 58 * k, 11 * k, 12 * k) + `M${x} ${r1(y - 46 * k)}V${r1(y - 18 * k)}M${x} ${r1(y - 18 * k)}l${r1(-11 * k)} ${r1(18 * k)}M${x} ${r1(y - 18 * k)}l${r1(11 * k)} ${r1(18 * k)}`;
  const frame = (p: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }): SVGElement[] => [path(box(p.x, p.y, p.w, p.h), '#6a7581', { stroke: '#20262d', 'stroke-width': 9 }), line(`M${p.x} ${p.y + p.h}V${p.y}H${p.x + p.w}`, RIM, 2.5)];
  const tell = [0, 1, 2].map((i) => man(a.x + 50 + i * 44, a.y + 170) + `M${a.x + 50 + i * 44} ${a.y + 132}l16 -14` + `M${a.x + 66 + i * 44} ${a.y + 116}q18 60 ${40 - i * 8} 100`).join('');
  const waves = (x: number, y: number, n: number): string => range(3).map((r) => `M${x} ${y + r * 24}` + range(n).map(() => 'q15 -15 30 0t30 0').join('')).join('');
  const foot = (x: number, y: number, back = false): string => ell(x, y, 8, 4) + ell(x + (back ? 10 : -10), y, 3, 3);
  return g(
    { class: 'adva-first-hall' },
    defs(radial('adva-nk-lamp', LAMP_GLOW), radial('adva-nk-vig', VIGNETTE), radial('adva-nk-blue', [[0, '#c8f0ff', 0.6], [1, '#c8f0ff', 0]]), linear('adva-nk-floor', [[0, '#4a535d'], [1, '#1b2026']])),
    stoneWall(0, 0, 1600, 740, 86, 190, 9840, '#4a545f'),
    path('M0 0H1600V90Q1200 150 800 110T0 130Z', '#171d23'),
    rect(0, 740, 1600, 160, 'url(#adva-nk-floor)'),
    line('M0 740H1600', '#12171c', 8),
    ellipse(590, 380, 720, 380, 'url(#adva-nk-lamp)'),
    // First carving: people telling the wave their stories, which come up again as a boat, a house, a child.
    ...frame(a),
    line(tell, '#1b2128', 7),
    line(waves(a.x + 24, a.y + 226, 6), '#1b2128', 6),
    line(`M${a.x + 236} ${a.y + 210}q10 -60 40 -70M${a.x + 296} ${a.y + 210}q6 -50 30 -60M${a.x + 350} ${a.y + 210}q4 -50 18 -66`, '#1b2128', 5, { 'stroke-dasharray': '10 9' }),
    line(`M${a.x + 220} ${a.y + 122}h56l-12 20h-34ZM${a.x + 248} ${a.y + 120}v-44l26 34M${a.x + 296} ${a.y + 138}v-34l24 -22l24 22v34Z` + man(a.x + 382, a.y + 138, 0.9) + `M${a.x + 382} ${a.y + 92}l-20 -16M${a.x + 382} ${a.y + 92}l20 -16`, '#1b2128', 6),
    // Second carving: the listener walks into the wave; the bell, twice; the footprints turn round.
    ...frame(b),
    line(waves(b.x + 24, b.y + 226, 3), '#1b2128', 6),
    line(man(b.x + 120, b.y + 214, 1.05) + ell(b.x + 100, b.y + 154, 9, 12), '#1b2128', 7),
    line(`M${b.x + 330} ${b.y + 300}V${b.y + 120}h70V${b.y + 300}M${b.x + 322} ${b.y + 120}L${b.x + 365} ${b.y + 66}L${b.x + 408} ${b.y + 120}`, '#1b2128', 7),
    path(`M${b.x + 344} ${b.y + 172}q4 -40 21 -40t21 40Z` + `M${b.x + 190} ${b.y + 96}q4 -40 21 -40t21 40ZM${b.x + 262} ${b.y + 96}q4 -40 21 -40t21 40Z`, '#1b2128'),
    path([0, 1, 2, 3].map((i) => foot(b.x + 300 - i * 36, b.y + 262 + (i % 2) * 12)).join('') + [0, 1, 2, 3].map((i) => foot(b.x + 190 + i * 36, b.y + 298 + (i % 2) * 10, true)).join(''), '#1b2128'),
    // Stair down to clear ice, blue light standing in it.
    ellipse(1350, 690, 260, 200, 'url(#adva-nk-blue)'),
    path('M1170 780L1230 520H1480L1540 780V860H1170Z', '#16303f', { stroke: STONE_L, 'stroke-width': 9 }),
    path(range(5).map((i) => box(1236 - i * 12, 540 + i * 50, 238 + i * 24, 34)).join(''), '#59717f', { stroke: '#1a2630', 'stroke-width': 4 }),
    path('M1180 810H1532V856H1174Z', ICE, { stroke: ICE_LIT, 'stroke-width': 4 }),
    line('M1170 780L1230 520H1480', RIM, 3),
    apprentice(860, 878, 300),
    vignette('adva-nk')
  );
}

/** The centre of a slab on the picture, and how large things are there. */
export function slab([x, y]: readonly [number, number]): readonly [number, number, number] {
  const w = [220, 190, 165][y] as number;
  return [800 + (x - 1) * w, [672, 508, 376][y] as number, [1, 0.86, 0.75][y] as number];
}

function mirrorIce(state: S_): SVGGElement {
  const gone = isSet(state, 'mirror-gone');
  const s = S['mirror-ice'];
  const [yx, yy, yk] = slab([flag(state, 'you-x'), flag(state, 'you-y')]);
  const [ix, iy, ik] = slab([flag(state, 'it-x'), flag(state, 'it-y')]);
  const [px, py, pk] = slab(FLOOR.pillar);
  const [tx, ty] = slab(FLOOR.thin);
  const arrow = (x: number, y: number, dx: number, dy: number): string => `M${x - dx * 40 + dy * 26} ${y - dy * 40 + dx * 26}L${x} ${y}L${x - dx * 40 - dy * 26} ${y - dy * 40 - dx * 26}`;
  return g(
    { class: 'adva-mirror-ice' },
    defs(linear('adva-nq-ice', [[0, '#9cc9d8'], [1, '#4d8299']]), radial('adva-nq-blue', [[0, '#d8f6ff', 0.45], [1, '#d8f6ff', 0]]), radial('adva-nq-vig', VIGNETTE)),
    stoneWall(0, 0, 1600, 330, 66, 150, 9850, '#46505b'),
    path('M400 316H1200L1300 760L1600 900H0L300 760Z', '#2a323a'),
    line('M352 430H1244M296 580H1302M236 746H1362', '#171d23', 5),
    // Side walls with the wave and the key cut into them.
    path('M0 0L420 240V320L300 760L0 900Z', '#3b444e', { stroke: '#1b2128', 'stroke-width': 6 }),
    path('M1600 0L1180 240V320L1300 760L1600 900Z', '#3b444e', { stroke: '#1b2128', 'stroke-width': 6 }),
    line(keepersSign('wave', 300, 440, 1.7) + keepersSign('key', 1450, 440, 1.7), '#dfe6ea', 8),
    // The far arch.
    path('M1160 270V160Q1270 40 1380 160V270Z', gone ? '#0a1016' : '#141b22', { stroke: STONE_L, 'stroke-width': 9 }),
    gone ? line('M1200 220q22 -26 44 0t44 0t44 0M1216 180q18 -20 36 0t36 0', '#9fd0e0', 5) : g({}),
    line('M1160 270V160Q1270 40 1380 160V270', RIM, 3),
    // The floor: nine slabs of clear ice over black water.
    path('M546 310H1054L1140 746H460Z', BLACK_LAKE),
    path('M546 310H1054L1140 746H460Z', 'url(#adva-nq-ice)', { opacity: 0.62, stroke: ICE_LIT, 'stroke-width': 6 }),
    ellipse(800, 520, 340, 220, 'url(#adva-nq-blue)'),
    line('M715 310L686 746M885 310L914 746M524 424H1076M494 580H1106', ICE_LIT, 5, { opacity: 0.85 }),
    // The thin slab: darker, cracked — or a hole.
    g(
      { class: 'adva-n-thin', 'data-hole': gone ? 1 : 0 },
      gone ? path(`M${tx - 88} ${ty - 40}l40 -34l58 10l66 -8l20 52l-22 56l-70 18l-74 -8l-30 -44Z`, BLACK_LAKE, { stroke: ICE_LIT, 'stroke-width': 6 }) : path(`M494 580H686L672 746H460Z`, '#1d4152', { opacity: 0.6 }),
      gone ? g({}) : line(`M${tx - 80} ${ty - 40}l50 34l-16 40l60 26M${tx - 30} ${ty - 6}l60 -34l44 18M${tx - 46} ${ty + 34}l-34 24M${tx + 30} ${ty - 40}l10 -30`, SNOW_LIT, 4)
    ),
    // The stump of a pillar on the middle slab by the wave's wall.
    path(`M${px - 46 * pk} ${py + 26}V${py - 34}Q${px} ${py - 54} ${px + 46 * pk} ${py - 34}V${py + 26}Q${px} ${py + 44} ${px - 46 * pk} ${py + 26}Z`, STONE, { stroke: '#20262d', 'stroke-width': 5 }),
    path(ell(px, py - 34, 46 * pk, 12), STONE_L, { stroke: '#20262d', 'stroke-width': 4 }),
    // The figure: head down under the ice, sole against sole with you.
    gone ? g({}) : g({ class: 'adva-n-figure', 'data-at': `${flag(state, 'it-x')},${flag(state, 'it-y')}`, transform: `translate(${ix} ${iy + 6}) scale(1 -1)`, opacity: 0.85 }, ellipse(0, -60 * ik, 62 * ik, 86 * ik, 'url(#adva-nq-blue)'), apprentice(0, 0, 146 * ik), ellipse(0, -125 * ik, 11 * ik, 13 * ik, ICE_LIT)),
    g({ class: 'adva-n-you-on', 'data-at': `${flag(state, 'you-x')},${flag(state, 'you-y')}` }, apprentice(yx, yy + 8, 230 * yk)),
    // Four ways to step.
    gone ? g({}) : line(arrow(800, 190, 0, -1) + arrow(258, 560, -1, 0) + arrow(1500, 560, 1, 0) + arrow(800, 862, 0, 1), RIM, 9),
    // Steps up again.
    path('M20 900V820H90V780H160V740H230V900Z', '#525d68', { stroke: '#1b2128', 'stroke-width': 4 }),
    gone ? g({}) : line('M20 820H90V780H160V740H230', RIM, 2.5),
    line(seg(s['thin-ice'].x + 20, 746, s['thin-ice'].x + 230, 746), gone ? ICE_LIT : RIM, 3),
    vignette('adva-nq')
  );
}

/** Scenes of Adventure A drawn in this module (registered in `art.ts`); helpers come from `./art` and `./art-north`. */
export const ART_DEEP: Readonly<Record<string, (state: S_) => SVGGElement>> = {
  'warm-gallery': warmGallery,
  'melt-chamber': meltChamber,
  'winding-hall': windingHall,
  'ice-wall': iceWall,
  'first-hall': firstHall,
  'mirror-ice': mirrorIce
};
