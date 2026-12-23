import { svg, type AdventureState } from '@wp/adventure-engine';

/**
 * Drawing kit of Adventure C: the "paper diorama" of the two older adventures (flat shapes, rim light, fine batched
 * lines), moved to a harbour city in the rain: fog blue, wet stone, brass, cream paper and one lamp green. Things you
 * can use carry a warm rim. People differ by hat, coat and tool, never by colour alone. No `<text>`, no randomness
 * (scatter uses a hash). Ids start with `advc-`.
 */
export type S_ = Readonly<AdventureState>;
export type Attrs = Record<string, string | number>;
export type Stop = readonly [number, string, number?];

export const g = (attrs: Attrs, ...children: SVGElement[]): SVGGElement => {
  const el = svg('g', attrs);
  el.append(...children);
  return el;
};
export const rect = (x: number, y: number, w: number, h: number, fill: string, extra: Attrs = {}): SVGElement => svg('rect', { x, y, width: w, height: h, fill, ...extra });
export const path = (d: string, fill: string, extra: Attrs = {}): SVGElement => svg('path', { d, fill, ...extra });
export const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string, extra: Attrs = {}): SVGElement => svg('ellipse', { cx, cy, rx, ry, fill, ...extra });
export const line = (d: string, color: string, width: number, extra: Attrs = {}): SVGElement => path(d, 'none', { stroke: color, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...extra });
const stops = (el: SVGElement, list: readonly Stop[]): SVGElement => {
  for (const [offset, color, opacity] of list) el.append(svg('stop', { offset, 'stop-color': color, 'stop-opacity': opacity ?? 1 }));
  return el;
};
export const linear = (id: string, list: readonly Stop[]): SVGElement => stops(svg('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }), list);
export const radial = (id: string, list: readonly Stop[]): SVGElement => stops(svg('radialGradient', { id }), list);
export const defs = (...children: SVGElement[]): SVGElement => {
  const d = svg('defs');
  d.append(...children);
  return d;
};

export const r1 = (v: number): number => Math.round(v * 10) / 10;
export const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
export const hash = (i: number, k = 0): number => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
export const seg = (x1: number, y1: number, x2: number, y2: number): string => `M${r1(x1)} ${r1(y1)}L${r1(x2)} ${r1(y2)}`;
export const ell = (cx: number, cy: number, rx: number, ry: number): string => `M${r1(cx - rx)} ${r1(cy)}a${r1(rx)} ${r1(ry)} 0 1 0 ${r1(rx * 2)} 0a${r1(rx)} ${r1(ry)} 0 1 0 ${r1(-rx * 2)} 0Z`;
export const box = (x: number, y: number, w: number, h: number): string => `M${r1(x)} ${r1(y)}h${r1(w)}v${r1(h)}h${r1(-w)}Z`;

// ── Palette ────────────────────────────────────────────────────────────────────────────────────────

export const INK = '#1b1f27';
export const RIM = '#f2d3a0';
export const PAPER = '#ece2c8';
export const PAPER_D = '#c9b98f';
export const BRASS = '#b9924a';
export const BRASS_D = '#5e4720';
export const BRASS_L = '#f0d690';
export const OAK = '#6e4f35';
export const OAK_D = '#38271a';
export const OAK_L = '#94704d';
export const IRON = '#343b45';
export const IRON_L = '#8b96a3';
export const FOG = '#8fa3b3';
export const LAMP = '#3f7d5c';
export const SKIN = '#dcb597';
export const LIGHT: readonly Stop[] = [[0, '#ffe0a3', 0.5], [0.4, '#ffc873', 0.17], [1, '#ffc873', 0]];
export const VIG: readonly Stop[] = [[0, '#000', 0], [0.62, '#000', 0], [1, '#000', 0.5]];

export const flag = (s: S_, f: string): number => s.flags[f] ?? 0;
export const has = (s: S_, item: string): boolean => s.items.includes(item);
export const got = (s: S_, item: string): boolean => s.items.includes(item) || s.used.includes(item);
export const knows = (s: S_, clue: string): boolean => s.clues.includes(clue);
export const vignette = (id: string, opacity = 1): SVGElement => rect(0, 0, 1600, 900, `url(#${id}-vig)`, { opacity });

// ── Surfaces ───────────────────────────────────────────────────────────────────────────────────────

/** Seams of boards: rows (or columns) with staggered joints, one path. */
export const boards = (x: number, y: number, w: number, h: number, size: number, seed: number, vertical = false): string => {
  const n = Math.floor((vertical ? w : h) / size);
  return range(n + 1).map((i) => {
    const at = i * size;
    const joint = hash(i, seed) * (vertical ? h : w);
    return vertical ? seg(x + at, y, x + at, y + h) + seg(x + at, y + joint, x + Math.min(w, at + size), y + joint) : seg(x, y + at, x + w, y + at) + seg(x + joint, y + at, x + joint, y + Math.min(h, at + size));
  }).join('');
};
/** Joints of a stone wall in running bond, one path. */
export const masonry = (x: number, y: number, w: number, h: number, rowH: number, stone: number, seed: number): string =>
  range(Math.ceil(h / rowH)).map((i) => {
    const yy = y + i * rowH;
    const off = (i % 2) * stone * 0.5 + hash(i, seed) * stone * 0.2;
    return seg(x, yy, x + w, yy) + range(Math.floor((w - off) / stone) + 1).map((k) => (off + k * stone > 0 && off + k * stone < w ? seg(x + off + k * stone, yy, x + off + k * stone, Math.min(y + h, yy + rowH)) : '')).join('');
  }).join('');
/** A room: back wall, skirting, board floor, soft lamp light. */
export function room(id: string, wall: string, floor: string, seed: number, opts: { readonly stone?: boolean; readonly foot?: number } = {}): SVGElement[] {
  const foot = opts.foot ?? 730;
  return [
    defs(radial(`${id}-lamp`, LIGHT), radial(`${id}-vig`, VIG), linear(`${id}-floor`, [[0, floor], [1, INK]])),
    rect(0, 0, 1600, foot, wall),
    opts.stone ? line(masonry(0, 0, 1600, foot, 62, 132, seed), INK, 3, { opacity: 0.45 }) : line(range(17).map((i) => seg(i * 100, 0, i * 100, foot)).join(''), INK, 2, { opacity: 0.28 }),
    opts.stone ? g({}) : path(box(0, foot - 210, 1600, 14), OAK_D),
    rect(0, foot, 1600, 900 - foot, `url(#${id}-floor)`),
    line(boards(0, foot, 1600, 900 - foot, 34, seed + 1), INK, 3, { opacity: 0.6 }),
    rect(0, foot - 16, 1600, 16, OAK_D)
  ];
}
/** A door with four panels; the rim says it can be used. */
export const door = (x: number, y: number, w: number, h: number, wood: string, glass = false): SVGGElement =>
  g(
    {},
    path(box(x, y, w, h), OAK_D),
    path(box(x + 14, y + 14, w - 28, h - 14), wood, { stroke: INK, 'stroke-width': 3 }),
    glass ? path(box(x + 40, y + 46, w - 80, h * 0.4), '#b9c9cf', { stroke: INK, 'stroke-width': 5 }) : path(box(x + 40, y + 46, w / 2 - 50, h * 0.36) + box(x + w / 2 + 10, y + 46, w / 2 - 50, h * 0.36), 'none', { stroke: INK, 'stroke-width': 5, opacity: 0.6 }),
    path(box(x + 40, y + h * 0.56, w / 2 - 50, h * 0.34) + box(x + w / 2 + 10, y + h * 0.56, w / 2 - 50, h * 0.34), 'none', { stroke: INK, 'stroke-width': 5, opacity: 0.6 }),
    path(ell(x + w - 36, y + h * 0.52, 10, 10), BRASS, { stroke: BRASS_D, 'stroke-width': 3 }),
    line(`M${x} ${y + h}V${y}H${x + w}`, RIM, 3)
  );
/** A table: top in slight perspective, two legs. */
export const table = (x: number, y: number, w: number, h: number, wood = OAK_L): SVGGElement =>
  g({}, ellipse(x + w / 2, y + h + 6, w * 0.5, 13, INK, { opacity: 0.4 }), path(box(x + 24, y + 30, 26, h - 30) + box(x + w - 50, y + 30, 26, h - 30), OAK_D), path(`M${x + 34} ${y - 34}H${x + w - 34}L${x + w} ${y + 8}H${x}Z`, wood, { stroke: INK, 'stroke-width': 4 }), path(box(x, y + 8, w, 26), OAK, { stroke: INK, 'stroke-width': 4 }));
/** A green-shaded lamp hanging from the ceiling. */
export const hangLamp = (id: string, x: number, y: number, rx = 380, ry = 330): SVGGElement =>
  g({}, line(seg(x, 0, x, y - 40), INK, 6), ellipse(x, y + 130, rx, ry, `url(#${id}-lamp)`), path(`M${x - 74} ${y + 22}Q${x - 60} ${y - 40} ${x} ${y - 44}T${x + 74} ${y + 22}Z`, LAMP, { stroke: INK, 'stroke-width': 4 }), path(ell(x, y + 24, 30, 11), '#fff1c4'));
/** Lines of writing: short wavy strokes. */
export const writing = (x: number, y: number, w: number, rows: number, gap = 14, seed = 1): string =>
  range(rows).map((i) => { const n = Math.max(1, Math.floor((w * (0.6 + hash(i, seed) * 0.4)) / 20)); return `M${r1(x)} ${r1(y + i * gap)}` + range(n).map(() => 'q5 -5 10 0t10 0').join(''); }).join('');

// ── People ─────────────────────────────────────────────────────────────────────────────────────────

export interface Person {
  readonly coat: string;
  readonly trim: string;
  readonly hair: string;
  readonly hat?: 'cap' | 'tall' | 'scarf';
  readonly apron?: string;
  readonly cape?: string;
  readonly glasses?: boolean;
  readonly sleeves?: string;
}
/** Somebody of the city, standing and facing you: `h` is the height, `foot` the ground. */
export function person(x: number, foot: number, h: number, p: Person, cls: string): SVGGElement {
  const k = h / 300;
  const X = (v: number): number => r1(x + v * k);
  const Y = (v: number): number => r1(foot - v * k);
  return g(
    { class: cls },
    ellipse(x, foot + 2, 76 * k, 10 * k, INK, { opacity: 0.35 }),
    path(`M${X(-27)} ${Y(0)}h${r1(22 * k)}V${Y(70)}h${r1(-22 * k)}ZM${X(5)} ${Y(0)}h${r1(22 * k)}V${Y(70)}h${r1(-22 * k)}Z`, '#262428'),
    path(`M${X(-50)} ${Y(56)}Q${X(-46)} ${Y(150)} ${X(-36)} ${Y(220)}Q${X(0)} ${Y(238)} ${X(36)} ${Y(220)}Q${X(46)} ${Y(150)} ${X(50)} ${Y(56)}Q${X(0)} ${Y(46)} ${X(-50)} ${Y(56)}Z`, p.coat, { stroke: INK, 'stroke-width': 2.5 }),
    p.apron ? path(`M${X(-28)} ${Y(60)}L${X(-22)} ${Y(186)}H${X(22)}L${X(28)} ${Y(60)}Z`, p.apron, { stroke: INK, 'stroke-width': 2 }) : line(`M${X(0)} ${Y(206)}V${Y(56)}M${X(-14)} ${Y(222)}L${X(0)} ${Y(198)}L${X(14)} ${Y(222)}`, INK, 3, { opacity: 0.55 }),
    line(`M${X(-36)} ${Y(208)}Q${X(-62)} ${Y(162)} ${X(-46)} ${Y(116)}M${X(36)} ${Y(208)}Q${X(62)} ${Y(162)} ${X(46)} ${Y(116)}`, p.coat, r1(23 * k)),
    p.sleeves ? line(`M${X(-57)} ${Y(158)}Q${X(-56)} ${Y(138)} ${X(-47)} ${Y(118)}M${X(57)} ${Y(158)}Q${X(56)} ${Y(138)} ${X(47)} ${Y(118)}`, p.sleeves, r1(25 * k)) : g({}),
    path(ell(X(-45), Y(108), 10 * k, 11 * k) + ell(X(45), Y(108), 10 * k, 11 * k), SKIN),
    p.cape ? path(`M${X(-62)} ${Y(130)}Q${X(-50)} ${Y(226)} ${X(0)} ${Y(238)}T${X(62)} ${Y(130)}Q${X(30)} ${Y(116)} ${X(0)} ${Y(120)}T${X(-62)} ${Y(130)}Z`, p.cape, { stroke: INK, 'stroke-width': 2.5 }) : line(`M${X(-20)} ${Y(228)}Q${X(0)} ${Y(214)} ${X(20)} ${Y(228)}`, p.trim, r1(11 * k)),
    ellipse(x, Y(260), 24 * k, 30 * k, SKIN),
    path(`M${X(-26)} ${Y(258)}Q${X(-32)} ${Y(298)} ${X(0)} ${Y(298)}T${X(26)} ${Y(258)}Q${X(18)} ${Y(280)} ${X(0)} ${Y(280)}T${X(-26)} ${Y(258)}Z`, p.hair),
    p.hat === 'cap'
      ? path(`M${X(-31)} ${Y(276)}Q${X(-30)} ${Y(306)} ${X(4)} ${Y(306)}T${X(32)} ${Y(280)}L${X(46)} ${Y(272)}H${X(-31)}Z`, p.trim, { stroke: INK, 'stroke-width': 2.5 })
      : p.hat === 'tall'
        ? path(`M${X(-24)} ${Y(278)}L${X(-28)} ${Y(338)}H${X(28)}L${X(24)} ${Y(278)}Z` + `M${X(-32)} ${Y(284)}H${X(32)}V${Y(274)}H${X(-32)}Z`, p.trim, { stroke: INK, 'stroke-width': 2.5 })
        : p.hat === 'scarf'
          ? path(`M${X(-32)} ${Y(232)}Q${X(-40)} ${Y(302)} ${X(0)} ${Y(304)}T${X(32)} ${Y(232)}Q${X(24)} ${Y(284)} ${X(0)} ${Y(286)}T${X(-32)} ${Y(232)}Z`, p.trim, { stroke: INK, 'stroke-width': 2.5 })
          : g({}),
    p.glasses ? line(ell(X(-10), Y(258), 8 * k, 8 * k) + ell(X(10), Y(258), 8 * k, 8 * k) + seg(X(-2), Y(258), X(2), Y(258)), INK, 2.5) : g({}),
    path(ell(X(-9), Y(258), 2.6 * k, 3.2 * k) + ell(X(9), Y(258), 2.6 * k, 3.2 * k), INK),
    line(`M${X(40)} ${Y(214)}Q${X(56)} ${Y(160)} ${X(52)} ${Y(62)}`, RIM, 2.2, { opacity: 0.6 })
  );
}
/**
 * You, seen from behind (no face, no gender): as yourself bareheaded in a cardigan with sleeve protectors; as the piano
 * tuner in a turned coat, flat cap and felt shoes, a roll of tools under the arm; as a guest of the spa in a bathrobe
 * with a belt, slippers, a towel wound round the head; as the line inspector in a short jacket with a stiff cap and pliers at
 * the belt; as a guest of the ball in a wide cloak with a high collar.
 */
export function you(x: number, foot: number, h: number, as: Look): SVGGElement {
  const k = h / 300;
  const X = (v: number): number => r1(x + v * k);
  const Y = (v: number): number => r1(foot - v * k);
  const long = as !== 'clerk' && as !== 'inspector';
  const coat = { clerk: '#7c7263', tuner: '#46563f', guest: '#e6e2d6', inspector: '#3f5878', dancer: '#5a2f45' }[as];
  const shoe = { clerk: '#1c1a1b', tuner: '#a9a59b', guest: '#d9c7a0', inspector: '#1c1a1b', dancer: '#14161c' }[as];
  return g(
    { class: 'advc-you', 'data-as': as },
    ellipse(x, foot + 2, 70 * k, 9 * k, INK, { opacity: 0.35 }),
    path(`M${X(-25)} ${Y(8)}h${r1(21 * k)}V${Y(90)}h${r1(-21 * k)}ZM${X(4)} ${Y(8)}h${r1(21 * k)}V${Y(90)}h${r1(-21 * k)}Z`, as === 'guest' ? '#c99f80' : '#2b2d35'),
    path(`M${X(-31)} ${Y(-2)}h${r1(29 * k)}v${r1(-16 * k)}h${r1(-25 * k)}ZM${X(31)} ${Y(-2)}h${r1(-29 * k)}v${r1(-16 * k)}h${r1(25 * k)}Z`, shoe),
    path(long ? `M${X(-50)} ${Y(46)}Q${X(-44)} ${Y(160)} ${X(-34)} ${Y(222)}Q${X(0)} ${Y(240)} ${X(34)} ${Y(222)}Q${X(44)} ${Y(160)} ${X(50)} ${Y(46)}Z` : `M${X(-38)} ${Y(82)}Q${X(-40)} ${Y(170)} ${X(-34)} ${Y(222)}Q${X(0)} ${Y(240)} ${X(34)} ${Y(222)}Q${X(40)} ${Y(170)} ${X(38)} ${Y(82)}Z`, coat, { stroke: INK, 'stroke-width': 2.5 }),
    line(as === 'tuner' ? `M${X(0)} ${Y(222)}V${Y(48)}M${X(-24)} ${Y(120)}H${X(24)}` : as === 'guest' ? `M${X(-42)} ${Y(134)}Q${X(0)} ${Y(124)} ${X(42)} ${Y(134)}M${X(6)} ${Y(130)}l${r1(10 * k)} ${r1(46 * k)}M${X(2)} ${Y(130)}l${r1(-8 * k)} ${r1(40 * k)}` : `M${X(-34)} ${Y(92)}H${X(34)}`, INK, as === 'guest' ? 5 : 3, { opacity: 0.5 }),
    line(`M${X(-34)} ${Y(208)}Q${X(-60)} ${Y(162)} ${X(-46)} ${Y(116)}M${X(34)} ${Y(208)}Q${X(60)} ${Y(162)} ${X(46)} ${Y(116)}`, coat, r1(22 * k)),
    as === 'tuner'
      ? path(`M${X(30)} ${Y(150)}h${r1(44 * k)}v${r1(34 * k)}h${r1(-44 * k)}Z`, '#7a5a3c', { stroke: INK, 'stroke-width': 2.5 })
      : as === 'clerk'
        ? line(`M${X(-56)} ${Y(158)}Q${X(-55)} ${Y(138)} ${X(-47)} ${Y(118)}M${X(56)} ${Y(158)}Q${X(55)} ${Y(138)} ${X(47)} ${Y(118)}`, INK, r1(24 * k))
        : g({}),
    path(ell(X(-45), Y(108), 9 * k, 10 * k) + ell(X(45), Y(108), 9 * k, 10 * k), '#c99f80'),
    path(ell(X(0), Y(258), 25 * k, 31 * k), '#5a4636', { stroke: INK, 'stroke-width': 2 }),
    as === 'tuner'
      ? path(`M${X(-33)} ${Y(264)}Q${X(-32)} ${Y(306)} ${X(0)} ${Y(306)}T${X(33)} ${Y(264)}Q${X(0)} ${Y(276)} ${X(-33)} ${Y(264)}Z`, '#5e5648', { stroke: INK, 'stroke-width': 2.5 })
      : as === 'guest'
        ? path(`M${X(-30)} ${Y(252)}Q${X(-40)} ${Y(312)} ${X(2)} ${Y(320)}T${X(30)} ${Y(252)}Q${X(0)} ${Y(240)} ${X(-30)} ${Y(252)}ZM${X(-26)} ${Y(276)}Q${X(0)} ${Y(262)} ${X(20)} ${Y(306)}`, '#f3f0e6', { stroke: INK, 'stroke-width': 2.5 })
        : as === 'inspector'
          ? g({}, path(`M${X(-34)} ${Y(262)}L${X(-38)} ${Y(300)}Q${X(0)} ${Y(316)} ${X(38)} ${Y(300)}L${X(34)} ${Y(262)}Q${X(0)} ${Y(274)} ${X(-34)} ${Y(262)}Z`, '#26384f', { stroke: INK, 'stroke-width': 2.5 }), line(`M${X(-34)} ${Y(270)}Q${X(0)} ${Y(282)} ${X(34)} ${Y(270)}`, BRASS_L, 3.5), line(`M${X(42)} ${Y(104)}l${r1(-7 * k)} ${r1(34 * k)}M${X(42)} ${Y(104)}l${r1(9 * k)} ${r1(34 * k)}M${X(42)} ${Y(104)}l${r1(-5 * k)} ${r1(-16 * k)}M${X(42)} ${Y(104)}l${r1(6 * k)} ${r1(-16 * k)}`, IRON_L, 4))
          : as === 'dancer'
            ? g({}, path(`M${X(-44)} ${Y(196)}Q${X(-66)} ${Y(90)} ${X(-60)} ${Y(22)}Q${X(0)} ${Y(4)} ${X(60)} ${Y(22)}Q${X(66)} ${Y(90)} ${X(44)} ${Y(196)}Q${X(34)} ${Y(236)} ${X(0)} ${Y(240)}T${X(-44)} ${Y(196)}Z`, coat, { stroke: INK, 'stroke-width': 2.5 }), line(`M${X(-22)} ${Y(214)}Q${X(-34)} ${Y(110)} ${X(-30)} ${Y(20)}M${X(22)} ${Y(214)}Q${X(34)} ${Y(110)} ${X(30)} ${Y(20)}M${X(0)} ${Y(220)}V${Y(14)}`, INK, 2.5, { opacity: 0.5 }), path(`M${X(-34)} ${Y(214)}L${X(-42)} ${Y(258)}Q${X(0)} ${Y(232)} ${X(42)} ${Y(258)}L${X(34)} ${Y(214)}Q${X(0)} ${Y(226)} ${X(-34)} ${Y(214)}Z`, '#d9b04a', { stroke: INK, 'stroke-width': 2.5 }))
            : g({}),
    line(`M${X(37)} ${Y(214)}Q${X(48)} ${Y(160)} ${X(long ? 48 : 38)} ${Y(long ? 54 : 86)}`, RIM, 2.2, { opacity: 0.6 })
  );
}

// ── The cast that returns in later chapters ────────────────────────────────────────────────────────

export const MESSENGER: Person = { coat: '#4d5663', trim: '#2f3a4c', hair: '#d9d7d2', hat: 'cap', cape: '#5d6b7c' };
export const REGISTRAR: Person = { coat: '#5a5145', trim: PAPER, hair: '#8b8378', glasses: true, sleeves: INK };
export const DIRECTOR: Person = { coat: '#4a3f52', trim: '#c9b06a', hair: '#c9c4ba' };
export const CUTTER: Person = { coat: '#6d4a3a', trim: '#c96a4a', hair: '#7a3b26', apron: '#4f6a94' };
export const TUNER: Person = { coat: '#5d5a4a', trim: '#8a6b7a', hair: '#e2dfd8', hat: 'scarf' };
/** The lady in grey gloves, the man with the newspaper, the consul of Leeward. */
export const LADY: Person = { coat: '#5c4a5e', trim: '#8d8f96', hair: '#4b3a36' };
export const READER: Person = { coat: '#7d8288', trim: '#5b6066', hair: '#54483c', hat: 'cap' };
export const CONSUL: Person = { coat: '#7a3f4c', trim: '#c9b06a', hair: '#e6e3dc' };
export const PORTER: Person = { coat: '#3c2f4a', trim: '#8a2f35', hair: '#3a2c22', hat: 'tall' };

/** Rain on glass or in the air: short slanting strokes, one path. */
export const rain = (x: number, y: number, w: number, h: number, n: number, seed: number, len = 26): string => range(n).map((i) => { const a = x + hash(i, seed) * w; const b = y + hash(i, seed + 1) * (h - len); return seg(a, b, a - len * 0.25, b + len); }).join('');
/** Who you pass for in the picture. */
export type Look = 'clerk' | 'tuner' | 'guest' | 'inspector' | 'dancer';
const BALL_LOOKS: readonly (Look | undefined)[] = [undefined, 'dancer', 'inspector', 'tuner'];
export const who = (s: S_): Look => (flag(s, 'ball-done') > 0 ? 'clerk' : BALL_LOOKS[flag(s, 'ball-cover')] ?? (flag(s, 'guest-cover') > 0 ? 'guest' : flag(s, 'tuner-cover') > 0 ? 'tuner' : 'clerk'));
