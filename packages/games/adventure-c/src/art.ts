import { plainArt, type ArtProvider } from '@wp/adventure-engine';
import {
  BRASS, BRASS_D, BRASS_L, FOG, INK, IRON, IRON_L, LAMP, LIGHT, OAK, OAK_D, OAK_L, PAPER, PAPER_D, RIM, VIG,
  box, defs, door, ell, ellipse, flag, g, got, hangLamp, hash, knows, line, linear, masonry, path, person, r1, radial, rain, range, rect, room, seg, table, vignette, who, writing, you,
  CUTTER, DIRECTOR, MESSENGER, PORTER, REGISTRAR, TUNER, type S_
} from './art-kit';
import { ballroom, cloakroom, embassySteps, ferryDeck, ferrySaloon, gallery, winterGarden } from './art-ball';
import { cableStation, iceHouse, kiosk, lighthouseRoom, oldTown, seaChart } from './art-coast';
import { lampRegistry, lastEvening, nightRegistry, nightRoom, questionRoom, roundTable, watchBench } from './art-end';
import { bathCabin, longCorridor, musicRoom, pumpRoom, teaKitchen } from './art-spa';
import { platform, van, wagon } from './art-train';
import { OFFICE_SHAPES } from './office';
import { PAPERS_SHAPES, RINGS, SAND } from './papers';

/**
 * Code-drawn scenes of Adventure C: here the prologue and chapters 1–2; chapters 3–4 are in `art-train.ts`, 5–6 in
 * `art-spa.ts`, 7–8 in `art-coast.ts`, 9–10 in `art-ball.ts`, 11–13 in `art-end.ts`. State shows by shape: the letters on the table or in
 * their pigeonholes, the slips you have read ticked off, the three rings of the press with their signs, the forks on the
 * rail, you as a clerk or as the tuner, the porter in the way or aside. The picture is decoration: the text view says
 * everything.
 */

/** The three rounds: anchor, tree, wheel. */
const roundSign = (kind: 'harbour' | 'hill' | 'station', x: number, y: number): string =>
  kind === 'harbour'
    ? ell(x, y - 26, 8, 8) + `M${x} ${y - 18}V${y + 28}M${x - 20} ${y - 6}H${x + 20}M${x - 28} ${y + 8}Q${x - 22} ${y + 30} ${x} ${y + 30}T${x + 28} ${y + 8}`
    : kind === 'hill'
      ? `M${x} ${y + 32}V${y + 16}M${x} ${y - 34}L${x - 17} ${y - 10}H${x - 9}L${x - 25} ${y + 16}H${x + 25}L${x + 9} ${y - 10}H${x + 17}Z`
      : ell(x, y, 29, 29) + ell(x, y, 7, 7) + range(4).map((i) => { const a = (i * Math.PI) / 4; return seg(x - Math.cos(a) * 29, y - Math.sin(a) * 29, x + Math.cos(a) * 29, y + Math.sin(a) * 29); }).join('');

/** The signs of the stamp press and of permits. */
const stampSign = (kind: string, x: number, y: number, k = 1): string => {
  const P = (dx: number, dy: number): string => `${r1(x + dx * k)} ${r1(y + dy * k)}`;
  const anchor = (up: number): string => ell(x, y - 26 * k * up, 7 * k, 7 * k) + `M${P(0, -19 * up)}L${P(0, 26 * up)}M${P(-17, -8 * up)}L${P(17, -8 * up)}M${P(-26, 8 * up)}Q${P(-20, 28 * up)} ${P(0, 28 * up)}T${P(26, 8 * up)}`;
  switch (kind) {
    case 'star': return `M${range(10).map((i) => { const a = (i * Math.PI) / 5; const r = i % 2 === 0 ? 30 : 13; return P(Math.sin(a) * r, -Math.cos(a) * r); }).join('L')}Z`;
    case 'sun': return ell(x, y, 14 * k, 14 * k) + range(8).map((i) => { const a = (i * Math.PI) / 4; return `M${P(Math.sin(a) * 20, -Math.cos(a) * 20)}L${P(Math.sin(a) * 30, -Math.cos(a) * 30)}`; }).join('');
    case 'moon': return `M${P(10, -28)}Q${P(-26, -20)} ${P(-24, 6)}T${P(14, 26)}Q${P(-8, 14)} ${P(-6, -4)}T${P(10, -28)}Z`;
    case 'anchor': return anchor(1);
    case 'anchor-down': return anchor(-1);
    case 'wheel': return ell(x, y, 26 * k, 26 * k) + ell(x, y, 6 * k, 6 * k) + range(3).map((i) => { const a = (i * Math.PI) / 3; return `M${P(-Math.cos(a) * 32, -Math.sin(a) * 32)}L${P(Math.cos(a) * 32, Math.sin(a) * 32)}`; }).join('');
    case 'fish': return `M${P(-28, 0)}Q${P(-4, -24)} ${P(18, 0)}Q${P(-4, 24)} ${P(-28, 0)}ZM${P(18, 0)}L${P(32, -14)}V${r1(y + 14 * k)}Z` + ell(x - 15 * k, y - 3 * k, 2.5 * k, 2.5 * k);
    case 'rope': return ell(x, y, 27 * k, 18 * k) + ell(x, y, 17 * k, 10 * k) + `M${P(27, 0)}q${r1(10 * k)} ${r1(6 * k)} ${r1(4 * k)} ${r1(22 * k)}`;
    default: return [-12, 2, 16].map((dy) => `M${P(-32, dy)}q${r1(16 * k)} ${r1(-17 * k)} ${r1(32 * k)} 0t${r1(32 * k)} 0`).join('');
  }
};

/** An envelope with a stamp; `mark` draws what is peculiar about it. */
const envelope = (x: number, y: number, k: number, fill: string, mark: string, tilt: number): SVGGElement =>
  g({ transform: `rotate(${tilt} ${x} ${y})` }, path(box(x - 58 * k, y - 38 * k, 116 * k, 76 * k), fill, { stroke: INK, 'stroke-width': 3 }), line(`M${r1(x - 58 * k)} ${r1(y - 38 * k)}L${x} ${r1(y + 4 * k)}L${r1(x + 58 * k)} ${r1(y - 38 * k)}`, INK, 2, { opacity: 0.35 }), path(box(x + 30 * k, y - 30 * k, 20 * k, 24 * k), '#a5402f', { stroke: PAPER, 'stroke-width': 2 }), line(mark, INK, 3), line(`M${r1(x - 58 * k)} ${r1(y + 38 * k)}V${r1(y - 38 * k)}H${r1(x + 58 * k)}`, RIM, 2.5));

// ---------------------------------------------------------------------------------------------------------
// Prologue

function sortingRoom(state: S_): SVGGElement {
  const s = OFFICE_SHAPES['sorting-room'];
  const holes = [['harbour', s['hole-harbour'], 'letter-light', '#7f9fc0'], ['hill', s['hole-hill'], 'letter-dog', '#ede6d2'], ['station', s['hole-station'], 'letter-door', '#e0c04f']] as const;
  const b = s.rounds;
  const c = s.cat;
  const h = s.hatch;
  return g(
    { class: 'advc-sorting-room' },
    ...room('advc-so', '#5f6a6c', '#4c3d2f', 11, { stone: true }),
    // Cellar windows: feet and rain.
    ...[[450, 26], [760, 26], [1070, 26]].map(([x, y], i) => g({}, path(box(x!, y!, 190, 84), OAK_D), path(box(x! + 10, y! + 10, 170, 64), FOG), line(rain(x! + 14, y! + 12, 162, 60, 9, 20 + i, 20), '#dbe6ec', 2.5), path(i === 1 ? `M${x! + 60} ${y! + 74}v-30h16v20h16v10ZM${x! + 104} ${y! + 74}v-34h16v24h16v10Z` : `M${x! + 40 + i * 30} ${y! + 74}v-22h14v14h12v8Z`, INK))),
    hangLamp('advc-so', 400, 130, 620, 440),
    // The postmen's board: three cards with the signs of the rounds.
    path(box(b.x, b.y, b.w, b.h), '#8a6a45', { stroke: OAK_D, 'stroke-width': 10 }),
    ...(['harbour', 'hill', 'station'] as const).map((r, i) => g({}, path(box(b.x + 18 + i * 78, b.y + 22 + (i % 2) * 14, 68, 172), PAPER, { stroke: INK, 'stroke-width': 2 }), line(roundSign(r, b.x + 52 + i * 78, b.y + 62 + (i % 2) * 14), INK, 4), line(writing(b.x + 26 + i * 78, b.y + 112 + (i % 2) * 14, 52, 5, 15, i + 3), '#5a5242', 2.5), path(ell(b.x + 52 + i * 78, b.y + 26 + (i % 2) * 14, 5, 5), '#a5402f'))),
    line(`M${b.x} ${b.y + b.h}V${b.y}H${b.x + b.w}`, RIM, 3),
    // Three pigeonholes, each with its sign; the letter that belongs there lies in it once it is sorted.
    path(box(446, 150, 658, 204), OAK, { stroke: OAK_D, 'stroke-width': 8 }),
    ...holes.map(([kind, r, item, color]) => {
      const inside = state.used.includes(item);
      return g(
        { class: `advc-hole-${kind}`, 'data-letter': inside ? 1 : 0 },
        path(box(r.x + 8, r.y + 60, r.w - 16, r.h - 70), INK),
        inside ? path(box(r.x + 34, r.y + 104, r.w - 68, 46), color, { stroke: PAPER, 'stroke-width': 3 }) : g({}),
        path(box(r.x + 20, r.y + 128 + (inside ? 14 : 0), r.w - 40, 10) + box(r.x + 26, r.y + 142, r.w - 60, 9), PAPER_D),
        path(ell(r.x + r.w / 2, r.y + 26, 38, 34), PAPER, { stroke: INK, 'stroke-width': 3 }),
        line(roundSign(kind, r.x + r.w / 2, r.y + 26), INK, 3.5),
        line(`M${r.x + 8} ${r.y + r.h - 10}V${r.y + 60}H${r.x + r.w - 8}`, RIM, 3)
      );
    }),
    // The stove with the pot of tea.
    path(box(150, 440, 34, 110) + box(110, 548, 130, 190), IRON, { stroke: INK, 'stroke-width': 4 }),
    path(box(130, 600, 90, 56), '#ff9f4a', { stroke: INK, 'stroke-width': 5 }),
    path('M140 548Q136 506 176 506T212 548ZM212 524q22 -6 18 -20', '#8a4f36', { stroke: INK, 'stroke-width': 3 }),
    // The table, the cat on the pile, the letters.
    table(340, 720, 740, 150),
    path(range(6).map((i) => box(c.x + 4 + (i % 2) * 7, c.y + 96 - i * 9, 136, 9)).join(''), PAPER, { stroke: INK, 'stroke-width': 2 }),
    path(`M${c.x + 14} ${c.y + 50}Q${c.x + 16} ${c.y + 4} ${c.x + 72} ${c.y + 6}T${c.x + 138} ${c.y + 50}Z`, '#4a4038', { stroke: INK, 'stroke-width': 3 }),
    path(`M${c.x + 14} ${c.y + 46}Q${c.x + 4} ${c.y + 20} ${c.x + 14} ${c.y + 6}l12 12h16l12 -12Q${c.x + 62} ${c.y + 24} ${c.x + 50} ${c.y + 46}Z`, '#5b4f45', { stroke: INK, 'stroke-width': 3 }),
    line(`M${c.x + 20} ${c.y + 30}q5 5 10 0M${c.x + 36} ${c.y + 30}q5 5 10 0M${c.x + 134} ${c.y + 48}q20 -4 14 -24`, INK, 4),
    got(state, 'letter-door') ? g({}) : g({ class: 'advc-letter-door' }, envelope(625, 676, 1, '#e0c04f', 'M588 690v-22h14v22ZM598 680h1', -6)),
    got(state, 'letter-light') ? g({}) : g({ class: 'advc-letter-light' }, envelope(785, 684, 1, '#7f9fc0', 'M752 700l4 -30h12l4 30ZM754 666h16M776 660l14 -6M776 668h15', 4)),
    got(state, 'letter-dog') ? g({}) : g({ class: 'advc-letter-dog' }, envelope(945, 676, 1, '#ede6d2', 'M906 672q8 -6 16 0t16 0M906 686q8 -6 16 0', -3), path('M888 640h26q-4 10 -12 10t-8 12t-10 6Z', OAK_L)),
    // The messenger; the hatch, shut, with its bell.
    person(s.messenger.x + 95, 772, 420, MESSENGER, 'advc-messenger'),
    path(`M${s.messenger.x + 126} 560l70 14v90h-74Z`, '#7a5a3c', { stroke: INK, 'stroke-width': 3 }),
    line(ell(s.messenger.x + 66, 716, 20, 9), BRASS, 5),
    path(box(h.x, h.y, h.w, h.h), OAK_D),
    path(box(h.x + 14, h.y + 14, h.w - 28, h.h - 40), OAK_L, { stroke: INK, 'stroke-width': 3 }),
    line(seg(h.x + h.w / 2, h.y + 14, h.x + h.w / 2, h.y + h.h - 26), INK, 4),
    path(box(h.x - 10, h.y + h.h - 26, h.w + 20, 22), OAK, { stroke: INK, 'stroke-width': 3 }),
    path(`M${h.x + 24} ${h.y + h.h - 28}q2 -34 26 -34t26 34Z`, BRASS, { stroke: BRASS_D, 'stroke-width': 3 }),
    path(box(h.x + 112, h.y + 60, 62, 84), PAPER, { stroke: INK, 'stroke-width': 2, transform: `rotate(3 ${h.x + 140} ${h.y + 100})` }),
    line(writing(h.x + 120, h.y + 84, 44, 4, 14, 9), '#5a5242', 2.5),
    line(`M${h.x} ${h.y + h.h}V${h.y}H${h.x + h.w}`, RIM, 3),
    you(250, 892, 400, who(state)),
    vignette('advc-so')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 1

function registry(state: S_): SVGGElement {
  const s = OFFICE_SHAPES.registry;
  const l = s.labels;
  const t = s.timetable;
  const f = s.file;
  const slips = [['slip-train', 'train-slip'], ['slip-dinner', 'dinner-slip'], ['slip-opera', 'opera-slip'], ['slip-gloves', null]] as const;
  const mark = (i: number, x: number, y: number): string =>
    i === 0
      ? `M${x - 34} ${y + 10}V${y - 10}H${x + 12}V${y - 22}H${x + 32}V${y + 10}Z` + ell(x - 20, y + 14, 7, 7) + ell(x + 18, y + 14, 7, 7)
      : i === 1
        ? ell(x, y, 30, 13) + ell(x, y, 16, 6) + `M${x - 44} ${y - 14}v30M${x + 44} ${y - 14}v30`
        : i === 2
          ? `M${x - 30} ${y + 10}H${x + 30}M${x - 18} ${y + 10}V${y - 18}H${x + 18}V${y + 10}`
          : `M${x - 20} ${y + 18}V${y - 8}q0 -10 8 -10t6 10v-10q8 -8 10 2v8q8 -6 10 4v22Z`;
  return g(
    { class: 'advc-registry' },
    ...room('advc-re', '#6a604f', '#4a3a2c', 31),
    // Drawers with neat labels from wall to wall.
    path(box(l.x, l.y, l.w, l.h + 60), OAK, { stroke: OAK_D, 'stroke-width': 9 }),
    path(range(36).map((i) => box(l.x + 12 + (i % 9) * 60, l.y + 12 + Math.floor(i / 9) * 68, 54, 60)).join(''), OAK_L, { stroke: OAK_D, 'stroke-width': 3 }),
    path(range(36).map((i) => box(l.x + 20 + (i % 9) * 60, l.y + 20 + Math.floor(i / 9) * 68, 38, 18)).join(''), PAPER),
    line(range(36).map((i) => `M${l.x + 25 + (i % 9) * 60} ${l.y + 31 + Math.floor(i / 9) * 68}q4 -5 8 0t8 0t8 0`).join(''), '#4a4a6a', 2),
    path(range(36).map((i) => ell(l.x + 39 + (i % 9) * 60, l.y + 54 + Math.floor(i / 9) * 68, 5, 5)).join(''), BRASS),
    line(`M${l.x} ${l.y + l.h + 60}V${l.y}H${l.x + l.w}`, RIM, 2.5),
    // The timetable in its frame: two trains, two days.
    path(box(t.x, t.y, t.w, t.h), '#d9cba0', { stroke: OAK_D, 'stroke-width': 11 }),
    line(`M${t.x + 44} ${t.y + 62}V${t.y + 34}H${t.x + 120}V${t.y + 20}H${t.x + 150}V${t.y + 62}Z` + ell(t.x + 66, t.y + 68, 9, 9) + ell(t.x + 126, t.y + 68, 9, 9), INK, 4),
    line(range(7).map((i) => seg(t.x + 26, t.y + 108 + i * 22, t.x + 184, t.y + 108 + i * 22)).join('') + seg(t.x + 80, t.y + 96, t.x + 80, t.y + 250), '#7a6a48', 2),
    path(box(t.x + 88, t.y + 88, 92, 18) + box(t.x + 88, t.y + 154, 92, 18), INK),
    line(`M${t.x} ${t.y + t.h}V${t.y}H${t.x + t.w}`, RIM, 3),
    hangLamp('advc-re', 700, 120, 560, 420),
    // The counter and the registrar.
    person(s.registrar.x + 105, 760, 460, REGISTRAR, 'advc-registrar'),
    path(box(950, 590, 340, 36), OAK_L, { stroke: INK, 'stroke-width': 4 }),
    path(box(966, 626, 308, 190), OAK, { stroke: INK, 'stroke-width': 4 }),
    line(seg(1068, 630, 1068, 812) + seg(1170, 630, 1170, 812), INK, 4),
    path(box(1000, 566, 46, 24) + box(1008, 548, 30, 18), IRON, { stroke: INK, 'stroke-width': 3 }),
    // The lectern with the file in green tape.
    path(`M${f.x + 90} ${f.y + 120}h50v60h-50Z`, OAK_D),
    path(`M${f.x} ${f.y + 120}L${f.x + 24} ${f.y + 40}H${f.x + 206}L${f.x + 230} ${f.y + 120}Z`, OAK, { stroke: INK, 'stroke-width': 4 }),
    path(`M${f.x + 24} ${f.y + 108}L${f.x + 44} ${f.y + 30}H${f.x + 188}L${f.x + 206} ${f.y + 108}Z`, PAPER_D, { stroke: INK, 'stroke-width': 3 }),
    path(`M${f.x + 24} ${f.y + 98}L${f.x + 44} ${f.y + 12}H${f.x + 188}L${f.x + 206} ${f.y + 98}Z`, '#a88c5c', { stroke: INK, 'stroke-width': 3 }),
    line(`M${f.x + 116} ${f.y + 12}V${f.y + 98}M${f.x + 34} ${f.y + 56}H${f.x + 197}`, LAMP, 9),
    line(`M${f.x} ${f.y + 120}L${f.x + 24} ${f.y + 40}H${f.x + 206}`, RIM, 3),
    // The table with the four slips; a slip you have noted has its corner turned down.
    table(210, 740, 720, 130),
    ...slips.map(([hs, clue], i) => {
      const r = s[hs];
      const x = r.x + 70;
      const y = r.y + 60;
      const read = clue !== null && knows(state, clue);
      return g({ class: `advc-${hs}`, 'data-read': read ? 1 : 0, transform: `rotate(${[-4, 3, -2, 5][i]} ${x} ${y})` }, path(read ? `M${x - 56} ${y - 46}H${x + 32}L${x + 56} ${y - 24}V${y + 44}H${x - 56}Z` : box(x - 56, y - 46, 112, 90), PAPER, { stroke: INK, 'stroke-width': 3 }), read ? path(`M${x + 32} ${y - 46}V${y - 24}H${x + 56}Z`, PAPER_D, { stroke: INK, 'stroke-width': 3 }) : g({}), line(mark(i, x, y - 10), INK, 3.5), line(writing(x - 44, y + 26, 80, 1, 12, i), '#5a5242', 2.5), line(`M${x - 56} ${y + 44}V${y - 46}H${x + 32}`, RIM, 2.5));
    }),
    // The iron stair up to the frosted glass.
    path(box(1390, 60, 170, 240), OAK_D),
    path(box(1404, 74, 142, 150), '#c4d3d6', { stroke: INK, 'stroke-width': 4 }),
    path(range(8).map((i) => box(1320 + i * 16, 760 - i * 62, 190, 16)).join(''), IRON, { stroke: INK, 'stroke-width': 3 }),
    line(`M1330 700L1452 236M1526 700L1586 420`, IRON_L, 9),
    line(range(8).map((i) => seg(1322 + i * 16, 758 - i * 62, 1508 + i * 16, 758 - i * 62)).join(''), RIM, 2.5),
    you(130, 896, 400, who(state)),
    vignette('advc-re')
  );
}

function directorRoom(state: S_): SVGGElement {
  const s = OFFICE_SHAPES['director-room'];
  const m = s.map;
  const p = s.portrait;
  const agreed = flag(state, 'accepted') > 0;
  return g(
    { class: 'advc-director-room' },
    ...room('advc-di', '#5d5563', '#4a392c', 51),
    // A window onto the pavement: passing feet.
    path(box(560, 60, 360, 140), OAK_D),
    path(box(574, 74, 332, 112), FOG),
    line(rain(580, 76, 320, 108, 22, 52), '#dbe6ec', 2.5),
    path([[640, 0], [700, 6], [820, 2]].map(([x, y]) => `M${x!} ${186 + y!}v-52h20v36h24v16Z`).join(''), INK),
    line('M740 74V186', OAK_D, 9),
    // The map: two shores and a crumb of a city, pins along the coasts.
    path(box(m.x, m.y, m.w, m.h), '#a9bcc4', { stroke: OAK_D, 'stroke-width': 11 }),
    path(`M${m.x + 8} ${m.y + 8}H${m.x + 250}Q${m.x + 220} ${m.y + 70} ${m.x + 160} ${m.y + 90}T${m.x + 90} ${m.y + 190}T${m.x + 8} ${m.y + 230}Z`, '#cbb684', { stroke: INK, 'stroke-width': 3 }),
    path(`M${m.x + m.w - 8} ${m.y + m.h - 8}H${m.x + 190}Q${m.x + 210} ${m.y + 230} ${m.x + 270} ${m.y + 210}T${m.x + 330} ${m.y + 110}T${m.x + m.w - 8} ${m.y + 60}Z`, '#b99a86', { stroke: INK, 'stroke-width': 3 }),
    path(ell(m.x + 226, m.y + 156, 13, 10), PAPER, { stroke: INK, 'stroke-width': 3 }),
    line(range(9).map((i) => seg(m.x + 236 - i * 24, m.y + 58 + i * 18, m.x + 236 - i * 24, m.y + 40 + i * 18)).join('') + range(8).map((i) => seg(m.x + 222 + i * 20, m.y + 226 - i * 15, m.x + 222 + i * 20, m.y + 208 - i * 15)).join(''), INK, 2.5),
    path(range(9).map((i) => ell(m.x + 236 - i * 24, m.y + 38 + i * 18, 5, 5)).join('') + range(8).map((i) => ell(m.x + 222 + i * 20, m.y + 206 - i * 15, 5, 5)).join(''), '#a5402f'),
    line(`M${m.x} ${m.y + m.h}V${m.y}H${m.x + m.w}`, RIM, 3),
    // The founder from behind, and a bicycle.
    path(box(p.x, p.y, p.w, p.h), INK),
    path(box(p.x + 16, p.y + 16, p.w - 32, p.h - 32), '#cdbf9f'),
    path(box(p.x + 26, p.y + 26, p.w - 52, 60), '#a39577'),
    path(`M${p.x + 66} ${p.y + 210}Q${p.x + 60} ${p.y + 120} ${p.x + 88} ${p.y + 112}Q${p.x + 116} ${p.y + 120} ${p.x + 110} ${p.y + 210}Z` + ell(p.x + 88, p.y + 92, 15, 18) + `M${p.x + 68} ${p.y + 86}q20 -26 40 0Z`, '#5b5140'),
    line(ell(p.x + 122, p.y + 196, 20, 20) + ell(p.x + 158, p.y + 196, 20, 20) + `M${p.x + 122} ${p.y + 196}L${p.x + 136} ${p.y + 168}H${p.x + 152}L${p.x + 158} ${p.y + 196}`, '#5b5140', 4),
    line(`M${p.x} ${p.y + p.h}V${p.y}H${p.x + p.w}`, RIM, 3),
    // The fire.
    path(box(100, 520, 300, 210), '#6d6570', { stroke: INK, 'stroke-width': 5 }),
    path('M150 730V610Q250 540 350 610V730Z', INK),
    ellipse(250, 690, 260, 190, 'url(#advc-di-lamp)'),
    path('M190 724Q200 660 226 690Q236 630 256 676Q280 640 288 694Q306 676 312 724Z', '#ff9f4a', { stroke: '#ffe0a3', 'stroke-width': 3 }),
    // The director behind an empty desk, knitting.
    person(s.director.x + 115, 760, 440, DIRECTOR, 'advc-director'),
    path('M536 640H980L1020 690H496Z', OAK_L, { stroke: INK, 'stroke-width': 4 }),
    path(box(512, 690, 492, 170), OAK, { stroke: INK, 'stroke-width': 4 }),
    path(box(536, 712, 150, 60) + box(830, 712, 150, 60), 'none', { stroke: INK, 'stroke-width': 4, opacity: 0.6 }),
    path('M700 620q30 -18 60 0t60 0l-8 40q-52 18 -104 0Z', '#8d9298', { stroke: INK, 'stroke-width': 3 }),
    line('M690 636L772 598M832 636L744 598', PAPER, 6),
    path(ell(864, 660, 24, 20), '#8d9298', { stroke: INK, 'stroke-width': 3 }),
    line('M848 652q16 -12 32 0M846 664q18 12 36 0', INK, 2.5),
    // The grey letter, once it has been opened.
    knows(state, 'forged-offer') ? g({ class: 'advc-opened' }, path('M584 662l74 -12l10 32l-76 10Z', '#c4c8cc', { stroke: INK, 'stroke-width': 3 }), line('M598 666l46 -8M600 676l50 -8', INK, 2.5)) : g({}),
    door(s.door.x, s.door.y, s.door.w, s.door.h, agreed ? '#7a6a52' : '#5e5142', true),
    you(1160, 894, 400, who(state)),
    vignette('advc-di')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 2

function stampRoom(state: S_): SVGGElement {
  const s = PAPERS_SHAPES['stamp-room'];
  const o = s['old-permit'];
  const z = s.gazette;
  const done = got(state, 'permit');
  const ids = ['top', 'middle', 'bottom'] as const;
  return g(
    { class: 'advc-stamp-room' },
    ...room('advc-st', '#7a6550', '#46372b', 71),
    // Shelves full of stamps.
    path(box(640, 90, 560, 12) + box(640, 170, 560, 12), OAK_D),
    path(range(20).map((i) => box(652 + i * 27, 60 + hash(i, 72) * 8, 15, 30 - hash(i, 72) * 8) + box(652 + i * 27, 142, 15, 28)).join(''), OAK_L, { stroke: INK, 'stroke-width': 2 }),
    path(range(20).map((i) => ell(659.5 + i * 27, 56 + hash(i, 72) * 8, 8, 6) + ell(659.5 + i * 27, 138, 8, 6)).join(''), '#a5402f', { stroke: INK, 'stroke-width': 2 }),
    // Last year's permit: star, anchor, wave.
    path(box(o.x, o.y, o.w, o.h), PAPER, { stroke: BRASS, 'stroke-width': 11 }),
    line(writing(o.x + 24, o.y + 40, 90, 7, 20, 73), '#5a5242', 3),
    line(stampSign('star', o.x + 170, o.y + 46, 0.75) + stampSign('anchor', o.x + 170, o.y + 104, 0.75) + stampSign('wave', o.x + 170, o.y + 158, 0.75), '#8a2f35', 4),
    line(`M${o.x} ${o.y + o.h}V${o.y}H${o.x + o.w}`, RIM, 3),
    // The gazette: moon, anchor on its head.
    path(`M${z.x} ${z.y + 8}L${z.x + z.w} ${z.y}L${z.x + z.w - 6} ${z.y + z.h}L${z.x + 6} ${z.y + z.h - 6}Z`, '#ded6c2', { stroke: INK, 'stroke-width': 3 }),
    path(box(z.x + 18, z.y + 22, z.w - 36, 20), INK),
    line(writing(z.x + 18, z.y + 66, 70, 9, 17, 74) + writing(z.x + 18, z.y + 214, 150, 1), '#5a5242', 2.5),
    line(stampSign('moon', z.x + 142, z.y + 90, 0.85) + stampSign('anchor-down', z.x + 142, z.y + 160, 0.85), INK, 4.5),
    path(box(z.x + 94, z.y - 26, 14, 46), IRON_L, { stroke: INK, 'stroke-width': 3 }),
    line(`M${z.x} ${z.y + z.h}V${z.y + 8}L${z.x + z.w} ${z.y}`, RIM, 3),
    hangLamp('advc-st', 750, 210, 480, 420),
    // The press: a tower of three rings, a lever, the card underneath.
    path(box(596, 262, 26, 420) + box(878, 262, 26, 420) + box(580, 240, 340, 34), IRON, { stroke: INK, 'stroke-width': 4 }),
    ...ids.map((r) => {
      const b = s[`ring-${r}`];
      const n = flag(state, `ring-${r}`);
      const signs = RINGS[r] as readonly string[];
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      return g(
        { class: `advc-ring-${r}`, 'data-sign': signs[n] as string },
        path(`M${b.x + 6} ${b.y + 12}Q${cx} ${b.y - 8} ${b.x + b.w - 6} ${b.y + 12}V${b.y + b.h - 12}Q${cx} ${b.y + b.h + 8} ${b.x + 6} ${b.y + b.h - 12}Z`, BRASS, { stroke: BRASS_D, 'stroke-width': 4 }),
        path(box(cx - 46, b.y + 14, 92, b.h - 26), PAPER, { stroke: BRASS_D, 'stroke-width': 3 }),
        line(stampSign(signs[(n + 2) % 3] as string, b.x + 40, cy, 0.5) + stampSign(signs[(n + 1) % 3] as string, b.x + b.w - 40, cy, 0.5), BRASS_D, 3, { opacity: 0.7 }),
        line(stampSign(signs[n] as string, cx, cy + 1), INK, 5),
        done ? g({}) : line(`M${b.x + 6} ${b.y + 12}Q${cx} ${b.y - 8} ${b.x + b.w - 6} ${b.y + 12}`, RIM, 3.5)
      );
    }),
    path(box(590, 650, 320, 40), IRON, { stroke: INK, 'stroke-width': 4 }),
    path(box(560, 740, 380, 40) + box(590, 780, 40, 60) + box(870, 780, 40, 60), OAK, { stroke: INK, 'stroke-width': 4 }),
    done ? g({}) : path('M684 740l16 -22h112l12 22Z', PAPER, { stroke: INK, 'stroke-width': 3, class: 'advc-card' }),
    line('M904 664L986 600', IRON_L, 16),
    path(ell(992, 594, 19, 19), '#8a2f35', { stroke: INK, 'stroke-width': 4 }),
    line('M896 658L980 592', RIM, 3),
    person(s['stamp-cutter'].x + 105, 772, 440, CUTTER, 'advc-cutter'),
    // Her bench with ink pads.
    path(box(1206, 610, 120, 26) + box(1216, 636, 20, 140) + box(1296, 636, 20, 140), OAK_L, { stroke: INK, 'stroke-width': 4 }),
    path(box(1218, 590, 42, 20) + box(1270, 590, 42, 20), IRON, { stroke: INK, 'stroke-width': 3 }),
    path(box(1222, 588, 34, 8), '#4f6a94'),
    path(box(1274, 588, 34, 8), '#8a2f35'),
    door(s.street.x, s.street.y, s.street.w, s.street.h, '#5e5142', true),
    you(330, 894, 400, who(state)),
    vignette('advc-st')
  );
}

function tunerYard(state: S_): SVGGElement {
  const s = PAPERS_SHAPES['tuner-yard'];
  const b = s['sand-board'];
  const gone = got(state, 'tuning-fork');
  const forks = [['short', s['fork-short'], 60], ['middle', s['fork-middle'], 90], ['long', s['fork-long'], 124]] as const;
  const sand = knows(state, 'sand-lines') ? SAND.string : 0;
  const arch = (x: number, y: number, w: number, h: number): string => `M${x} ${y + h}V${y + 90}Q${x + w / 2} ${y - 40} ${x + w} ${y + 90}V${y + h}Z`;
  return g(
    { class: 'advc-tuner-yard' },
    defs(linear('advc-ty-sky', [[0, '#5d6c7c'], [1, '#a9b6bd']]), linear('advc-ty-ground', [[0, '#5a6066'], [1, '#2b3037']]), radial('advc-ty-lamp', LIGHT), radial('advc-ty-vig', VIG)),
    rect(0, 0, 1600, 900, 'url(#advc-ty-sky)'),
    // Back walls with windows, washing, a strip of sky.
    path('M0 0H330V760H0ZM330 150H1290V760H330ZM1290 0H1600V760H1290Z', '#6e6259'),
    line(masonry(0, 0, 330, 720, 44, 92, 81) + masonry(330, 150, 960, 570, 44, 92, 82) + masonry(1290, 0, 310, 720, 44, 92, 83), INK, 2.5, { opacity: 0.4 }),
    path('M310 150H1310V128H310Z', '#4a4440'),
    ...[[420, 190], [1130, 190], [100, 80], [1400, 90]].map(([x, y], i) => g({}, path(box(x!, y!, 90, 110), OAK_D), path(box(x! + 8, y! + 8, 74, 94), i % 2 === 0 ? '#f0c27a' : '#4b5a68'), line(`M${x! + 45} ${y! + 8}v94M${x! + 8} ${y! + 50}h74`, OAK_D, 5))),
    line('M330 236Q800 290 1290 226', INK, 3),
    path('M560 262h54l-4 70h-46ZM980 262h70v44h-70Z', '#c9cfd2', { stroke: INK, 'stroke-width': 2 }),
    rect(0, 740, 1600, 160, 'url(#advc-ty-ground)'),
    path(range(46).map((i) => ell(hash(i, 84) * 1600, 756 + hash(i, 85) * 136, 34, 9)).join(''), 'none', { stroke: INK, 'stroke-width': 2, opacity: 0.5 }),
    ellipse(1180, 852, 150, 15, '#8ea2b0', { opacity: 0.6 }),
    // Pianos under tarpaulins.
    path('M270 740V600Q280 560 330 560H400Q430 570 430 610V740ZM1080 640V520Q1090 480 1150 484H1240Q1290 492 1290 530V640Z', '#5f6b62', { stroke: INK, 'stroke-width': 4 }),
    line('M290 600q40 30 120 6M300 660q60 20 110 -4M1100 530q80 26 170 0M1104 590q80 20 170 -6', INK, 3, { opacity: 0.5 }),
    ellipse(640, 470, 460, 330, 'url(#advc-ty-lamp)'),
    // The rail with the forks: three lengths.
    path(box(360, 280, 430, 16), OAK_D),
    ...forks.map(([id, r, len]) => {
      const cx = r.x + r.w / 2;
      const away = gone && id === 'middle';
      return g({ class: `advc-fork-${id}`, 'data-here': away ? 0 : 1 }, away ? path(ell(cx, 304, 5, 5), IRON_L) : g({}, line(`M${cx} 296V318`, IRON_L, 6), line(`M${cx} 318V340M${cx - 17} ${344 + len}V352q0 -12 17 -12t17 12V${344 + len}`, IRON_L, 11), line(`M${cx - 22} ${344 + len}V352q0 -16 22 -17`, gone ? IRON : RIM, 2.5)));
    }),
    // The board: the string above, the sand on it — in as many lines as the string draws, once she has plucked it.
    path(`M${b.x} ${b.y + 120}L${b.x + 34} ${b.y + 20}H${b.x + b.w - 34}L${b.x + b.w} ${b.y + 120}Z`, OAK_L, { stroke: INK, 'stroke-width': 4 }),
    path(box(b.x + 20, b.y + 120, 20, 104) + box(b.x + b.w - 40, b.y + 120, 20, 104), OAK_D),
    g(
      { class: 'advc-sand', 'data-lines': sand },
      sand > 0
        ? path(range(sand).map((i) => { const x = b.x + 66 + (i * (b.w - 132)) / (sand - 1); return `M${x - 7} ${b.y + 34}h14l${r1((i - 1.5) * 5)} 72h-16Z`; }).join(''), '#ead9a6')
        : path(range(90).map((i) => ell(b.x + 50 + hash(i, 86) * (b.w - 100), b.y + 34 + hash(i, 87) * 74, 3, 2.4)).join(''), '#ead9a6')
    ),
    line(`M${b.x + 14} ${b.y + 8}H${b.x + b.w - 14}M${b.x + 14} ${b.y - 4}v26M${b.x + b.w - 14} ${b.y - 4}v26`, IRON_L, 5),
    line(`M${b.x} ${b.y + 120}L${b.x + 34} ${b.y + 20}H${b.x + b.w - 34}`, RIM, 3),
    // The old tuner on her chair, a blanket over her knees.
    path(box(880, 520, 160, 14) + box(886, 534, 14, 206) + box(1020, 534, 14, 206) + box(1026, 380, 14, 150), OAK_D),
    person(s['old-tuner'].x + 110, 752, 400, TUNER, 'advc-tuner'),
    path('M886 600Q960 570 1034 600L1052 716Q960 744 868 716Z', '#8a5a52', { stroke: INK, 'stroke-width': 3 }),
    line('M880 640q80 20 160 0M876 676q84 20 168 0M930 592l-8 132M990 592l8 132', '#d9b38a', 3),
    // The step with the felt shoes.
    path(box(1080, 760, 230, 40), '#8b8578', { stroke: INK, 'stroke-width': 4 }),
    got(state, 'felt-shoes') ? g({}) : g({ class: 'advc-felt' }, path('M1112 758V724h30q4 14 40 18v16ZM1200 758V724h30q4 14 40 18v16Z', '#b3aea1', { stroke: INK, 'stroke-width': 3 }), line('M1112 724h30M1200 724h30', RIM, 4)),
    // Two gateways: back to the workshop, on to the lamps of the hotel.
    path(arch(s.back.x, s.back.y, s.back.w, s.back.h), INK, { stroke: '#a59a8a', 'stroke-width': 13 }),
    path(box(s.back.x + 60, s.back.y + 200, 100, 220), '#c08a4a', { opacity: 0.7 }),
    line(arch(s.back.x, s.back.y, s.back.w, s.back.h), RIM, 2.5),
    path(arch(s.gate.x, s.gate.y, s.gate.w, s.gate.h), '#3b4756', { stroke: '#a59a8a', 'stroke-width': 13 }),
    path(box(s.gate.x + 40, s.gate.y + 180, 150, 230) + `M${s.gate.x + 30} ${s.gate.y + 180}h170l-20 -40h-130Z`, '#6a7280', { stroke: INK, 'stroke-width': 3 }),
    path(range(9).map((i) => box(s.gate.x + 54 + (i % 3) * 44, s.gate.y + 196 + Math.floor(i / 3) * 56, 26, 36)).join(''), '#ffd98a'),
    path(ell(s.gate.x + 40, s.gate.y + 440, 11, 11) + ell(s.gate.x + 190, s.gate.y + 440, 11, 11), '#fff1c4'),
    line(arch(s.gate.x, s.gate.y, s.gate.w, s.gate.h), RIM, 3),
    line(rain(340, 0, 940, 740, 46, 88, 30), '#dfe8ee', 2, { opacity: 0.45 }),
    you(330, 894, 380, who(state)),
    vignette('advc-ty')
  );
}

function hotelHall(state: S_): SVGGElement {
  const s = PAPERS_SHAPES['hotel-hall'];
  const passed = flag(state, 'porter-passed') > 0;
  const step = flag(state, 'porter-step');
  const letter = passed && !got(state, 'night-ticket');
  const p = s.piano;
  const v = s['revolving-door'];
  const px = passed ? 480 : s.porter.x + 110;
  const palm = (x: number, y: number, k: number): SVGGElement =>
    g({}, path(`M${x - 34 * k} ${y}l8 ${70 * k}h${52 * k}l8 ${-70 * k}Z`, BRASS, { stroke: BRASS_D, 'stroke-width': 3 }), line(range(7).map((i) => { const a = -Math.PI * (0.12 + i * 0.127); return `M${x} ${y}Q${r1(x + Math.cos(a) * 60 * k)} ${r1(y + Math.sin(a) * 150 * k)} ${r1(x + Math.cos(a) * 150 * k)} ${r1(y + Math.sin(a) * 120 * k)}`; }).join(''), '#4f7a55', 13 * k));
  const hand = passed ? 'aside' : (['hand', 'glance', 'remark'] as const)[step] ?? 'hand';
  return g(
    { class: 'advc-hotel-hall' },
    defs(linear('advc-ho-wall', [[0, '#5a4750'], [1, '#8a6f68']]), linear('advc-ho-floor', [[0, '#b9aca0'], [1, '#5c5450']]), radial('advc-ho-lamp', LIGHT), radial('advc-ho-vig', VIG)),
    rect(0, 0, 1600, 730, 'url(#advc-ho-wall)'),
    // Marble columns, a gallery, a chandelier.
    path(box(0, 96, 1600, 26), BRASS_D),
    line(range(33).map((i) => seg(i * 50, 40, i * 50, 96)).join('') + 'M0 40H1600', BRASS, 6),
    ...[420, 820, 1340].map((x) => g({}, path(box(x, 122, 74, 600), '#cbbdb0', { stroke: INK, 'stroke-width': 3 }), line(seg(x + 20, 140, x + 20, 706) + seg(x + 38, 140, x + 38, 706) + seg(x + 56, 140, x + 56, 706), '#8f8278', 3), path(box(x - 14, 122, 102, 24) + box(x - 14, 700, 102, 30), '#ded2c4', { stroke: INK, 'stroke-width': 3 }))),
    ellipse(800, 330, 720, 400, 'url(#advc-ho-lamp)'),
    line('M800 0V150M690 190Q800 260 910 190', BRASS, 8),
    path(range(5).map((i) => ell(700 + i * 50, 184 + Math.abs(2 - i) * -8 + 16, 11, 14)).join(''), '#fff1c4', { stroke: BRASS_D, 'stroke-width': 2 }),
    // Chequered floor.
    path('M0 730H1600V900H0Z', 'url(#advc-ho-floor)'),
    path(range(3).flatMap((r) => range(12).filter((c) => (c + r) % 2 === 0).map((c) => { const y0 = 730 + [0, 40, 96][r]!; const y1 = 730 + [40, 96, 170][r]!; const X = (i: number, y: number): number => r1(800 + (i - 6) * (120 + (y - 730) * 0.55)); return `M${X(c, y0)} ${y0}L${X(c + 1, y0)} ${y0}L${X(c + 1, y1)} ${y1}L${X(c, y1)} ${y1}Z`; })).join(''), '#5a4c4a', { opacity: 0.7 }),
    // The revolving door, rain behind it.
    path(`M${v.x} ${v.y + v.h}V${v.y + 40}Q${v.x + 150} ${v.y - 40} ${v.x + v.w} ${v.y + 40}V${v.y + v.h}Z`, '#3d4a58', { stroke: BRASS, 'stroke-width': 13 }),
    line(rain(v.x + 16, v.y + 50, v.w - 30, v.h - 60, 26, 91), '#a9bccb', 2.5, { opacity: 0.7 }),
    path(`M${v.x + 150} ${v.y + 20}V${v.y + v.h}M${v.x + 60} ${v.y + 60}V${v.y + v.h - 10}M${v.x + 240} ${v.y + 60}V${v.y + v.h - 10}`, 'none', { stroke: BRASS, 'stroke-width': 10 }),
    line(`M${v.x + 60} ${v.y + 330}H${v.x + 240}`, BRASS_L, 8),
    line(`M${v.x} ${v.y + v.h}V${v.y + 40}Q${v.x + 150} ${v.y - 40} ${v.x + v.w} ${v.y + 40}`, RIM, 3),
    palm(1480, 640, 1.2),
    palm(880, 610, 0.8),
    // The grand piano: lid, keys — the third from the top a little lower, or an envelope showing under it.
    path(`M${p.x} ${p.y + 150}Q${p.x + 20} ${p.y + 10} ${p.x + 200} ${p.y + 6}Q${p.x + 330} ${p.y} ${p.x + 410} ${p.y + 90}L${p.x + 420} ${p.y + 150}Z`, '#14161c', { stroke: INK, 'stroke-width': 4 }),
    line(`M${p.x + 60} ${p.y + 110}Q${p.x + 120} ${p.y + 40} ${p.x + 260} ${p.y + 36}`, '#59616f', 5),
    path(box(p.x - 6, p.y + 150, p.w + 10, 62), '#1d2028', { stroke: INK, 'stroke-width': 4 }),
    path(box(p.x + 14, p.y + 166, p.w - 30, 30), '#f2ecdd', { stroke: INK, 'stroke-width': 2 }),
    line(range(25).map((i) => seg(p.x + 29.6 + i * 15.6, p.y + 166, p.x + 29.6 + i * 15.6, p.y + 196)).join(''), INK, 2),
    path(range(24).filter((i) => ![2, 6, 9, 13, 16, 20, 23].includes(i)).map((i) => box(p.x + 25 + i * 15.6, p.y + 166, 9, 18)).join(''), INK),
    path(box(p.x + 357, p.y + 172, 15, 27), got(state, 'night-ticket') ? '#f2ecdd' : '#cfc6b2', { stroke: INK, 'stroke-width': 2, class: 'advc-key' }),
    letter ? path(`M${p.x + 350} ${p.y + 196}h34v14h-34Z`, '#c4c8cc', { stroke: INK, 'stroke-width': 2.5, class: 'advc-drop' }) : g({}),
    path(`M${p.x + 20} ${p.y + 212}l14 118h16l6 -118ZM${p.x + p.w - 60} ${p.y + 212}l6 118h16l14 -118ZM${p.x + 196} ${p.y + 212}h20v112h-20Z`, '#14161c'),
    path(box(p.x + 190, p.y + 318, 36, 10), BRASS),
    path(`M${p.x + 130} ${p.y + 268}h150v24h-150Z`, '#8a2f35', { stroke: INK, 'stroke-width': 3 }),
    line(`M${p.x - 6} ${p.y + 212}V${p.y + 150}H${p.x + p.w}`, RIM, 3),
    // The porter: in the way, asking with a hand, a glance, a remark; or one step aside.
    g(
      { class: 'advc-porter', 'data-asks': hand },
      person(px, 766, 430, PORTER, 'advc-porter-figure'),
      path([0, 1, 2, 3].map((i) => ell(px - 9, 480 + i * 42, 4.5, 4.5) + ell(px + 9, 480 + i * 42, 4.5, 4.5)).join(''), BRASS_L),
      hand === 'hand' ? g({}, line(`M${px - 58} 552L${px - 116} 566`, PORTER.coat, 32), path(`M${px - 158} 560q22 -12 44 -4v22q-24 8 -44 -6Z`, '#f4f1ea', { stroke: INK, 'stroke-width': 3 })) : g({}),
      hand === 'glance' ? line(`M${px - 14} 414L${px - 150} 700M${px - 128} 688l-24 18l-4 -30`, RIM, 4, { 'stroke-dasharray': '14 11' }) : g({}),
      hand === 'remark' ? g({}, path(`M${px + 60} 330h96q16 0 16 16v44q0 16 -16 16h-66l-26 24v-24h-4q-16 0 -16 -16v-44q0 -16 16 -16Z`, PAPER, { stroke: INK, 'stroke-width': 3 }), line(`M${px + 84} 388V350l36 -8v36` + ell(px + 77, 388, 8, 6) + ell(px + 113, 380, 8, 6), INK, 4)) : g({})
    ),
    you(passed ? 790 : 390, 896, 390, who(state)),
    vignette('advc-ho')
  );
}

const SCENES: Readonly<Record<string, (state: S_) => SVGGElement>> = {
  'sorting-room': sortingRoom,
  registry,
  'director-room': directorRoom,
  'stamp-room': stampRoom,
  'tuner-yard': tunerYard,
  'hotel-hall': hotelHall,
  platform,
  wagon,
  van,
  'bath-cabin': bathCabin,
  'pump-room': pumpRoom,
  'music-room': musicRoom,
  'tea-kitchen': teaKitchen,
  'long-corridor': longCorridor,
  'old-town': oldTown,
  kiosk,
  'cable-station': cableStation,
  'lighthouse-room': lighthouseRoom,
  'sea-chart': seaChart,
  'ice-house': iceHouse,
  'ferry-deck': ferryDeck,
  'ferry-saloon': ferrySaloon,
  'embassy-steps': embassySteps,
  cloakroom,
  gallery,
  'winter-garden': winterGarden,
  ballroom,
  'watch-bench': watchBench,
  'question-room': questionRoom,
  'night-room': nightRoom,
  'night-registry': nightRegistry,
  'lamp-registry': lampRegistry,
  'last-evening': lastEvening,
  'round-table': roundTable
};
export const SCENE_IDS = Object.keys(SCENES);

export const nobodyArt: ArtProvider = { render: (scene, state) => SCENES[scene.id]?.(state) ?? plainArt.render(scene, state) };
