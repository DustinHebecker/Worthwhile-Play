import {
  BRASS, BRASS_D, BRASS_L, CUTTER, DIRECTOR, FOG, INK, IRON, IRON_L, LAMP, LIGHT, MESSENGER, OAK, OAK_D, OAK_L, PAPER, PAPER_D, REGISTRAR, RIM, VIG,
  box, defs, door, ell, ellipse, flag, g, got, hangLamp, knows, line, linear, path, person, r1, radial, rain, range, rect, room, seg, table, vignette, who, writing, you,
  type Person, type S_
} from './art-kit';
import { stopSign } from './art-train';
import { COPY_SHAPES, SUSPECTS, VERSIONS } from './copy';
import { SPA_SHAPES } from './spa';

/**
 * Pictures of chapters 5 and 6. State shows by shape: you in a coat or in a bathrobe; the sun low on one side of the
 * window or on the other; the consul in his chair or not; the water in your glass; the slips in the three trays with a
 * pier, a palm or a dome on them.
 */

const ATTENDANT: Person = { coat: '#7f9aa8', trim: '#f3f0e6', hair: '#8a5a34', hat: 'scarf', apron: '#f3f0e6' };
const CONSUL: Person = { coat: '#7a3f4c', trim: '#c9b06a', hair: '#e6e3dc' };
const PIANIST: Person = { coat: '#23252e', trim: '#f3f0e6', hair: '#2b2320' };

const TILE = '#c9d6d6';
/** White tiles from floor to ceiling, one path of joints. */
const tiles = (id: string, foot: number, wall = TILE): SVGElement[] => [
  defs(radial(`${id}-lamp`, LIGHT), radial(`${id}-vig`, VIG), linear(`${id}-floor`, [[0, '#8fa3a8'], [1, '#33424a']])),
  rect(0, 0, 1600, foot, wall),
  line(range(Math.floor(foot / 60)).map((i) => seg(0, i * 60 + 30, 1600, i * 60 + 30)).join('') + range(20).map((i) => seg(i * 80 + 40, 0, i * 80 + 40, foot)).join(''), '#7f9296', 2, { opacity: 0.55 }),
  path(box(0, foot - 250, 1600, 22), '#4f7f8a'),
  rect(0, foot, 1600, 900 - foot, `url(#${id}-floor)`),
  line(range(4).map((i) => seg(0, foot + 22 + i * i * 13 + i * 18, 1600, foot + 22 + i * i * 13 + i * 18)).join('') + range(13).map((i) => seg(800 + (i - 6) * 130, foot, 800 + (i - 6) * 210, 900)).join(''), '#26333a', 2.5, { opacity: 0.5 })
];
/** The consul's moustache, and the writing on his cuff. */
const moustache = (x: number, y: number): SVGElement => path(`M${x} ${y}q-12 -10 -24 2q12 8 24 2q12 6 24 -2q-12 -12 -24 -2Z`, '#f4f1ea', { stroke: INK, 'stroke-width': 2 });
/** An armchair, seen from the front, to put in front of a standing figure. */
const armchair = (x: number, y: number, fill: string): SVGGElement =>
  g({}, path(`M${x - 96} ${y}V${y - 140}q0 -24 24 -24t24 24V${y - 60}H${x + 48}V${y - 140}q0 -24 24 -24t24 24V${y}Z`, fill, { stroke: INK, 'stroke-width': 4 }), path(box(x - 86, y, 20, 26) + box(x + 66, y, 20, 26), OAK_D), line(`M${x - 48} ${y - 34}H${x + 48}`, INK, 3, { opacity: 0.5 }));

export function bathCabin(state: S_): SVGGElement {
  const s = SPA_SHAPES['bath-cabin'];
  const noon = flag(state, 'noon') > 0;
  const t = s.trunk;
  const sc = s.screen;
  const c = s.couch;
  const b = s.brochure;
  const sun = noon ? 396 : 224;
  return g(
    { class: 'advc-bath-cabin', 'data-time': noon ? 'afternoon' : 'morning' },
    ...tiles('advc-bc', 740),
    // A window onto the park: the sun low on one side in the morning, on the other in the afternoon; its light on the floor.
    path(box(190, 96, 240, 250), '#f3f0e6', { stroke: INK, 'stroke-width': 4 }),
    path(box(206, 112, 208, 218), noon ? '#e7b27c' : '#b9d6e6'),
    path(ell(sun, noon ? 232 : 214, 24, 24), '#fff1c4', { stroke: BRASS, 'stroke-width': 4, class: 'advc-sun' }),
    path('M206 330V276Q250 246 290 272T370 262T414 280V330Z', '#4f7a55'),
    line('M310 112V330M206 220H414', '#f3f0e6', 8),
    path(noon ? 'M206 760H416L250 880H20Z' : 'M206 760H416L620 880H400Z', '#fff1c4', { opacity: 0.32 }),
    // The trunk you came in, with its label; the bathrobe hanging out until you take it.
    path(`M${t.x} ${t.y + 50}Q${t.x + 130} ${t.y - 26} ${t.x + t.w} ${t.y + 50}V${t.y + t.h}H${t.x}Z`, '#6d4a3a', { stroke: INK, 'stroke-width': 5 }),
    line(`M${t.x} ${t.y + 74}H${t.x + t.w}M${t.x + 46} ${t.y + 28}V${t.y + t.h}M${t.x + t.w - 46} ${t.y + 28}V${t.y + t.h}`, BRASS_D, 9),
    path(box(t.x + 88, t.y + 94, 84, 66), PAPER, { stroke: INK, 'stroke-width': 3 }),
    path(stopSign('spa', t.x + 130, t.y + 130, 0.8), 'none', { stroke: INK, 'stroke-width': 3.5 }),
    got(state, 'bathrobe') ? g({}) : g({ class: 'advc-robe' }, path(`M${t.x + 166} ${t.y + 66}q30 -14 66 0l12 84q-30 16 -50 2l-8 -40Z`, '#f3f0e6', { stroke: INK, 'stroke-width': 3 })),
    line(`M${t.x} ${t.y + t.h}V${t.y + 50}Q${t.x + 130} ${t.y - 26} ${t.x + t.w} ${t.y + 50}`, RIM, 3),
    // The screen with herons.
    ...range(3).map((i) => path(`M${sc.x + 6 + i * 84} ${sc.y + (i % 2) * 16}h80v${sc.h - 20}h-80Z`, i % 2 === 0 ? '#d9cba0' : '#cbbb8c', { stroke: OAK_D, 'stroke-width': 8 })),
    line(range(3).map((i) => { const x = sc.x + 44 + i * 84; const y = sc.y + 210 + (i % 2) * 40; return `M${x} ${y + 130}V${y + 40}M${x + 12} ${y + 130}V${y + 40}M${x - 18} ${y + 10}Q${x - 26} ${y - 40} ${x - 4} ${y - 58}l-22 6`; }).join(''), '#3f5a66', 4),
    path(range(3).map((i) => { const x = sc.x + 44 + i * 84; const y = sc.y + 210 + (i % 2) * 40; return `M${x - 22} ${y + 12}Q${x} ${y - 14} ${x + 30} ${y + 34}Q${x} ${y + 56} ${x - 22} ${y + 12}Z`; }).join(''), '#8fa3a8', { stroke: '#3f5a66', 'stroke-width': 3 }),
    line(`M${sc.x + 6} ${sc.y + sc.h - 20}V${sc.y}h80`, RIM, 3),
    // Brochure on its nail, a small clock, the couch.
    path(box(b.x + 20, b.y + 10, b.w - 40, b.h - 20), PAPER, { stroke: INK, 'stroke-width': 3 }),
    path(`M${b.x + 58} ${b.y + 74}q36 -46 74 0q-36 36 -74 0Z`, '#7fb0bd', { stroke: INK, 'stroke-width': 3 }),
    line(writing(b.x + 44, b.y + 118, 100, 5, 14, 141), '#5a5242', 2.5),
    path(ell(b.x + b.w / 2, b.y + 10, 6, 6), BRASS),
    line(`M${b.x + 20} ${b.y + b.h - 10}V${b.y + 10}H${b.x + b.w - 20}`, RIM, 3),
    path(ell(1110, 330, 30, 30), PAPER, { stroke: BRASS, 'stroke-width': 7 }),
    line(noon ? 'M1110 330l12 12M1110 330V310' : 'M1110 330l-12 8M1110 330V310', INK, 4),
    path(`M${c.x} ${c.y + 60}Q${c.x + 6} ${c.y - 10} ${c.x + 60} ${c.y}L${c.x + 90} ${c.y + 60}H${c.x + c.w}V${c.y + 100}H${c.x}Z`, OAK_L, { stroke: INK, 'stroke-width': 4 }),
    path(`M${c.x + 100} ${c.y + 58}q100 -28 218 0l4 50q-110 18 -226 0Z`, '#4f7f8a', { stroke: INK, 'stroke-width': 3 }),
    path(box(c.x + 16, c.y + 100, 14, 76) + box(c.x + c.w - 32, c.y + 100, 14, 76), OAK_D),
    line(`M${c.x} ${c.y + 100}V${c.y + 60}Q${c.x + 6} ${c.y - 10} ${c.x + 60} ${c.y}`, RIM, 3),
    // Three doors: springs, music, the station.
    door(s['to-pump'].x, s['to-pump'].y, s['to-pump'].w, s['to-pump'].h, '#6f8f98', true),
    line(`M1242 420q-6 -40 14 -60M1270 424V350M1298 420q6 -40 -14 -60`, '#3f7a92', 6),
    door(s['to-music'].x, s['to-music'].y, s['to-music'].w, s['to-music'].h, '#8a6a7a', true),
    line('M1462 410V356l36 -10v54' + ell(1454, 412, 9, 7) + ell(1490, 402, 9, 7), INK, 5),
    door(s['to-station'].x, s['to-station'].y, s['to-station'].w, s['to-station'].h, '#7a6a52', true),
    line('M74 404V384h28v-14h18v34Z' + ell(84, 410, 6, 6) + ell(110, 410, 6, 6), INK, 4),
    you(700, 896, 380, who(state)),
    vignette('advc-bc', 0.7)
  );
}

export function pumpRoom(state: S_): SVGGElement {
  const s = SPA_SHAPES['pump-room'];
  const morning = flag(state, 'noon') === 0;
  const b = s['spring-board'];
  const o = s['out-pump'];
  const px = s['consul-morning'].x + 100;
  const water = flag(state, 'water');
  const springs = [['one', s['spring-one'], '#9a6b3f'], ['two', s['spring-two'], '#9fc4c9'], ['three', s['spring-three'], '#e6f2f4']] as const;
  return g(
    { class: 'advc-pump-room' },
    ...tiles('advc-pu', 750, '#d3dcd6'),
    // The glass dome.
    path('M620 0Q800 210 980 0Z', '#a9cad8', { stroke: IRON, 'stroke-width': 8 }),
    line('M800 0V104M700 0Q740 70 800 104M900 0Q860 70 800 104M660 40H940', IRON, 5),
    ellipse(800, 220, 560, 380, 'url(#advc-pu-lamp)'),
    // The board: a plate for the first spring, a note for the second, an empty cloud for the third.
    path(box(b.x, b.y, b.w, b.h), '#f3f0e6', { stroke: '#2f5f8a', 'stroke-width': 11 }),
    line(ell(b.x + 76, b.y + 66, 38, 20) + ell(b.x + 76, b.y + 66, 20, 9) + `M${b.x + 22} ${b.y + 40}v50M${b.x + 130} ${b.y + 40}v50`, '#2f5f8a', 5),
    line(`M${b.x + 192} ${b.y + 90}V${b.y + 40}l32 -8v50` + ell(b.x + 183, b.y + 92, 10, 8) + ell(b.x + 215, b.y + 84, 10, 8), '#2f5f8a', 5),
    line(`M${b.x + 290} ${b.y + 88}q-24 -4 -14 -26q4 -20 28 -14q14 -22 34 -4q26 -4 22 22q10 20 -14 22Z`, '#2f5f8a', 5),
    line(writing(b.x + 34, b.y + 126, 90, 2, 16, 151) + writing(b.x + 164, b.y + 126, 90, 2, 16, 152) + writing(b.x + 280, b.y + 126, 90, 2, 16, 153), '#5a7a92', 2.5),
    line(`M${b.x} ${b.y + b.h}V${b.y}H${b.x + b.w}`, RIM, 3),
    // Three springs into three basins, marked with one, two, three drops.
    ...springs.map(([id, r, color], i) => {
      const x = r.x + r.w / 2;
      return g(
        { class: `advc-spring-${id}` },
        path(`M${r.x + 20} ${r.y}Q${x} ${r.y - 30} ${r.x + r.w - 20} ${r.y}V${r.y + 90}H${r.x + 20}Z`, '#b5aa9a', { stroke: INK, 'stroke-width': 3.5 }),
        path(range(i + 1).map((n) => { const dx = x + (n - i / 2) * 22; return `M${r1(dx)} ${r.y + 8}q9 16 0 22q-9 -6 0 -22Z`; }).join(''), '#2f5f8a'),
        path(ell(x, r.y + 56, 15, 11), BRASS, { stroke: BRASS_D, 'stroke-width': 3 }),
        line(`M${x} ${r.y + 62}Q${x + 5} ${r.y + 110} ${x} ${r.y + 146}`, color, 13),
        path(`M${r.x} ${r.y + 136}H${r.x + r.w}Q${r.x + r.w - 10} ${r.y + 210} ${x} ${r.y + 214}T${r.x} ${r.y + 136}Z`, '#ded8cc', { stroke: INK, 'stroke-width': 4 }),
        path(ell(x, r.y + 142, r.w / 2 - 14, 10), color, { stroke: INK, 'stroke-width': 2.5 }),
        path(`M${x - 18} ${r.y + 212}h36l12 200h-60Z`, '#c9c1b2', { stroke: INK, 'stroke-width': 3.5 }),
        i === 0 ? line(`M${x - 20} ${r.y + 116}q-10 -16 0 -30M${x + 26} ${r.y + 116}q-10 -16 0 -30`, '#f3f0e6', 4, { opacity: 0.7 }) : i === 1 ? line(ell(x - 24, r.y + 126, 4, 4) + ell(x + 22, r.y + 120, 5, 5) + ell(x + 32, r.y + 104, 3, 3), '#f3f0e6', 3) : g({}),
        line(`M${r.x} ${r.y + 136}H${r.x + r.w}`, RIM, 3)
      );
    }),
    // The shelf with glasses, the attendant before it.
    path(box(880, 300, 170, 12) + box(880, 380, 170, 12) + box(880, 460, 170, 12), OAK_D),
    path(range(12).map((i) => `M${892 + (i % 4) * 40} ${266 + Math.floor(i / 4) * 80}h24l-3 34h-18Z`).join(''), '#dfeef0', { stroke: '#5f7f88', 'stroke-width': 2.5 }),
    person(s.attendant.x + 90, 756, 420, ATTENDANT, 'advc-attendant'),
    // The consul's chair by the window; in the morning he is in it, reading his cuff.
    path(box(1086, 130, 210, 170), '#bcd3dc', { stroke: '#f3f0e6', 'stroke-width': 10 }),
    line('M1191 130V300', '#f3f0e6', 7),
    morning ? g({ class: 'advc-consul' }, person(px, 800, 440, CONSUL, 'advc-consul-figure'), moustache(px, 440)) : g({}),
    armchair(px, 782, '#6f8f6a'),
    morning ? g({}, path(box(px + 52, 612, 34, 26), '#f4f1ea', { stroke: INK, 'stroke-width': 2.5 }), line(writing(px + 56, 620, 26, 2, 9, 154), INK, 1.8)) : g({}),
    door(o.x, o.y, o.w, o.h, '#6f8f98', true),
    you(985, 896, 380, who(state)),
    got(state, 'glass') ? g({ class: 'advc-glass', 'data-water': water }, path('M1051 742h34l-5 44h-24Z', '#dfeef0', { stroke: INK, 'stroke-width': 3 }), water > 0 ? path('M1054 756h28l-4 28h-20Z', springs[water - 1]![2]) : g({}), water > 0 ? line(range(water).map((n) => seg(1059 + n * 9, 800, 1059 + n * 9, 810)).join(''), INK, 4) : g({})) : g({}),
    vignette('advc-pu', 0.7)
  );
}

export function musicRoom(state: S_): SVGGElement {
  const s = SPA_SHAPES['music-room'];
  const here = flag(state, 'noon') > 0;
  const p = s['spa-piano'];
  const m = s.metronome;
  const cx = s['consul-afternoon'].x + 100;
  const done = got(state, 'consul-letter');
  const o = s['out-music'];
  return g(
    { class: 'advc-music-room' },
    ...room('advc-mu', '#8a7350', '#5a4632', 161, { foot: 740 }),
    // Yellow curtains, a round window behind them.
    path(ell(840, 190, 190, 150), here ? '#e7b27c' : '#b9d6e6', { stroke: OAK_D, 'stroke-width': 12 }),
    line('M840 40V340M650 190H1030', OAK_D, 8),
    path('M560 20Q700 120 640 420H540ZM1120 20Q980 120 1040 420H1140Z', '#d9b04a', { stroke: INK, 'stroke-width': 4 }),
    line('M590 60Q660 180 600 410M1090 60Q1020 180 1080 410', '#8a6a24', 5),
    hangLamp('advc-mu', 330, 120, 420, 380),
    path('M360 740H1060L1100 790H320Z', OAK_L, { stroke: INK, 'stroke-width': 4 }),
    // The pianist, the piano, the metronome on its base; the letter shows a corner while the consul guards it.
    person(s.pianist.x + 100, 752, 430, PIANIST, 'advc-pianist'),
    path(`M${p.x} ${p.y + 80}Q${p.x + 20} ${p.y + 6} ${p.x + 180} ${p.y + 2}Q${p.x + 330} ${p.y - 4} ${p.x + p.w} ${p.y + 80}Z`, '#14161c', { stroke: INK, 'stroke-width': 4 }),
    path(box(p.x - 10, p.y + 80, p.w + 10, 64), '#1d2028', { stroke: INK, 'stroke-width': 4 }),
    path(box(p.x - 26, p.y + 92, 110, 26), '#f2ecdd', { stroke: INK, 'stroke-width': 2.5 }),
    line(range(8).map((i) => seg(p.x - 14 + i * 13, p.y + 92, p.x - 14 + i * 13, p.y + 118)).join(''), INK, 2.5),
    path(`M${p.x + 24} ${p.y + 144}h26l-6 166h-14ZM${p.x + p.w - 50} ${p.y + 144}h26l-6 166h-14Z`, '#14161c'),
    line(ell(p.x + 300, p.y + 34, 17, 5) + ell(p.x + 336, p.y + 46, 17, 5), '#7f8794', 2.5),
    line(`M${p.x} ${p.y + 80}Q${p.x + 20} ${p.y + 6} ${p.x + 180} ${p.y + 2}Q${p.x + 330} ${p.y - 4} ${p.x + p.w} ${p.y + 80}`, RIM, 3),
    path(box(m.x - 6, m.y + 122, m.w + 12, 18), OAK_L, { stroke: INK, 'stroke-width': 3 }),
    here && !done ? path(`M${m.x + 58} ${m.y + 138}l34 -4v11l-30 4Z`, '#c4c8cc', { stroke: INK, 'stroke-width': 2.5, class: 'advc-corner' }) : g({}),
    path(`M${m.x + 14} ${m.y + 122}L${m.x + 38} ${m.y + 6}h34L${m.x + 96} ${m.y + 122}Z`, OAK, { stroke: INK, 'stroke-width': 4 }),
    path(`M${m.x + 34} ${m.y + 96}L${m.x + 46} ${m.y + 22}h18L${m.x + 76} ${m.y + 96}Z`, PAPER),
    line(`M${m.x + 55} ${m.y + 94}L${m.x + 78} ${m.y + 16}`, INK, 5),
    path(ell(m.x + 71, m.y + 40, 8, 6), BRASS, { stroke: INK, 'stroke-width': 2.5 }),
    line(`M${m.x + 14} ${m.y + 122}L${m.x + 38} ${m.y + 6}h34`, RIM, 3),
    // The armchair, very close; in the afternoon the consul sits in it.
    here ? g({ class: 'advc-consul' }, person(cx, 800, 440, CONSUL, 'advc-consul-figure'), moustache(cx, 440)) : g({}),
    armchair(cx, 790, '#8a4a42'),
    here && !done ? line(`M${cx - 26} 414L${m.x + 130} ${m.y + 78}`, RIM, 4, { 'stroke-dasharray': '14 11' }) : g({}),
    path(box(1360, 470, 150, 14) + box(1376, 484, 12, 250) + box(1482, 484, 12, 250), OAK_D),
    path('M1400 470q-6 -70 36 -70t36 70Z', '#4f7a55', { stroke: INK, 'stroke-width': 3 }),
    line('M1436 402q-50 -60 -80 -30M1436 402q40 -70 84 -34M1436 402q-6 -70 10 -96', '#4f7a55', 9),
    door(o.x, o.y, o.w, o.h, '#7a5a5a'),
    you(300, 896, 390, who(state)),
    vignette('advc-mu')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 6

/** What a slip says: a pier with a flag, a palm, the dome of an observatory with a star. */
export const versionSign = (v: string, x: number, y: number, k = 1): string => {
  const P = (dx: number, dy: number): string => `${r1(x + dx * k)} ${r1(y + dy * k)}`;
  switch (v) {
    case 'pier': return `M${P(-32, 0)}L${P(28, 0)}M${P(-22, 0)}L${P(-22, 20)}M${P(0, 0)}L${P(0, 20)}M${P(20, 0)}L${P(20, 20)}M${P(20, 0)}L${P(20, -24)}L${P(34, -17)}L${P(20, -10)}M${P(-34, 22)}Q${P(-24, 14)} ${P(-12, 22)}T${P(10, 22)}T${P(32, 22)}`;
    case 'palms': return `M${P(-2, 24)}Q${P(6, 4)} ${P(0, -8)}M${P(0, -8)}Q${P(-20, -26)} ${P(-32, -4)}M${P(0, -8)}Q${P(20, -26)} ${P(32, -4)}M${P(0, -8)}Q${P(-10, -30)} ${P(-24, -26)}M${P(0, -8)}Q${P(10, -30)} ${P(24, -26)}M${P(-18, 24)}L${P(18, 24)}`;
    default: return `M${P(-26, 24)}L${P(-26, 6)}Q${P(-24, -18)} ${P(0, -18)}T${P(26, 6)}L${P(26, 24)}ZM${P(4, -14)}L${P(18, -30)}M${P(-26, 6)}L${P(26, 6)}M${P(-28, -26)}L${P(-18, -26)}M${P(-23, -31)}L${P(-23, -21)}`;
  }
};

export function teaKitchen(state: S_): SVGGElement {
  const s = COPY_SHAPES['tea-kitchen'];
  const k = s.kettle;
  const b = s['choir-bill'];
  const l = s['evening-letter'];
  const a = s['area-steps'];
  const back = knows(state, 'came-back');
  const cups: readonly (readonly [number, string])[] = [[330, '#a5402f'], [410, '#f3f0e6'], [484, '#4f6a94'], [1010, '#c9b06a'], [1070, '#4f7a55']];
  return g(
    { class: 'advc-tea-kitchen', 'data-evening': back ? 1 : 0 },
    ...room('advc-te', '#66756f', '#4c3d2f', 171, { stone: true, foot: 740 }),
    // Half a wall of cream tiles behind the gas ring.
    path(box(800, 150, 500, 440), '#ded6c2', { stroke: INK, 'stroke-width': 3 }),
    line(range(7).map((i) => seg(800, 150 + i * 62, 1300, 150 + i * 62)).join('') + range(8).map((i) => seg(800 + i * 62, 150, 800 + i * 62, 590)).join(''), '#a69c84', 2.5),
    hangLamp('advc-te', 640, 130, 640, 460),
    path(box(820, 590, 480, 24), OAK_L, { stroke: INK, 'stroke-width': 4 }),
    path(box(840, 614, 440, 150), OAK, { stroke: INK, 'stroke-width': 4 }),
    line('M986 614V764M1134 614V764', INK, 4),
    // The kettle on the gas, singing.
    line(`M${k.x + 30} ${k.y + 146}q14 -18 0 -6M${k.x + 60} ${k.y + 148}v-14M${k.x + 90} ${k.y + 148}v-14M${k.x + 120} ${k.y + 148}v-14`, '#7fb0e0', 7),
    path(`M${k.x + 20} ${k.y + 130}Q${k.x + 8} ${k.y + 60} ${k.x + 80} ${k.y + 54}T${k.x + 146} ${k.y + 130}Z`, IRON_L, { stroke: INK, 'stroke-width': 4 }),
    line(`M${k.x + 40} ${k.y + 64}Q${k.x + 80} ${k.y - 2} ${k.x + 122} ${k.y + 64}M${k.x + 142} ${k.y + 96}q24 -10 24 -36`, INK, 8),
    line(`M${k.x + 164} ${k.y + 44}q-12 -18 4 -34t0 -34M${k.x + 184} ${k.y + 40}q-10 -16 4 -30`, '#f3f0e6', 5, { opacity: 0.7 }),
    line(`M${k.x + 20} ${k.y + 130}Q${k.x + 8} ${k.y + 60} ${k.x + 80} ${k.y + 54}`, RIM, 3),
    // A dripping tap.
    line('M1216 440V500M1216 470H1258V490', BRASS, 11),
    path('M1258 510q7 14 0 19q-7 -5 0 -19Z', '#a9cad8', { stroke: INK, 'stroke-width': 2 }),
    // The choir's bill: a palm and notes.
    path(`M${b.x} ${b.y + 6}L${b.x + b.w} ${b.y}V${b.y + b.h}H${b.x + 4}Z`, PAPER, { stroke: INK, 'stroke-width': 3.5 }),
    line(versionSign('palms', b.x + 90, b.y + 74, 1.5), '#3f6a4a', 6),
    line(`M${b.x + 40} ${b.y + 164}v-30l24 -6v30M${b.x + 112} ${b.y + 158}v-30l24 -6v30` + ell(b.x + 34, b.y + 165, 7, 5) + ell(b.x + 58, b.y + 159, 7, 5) + ell(b.x + 106, b.y + 159, 7, 5) + ell(b.x + 130, b.y + 153, 7, 5), INK, 4),
    line(writing(b.x + 26, b.y + 194, 120, 3, 15, 172), '#5a5242', 2.5),
    line(`M${b.x + 4} ${b.y + b.h}L${b.x} ${b.y + 6}L${b.x + b.w} ${b.y}`, RIM, 3),
    // The steps to the street: feet by day, a lamp and dusk in the evening.
    path(`M${a.x} ${a.y + a.h}V${a.y + 80}Q${a.x + 110} ${a.y - 40} ${a.x + a.w} ${a.y + 80}V${a.y + a.h}Z`, INK, { stroke: '#a59a8a', 'stroke-width': 13 }),
    path(`M${a.x + 30} ${a.y + 230}V${a.y + 90}Q${a.x + 110} ${a.y + 6} ${a.x + a.w - 30} ${a.y + 90}V${a.y + 230}Z`, back ? '#27374f' : FOG),
    line(rain(a.x + 44, a.y + 70, 140, 150, 12, 173, 22), '#dbe6ec', 2.5),
    back ? path(`M${a.x + 104} ${a.y + 228}V${a.y + 110}h12V${a.y + 228}ZM${a.x + 92} ${a.y + 76}h36l-6 34h-24Z`, '#0f1622') : path(`M${a.x + 70} ${a.y + 228}v-40h16v26h20v14ZM${a.x + 122} ${a.y + 228}v-44h16v28h18v16Z`, INK),
    path(range(5).map((i) => box(a.x + 20 + i * 4, a.y + 480 - i * 60, a.w - 40 - i * 8, 58)).join(''), '#7d7a72', { stroke: INK, 'stroke-width': 3.5 }),
    line(range(5).map((i) => seg(a.x + 22 + i * 4, a.y + 480 - i * 60, a.x + a.w - 22 - i * 4, a.y + 480 - i * 60)).join(''), RIM, 2.5),
    // The messenger at the table with five cups that do not match, and the letter of the evening.
    person(s['kitchen-messenger'].x + 105, 770, 430, { coat: MESSENGER.coat, trim: MESSENGER.trim, hair: MESSENGER.hair, hat: 'cap' }, 'advc-messenger'),
    table(300, 690, 860, 170),
    path(cups.map(([x]) => `M${x} 672h42l-6 34h-30Z`).join(''), PAPER, { stroke: INK, 'stroke-width': 3 }),
    ...cups.map(([x, color], i) => g({}, path(`M${x + 2} ${680 + (i % 2) * 6}h38v8h-37Z`, color), line(`M${x + 42} 680q14 4 -4 16`, INK, 3.5))),
    back ? g({ class: 'advc-evening' }, path(box(l.x + 20, l.y + 24, 160, 62), '#c4c8cc', { stroke: INK, 'stroke-width': 3.5, transform: `rotate(-3 ${l.x + 100} ${l.y + 50})` }), line(`M${l.x + 20} ${l.y + 28}L${l.x + 98} ${l.y + 62}L${l.x + 176} ${l.y + 20}`, INK, 3), path(ell(l.x + 60, l.y + 72, 5, 4) + ell(l.x + 132, l.y + 66, 6, 4), '#7f9fc0'), line(`M${l.x + 18} ${l.y + 88}V${l.y + 28}L${l.x + 176} ${l.y + 20}`, RIM, 3)) : g({}),
    door(s['to-corridor'].x, s['to-corridor'].y, s['to-corridor'].w, s['to-corridor'].h, back ? '#4f463a' : '#7a6a52', true),
    you(1225, 898, 370, who(state)),
    vignette('advc-te')
  );
}

export function longCorridor(state: S_): SVGGElement {
  const s = COPY_SHAPES['long-corridor'];
  const people = { registrar: REGISTRAR, cutter: CUTTER, director: DIRECTOR } as const;
  const o = s['to-kitchen'];
  return g(
    { class: 'advc-long-corridor' },
    ...room('advc-lo', '#5f5a50', '#4a3a2c', 181, { foot: 760 }),
    path(box(0, 0, 1600, 60), OAK_D),
    ...[430, 900].map((x) => g({}, line(seg(x, 60, x, 120), INK, 5), path(`M${x - 40} 150q40 -50 80 0Z`, LAMP, { stroke: INK, 'stroke-width': 4 }), ellipse(x, 240, 330, 300, 'url(#advc-lo-lamp)'))),
    ...SUSPECTS.map((p) => {
      const r = s[`sunday-${p}`];
      const t = s[`tray-${p}`];
      const v = VERSIONS[flag(state, `tray-${p}`)] as string;
      const cx = r.x + r.w / 2;
      return g(
        { class: `advc-room-${p}`, 'data-slip': v },
        // The open gap of the door with somebody in it; the leaf turned inwards.
        path(box(r.x - 26, r.y - 70, r.w + 52, 390), OAK_D),
        path(box(r.x - 8, r.y - 52, r.w + 16, 370), '#e0b06a'),
        person(cx, r.y + 420, 380, people[p], `advc-${p}`),
        path(`M${r.x - 8} ${r.y - 52}L${r.x + 34} ${r.y - 34}V${r.y + 318}H${r.x - 8}Z`, '#6e5c46', { stroke: INK, 'stroke-width': 4 }),
        line(p === 'registrar' ? `M${cx - 14} ${r.y - 84}L${cx + 14} ${r.y - 104}` : p === 'cutter' ? `M${cx - 14} ${r.y - 84}h28M${cx} ${r.y - 88}v-14M${cx - 6} ${r.y - 106}h12` : `M${cx - 16} ${r.y - 84}L${cx + 14} ${r.y - 106}M${cx + 16} ${r.y - 84}L${cx - 14} ${r.y - 106}`, BRASS_L, 6),
        path(box(r.x - 26, r.y + 318, r.w + 52, 172), OAK, { stroke: OAK_D, 'stroke-width': 7 }),
        // The tray, and the slip in it with its sign.
        path(`M${t.x} ${t.y + 30}H${t.x + t.w}L${t.x + t.w - 12} ${t.y + t.h}H${t.x + 12}Z`, OAK_L, { stroke: INK, 'stroke-width': 4 }),
        v === 'empty' ? path(ell(t.x + t.w / 2, t.y + 34, t.w / 2 - 14, 7), INK) : g({ class: `advc-slip-${p}` }, path(box(t.x + 44, t.y - 34, t.w - 88, 76), PAPER, { stroke: INK, 'stroke-width': 3.5 }), line(versionSign(v, t.x + t.w / 2, t.y + 4, 0.95), INK, 4.5), path(`M${t.x + 6} ${t.y + 40}H${t.x + t.w - 6}L${t.x + t.w - 12} ${t.y + t.h}H${t.x + 12}Z`, OAK_L, { stroke: INK, 'stroke-width': 3 })),
        line(`M${t.x} ${t.y + 30}H${t.x + t.w}M${r.x - 26} ${r.y + 318}V${r.y - 70}H${r.x + r.w + 26}`, RIM, 3)
      );
    }),
    // A runner on the floor, worn thin.
    path('M0 800H1600V860H0Z', '#5b3f45', { opacity: 0.8 }),
    line('M0 808H1600M0 852H1600', PAPER_D, 4),
    path(box(498, 430, 90, 120), '#3b4756', { stroke: BRASS, 'stroke-width': 7 }),
    line('M520 520q24 -60 46 0M543 458v24', BRASS_L, 5),
    line(range(4).map((i) => seg(968 + i * 32, 440, 968 + i * 32, 456)).join('') + 'M950 440H1082', BRASS, 7),
    path('M960 458h24l8 120h-40ZM1024 458h24l8 100h-40Z', IRON, { stroke: INK, 'stroke-width': 3 }),
    door(o.x, o.y, o.w, o.h, '#7a6a52', true),
    you(560, 896, 380, who(state)),
    vignette('advc-lo')
  );
}
