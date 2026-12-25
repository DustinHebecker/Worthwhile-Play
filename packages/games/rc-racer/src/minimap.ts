/** The map in the corner: the course from above and every car on it. The player is an arrow, the others numbered dots. */
import { svg } from './icons';
import type { CompiledTrack } from './track';

export interface MiniMap {
  readonly el: SVGSVGElement;
  update(cars: readonly { readonly x: number; readonly y: number; readonly h: number }[]): void;
}

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** `colours`: body colours by car, the player's first. North is up and stays up. */
export function createMiniMap(track: CompiledTrack, colours: readonly number[]): MiniMap {
  const { minX, minY, maxX, maxY } = track.bounds;
  const pad = 0.6;
  const n = (v: number) => Math.round(v * 100) / 100;
  // y points up in the world and down on the screen.
  const at = (x: number, y: number) => `${n(x)} ${n(-y)}`;
  const d = `${track.centre.filter((_, i) => i % 4 === 0).map((c, i) => `${i ? 'L' : 'M'}${at(c[0], c[1])}`).join('')}Z`;
  const g = track.gates[0];
  // The road as wide as it is, drawn as its outline (every other sample is enough).
  const side = (line: readonly (readonly [number, number])[]) => line.filter((_, i) => i % 2 === 0).map((c, i) => `${i ? 'L' : 'M'}${at(c[0], c[1])}`).join('');
  const area = `${side(track.left)}Z${side(track.right)}Z`;
  const even = track.half.every((h) => h === track.half[0]);
  const el = svg(
    'svg',
    { viewBox: `${n(minX - pad)} ${n(-maxY - pad)} ${n(maxX - minX + 2 * pad)} ${n(maxY - minY + 2 * pad)}`, class: 'wp-rcr__map', 'aria-hidden': 'true', focusable: 'false', 'data-testid': 'minimap' },
    ...(even
      ? [svg('path', { d, class: 'wp-rcr__map-edge', 'stroke-width': n(track.width + 0.5) }), svg('path', { d, class: 'wp-rcr__map-road', 'stroke-width': n(track.width) })]
      : [svg('path', { d: area, class: 'wp-rcr__map-edge', 'stroke-width': 0.5 }), svg('path', { d: area, class: 'wp-rcr__map-road wp-rcr__map-area' })]),
    ...(g ? [svg('path', { d: `M${at(g.ax, g.ay)}L${at(g.bx, g.by)}`, class: 'wp-rcr__map-start', 'stroke-width': 0.45 })] : [])
  );
  const marks = colours.map((c, i) => {
    const mark =
      i === 0
        ? svg('g', {}, svg('path', { d: 'M1.25 0L-0.85 0.85L-0.4 0L-0.85 -0.85Z', class: 'wp-rcr__map-you', fill: hex(c) }))
        : svg('g', {}, svg('circle', { r: 0.68, class: 'wp-rcr__map-car', fill: hex(c) }), Object.assign(svg('text', { class: 'wp-rcr__map-number', y: 0.36 }), { textContent: String(i) }));
    return mark;
  });
  // The player last: on top.
  el.append(...marks.slice(1), ...marks.slice(0, 1));
  return {
    el,
    update(cars) {
      cars.forEach((c, i) => marks[i]?.setAttribute('transform', `translate(${at(c.x, c.y)})${i === 0 ? ` rotate(${n((-c.h * 180) / Math.PI)})` : ''}`));
    }
  };
}
