/** Small pictures drawn as SVG in code: what a booster is, told by its shape. */
import type { BoosterKind } from './boosters';

const NS = 'http://www.w3.org/2000/svg';
export function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Readonly<Record<string, string | number>>, ...children: readonly SVGElement[]): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  el.append(...children);
  return el;
}

const line = { fill: 'none', stroke: '#1b1c20', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' } as const;
/** Drawings on a 48 × 48 field, dark outline, so they read on light and dark ground. */
const DRAWINGS: Readonly<Record<BoosterKind, () => SVGElement[]>> = {
  turbo: () => [
    svg('path', { ...line, fill: '#ff8a2a', d: 'M4 24c6-1 8-6 14-8-2 5-1 6 2 8-3 2-4 3-2 8-6-2-8-7-14-8z' }),
    svg('path', { ...line, fill: '#ffd23f', d: 'M17 8l14 16-14 16h8l14-16L25 8z' }),
    svg('path', { ...line, fill: '#ffd23f', d: 'M30 12l10 12-10 12h5l10-12L35 12z' })
  ],
  spring: () => [
    svg('path', { ...line, stroke: '#1b1c20', 'stroke-width': 8, d: 'M12 41h24L12 33h24L12 25h24L12 17h24' }),
    svg('path', { ...line, stroke: '#5fd08a', 'stroke-width': 4, d: 'M12 41h24L12 33h24L12 25h24L12 17h24' }),
    svg('path', { ...line, fill: '#f4f3ee', d: 'M24 2l8 9h-5v5h-6v-5h-5z' })
  ],
  oil: () => [
    svg('ellipse', { ...line, fill: '#3a3f4a', cx: 24, cy: 39, rx: 19, ry: 6 }),
    svg('path', { ...line, stroke: '#f4f3ee', fill: '#15161a', d: 'M24 4c7 10 11 15 11 21a11 11 0 0 1-22 0c0-6 4-11 11-21z' }),
    svg('path', { fill: 'none', stroke: '#9fd3ff', 'stroke-width': 3, 'stroke-linecap': 'round', d: 'M18 26a6 6 0 0 0 5 6' })
  ],
  rocket: () => [
    svg('path', { ...line, fill: '#ff8a2a', d: 'M12 36c-5 1-7 4-8 8 4-1 7-3 8-8z' }),
    svg('path', { ...line, fill: '#7f8b99', d: 'M16 24l-9 3 6 6zM24 32l-3 9-6-6z' }),
    svg('path', { ...line, fill: '#e0453a', d: 'M12 30C18 14 30 5 43 5c0 13-9 25-25 31z' }),
    svg('circle', { ...line, fill: '#dff0fb', cx: 30, cy: 18, r: 4.5 })
  ]
};

/** The picture of a booster (decoration: its name always stands beside it or in the button's label). */
export function boosterIcon(kind: BoosterKind): SVGSVGElement {
  return svg('svg', { viewBox: '0 0 48 48', 'aria-hidden': 'true', focusable: 'false', 'data-booster': kind }, ...DRAWINGS[kind]());
}
