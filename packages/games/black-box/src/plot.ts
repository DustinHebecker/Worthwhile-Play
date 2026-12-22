/**
 * A small self-drawn dot plot of the tried (x, f(x)) pairs for single-number inputs. Pure layout helpers plus
 * one SVG builder; the experiment log table next to it is the accessible fallback with the same pairs.
 */
import { formatNumber } from './format';

export interface PlotPoint {
  readonly x: number;
  readonly y: number;
}

const SVG = 'http://www.w3.org/2000/svg';

/** A "nice" tick step (1, 2 or 5 × 10^k) so that about `count` steps cover `span`. */
export function niceStep(span: number, count: number): number {
  const raw = Math.max(span, 1e-9) / Math.max(1, count);
  const power = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / power;
  const nice = unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 5 ? 5 : 10;
  return Math.max(1, nice * power);
}

/** Tick values from `lo` to `hi` (both rounded outward to the step); never more than `count + 2` ticks. */
export function ticks(lo: number, hi: number, count: number): { lo: number; hi: number; values: number[] } {
  const step = niceStep(hi - lo, count);
  const start = Math.floor(lo / step) * step;
  let end = Math.ceil(hi / step) * step;
  if (end === start) end = start + step;
  const values: number[] = [];
  for (let v = start; v <= end + step / 2; v += step) values.push(Math.round(v));
  return { lo: start, hi: end, values };
}

const el = (tag: string, attrs: Record<string, string | number>, text?: string): SVGElement => {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  if (text !== undefined) node.textContent = text;
  return node;
};

/**
 * Builds the plot. `latest` (an index into `points`) gets a ring so the newest result stands out by shape, not colour.
 * The SVG is one labelled image; `label` should say that the table lists the same pairs.
 */
export function dotPlot(points: readonly PlotPoint[], xMin: number, xMax: number, latest: number, label: string): SVGSVGElement {
  const width = 360;
  const height = 200;
  const left = 46;
  const right = 12;
  const top = 24;
  const bottom = 34;
  const ys = points.map((p) => p.y);
  const yt = ticks(Math.min(0, ...ys), Math.max(0, ...ys), 4);
  const xt = ticks(xMin, xMax, 5);
  const sx = (x: number) => left + ((x - xt.lo) / (xt.hi - xt.lo)) * (width - left - right);
  const sy = (y: number) => height - bottom - ((y - yt.lo) / (yt.hi - yt.lo)) * (height - top - bottom);

  const svg = el('svg', { viewBox: `0 0 ${width} ${height}`, class: 'bb-plot', role: 'img', 'aria-label': label, 'data-testid': 'bb-plot', 'data-points': points.length }) as SVGSVGElement;
  svg.setAttribute('direction', 'ltr');
  for (const v of yt.values) {
    svg.appendChild(el('line', { x1: left, x2: width - right, y1: sy(v), y2: sy(v), class: v === 0 ? 'bb-plot-zero' : 'bb-plot-grid' }));
    svg.appendChild(el('text', { x: left - 6, y: sy(v), class: 'bb-plot-tick', 'text-anchor': 'end', 'dominant-baseline': 'middle' }, formatNumber(v)));
  }
  for (const v of xt.values) {
    svg.appendChild(el('line', { x1: sx(v), x2: sx(v), y1: height - bottom, y2: height - bottom + 4, class: 'bb-plot-axis' }));
    svg.appendChild(el('text', { x: sx(v), y: height - bottom + 16, class: 'bb-plot-tick', 'text-anchor': 'middle' }, formatNumber(v)));
  }
  svg.appendChild(el('line', { x1: left, x2: width - right, y1: height - bottom, y2: height - bottom, class: 'bb-plot-axis' }));
  svg.appendChild(el('line', { x1: left, x2: left, y1: top, y2: height - bottom, class: 'bb-plot-axis' }));
  svg.appendChild(el('text', { x: width - right, y: height - 4, class: 'bb-plot-name', 'text-anchor': 'end' }, 'x'));
  svg.appendChild(el('text', { x: left, y: 12, class: 'bb-plot-name', 'text-anchor': 'middle' }, 'f(x)'));
  points.forEach((p, i) => {
    const group = el('g', { class: `bb-plot-dot${i === latest ? ' is-latest' : ''}` });
    group.appendChild(el('title', {}, `x = ${formatNumber(p.x)} → f(x) = ${formatNumber(p.y)}`));
    if (i === latest) group.appendChild(el('circle', { cx: sx(p.x), cy: sy(p.y), r: 8, class: 'bb-plot-ring' }));
    group.appendChild(el('circle', { cx: sx(p.x), cy: sy(p.y), r: 4.5, class: 'bb-plot-point' }));
    svg.appendChild(group);
  });
  return svg;
}
