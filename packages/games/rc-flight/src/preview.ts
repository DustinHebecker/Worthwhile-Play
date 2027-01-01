/** Small pictures for the menu, drawn as SVG from the same data as the 3D scene. */
import { AIRFRAMES, isFrame, type Airframe } from './airframes';
import type { FigureKind } from './figures';
import { groundColour } from './gfx/scenery';
import { add, clamp, length, scale, sub, type Vec3 } from './math';
import { axesAt, hillAt, type PlaceDef, type Thing } from './place';
import type { Assist } from './physics';
import type { PlaneSpec } from './planes';
import { acrossOf, boundOf, leaned, moved } from './solids';

const NS = 'http://www.w3.org/2000/svg';
const el = (name: string, attrs: Readonly<Record<string, string | number>>): SVGElement => {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
};
const HAZE = 0xc9dcea;
const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
/** Farther things fade into the haze; `light` darkens or lightens. */
function tone(c: number, depth: number, light = 1): string {
  const k = clamp((depth - 40) / 190, 0, 0.75);
  let out = 0;
  for (const s of [16, 8, 0]) out |= Math.round(Math.min(255, ((c >> s) & 255) * light) * (1 - k) + ((HAZE >> s) & 255) * k) << s;
  return hex(out);
}
const [W, H] = [320, 180];
/** The moment of the flight's clock a picture shows, for what moves, s. */
const MOMENT = 10;

/** The place as seen from its own viewpoint. */
export function placePicture(place: PlaceDef): SVGSVGElement {
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true', focusable: 'false' }) as SVGSVGElement;
  svg.append(el('rect', { width: W, height: H, fill: '#9fc3e6' }), el('ellipse', { cx: 90, cy: 30, rx: 60, ry: 7, fill: '#dceaf6' }), el('ellipse', { cx: 235, cy: 45, rx: 70, ry: 6, fill: '#dceaf6' }));
  const { from, to } = place.view;
  const f = scale(sub(to, from), 1 / length(sub(to, from)));
  const flat = Math.hypot(f[0], f[1]);
  const right: Vec3 = [f[1] / flat, -f[0] / flat, 0];
  const up: Vec3 = [right[1] * f[2] - right[2] * f[1], right[2] * f[0] - right[0] * f[2], right[0] * f[1] - right[1] * f[0]];
  const dotted = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const depthOf = (p: Vec3) => dotted(sub(p, from), f);
  const zoom = W * 0.85;
  const at = (p: Vec3): readonly [number, number] => {
    const d = Math.max(0.5, depthOf(p));
    const o = sub(p, from);
    return [W / 2 + (dotted(o, right) / d) * zoom, H / 2 - (dotted(o, up) / d) * zoom];
  };
  const path = (points: readonly Vec3[]) => `M${points.map((p) => at(p).map((c) => c.toFixed(1)).join(' ')).join('L')}Z`;
  const layers: { readonly depth: number; readonly node: SVGElement }[] = [];

  // Ground in rows of cells, from the horizon to the feet.
  const rows = [210, 165, 130, 105, 85, 70, 58, 48, 40, 33, 27, 22, 17, 13, 9, 5];
  const cols = 22;
  const ahead: Vec3 = [f[0] / flat, f[1] / flat, 0];
  const spot = (r: number, c: number): Vec3 => {
    const p = add(add(from, ahead, r), right, (c / cols - 0.5) * r * 1.5);
    return [p[0], p[1], Math.max(place.water, place.ground(p[0], p[1]), hillAt(place, p[0], p[1], 999) ?? -99)];
  };
  // Nothing on level ground is hidden by it: it comes first, then what lies flat on it.
  const level = rows.every((r) => Array.from({ length: cols + 1 }, (_, c) => spot(r, c)[2]).every((z) => z === 0));
  for (let i = 0; i + 1 < rows.length; i++)
    for (let c = 0; c < cols; c++) {
      const [r0, r1] = [rows[i]!, rows[i + 1]!];
      const cell = [spot(r0, c), spot(r0, c + 1), spot(r1, c + 1), spot(r1, c)];
      const m = scale(cell.reduce((a, b) => add(a, b)), 0.25);
      const wet = place.ground(m[0], m[1]) < place.water;
      const slope = (cell[1]![2] - cell[0]![2]) / Math.max(1, length(sub(cell[1]!, cell[0]!)));
      const steep = Math.hypot(slope, (cell[0]![2] - cell[3]![2]) / Math.max(1, r0 - r1));
      const colour = tone(wet ? 0x5f94a8 : !place.stone && place.green?.(m[0], m[1]) === false ? 0x9a9d9e : groundColour(place, m[0], m[1], m[2], steep), r1, 1 + slope * 0.35);
      layers.push({ depth: place.sea || level ? 1e4 + r0 : r0, node: el('path', { d: path(cell), fill: colour, stroke: colour, 'stroke-width': 0.8 }) });
    }
  const box = (s: { readonly at: Vec3; readonly half: Vec3; readonly yaw?: number }, x: number, y: number, z: number): Vec3 => {
    const [c, n] = [Math.cos(s.yaw ?? 0), Math.sin(s.yaw ?? 0)];
    return add(s.at, [x * s.half[0] * c - y * s.half[1] * n, x * s.half[0] * n + y * s.half[1] * c, z * s.half[2]]);
  };
  // Under a roof of glass one sees what stands there.
  const veiled = place.things.some((t) => t.clear);
  const draw = (t: Thing) => {
    const s = t.solid;
    // What would be a speck, or lies beside the picture, is left out.
    const round = boundOf(s);
    const far = Math.max(2, depthOf(round.at));
    const [cx, cy] = at(round.at);
    const seen = (round.r / far) * zoom;
    // Nor what stands under a roof.
    if ((!veiled && place.shelter?.(round.at) === 0) || seen < (t.soft ? 26 : veiled ? 5.5 : 1.9) || Math.abs(cx - W / 2) > W / 2 + seen || Math.abs(cy - H / 2) > H / 2 + seen) return;
    const put = (depth: number, node: SVGElement) => void (depth > 2 && layers.push({ depth, node }));
    if (s.kind === 'ball') {
      const d = depthOf(s.at);
      const [x, y] = at(s.at);
      const r = (s.r / Math.max(1, d)) * zoom;
      if (t.draw === 'palm') {
        const leaf = (a: number, far: number, drop: number) => `M${x} ${y}Q${x + Math.cos(a) * r * far * 0.6} ${y - r * 0.9} ${x + Math.cos(a) * r * far} ${y + r * drop}`;
        put(d, el('path', { d: [leaf(0, 1.3, 0.4), leaf(0.7, 1.2, 0), leaf(1.3, 1, 0.5), leaf(1.9, 1, 0.45), leaf(2.5, 1.2, 0), leaf(Math.PI, 1.3, 0.4)].join(''), fill: 'none', stroke: tone(t.colour, d), 'stroke-width': Math.max(0.6, r * 0.32), 'stroke-linecap': 'round' }));
      } else put(d, t.draw === 'fir' ? el('path', { d: `M${x - r} ${y + r * 0.9}L${x} ${y - r * 1.2}L${x + r} ${y + r * 0.9}Z`, fill: tone(t.colour, d) }) : el('circle', { cx: x, cy: y, r, fill: tone(t.colour, d) }));
    } else if (s.kind === 'bar') {
      const d = depthOf(scale(add(s.a, s.b), 0.5));
      const [[x1, y1], [x2, y2]] = [at(s.a), at(s.b)];
      if (depthOf(s.a) > 2 && depthOf(s.b) > 2) put(d, el('line', { x1, y1, x2, y2, stroke: tone(t.colour, d), 'stroke-width': Math.max(0.5, ((2 * s.r) / d) * zoom), 'stroke-linecap': 'round' }));
    } else if (s.kind === 'pane') {
      const corners = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => add(add(s.at, s.u, i), s.v, j));
      const [d, n] = [depthOf(s.at), acrossOf(s)];
      if (corners.every((c) => depthOf(c) > 2)) put(d, el('path', { d: path(corners), fill: tone(t.colour, d, 0.85 + 0.3 * Math.abs(n[2])), ...(t.clear ? { 'fill-opacity': 0.3 } : {}) }));
    } else if (s.kind === 'gable') {
      const [hx, hy, high] = s.half;
      const [c, n] = [Math.cos(s.yaw ?? 0), Math.sin(s.yaw ?? 0)];
      const own = (x: number, y: number, z: number): Vec3 => add(s.at, [x * c - y * n, x * n + y * c, z]);
      const ridge = [own(-hx, 0, high), own(hx, 0, high)] as const;
      const d = depthOf(s.at);
      for (const side of [-1, 1]) {
        const eaves = [own(hx, side * hy, 0), own(-hx, side * hy, 0)] as const;
        const front = own(0, side * hy, 0);
        // The slope away from the viewer first.
        put(d + (length(sub(front, from)) < length(sub(s.at, from)) ? -0.1 : 0.1), el('path', { d: path([...ridge, ...eaves]), fill: tone(t.colour, d, side > 0 ? 0.9 : 1.05) }));
      }
      for (const side of [-1, 1]) put(d - 0.05, el('path', { d: path([own(side * hx, -hy, 0), own(side * hx, hy, 0), own(side * hx, 0, high)]), fill: tone(t.colour, d, 0.75) }));
    } else if (s.kind === 'box') {
      // Its faces towards the viewer, the far ones first.
      const faces: readonly (readonly [Vec3, number])[] = [[[1, 0, 0], 0.88], [[-1, 0, 0], 0.88], [[0, 1, 0], 0.74], [[0, -1, 0], 0.74], [[0, 0, 1], 1.12], [[0, 0, -1], 0.55]];
      for (const [n, light] of faces) {
        const mid = box(s, ...n);
        if (dotted(sub(mid, s.at), sub(from, mid)) <= 0) continue;
        const [a, b]: [Vec3, Vec3] = n[0] ? [[0, 1, 0], [0, 0, 1]] : n[1] ? [[1, 0, 0], [0, 0, 1]] : [[1, 0, 0], [0, 1, 0]];
        const corner = (i: number, j: number) => box(s, n[0] + a[0] * i + b[0] * j, n[1] + a[1] * i + b[1] * j, n[2] + a[2] * i + b[2] * j);
        const corners = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
        if (corners.every((c) => depthOf(c) > 2)) put(depthOf(mid), el('path', { d: path(corners), fill: tone(t.colour, depthOf(mid), light), ...(t.clear ? { 'fill-opacity': 0.3 } : {}) }));
      }
    } else {
      const [c, n] = [Math.cos(s.yaw ?? 0), Math.sin(s.yaw ?? 0)];
      const own = ([x, y, z]: Vec3): Vec3 => [s.at[0] + x * c - (y - s.at[1]) * n, s.at[1] + x * n + (y - s.at[1]) * c, z];
      const face = ((from[0] - s.at[0]) * c + (from[1] - s.at[1]) * n > 0 ? 1 : -1) * s.half[0];
      const wall = (x: number): string => {
        const [y0, y1, z0, z1] = [s.at[1] - s.half[1], s.at[1] + s.half[1], s.at[2] - s.half[2], s.at[2] + s.half[2]];
        const line: Vec3[] = [[x, y0, z0]];
        for (const o of [...s.openings].sort((a, b) => a.y - b.y)) {
          line.push([x, o.y - o.r, z0]);
          for (let k = 0; k <= 12; k++) line.push([x, o.y - Math.cos((k / 12) * Math.PI) * o.r, o.z + Math.sin((k / 12) * Math.PI) * o.r]);
          line.push([x, o.y + o.r, z0]);
        }
        return path([...line, [x, y1, z0] as const, [x, y1, z1] as const, [x, y0, z1] as const].map(own));
      };
      const d = depthOf(s.at);
      put(d + 0.2, el('path', { d: wall(-face), fill: tone(t.colour, d, 0.6) }));
      put(d, el('path', { d: wall(face), fill: tone(t.colour, d, 0.92) }));
    }
  };
  // What lies under the open sea does not show through it.
  for (const t of place.things) if ((!t.soft || t.solid.kind === 'box') && !(place.sea && t.solid.kind === 'box' && t.solid.at[2] + t.solid.half[2] < place.water + 1)) draw(t);
  for (const m of place.movers ?? []) {
    const pose = m.pose(MOMENT);
    const lean = pose && (pose.pitch || pose.roll) ? axesAt(pose) : null;
    if (pose) for (const t of m.things) draw({ ...t, solid: lean ? leaned(t.solid, pose.p, lean) : moved(t.solid, pose.p, pose.h) });
  }
  for (const [i, s] of (place.strips ?? []).entries()) {
    const [a, b] = [s.points[0]!, s.points[s.points.length - 1]!];
    if (s.z === undefined || s.dash || place.shelter?.([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 1]) === 0) continue;
    const [ux, uy] = [b[0] - a[0], b[1] - a[1]].map((v) => (v / Math.hypot(b[0] - a[0], b[1] - a[1])) * (s.width / 2)) as [number, number];
    const flat: Vec3[] = [[a[0] - uy, a[1] + ux, s.z], [b[0] - uy, b[1] + ux, s.z], [b[0] + uy, b[1] - ux, s.z], [a[0] + uy, a[1] - ux, s.z]];
    if (flat.every((p) => depthOf(p) > 2)) layers.push({ depth: level && s.z < 0.5 ? 9e3 - i : Math.min(...flat.map(depthOf)) - 1, node: el('path', { d: path(flat), fill: tone(s.colour, depthOf(flat[0]!)) }) });
  }
  // Mouths of caves are dark holes.
  for (const m of place.mouths ?? []) {
    const rim = Array.from({ length: 13 }, (_, k): Vec3 => add(m.p, [-Math.sin(m.h) * Math.cos((k / 12) * Math.PI) * m.half, Math.cos(m.h) * Math.cos((k / 12) * Math.PI) * m.half, Math.sin((k / 12) * Math.PI) * m.high]));
    if (rim.every((p) => depthOf(p) > 2) && Math.cos(m.h) * f[0] + Math.sin(m.h) * f[1] > 0.2) layers.push({ depth: depthOf(m.p) - 14, node: el('path', { d: path(rim), fill: '#2a2826' }) });
  }
  layers.sort((a, b) => b.depth - a.depth);
  svg.append(...layers.map((l) => l.node));
  return svg;
}

/** From above, from the same data as the 3D model: surfaces, body, engines, propellers. */
function framePicture(svg: SVGSVGElement, f: Airframe, s: PlaneSpec): SVGSVGElement {
  // Rotors reach beyond nose and tail; the small drones are drawn larger than to scale, else one would hardly see them.
  const reach = Math.max(0, ...(f.rotors ?? []).map((r) => Math.abs(r.at[0]) + r.r));
  const k = Math.max(s.span < 0.8 ? 0.6 : 1, s.long / 1.2, s.span / 2.05, reach / 0.62);
  svg.setAttribute('viewBox', `${-1.1 * k} ${-0.65 * k} ${2.2 * k} ${1.3 * k}`);
  const ink = { stroke: '#2f3a44', 'stroke-width': 0.016 * k, 'stroke-linejoin': 'round' };
  const tint = { paint: hex(s.paint), light: '#f6f3ea', grey: '#c3cace', dark: '#3a4249' };
  const shape = (points: readonly (readonly [number, number])[], fill: string) => el('path', { d: `M${points.map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`).join('L')}Z`, fill, ...ink });
  const ribs = (list: Airframe['body'], x: number, z: number, fill: string) => shape([...list.map((r) => [z + r.half, -(x + r.x)] as const), ...[...list].reverse().map((r) => [z - r.half, -(x + r.x)] as const)], fill);
  const both = (single: true | undefined) => (single ? [1] : [-1, 1]);
  for (const w of [...f.surfaces].sort((a, b) => a.at[1] - b.at[1])) {
    const across = Math.abs(w.to[2]);
    for (const side of both(w.single)) {
      const [z0, z1] = [side * w.at[2], side * (w.at[2] + Math.max(across, 0.008))];
      svg.append(shape([[z0, -w.at[0]], [z1, -(w.at[0] + w.to[0])], [z1, -(w.at[0] + w.to[0] - w.tip)], [z0, -(w.at[0] - w.root)]], tint[w.colour]));
    }
  }
  const high = (f.surfaces[0]?.at[1] ?? 0) > 0.08 && !f.rotors;
  const body = [ribs(f.body, 0, 0, tint[f.bodyColour]), ribs(f.glass, 0, 0, '#36536b')];
  // Under a high wing the body is drawn first.
  if (high) svg.prepend(...body);
  else svg.append(...body);
  for (const p of f.pods) if (p.at[1] > -0.2) for (const side of both(p.single)) (high || !(p.jet || (f.rotors && p.at[1] < -0.05)) ? svg.append.bind(svg) : svg.prepend.bind(svg))(ribs(p.ribs, p.at[0], side * p.at[2], tint[p.colour]));
  // Rotors from above: their circle, and blades as they stand.
  for (const [i, r] of (f.rotors ?? []).entries())
    for (const side of both(r.single)) {
      const [x, y] = [side * r.at[2], -r.at[0]];
      if (r.tail) svg.append(el('line', { x1: x, x2: x, y1: y - r.r, y2: y + r.r, stroke: '#2f3a44', 'stroke-width': 0.018 * k }));
      else {
        svg.append(el('circle', { cx: x, cy: y, r: r.r, fill: '#9fb4c4', 'fill-opacity': 0.22, stroke: '#2f3a44', 'stroke-width': 0.009 * k }));
        for (let b = 0; b < r.blades; b++) {
          const a = (b / r.blades) * 2 * Math.PI + 0.5 + i * 0.6 + (side < 0 ? 0.9 : 0);
          svg.append(el('line', { x1: x, y1: y, x2: (x + Math.cos(a) * r.r * 0.97).toFixed(3), y2: (y + Math.sin(a) * r.r * 0.97).toFixed(3), stroke: '#2f3a44', 'stroke-width': 0.022 * k, 'stroke-linecap': 'round' }));
        }
      }
    }
  for (const p of f.props) for (const side of both(p.single)) svg.append(el('line', { x1: side * p.at[2] - p.r, x2: side * p.at[2] + p.r, y1: -p.at[0], y2: -p.at[0], stroke: '#2f3a44', 'stroke-width': 0.018 * k }));
  return svg;
}

/** An aircraft from above, to scale with the others: outline first, colour second. */
export function planePicture(s: PlaneSpec): SVGSVGElement {
  const svg = el('svg', { viewBox: '-1.1 -0.65 2.2 1.3', 'aria-hidden': 'true', focusable: 'false' }) as SVGSVGElement;
  const [half, L] = [s.span / 2, s.long];
  if (isFrame(s.id)) return framePicture(svg, AIRFRAMES[s.id], s);
  if (s.id === 'wing') {
    const ink = { stroke: '#2f3a44', 'stroke-width': 0.018, 'stroke-linejoin': 'round' };
    svg.append(
      el('path', { d: `M0 -0.27L${half} 0.12L${half} 0.27L0.13 0.2L0.09 0.12L-0.09 0.12L-0.13 0.2L${-half} 0.27L${-half} 0.12Z`, fill: '#f6f3ea', ...ink }),
      ...[-1, 1].map((k) => el('path', { d: `M${k * half} 0.1L${k * half} 0.33L${k * (half - 0.09)} 0.26L${k * (half - 0.09)} 0.06Z`, fill: hex(s.paint), ...ink })),
      el('path', { d: 'M0 -0.31Q0.08 -0.18 0.06 0.12L-0.06 0.12Q-0.08 -0.18 0 -0.31Z', fill: hex(s.paint), ...ink }),
      el('line', { x1: -0.12, x2: 0.12, y1: 0.16, y2: 0.16, stroke: '#2f3a44', 'stroke-width': 0.02 })
    );
    return svg;
  }
  const chord = { glider: 0.15, aerobat: 0.27, biplane: 0.19 }[s.id as string] ?? 0.22;
  const tip = { glider: 0.08, aerobat: 0.17, biplane: 0.19 }[s.id as string] ?? 0.21;
  const y = -L * 0.12;
  // Floats show in front of the wing and behind it; the lower wing of a biplane sits a little farther back.
  if (s.floats) for (const k of [-1, 1]) svg.append(el('path', { d: `M${k * 0.2} ${-L * 0.52}q0.055 0.12 0.04 0.4L${k * 0.2} ${L * 0.3}l-0.04 ${-L * 0.42}q-0.015 -0.28 0.04 -0.4Z`, fill: '#cfd6d8', stroke: '#2f3a44', 'stroke-width': 0.016 }));
  if (s.id === 'biplane') svg.append(el('rect', { x: -half * 0.94, y: y + chord * 0.1, width: half * 1.88, height: chord, rx: 0.04, fill: '#d8e2d2', stroke: '#2f3a44', 'stroke-width': 0.018 }));
  svg.append(
    el('path', { d: `M${-half} ${y - tip / 2}L0 ${y - chord / 2}L${half} ${y - tip / 2}L${half} ${y + tip / 2}L0 ${y + chord / 2}L${-half} ${y + tip / 2}Z`, fill: '#f6f3ea', stroke: '#2f3a44', 'stroke-width': 0.018 }),
    el('rect', { x: -0.21, y: L * 0.36, width: 0.42, height: 0.11, rx: 0.03, fill: '#f6f3ea', stroke: '#2f3a44', 'stroke-width': 0.018 }),
    el('path', { d: `M0 ${-L * 0.5}Q0.075 ${-L * 0.35} 0.06 0L0.015 ${L * 0.5}L-0.015 ${L * 0.5}L-0.06 0Q-0.075 ${-L * 0.35} 0 ${-L * 0.5}Z`, fill: hex(s.paint), stroke: '#2f3a44', 'stroke-width': 0.018 }),
    el('line', { x1: -0.12, x2: 0.12, y1: -L * 0.5, y2: -L * 0.5, stroke: '#2f3a44', 'stroke-width': 0.02 })
  );
  return svg;
}

/** The way of a figure from the side, flown from left to right. A dashed line is the ground, a box a bridge. */
const WAYS: Readonly<Record<FigureKind, string>> = {
  loop: 'M4 40H46C74 40 74 8 50 8S26 40 50 40H92',
  outside: 'M4 12H46C74 12 74 44 50 44S26 12 50 12H92',
  roll: 'M4 28H26C34 12 40 12 48 28S62 44 70 28H92',
  upturn: 'M4 42H52C80 42 80 12 52 12C44 6 38 18 30 12H6',
  downturn: 'M4 10H36C44 4 50 16 58 10C86 10 86 42 58 42H6',
  inverted: 'M4 28H20C26 20 30 20 34 28H64C70 36 74 36 78 28H92',
  low: 'M4 14C24 14 24 42 40 42H64C76 42 78 26 92 20',
  passage: 'M4 32H92',
  deck: 'M4 10C24 12 38 38 54 38H80'
};
export function figurePicture(kind: FigureKind): SVGSVGElement {
  const svg = el('svg', { viewBox: '0 0 100 52', 'aria-hidden': 'true', focusable: 'false' }) as SVGSVGElement;
  if (kind === 'low') svg.append(el('path', { d: 'M4 48H96', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }));
  if (kind === 'passage') svg.append(el('path', { d: 'M34 48V14H66V48M28 14H72', stroke: 'currentColor', 'stroke-width': 3, fill: 'none' }));
  if (kind === 'deck') svg.append(el('path', { d: 'M34 42H96M46 47H70', stroke: 'currentColor', 'stroke-width': 3, fill: 'none' }));
  // Direction at the end of the way: some lead back to the left.
  const back = kind === 'upturn' || kind === 'downturn';
  const [x, y] = kind === 'upturn' ? [6, 12] : kind === 'downturn' ? [6, 42] : [kind === 'deck' ? 82 : 94, kind === 'deck' ? 38 : kind === 'loop' ? 40 : kind === 'outside' ? 12 : kind === 'low' ? 19 : kind === 'passage' ? 32 : 28];
  svg.append(el('path', { d: WAYS[kind], stroke: 'currentColor', 'stroke-width': 2.2, fill: 'none', 'stroke-linecap': 'round' }), el('path', { d: back ? `M${x - 3} ${y}l8 -4.5v9Z` : `M${x + 3} ${y}l-8 -4.5v9Z`, fill: 'currentColor' }));
  return svg;
}

/** The sign on the button for help: a control stick above two dots. As many are filled as there is help: two, one, none. */
export function helpPicture(assist: Assist): SVGSVGElement {
  const svg = el('svg', { viewBox: '0 0 24 24', width: 28, height: 28, 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round' }) as SVGSVGElement;
  const filled = { steady: 2, helped: 1, manual: 0 }[assist];
  svg.append(el('circle', { cx: 12, cy: 4.6, r: 2.8, fill: 'currentColor', stroke: 'none' }), el('path', { d: 'M12 7v6M5.5 14.5q6.5-3 13 0' }), ...[0, 1].map((k) => el('circle', { cx: 8.2 + k * 7.6, cy: 19.6, r: 2.3, 'stroke-width': 1.6, ...(k < filled ? { fill: 'currentColor' } : {}) })));
  return svg;
}
