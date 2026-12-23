import {
  BRASS, BRASS_D, BRASS_L, CONSUL, INK, IRON, IRON_L, LADY, LAMP, LIGHT, OAK, OAK_D, OAK_L, PAPER, PAPER_D, PORTER, RIM, VIG,
  box, defs, door, ell, ellipse, flag, g, got, hash, line, linear, path, person, r1, radial, range, rect, room, seg, table, vignette, who, writing, you,
  type Person, type S_
} from './art-kit';
import { moustache } from './art-spa';
import { BALL_SHAPES } from './ball';
import { CARDS, CARD_SHAPES, type Card } from './cards';

/**
 * Pictures of chapters 9 and 10. State shows by shape: your face in the mirror, straight or sighing; what the widow
 * believes about a sigh, as a card in a thought beside her, once or twice; the invitation on the table once she is sure;
 * the house lit or dark, with one candle in the winter garden; you in cloak, cap or felt shoes.
 */

const SAILOR: Person = { coat: '#3f5878', trim: '#f3f0e6', hair: '#8a5a34', hat: 'cap' };
const WIDOW: Person = { coat: '#23202a', trim: '#8d8f96', hair: '#d9d7d2' };
const BARMAN: Person = { coat: '#4a4038', trim: '#f3f0e6', hair: '#2b2320', apron: '#e9e2cc' };
const BANDMASTER: Person = { coat: '#23252e', trim: '#f3f0e6', hair: '#8b8378' };
const BOY: Person = { coat: '#8a2f35', trim: '#c9b06a', hair: '#7a4a2a', hat: 'cap' };
export const DANCING_CONSUL: Person = { ...CONSUL, coat: '#23252e' };

/** The sign of a card: a crown, a feathered cap, an empty frame. */
const cardSign = (c: Card, x: number, y: number, k = 1): string => {
  const P = (dx: number, dy: number): string => `${r1(x + dx * k)} ${r1(y + dy * k)}`;
  return c === 'king'
    ? `M${P(-30, 18)}L${P(-34, -16)}L${P(-14, 0)}L${P(0, -26)}L${P(14, 0)}L${P(34, -16)}L${P(30, 18)}ZM${P(-28, 26)}L${P(28, 26)}`
    : c === 'knave'
      ? `M${P(-32, 14)}Q${P(-26, -22)} ${P(4, -20)}T${P(30, 14)}ZM${P(-38, 18)}L${P(36, 18)}M${P(12, -18)}Q${P(30, -44)} ${P(44, -26)}Q${P(32, -24)} ${P(20, -10)}`
      : `M${P(-24, -28)}H${r1(x + 24 * k)}V${r1(y + 26 * k)}H${r1(x - 24 * k)}ZM${P(-16, -20)}H${r1(x + 16 * k)}V${r1(y + 18 * k)}H${r1(x - 16 * k)}Z`;
};
const playingCard = (c: Card, x: number, y: number, w: number, h: number, tilt = 0): SVGGElement =>
  g({ class: `advc-card-${c}`, transform: `rotate(${tilt} ${x + w / 2} ${y + h / 2})` }, path(`M${x + 12} ${y}h${w - 24}q12 0 12 12v${h - 24}q0 12 -12 12h${-w + 24}q-12 0 -12 -12v${-h + 24}q0 -12 12 -12Z`, PAPER, { stroke: INK, 'stroke-width': 4 }), line(cardSign(c, x + w / 2, y + h * 0.4, w / 130), c === 'king' ? '#a5402f' : c === 'knave' ? '#4f6a94' : INK, 5), line(`M${x + 24} ${y + h * 0.76}h${w - 48}M${x + 36} ${y + h * 0.84}h${w - 72}`, PAPER_D, 5), line(`M${x} ${y + h - 14}V${y + 12}q0 -12 12 -12h${w - 24}`, RIM, 3));
/** Two flags of equal height: a sail before the wind, a sail turned away from it. */
export const flags = (x: number, y: number, k = 1): SVGGElement =>
  g({}, line(seg(x, y, x, y + 200 * k) + seg(x + 150 * k, y, x + 150 * k, y + 200 * k), OAK_D, 7 * k), path(`M${x + 4} ${y + 8 * k}q${r1(50 * k)} ${r1(-14 * k)} ${r1(104 * k)} 0v${r1(80 * k)}q${r1(-54 * k)} ${r1(-14 * k)} ${r1(-104 * k)} 0Z`, '#cbb684', { stroke: INK, 'stroke-width': 3 }), path(`M${x + 154 * k} ${y + 8 * k}q${r1(50 * k)} ${r1(-14 * k)} ${r1(104 * k)} 0v${r1(80 * k)}q${r1(-54 * k)} ${r1(-14 * k)} ${r1(-104 * k)} 0Z`, '#b99a86', { stroke: INK, 'stroke-width': 3 }), line(`M${r1(x + 34 * k)} ${r1(y + 70 * k)}V${r1(y + 16 * k)}q${r1(40 * k)} ${r1(26 * k)} 0 ${r1(44 * k)}M${r1(x + 224 * k)} ${r1(y + 70 * k)}V${r1(y + 16 * k)}q${r1(-40 * k)} ${r1(26 * k)} 0 ${r1(44 * k)}`, INK, 4 * k));

export function ferryDeck(state: S_): SVGGElement {
  const s = CARD_SHAPES['ferry-deck'];
  const b = s['ball-poster'];
  const w = s.gangway;
  const d = s['saloon-door'];
  return g(
    { class: 'advc-ferry-deck' },
    defs(linear('advc-fd-air', [[0, '#16202e'], [1, '#5a6b78']]), radial('advc-fd-lamp', LIGHT), radial('advc-fd-vig', VIG)),
    rect(0, 0, 1600, 900, 'url(#advc-fd-air)'),
    path('M0 560q80 -14 160 0t160 0t160 0t160 0t160 0t160 0t160 0t160 0t160 0t160 0V900H0Z', '#1b2a3a'),
    ...range(5).map((i) => ellipse(120 + i * 340, 520 + (i % 2) * 60, 320, 44, '#c9d5da', { opacity: 0.18 })),
    // The deckhouse with its lit portholes, a funnel above.
    path('M560 0h110v110h-110Z', '#8a2f35', { stroke: INK, 'stroke-width': 5 }),
    path('M250 110H1180V740H250Z', '#d9d2c0', { stroke: INK, 'stroke-width': 6 }),
    path('M230 84H1200V122H230Z', '#4c4a48', { stroke: INK, 'stroke-width': 4 }),
    line(range(12).map((i) => seg(250, 170 + i * 48, 1180, 170 + i * 48)).join(''), '#a69c84', 2.5),
    path(ell(560, 200, 36, 36) + ell(850, 200, 36, 36) + ell(1144, 200, 26, 26), '#ffd58c', { stroke: BRASS, 'stroke-width': 9 }),
    ellipse(1005, 470, 320, 320, 'url(#advc-fd-lamp)'),
    // The poster: two flags of the same height.
    path(box(b.x, b.y, b.w, b.h), PAPER, { stroke: INK, 'stroke-width': 4 }),
    flags(b.x + 34, b.y + 26, 0.52),
    line(writing(b.x + 26, b.y + 164, 150, 5, 20, 261), '#5a5242', 3),
    line(`M${b.x} ${b.y + b.h}V${b.y}H${b.x + b.w}`, RIM, 3),
    door(d.x, d.y, d.w, d.h, '#7a4a35'),
    path(ell(d.x + 105, d.y + 130, 42, 42), '#ffd58c', { stroke: BRASS, 'stroke-width': 10 }),
    // The deck, the rail, the sailor with his rope.
    path('M0 740H1600V900H0Z', OAK),
    line(range(9).map((i) => seg(0, 752 + i * 18, 1600, 752 + i * 18)).join(''), OAK_D, 3),
    line('M0 600H250M0 660H250M40 600V740M140 600V740M1180 600H1290M1180 660H1290', '#f3f0e6', 9),
    person(s.sailor.x + 100, 786, 420, SAILOR, 'advc-sailor'),
    line(range(4).map((i) => ell(s.sailor.x + 190, 800 - i * 13, 52 - i * 5, 15)).join('') + `M${s.sailor.x + 150} 640q40 60 46 110`, '#c9a86a', 9),
    // The gangway to the shore, lamps beyond.
    path(ell(1420, 330, 9, 9) + ell(1500, 310, 9, 9) + ell(1560, 334, 9, 9) + ell(1340, 350, 7, 7), '#fff1c4'),
    path(`M${w.x} ${w.y + w.h}L${w.x + 190} ${w.y + 70}H${w.x + w.w}V${w.y + 150}L${w.x + 150} ${w.y + w.h}Z`, OAK_L, { stroke: INK, 'stroke-width': 5 }),
    line(range(6).map((i) => `M${w.x + 30 + i * 34} ${w.y + 324 - i * 46}l130 ${10 - i * 6}`).join(''), OAK_D, 7),
    line(`M${w.x} ${w.y + w.h - 90}L${w.x + 190} ${w.y - 20}H${w.x + w.w}M${w.x + 60} ${w.y + 270}v-96M${w.x + 150} ${w.y + 140}v-96`, '#c9a86a', 7),
    line(`M${w.x} ${w.y + w.h}L${w.x + 190} ${w.y + 70}H${w.x + w.w}`, RIM, 3),
    you(480, 896, 390, who(state)),
    vignette('advc-fd')
  );
}

export function ferrySaloon(state: S_): SVGGElement {
  const s = CARD_SHAPES['ferry-saloon'];
  const w = s.widow.x + 120;
  const b = s.barman.x + 105;
  const f = s.face;
  const m = flag(state, 'sigh-means');
  const sure = flag(state, 'sigh-sure') > 0;
  const sigh = flag(state, 'sighing') > 0;
  const playing = !got(state, 'invitation');
  const fx = f.x + 110;
  const fy = f.y + 104;
  return g(
    { class: 'advc-ferry-saloon', 'data-means': m === 0 ? 'none' : (CARDS[m - 1] as Card), 'data-sure': sure ? 1 : 0 },
    ...room('advc-fs', '#6e3f3a', '#3a2a22', 271, { foot: 700 }),
    // Portholes, a lamp that hangs askew, the bar.
    path([520, 760, 1000].map((x) => ell(x, 110, 48, 48)).join(''), '#26384c', { stroke: BRASS, 'stroke-width': 11 }),
    line('M830 0L812 70', INK, 6),
    ellipse(806, 260, 620, 420, 'url(#advc-fs-lamp)'),
    path('M738 120q14 -56 74 -54t70 62Z', LAMP, { stroke: INK, 'stroke-width': 4, transform: 'rotate(-5 810 100)' }),
    path(box(150, 130, 330, 14) + box(150, 214, 330, 14), OAK_D),
    path(range(11).map((i) => `M${164 + i * 28} 130v-34l5 -12v-14h7v14l5 12v34ZM${164 + i * 28} 214v-30l5 -14v-10h7v10l5 14v30Z`).join(''), '#7fa08a', { stroke: INK, 'stroke-width': 2 }),
    person(b, 720, 430, BARMAN, 'advc-barman'),
    path(`M${b + 40} 520h34l-5 46h-24Z`, '#dfeef0', { stroke: INK, 'stroke-width': 3 }),
    path(box(120, 600, 370, 34), OAK_L, { stroke: INK, 'stroke-width': 4 }),
    path(box(134, 634, 342, 180), OAK, { stroke: INK, 'stroke-width': 4 }),
    // The widow with the kingfisher on her hat.
    person(w, 720, 470, WIDOW, 'advc-widow'),
    path(`M${w - 74} 262q74 -30 148 0q-12 14 -74 14t-74 -14ZM${w - 42} 254q4 -44 42 -44t42 44Z`, '#1b1820', { stroke: INK, 'stroke-width': 3 }),
    path(`M${w + 2} 216q18 -32 44 -18l26 4l-24 10q-6 26 -46 20Z`, '#2f7f9a', { stroke: INK, 'stroke-width': 3 }),
    path(ell(w + 40, 206, 3, 3), INK),
    // What she believes a sigh to mean: a card in her thoughts, one tick or two.
    playing && m > 0
      ? g({ class: 'advc-belief' }, path(ell(w + 96, 300, 7, 6) + ell(w + 118, 276, 11, 9), PAPER, { stroke: INK, 'stroke-width': 3 }), path(ell(w + 196, 214, 78, 70), PAPER, { stroke: INK, 'stroke-width': 4 }), line(cardSign(CARDS[m - 1] as Card, w + 196, 200, 0.8), INK, 5), line(range(sure ? 2 : 1).map((i) => `M${w + 170 + i * 28} 252l8 9l14 -20`).join(''), '#a5402f', 6))
      : g({}),
    // The round table: her three cards face down, buttons, the invitation when she is sure.
    path(ell(800, 690, 520, 160), OAK, { stroke: INK, 'stroke-width': 5 }),
    path(ell(800, 676, 520, 156), '#3f6a4a', { stroke: OAK_D, 'stroke-width': 13 }),
    ...[0, 1, 2].map((i) => path(box(712 + i * 62, 540, 52, 66), '#8a2f35', { stroke: PAPER, 'stroke-width': 4 })),
    path(range(7).map((i) => ell(560 + (i % 4) * 24, 580 + Math.floor(i / 4) * 20 + (i % 2) * 5, 9, 7)).join(''), PAPER_D, { stroke: INK, 'stroke-width': 2.5 }),
    playing && sure ? g({ class: 'advc-stake' }, path(box(916, 548, 120, 72), '#f3f0e6', { stroke: BRASS, 'stroke-width': 5, transform: 'rotate(7 976 584)' }), flags(946, 562, 0.2)) : g({}),
    ...(playing ? CARDS.map((c, i) => { const r = s[`card-${c}`]; return playingCard(c, r.x + 22, r.y + 14, r.w - 44, r.h - 40, [-6, 0, 6][i]); }) : []),
    // Your face in a hand mirror: straight, or with a sigh.
    playing
      ? g(
          { class: 'advc-face', 'data-sigh': sigh ? 1 : 0 },
          path(box(fx - 13, fy + 84, 26, 60), BRASS_D, { stroke: INK, 'stroke-width': 3 }),
          path(ell(fx, fy, 94, 94), BRASS, { stroke: INK, 'stroke-width': 4 }),
          path(ell(fx, fy, 78, 78), '#a9bcc4', { stroke: INK, 'stroke-width': 3 }),
          path(ell(fx, fy + 6, 46, 54), '#c99f80', { stroke: INK, 'stroke-width': 3 }),
          line(sigh ? `M${fx - 28} ${fy - 8}l18 -9M${fx + 28} ${fy - 8}l-18 -9M${fx - 26} ${fy + 4}q8 7 16 0M${fx + 10} ${fy + 4}q8 7 16 0` : `M${fx - 28} ${fy - 14}h18M${fx + 10} ${fy - 14}h18`, INK, 4.5),
          sigh ? path(ell(fx, fy + 34, 8, 6), INK) : path(ell(fx - 18, fy, 4.5, 5.5) + ell(fx + 18, fy, 4.5, 5.5), INK),
          sigh ? line(`M${fx + 24} ${fy + 38}q22 -8 34 4t30 0`, PAPER, 6) : line(`M${fx - 16} ${fy + 34}h32`, INK, 4.5),
          line(`M${fx - 94} ${fy}A94 94 0 0 1 ${fx} ${fy - 94}`, RIM, 3.5)
        )
      : g({}),
    door(s['to-deck'].x, s['to-deck'].y, s['to-deck'].w, s['to-deck'].h, '#7a4a35'),
    path(ell(s['to-deck'].x + 90, s['to-deck'].y + 86, 32, 32), '#26384c', { stroke: BRASS, 'stroke-width': 8 }),
    playing ? g({}) : you(560, 898, 390, who(state)),
    vignette('advc-fs')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 10

export function embassySteps(state: S_): SVGGElement {
  const s = BALL_SHAPES['embassy-steps'];
  const open = flag(state, 'ball-open') > 0;
  const step = flag(state, 'porter-asks');
  const asks = open ? 'aside' : (['hand', 'own-shoes', 'question'] as const)[step] ?? 'hand';
  const px = open ? 560 : s['porter-again'].x + 110;
  const d = s['embassy-door'];
  const shoe = s['new-shoes'];
  return g(
    { class: 'advc-embassy-steps' },
    defs(linear('advc-es-air', [[0, '#141c2b'], [1, '#33445a']]), radial('advc-es-lamp', LIGHT), radial('advc-es-vig', VIG)),
    rect(0, 0, 1600, 900, 'url(#advc-es-air)'),
    path('M180 40H1420V780H180Z', '#cfcabb', { stroke: INK, 'stroke-width': 6 }),
    path('M160 24H1440V60H160Z', '#e6e2d6', { stroke: INK, 'stroke-width': 4 }),
    // Windows with people dancing behind them.
    ...[[600, 90], [1260, 90], [1260, 420]].map(([x, y], i) => g({}, path(box(x!, y!, 120, 150), '#ffcf86', { stroke: '#f3f0e6', 'stroke-width': 9 }), path(`M${x! + 26 + i * 8} ${y! + 150}q-4 -56 14 -60q-10 -20 8 -22q18 2 8 22q20 4 14 60ZM${x! + 66} ${y! + 150}q-10 -40 10 -56q-8 -20 8 -22q18 4 8 22q24 14 16 56Z`, '#8a5a4a'), line(`M${x! + 60} ${y!}v150`, '#f3f0e6', 6))),
    flags(s['two-flags'].x + 10, s['two-flags'].y + 24, 1),
    path(`M${s['two-flags'].x + 186} ${s['two-flags'].y + 220}q0 -36 22 -36t22 36ZM${s['two-flags'].x + 208} ${s['two-flags'].y + 176}m-11 0a11 11 0 1 0 22 0a11 11 0 1 0 -22 0`, '#5a5145', { stroke: INK, 'stroke-width': 2.5 }),
    path(`M${s['two-flags'].x + 140} ${s['two-flags'].y + 220}h150v16h-150ZM${s['two-flags'].x + 156} ${s['two-flags'].y + 236}h16v20h-16ZM${s['two-flags'].x + 258} ${s['two-flags'].y + 236}h16v20h-16Z`, '#a59f90', { stroke: INK, 'stroke-width': 3 }),
    // Two identical doors; only one is open.
    path(box(d.x - 330, d.y + 30, 200, 510), '#e6e2d6', { stroke: INK, 'stroke-width': 5 }),
    path(box(d.x - 306, d.y + 60, 72, 210) + box(d.x - 226, d.y + 60, 72, 210) + box(d.x - 306, d.y + 300, 72, 200) + box(d.x - 226, d.y + 300, 72, 200), 'none', { stroke: '#8f8a7c', 'stroke-width': 5 }),
    path(box(d.x + 40, d.y + 30, 220, 510), INK),
    path(box(d.x + 54, d.y + 44, 192, 496), '#ffcf86'),
    ellipse(d.x + 150, d.y + 280, 320, 360, 'url(#advc-es-lamp)'),
    path(`M${d.x + 40} ${d.y + 30}l-46 26v470l46 14Z`, '#e6e2d6', { stroke: INK, 'stroke-width': 4 }),
    line(`M${d.x + 40} ${d.y + 540}V${d.y + 30}h220`, RIM, 3.5),
    path(`M${d.x - 380} ${d.y + 540}H${d.x + 340}l30 46H${d.x - 410}ZM${d.x - 410} ${d.y + 586}H${d.x + 370}l30 50H${d.x - 440}Z`, '#a59f90', { stroke: INK, 'stroke-width': 4 }),
    path('M0 860H1600V900H0Z', '#3a4048'),
    // The porter: his hand, his eyes on his own shoes, his question; or one step aside.
    g(
      { class: 'advc-porter', 'data-asks': asks },
      person(px, 776, 430, PORTER, 'advc-porter-figure'),
      path([0, 1, 2, 3].map((i) => ell(px - 9, 490 + i * 42, 4.5, 4.5) + ell(px + 9, 490 + i * 42, 4.5, 4.5)).join(''), BRASS_L),
      path(`M${px - 58} 790q-4 -30 24 -30h24v30ZM${px + 58} 790q4 -30 -24 -30h-24v30Z`, INK, { stroke: '#59616f', 'stroke-width': 3 }),
      line(`M${px - 48} 770q8 -6 18 -5M${px + 30} 765q10 -1 18 5`, '#f3f0e6', 4),
      asks === 'hand' ? g({}, line(`M${px - 58} 562L${px - 116} 576`, PORTER.coat, 32), path(`M${px - 158} 570q22 -12 44 -4v22q-24 8 -44 -6Z`, '#f4f1ea', { stroke: INK, 'stroke-width': 3 })) : g({}),
      asks === 'own-shoes' ? line(`M${px - 4} 424L${px - 26} 736M${px - 40} 716l14 24l18 -20`, RIM, 5, { 'stroke-dasharray': '14 11' }) : g({}),
      asks === 'question' ? g({}, path(`M${px + 60} 330h96q16 0 16 16v64q0 16 -16 16h-66l-26 24v-24h-4q-16 0 -16 -16v-64q0 -16 16 -16Z`, PAPER, { stroke: INK, 'stroke-width': 3 }), path(`M${px + 74} 408v-26h22q6 14 34 18v8ZM${px + 104} 372v-22h20q6 12 28 16v6Z`, '#b3aea1', { stroke: INK, 'stroke-width': 3 })) : g({}),
      line(`M${px - 58} 790q-4 -30 24 -30`, RIM, 3)
    ),
    open ? g({ class: 'advc-squeak' }, line(`M${px + 76} ${shoe.y + 60}l24 -12M${px + 80} ${shoe.y + 78}h28`, RIM, 5)) : g({}),
    you(open ? 860 : 380, 898, 390, who(state)),
    vignette('advc-es')
  );
}

/** The house goes dark: everything under a blue-black veil, except what a candle reaches. */
const veil = (on: boolean, opacity = 0.74): SVGElement => (on ? rect(0, 0, 1600, 900, '#070b14', { opacity, class: 'advc-dark' }) : g({}));

export function cloakroom(state: S_): SVGGElement {
  const s = BALL_SHAPES.cloakroom;
  const dark = flag(state, 'dark');
  const now = who(state);
  const hooks = [['dancer', s['hook-dancer']], ['inspector', s['hook-inspector']], ['tuner', s['hook-tuner']]] as const;
  const p = s['house-plan'];
  const b = s['home-bed'];
  return g(
    { class: 'advc-cloakroom', 'data-dark': dark },
    ...room('advc-cl', '#5f5a50', '#4a3a2c', 281, { foot: 760 }),
    ellipse(700, 240, 760, 460, 'url(#advc-cl-lamp)'),
    // A long rail full of coats; three hooks with your own.
    path(box(270, 196, 860, 16), BRASS_D),
    path(range(9).map((i) => { const x = 280 + i * 94; return `M${x} 236q30 -22 60 0l16 ${230 + hash(i, 282) * 60}h-92Z`; }).join(''), '#3f4550', { stroke: INK, 'stroke-width': 3 }),
    ...hooks.map(([id, r]) => {
      const x = r.x + 85;
      const worn = now === id;
      return g(
        { class: `advc-hook-${id}`, 'data-worn': worn ? 1 : 0 },
        path(box(r.x + 8, r.y, r.w - 16, r.h), '#7a6a52', { stroke: INK, 'stroke-width': 4 }),
        path(ell(x, r.y + 26, 9, 9), BRASS, { stroke: BRASS_D, 'stroke-width': 3 }),
        worn
          ? g({})
          : id === 'dancer'
            ? g({}, path(`M${x - 22} ${r.y + 40}q22 -16 44 0l34 250q-56 22 -112 0Z`, '#5a2f45', { stroke: INK, 'stroke-width': 3.5 }), path(`M${x - 24} ${r.y + 38}l-10 -14q34 14 68 0l-10 14q-24 12 -48 0Z`, '#d9b04a', { stroke: INK, 'stroke-width': 3 }))
            : id === 'inspector'
              ? g({}, path(`M${x - 38} ${r.y + 96}q-4 -40 38 -42t38 42ZM${x - 38} ${r.y + 96}h54l14 12h-68Z`, '#26384f', { stroke: INK, 'stroke-width': 3.5 }), line(`M${x - 38} ${r.y + 88}h76`, BRASS_L, 4), line(`M${x} ${r.y + 170}l-22 96M${x} ${r.y + 170}l22 96M${x} ${r.y + 170}l-13 -40M${x} ${r.y + 170}l13 -40`, IRON_L, 11))
              : g({}, path(`M${x - 24} ${r.y + 40}q24 -16 48 0l22 176h-92Z`, '#46563f', { stroke: INK, 'stroke-width': 3.5 }), path(`M${x - 52} ${r.y + 292}v-28h22q4 12 28 16v12ZM${x + 4} ${r.y + 292}v-28h22q4 12 28 16v12Z`, '#b3aea1', { stroke: INK, 'stroke-width': 3 })),
        line(`M${r.x + 8} ${r.y + r.h}V${r.y}H${r.x + r.w - 8}`, RIM, 3)
      );
    }),
    // The boy asleep behind his counter; the plan with its arrows.
    path(ell(s['cloakroom-boy'].x + 90, 512, 44, 40), BOY.hair, { stroke: INK, 'stroke-width': 3 }),
    path(`M${s['cloakroom-boy'].x + 40} 516q-6 -50 50 -52t54 34l20 12h-124Z`, BOY.coat, { stroke: INK, 'stroke-width': 3 }),
    path(`M${s['cloakroom-boy'].x + 10} 560q70 -44 150 0v20h-150Z`, BOY.coat, { stroke: INK, 'stroke-width': 3 }),
    path(box(s['cloakroom-boy'].x - 10, 566, 190, 26), OAK_L, { stroke: INK, 'stroke-width': 4 }),
    path(box(s['cloakroom-boy'].x, 592, 170, 160), OAK, { stroke: INK, 'stroke-width': 4 }),
    line(`M${s['cloakroom-boy'].x + 120} 456l10 -8h-14l16 -14M${s['cloakroom-boy'].x + 142} 430l14 -10h-18l20 -18`, PAPER, 4),
    path(box(p.x + 6, p.y, p.w - 12, p.h), PAPER, { stroke: INK, 'stroke-width': 4 }),
    line(`M${p.x + 24} ${p.y + 80}h60v90h-60ZM${p.x + 84} ${p.y + 80}h58v90h-58M${p.x + 24} ${p.y + 24}h60v36h-60ZM${p.x + 100} ${p.y + 24}h42v36h-42Z`, INK, 4),
    line(`M${p.x + 66} ${p.y + 124}h36M${p.x + 74} ${p.y + 116}l-8 8l8 8M${p.x + 94} ${p.y + 116}l8 8l-8 8M${p.x + 54} ${p.y + 98}V${p.y + 44}M${p.x + 46} ${p.y + 90}l8 8l8 -8M${p.x + 46} ${p.y + 52}l8 -8l8 8`, '#a5402f', 4.5),
    line(`M${p.x + 6} ${p.y + p.h}V${p.y}H${p.x + p.w - 6}`, RIM, 3),
    // Three doors: a lightning flash, a palm leaf, a note; and the way out.
    ...([['to-gallery', '#6e5c46', 0], ['to-garden', '#5f7a62', 1], ['to-ballroom', '#8a4a42', 2]] as const).map(([id, wood, i]) => { const r = s[id]; const x = r.x + r.w / 2; return g({}, door(r.x, r.y, r.w, r.h, wood, true), i === 0 ? path(`M${x + 8} ${r.y + 70}l-26 56h20l-10 48l30 -62h-20l16 -42Z`, '#d9b04a', { stroke: INK, 'stroke-width': 3 }) : i === 1 ? line(`M${x} ${r.y + 170}q4 -50 0 -90M${x} ${r.y + 84}q-22 -18 -30 14M${x} ${r.y + 84}q22 -18 30 14M${x} ${r.y + 110}q-20 -12 -28 16M${x} ${r.y + 110}q20 -12 28 16`, '#3f6a4a', 7) : line(`M${x - 10} ${r.y + 150}v-60l30 -8v60${ell(x - 18, r.y + 152, 9, 7)}${ell(x + 12, r.y + 144, 9, 7)}`, INK, 5)); }),
    door(s['to-steps'].x, s['to-steps'].y, s['to-steps'].w, s['to-steps'].h, '#7a6a52'),
    // The narrow bed.
    path(box(b.x, b.y + 60, b.w, 60) + box(b.x, b.y, 18, 180) + box(b.x + b.w - 18, b.y + 40, 18, 140), OAK_D, { stroke: INK, 'stroke-width': 3 }),
    path(`M${b.x + 20} ${b.y + 62}q110 -34 222 0v44h-222Z`, '#4f6a94', { stroke: INK, 'stroke-width': 3.5 }),
    path(`M${b.x + 22} ${b.y + 60}q30 -34 72 -4v14h-72Z`, '#f3f0e6', { stroke: INK, 'stroke-width': 3 }),
    line(`M${b.x} ${b.y + 180}V${b.y}h18`, RIM, 3),
    veil(dark > 0, 0.6),
    // How long the dark still lasts: one stroke for each door.
    dark > 1 ? g({ class: 'advc-doors-dark' }, line(range(dark - 1).map((i) => seg(1176 + i * 30, 178, 1176 + i * 30, 208)).join(''), '#ffd98a', 9)) : g({}),
    you(560, 898, 390, now),
    vignette('advc-cl')
  );
}

export function gallery(state: S_): SVGGElement {
  const s = BALL_SHAPES.gallery;
  const dark = flag(state, 'dark') > 0;
  const b = s.switchboard;
  const r = s.balustrade;
  return g(
    { class: 'advc-gallery', 'data-dark': dark ? 1 : 0 },
    ...room('advc-ga', '#6d5a66', '#4a3a2c', 291, { foot: 750 }),
    // Below: the ballroom, chandelier, dancers.
    path(box(620, 60, 620, 440), '#c99f62', { stroke: OAK_D, 'stroke-width': 12 }),
    ellipse(930, 170, 420, 260, 'url(#advc-ga-lamp)'),
    line('M930 66V130M830 160Q930 220 1030 160M860 150Q930 190 1000 150', BRASS, 7),
    path(range(6).map((i) => ell(840 + i * 36, 152 + Math.abs(2.5 - i) * -6 + 14, 8, 11)).join(''), '#fff1c4', { stroke: BRASS_D, 'stroke-width': 2 }),
    path(range(9).map((i) => { const x = 660 + i * 66; const y = 470 - (i % 3) * 26; return `M${x - 20} ${y}q-4 -66 14 -78q-12 -26 8 -28q22 2 10 28q22 12 14 78Z`; }).join(''), '#5a2f45', { stroke: INK, 'stroke-width': 2.5 }),
    path(range(8).map((i) => { const x = 694 + i * 66; const y = 474 - ((i + 1) % 3) * 24; return `M${x - 14} ${y}v-70q-8 -26 10 -30q18 4 12 30v70Z`; }).join(''), '#23252e', { stroke: INK, 'stroke-width': 2.5 }),
    dark ? rect(626, 66, 608, 428, '#070b14', { opacity: 0.86, class: 'advc-dark' }) : g({}),
    dark ? g({}, ellipse(1190, 420, 70, 70, 'url(#advc-ga-lamp)'), path('M1184 440v-22h12v22ZM1190 412q-8 -8 0 -18q8 10 0 18Z', '#ffd98a')) : g({}),
    // The balustrade in front of it.
    path(box(r.x - 20, r.y + 10, r.w + 40, 30) + box(r.x - 20, r.y + 230, r.w + 40, 30), '#d9b04a', { stroke: INK, 'stroke-width': 4 }),
    path(range(11).map((i) => { const x = r.x + 14 + i * 52; return `M${x} ${r.y + 40}q-16 60 0 95t0 95h18q16 -60 0 -95t0 -95Z`; }).join(''), '#cbbdb0', { stroke: INK, 'stroke-width': 3 }),
    line(`M${r.x - 20} ${r.y + 10}H${r.x + r.w + 20}`, RIM, 3.5),
    // The switchboard with its one lever, up or down.
    path(box(b.x, b.y, b.w, b.h), '#20242c', { stroke: BRASS, 'stroke-width': 8 }),
    path(range(6).map((i) => ell(b.x + 50 + (i % 3) * 66, b.y + 54 + Math.floor(i / 3) * 54, 16, 16)).join(''), dark ? '#3a3f4a' : '#ffd58c', { stroke: BRASS_D, 'stroke-width': 4 }),
    path(box(b.x + 96, b.y + 160, 40, 150), IRON, { stroke: INK, 'stroke-width': 4 }),
    g({ class: 'advc-lever', 'data-down': dark ? 1 : 0 }, line(dark ? `M${b.x + 116} ${b.y + 236}L${b.x + 170} ${b.y + 312}` : `M${b.x + 116} ${b.y + 236}L${b.x + 170} ${b.y + 160}`, IRON_L, 17), path(dark ? ell(b.x + 176, b.y + 318, 19, 19) : ell(b.x + 176, b.y + 152, 19, 19), '#a5402f', { stroke: INK, 'stroke-width': 4 })),
    path(`M${b.x + 40} ${b.y + 180}l-14 40h14l-6 40l24 -50h-14l10 -30Z`, '#d9b04a', { stroke: INK, 'stroke-width': 3 }),
    line(`M${b.x} ${b.y + b.h}V${b.y}H${b.x + b.w}`, RIM, 3),
    door(s['out-gallery'].x, s['out-gallery'].y, s['out-gallery'].w, s['out-gallery'].h, '#6e5c46'),
    veil(dark, 0.45),
    you(260, 898, 390, who(state)),
    vignette('advc-ga')
  );
}

const candle = (x: number, y: number, id: string): SVGGElement =>
  g({ class: 'advc-candle' }, ellipse(x, y - 30, 330, 300, `url(#${id}-lamp)`), path(box(x - 8, y - 46, 16, 46), PAPER, { stroke: INK, 'stroke-width': 2.5 }), path(`M${x} ${y - 50}q-14 -14 0 -34q14 20 0 34Z`, '#ff9f4a', { stroke: '#ffe0a3', 'stroke-width': 3 }), path(ell(x, y + 2, 24, 7), BRASS, { stroke: INK, 'stroke-width': 2.5 }));

export function winterGarden(state: S_): SVGGElement {
  const s = BALL_SHAPES['winter-garden'];
  const dark = flag(state, 'dark') > 0;
  const w = s['glass-wall'];
  const p = s['palm-tree'];
  const lx = s['garden-lady'].x + 110;
  const palm = (x: number, y: number, k: number): SVGGElement =>
    g({}, path(`M${x - 40 * k} ${y}l8 ${90 * k}h${64 * k}l8 ${-90 * k}Z`, '#8a4f36', { stroke: INK, 'stroke-width': 3.5 }), line(`M${x} ${y}q${r1(-10 * k)} ${r1(-110 * k)} 0 ${r1(-210 * k)}`, '#7a5a3c', 17 * k), line(range(7).map((i) => { const a = -Math.PI * (0.06 + i * 0.147); return `M${x} ${r1(y - 210 * k)}Q${r1(x + Math.cos(a) * 60 * k)} ${r1(y - 210 * k + Math.sin(a) * 130 * k)} ${r1(x + Math.cos(a) * 130 * k)} ${r1(y - 210 * k + Math.sin(a) * 60 * k + 30 * k)}`; }).join(''), '#4f7a55', 13 * k));
  return g(
    { class: 'advc-winter-garden', 'data-dark': dark ? 1 : 0 },
    defs(linear('advc-wg-air', [[0, '#2a3f4a'], [1, '#6f8f86']]), linear('advc-wg-floor', [[0, '#8b8578'], [1, '#33302c']]), radial('advc-wg-lamp', LIGHT), radial('advc-wg-vig', VIG)),
    rect(0, 0, 1600, 900, 'url(#advc-wg-air)'),
    line(range(9).map((i) => `M${i * 200} 0Q${i * 200 + 60} 120 ${i * 200} 300`).join('') + 'M0 120H1600M0 300H1600', '#cfe0dc', 6, { opacity: 0.5 }),
    rect(0, 740, 1600, 160, 'url(#advc-wg-floor)'),
    line(range(4).map((i) => seg(0, 760 + i * i * 12 + i * 18, 1600, 760 + i * i * 12 + i * 18)).join('') + range(13).map((i) => seg(800 + (i - 6) * 130, 740, 800 + (i - 6) * 210, 900)).join(''), INK, 2.5, { opacity: 0.4 }),
    // The glass wall with the ballroom behind it: the consul can look in, unless it is dark.
    path(box(w.x, w.y, w.w, w.h), '#d9b27a', { stroke: OAK_D, 'stroke-width': 12 }),
    path(range(5).map((i) => { const x = w.x + 50 + i * 70; return `M${x - 20} ${w.y + w.h - 8}q-4 -110 14 -130q-12 -34 10 -36q24 2 12 36q22 20 14 130Z`; }).join(''), '#7a4a55', { stroke: INK, 'stroke-width': 2.5 }),
    g({ class: 'advc-watching' }, person(w.x + 290, w.y + 560, 330, DANCING_CONSUL, 'advc-consul-behind'), moustache(w.x + 290, w.y + 290)),
    dark ? rect(w.x + 6, w.y + 6, w.w - 12, w.h + 80, '#070b14', { opacity: 0.92, class: 'advc-dark' }) : g({}),
    path(box(w.x - 10, w.y + w.h, w.w + 20, 150), '#6d665a', { stroke: INK, 'stroke-width': 4 }),
    line(range(4).map((i) => seg(w.x + 76 + i * 76, w.y, w.x + 76 + i * 76, w.y + w.h)).join('') + seg(w.x, w.y + 240, w.x + w.w, w.y + 240), OAK_D, 7),
    line(`M${w.x} ${w.y + w.h}V${w.y}H${w.x + w.w}M${w.x + 30} ${w.y + 60}l50 -44M${w.x + 30} ${w.y + 100}l90 -80`, RIM, 3),
    palm(p.x + 130, p.y + 520, 1.25),
    palm(p.x - 40, p.y + 560, 0.8),
    palm(p.x + 270, p.y + 580, 0.62),
    veil(dark),
    candle(lx + 140, 620, 'advc-wg'),
    person(lx, 780, 430, LADY, 'advc-lady-figure'),
    path(ell(lx - 64, 626, 17, 18) + ell(lx + 64, 626, 17, 18), LADY.trim, { stroke: INK, 'stroke-width': 3 }),
    table(lx + 60, 650, 170, 130, IRON_L),
    door(s['out-garden'].x, s['out-garden'].y, s['out-garden'].w, s['out-garden'].h, '#5f7a62', true),
    dark ? rect(1360, 210, 240, 590, '#070b14', { opacity: 0.6 }) : g({}),
    you(450, 898, 380, who(state)),
    vignette('advc-wg')
  );
}

export function ballroom(state: S_): SVGGElement {
  const s = BALL_SHAPES.ballroom;
  const dark = flag(state, 'dark') > 0;
  const c = s['ball-consul'].x + 105;
  const m = s.bandmaster.x + 100;
  const p = s['ball-piano'];
  return g(
    { class: 'advc-ballroom', 'data-dark': dark ? 1 : 0 },
    defs(linear('advc-br-wall', [[0, '#7a5a4a'], [1, '#b98f62']]), linear('advc-br-floor', [[0, '#c9a06a'], [1, '#5c4030']]), radial('advc-br-lamp', LIGHT), radial('advc-br-vig', VIG)),
    rect(0, 0, 1600, 740, 'url(#advc-br-wall)'),
    // Tall mirrors between gilded pilasters; the gallery above.
    ...[330, 700, 1080].map((x) => g({}, path(`M${x} 700V230q90 -90 180 0V700Z`, '#d9e4e6', { stroke: '#d9b04a', 'stroke-width': 12, opacity: 0.8 }), line(`M${x + 30} 330l70 -80M${x + 30} 400l110 -126`, '#f3f0e6', 6, { opacity: 0.6 }))),
    path(box(0, 110, 1600, 24), '#d9b04a', { stroke: INK, 'stroke-width': 3 }),
    line(range(33).map((i) => seg(i * 50, 50, i * 50, 110)).join('') + 'M0 50H1600', '#d9b04a', 6),
    ellipse(800, 280, 760, 430, 'url(#advc-br-lamp)'),
    line('M800 0V150M640 190Q800 290 960 190M700 180Q800 240 900 180', BRASS, 9),
    path(range(8).map((i) => ell(654 + i * 42, 186 + Math.abs(3.5 - i) * -9 + 26, 10, 14)).join(''), '#fff1c4', { stroke: BRASS_D, 'stroke-width': 2 }),
    path('M0 740H1600V900H0Z', 'url(#advc-br-floor)'),
    line(range(12).map((i) => `M${i * 150 - 60} 900L${i * 150 + 40} 740M${i * 150 + 100} 900L${i * 150 - 10} 740`).join(''), OAK_D, 3, { opacity: 0.6 }),
    // Dancers on both sides, a strip of parquet in between.
    path([610, 690, 1130, 1220].map((x, i) => `M${x - 30} ${760 - (i % 2) * 20}q-6 -130 16 -156q-16 -36 12 -40q30 4 16 40q30 26 20 156Z`).join(''), '#5a2f45', { stroke: INK, 'stroke-width': 3 }),
    path([650, 735, 1172, 1264].map((x, i) => `M${x - 22} ${764 - (i % 2) * 20}v-140q-10 -36 16 -44q26 8 18 44v140Z`).join(''), '#23252e', { stroke: INK, 'stroke-width': 3 }),
    // The band under its master.
    person(m, 726, 380, BANDMASTER, 'advc-bandmaster'),
    line(`M${m + 50} 590L${m + 150} 470`, PAPER, 6),
    path(box(m - 70, 640, 140, 14) + `M${m - 60} 640l10 -60h100l10 60Z`, OAK_L, { stroke: INK, 'stroke-width': 3.5 }),
    // The grand piano nobody plays, forty glasses on its lid.
    path(`M${p.x} ${p.y + 110}Q${p.x + 16} ${p.y + 16} ${p.x + 140} ${p.y + 12}Q${p.x + 250} ${p.y + 6} ${p.x + p.w} ${p.y + 110}Z`, '#14161c', { stroke: INK, 'stroke-width': 4 }),
    path(box(p.x - 8, p.y + 110, p.w + 8, 58), '#1d2028', { stroke: INK, 'stroke-width': 4 }),
    path(`M${p.x + 20} ${p.y + 168}h24l-6 150h-14ZM${p.x + p.w - 44} ${p.y + 168}h24l-6 150h-14Z`, '#14161c'),
    path(range(9).map((i) => `M${p.x + 40 + i * 26} ${p.y + 70 - (i % 3) * 14}h16l-4 26h-8Z`).join(''), '#dfeef0', { stroke: '#5f7f88', 'stroke-width': 2 }),
    line(`M${p.x} ${p.y + 110}Q${p.x + 16} ${p.y + 16} ${p.x + 140} ${p.y + 12}`, RIM, 3),
    // The consul with writing on both cuffs.
    g({ class: 'advc-consul' }, person(c, 790, 440, DANCING_CONSUL, 'advc-consul-figure'), moustache(c, 430), path(box(c - 84, 600, 34, 26) + box(c + 50, 600, 34, 26), '#f4f1ea', { stroke: INK, 'stroke-width': 2.5 }), line(writing(c - 80, 608, 26, 2, 9, 301) + writing(c + 54, 608, 26, 2, 9, 302), INK, 1.8)),
    door(s['out-ballroom'].x, s['out-ballroom'].y, s['out-ballroom'].w, s['out-ballroom'].h, '#8a4a42'),
    veil(dark, 0.84),
    dark ? line(`M${c - 54} 452q-14 -8 -14 -20M${c - 70} 462q-24 -12 -24 -34M${c - 86} 472q-34 -16 -34 -48`, PAPER, 5, { opacity: 0.6, class: 'advc-whisper' }) : g({}),
    // Nobody sees you here in the dark: only an outline is left.
    dark ? g({ opacity: 0.4 }, you(480, 898, 390, who(state))) : you(480, 898, 390, who(state)),
    vignette('advc-br')
  );
}
