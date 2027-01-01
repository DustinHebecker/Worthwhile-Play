/** The map in the corner: the course from above and every car on it. The player is an arrow, the others numbered dots. */
import { svg } from './icons';
import type { CompiledTrack, Vec2 } from './track';

export interface MiniMap {
  readonly el: SVGSVGElement;
  update(cars: readonly { readonly x: number; readonly y: number; readonly h: number }[]): void;
}

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** A road that climbs higher than this passes over itself, m; it is cut into so many levels. */
const HIGH = 1;
const LEVELS = 4;

/** The road level by level, from the lowest up: its two edges, and the ground between them. */
export function levels(track: CompiledTrack): { readonly edges: string; readonly area: string }[] {
  const m = track.centre.length;
  const top = Math.max(...track.height);
  const n = (v: number) => Math.round(v * 100) / 100;
  // On the land a road can also lie lower than the place.
  const low = Math.min(0, ...track.height);
  const levelOf = (i: number) => Math.min(LEVELS - 1, Math.floor((((track.height[i % m] as number) - low) / (top - low)) * LEVELS));
  const out = Array.from({ length: LEVELS }, () => ({ edges: '', area: '' }));
  for (let i = 0; i < m; ) {
    let j = i + 1;
    while (j < m && levelOf(j) === levelOf(i)) j++;
    // Every other sample is enough; the pieces reach a little into each other.
    const run = Array.from({ length: Math.ceil((j - i) / 2) + 1 }, (_, k) => Math.min(j, i + 2 * k) % m);
    const point = ([x, y]: Vec2) => `${n(x)} ${n(-y)}`;
    const [left, right] = [run.map((k) => point(track.left[k] as Vec2)), run.map((k) => point(track.right[k] as Vec2))];
    const level = out[levelOf(i)] as { edges: string; area: string };
    level.edges += `M${left.join('L')}M${right.join('L')}`;
    level.area += `M${[...left, ...right.reverse()].join('L')}Z`;
    i = j;
  }
  return out.filter((o) => o.area);
}

/** `colours`: body colours by car, the player's first. North is up and stays up. */
export function createMiniMap(track: CompiledTrack, colours: readonly number[]): MiniMap {
  const own = track.ground ? [...track.left, ...track.right, ...track.ways.flatMap((w) => w.track.centre.slice(w.from, w.to))] : [];
  const most = (k: 0 | 1, f: (...v: number[]) => number) => own.reduce((v, p) => f(v, p[k]), (own[0] as Vec2)[k]);
  const { minX, minY, maxX, maxY } = own.length ? { minX: most(0, Math.min), minY: most(1, Math.min), maxX: most(0, Math.max), maxY: most(1, Math.max) } : track.bounds;
  const pad = 0.6;
  const n = (v: number) => Math.round(v * 100) / 100;
  // y points up in the world and down on the screen.
  const at = (x: number, y: number) => `${n(x)} ${n(-y)}`;
  const d = `${track.centre.filter((_, i) => i % 4 === 0).map((c, i) => `${i ? 'L' : 'M'}${at(c[0], c[1])}`).join('')}Z`;
  const [l0, r0] = [track.left[0] as Vec2, track.right[0] as Vec2];
  const g = track.ground ? { ax: l0[0], ay: l0[1], bx: r0[0], by: r0[1] } : track.gates[0];
  // The road as wide as it is, drawn as its outline (every other sample is enough).
  const side = (line: readonly (readonly [number, number])[]) => line.filter((_, i) => i % 2 === 0).map((c, i) => `${i ? 'L' : 'M'}${at(c[0], c[1])}`).join('');
  const area = `${side(track.left)}Z${side(track.right)}Z`;
  // Where the road runs over itself, the upper part is drawn over the lower one, with an edge of its own and lighter.
  const floors = Math.max(...track.height) > HIGH ? levels(track) : [];
  const even = track.half.every((h) => h === track.half[0]);
  const el = svg(
    'svg',
    { viewBox: `${n(minX - pad)} ${n(-maxY - pad)} ${n(maxX - minX + 2 * pad)} ${n(maxY - minY + 2 * pad)}`, class: 'wp-rcr__map', 'aria-hidden': 'true', focusable: 'false', 'data-testid': 'minimap' },
    ...(even
      ? [svg('path', { d, class: 'wp-rcr__map-edge', 'stroke-width': n(track.width + 0.5) }), svg('path', { d, class: 'wp-rcr__map-road', 'stroke-width': n(track.width) })]
      : floors.length
        ? floors.flatMap((o, k) => [svg('path', { d: o.edges, class: 'wp-rcr__map-edge', 'stroke-width': 0.5 }), svg('path', { d: o.area, class: 'wp-rcr__map-road wp-rcr__map-area', 'data-level': k, style: `fill: ${hex([0x24282f, 0x3b424d, 0x566070, 0x74819a][k] as number)}` })])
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
