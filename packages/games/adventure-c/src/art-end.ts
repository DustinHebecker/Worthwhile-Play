import {
  BRASS, BRASS_D, BRASS_L, DIRECTOR, INK, IRON, IRON_L, LADY, LAMP, LIGHT, MESSENGER, OAK, OAK_D, OAK_L, PAPER, PAPER_D, PORTER, READER, REGISTRAR, RIM, VIG,
  box, defs, door, ell, ellipse, flag, g, got, hangLamp, hash, knows, line, linear, path, person, r1, radial, range, rect, room, seg, vignette, who, writing, you,
  type Person, type S_
} from './art-kit';
import { DANCING_CONSUL, flags } from './art-ball';
import { moustache } from './art-spa';
import { NIGHT_SHAPES, SHEETS, TURNS } from './night';
import { HALVES, PAPERS_ON_TABLE, TABLE_SHAPES } from './table';
import { ANSWERS, QUESTIONS, WATCH_SHAPES, type Answer } from './watch';

/**
 * Pictures of chapters 11 to 13. State shows by shape: the lines filled in on the form and the answers already given; the
 * cat on the pile or on the stove; the card with five windows, turned as you have turned it, over one of three letters;
 * the registrar's hands; what lies face down on the round table, and the lamps going up on the water behind it.
 */

const COMMISSIONER: Person = { coat: '#3a4654', trim: '#5d6b7c', hair: '#6b4a34', hat: 'cap' };
const OFF_DUTY: Person = { coat: '#6f7f74', trim: PAPER, hair: '#6b4a34' };
const GREEN_HAT: Person = { coat: '#6a5a4a', trim: '#3f7d5c', hair: '#8a5a34', hat: 'cap' };
const BANDMASTER: Person = { coat: '#23252e', trim: '#f3f0e6', hair: '#8b8378' };

/** The messenger without his cap. */
const BAREHEADED: Person = { coat: MESSENGER.coat, trim: MESSENGER.trim, hair: MESSENGER.hair, cape: '#5d6b7c' };

const anchor = (x: number, y: number, k: number): string =>
  ell(x, y - 26 * k, 7 * k, 7 * k) + `M${r1(x)} ${r1(y - 19 * k)}V${r1(y + 26 * k)}M${r1(x - 17 * k)} ${r1(y - 8 * k)}H${r1(x + 17 * k)}M${r1(x - 26 * k)} ${r1(y + 8 * k)}Q${r1(x - 20 * k)} ${r1(y + 28 * k)} ${x} ${r1(y + 28 * k)}T${r1(x + 26 * k)} ${r1(y + 8 * k)}`;
const bicycle = (x: number, y: number, k: number): string =>
  ell(x - 34 * k, y, 24 * k, 24 * k) + ell(x + 34 * k, y, 24 * k, 24 * k) + `M${r1(x - 34 * k)} ${y}L${r1(x - 14 * k)} ${r1(y - 34 * k)}H${r1(x + 24 * k)}L${r1(x + 34 * k)} ${y}M${r1(x - 14 * k)} ${r1(y - 34 * k)}L${x} ${y}L${r1(x + 24 * k)} ${r1(y - 34 * k)}M${r1(x - 34 * k)} ${y}H${x}M${r1(x - 24 * k)} ${r1(y - 42 * k)}h${r1(18 * k)}M${r1(x + 24 * k)} ${r1(y - 34 * k)}l${r1(-4 * k)} ${r1(-14 * k)}h${r1(16 * k)}`;
/** Two sheets of a newspaper held up in front of somebody. */
const newspaper = (x: number, y: number, seed: number): SVGGElement =>
  g({}, path(`M${x - 82} ${y}L${x} ${y + 14}L${x + 82} ${y}V${y + 128}L${x} ${y + 142}L${x - 82} ${y + 128}Z`, '#ded6c2', { stroke: INK, 'stroke-width': 3 }), line(writing(x - 72, y + 34, 58, 6, 15, seed) + writing(x + 14, y + 34, 58, 6, 15, seed + 1) + seg(x, y + 14, x, y + 142), '#5a5242', 2.5));

// ---------------------------------------------------------------------------------------------------------
// Chapter 11

export function watchBench(state: S_): SVGGElement {
  const s = WATCH_SHAPES['watch-bench'];
  const f = s['form-board'];
  const w = { x: s['wanted-poster'].x + 15, y: s['wanted-poster'].y, w: 160, h: 220 };
  const a = s['bench-reader'].x + 95;
  const b = s['bench-other'].x + 95;
  return g(
    { class: 'advc-watch-bench' },
    ...room('advc-wb', '#5b6b74', '#4c3d2f', 311, { foot: 760 }),
    hangLamp('advc-wb', 480, 120, 620, 440),
    // A clock that is ahead of itself, a lifebuoy.
    path(ell(260, 190, 62, 62), PAPER, { stroke: BRASS_D, 'stroke-width': 11 }),
    line(seg(260, 190, 260, 148) + seg(260, 190, 286, 206) + range(12).map((i) => { const t = (i * Math.PI) / 6; return seg(260 + Math.sin(t) * 46, 190 - Math.cos(t) * 46, 260 + Math.sin(t) * 52, 190 - Math.cos(t) * 52); }).join(''), INK, 5),
    path(ell(60, 250, 50, 50), 'none', { stroke: '#d9d2c0', 'stroke-width': 24 }),
    path(ell(60, 250, 50, 50), 'none', { stroke: '#a5402f', 'stroke-width': 24, 'stroke-dasharray': '39 40' }),
    // The form behind glass: five numbered lines.
    path(box(f.x, f.y, f.w, f.h), PAPER, { stroke: OAK_D, 'stroke-width': 11 }),
    line(anchor(f.x + 115, f.y + 44, 0.9), INK, 4),
    line(QUESTIONS.map((_, i) => { const y = f.y + 100 + i * 36; return range(i + 1).map((n) => seg(f.x + 22 + n * 7, y - 9, f.x + 22 + n * 7, y + 7)).join('') + seg(f.x + 66, y + 7, f.x + 206, y + 7); }).join(''), INK, 3.5),
    line(`M${f.x + 24} ${f.y + 64}L${f.x + 90} ${f.y + 16}M${f.x + 24} ${f.y + 96}L${f.x + 136} ${f.y + 16}`, '#ffffff', 6, { opacity: 0.4 }),
    line(`M${f.x} ${f.y + f.h}V${f.y}H${f.x + f.w}`, RIM, 3),
    // Wanted: an empty frame, and strokes for everybody who has seen Nobody.
    path(box(w.x, w.y, w.w, w.h), PAPER_D, { stroke: INK, 'stroke-width': 4 }),
    path(box(w.x + 34, w.y + 44, 92, 104), PAPER, { stroke: INK, 'stroke-width': 5 }),
    path(box(w.x + 26, w.y + 14, 108, 14), INK),
    line(range(18).map((i) => seg(w.x + 26 + i * 6.4, w.y + 168 + Math.floor(i / 9) * 4, w.x + 26 + i * 6.4, w.y + 182 + Math.floor(i / 9) * 4)).join('') + seg(w.x + 24, w.y + 200, w.x + 134, w.y + 200), INK, 2.5),
    line(`M${w.x} ${w.y + w.h}V${w.y}H${w.x + w.w}`, RIM, 3),
    // The bench with two people who read the same page.
    path(box(130, 520, 500, 26) + box(150, 440, 460, 24), OAK_L, { stroke: INK, 'stroke-width': 4 }),
    path(box(150, 546, 24, 200) + box(586, 546, 24, 200), OAK_D),
    person(a, 768, 390, READER, 'advc-reader'),
    path(`M${a - 40} 770h34v-16h-24Z`, '#a9cad8', { stroke: INK, 'stroke-width': 2.5 }),
    newspaper(a, 474, 312),
    person(b, 768, 390, GREEN_HAT, 'advc-other-reader'),
    newspaper(b, 474, 314),
    path(`M${b + 40} 402l34 -18l5 8l-34 18Z`, '#d9b04a', { stroke: INK, 'stroke-width': 2 }),
    // The commissioner's door, ajar; the way out with a round window.
    door(s['question-door'].x, s['question-door'].y, s['question-door'].w, s['question-door'].h, '#7a6a52', true),
    path(box(s['question-door'].x - 14, s['question-door'].y + 10, 20, s['question-door'].h - 10), '#ffcf86'),
    door(s['watch-exit'].x, s['watch-exit'].y, s['watch-exit'].w, s['watch-exit'].h, '#4b5b66'),
    path(ell(s['watch-exit'].x + 110, s['watch-exit'].y + 130, 46, 46), '#1f2c3c', { stroke: BRASS, 'stroke-width': 10 }),
    you(790, 898, 390, who(state)),
    vignette('advc-wb')
  );
}

/** What each answer is on the table. */
const THINGS: Readonly<Record<Answer, (x: number, y: number) => SVGElement[]>> = {
  paper: (x, y) => [path(box(x - 66, y - 46, 132, 92), PAPER, { stroke: INK, 'stroke-width': 4 }), line(`M${x - 24} ${y - 28}q-22 6 -20 24t26 18q-14 -8 -12 -22t6 -20Z` + anchor(x + 32, y - 8, -0.8), '#4f6a94', 4), line(writing(x - 50, y + 32, 100, 1, 12, 321), '#5a5242', 3)],
  invited: (x, y) => [path(box(x - 66, y - 44, 132, 88), '#f3f0e6', { stroke: BRASS, 'stroke-width': 5 }), flags(x - 38, y - 26, 0.3)],
  dark: (x, y) => [path(ell(x, y + 44, 56, 14), BRASS, { stroke: INK, 'stroke-width': 3.5 }), path(`M${x - 17} ${y + 42}V${y - 8}q8 -10 18 -2t16 -4V${y + 42}Z`, PAPER, { stroke: INK, 'stroke-width': 3.5 }), line(`M${x} ${y - 10}q-2 -14 5 -20M${x + 6} ${y - 40}q-12 -14 2 -28`, INK, 4)],
  line: (x, y) => [path(`M${x - 58} ${y + 20}L${x - 62} ${y - 22}Q${x} ${y - 52} ${x + 62} ${y - 22}L${x + 58} ${y + 20}Q${x} ${y + 40} ${x - 58} ${y + 20}Z`, '#26384f', { stroke: INK, 'stroke-width': 4 }), line(`M${x - 58} ${y + 8}Q${x} ${y + 28} ${x + 58} ${y + 8}`, BRASS_L, 6), path(`M${x - 48} ${y + 26}Q${x} ${y + 62} ${x + 48} ${y + 26}Q${x} ${y + 42} ${x - 48} ${y + 26}Z`, INK)],
  nobody: (x, y) => [path(`M${x - 70} ${y + 36}L${x - 60} ${y - 32}H${x + 60}L${x + 70} ${y + 36}Z`, BRASS, { stroke: INK, 'stroke-width': 4 }), path(`M${x - 54} ${y + 22}L${x - 47} ${y - 18}H${x + 47}L${x + 54} ${y + 22}Z`, PAPER, { stroke: BRASS_D, 'stroke-width': 3 })]
};

export function questionRoom(state: S_): SVGGElement {
  const s = WATCH_SHAPES['question-room'];
  const n = flag(state, 'form-line');
  const full = n >= QUESTIONS.length;
  const c = s.commissioner.x + 110;
  const r = { x: s.record.x, y: s.record.y + 65 };
  return g(
    { class: 'advc-question-room', 'data-line': n },
    ...room('advc-qr', '#4f5b63', '#443629', 331, { foot: 740 }),
    // A window on the harbour, a map of the strait, coal.
    path(box(110, 130, 290, 240), OAK_D),
    path(box(126, 146, 258, 208), '#1c2a3a'),
    path(ell(180, 300, 5, 5) + ell(260, 280, 5, 5) + ell(330, 306, 5, 5), '#ffd98a'),
    line('M255 146V354M126 250H384', OAK_D, 9),
    path(`M150 330q30 -10 60 0t60 0t60 0v18H150Z`, '#2c4055'),
    path(box(980, 130, 250, 180), '#a9bcc4', { stroke: OAK_D, 'stroke-width': 9 }),
    path('M990 140h110q-20 60 -60 80t-50 60ZM1220 300h-120q20 -60 60 -70t60 -60Z', '#cbb684', { stroke: INK, 'stroke-width': 2.5 }),
    hangLamp('advc-qr', c, 110, 620, 470),
    // The commissioner in the coat that is too large, or without it.
    person(c, 700, full ? 380 : 400, full ? OFF_DUTY : COMMISSIONER, 'advc-commissioner'),
    full
      ? g({ class: 'advc-coat-off' }, path('M1262 330q26 -18 52 0l24 230h-100Z', COMMISSIONER.coat, { stroke: INK, 'stroke-width': 4 }), line('M1288 290v36', BRASS, 8))
      : g({ class: 'advc-collar' }, path(`M${c - 74} 470Q${c - 84} 396 ${c - 44} 380L${c} 420L${c + 44} 380Q${c + 84} 396 ${c + 74} 470Q${c} 500 ${c - 74} 470Z`, '#465463', { stroke: INK, 'stroke-width': 4 }), line(`M${c} 420V486`, INK, 4)),
    // The table; the form with the lines filled in so far.
    path('M150 560H1300L1340 800H110Z', OAK_L, { stroke: INK, 'stroke-width': 5 }),
    path(box(110, 800, 1230, 40), OAK, { stroke: INK, 'stroke-width': 4 }),
    path(box(180, 840, 40, 60) + box(1230, 840, 40, 60), OAK_D),
    g(
      { class: 'advc-record', 'data-line': n },
      path(`M${r.x + 10} ${r.y + 40}H${r.x + 180}L${r.x + 190} ${r.y + 120}H${r.x}Z`, PAPER, { stroke: INK, 'stroke-width': 3.5 }),
      line(QUESTIONS.map((_, i) => seg(r.x + 18, r.y + 54 + i * 13, r.x + 172, r.y + 54 + i * 13)).join(''), PAPER_D, 2.5),
      n > 0 ? line(range(n).map((i) => writing(r.x + 26, r.y + 50 + i * 13, 120, 1, 12, 340 + i)).join(''), INK, 3.5) : g({}),
      line(`M${r.x} ${r.y + 120}L${r.x + 10} ${r.y + 40}H${r.x + 180}`, RIM, 2.5)
    ),
    path(ell(930, 540, 22, 9) + `M908 540v22q22 12 44 0v-22Z`, INK, { stroke: IRON_L, 'stroke-width': 3 }),
    full ? path('M560 520h46l-6 40h-34ZM606 526q18 4 -4 22', PAPER, { stroke: INK, 'stroke-width': 3.5 }) : g({}),
    ...(full
      ? []
      : ANSWERS.map((a) => {
          const q = s[`say-${a}`];
          const said = flag(state, `said-${a}`) > 0;
          const x = q.x + q.w / 2;
          const y = q.y + 92;
          return g(
            { class: `advc-say-${a}`, 'data-said': said ? 1 : 0 },
            ellipse(x, y + 54, 78, 10, INK, { opacity: 0.35 }),
            g(said ? { opacity: 0.45 } : {}, ...THINGS[a](x, y)),
            said ? line(`M${x + 40} ${y + 40}l14 16l26 -40`, '#ffd98a', 8) : line(`M${x - 74} ${y + 50}V${y - 54}H${x + 40}`, RIM, 3)
          );
        })),
    door(s['to-bench'].x, s['to-bench'].y, s['to-bench'].w, s['to-bench'].h, '#7a6a52', true),
    vignette('advc-qr')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 12

const cat = (x: number, y: number): SVGGElement =>
  g({}, path(`M${x} ${y}Q${x + 2} ${y - 48} ${x + 62} ${y - 46}T${x + 132} ${y}Z`, '#4a4038', { stroke: INK, 'stroke-width': 3 }), path(`M${x} ${y - 4}Q${x - 10} ${y - 30} ${x} ${y - 46}l12 12h16l12 -12Q${x + 48} ${y - 26} ${x + 36} ${y - 4}Z`, '#5b4f45', { stroke: INK, 'stroke-width': 3 }), line(`M${x + 6} ${y - 20}q5 5 10 0M${x + 22} ${y - 20}q5 5 10 0M${x + 128} ${y - 2}q20 -4 14 -24`, INK, 4));
/** What one of the three old letters is about: a bowl, a spoon under a lamp, a bicycle. */
const letterSign = (sheet: (typeof SHEETS)[number], x: number, y: number): string =>
  sheet === 'soup' ? `M${x - 30} ${y}H${x + 30}Q${x + 26} ${y + 28} ${x} ${y + 28}T${x - 30} ${y}M${x - 10} ${y - 10}q-8 -10 2 -20M${x + 8} ${y - 10}q-8 -10 2 -20` : sheet === 'aunt' ? ell(x - 14, y - 10, 11, 15) + `M${x - 14} ${y + 5}V${y + 32}M${x + 14} ${y + 32}V${y + 4}M${x} ${y + 4}h28l-6 -28h-16Z` : bicycle(x, y + 12, 0.62);
const steps = (id: string, x: number, y: number, w: number, h: number): SVGGElement =>
  g(
    {},
    path(`M${x} ${y + h}V${y + 80}Q${x + w / 2} ${y - 40} ${x + w} ${y + 80}V${y + h}Z`, INK, { stroke: '#a59a8a', 'stroke-width': 12 }),
    path(`M${x + 24} ${y + 230}V${y + 90}Q${x + w / 2} ${y + 6} ${x + w - 24} ${y + 90}V${y + 230}Z`, '#26344a'),
    path(range(16).map((i) => ell(x + 40 + hash(i, 351) * (w - 80), y + 70 + hash(i, 352) * 140, 3.5, 3.5)).join(''), '#f3f0e6', { class: `${id}-snow` }),
    path(range(5).map((i) => box(x + 18 + i * 4, y + 480 - i * 60, w - 36 - i * 8, 58)).join(''), '#6f6c66', { stroke: INK, 'stroke-width': 3.5 }),
    line(range(5).map((i) => seg(x + 20 + i * 4, y + 480 - i * 60, x + w - 20 - i * 4, y + 480 - i * 60)).join(''), RIM, 2.5)
  );

export function nightRoom(state: S_): SVGGElement {
  const s = NIGHT_SHAPES['night-room'];
  const o = s['night-stove'];
  const h = s['night-hatch'];
  const p = s['night-pile'];
  const moved = flag(state, 'cat-moved') > 0;
  const read = knows(state, 'borrowed-words');
  const laid = flag(state, 'grille-laid') > 0 && !read;
  const top = SHEETS[flag(state, 'on-top')] ?? 'soup';
  const turn = flag(state, 'grille-turn');
  const m = s['night-messenger'].x + 90;
  const here = knows(state, 'registrar-reason');
  const light = knows(state, 'registrar-wrote');
  const wx = s.windows.x + s.windows.w / 2;
  const wy = s.windows.y + 100;
  return g(
    { class: 'advc-night-room' },
    ...room('advc-nr', '#39454c', '#33291f', 341, { stone: true }),
    // Pigeonholes in the dark, the hatch with light behind it or none.
    path(box(446, 150, 600, 204), '#3a2c20', { stroke: OAK_D, 'stroke-width': 8 }),
    path(range(3).map((i) => box(466 + i * 196, 226, 168, 104)).join(''), INK),
    path(range(3).map((i) => box(490 + i * 196, 300, 120, 10) + box(496 + i * 196, 314, 108, 9)).join(''), PAPER_D, { opacity: 0.7 }),
    path(box(h.x, h.y, h.w, h.h), OAK_D),
    path(box(h.x + 14, h.y + 14, h.w - 28, h.h - 44), light ? '#e0b06a' : '#4a3a2a', { stroke: INK, 'stroke-width': 4, class: 'advc-hatch-light', 'data-on': light ? 1 : 0 }),
    line(seg(h.x + h.w / 2, h.y + 14, h.x + h.w / 2, h.y + h.h - 30), INK, 5),
    path(box(h.x - 10, h.y + h.h - 28, h.w + 20, 22), OAK, { stroke: INK, 'stroke-width': 3 }),
    path(`M${h.x + 24} ${h.y + h.h - 30}q2 -34 26 -34t26 34Z`, BRASS, { stroke: BRASS_D, 'stroke-width': 3 }),
    line(`M${h.x} ${h.y + h.h}V${h.y}H${h.x + h.w}`, RIM, 3),
    steps('advc-nr', s['night-steps'].x, s['night-steps'].y, s['night-steps'].w, s['night-steps'].h),
    // The stove and its warm bench.
    ellipse(o.x + 90, 640, 460, 330, 'url(#advc-nr-lamp)'),
    path(box(o.x + 20, 300, 34, 160) + box(o.x, 440, 120, 200), IRON, { stroke: INK, 'stroke-width': 4 }),
    path(box(o.x + 18, 500, 84, 60), '#ff9f4a', { stroke: INK, 'stroke-width': 5 }),
    path(box(o.x - 14, 640, 214, 96), '#7a4a35', { stroke: INK, 'stroke-width': 4 }),
    line(`M${o.x + 40} 640V736M${o.x + 93} 640V736M${o.x + 146} 640V736M${o.x - 14} 688H${o.x + 200}`, INK, 3),
    moved ? path(`M${o.x - 18} 650q40 -26 110 -20t112 14v42q-30 -8 -60 4t-70 -2t-92 4Z`, '#e6e2d6', { stroke: INK, 'stroke-width': 3.5, class: 'advc-robe' }) : g({}),
    moved ? g({ class: 'advc-cat', 'data-at': 'stove' }, cat(o.x + 22, 646)) : g({}),
    // The messenger with a wet cap, his bicycle against the pigeonholes.
    here ? g({ class: 'advc-night-messenger' }, line(bicycle(m + 168, 690, 1.7), BRASS_L, 6), person(m, 766, 420, BAREHEADED, 'advc-messenger'), path(`M${m - 92} 632q-2 -24 26 -24t32 20l12 6h-70Z`, MESSENGER.trim, { stroke: INK, 'stroke-width': 3 })) : g({}),
    // The long table, the lamp turned low, the pile.
    ellipse(960, 560, 480, 280, 'url(#advc-nr-lamp)'),
    path('M480 700H1310L1350 790H450Z', OAK_L, { stroke: INK, 'stroke-width': 5 }),
    path(box(450, 790, 900, 34), OAK, { stroke: INK, 'stroke-width': 4 }),
    path(box(490, 824, 34, 76) + box(1276, 824, 34, 76), OAK_D),
    path('M1262 700V640M1236 700h52', BRASS, { stroke: BRASS_D, 'stroke-width': 9 }),
    path('M1222 644q8 -44 40 -44t40 44Z', LAMP, { stroke: INK, 'stroke-width': 4 }),
    path(range(moved ? 7 : 9).map((i) => box(p.x + 14 + (i % 2) * 8, p.y + 158 - i * 10, 146, 10)).join(''), PAPER, { stroke: INK, 'stroke-width': 2 }),
    moved ? line(`M${p.x + 14} ${p.y + 166}V${p.y + 96}h146`, RIM, 3) : g({ class: 'advc-cat', 'data-at': 'pile' }, cat(p.x + 22, p.y + 74)),
    // Three old letters; the card with five windows over the topmost one.
    moved && !laid && !read
      ? g({ class: 'advc-old-letters' }, ...SHEETS.map((id, i) => g({}, path(box(800 + i * 124, 690, 104, 82), PAPER_D, { stroke: INK, 'stroke-width': 3 }), line(letterSign(id, 852 + i * 124, 720), INK, 3))))
      : g({}),
    laid
      ? g(
          { class: 'advc-grille', 'data-sheet': top, 'data-turn': TURNS[turn] ?? 'down' },
          ...range(2).map((i) => path(box(s['letter-sheet'].x + 10 + i * 9, s['letter-sheet'].y + 40 - i * 8, 122, 118), PAPER_D, { stroke: INK, 'stroke-width': 3 })),
          line(letterSign(top, s['letter-sheet'].x + 78, s['letter-sheet'].y + 84), INK, 4),
          line(`M${s['letter-sheet'].x + 18} ${s['letter-sheet'].y + 150}V${s['letter-sheet'].y + 32}h122`, RIM, 3),
          path(box(wx - 112, wy - 92, 224, 184), PAPER, { stroke: INK, 'stroke-width': 4 }),
          line(writing(wx - 98, wy - 70, 190, 9, 18, 361 + SHEETS.indexOf(top)), '#5a5242', 3),
          // The card is as good as square; four turns, five windows that move with it.
          g(
            { transform: `rotate(${180 + turn * 90} ${wx} ${wy})` },
            path(box(wx - 86, wy - 86, 172, 172) + range(5).map((i) => { const x = wx - 70 + ((i * 67) % 84); const y = wy - 58 + i * 26; return `M${x} ${y}v16h42v-16Z`; }).join(''), '#b7a47c', { stroke: INK, 'stroke-width': 3.5, 'fill-rule': 'evenodd' }),
            line(anchor(wx + 58, wy + 58, 0.62), INK, 4.5)
          ),
          // The corner by which you turn it, and which way the anchor points now.
          path(box(s['grille-card'].x + 24, s['grille-card'].y + 24, 104, 104), '#b7a47c', { stroke: INK, 'stroke-width': 3.5 }),
          g({ transform: `rotate(${180 + turn * 90} ${s['grille-card'].x + 76} ${s['grille-card'].y + 76})` }, line(anchor(s['grille-card'].x + 76, s['grille-card'].y + 76, 1.2), INK, 6)),
          line(`M${s['grille-card'].x + 24} ${s['grille-card'].y + 128}V${s['grille-card'].y + 24}h104`, RIM, 3)
        )
      : g({}),
    you(here ? 780 : 380, 898, 390, who(state)),
    vignette('advc-nr')
  );
}

const drawers = (l: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }): SVGElement[] => [
  path(box(l.x, l.y, l.w, l.h + 40), OAK, { stroke: OAK_D, 'stroke-width': 9 }),
  path(range(27).map((i) => box(l.x + 12 + (i % 9) * 60, l.y + 12 + Math.floor(i / 9) * 84, 54, 74)).join(''), OAK_L, { stroke: OAK_D, 'stroke-width': 3 }),
  path(range(27).map((i) => box(l.x + 20 + (i % 9) * 60, l.y + 22 + Math.floor(i / 9) * 84, 38, 20)).join(''), PAPER),
  line(range(27).map((i) => `M${l.x + 25 + (i % 9) * 60} ${l.y + 34 + Math.floor(i / 9) * 84}q4 -5 8 0t8 0t8 0`).join(''), '#4a4a6a', 2),
  path(range(27).map((i) => ell(l.x + 39 + (i % 9) * 60, l.y + 64 + Math.floor(i / 9) * 84, 5, 5)).join(''), BRASS)
];
/** Nobody's file, open at the first page: steep letters, an oil stain. */
const openFile = (x: number, y: number): SVGGElement =>
  g({}, path(`M${x + 6} ${y + 116}L${x + 24} ${y + 20}H${x + 166}L${x + 184} ${y + 116}Z`, '#a88c5c', { stroke: INK, 'stroke-width': 4 }), path(`M${x + 22} ${y + 106}L${x + 36} ${y + 28}H${x + 154}L${x + 168} ${y + 106}Z`, PAPER, { stroke: INK, 'stroke-width': 3 }), line(range(4).map((i) => range(9).map((n) => `M${x + 40 + n * 13 - i * 2} ${y + 50 + i * 15}l7 -11`).join('')).join(''), INK, 3), path(ell(x + 146, y + 94, 11, 7), '#6b5a34', { opacity: 0.7 }), line(`M${x + 6} ${y + 116}L${x + 24} ${y + 20}H${x + 166}`, RIM, 3), line(`M${x + 184} ${y + 100}q26 6 20 30`, LAMP, 8));
const counter = (): SVGElement[] => [path('M150 680H1330L1370 740H110Z', OAK_L, { stroke: INK, 'stroke-width': 5 }), path(box(110, 740, 1260, 130), OAK, { stroke: INK, 'stroke-width': 4 }), line(range(6).map((i) => seg(320 + i * 210, 744, 320 + i * 210, 866)).join(''), INK, 4)];

export function nightRegistry(state: S_): SVGGElement {
  const s = NIGHT_SHAPES['night-registry'];
  const k = { x: s['key-hooks'].x + 5, y: s['key-hooks'].y + 5, w: 180, h: 220 };
  const m = { x: s['ministry-letter'].x + 15, y: s['ministry-letter'].y + 60 };
  const c = { x: s['label-card'].x + 15, y: s['label-card'].y + 60 };
  const t = { x: s.typewriter.x, y: s.typewriter.y + 20 };
  const e = { x: s['empty-chair'].x + 20, y: s['empty-chair'].y };
  return g(
    { class: 'advc-night-registry' },
    ...room('advc-ng', '#4d4638', '#3a2d22', 371),
    ...drawers(s['night-drawers']),
    line(`M${s['night-drawers'].x} ${s['night-drawers'].y + 270}V${s['night-drawers'].y}h560`, RIM, 2.5),
    // The key board: one hook is empty.
    path(box(k.x, k.y, k.w, k.h), OAK_L, { stroke: OAK_D, 'stroke-width': 8 }),
    line(range(6).map((i) => `M${k.x + 34 + (i % 3) * 56} ${k.y + 28 + Math.floor(i / 3) * 100}v10q0 10 10 8`).join(''), BRASS_D, 6),
    line(range(6).filter((i) => i !== 4).map((i) => { const x = k.x + 36 + (i % 3) * 56; const y = k.y + 56 + Math.floor(i / 3) * 100; return ell(x, y, 8, 8) + `M${x} ${y + 8}v24h10M${x} ${y + 24}h8`; }).join(''), BRASS_L, 5),
    path(range(6).map((i) => box(k.x + 14 + (i % 3) * 56, k.y + 94 + Math.floor(i / 3) * 100, 40, 14)).join(''), PAPER, { stroke: INK, 'stroke-width': 1.5 }),
    hangLamp('advc-ng', 700, 420, 560, 380),
    // The empty chair with cushion and cardigan, a fishing rod behind it.
    line(`M${e.x + 150} ${e.y + 330}L${e.x + 190} ${e.y - 150}q30 40 26 120`, '#b98f62', 6),
    path(box(e.x + 20, e.y + 30, 126, 190), OAK, { stroke: INK, 'stroke-width': 4 }),
    path(`M${e.x + 28} ${e.y + 24}q54 -26 110 0l8 120q-60 26 -126 0Z`, '#7c7263', { stroke: INK, 'stroke-width': 3.5 }),
    ...counter(),
    // On the counter: the ministry's letter, the card with windows, the typewriter, the file.
    path(`M${m.x + 14} ${m.y + 110}L${m.x + 26} ${m.y + 24}H${m.x + 152}L${m.x + 166} ${m.y + 110}Z`, '#e6e2d6', { stroke: INK, 'stroke-width': 3.5 }),
    line(writing(m.x + 40, m.y + 52, 100, 4, 15, 372) + `M${m.x + 20} ${m.y + 66}H${m.x + 160}`, '#5a5242', 2.5),
    line(anchor(m.x + 134, m.y + 88, -0.5), '#a5402f', 3.5),
    got(state, 'grille')
      ? g({})
      : g({ class: 'advc-label-card' }, path(`M${c.x + 16} ${c.y + 110}L${c.x + 28} ${c.y + 20}H${c.x + 144}L${c.x + 158} ${c.y + 110}Z`, '#b7a47c', { stroke: INK, 'stroke-width': 3.5 }), path(range(5).map((i) => box(c.x + 40 + ((i * 41) % 66), c.y + 32 + i * 14, 28, 8)).join(''), INK), line(`M${c.x + 16} ${c.y + 110}L${c.x + 28} ${c.y + 20}H${c.x + 144}`, RIM, 3)),
    path(`M${t.x + 20} ${t.y + 160}L${t.x + 36} ${t.y + 70}H${t.x + 194}L${t.x + 210} ${t.y + 160}Z`, IRON, { stroke: INK, 'stroke-width': 4 }),
    path(box(t.x + 56, t.y - 10, 118, 86), '#c4c8cc', { stroke: INK, 'stroke-width': 3.5 }),
    line(writing(t.x + 70, t.y + 14, 86, 3, 15, 373), INK, 2.5),
    path(box(t.x + 28, t.y + 62, 174, 18), IRON_L, { stroke: INK, 'stroke-width': 3 }),
    path(range(21).map((i) => ell(t.x + 50 + (i % 7) * 22, t.y + 100 + Math.floor(i / 7) * 20, 7, 6)).join(''), PAPER, { stroke: INK, 'stroke-width': 1.5 }),
    line(`M${t.x + 20} ${t.y + 160}L${t.x + 36} ${t.y + 70}H${t.x + 56}`, RIM, 3),
    openFile(s['first-page'].x + 5, s['first-page'].y + 40),
    path('M596 652h40l-6 34h-28ZM636 658q16 4 -4 18', PAPER, { stroke: INK, 'stroke-width': 3 }),
    line('M606 640q-10 -14 2 -26M622 640q-10 -14 2 -26', '#f3f0e6', 4, { opacity: 0.7 }),
    // The basket with forty grey sheets.
    path('M214 762h110l-14 110H228Z', '#8a6a45', { stroke: INK, 'stroke-width': 4 }),
    path('M220 764q14 -34 34 -22t26 -14t38 34Z', '#c4c8cc', { stroke: INK, 'stroke-width': 3 }),
    door(s['to-sorting'].x, s['to-sorting'].y, s['to-sorting'].w, s['to-sorting'].h, '#5e5142'),
    you(76, 898, 380, who(state)),
    vignette('advc-ng')
  );
}

export function lampRegistry(state: S_): SVGGElement {
  const s = NIGHT_SHAPES['lamp-registry'];
  const owned = flag(state, 'owned-up') > 0;
  const says = owned ? 'owns' : (['labels', 'words', 'silence', 'paper'] as const)[flag(state, 'registrar-says')] ?? 'labels';
  const x = s['lamp-registrar'].x + 110;
  const t = { x: s['lamp-tea'].x + 15, y: s['lamp-tea'].y + 60 };
  return g(
    { class: 'advc-lamp-registry' },
    ...room('advc-lr', '#5d5340', '#3a2d22', 381),
    ...drawers(NIGHT_SHAPES['night-registry']['night-drawers']),
    ellipse(x, 420, 620, 470, 'url(#advc-lr-lamp)'),
    g(
      { class: 'advc-lamp-registrar', 'data-says': says },
      person(x, 760, 470, { ...REGISTRAR, glasses: !owned }, 'advc-registrar'),
      says === 'labels' ? g({}, path(box(x + 96, 300, 150, 72), PAPER, { stroke: INK, 'stroke-width': 3.5 }), line(`M${x + 112} 340q8 -14 16 0t16 0t16 0t16 0t16 0t16 0`, '#4a4a6a', 4)) : g({}),
      says === 'words' ? g({}, path(`M${x + 86} 290h150v90h-108l-24 24v-24h-18Z`, PAPER, { stroke: INK, 'stroke-width': 3.5 }), path(range(5).map((i) => box(x + 104 + ((i * 47) % 84), 302 + i * 14, 34, 8)).join(''), INK)) : g({}),
      says === 'silence' ? line(ell(x + 110, 336, 5, 5) + ell(x + 138, 336, 5, 5) + ell(x + 166, 336, 5, 5), PAPER, 7) : g({}),
      says === 'paper' ? g({}, path(box(x + 96, 296, 132, 88), '#c4c8cc', { stroke: INK, 'stroke-width': 3.5 }), line(`M${x + 96} 298l66 46l66 -46`, INK, 3.5)) : g({})
    ),
    ...counter(),
    // The lamp on the counter, two cups, three slips in a line, the file.
    path('M600 690h70M635 690V600', BRASS, { stroke: BRASS, 'stroke-width': 10 }),
    path('M580 606q12 -56 55 -56t55 56Z', LAMP, { stroke: INK, 'stroke-width': 4 }),
    path(`M${t.x + 12} ${t.y + 60}h46l-6 40h-34ZM${t.x + 58} ${t.y + 66}q18 4 -4 22M${t.x + (owned ? 96 : 84)} ${t.y + 70}h46l-6 40h-34ZM${t.x + (owned ? 142 : 130)} ${t.y + 76}q18 4 -4 22`, PAPER, { stroke: INK, 'stroke-width': 3.5 }),
    line(`M${t.x + 28} ${t.y + 46}q-10 -14 2 -26M${t.x + 108} ${t.y + 54}q-10 -14 2 -26`, '#f3f0e6', 4, { opacity: 0.7 }),
    path(range(3).map((i) => box(720 + i * 54, says === 'silence' ? 700 : 696 + ((i * 5) % 8), 44, 26)).join(''), PAPER, { stroke: INK, 'stroke-width': 3 }),
    openFile(s['lamp-page'].x + 5, s['lamp-page'].y + 40),
    owned ? g({ class: 'advc-two-answers' }, path(box(300, 696, 90, 34) + box(396, 700, 90, 34), '#e6e2d6', { stroke: INK, 'stroke-width': 3 }), line(ell(884, 708, 12, 10) + ell(910, 708, 12, 10) + 'M896 706h2', INK, 3.5)) : g({}),
    door(s['lamp-back'].x, s['lamp-back'].y, s['lamp-back'].w, s['lamp-back'].h, '#5e5142'),
    you(230, 898, 390, who(state)),
    vignette('advc-lr')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 13

/** The strait at night with eighty ships: dark hulls, or each of them with a lamp. */
const strait = (x: number, y: number, w: number, h: number, lit: boolean, cls: string): SVGGElement => {
  const ships = range(24).map((i) => { const side = i % 2; const k = Math.floor(i / 2); return [x + (side ? w - 18 - (k % 6) * 24 : 18 + (k % 6) * 24), y + h * 0.5 + (k % 3) * 22 + Math.floor(k / 6) * 10] as const; });
  return g(
    { class: cls, 'data-lit': lit ? 1 : 0 },
    path(box(x, y, w, h), lit ? '#2b3f5c' : '#16202e', { stroke: OAK_D, 'stroke-width': 12 }),
    path(box(x + 6, y + h * 0.44, w - 12, h * 0.56 - 6), lit ? '#20344c' : '#101824'),
    path(ships.map(([a, b]) => `M${r1(a - 9)} ${r1(b)}h18l-4 7h-10ZM${r1(a - 1)} ${r1(b)}v-14h2v14Z`).join(''), lit ? '#0b111a' : '#26344a'),
    lit ? path(ships.map(([a, b]) => ell(a, b - 16, 3.4, 3.4)).join(''), '#ffe0a3', { class: 'advc-lamps' }) : g({}),
    lit ? line(ships.map(([a, b]) => seg(a, b + 10, a, b + 18)).join(''), '#ffd98a', 2.5, { opacity: 0.6 }) : g({}),
    line(seg(x + w / 2, y, x + w / 2, y + h) + seg(x, y + h * 0.3, x + w, y + h * 0.3), OAK_D, 8),
    line(`M${x} ${y + h}V${y}H${x + w}`, RIM, 3)
  );
};
const hall = (id: string): SVGElement[] => [
  defs(linear(`${id}-wall`, [[0, '#6a5048'], [1, '#a9845c']]), linear(`${id}-floor`, [[0, '#b98f5e'], [1, '#4f382a']]), radial(`${id}-lamp`, LIGHT), radial(`${id}-vig`, VIG)),
  rect(0, 0, 1600, 750, `url(#${id}-wall)`),
  path(box(0, 40, 1600, 20), '#d9b04a', { stroke: INK, 'stroke-width': 3 }),
  ...[60, 1360].map((x) => path(`M${x} 720V210q90 -90 180 0V720Z`, '#d9e4e6', { stroke: '#d9b04a', 'stroke-width': 12, opacity: 0.55 })),
  path('M0 750H1600V900H0Z', `url(#${id}-floor)`),
  line(range(12).map((i) => `M${i * 150 - 60} 900L${i * 150 + 40} 750M${i * 150 + 100} 900L${i * 150 - 10} 750`).join(''), OAK_D, 3, { opacity: 0.6 })
];
const consul = (x: number, foot: number, h: number): SVGGElement => g({ class: 'advc-consul' }, person(x, foot, h, DANCING_CONSUL, 'advc-consul-figure'), moustache(x, foot - (h * 246) / 300));
const gloves = (x: number, y: number): SVGElement => path(ell(x - 64, y, 17, 18) + ell(x + 64, y, 17, 18), LADY.trim, { stroke: INK, 'stroke-width': 3 });

export function lastEvening(state: S_): SVGGElement {
  const s = TABLE_SHAPES['last-evening'];
  const w = s['ships-window'];
  const l = s['last-lady'].x + 95;
  const c = s['last-consul'].x + 95;
  const d = s['last-director'].x + 95;
  const m = s['last-band'].x + 105;
  const p = s['last-porter'].x + 100;
  return g(
    { class: 'advc-last-evening' },
    ...hall('advc-le'),
    strait(w.x, w.y, w.w, w.h, false, 'advc-strait'),
    ellipse(800, 330, 720, 420, 'url(#advc-le-lamp)'),
    // Each of them on a threshold.
    path(box(l - 110, 230, 220, 540) + box(c - 110, 230, 220, 540), OAK_D),
    path(box(l - 92, 248, 184, 522) + box(c - 92, 248, 184, 522), '#3a2f38'),
    person(l, 772, 430, LADY, 'advc-lady-figure'),
    gloves(l, 618),
    consul(c, 772, 430),
    line(`M${l - 110} 770V230h220M${c - 110} 770V230h220M${l - 92} 784h184M${c - 92} 784h184`, RIM, 3.5),
    // The director on a gilded chair, the bandmaster, the porter with his book.
    path(box(d - 70, 430, 140, 200) + box(d - 78, 620, 156, 26) + box(d - 70, 646, 20, 120) + box(d + 50, 646, 20, 120), '#d9b04a', { stroke: INK, 'stroke-width': 4 }),
    person(d, 772, 370, DIRECTOR, 'advc-director'),
    path(`M${d - 60} 610q30 -16 60 0t60 0q14 90 -10 158q-30 14 -52 -4q10 -60 -8 -110q-30 6 -50 -44Z`, '#8d9298', { stroke: INK, 'stroke-width': 3 }),
    line(`M${d - 64} 628l66 -30M${d + 64} 628l-66 -30`, PAPER, 6),
    person(m, 766, 400, BANDMASTER, 'advc-bandmaster'),
    line(`M${m + 58} 610L${m + 96} 470`, PAPER, 6),
    person(p, 772, 430, PORTER, 'advc-porter-figure'),
    path(`M${p - 66} 600L${p} 612L${p + 66} 600V672L${p} 684L${p - 66} 672Z`, PAPER, { stroke: INK, 'stroke-width': 3.5 }),
    line(`M${p} 612V684` + range(4).map((i) => seg(p - 52, 616 + i * 13, p - 14, 622 + i * 13) + seg(p + 14, 622 + i * 13, p + 52, 616 + i * 13)).join(''), INK, 2.5),
    // The round table with three chairs, in the middle of the strip nobody treads on.
    path('M690 750H910L1000 900H600Z', '#d9b27a', { opacity: 0.5 }),
    path(box(560, 760, 60, 90) + box(1010, 760, 60, 90) + box(780, 820, 70, 80), '#d9b04a', { stroke: INK, 'stroke-width': 4 }),
    path(ell(815, 830, 210, 40), OAK_L, { stroke: INK, 'stroke-width': 5 }),
    line('M605 830A210 40 0 0 1 815 790', RIM, 3),
    you(1180, 898, 390, who(state)),
    vignette('advc-le')
  );
}

/** A paper face down, told apart by its back: a sail before the wind, a sail turned away, a bicycle, light strokes, dots. */
const back = (what: string, x: number, y: number): SVGGElement =>
  what === 'empty'
    ? g({})
    : g(
        { class: 'advc-face-down' },
        path(what === 'signals' ? `M${x - 60} ${y - 44}H${x + 40}l12 14l-12 14l12 14l-12 14l12 16l-12 16H${x - 60}Z` : what === 'places' ? `M${x + 60} ${y - 44}H${x - 40}l12 14l-12 14l12 14l-12 14l12 16l-12 16H${x + 60}Z` : box(x - 62, y - 44, 124, 88), what === 'love' ? PAPER_D : what === 'signals' || what === 'places' || what === 'book' ? '#5f7f94' : '#f3f0e6', { stroke: INK, 'stroke-width': 4 }),
        line(
          what === 'windward' ? `M${x - 20} ${y + 26}V${y - 28}q40 26 0 44` : what === 'leeward' ? `M${x + 20} ${y + 26}V${y - 28}q-40 26 0 44` : what === 'love' ? bicycle(x, y + 12, 0.66) : what === 'signals' ? `M${x - 42} ${y - 18}h36M${x + 8} ${y - 18}h8M${x - 42} ${y + 2}h8M${x - 18} ${y + 2}h34M${x - 42} ${y + 22}h30M${x} ${y + 22}h14` : what === 'places' ? ell(x - 8, y - 14, 9, 9) + ell(x + 24, y + 2, 9, 9) + ell(x - 6, y + 22, 9, 9) : `M${x} ${y - 44}V${y + 44}M${x - 46} ${y - 14}h30M${x - 46} ${y + 10}h14` + ell(x + 28, y - 10, 9, 9) + ell(x + 34, y + 18, 9, 9),
          what === 'signals' || what === 'places' || what === 'book' ? PAPER : INK,
          5
        )
      );

export function roundTable(state: S_): SVGGElement {
  const s = TABLE_SHAPES['round-table'];
  const w = s['dark-water'];
  const n = flag(state, 'table-round');
  const l = s['table-lady'].x + 105;
  const c = s['table-consul'].x + 105;
  const b = { x: s['table-bell'].x + 25, y: s['table-bell'].y + 10 };
  const at = (p: 'lady' | 'consul'): string => (n < 2 ? PAPERS_ON_TABLE : HALVES)[flag(state, `lay-${p}`)] ?? 'empty';
  const middle = flag(state, 'lay-middle') === 0 ? 'empty' : n < 2 ? 'love' : 'book';
  const spot = (id: 'place-lady' | 'place-middle' | 'place-consul', what: string): SVGGElement => {
    const r = s[id];
    const x = r.x + r.w / 2;
    const y = r.y + 95;
    return g({ class: `advc-${id}`, 'data-paper': what }, path(ell(x, y, r.w / 2 - 6, 66), '#e9e2cc', { stroke: PAPER_D, 'stroke-width': 4, opacity: 0.85 }), back(what, x, y), line(`M${x - r.w / 2 + 8} ${y}A${r.w / 2 - 8} 64 0 0 1 ${x} ${y - 64}`, RIM, 3));
  };
  return g(
    { class: 'advc-round-table', 'data-round': n },
    ...hall('advc-rt'),
    strait(w.x, w.y, w.w, w.h, n > 2, 'advc-strait'),
    ellipse(800, 360, 760, 440, 'url(#advc-rt-lamp)'),
    path(box(l - 80, 330, 160, 300) + box(c - 80, 330, 160, 300), '#d9b04a', { stroke: INK, 'stroke-width': 4 }),
    // They look at the papers; after the love letter both have moved a little closer.
    g({ class: 'advc-pair', 'data-near': n > 1 ? 1 : 0, transform: n > 1 ? 'translate(46 0)' : 'translate(0 0)' }, person(l, 760, 470, LADY, 'advc-lady-figure')),
    g({ transform: n > 1 ? 'translate(-46 0)' : 'translate(0 0)' }, consul(c, 760, 470)),
    path(ell(800, 712, 640, 190), OAK, { stroke: INK, 'stroke-width': 5 }),
    path(ell(800, 694, 640, 186), OAK_L, { stroke: INK, 'stroke-width': 5 }),
    line('M160 694A640 186 0 0 1 800 508', RIM, 3.5),
    ...(n < 3 ? [spot('place-lady', at('lady')), spot('place-middle', middle), spot('place-consul', at('consul'))] : [g({ class: 'advc-half-books' }, back('signals', 490, 660), back('places', 1110, 660))]),
    n < 3
      ? g({ class: 'advc-bell' }, path(`M${b.x + 22} ${b.y + 130}q4 -74 48 -74t48 74Z`, BRASS, { stroke: BRASS_D, 'stroke-width': 4 }), path(box(b.x + 12, b.y + 128, 116, 14), BRASS_D), path(ell(b.x + 70, b.y + 50, 9, 9), BRASS_L, { stroke: BRASS_D, 'stroke-width': 3 }), line(`M${b.x + 22} ${b.y + 130}q4 -74 48 -74`, RIM, 3))
      : g({}),
    path('M520 566h40l-6 34h-28ZM1040 566h40l-6 34h-28Z', PAPER, { stroke: INK, 'stroke-width': 3 }),
    you(800, 1190, 430, who(state)),
    vignette('advc-rt')
  );
}
