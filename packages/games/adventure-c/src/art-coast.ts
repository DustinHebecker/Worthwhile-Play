import {
  BRASS, BRASS_D, BRASS_L, FOG, INK, IRON, IRON_L, LAMP, LIGHT, OAK, OAK_D, OAK_L, PAPER, PAPER_D, READER, RIM, VIG,
  box, defs, door, ell, ellipse, flag, g, hangLamp, hash, knows, line, linear, path, person, r1, radial, rain, range, rect, room, seg, table, vignette, who, writing, you,
  type Person, type S_
} from './art-kit';
import { CHART, COAST_SHAPES, ISLANDS, lineAt, lineOf, LINES, SENDER, type Line, type Spot } from './coast';
import { PLACES, STREETS, TOWN_SHAPES, type Place } from './town';

/**
 * Pictures of chapters 7 and 8. State shows by shape: you and the man with the newspaper stand in the plan where you
 * are; the bridge keeper leans out only when you are with her; the loops stand as they are turned, with the sound as
 * waves beside them; the chart carries the lines you have measured, and the lightship's line as it is reported.
 */

const KEEPER: Person = { coat: '#6d5a3f', trim: '#a5402f', hair: '#8b8378', hat: 'scarf' };
const SELLER: Person = { coat: '#5f6b62', trim: '#c9b06a', hair: '#6b5a48', hat: 'scarf' };
const OPERATOR: Person = { coat: '#56607a', trim: '#e9e2cc', hair: '#7a4a2a' };
const LIGHT_KEEPER: Person = { coat: '#3f5a66', trim: '#e6e2d6', hair: '#d9d7d2' };

const spot = (p: Place): readonly [number, number] => { const s = TOWN_SHAPES['old-town'][`to-${p}`]; return [s.x + s.w / 2, s.y + s.h * 0.62]; };
/** A small house front: walls, roof, lit or dark windows. */
const house = (x: number, y: number, w: number, h: number, wall: string, lit: number, roof = '#3a3f4a'): SVGGElement =>
  g({}, path(box(x, y, w, h), wall, { stroke: INK, 'stroke-width': 3 }), path(`M${x - 8} ${y}L${x + w * 0.2} ${r1(y - h * 0.4)}H${x + w * 0.8}L${x + w + 8} ${y}Z`, roof, { stroke: INK, 'stroke-width': 3 }), path(range(4).map((i) => box(x + w * 0.12 + i * w * 0.22, y + h * 0.22, w * 0.12, h * 0.26)).join(''), '#26303d'), path(range(lit).map((i) => box(x + w * 0.12 + i * w * 0.22, y + h * 0.22, w * 0.12, h * 0.26)).join(''), '#ffd58c'));

export function oldTown(state: S_): SVGGElement {
  const s = TOWN_SHAPES['old-town'];
  const self = PLACES[flag(state, 'walk-self')] as Place;
  const foe = PLACES[flag(state, 'walk-foe')] as Place;
  const [sx, sy] = spot(self);
  const [fx, fy] = spot(foe);
  const k = s['bridge-keeper'];
  const w = s.watcher;
  const m = s['shop-window'];
  return g(
    { class: 'advc-old-town', 'data-self': self, 'data-foe': foe },
    defs(linear('advc-ot-ground', [[0, '#3f4a58'], [1, '#2a313c']]), radial('advc-ot-lamp', LIGHT), radial('advc-ot-vig', VIG)),
    rect(0, 0, 1600, 900, 'url(#advc-ot-ground)'),
    path(range(70).map((i) => box(hash(i, 201) * 1560, hash(i, 202) * 860, 26 + hash(i, 203) * 34, 18 + hash(i, 204) * 20)).join(''), '#4a5564', { opacity: 0.6 }),
    // The canal between the two shores, with its quays.
    path('M0 400Q400 372 800 396T1600 380V516Q1200 536 800 520T0 526Z', '#1b2838', { stroke: '#8b8578', 'stroke-width': 9 }),
    line(range(14).map((i) => `M${40 + i * 112} ${450 + (i % 3) * 16}q16 -7 32 0t32 0`).join(''), '#4f6a84', 3),
    // The streets; the two bridges carry them across.
    line(STREETS.map(([a, b]) => { const [x1, y1] = spot(a as Place); const [x2, y2] = spot(b as Place); return seg(x1, y1, x2, y2); }).join(''), '#8a8172', 26),
    line(STREETS.map(([a, b]) => { const [x1, y1] = spot(a as Place); const [x2, y2] = spot(b as Place); return seg(x1, y1, x2, y2); }).join(''), '#b3a78f', 14),
    // Stone bridge: three arches. Swing bridge: iron truss on its pivot.
    path(`M${s['to-stone'].x + 30} 372h140v176h-140Z`, '#a39a8a', { stroke: INK, 'stroke-width': 4 }),
    line(range(5).map((i) => `M${s['to-stone'].x + 34} ${396 + i * 32}h132`).join(''), '#6d665a', 3),
    path([0, 1, 2].map((i) => ell(s['to-stone'].x + 100, 404 + i * 54, 30, 13)).join(''), '#1b2838', { stroke: INK, 'stroke-width': 3 }),
    path(ell(1015, 458, 74, 58), '#2f3d4c', { stroke: IRON_L, 'stroke-width': 5 }),
    path('M984 366h62v182h-62Z', IRON, { stroke: INK, 'stroke-width': 4 }),
    line(range(5).map((i) => `M984 ${366 + i * 36}L1046 ${402 + i * 36}M1046 ${366 + i * 36}L984 ${402 + i * 36}`).join(''), IRON_L, 5),
    line('M984 548V366H1046', RIM, 3),
    // The places, each with something of its own.
    house(960, 616, 180, 70, '#6e6259', 1),
    path('M1036 640h28v-14l-14 -12l-14 12Z', BRASS_L, { stroke: INK, 'stroke-width': 2.5 }),
    ...range(3).map((i) => path(`M${576 + i * 66} ${730 + (i % 2) * 12}h54l-6 -22h-42Z`, ['#a5402f', '#ded6c2', '#4f6a94'][i] as string, { stroke: INK, 'stroke-width': 3 })),
    line(range(3).map((i) => `M${582 + i * 66} ${730 + (i % 2) * 12}v28M${624 + i * 66} ${730 + (i % 2) * 12}v28`).join(''), OAK_D, 4),
    house(214, 604, 90, 60, '#5f6b74', 0),
    path('M330 650q26 -20 52 0q-26 20 -52 0ZM382 650l18 -12v24Z', '#c4d3d6', { stroke: INK, 'stroke-width': 3 }),
    ...[[240, 210], [300, 180], [370, 200], [410, 240]].map(([x, y]) => g({}, line(seg(x!, y! + 40, x!, y! + 4), OAK_D, 7), path(ell(x!, y!, 28, 26), '#5f7a58', { stroke: INK, 'stroke-width': 3 }))),
    path('M300 262h70v-26l-35 -20l-35 20Z', '#d9cba0', { stroke: INK, 'stroke-width': 3 }),
    path(box(884, 208, 108, 52), '#a5402f', { stroke: INK, 'stroke-width': 3.5 }),
    path(box(894, 218, 22, 22) + box(926, 218, 22, 22) + box(958, 218, 22, 22), '#ffd58c', { stroke: INK, 'stroke-width': 2.5 }),
    line(`M880 266H1000M938 208L960 176H1010M880 190H1060`, IRON_L, 4),
    house(1140, 60, 170, 64, '#7a5a5a', 2, '#8a2f35'),
    line(range(5).map((i) => seg(1156 + i * 34, 62, 1156 + i * 34, 122)).join(''), PAPER_D, 7),
    house(1220, 300, 90, 56, '#6d4a3a', 1),
    line(`${ell(1338, 338, 20, 20)}M1338 318V358M1318 338H1358`, BRASS, 5),
    // The two of you.
    g({ class: 'advc-foe', transform: `translate(${r1(fx + 26)} 0)` }, person(0, fy + 34, 118, READER, 'advc-reader'), path(`M-26 ${r1(fy - 40)}L0 ${r1(fy - 34)}L26 ${r1(fy - 40)}V${r1(fy - 4)}L0 ${r1(fy + 2)}L-26 ${r1(fy - 4)}Z`, '#ded6c2', { stroke: INK, 'stroke-width': 2.5 })),
    g({ class: 'advc-self' }, ellipse(sx - 26, sy + 34, 56, 15, 'none', { stroke: RIM, 'stroke-width': 4 }), you(sx - 26, sy + 34, 118, who(state))),
    // The keeper leans out of her window while you are with her.
    self === 'hut'
      ? g({ class: 'advc-keeper' }, path(box(k.x, k.y, k.w, k.h), OAK, { stroke: INK, 'stroke-width': 5 }), path(box(k.x + 14, k.y + 14, k.w - 28, k.h - 62), '#ffcf86', { stroke: INK, 'stroke-width': 4 }), person(k.x + 80, k.y + 330, 300, KEEPER, 'advc-keeper-figure'), path(box(k.x - 6, k.y + k.h - 52, k.w + 12, 164), OAK_L, { stroke: INK, 'stroke-width': 4 }), line(`M${k.x + 92} ${k.y + 82}l24 10v-12`, OAK_D, 6), line(`M${k.x} ${k.y + k.h}V${k.y}H${k.x + k.w}`, RIM, 3))
      : g({}),
    // The hatter's window, and the man in it as you see him.
    path(box(m.x, m.y, m.w, m.h), OAK_D),
    path(box(m.x + 12, m.y + 12, m.w - 24, m.h - 50), '#8ea2b0', { stroke: INK, 'stroke-width': 3 }),
    path(`M${m.x + 30} ${m.y + 160}q24 -44 48 0ZM${m.x + 22} ${m.y + 160}h64v9h-64ZM${m.x + 88} ${m.y + 160}v-44h34v44ZM${m.x + 80} ${m.y + 160}h50v9h-50Z`, '#2b2320', { stroke: INK, 'stroke-width': 2.5 }),
    line(`M${m.x + 40} ${m.y + 30}L${m.x + 76} ${m.y + 90}M${m.x + 66} ${m.y + 28}L${m.x + 92} ${m.y + 70}`, '#f3f0e6', 4, { opacity: 0.6 }),
    line(`M${m.x} ${m.y + m.h}V${m.y}H${m.x + m.w}`, RIM, 3),
    path(box(w.x, w.y, w.w, w.h), '#26303d', { stroke: BRASS, 'stroke-width': 7 }),
    person(w.x + 90, w.y + 310, 300, READER, 'advc-reader-near'),
    path(`M${w.x + 8} ${w.y + 122}L${w.x + 90} ${w.y + 136}L${w.x + 172} ${w.y + 122}V${w.y + 236}L${w.x + 90} ${w.y + 250}L${w.x + 8} ${w.y + 236}Z`, '#ded6c2', { stroke: INK, 'stroke-width': 3 }),
    line(writing(w.x + 20, w.y + 154, 56, 5, 15, 205) + writing(w.x + 102, w.y + 154, 56, 5, 15, 206) + seg(w.x + 90, w.y + 136, w.x + 90, w.y + 250), '#5a5242', 2.5),
    vignette('advc-ot', 0.7)
  );
}

export function kiosk(state: S_): SVGGElement {
  const s = TOWN_SHAPES.kiosk;
  const r = s['paper-rack'];
  const l = s['kiosk-lamp'];
  const t = s['coast-tram'];
  const read = knows(state, 'nine-oclock');
  return g(
    { class: 'advc-kiosk' },
    defs(linear('advc-ki-air', [[0, '#1a2433'], [1, '#4b5a68']]), linear('advc-ki-ground', [[0, '#4a4f58'], [1, '#22272f']]), radial('advc-ki-lamp', LIGHT), radial('advc-ki-vig', VIG)),
    rect(0, 0, 1600, 900, 'url(#advc-ki-air)'),
    // Masts in the harbour, fog between them.
    line(range(6).map((i) => `M${60 + i * 110} 620V${200 + (i % 3) * 50}M${20 + i * 110} ${300 + (i % 3) * 50}h80M${60 + i * 110} ${206 + (i % 3) * 50}l44 ${90}`).join(''), '#10161f', 6),
    path('M0 600q120 -40 260 0t300 -10t300 20t400 -16t340 10V760H0Z', '#26384c'),
    ...range(4).map((i) => ellipse(160 + i * 380, 590 + (i % 2) * 40, 330, 40, FOG, { opacity: 0.16 })),
    rect(0, 740, 1600, 160, 'url(#advc-ki-ground)'),
    path(range(40).map((i) => ell(hash(i, 211) * 1600, 756 + hash(i, 212) * 130, 34, 9)).join(''), 'none', { stroke: INK, 'stroke-width': 2, opacity: 0.5 }),
    ellipse(1010, 340, 520, 420, 'url(#advc-ki-lamp)'),
    // The kiosk: a wardrobe with a striped awning.
    path(box(640, 300, 320, 450), OAK, { stroke: INK, 'stroke-width': 5 }),
    path(box(670, 330, 260, 220), '#ffcf86', { stroke: INK, 'stroke-width': 5 }),
    person(s['kiosk-seller'].x + 110, 700, 360, SELLER, 'advc-seller'),
    path(box(650, 550, 300, 190), OAK_L, { stroke: INK, 'stroke-width': 4 }),
    line('M700 560V732M750 560V732M800 560V732M850 560V732M900 560V732', OAK, 4),
    path('M610 300L650 220H950L990 300Z', '#a5402f', { stroke: INK, 'stroke-width': 4 }),
    path('M663 220h50l-26 80h-60ZM763 220h50l-6 80h-54ZM863 220h50l24 80h-60Z', PAPER),
    path('M684 380h60v44h-60ZM856 380h60v44h-60Z', PAPER, { stroke: INK, 'stroke-width': 3 }),
    line('M640 750V300M650 220H950', RIM, 3),
    // The rack: today's papers, yesterday's below.
    path(`M${r.x} ${r.y}h${r.w}l-14 ${r.h}h${-r.w + 28}Z`, OAK_D, { stroke: INK, 'stroke-width': 4 }),
    ...range(3).map((i) => g({}, path(box(r.x + 22, r.y + 18 + i * 92, r.w - 44, 76), i === 2 ? '#c9b98f' : '#ded6c2', { stroke: INK, 'stroke-width': 3 }), path(box(r.x + 34, r.y + 28 + i * 92, r.w - 68, 12), INK), line(writing(r.x + 34, r.y + 56 + i * 92, 70, 3, 12, 213 + i) + writing(r.x + 124, r.y + 56 + i * 92, 60, 3, 12, 216 + i), '#5a5242', 2.2))),
    line(`M${r.x + 14} ${r.y + r.h}L${r.x} ${r.y}h${r.w}`, RIM, 3),
    // The lamp with its moths; the paper against it once you have looked through it.
    line(`M${l.x + 80} 750V${l.y + 120}`, IRON, 13),
    path(`M${l.x + 30} ${l.y + 120}l14 -90h72l14 90Z`, '#fff1c4', { stroke: INK, 'stroke-width': 5 }),
    path(`M${l.x + 26} ${l.y + 30}h108l-30 -30h-48Z`, LAMP, { stroke: INK, 'stroke-width': 4 }),
    path([[0, 20], [140, 60], [20, 150], [150, 140]].map(([dx, dy]) => `M${l.x + dx!} ${l.y + dy!}q-9 -12 -13 0q6 8 13 0q9 -12 13 0q-6 8 -13 0Z`).join(''), '#c9c4ba', { stroke: INK, 'stroke-width': 1.5 }),
    read ? g({ class: 'advc-pricked' }, path(box(l.x - 40, l.y + 130, 150, 110), '#efe3c0', { stroke: INK, 'stroke-width': 3.5 }), line(ell(l.x - 4, l.y + 172, 22, 22) + `M${l.x - 4} ${l.y + 172}h-14M${l.x - 4} ${l.y + 172}v-17M${l.x + 66} ${l.y + 214}V${l.y + 150}M${l.x + 48} ${l.y + 162}h36`, '#8a7a58', 3), path(ell(l.x - 26, l.y + 172, 4.5, 4.5) + ell(l.x + 66, l.y + 144, 4.5, 4.5) + ell(l.x - 10, l.y + 222, 4.5, 4.5) + ell(l.x + 34, l.y + 222, 4.5, 4.5), '#fff7dd', { stroke: BRASS, 'stroke-width': 2 })) : g({}),
    // The last tram; its sign shows a hut with a mast.
    path(`M${t.x} ${t.y + 60}q0 -40 40 -40H${t.x + t.w}V${t.y + 390}H${t.x}Z`, '#7a3f3a', { stroke: INK, 'stroke-width': 5 }),
    path(box(t.x + 30, t.y + 110, 90, 110) + box(t.x + 260, t.y + 110, 90, 110), '#ffd58c', { stroke: INK, 'stroke-width': 5 }),
    path(box(t.x + 140, t.y + 96, 100, 290), INK),
    path(box(t.x + 150, t.y + 106, 80, 270), '#ffcf86'),
    path(box(t.x + 60, t.y + 36, 240, 50), PAPER, { stroke: INK, 'stroke-width': 4 }),
    line(`M${t.x + 130} ${t.y + 78}v-16l16 -13l16 13v16ZM${t.x + 200} ${t.y + 80}V${t.y + 42}M${t.x + 186} ${t.y + 50}h28`, INK, 4),
    line(`M${t.x} ${t.y + 250}H${t.x + t.w}`, BRASS, 6),
    path(ell(t.x + 70, t.y + 396, 34, 30) + ell(t.x + 300, t.y + 396, 34, 30), IRON, { stroke: INK, 'stroke-width': 6 }),
    line(`M${t.x} ${t.y + 390}V${t.y + 60}q0 -40 40 -40H${t.x + t.w}`, RIM, 3),
    line(rain(0, 0, 1600, 740, 40, 218, 28), '#a9bccb', 2, { opacity: 0.35 }),
    you(250, 896, 380, who(state)),
    vignette('advc-ki')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 8

/** Direction of a notch in the picture: x to the east, y up to the north (unit steps). */
const STEP: Readonly<Record<Line, readonly [number, number]>> = { 'north-south': [0, 1], 'northeast-southwest': [0.71, 0.71], 'west-east': [1, 0], 'northwest-southeast': [-0.71, 0.71] };
/** How loud the sender is at a notch: 0 on the line itself, 1 next to it, 2 across. */
export const loudness = (at: Line, from: Spot): number => { const d = Math.abs(LINES.indexOf(at) - LINES.indexOf(lineOf(from, SENDER) as Line)); return Math.min(d, LINES.length - d); };

/** A loop on its foot, seen edge-on or broadside as it turns; a dial below shows the notch; waves show the sound. */
const loopFrame = (x: number, y: number, k: number, id: 'a' | 'b', n: number, from: Spot): SVGGElement => {
  const at = lineAt(id, n);
  const [dx, dy] = STEP[at];
  const wide = [110, 78, 26, 78][LINES.indexOf(at)] as number;
  const loud = loudness(at, from);
  return g(
    { class: `advc-loop-${id}`, 'data-line': at, 'data-loud': loud },
    path(box(x - 12 * k, y + 130 * k, 24 * k, 110 * k), OAK_D, { stroke: INK, 'stroke-width': 3 }),
    path(ell(x, y + 246 * k, 84 * k, 24 * k), OAK, { stroke: INK, 'stroke-width': 4 }),
    path(`M${x} ${y - 130 * k}L${r1(x + wide * k)} ${y}L${x} ${y + 130 * k}L${r1(x - wide * k)} ${y}Z`, 'none', { stroke: OAK_L, 'stroke-width': 17 * k }),
    line([0.8, 0.66].map((f) => `M${x} ${r1(y - 130 * k * f)}L${r1(x + wide * k * f)} ${y}L${x} ${r1(y + 130 * k * f)}L${r1(x - wide * k * f)} ${y}Z`).join(''), BRASS, 3.5),
    line(`M${x} ${y - 138 * k}L${r1(x + wide * k + 8)} ${y}`, RIM, 3),
    // The dial: four notches, the pointer on one of them.
    path(ell(x, y + 246 * k, 58 * k, 58 * k), PAPER, { stroke: INK, 'stroke-width': 4 }),
    line(LINES.map((l) => { const [a, b] = STEP[l]; return seg(x - a * 54 * k, y + (246 + b * 54) * k, x - a * 42 * k, y + (246 + b * 42) * k) + seg(x + a * 54 * k, y + (246 - b * 54) * k, x + a * 42 * k, y + (246 - b * 42) * k); }).join(''), '#8a7a58', 5),
    line(seg(x - dx * 44 * k, y + (246 + dy * 44) * k, x + dx * 44 * k, y + (246 - dy * 44) * k), '#a5402f', 8 * k),
    // The sound: two waves, one, or none.
    line(range(loud * 2).map((i) => `M${r1(x + (130 + i * 20) * k)} ${r1(y - (26 + i * 9) * k)}q${r1(22 * k)} ${r1((26 + i * 9) * k)} 0 ${r1((52 + i * 18) * k)}`).join(''), PAPER, 6)
  );
};

export function cableStation(state: S_): SVGGElement {
  const s = COAST_SHAPES['cable-station'];
  const c = s['to-chart'];
  const t = s.telegram;
  const o = s.operator.x + 100;
  return g(
    { class: 'advc-cable-station' },
    ...room('advc-cs', '#6b5d4a', '#4a3a2c', 221, { foot: 750 }),
    // Fog in the window, wires along the wall.
    path(box(590, 70, 290, 180), OAK_D),
    path(box(604, 84, 262, 152), FOG),
    ...range(3).map((i) => ellipse(660 + i * 70, 130 + i * 32, 100, 26, '#dfe6ea', { opacity: 0.35 })),
    line('M735 84V236M604 160H866', OAK_D, 8),
    line(range(5).map((i) => `M260 ${70 + i * 16}Q420 ${100 + i * 16} 580 ${60 + i * 16}M890 ${60 + i * 16}Q1000 ${110 + i * 14} 1100 ${70 + i * 14}`).join(''), INK, 3),
    path(range(6).map((i) => ell(300 + i * 52, 60, 9, 12)).join(''), PAPER, { stroke: INK, 'stroke-width': 2.5 }),
    hangLamp('advc-cs', 980, 120, 520, 420),
    loopFrame(450, 330, 1.25, 'a', flag(state, 'loop-a'), 'station'),
    // The operator with his headphones, his table, the telegram.
    person(o, 780, 430, OPERATOR, 'advc-operator'),
    line(`M${o - 40} 414Q${o - 36} 340 ${o} 342T${o + 40} 414`, INK, 8),
    path(ell(o - 40, 414, 15, 22) + ell(o + 40, 414, 15, 22), IRON, { stroke: INK, 'stroke-width': 3.5 }),
    table(660, 680, 470, 130),
    path(box(700, 610, 120, 58), OAK_D, { stroke: INK, 'stroke-width': 4 }),
    path(ell(730, 640, 15, 15) + ell(772, 640, 9, 9) + ell(800, 640, 9, 9), BRASS, { stroke: INK, 'stroke-width': 2.5 }),
    path(`M${t.x + 20} ${t.y + 90}l16 -56h130l10 56Z`, PAPER, { stroke: INK, 'stroke-width': 3.5 }),
    line(writing(t.x + 50, t.y + 50, 100, 3, 13, 222), '#5a5242', 2.5),
    line(`M${t.x + 20} ${t.y + 90}l16 -56h130`, RIM, 3),
    // The chart on the wall.
    path(box(c.x, c.y, c.w, c.h - 40), '#a9bcc4', { stroke: OAK_D, 'stroke-width': 10 }),
    path([[60, 60], [110, 110], [150, 70], [90, 180], [160, 190]].map(([dx, dy]) => ell(c.x + dx!, c.y + dy!, 16, 11)).join(''), '#cbb684', { stroke: INK, 'stroke-width': 2.5 }),
    line(range(4).map((i) => seg(c.x + 14, c.y + 50 + i * 50, c.x + c.w - 14, c.y + 50 + i * 50)).join('') + range(3).map((i) => seg(c.x + 56 + i * 54, c.y + 12, c.x + 56 + i * 54, c.y + 248)).join(''), '#5f7f8a', 2, { opacity: 0.6 }),
    line(`M${c.x} ${c.y + c.h - 40}V${c.y}H${c.x + c.w}`, RIM, 3),
    door(s['to-lighthouse'].x, s['to-lighthouse'].y, s['to-lighthouse'].w, s['to-lighthouse'].h, '#5f6b74', true),
    line(`M${s['to-lighthouse'].x + 60} 420q40 24 84 8`, PAPER_D, 7),
    door(s['back-tram'].x, s['back-tram'].y, s['back-tram'].w, s['back-tram'].h, '#7a5a5a', true),
    you(250, 898, 380, who(state)),
    vignette('advc-cs')
  );
}

export function lighthouseRoom(state: S_): SVGGElement {
  const s = COAST_SHAPES['lighthouse-room'];
  const l = s['great-lamp'];
  const k = s['light-keeper'].x + 105;
  const r = s['rope-back'];
  return g(
    { class: 'advc-lighthouse-room' },
    ...room('advc-lh', '#7d8a90', '#4c4238', 231, { stone: true, foot: 750 }),
    // A round room: the wall curves away, windows full of fog.
    path('M0 0H1600V90Q800 10 0 90Z', '#4b565c'),
    ...[[120, 170], [1130, 150]].map(([x, y]) => g({}, path(`M${x} ${y! + 170}V${y! + 50}q60 -70 120 0v120Z`, FOG, { stroke: OAK_D, 'stroke-width': 11 }), line(`M${x! + 60} ${y! + 20}v150`, OAK_D, 7))),
    // The great lamp behind its lenses.
    ellipse(l.x + 110, l.y + 150, 480, 330, 'url(#advc-lh-lamp)'),
    path(`M${l.x + 20} ${l.y + 60}h180v220h-180Z`, '#fff1c4', { stroke: BRASS, 'stroke-width': 10 }),
    line(range(6).map((i) => `M${l.x + 26} ${l.y + 92 + i * 32}q84 ${i < 3 ? -18 : 18} 168 0`).join('') + `M${l.x + 110} ${l.y + 60}v220`, BRASS, 5),
    path(`M${l.x + 6} ${l.y + 60}h208l-50 -56h-108ZM${l.x + 6} ${l.y + 280}h208v40h-208Z`, IRON, { stroke: INK, 'stroke-width': 5 }),
    line(`M${l.x + 6} ${l.y + 320}V${l.y + 60}l50 -56h108`, RIM, 3),
    loopFrame(545, 410, 1.12, 'b', flag(state, 'loop-b'), 'lighthouse'),
    // The keeper on her stool with the flask.
    person(k, 800, 400, LIGHT_KEEPER, 'advc-light-keeper'),
    path(ell(k, 472, 10, 11), '#7a2f2a', { stroke: INK, 'stroke-width': 2 }),
    path(box(k - 80, 640, 160, 26) + box(k - 66, 666, 16, 130) + box(k + 50, 666, 16, 130), OAK, { stroke: INK, 'stroke-width': 4 }),
    path(box(k + 70, 590, 30, 60), '#a5402f', { stroke: INK, 'stroke-width': 3.5 }),
    // The rope out into the fog.
    path(`M${r.x} ${r.y + r.h}V${r.y + 80}q110 -120 ${r.w} 0V${r.y + r.h}Z`, FOG, { stroke: '#a59a8a', 'stroke-width': 13 }),
    ellipse(r.x + 110, r.y + 300, 100, 130, '#dfe6ea', { opacity: 0.5 }),
    line(`M${r.x - 60} ${r.y + 330}Q${r.x + 60} ${r.y + 370} ${r.x + 130} ${r.y + 250}`, '#c9a86a', 11),
    line(`M${r.x} ${r.y + r.h}V${r.y + 80}q110 -120 ${r.w} 0`, RIM, 3),
    you(300, 898, 380, who(state)),
    vignette('advc-lh')
  );
}

/** Picture position of a chart square: the hotspots of the islands lie on the same grid. */
const at = (p: Spot): readonly [number, number] => [200 + CHART[p][0] * 210, 790 - CHART[p][1] * 140];
/** A line through a post, drawn right across the chart. */
const bearing = (p: Spot, l: Line, len = 1300): string => {
  const [x, y] = at(p);
  const [dx, dy] = STEP[l];
  const n = Math.hypot(dx * 210, dy * 140);
  return seg(x - (dx * 210 * len) / n, y + (dy * 140 * len) / n, x + (dx * 210 * len) / n, y - (dy * 140 * len) / n);
};

export function seaChart(state: S_): SVGGElement {
  const s = COAST_SHAPES['sea-chart'];
  const p = s['chart-posts'];
  const notch = knows(state, 'one-notch');
  const lines: readonly (readonly [string, boolean, Spot, Line, string])[] = [
    ['station', knows(state, 'line-station'), 'station', lineOf('station', SENDER) as Line, ''],
    ['lighthouse', knows(state, 'line-lighthouse'), 'lighthouse', lineOf('lighthouse', SENDER) as Line, ''],
    ['lightship', knows(state, 'lightship-report'), 'lightship', notch ? (lineOf('lightship', SENDER) as Line) : 'northwest-southeast', '22 16']
  ];
  const mark = (id: (typeof ISLANDS)[number], x: number, y: number): string =>
    id === 'ice-house'
      ? `M${x - 24} ${y + 12}q0 -36 24 -36t24 36ZM${x - 6} ${y + 12}v-14h12v14`
      : id === 'chapel'
        ? `M${x - 22} ${y + 12}v-20l14 -10v-14M${x - 14} ${y - 28}h12M${x - 8} ${y - 18}l30 14v16H${x - 22}`
        : id === 'seal-rock'
          ? `M${x - 28} ${y + 10}q6 -26 22 -20q14 -20 24 0q12 4 12 20Z`
          : id === 'boathouse'
            ? `M${x - 24} ${y + 12}v-20l24 -16l24 16v20M${x - 12} ${y + 12}v-12h24v12`
            : `M${x - 10} ${y + 14}l4 -30h12l4 30ZM${x - 24} ${y - 32}l48 32M${x + 24} ${y - 32}l-48 32`;
  return g(
    { class: 'advc-sea-chart', 'data-notch': notch ? 1 : 0 },
    defs(radial('advc-sc-vig', VIG)),
    rect(0, 0, 1600, 900, '#c3d2d4'),
    line(range(5).map((i) => seg(200 + i * 210, 30, 200 + i * 210, 870)).join('') + range(6).map((i) => seg(36, 790 - i * 140, 1174, 790 - i * 140)).join(''), '#8fa8ad', 2, { opacity: 0.7 }),
    line(range(9).map((i) => `M${80 + hash(i, 241) * 980} ${60 + hash(i, 242) * 760}q14 -8 28 0t28 0`).join(''), '#6f8f98', 3),
    // The lines so far: yours drawn through, the lightship's dashed.
    ...lines.map(([id, on, post, l, dash]) => (on ? line(bearing(post, l), '#a5402f', 6, { class: `advc-line-${id}`, 'data-line': l, ...(dash ? { 'stroke-dasharray': dash } : {}) }) : g({}))),
    path('M0 0H1600V900H0ZM30 24V876H1180V24Z', OAK_D, { 'fill-rule': 'evenodd', stroke: INK, 'stroke-width': 5 }),
    path('M1180 0H1600V900H1180Z', OAK),
    line(range(7).map((i) => seg(1180 + i * 70, 0, 1180 + i * 70, 900)).join(''), OAK_D, 3, { opacity: 0.6 }),
    // Islands, each with its building; the three posts and the horn.
    ...ISLANDS.map((id) => { const [x, y] = at(id); return g({ class: `advc-isle-${id}` }, path(`M${x - 64} ${y + 14}q-8 -34 34 -38t66 -2t30 38q-30 22 -70 18t-60 -16Z`, '#d9c48c', { stroke: INK, 'stroke-width': 3.5 }), line(mark(id, x, y), INK, 4), line(`M${x - 64} ${y + 14}q-8 -34 34 -38`, RIM, 3)); }),
    (() => { const [x, y] = at('horn'); return g({ class: 'advc-horn' }, path(ell(x, y, 52, 28), PAPER, { stroke: INK, 'stroke-width': 3.5 }), line(`M${x - 26} ${y + 6}l30 -8v-14l22 -6v44l-22 -8v-8`, INK, 4), line(`M${x + 36} ${y - 12}q10 12 0 24`, INK, 4)); })(),
    ...(['station', 'lighthouse', 'lightship'] as const).map((id, i) => { const [x, y] = at(id); return g({ class: `advc-post-${id}` }, path(ell(x, y, 34, 34), '#a5402f', { stroke: PAPER, 'stroke-width': 6 }), line(i === 0 ? `M${x} ${y + 18}V${y - 18}M${x - 12} ${y - 10}h24M${x - 9} ${y}h18` : i === 1 ? `M${x - 9} ${y + 18}l4 -30h10l4 30ZM${x - 18} ${y - 14}h-6M${x + 18} ${y - 14}h6` : `M${x - 20} ${y + 6}h40l-8 12h-24ZM${x} ${y + 6}v-22`, PAPER, 4)); }),
    // The legend: a compass of four notches.
    path(box(p.x, p.y, p.w, p.h), PAPER, { stroke: INK, 'stroke-width': 4 }),
    path(ell(p.x + 160, p.y + 130, 92, 92), '#e6dcbf', { stroke: INK, 'stroke-width': 4 }),
    line(LINES.map((l) => { const [a, b] = STEP[l]; return seg(p.x + 160 - a * 84, p.y + 130 + b * 84, p.x + 160 + a * 84, p.y + 130 - b * 84); }).join(''), '#8a7a58', 5),
    path(`M${p.x + 160} ${p.y + 28}l14 26h-28Z`, INK),
    line(`M${p.x} ${p.y + p.h}V${p.y}H${p.x + p.w}`, RIM, 3),
    path(box(1360, 40, 200, 130), OAK_L, { stroke: INK, 'stroke-width': 4 }),
    line('M1430 105h70M1430 105l26 -24M1430 105l26 24', PAPER, 9),
    path('M1210 440l330 -60l8 40l-330 60Z', '#d9b04a', { stroke: INK, 'stroke-width': 3.5 }),
    line(range(14).map((i) => seg(1226 + i * 23, 440 - i * 4.2, 1229 + i * 23, 454 - i * 4.2)).join(''), INK, 2.5),
    vignette('advc-sc', 0.6)
  );
}

export function iceHouse(state: S_): SVGGElement {
  const s = COAST_SHAPES['ice-house'];
  const a = s.sender;
  const t = s.strip;
  const k = s['key-label'];
  const read = knows(state, 'ball-message');
  return g(
    { class: 'advc-ice-house' },
    ...room('advc-ih', '#6a7b84', '#3d4750', 251, { stone: true, foot: 760 }),
    path('M0 0H1600V130Q800 -60 0 130Z', '#37434c'),
    line('M770 0V360', IRON, 12),
    hangLamp('advc-ih', 330, 200, 460, 400),
    // The apparatus: a station clock, a drum with pegs, a franking machine, on legs from a school desk.
    path(box(a.x + 20, a.y + 210, a.w - 40, 40), OAK_L, { stroke: INK, 'stroke-width': 4 }),
    path(box(a.x + 50, a.y + 250, 22, 130) + box(a.x + a.w - 72, a.y + 250, 22, 130), OAK_D),
    path(box(a.x + 40, a.y + 70, 150, 140), OAK, { stroke: INK, 'stroke-width': 4 }),
    path(ell(a.x + 115, a.y + 138, 56, 56), PAPER, { stroke: BRASS, 'stroke-width': 8 }),
    line(`M${a.x + 115} ${a.y + 138}h-34M${a.x + 115} ${a.y + 138}v-42`, INK, 6),
    path(`M${a.x + 210} ${a.y + 110}h130v100h-130Z` + ell(a.x + 340, a.y + 160, 18, 50) + ell(a.x + 210, a.y + 160, 18, 50), BRASS, { stroke: BRASS_D, 'stroke-width': 4 }),
    path(range(24).map((i) => ell(a.x + 230 + (i % 6) * 19, a.y + 126 + Math.floor(i / 6) * 22 + (i % 2) * 7, 4, 4)).join(''), BRASS_D),
    path(`M${a.x + 372} ${a.y + 210}v-70h46v70ZM${a.x + 364} ${a.y + 140}h62v-22h-62Z`, IRON, { stroke: INK, 'stroke-width': 4 }),
    line(`M${a.x + 395} ${a.y + 118}V${a.y + 60}h-190V0`, INK, 5),
    line(`M${a.x + 20} ${a.y + 250}V${a.y + 210}H${a.x + a.w - 20}`, RIM, 3),
    // The strip into its basket.
    path(`M${a.x + 420} ${a.y + 180}q60 -10 70 40v40q0 20 24 20`, 'none', { stroke: PAPER, 'stroke-width': 17 }),
    path(`M${t.x + 10} ${t.y + 60}h150l-18 106h-114Z`, OAK_L, { stroke: INK, 'stroke-width': 4 }),
    line(range(4).map((i) => `M${t.x + 14 + i * 4} ${t.y + 84 + i * 22}h${142 - i * 8}`).join(''), OAK_D, 3),
    path(`M${t.x + 20} ${t.y + 60}q20 -44 50 -16t40 -10t40 26Z`, PAPER, { stroke: INK, 'stroke-width': 3 }),
    line(`M${t.x + 10} ${t.y + 60}h150`, RIM, 3),
    read ? g({ class: 'advc-read' }, path(`M${t.x - 220} ${t.y + 176}h240v34h-240Z`, PAPER, { stroke: INK, 'stroke-width': 3 }), path(range(16).map((i) => ell(t.x - 206 + i * 14, t.y + 186 + ((i * 5) % 3) * 7, 3.2, 3.2)).join(''), INK)) : g({}),
    // The key and its label.
    path(ell(k.x + 60, k.y + 20, 8, 8), BRASS),
    line(`${ell(k.x + 60, k.y + 50, 20, 20)}M${k.x + 60} ${k.y + 70}v80M${k.x + 60} ${k.y + 150}h18M${k.x + 60} ${k.y + 132}h13`, IRON_L, 9),
    path(`M${k.x + 78} ${k.y + 60}l54 20v70h-76v-62Z`, PAPER, { stroke: INK, 'stroke-width': 3.5 }),
    line(writing(k.x + 66, k.y + 104, 60, 3, 15, 252), '#4a4a6a', 3),
    line(`M${k.x + 78} ${k.y + 60}l54 20`, RIM, 3),
    door(s['ice-door'].x, s['ice-door'].y, s['ice-door'].w, s['ice-door'].h, '#6e5c46'),
    // Frost along the walls.
    path(range(30).map((i) => { const x = hash(i, 253) * 1340; const y = 700 + hash(i, 254) * 50; return `M${r1(x)} ${r1(y)}l9 -20l9 20Z`; }).join(''), '#dfeef0', { opacity: 0.5 }),
    you(340, 898, 390, who(state)),
    vignette('advc-ih')
  );
}
