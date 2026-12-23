import {
  BRASS, BRASS_D, BRASS_L, FOG, INK, IRON, IRON_L, LAMP, LIGHT, MESSENGER, OAK, OAK_D, OAK_L, PAPER, PAPER_D, RIM, VIG,
  boards, box, defs, ell, ellipse, flag, g, got, has, hash, knows, line, linear, path, person, r1, radial, rain, range, rect, seg, vignette, who, writing, you,
  type Person, type S_
} from './art-kit';
import { PLACES, ROUND, SIGNALS, STOPS_FROM_TOP, TRAIN_SHAPES } from './train';

/**
 * Pictures of chapters 3 and 4. State shows by shape: the conductor stands where he is on his round, lamps are lit where
 * he has not been yet, a strip below shows his round with his cap on it; pegs in the board; the stick held high, low or
 * turned round; the torn halves by their edge; the joined page with its second half standing on its head.
 */

const CONDUCTOR: Person = { coat: '#2f3f5c', trim: '#1f2b40', hair: '#6b5a48', hat: 'cap' };
const LADY: Person = { coat: '#5c4a5e', trim: '#8d8f96', hair: '#4b3a36' };
const READER: Person = { coat: '#7d8288', trim: '#5b6066', hair: '#54483c', hat: 'cap' };
const GENTLEMAN: Person = { coat: '#3f3a48', trim: '#c9b06a', hair: '#2b2320' };
const SISTER: Person = { coat: '#7c5a4a', trim: '#d2b48a', hair: '#b9b2a6' };

/** What stands for a place: a heap of salt, a coiled rope, a glass with three drops, a key. */
export const stopSign = (stop: string, x: number, y: number, k = 1): string => {
  const P = (dx: number, dy: number): string => `${r1(x + dx * k)} ${r1(y + dy * k)}`;
  switch (stop) {
    case 'salt': return `M${P(-30, 20)}L${P(-6, -16)}Q${P(0, -24)} ${P(6, -16)}L${P(30, 20)}ZM${P(-14, 8)}L${P(-8, 2)}M${P(6, 10)}L${P(12, 4)}`;
    case 'ferry': return ell(x, y + 4 * k, 28 * k, 15 * k) + ell(x, y + 2 * k, 17 * k, 8 * k) + `M${P(26, 8)}Q${P(40, 0)} ${P(30, -22)}`;
    case 'spa': return `M${P(-16, -4)}L${P(-11, 24)}H${r1(x + 11 * k)}L${P(16, -4)}ZM${P(16, 2)}Q${P(28, 6)} ${P(13, 16)}` + [-12, 0, 12].map((dx) => `M${P(dx, -26)}Q${P(dx + 5, -16)} ${P(dx, -13)}Q${P(dx - 5, -16)} ${P(dx, -26)}Z`).join('');
    default: return ell(x - 18 * k, y, 11 * k, 11 * k) + `M${P(-7, 0)}L${P(28, 0)}M${P(28, 0)}L${P(28, 13)}M${P(17, 0)}L${P(17, 11)}`;
  }
};
/** A light signal as dashes and dots. */
export const signalMarks = (signal: string, x: number, y: number, k = 1): string => {
  let at = x;
  return signal.split('-').map((p) => { const w = (p === 'long' ? 24 : 5) * k; const m = seg(at, y, at + w, y); at += w + 14 * k; return m; }).join('');
};

export function platform(state: S_): SVGGElement {
  const s = TRAIN_SHAPES.platform;
  const w = s['station-clock'];
  const cx = w.x + w.w / 2;
  const cy = w.y + w.h / 2;
  return g(
    { class: 'advc-platform' },
    defs(linear('advc-pl-air', [[0, '#39475a'], [1, '#8496a3']]), linear('advc-pl-floor', [[0, '#6d6a68'], [1, '#2c2d33']]), radial('advc-pl-lamp', LIGHT), radial('advc-pl-vig', VIG)),
    rect(0, 0, 1600, 900, 'url(#advc-pl-air)'),
    // The iron and glass roof, rain on it.
    line(range(5).map((i) => `M${-60 + i * 90} 900Q${100 + i * 90} ${70 + i * 34} 800 ${40 + i * 34}T${1660 - i * 90} 900`).join(''), IRON, 9, { opacity: 0.8 }),
    line(range(17).map((i) => { const a = Math.PI * (i / 16); return seg(800 - Math.cos(a) * 430, 420 - Math.sin(a) * 210, 800 - Math.cos(a) * 900, 420 - Math.sin(a) * 440); }).join(''), IRON, 4, { opacity: 0.7 }),
    line(rain(200, 0, 1200, 190, 40, 101, 30), '#d5e0e8', 2, { opacity: 0.5 }),
    rect(0, 760, 1600, 140, 'url(#advc-pl-floor)'),
    line(seg(0, 790, 1600, 790) + seg(0, 834, 1600, 834) + range(14).map((i) => seg(60 + i * 120, 760, i * 128 - 60, 900)).join(''), INK, 3, { opacity: 0.5 }),
    // The night train: a dark carriage, warm windows, one door open.
    path(`M900 230Q904 196 950 196H1600V760H900Z`, '#27394a', { stroke: INK, 'stroke-width': 6 }),
    path('M900 236Q904 176 960 176H1600V214H930Z', '#1b2733'),
    line('M900 330H1600M900 610H1600', BRASS, 6),
    path(box(960, 368, 130, 150) + box(1330, 368, 130, 150) + box(1484, 368, 116, 150), '#ffd58c', { stroke: INK, 'stroke-width': 6 }),
    path(box(960, 368, 130, 44) + box(1330, 368, 130, 60) + box(1484, 368, 116, 34), '#8a4a42'),
    ellipse(1210, 540, 320, 300, 'url(#advc-pl-lamp)'),
    path(box(1130, 300, 164, 420), INK),
    path(box(1142, 312, 140, 396), '#ffcf86'),
    path(box(1142, 312, 34, 396), OAK, { stroke: INK, 'stroke-width': 3 }),
    path(box(1122, 716, 180, 16) + box(1110, 738, 204, 16), IRON, { stroke: INK, 'stroke-width': 3 }),
    line(`M1130 720V300H1294`, RIM, 3),
    path(ell(980, 778, 44, 34) + ell(1090, 778, 44, 34) + ell(1440, 778, 44, 34), IRON, { stroke: INK, 'stroke-width': 6 }),
    // Four berths, four signs: which compartments are in this carriage.
    line(range(4).map((i) => range(5 + i).map((n) => ell(988 + i * 30 + (n % 2) * 9, 350 - Math.floor(n / 2) * 8, 2, 2)).join('')).join(''), BRASS_L, 3),
    // The station clock: ten to nine.
    line(seg(cx, 0, cx, w.y), IRON, 9),
    path(ell(cx, cy, 92, 92), PAPER, { stroke: IRON, 'stroke-width': 13 }),
    line(range(12).map((i) => { const a = (i * Math.PI) / 6; return seg(cx + Math.sin(a) * 72, cy - Math.cos(a) * 72, cx + Math.sin(a) * 82, cy - Math.cos(a) * 82); }).join(''), INK, 5),
    line(seg(cx, cy, cx + Math.sin((300 * Math.PI) / 180) * 66, cy - Math.cos((300 * Math.PI) / 180) * 66), INK, 6),
    line(seg(cx, cy, cx + Math.sin((265 * Math.PI) / 180) * 44, cy - Math.cos((265 * Math.PI) / 180) * 44), INK, 10),
    line(`M${cx - 92} ${cy}A92 92 0 0 1 ${cx} ${cy - 92}`, RIM, 3),
    // Steam from under the train.
    ...range(5).map((i) => ellipse(870 + i * 150, 806 - (i % 2) * 16, 120, 30, '#dfe6ea', { opacity: 0.22 })),
    // The man with the newspaper; the paper hides everything but his cap.
    person(s['newspaper-man'].x + 85, 762, 380, READER, 'advc-reader'),
    path(`M${s['newspaper-man'].x + 2} 470L${s['newspaper-man'].x + 85} 484L${s['newspaper-man'].x + 168} 470V604L${s['newspaper-man'].x + 85} 618L${s['newspaper-man'].x + 2} 604Z`, '#ded6c2', { stroke: INK, 'stroke-width': 3 }),
    line(writing(s['newspaper-man'].x + 14, 508, 58, 6, 15, 102) + writing(s['newspaper-man'].x + 98, 508, 58, 6, 15, 103) + seg(s['newspaper-man'].x + 85, 484, s['newspaper-man'].x + 85, 618), '#5a5242', 2.5),
    // The barrier, the messenger behind it with his bicycle, and the umbrella held out until you take it.
    line(ell(455, 716, 46, 46) + ell(560, 716, 46, 46) + 'M455 716L486 640H540L560 716M486 640L508 716H455M540 640L536 614H560', IRON_L, 5),
    person(s['late-messenger'].x + 95, 768, 420, MESSENGER, 'advc-messenger'),
    got(state, 'umbrella') ? g({}) : g({ class: 'advc-umbrella' }, line('M452 590L566 470', INK, 15), line('M452 590q-16 18 -30 4', OAK_L, 9), line('M456 580L566 464', RIM, 2.5)),
    path(box(280, 640, 340, 14) + box(290, 654, 14, 120) + box(596, 654, 14, 120), OAK_L, { stroke: INK, 'stroke-width': 3 }),
    you(760, 892, 400, who(state)),
    vignette('advc-pl')
  );
}

export function wagon(state: S_): SVGGElement {
  const s = TRAIN_SHAPES.wagon;
  const at = flag(state, 'round');
  const place = PLACES[flag(state, 'place')] as (typeof PLACES)[number];
  const seat = s['folding-seat'];
  const cells = [['five', s['door-five'], 5], ['six', s['door-six'], 6], ['seven', s['door-seven'], 7], ['eight', s['door-eight'], 8]] as const;
  // He stands at the seat, in a compartment (towards the van side of it), or at the lamp.
  const heX = [seat.x + 118, s['door-five'].x + 160, s['door-six'].x + 160, s['door-seven'].x + 160, s['door-eight'].x + 160, 1296][at] as number;
  const youX = place === 'seat' ? 176 : TRAIN_SHAPES.wagon[`door-${place}`].x + 64;
  const mine = !got(state, 'peg');
  return g(
    { class: 'advc-wagon', 'data-round': ROUND[at] as string, 'data-place': place },
    defs(linear('advc-wa-sky', [[0, '#141c2b'], [1, '#2c3a4d']]), radial('advc-wa-lamp', LIGHT), radial('advc-wa-vig', VIG)),
    rect(0, 0, 1600, 900, 'url(#advc-wa-sky)'),
    line(rain(0, 0, 1600, 220, 60, 111, 34), '#8fa3b8', 2, { opacity: 0.5 }),
    path('M0 210Q120 150 260 190T560 170T900 196T1240 160T1600 200V260H0Z', '#0f1622'),
    // The car cut open: roof, floor, the wall below, wheels.
    path('M30 280Q34 236 90 232H1510Q1566 236 1570 280Z', '#22313f', { stroke: INK, 'stroke-width': 6 }),
    path(box(30, 280, 1540, 440), '#5a4433', { stroke: INK, 'stroke-width': 6 }),
    path(box(30, 700, 1540, 34), OAK_L, { stroke: INK, 'stroke-width': 4 }),
    path(box(30, 734, 1540, 92), '#27394a', { stroke: INK, 'stroke-width': 5 }),
    line('M30 758H620M980 758H1570', BRASS, 5),
    path(ell(170, 850, 58, 42) + ell(320, 850, 58, 42) + ell(1290, 850, 58, 42) + ell(1440, 850, 58, 42), IRON, { stroke: INK, 'stroke-width': 7 }),
    // Four compartments: bed, window, the number as dots; lit until he has been there, seven always half dark.
    ...cells.map(([id, r, pips], i) => {
      const here = at === i + 1;
      const lit = id === 'seven' ? here : at <= i + 1;
      return g(
        { class: `advc-cell-${id}`, 'data-lit': lit ? 1 : 0 },
        path(box(r.x + 6, r.y + 12, r.w - 12, r.h - 14), lit ? '#c99f62' : '#3b3440', { stroke: OAK_D, 'stroke-width': 8 }),
        path(box(r.x + 60, r.y + 40, 100, 74), '#1a2433', { stroke: OAK_D, 'stroke-width': 6 }),
        path(box(r.x + 14, r.y + 330, r.w - 28, 26) + box(r.x + 22, r.y + 356, 12, 60) + box(r.x + r.w - 34, r.y + 356, 12, 60), lit ? '#8a4a42' : '#4a2f35', { stroke: INK, 'stroke-width': 3 }),
        lit ? ellipse(r.x + 110, r.y + 150, 150, 190, 'url(#advc-wa-lamp)') : g({}),
        path(`M${r.x + 88} ${r.y + 26}h44l-8 18h-28Z`, lit ? '#fff1c4' : IRON, { stroke: INK, 'stroke-width': 3 }),
        path(range(pips).map((n) => ell(r.x + 74 + (n % 4) * 24, r.y - 18 + Math.floor(n / 4) * 14, 4.5, 4.5)).join(''), BRASS_L),
        line(`M${r.x + 6} ${r.y + r.h}V${r.y + 12}H${r.x + r.w - 6}`, RIM, 2.5)
      );
    }),
    // Who travels in them.
    ...[0, 1].map((i) => path(ell(336 + i * 122, 598, 19, 21) + `M${318 + i * 122} 612q-10 26 4 44h${i === 0 ? 50 : -14}l2 -34ZM${352 + i * 50} 606q22 -14 44 0t-10 30h-30Z`, i === 0 ? SISTER.hair : SISTER.trim, { stroke: INK, 'stroke-width': 2.5 })),
    got(state, 'scissors') ? g({}) : g({ class: 'advc-scissors' }, line('M432 566l24 -22M432 548l24 16' + ell(426, 570, 6, 6) + ell(426, 546, 6, 6), IRON_L, 4)),
    path(ell(596, 600, 21, 22) + 'M576 616h110q30 4 30 40H572Z', '#4a5d4c', { stroke: INK, 'stroke-width': 2.5 }),
    path(ell(706, 494, 16, 18) + 'M690 508q16 -10 32 0l6 38h-44Z', '#d9b38a', { stroke: INK, 'stroke-width': 2.5 }),
    line('M692 460h30M681 548h66', OAK_D, 6),
    place === 'seven' ? g({}) : path(ell(956, 530, 15, 19) + 'M934 552q22 -14 44 0l8 62h-60Z', LADY.coat, { stroke: INK, 'stroke-width': 2.5 }),
    path('M1130 600l34 -8l34 8v20l-34 -8l-34 8Z', PAPER, { stroke: INK, 'stroke-width': 2.5 }),
    // The folding seat with tea, and the board with a peg for every bed taken.
    path(box(seat.x + 20, seat.y + 20, 160, 190), OAK_L, { stroke: INK, 'stroke-width': 4 }),
    path(range(8).map((i) => ell(seat.x + 62 + (i % 2) * 76, seat.y + 50 + Math.floor(i / 2) * 42, 7, 7)).join(''), INK),
    path(range(4).map((r) => range(5 + r).map((n) => ell(seat.x + 34 + (n % 2) * 8, seat.y + 40 + r * 42 + Math.floor(n / 2) * 7, 2, 2)).join('')).join(''), BRASS_L),
    path([0, 1, 2, 3, 4, 5, 6].filter((i) => i !== 5 || mine).map((i) => box(seat.x + 54 + (i % 2) * 76, seat.y + 42 + Math.floor(i / 2) * 42, 16, 26)).join(''), PAPER_D, { stroke: INK, 'stroke-width': 2.5, class: 'advc-pegs', 'data-pegs': mine ? 7 : 6 }),
    line([0, 1, 2, 3, 4, 5, 6].filter((i) => i !== 5 || mine).map((i) => `M${seat.x + 50 + (i % 2) * 76} ${seat.y + 58 + Math.floor(i / 2) * 42}h24`).join(''), '#a5402f', 3),
    path(box(seat.x + 20, seat.y + 292, 130, 18) + box(seat.x + 34, seat.y + 310, 12, 90), OAK, { stroke: INK, 'stroke-width': 4 }),
    line(`M${seat.x + 20} ${seat.y + 210}V${seat.y + 20}H${seat.x + 180}`, RIM, 3),
    // The way to the van, the lamp above it.
    path(box(s['van-door'].x, s['van-door'].y, s['van-door'].w, s['van-door'].h), OAK_D),
    path(box(s['van-door'].x + 14, s['van-door'].y + 60, s['van-door'].w - 28, s['van-door'].h - 62), IRON, { stroke: INK, 'stroke-width': 4 }),
    line(`M${s['van-door'].x + 30} ${s['van-door'].y + 120}h140M${s['van-door'].x + 30} ${s['van-door'].y + 330}h140M${s['van-door'].x + 150} ${s['van-door'].y + 210}v40`, IRON_L, 6),
    ellipse(1430, 340, 210, 170, 'url(#advc-wa-lamp)'),
    path('M1408 318h44l-7 34h-30Z', '#fff1c4', { stroke: INK, 'stroke-width': 4 }),
    line(`M${s['van-door'].x} ${s['van-door'].y + s['van-door'].h}V${s['van-door'].y}H${s['van-door'].x + s['van-door'].w}`, RIM, 3),
    person(heX, 716, 300, CONDUCTOR, 'advc-conductor'),
    you(youX, 722, 280, who(state)),
    // The lady, close by, while you are in seven with her.
    place === 'seven'
      ? g({ class: 'advc-lady' }, path(ell(935, 170, 84, 84), '#3b3440', { stroke: BRASS, 'stroke-width': 7 }), path('M896 246Q886 190 922 178L948 178Q984 190 974 246Q936 260 896 246Z', LADY.coat, { stroke: INK, 'stroke-width': 3 }), path(ell(935, 148, 20, 25), '#dcb597'), path('M908 146Q904 108 935 108T962 146Q952 128 935 128T908 146ZM898 118Q935 84 972 118Q935 104 898 118Z', LADY.hair, { stroke: INK, 'stroke-width': 2 }), path(ell(918, 222, 13, 10) + ell(950, 222, 13, 10), LADY.trim, { stroke: INK, 'stroke-width': 3 }), path(ell(928, 148, 2.4, 3) + ell(942, 148, 2.4, 3), INK), line('M935 254V276', BRASS, 6))
      : g({}),
    // His round as a strip: seat, four doors, lamp, and back; the cap shows where he is.
    path(box(s.conductor.x, s.conductor.y + 8, s.conductor.w, s.conductor.h - 16), PAPER, { stroke: OAK_D, 'stroke-width': 7 }),
    line(`M${s.conductor.x + 30} ${s.conductor.y + 72}H${s.conductor.x + 290}q14 0 14 12t-14 12H${s.conductor.x + 30}l10 -8m-10 8l10 7`, '#8a7a58', 4),
    path(ROUND.map((_, i) => (i === 0 ? box(s.conductor.x + 22, s.conductor.y + 64, 18, 16) : i === 5 ? `M${s.conductor.x + 280} ${s.conductor.y + 62}h20l-4 18h-12Z` : ell(s.conductor.x + 32 + i * 51.6, s.conductor.y + 72, 9, 9))).join(''), OAK_L, { stroke: INK, 'stroke-width': 3 }),
    path(`M${s.conductor.x + 10 + at * 51.6} ${s.conductor.y + 52}q0 -30 22 -30t24 22l12 8Z`, CONDUCTOR.coat, { stroke: INK, 'stroke-width': 3, class: 'advc-cap' }),
    vignette('advc-wa', 0.8)
  );
}

/** One half of a book with its torn edge: soft waves, teeth, or steps. */
const torn = (x: number, y: number, w: number, h: number, edge: 'waves' | 'teeth' | 'steps'): string => {
  const n = 5;
  const d = h / n;
  const cut = range(n).map(() => (edge === 'waves' ? `q-16 ${r1(d / 4)} 0 ${r1(d / 2)}t0 ${r1(d / 2)}` : edge === 'teeth' ? `l-16 ${r1(d / 2)}l16 ${r1(d / 2)}` : '')).join('');
  return edge === 'steps' ? `M${x + 34} ${y}H${x + w}V${y + h}H${x}` + range(4).map((i) => `V${r1(y + h - ((i + 1) * h) / 4)}h${i < 3 ? 11 : 1}`).join('') + 'Z' : `M${x + 16} ${y}${cut}H${x + w}V${y}Z`;
};

export function van(state: S_): SVGGElement {
  const s = TRAIN_SHAPES.van;
  const down = flag(state, 'stick-down') > 0;
  const step = flag(state, 'stick-step');
  const pose = down ? 'sits' : (['lunge', 'sweep', 'hook'] as const)[step] ?? 'lunge';
  const o = s.lookout;
  const d = s.dog;
  const b = s['open-book'];
  const m = s.gentleman;
  const gx = m.x + 120;
  const halves = [['waves', s['half-waves']], ['teeth', s['half-teeth']], ['steps', s['half-steps']]] as const;
  return g(
    { class: 'advc-van' },
    defs(linear('advc-va-floor', [[0, '#5b4632'], [1, INK]]), radial('advc-va-lamp', LIGHT), radial('advc-va-vig', VIG)),
    rect(0, 0, 1600, 740, '#544434'),
    line(boards(0, 0, 1600, 740, 58, 121), INK, 3, { opacity: 0.5 }),
    path(box(0, 0, 1600, 26) + box(470, 0, 26, 740) + box(1130, 0, 26, 740), OAK_D),
    rect(0, 740, 1600, 160, 'url(#advc-va-floor)'),
    line(boards(0, 740, 1600, 160, 40, 122), INK, 3, { opacity: 0.6 }),
    // The barred window: night, sea, one light that is not the lighthouse; what it says, once you have watched it.
    path(box(o.x, o.y, o.w, o.h), '#101827', { stroke: OAK_D, 'stroke-width': 11 }),
    path(`M${o.x + 8} ${o.y + 100}q26 -8 52 0t52 0t52 0t48 0V${o.y + o.h - 8}H${o.x + 8}Z`, '#26384c'),
    path(ell(o.x + 150, o.y + 84, 7, 7) + `M${o.x + 150} ${o.y + 60}v12M${o.x + 126} ${o.y + 84}h12M${o.x + 162} ${o.y + 84}h12`, '#fff1c4', { stroke: '#fff1c4', 'stroke-width': 3 }),
    line(range(4).map((i) => seg(o.x + 44 + i * 44, o.y + 6, o.x + 44 + i * 44, o.y + o.h - 6)).join(''), IRON_L, 7),
    line(`M${o.x} ${o.y + o.h}V${o.y}H${o.x + o.w}`, RIM, 3),
    knows(state, 'light-signal') ? g({ class: 'advc-seen' }, path(box(o.x + 40, o.y + 176, 140, 34), PAPER, { stroke: INK, 'stroke-width': 3 }), line(signalMarks('long-long-short', o.x + 62, o.y + 193, 1.1), INK, 7)) : g({}),
    ellipse(800, 260, 620, 420, 'url(#advc-va-lamp)'),
    line('M800 26V120', INK, 5),
    path('M774 120h52l10 60h-72Z', '#fff1c4', { stroke: INK, 'stroke-width': 5 }),
    // Trunks and crates.
    path(box(1180, 540, 380, 200), '#6d4a3a', { stroke: INK, 'stroke-width': 5 }),
    path(box(1230, 460, 220, 80) + box(340, 610, 130, 130), OAK, { stroke: INK, 'stroke-width': 5 }),
    line('M1180 600H1560M1250 540V740M1490 540V740M340 650h130M340 700h130', BRASS_D, 7),
    path(box(1346, 584, 48, 34), BRASS, { stroke: INK, 'stroke-width': 3 }),
    // The rack with four labels: heap, rope, glass, key.
    path(box(1180, 140, 380, 14) + box(1180, 288, 380, 12), OAK_D),
    ...STOPS_FROM_TOP.map((stop) => {
      const r = s[`label-${stop}`];
      return g({ class: `advc-label-${stop}` }, line(seg(r.x + 75, r.y - 20, r.x + 75, r.y + 8), PAPER_D, 4), path(`M${r.x + 12} ${r.y + 24}L${r.x + 34} ${r.y + 6}H${r.x + r.w - 34}L${r.x + r.w - 12} ${r.y + 24}V${r.y + r.h - 8}H${r.x + 12}Z`, PAPER, { stroke: INK, 'stroke-width': 3.5 }), path(stopSign(stop, r.x + 75, r.y + 60, 0.95), 'none', { stroke: INK, 'stroke-width': 4, 'stroke-linejoin': 'round' }), line(`M${r.x + 12} ${r.y + r.h - 8}V${r.y + 24}L${r.x + 34} ${r.y + 6}H${r.x + r.w - 34}`, RIM, 2.5));
    }),
    // The dog in its slatted crate.
    path(box(d.x, d.y + 20, d.w, d.h - 20), OAK_D),
    path(`M${d.x + 40} ${d.y + d.h - 10}Q${d.x + 34} ${d.y + 96} ${d.x + 100} ${d.y + 84}Q${d.x + 190} ${d.y + 78} ${d.x + 218} ${d.y + d.h - 10}Z` + ell(d.x + 100, d.y + 82, 40, 34), '#a87a52', { stroke: INK, 'stroke-width': 3 }),
    path(`M${d.x + 66} ${d.y + 66}q-18 30 -6 54q14 -8 18 -34ZM${d.x + 134} ${d.y + 66}q18 30 6 54q-14 -8 -18 -34Z` + ell(d.x + 100, d.y + 100, 10, 7), '#3a2618'),
    path(ell(d.x + 88, d.y + 78, 4, 5) + ell(d.x + 112, d.y + 78, 4, 5), INK),
    line(range(6).map((i) => seg(d.x + 16 + i * 46, d.y + 20, d.x + 16 + i * 46, d.y + d.h)).join('') + seg(d.x, d.y + 28, d.x + d.w, d.y + 28) + seg(d.x, d.y + d.h - 8, d.x + d.w, d.y + d.h - 8), OAK_L, 9),
    line(`M${d.x} ${d.y + d.h}V${d.y + 20}H${d.x + d.w}`, RIM, 3),
    // The gentleman: arm out, stick low, crook first; or sitting on a trunk with his stick in the ceiling.
    g(
      { class: 'advc-gentleman', 'data-pose': pose },
      person(gx, down ? 800 : 752, 430, GENTLEMAN, 'advc-gentleman-figure'),
      line(`M${gx - 20} ${down ? 440 : 392}q10 -9 20 0q10 -9 20 0`, INK, 5),
      down
        ? g({}, path(box(gx - 120, 660, 240, 144), '#5b4a5e', { stroke: INK, 'stroke-width': 5 }), line(`M${gx - 120} 694h240`, BRASS_D, 6), line(`M${gx + 160} 30V190q0 26 24 22`, OAK_L, 11), line(`M${gx + 134} 44l-14 12M${gx + 186} 44l14 12`, RIM, 4))
        : pose === 'lunge'
          ? g({}, line(`M${gx - 52} 552L${gx - 104} 540`, GENTLEMAN.coat, 32), line(`M${gx - 96} 542L${gx - 290} 566`, OAK_L, 12), line(`M${gx - 290} 566l-20 3`, IRON_L, 12), line(`M${gx - 96} 542q30 -12 22 -34`, OAK_L, 11))
          : pose === 'sweep'
            ? g({}, line(`M${gx - 66} 598L${gx - 300} 744`, OAK_L, 12), line(`M${gx - 300} 744l-16 10`, IRON_L, 12), line(`M${gx - 330} 716q-44 26 -10 56`, RIM, 5, { 'stroke-dasharray': '14 11' }))
            : g({}, line(`M${gx - 52} 552L${gx - 104} 520`, GENTLEMAN.coat, 32), line(`M${gx - 60} 610L${gx - 236} 430q-30 -30 -54 0`, OAK_L, 12), line(`M${gx - 300} 470l-10 26l-24 -14`, RIM, 5))
    ),
    // His bag and the three halves, each with its own torn edge.
    down ? g({}, path('M486 690q4 -60 60 -60h30q56 0 60 60Z', INK, { opacity: 0.7 }), path(box(440, 806, 450, 12), INK, { opacity: 0.35 })) : g({}),
    ...halves.map(([edge, r]) => (down && !got(state, 'second-half') ? g({ class: `advc-half-${edge}` }, path(torn(r.x + 10, r.y + 6, r.w - 24, r.h - 16, edge), PAPER, { stroke: INK, 'stroke-width': 3.5 }), line(writing(r.x + 48, r.y + 30, 48, 5, 15, 123), '#5a5242', 2.5), line(seg(r.x + r.w - 14, r.y + 6, r.x + r.w - 14, r.y + r.h - 10), RIM, 4)) : g({}))),
    // The joined book: signals on one page, places on the other, which stands on its head.
    has(state, 'light-book')
      ? g(
          { class: 'advc-book' },
          path(box(b.x - 16, b.y + b.h - 30, b.w + 32, 60), OAK_L, { stroke: INK, 'stroke-width': 4 }),
          path(`M${b.x} ${b.y + 10}Q${b.x + 56} ${b.y - 6} ${b.x + 112} ${b.y + 10}V${b.y + 146}Q${b.x + 56} ${b.y + 130} ${b.x} ${b.y + 146}Z`, PAPER, { stroke: INK, 'stroke-width': 3.5 }),
          path(`M${b.x + 118} ${b.y + 10}Q${b.x + 174} ${b.y - 6} ${b.x + b.w} ${b.y + 10}V${b.y + 146}Q${b.x + 174} ${b.y + 130} ${b.x + 118} ${b.y + 146}Z`, '#e2d3ad', { stroke: INK, 'stroke-width': 3.5 }),
          line(SIGNALS.map((sig, i) => signalMarks(sig, b.x + 16, b.y + 28 + i * 31, 0.9)).join(''), INK, 6),
          ...STOPS_FROM_TOP.map((stop, i) => path(stopSign(stop, b.x + 174, b.y + 28 + i * 31, 0.46), 'none', { stroke: INK, 'stroke-width': 2.6, transform: `rotate(180 ${b.x + 174} ${b.y + 28 + i * 31})` })),
          line(`M${b.x} ${b.y + 146}V${b.y + 10}Q${b.x + 56} ${b.y - 6} ${b.x + 112} ${b.y + 10}M${b.x + 118} ${b.y + 10}Q${b.x + 174} ${b.y - 6} ${b.x + b.w} ${b.y + 10}`, RIM, 3)
        )
      : g({}),
    you(370, 894, 400, who(state)),
    down ? g({}) : g({ class: 'advc-your-umbrella' }, line('M430 740L490 640', INK, 13), line('M430 740q-14 16 -26 4', OAK_L, 8)),
    path(range(8).map((i) => ell(1180 + hash(i, 124) * 380, 770 + hash(i, 125) * 100, 26, 5)).join(''), FOG, { opacity: 0.12 }),
    path(ell(1520, 700, 16, 16), LAMP, { stroke: INK, 'stroke-width': 3 }),
    vignette('advc-va')
  );
}
