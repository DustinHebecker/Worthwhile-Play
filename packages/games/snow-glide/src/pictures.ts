/** Menu pictures as SVG drawn by code: a slope with its glider, the figures by their outline, skis and board. */
import type { FigureId } from './figures';
import { FIGURES } from './figures';
import type { GearId } from './gear';
import type { MountainId } from './mountains';

const NS = 'http://www.w3.org/2000/svg';
const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
export type Part = readonly [tag: string, attrs: Readonly<Record<string, string | number>>];
export function svg(box: string, parts: readonly Part[]): SVGSVGElement {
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
export const path = (d: string, fill: string, more: Readonly<Record<string, string | number>> = {}): Part => ['path', { d, fill, ...more }];

interface Scene {
  readonly sky: readonly [string, string];
  readonly far: string;
  readonly near: string;
  readonly deep: string;
  readonly more: readonly Part[];
}
const fir = (x: number, y: number, s: number, cap = '#fff'): Part[] => [0, 1, 2].flatMap((i): Part[] => {
  const [w, top] = [(9 - i * 2.2) * s, y - (i * 7 + 12) * s];
  return [path(`M${x - w} ${top + 12 * s}L${x} ${top}L${x + w} ${top + 12 * s}Z`, '#33594b'), path(`M${x - w * 0.55} ${top + 6.6 * s}L${x} ${top}L${x + w * 0.55} ${top + 6.6 * s}Z`, cap)];
});
/** A glider with its figure, `s` large. */
const flyer = (x: number, y: number, s: number, colour = '#e8743b'): Part[] => [
  path(`M${x - 32 * s} ${y}C${x - 22 * s} ${y - 26 * s} ${x + 22 * s} ${y - 26 * s} ${x + 32 * s} ${y}C${x + 16 * s} ${y - 10 * s} ${x - 16 * s} ${y - 10 * s} ${x - 32 * s} ${y}Z`, colour, { stroke: '#2b2f3d', 'stroke-width': 1.5 }),
  path(`M${x - 30 * s} ${y - 1}L${x} ${y + 30 * s}L${x + 30 * s} ${y - 1}M${x - 14 * s} ${y - 7 * s}L${x} ${y + 30 * s}L${x + 14 * s} ${y - 7 * s}`, 'none', { stroke: '#2b2f3d', 'stroke-width': 1 }),
  ['circle', { cx: x, cy: y + 35 * s, r: 7.5 * s, fill: colour, stroke: '#2b2f3d', 'stroke-width': 1.5 }]
];
const post = (x: number, y: number): Part[] => [path(`M${x} ${y}V${y - 22}H${x + 7}`, 'none', { stroke: '#4a3a30', 'stroke-width': 2 }), ['rect', { x: x + 4, y: y - 21, width: 7, height: 9, fill: '#ffd27a', stroke: '#4a3a30' }]];

const SCENES: Readonly<Record<MountainId, Scene>> = {
  lights: {
    sky: ['#8d9ccc', '#f6bd8c'],
    far: '#b9c3e0',
    near: '#f4f7fc',
    deep: '#77748a',
    more: [path('M0 62C50 66 90 84 146 92L150 150H0Z', '#f4f7fc'), path('M146 92L158 150H138L128 104Z', '#77748a'), path('M158 150C210 138 250 134 300 126C340 120 370 120 400 122V150Z', '#dfe6f5'), ...fir(26, 84, 1.1), ...fir(58, 92, 1.25), ...fir(96, 104, 1.1), ...fir(350, 132, 1), ...fir(378, 134, 1.2), ...flyer(228, 62, 1), path('M296 126V112L307 103L318 112V126Z', '#7c4a35'), path('M293 113L307 101L321 113L318 115L307 106L296 115Z', '#fff'), ['rect', { x: 303, y: 114, width: 8, height: 7, fill: '#ffc56b' }]]
  },
  serpent: {
    sky: ['#5f9fdc', '#dcefff'],
    far: '#a9cfe8',
    near: '#eaf6ff',
    deep: '#4f9cc4',
    more: [path('M0 150V104C70 60 330 60 400 104V150Z', '#8cc6e2'), path('M150 78C230 70 330 82 300 98C262 116 120 104 96 122C80 134 140 146 190 150H330C250 142 190 136 200 128C230 112 400 116 380 90C366 72 220 64 150 78Z', '#f4faff', { stroke: '#4f9cc4', 'stroke-width': 3 }), path('M40 104L56 58L72 100Z M330 92L350 44L372 96Z', '#6fb4d6'), path('M50 76L56 58L62 76L56 72Z M340 68L350 44L360 70L350 64Z', '#fff'), ['circle', { cx: 214, cy: 118, r: 8, fill: '#e8743b', stroke: '#2b2f3d', 'stroke-width': 1.5 }], path('M200 128L232 122', 'none', { stroke: '#2b4a7a', 'stroke-width': 3 })]
  },
  gorge: {
    sky: ['#7596cc', '#f3d3c6'],
    far: '#c3aab8',
    near: '#f8f2f0',
    deep: '#a8705c',
    more: [path('M0 40L60 48L92 150H0Z', '#a8705c'), path('M0 40L60 48L66 66L0 58Z M0 84L74 92L78 104L0 98Z', '#f8f2f0'), path('M92 150L108 78C140 72 172 74 196 80L206 150Z', '#f8f2f0'), path('M196 80L206 150H224L212 84Z', '#8f5c50'), path('M400 34L318 60L300 150H400Z', '#a8705c'), path('M400 34L318 60L314 76L400 54Z M400 92L306 108L304 120L400 108Z', '#f8f2f0'), path('M206 96C240 88 280 88 312 94L310 104C280 98 240 98 208 106Z', '#8f5c50'), ...fir(132, 104, 1), ...fir(170, 126, 1.2), ['circle', { cx: 148, cy: 134, r: 7, fill: '#3fa39a', stroke: '#2b2f3d', 'stroke-width': 1.5 }], ...flyer(262, 34, 0.9, '#3fa39a')]
  },
  springs: {
    sky: ['#101a44', '#4d5f9c'],
    far: '#3b4a80',
    near: '#cdd8f4',
    deep: '#2b3868',
    more: [path('M0 40C80 10 160 54 240 26C300 6 360 30 400 16V34C350 46 300 26 240 46C160 72 80 32 0 60Z', '#4fd6a0', { opacity: 0.45 }), ...[[40, 18], [96, 12], [150, 24], [210, 9], [300, 50], [376, 42], [268, 14]].map(([x, y]): Part => ['circle', { cx: x!, cy: y!, r: 1.4, fill: '#fff' }]), ['circle', { cx: 340, cy: 26, r: 10, fill: '#f4f2dc' }], path('M0 104C120 92 260 116 400 100V150H0Z', '#b9c8ee'), ...[120, 250].flatMap((x): Part[] => [['ellipse', { cx: x, cy: 126, rx: 24, ry: 6, fill: '#4fd6c8' }], path(`M${x - 12} 124C${x - 26} 98 ${x + 2} 92 ${x - 12} 66C${x + 14} 78 ${x + 22} 100 ${x + 12} 124Z`, '#e4eeff', { opacity: 0.55 })]), ...fir(30, 116, 1.3, '#cdd8f4'), ...fir(330, 122, 1.2, '#cdd8f4'), ...fir(372, 128, 1.5, '#cdd8f4'), ...post(186, 142), ...flyer(196, 56, 0.9, '#7e6bb8')]
  },
  mats: {
    sky: ['#4f9be0', '#e2f1fb'],
    far: '#a9c8b0',
    near: '#86b25a',
    deep: '#5d8a45',
    more: [path('M0 92C60 78 90 108 140 94C190 80 210 112 262 98C310 86 340 112 400 100V150H0Z', '#7aa84e'), path('M60 150L128 97C176 88 206 108 236 102L330 150Z', '#cfe8b4'), path('M112 110C160 100 200 118 262 114M92 126C160 112 220 134 290 130M74 140C160 128 230 148 316 144', 'none', { stroke: '#86b25a', 'stroke-width': 3 }), ...[[44, 92], [352, 98], [384, 90]].flatMap(([x, y]): Part[] => [path(`M${x} ${y}V${y! - 24}`, 'none', { stroke: '#765840', 'stroke-width': 4 }), ['circle', { cx: x!, cy: y! - 32, r: 14, fill: '#4f8a3e' }]]), ['rect', { x: 150, y: 116, width: 26, height: 14, fill: '#e2bf62', stroke: '#9a5b3a', 'stroke-width': 2 }], ['circle', { cx: 214, cy: 106, r: 8, fill: '#d9b36a', stroke: '#2b2f3d', 'stroke-width': 1.5 }], path('M200 116L230 112', 'none', { stroke: '#b8433a', 'stroke-width': 3 }), ...flyer(300, 32, 0.8, '#d8543a')]
  },
  dunes: {
    sky: ['#7a92c8', '#ffd9a4'],
    far: '#d9a08c',
    near: '#eec07c',
    deep: '#b9784f',
    more: [['circle', { cx: 320, cy: 44, r: 16, fill: '#fff0cc' }], path('M0 96C50 60 96 62 130 84C160 104 180 112 214 112L190 150H0Z', '#eec07c'), path('M96 64C112 90 100 120 74 150H190C196 132 200 122 214 112C180 112 160 104 130 84C118 74 108 68 96 64Z', '#c98a58'), path('M190 150C230 108 280 84 316 96C350 108 370 118 400 120V150Z', '#e4ae68'), path('M300 93C312 112 300 134 284 150H400V120C370 118 350 108 316 96Z', '#c07f52'), ...flyer(216, 40, 0.95, '#2f8f9a'), path('M366 122C368 108 366 100 362 92', 'none', { stroke: '#765840', 'stroke-width': 3 }), path('M362 92C350 86 344 92 342 98M362 92C370 82 380 86 384 92M362 92C356 80 348 80 342 84M362 92C372 90 380 98 380 104', 'none', { stroke: '#4f7c4a', 'stroke-width': 4 })]
  }
};
let serial = 0;
export function slopePicture(id: MountainId): SVGSVGElement {
  const { sky, far, near, deep, more } = SCENES[id];
  const el = svg('0 0 400 150', [['rect', { width: 400, height: 150, fill: sky[1] }], path('M0 96L46 48L78 74L128 26L176 78L220 50L270 92L330 44L400 96V150H0Z', far), path('M0 150V120C120 104 280 104 400 120V150Z', near), path('M128 26L112 42L126 40L134 52L142 40Z M330 44L318 55L330 54L338 62L346 57Z M46 48L36 58L46 57L54 64L60 59Z', near, { opacity: 0.7 }), path('M0 150H400V147H0Z', deep), ...more]);
  // From the zenith's colour to the horizon's.
  const name = `wp-sg-sky-${++serial}`;
  const g = document.createElementNS(NS, 'linearGradient');
  for (const [k, v] of [['id', name], ['x1', '0'], ['x2', '0'], ['y1', '0'], ['y2', '0.7']] as const) g.setAttribute(k, v);
  sky.forEach((c, i) => {
    const stop = document.createElementNS(NS, 'stop');
    stop.setAttribute('offset', String(i));
    stop.setAttribute('stop-color', c);
    g.append(stop);
  });
  el.prepend(g);
  el.querySelector('rect')!.setAttribute('fill', `url(#${name})`);
  return el;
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
