/**
 * Chess pieces drawn in code (original simple shapes on a 45 × 45 grid, no font and no third-party set).
 * Every piece has a strong outline (`.ch-body`) and light or dark inner lines (`.ch-detail`), so it reads on
 * light and dark squares, in both colour schemes and in forced-colours mode. Colours come from CSS
 * (`--ch-piece-fill`, `--ch-piece-line`, `--ch-piece-detail`), set per colour in styles.css.
 * Pieces are decorative (`aria-hidden`): the square button carries the accessible name.
 */

const NS = 'http://www.w3.org/2000/svg';

interface Shape {
  /** Filled and outlined body parts. */
  body: string[];
  /** Circles of the body: [cx, cy, r]. */
  dots?: [number, number, number][];
  /** Inner lines in the contrast colour. */
  detail?: string[];
}

/** Base plinth shared by all pieces. */
const BASE = 'M10.5 39.5 L34.5 39.5 L34.5 36.5 Q34.5 34 32 34 L13 34 Q10.5 34 10.5 36.5 Z';

/** Index = piece type (1 pawn … 6 king), like `pos.board` values. */
const SHAPES: readonly (Shape | null)[] = [
  null,
  // Pawn: round head, collar, flared foot.
  {
    body: [BASE, 'M15.5 34 C15.5 28 18.5 24.5 20.5 22 L24.5 22 C26.5 24.5 29.5 28 29.5 34 Z', 'M17 22.5 L28 22.5 L28 19.5 L17 19.5 Z'],
    dots: [[22.5, 13.5, 5.5]]
  },
  // Knight: a horse's head facing left, with an eye and a mane line.
  {
    body: [BASE, 'M13.5 34 L17.5 25 C14.5 25.5 11.5 24.5 10 22.5 C8.8 20.8 9.6 18.6 11.5 17.4 L18.5 12.2 L20 6.5 L23.2 10.2 C30.5 11 34.5 18 33 27 L32 34 Z'],
    detail: ['M24.5 12.8 C28.8 15 30.6 20.2 29.6 27.5', 'M12.2 21.2 L14.6 20.4'],
    dots: []
  },
  // Bishop: mitre with a slit and a small ball on top.
  {
    body: [BASE, 'M22.5 8.5 C28.5 13 31 19.5 28.3 26 L30 34 L15 34 L16.7 26 C14 19.5 16.5 13 22.5 8.5 Z', 'M15.5 28.5 L29.5 28.5 L29.5 25.8 L15.5 25.8 Z'],
    dots: [[22.5, 6.3, 2.4]],
    detail: ['M25.2 13.6 L20.4 20.6']
  },
  // Rook: a tower with three merlons.
  {
    body: [
      BASE,
      'M15 34 L16.3 19.5 L28.7 19.5 L30 34 Z',
      'M12 19.5 L33 19.5 L33 10.5 L29 10.5 L29 13.5 L25 13.5 L25 10.5 L20 10.5 L20 13.5 L16 13.5 L16 10.5 L12 10.5 Z'
    ],
    detail: ['M16.6 24 L28.4 24']
  },
  // Queen: a crown with five points, each with a ball.
  {
    body: [BASE, 'M12.5 34 L10 15 L16.6 24 L16.5 11.5 L21 22 L22.5 9.5 L24 22 L28.5 11.5 L28.4 24 L35 15 L32.5 34 Z'],
    dots: [
      [10, 14, 2.3],
      [16.5, 10.6, 2.3],
      [22.5, 8.4, 2.3],
      [28.5, 10.6, 2.3],
      [35, 14, 2.3]
    ],
    detail: ['M13.3 29.5 L31.7 29.5']
  },
  // King: a bell-shaped body under a cross.
  {
    body: [
      BASE,
      'M13 34 C10.5 26 13.5 20.5 22.5 20.5 C31.5 20.5 34.5 26 32 34 Z',
      'M19.5 21 L25.5 21 L25.5 17.5 L19.5 17.5 Z',
      'M21 17.5 L24 17.5 L24 12.5 L27.5 12.5 L27.5 9.5 L24 9.5 L24 5.5 L21 5.5 L21 9.5 L17.5 9.5 L17.5 12.5 L21 12.5 Z'
    ],
    detail: ['M14 29.3 L31 29.3']
  }
];

const el = <K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string>): SVGElementTagNameMap[K] => {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
};

/** A piece as an SVG (`type` 1–6, `white` = colour). The caller adds classes for colour and size. */
export function pieceSvg(type: number, white: boolean): SVGSVGElement {
  const svg = el('svg', { viewBox: '3.5 3 38 38', class: `ch-piece ${white ? 'is-white' : 'is-black'}`, 'aria-hidden': 'true', focusable: 'false' });
  const shape = SHAPES[type];
  if (!shape) return svg;
  for (const d of shape.body) svg.append(el('path', { class: 'ch-body', d }));
  for (const [cx, cy, r] of shape.dots ?? []) svg.append(el('circle', { class: 'ch-body', cx: String(cx), cy: String(cy), r: String(r) }));
  for (const d of shape.detail ?? []) svg.append(el('path', { class: 'ch-detail', d }));
  if (type === 2) svg.append(el('circle', { class: 'ch-eye', cx: '19.6', cy: '15.2', r: '1.3' }));
  return svg;
}
