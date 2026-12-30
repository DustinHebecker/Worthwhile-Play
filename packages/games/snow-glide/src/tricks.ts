/** What a rider can learn, each with a small drawing: where the line goes, and where legs or bar work. */
import { path, svg, type Part } from './pictures';

export const TRICKS = ['pump', 'bend', 'dive', 'rise', 'cushion', 'land', 'lee'] as const;
export type TrickId = (typeof TRICKS)[number];

const INK = { stroke: 'currentColor', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const;
/** Standing figure is tall, crouched one is flat: shape tells, not colour. */
const rider = (x: number, y: number, low: boolean): Part[] => [['ellipse', { cx: x, cy: y - (low ? 6 : 10), rx: low ? 9 : 6.5, ry: low ? 6 : 10, fill: '#e8743b', stroke: 'currentColor', 'stroke-width': 1.5 }]];
const wing = (x: number, y: number): Part[] => [path(`M${x - 11} ${y}Q${x} ${y - 12} ${x + 11} ${y}M${x - 10} ${y}L${x} ${y + 11}L${x + 10} ${y}`, 'none', { ...INK, 'stroke-width': 2 }), ['circle', { cx: x, cy: y + 13, r: 3.5, fill: '#e8743b', stroke: 'currentColor', 'stroke-width': 1.5 }]];
const arrow = (x: number, y: number, up: boolean): Part => path(up ? `M${x} ${y}V${y - 14}M${x - 5} ${y - 9}L${x} ${y - 14}L${x + 5} ${y - 9}` : `M${x} ${y - 14}V${y}M${x - 5} ${y - 5}L${x} ${y}L${x + 5} ${y - 5}`, 'none', { ...INK, 'stroke-width': 2.5 });

export function trickPicture(id: TrickId): SVGSVGElement {
  const art: Readonly<Record<TrickId, readonly Part[]>> = {
    pump: [path('M4 34C20 34 22 52 40 52S60 34 78 34S98 52 116 52', 'none', INK), ...rider(40, 50, false), arrow(40, 26, true), ...rider(78, 32, true), arrow(96, 24, false)],
    bend: [path('M10 8C70 8 100 24 100 36S70 58 14 56', 'none', INK), ...rider(52, 14, true), ...rider(66, 54, false), arrow(84, 34, true)],
    dive: [path('M6 10C34 12 42 50 62 50S88 20 114 14', 'none', { ...INK, 'stroke-dasharray': '5 5' }), ...wing(20, 10), arrow(44, 40, false), ...wing(100, 14), arrow(78, 26, true)],
    rise: [path('M4 20C24 26 36 36 52 34S72 12 88 12L116 24', 'none', { ...INK, 'stroke-dasharray': '5 5' }), ...[52, 62, 72].map((x, i): Part => path(`M${x} ${58 - i * 5}l4 -9l4 9Z`, '#f2c14e', { stroke: 'currentColor' })), ...wing(84, 14)],
    cushion: [path('M4 56H116', 'none', INK), path('M6 24C40 40 70 42 114 42', 'none', { ...INK, 'stroke-dasharray': '5 5' }), ...wing(76, 26), ...[62, 76, 90].map((x) => path(`M${x} 50q4 -4 8 0`, 'none', { ...INK, 'stroke-width': 2 }))],
    land: [path('M4 40L116 58', 'none', INK), path('M8 12C40 18 70 40 108 52', 'none', { ...INK, 'stroke-dasharray': '5 5' }), ...wing(34, 6), ...rider(96, 53, true)],
    lee: [path('M4 34L116 50', 'none', INK), ...rider(84, 45, false), ...rider(44, 39, true), path('M106 18H76Q58 18 34 14M106 28H94', 'none', { ...INK, 'stroke-width': 2 }), path('M70 60Q84 66 104 58M98 56L104 58L101 63', 'none', { ...INK, 'stroke-width': 2 })]
  };
  return svg('0 0 120 64', art[id]);
}
