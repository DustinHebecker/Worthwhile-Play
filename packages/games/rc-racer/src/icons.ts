/** Small pictures drawn as SVG in code: what a booster is, told by its shape. */
import type { BoosterKind } from './boosters';
import type { CarId } from './cars';

const NS = 'http://www.w3.org/2000/svg';
export function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Readonly<Record<string, string | number>>, ...children: readonly SVGElement[]): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  el.append(...children);
  return el;
}

const line = { fill: 'none', stroke: '#1b1c20', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' } as const;
/** A pointed tooth outwards at an angle, from radius `a` to `b`. */
const spoke = (angle: number, a: number, b: number, half: number): string => {
  const at = (r: number, t: number) => `${(24 + r * Math.cos(t)).toFixed(1)} ${(24 + r * Math.sin(t)).toFixed(1)}`;
  return `M${at(a, angle - half)}L${at(b, angle)}L${at(a, angle + half)}Z`;
};
/** A car close behind another one, with the air that runs round both. */
const DRAFT = (): SVGElement[] => [
  svg('path', { ...line, stroke: '#1b1c20', 'stroke-width': 7, d: 'M4 12h30c6 0 8 3 10 6M4 36h30c6 0 8-3 10-6' }),
  svg('path', { ...line, stroke: '#9fd3ff', 'stroke-width': 3.5, d: 'M4 12h30c6 0 8 3 10 6M4 36h30c6 0 8-3 10-6' }),
  svg('path', { ...line, fill: '#ffd23f', d: 'M5 19h11l4 3v4l-4 3H5z' }),
  svg('path', { ...line, fill: '#f4f3ee', d: 'M26 19h11l4 3v4l-4 3H26z' })
];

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
  ],
  // A car's wheel with coarse tread that bites into the ground: the spokes tell it from a cog.
  spikes: () => [
    svg('path', { ...line, fill: '#a9774a', d: 'M2 40h9l3 4 4-4h12l4 4 3-4h9v7H2z' }),
    svg('path', { ...line, fill: '#c9d3dc', d: Array.from({ length: 12 }, (_, k) => spoke((k * Math.PI) / 6, 16, 21.5, 0.13)).join('') }),
    svg('circle', { ...line, fill: '#2b2f38', cx: 24, cy: 24, r: 17.5 }),
    svg('circle', { ...line, fill: '#f4f3ee', cx: 24, cy: 24, r: 10.5 }),
    svg('path', { ...line, stroke: '#e0453a', 'stroke-width': 3.6, d: Array.from({ length: 5 }, (_, k) => `M24 24L${(24 + 8.6 * Math.sin((k * 2 * Math.PI) / 5)).toFixed(1)} ${(24 - 8.6 * Math.cos((k * 2 * Math.PI) / 5)).toFixed(1)}`).join('') }),
    svg('circle', { fill: '#1b1c20', cx: 24, cy: 24, r: 2.6 })
  ],
  // A car seen from above inside a thick foam ring.
  bumper: () => [
    svg('ellipse', { ...line, fill: '#49a7e8', cx: 24, cy: 24, rx: 21, ry: 16 }),
    svg('ellipse', { ...line, fill: '#f4f3ee', cx: 24, cy: 24, rx: 13, ry: 8.5 }),
    svg('path', { ...line, fill: '#ffd23f', d: 'M15 20h13l5 2v4l-5 2H15z' })
  ],
  // A fan on its foot blows a car away.
  fan: () => [
    svg('path', { ...line, fill: '#7f8b99', d: 'M11 34h6l1 7h5v4H5v-4h5z' }),
    svg('circle', { ...line, fill: '#dff0fb', cx: 14, cy: 21, r: 13 }),
    ...[0, 1, 2].map((k) => svg('path', { ...line, 'stroke-width': 1.6, fill: '#49a7e8', transform: `rotate(${k * 120} 14 21)`, d: 'M14 21c-5-3-5-9 0-10.5 4 1.5 3.5 7 0 10.5z' })),
    svg('circle', { ...line, 'stroke-width': 1.6, fill: '#e0453a', cx: 14, cy: 21, r: 2.6 }),
    svg('path', { ...line, stroke: '#49a7e8', 'stroke-width': 3.2, d: 'M29 11h7M30 18h4M29 40h9' }),
    svg('path', { ...line, fill: '#ffd23f', d: 'M31 31l2-5h7l3 5h3v4H30v-4z' }),
    svg('circle', { fill: '#1b1c20', cx: 34, cy: 35.5, r: 2.8 }),
    svg('circle', { fill: '#1b1c20', cx: 42, cy: 35.5, r: 2.8 })
  ],
  // A roll of tape with its loose end.
  tape: () => [
    svg('path', { ...line, fill: '#f4f3ee', d: 'M20 40h24l-3-4 3-4H28z' }),
    svg('circle', { ...line, fill: '#e0453a', cx: 20, cy: 24, r: 16 }),
    svg('circle', { ...line, fill: '#f4f3ee', cx: 20, cy: 24, r: 8 })
  ]
};

/** What is no booster but has a picture as well: driving in the slipstream. */
export const draftIcon = (): SVGSVGElement => svg('svg', { viewBox: '0 0 48 48', 'aria-hidden': 'true', focusable: 'false' }, ...DRAFT());

/** The picture of a booster (decoration: its name always stands beside it or in the button's label). */
export function boosterIcon(kind: BoosterKind): SVGSVGElement {
  return svg('svg', { viewBox: '0 0 48 48', 'aria-hidden': 'true', focusable: 'false', 'data-booster': kind }, ...DRAWINGS[kind]());
}

const wheel = (cx: number, r: number) => [svg('circle', { fill: '#1b1c20', cx, cy: 47 - r, r }), svg('circle', { fill: '#c9ced6', cx, cy: 47 - r, r: r * 0.42 })];
/** Side views on a 96 × 48 field, front to the right; `colour` is the body's. */
const CARS: Readonly<Record<CarId, (colour: string) => SVGElement[]>> = {
  buggy: (colour) => [
    svg('path', { ...line, d: 'M22 26l14-16h20l10 14' }),
    svg('path', { ...line, fill: colour, d: 'M12 34l4-10 30-4 38 10-2 6H14z' }),
    svg('path', { ...line, d: 'M20 24v-9M12 15h16' }),
    ...wheel(24, 11),
    ...wheel(74, 9)
  ],
  racer: (colour) => [
    svg('path', { ...line, fill: '#2b2e33', d: 'M36 26l10-9h16l8 10z' }),
    svg('path', { ...line, fill: colour, d: 'M8 38V28l24-4 38 2 20 8v4z' }),
    svg('path', { ...line, fill: colour, d: 'M6 16h16v4H6zM12 20l2 8' }),
    ...wheel(24, 9),
    ...wheel(74, 8)
  ],
  truck: (colour) => [
    svg('path', { ...line, fill: '#bfe3f5', d: 'M44 20l4-12h14l8 12z' }),
    svg('path', { ...line, fill: colour, d: 'M8 32V20h38l2-12h2v12h20l16 4v8z' }),
    ...wheel(24, 13),
    ...wheel(72, 13)
  ]
};

/** The picture of a car (decoration: its name stands beside it). */
export function carIcon(car: CarId, colour: string): SVGSVGElement {
  return svg('svg', { viewBox: '0 0 96 48', 'aria-hidden': 'true', focusable: 'false', 'data-car': car }, ...CARS[car](colour));
}
