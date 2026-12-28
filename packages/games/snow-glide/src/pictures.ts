/** Menu pictures as SVG drawn by code: a slope with its glider, the figures by their outline, skis and board. */
import type { FigureId } from './figures';
import { FIGURES } from './figures';
import type { GearId } from './gear';

const NS = 'http://www.w3.org/2000/svg';
const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
type Part = readonly [tag: string, attrs: Readonly<Record<string, string | number>>];
function svg(box: string, parts: readonly Part[]): SVGSVGElement {
  const el = document.createElementNS(NS, 'svg');
  el.setAttribute('viewBox', box);
  el.setAttribute('aria-hidden', 'true');
  for (const [tag, attrs] of parts) {
    const p = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) p.setAttribute(k, String(v));
    el.append(p);
  }
  return el;
}
const path = (d: string, fill: string, more: Readonly<Record<string, string | number>> = {}): Part => ['path', { d, fill, ...more }];

export function slopePicture(): SVGSVGElement {
  const tree = (x: number, y: number, s: number): Part[] => [0, 1, 2].flatMap((i): Part[] => {
    const [w, top] = [(9 - i * 2.2) * s, y - (i * 7 + 12) * s];
    return [path(`M${x - w} ${top + 12 * s}L${x} ${top}L${x + w} ${top + 12 * s}Z`, '#33594b'), path(`M${x - w * 0.55} ${top + 6.6 * s}L${x} ${top}L${x + w * 0.55} ${top + 6.6 * s}Z`, '#fff')];
  });
  return svg('0 0 400 150', [
    ['rect', { width: 400, height: 150, fill: '#f6bd8c' }],
    ['rect', { width: 400, height: 60, fill: '#8d9ccc', opacity: 0.55 }],
    path('M0 96L46 48L78 74L128 26L176 78L220 50L270 92L330 44L400 96V150H0Z', '#b9c3e0'),
    path('M128 26L112 42L126 40L134 52L142 40Z M330 44L318 55L330 54L338 62L346 57Z M46 48L36 58L46 57L54 64L60 59Z', '#fff'),
    path('M0 62C50 66 90 84 146 92L150 150H0Z', '#f4f7fc'),
    path('M146 92L158 150H138L128 104Z', '#77748a'),
    path('M158 150C210 138 250 134 300 126C340 120 370 120 400 122V150Z', '#dfe6f5'),
    ...tree(26, 84, 1.1), ...tree(58, 92, 1.25), ...tree(96, 104, 1.1), ...tree(350, 132, 1), ...tree(378, 134, 1.2),
    path('M196 62C206 36 252 36 262 62C246 52 212 52 196 62Z', '#e8743b', { stroke: '#2b2f3d', 'stroke-width': 1.5 }),
    path('M198 61L228 92L260 61M214 55L228 92L244 55', 'none', { stroke: '#2b2f3d', 'stroke-width': 1 }),
    ['circle', { cx: 228, cy: 97, r: 7.5, fill: '#e8743b', stroke: '#2b2f3d', 'stroke-width': 1.5 }],
    ['rect', { x: 217, y: 95, width: 5, height: 6, fill: '#ffd27a', stroke: '#2b2f3d' }],
    path('M296 126V112L307 103L318 112V126Z', '#7c4a35'),
    path('M293 113L307 101L321 113L318 115L307 106L296 115Z', '#fff'),
    ['rect', { x: 303, y: 114, width: 8, height: 7, fill: '#ffc56b' }]
  ]);
}

export function figurePicture(id: FigureId): SVGSVGElement {
  const f = FIGURES[id];
  const [fur, scarf, ink] = [hex(f.fur), hex(f.scarf), '#1f2430'];
  const line = { stroke: ink, 'stroke-width': 2, 'stroke-linejoin': 'round' } as const;
  const top: Record<FigureId, readonly Part[]> = {
    mika: [path('M31 38C31 16 69 16 69 38Z', scarf, line), path('M28 36H72V44H28Z', '#f3ead8', line), ['circle', { cx: 50, cy: 15, r: 7, fill: '#f3ead8', ...line }]],
    nilo: [path('M30 40C34 14 60 10 74 24C82 32 84 42 84 48C74 40 70 36 68 40Z', scarf, line), path('M28 37H71V45H28Z', '#f3ead8', line), path('M84 46L87 52L94 53L89 58L90 65L84 61L78 65L79 58L74 53L81 52Z', '#f3ead8', line)],
    tilda: [path('M34 34C16 26 6 40 8 60C18 62 30 52 36 42Z', fur, line), path('M66 34C84 26 94 40 92 60C82 62 70 52 64 42Z', fur, line)],
    odo: [path('M30 40L22 26L36 30L38 14L48 27L56 12L61 28L74 20L70 36L82 38L70 46Z', fur, line)]
  };
  return svg('0 0 100 100', [
    ...(id === 'tilda' ? top.tilda : []),
    path('M50 24C66 24 72 36 70 48C82 56 86 70 80 82C74 92 26 92 20 82C14 70 18 56 30 48C28 36 34 24 50 24Z', fur, line),
    ['ellipse', { cx: 50, cy: 73, rx: 19, ry: 14, fill: '#fff', opacity: 0.35 }],
    path('M28 50C40 58 60 58 72 50L73 58C60 66 40 66 27 58Z', scarf, line),
    ['ellipse', { cx: 42, cy: 43, rx: 3, ry: 4.4, fill: ink }],
    ['ellipse', { cx: 58, cy: 43, rx: 3, ry: 4.4, fill: ink }],
    ...(id === 'tilda' ? [] : top[id])
  ]);
}
export function gearPicture(id: GearId): SVGSVGElement {
  const line = { stroke: '#1f2430', 'stroke-width': 2, 'stroke-linejoin': 'round' } as const;
  if (id === 'ski') return svg('0 0 100 60', [20, 36].map((y) => path(`M6 ${y}H78C86 ${y} 90 ${y - 4} 94 ${y - 10}L97 ${y - 7}C92 ${y + 4} 86 ${y + 7} 78 ${y + 7}H6Z`, '#e8743b', line)));
  return svg('0 0 100 60', [path('M4 24C10 36 18 40 26 40H74C82 40 90 36 96 24L91 22C86 27 80 29 74 29H26C20 29 14 27 9 22Z', '#3fa39a', line), ['rect', { x: 32, y: 19, width: 11, height: 9, rx: 2, fill: '#1f2430' }], ['rect', { x: 57, y: 19, width: 11, height: 9, rx: 2, fill: '#1f2430' }]]);
}
