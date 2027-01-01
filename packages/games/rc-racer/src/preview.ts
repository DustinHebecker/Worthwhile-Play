/**
 * The picture of a place for the track choice: a small model seen from the front and above, drawn as SVG from the same data
 * the race uses (course, heights, decks, props). No image files; a new place gets its picture by itself.
 */
import type { Deck, Prop } from './environments/types';
import { svg } from './icons';
import { sampleOf } from './plan';
import { moverOn } from './movers';
import { groundAt, grounded, waterDepth, type Ground } from './land';
import { environmentOf, trackById, type TrackId } from './rules';
import { laid, levelAt, type Vec2 } from './track';

type V3 = readonly [number, number, number];

/** How much of the depth and of the height is seen from above the front edge. */
const DEPTH = 0.62;
const RISE = 0.85;
const WALL = 2.6;

const n = (v: number) => Math.round(v * 100) / 100;
const on = ([x, y, z]: V3): Vec2 => [x, -y * DEPTH - z * RISE];
const poly = (...p: readonly V3[]) => `${p.map((q, i) => `${i ? 'L' : 'M'}${on(q).map(n).join(' ')}`).join('')}Z`;

/** A colour made darker (f < 1) or lighter (f > 1). */
export function tone(colour: number, f: number): string {
  const c = [16, 8, 0].map((s) => Math.max(0, Math.min(255, Math.round(((colour >> s) & 255) * f))));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

interface Part {
  /** Painted from the smallest to the largest: far things first, and what lies higher after what lies below it. */
  readonly near: number;
  readonly el: () => SVGElement;
}
const path = (d: string, colour: string) => svg('path', { d, fill: colour });

const TRUNK = 0x6b4a2f;

/** Everything flatter than this lies on the ground like paint: under the road and all that stands. */
const FLAT = 0.03;

/** A box, turned and leaning as it is: the faces that can be seen from the front above. */
function box(p: Prop): SVGElement[] {
  const [c, s] = [Math.cos(p.rot ?? 0), Math.sin(p.rot ?? 0)];
  const [cp, sp] = [Math.cos(p.pitch ?? 0), Math.sin(p.pitch ?? 0)];
  const corner = (a: number, b: number, up: number): V3 => {
    const [u, v, w] = [(a * p.w) / 2, (b * p.d) / 2, up * p.h];
    const [along, z] = [u * cp - w * sp, u * sp + w * cp];
    return [p.x + along * c - v * s, p.y + along * s + v * c, (p.z ?? 0) + z];
  };
  const faces = [
    [[-1, -1, 0], [1, -1, 0], [1, -1, 1], [-1, -1, 1], 0.72],
    [[1, 1, 0], [-1, 1, 0], [-1, 1, 1], [1, 1, 1], 0.72],
    [[1, -1, 0], [1, 1, 0], [1, 1, 1], [1, -1, 1], 0.86],
    [[-1, 1, 0], [-1, -1, 0], [-1, -1, 1], [-1, 1, 1], 0.6],
    [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], 1.04]
  ] as const;
  return faces.flatMap(([a, b, d, e, light]) => {
    const quad = [a, b, d, e].map(([x, y, z]) => corner(x, y, z)) as [V3, V3, V3, V3];
    const [q0, q1, q2] = quad.map(on) as [Vec2, Vec2, Vec2];
    // On the screen y points down: faces towards the viewer run against the clock there.
    return (q1[0] - q0[0]) * (q2[1] - q0[1]) - (q1[1] - q0[1]) * (q2[0] - q0[0]) < -1e-6 ? [path(poly(...quad), tone(p.colour, light))] : [];
  });
}

/** The shell of a digger's bucket, open to the right: its far side from inside, then the near side from outside. */
function shell(p: Prop): SVGElement[] {
  const r = p.d / 2;
  const at = (a: number, up: number): V3 => [p.x + Math.cos(a) * r * (1 + up * 0.2), p.y + Math.sin(a) * r * (1 + up * 0.2), up * p.h * (0.62 + 0.38 * Math.max(0, -Math.cos(a)))];
  const n = 14;
  return Array.from({ length: n }, (_, i) => {
    const [a, b] = [Math.PI / 2 + (Math.PI * i) / n, Math.PI / 2 + (Math.PI * (i + 1)) / n];
    return path(poly(at(a, 0), at(b, 0), at(b, 1), at(a, 1)), tone(p.colour, Math.sin((a + b) / 2) > 0 ? 0.62 + 0.03 * (i % 2) : 0.94 + 0.05 * (i % 2)));
  });
}

/** Toilet and wash basin: a foot, a round bowl with what is in it. */
function bowl(p: Prop): SVGElement[] {
  const high = p.shape === 'toilet' ? p.h * 0.48 : p.h;
  const r = p.d / 2;
  const [x, y] = [p.x + (p.shape === 'toilet' ? p.w * 0.14 : 0), p.y];
  const foot = box({ ...p, shape: 'box', x, y, w: r * 0.7, d: r * 0.7, h: high * 0.8, colour: 0xd9dcdc, rot: 0 });
  const [cx, cy] = on([x, y, high]);
  const ring = (f: number, fill: string, down = 0) => svg('ellipse', { cx: n(cx), cy: n(cy + down), rx: n(r * f * 1.15), ry: n(r * f * DEPTH), fill });
  const tank = p.shape === 'toilet' ? box({ ...p, shape: 'box', x: p.x - p.w * 0.4, z: p.h * 0.45, w: p.w * 0.22, h: p.h * 0.55, rot: 0 }) : [];
  return [...tank, ...foot, ring(1, tone(0xffffff, 0.8), 0.25), ring(1, '#ffffff'), ring(0.66, tone(0x8ec9de, 1))];
}

/** One prop as a simple body with a light top and a darker front. */
function body(p: Prop): Part[] {
  const z = p.z ?? 0;
  if (p.shape === 'bucket') return [{ near: -p.y + 0.5, el: () => svg('g', {}, ...shell(p)) }];
  if (p.shape === 'toilet' || p.shape === 'basin') return [{ near: -(p.y - p.d / 2), el: () => svg('g', {}, ...bowl(p)) }];
  const lying = p.axis !== undefined;
  // Turned things stand on their turned footprint, drawn upright.
  const c = Math.abs(Math.cos(p.rot ?? 0));
  const s = Math.abs(Math.sin(p.rot ?? 0));
  const w = (p.w * c + p.d * s) / 2;
  const d = (p.w * s + p.d * c) / 2;
  const near = z + p.h < FLAT ? -1000 - p.w * p.d : -(p.y - d) + z * 0.4 + (p.pitch ? 1 : 0);
  if (p.shape === 'box' || p.shape === 'jersey' || p.shape === 'crawler' || p.shape === 'case' || p.shape === 'carton' || p.shape === 'bin') return [{ near, el: () => svg('g', {}, ...box(p)) }];
  const [cx, cy] = on([p.x, p.y, z]);
  const top = p.h * RISE;
  const round = (f: number): SVGElement[] => [svg('ellipse', { cx: n(cx), cy: n(cy - top / 2), rx: n(w), ry: n(Math.max(w * 0.9, top / 2)), fill: tone(p.colour, f) })];
  const draw = (): SVGElement[] => {
    if (p.shape === 'sphere' || p.shape === 'gear' || p.shape === 'duck' || p.shape === 'pumpkin' || p.shape === 'teddy' || p.shape === 'mushroom') return round(1);
    if (p.shape === 'fir') return [0, 1, 2].map((k) => svg('path', { d: `M${n(cx - w * (1 - k * 0.26))} ${n(cy - top * (0.12 + k * 0.24))}L${n(cx)} ${n(cy - top * (0.56 + k * 0.22))}L${n(cx + w * (1 - k * 0.26))} ${n(cy - top * (0.12 + k * 0.24))}Z`, fill: tone(p.colour, 0.85 + k * 0.12) }));
    if (p.shape === 'tree' || p.shape === 'flower' || p.shape === 'maize' || p.shape === 'reeds')
      return [
        path(poly([p.x - w * 0.12, p.y, z], [p.x + w * 0.12, p.y, z], [p.x + w * 0.1, p.y, z + p.h * 0.6], [p.x - w * 0.1, p.y, z + p.h * 0.6]), tone(p.shape === 'tree' ? TRUNK : 0x5a8f3c, 1)),
        svg('circle', { cx: n(cx), cy: n(cy - top * 0.72), r: n(Math.min(w, top * 0.34)), fill: tone(p.colour, 1) })
      ];
    if (p.shape === 'heap' || p.shape === 'rock' || p.shape === 'bush' || p.shape === 'sack') return [svg('path', { d: `M${n(cx - w)} ${n(cy)}Q${n(cx)} ${n(cy - top * 2)} ${n(cx + w)} ${n(cy)}Q${n(cx)} ${n(cy + d * DEPTH)} ${n(cx - w)} ${n(cy)}Z`, fill: tone(p.colour, 1) })];
    if (p.shape === 'cone' || p.shape === 'pylon') return [svg('path', { d: `M${n(cx - w)} ${n(cy)}L${n(cx)} ${n(cy - top)}L${n(cx + w)} ${n(cy)}Q${n(cx)} ${n(cy + w * DEPTH)} ${n(cx - w)} ${n(cy)}Z`, fill: tone(p.colour, 1) })];
    if ((p.shape === 'cylinder' || p.shape === 'trunk' || p.shape === 'hollow' || p.shape === 'barrel' || p.shape === 'bottle' || p.shape === 'pot' || p.shape === 'roll') && !lying) {
      const ry = n(w * DEPTH);
      return [
        svg('path', { d: `M${n(cx - w)} ${n(cy - top)}V${n(cy)}A${n(w)} ${ry} 0 0 0 ${n(cx + w)} ${n(cy)}V${n(cy - top)}Z`, fill: tone(p.colour, 0.72) }),
        svg('ellipse', { cx: n(cx), cy: n(cy - top), rx: n(w), ry, fill: tone(p.colour, 1.06) })
      ];
    }
    const [x0, x1, y0, y1, z1] = [p.x - w, p.x + w, p.y - d, p.y + d, z + p.h];
    return [path(poly([x0, y0, z], [x1, y0, z], [x1, y0, z1], [x0, y0, z1]), tone(p.colour, 0.72)), path(poly([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]), tone(p.colour, 1.04))];
  };
  return [{ near, el: () => svg('g', {}, ...draw()) }];
}

/** A mown path stands out from the lawn it runs through. */
const brighter = (colour: number): number => [16, 8, 0].reduce((sum, k) => sum | (Math.min(255, Math.round(((colour >> k) & 255) * 1.12)) << k), 0);

/** The land in rows from far to near, lighter where it turns to the light; water where it stands. */
function landRows(ground: Ground, w: number, d: number, colour: number, water: number): Part[] {
  const step = 1.25;
  const rows: Part[] = [];
  for (let y = d - step; y > -step - 0.01; y -= step) {
    const tones = new Map<string, string>();
    // Neighbours of one tone become one piece: from `from` on, its upper and lower edge.
    let run: { readonly fill: string; readonly near: V3[]; readonly far: V3[] } | undefined;
    const close = () => {
      if (run) tones.set(run.fill, (tones.get(run.fill) ?? '') + poly(...run.near, ...run.far.reverse()));
      run = undefined;
    };
    for (let x = 0; x < w; x += step) {
      const { gx, gy, z } = groundAt(ground, x + step / 2, y + step / 2);
      const wet = waterDepth(ground, x + step / 2, y + step / 2, z) > 0.05;
      const light = Math.round(Math.max(0.68, Math.min(1.28, 1 - gx * 0.5 - gy * 0.55 + z * 0.03)) * 20) / 20;
      const fill = wet ? tone(water, 1) : tone(colour, light);
      const at = (u: number, v: number): V3 => [u, v, wet ? z + waterDepth(ground, x + step / 2, y + step / 2, z) : groundAt(ground, u, v).z];
      // A little larger than its cells: no seams between the pieces.
      if (run?.fill !== fill) {
        close();
        run = { fill, near: [at(x - 0.05, y - 0.05)], far: [at(x - 0.05, y + step + 0.05)] };
      }
      run?.near.push(at(x + step + 0.05, y - 0.05));
      run?.far.push(at(x + step + 0.05, y + step + 0.05));
    }
    close();
    rows.push({ near: -y - step - 0.3, el: () => svg('g', {}, ...[...tones].map(([fill, shape]) => svg('path', { d: shape, fill }))) });
  }
  return rows;
}

/** Samples drawn as one piece of road. */
const PIECE = 4;

export function drawPreview(id: TrackId): SVGSVGElement {
  const track = trackById(id);
  const place = environmentOf(id);
  const def = place.tracks.find((t) => t.id === id);
  const { area, colours, makeshift } = place;
  const m = track.centre.length;
  const decks = (makeshift?.decks ?? []).map((d) => {
    const from = sampleOf(def?.points ?? [], d.from);
    const to = sampleOf(def?.points ?? [], d.to);
    return { deck: d, from, to: to > from ? to : to + m };
  });
  const deckAt = (i: number): Deck | undefined => decks.find((d) => (i >= d.from && i < d.to) || i + m < d.to)?.deck;
  const point = (i: number, off: number): V3 => {
    const k = ((i % m) + m) % m;
    const [c, t] = [track.centre[k] as Vec2, track.tangent[k] as Vec2];
    return [c[0] - t[1] * off, c[1] + t[0] * off, levelAt(track, k, off)];
  };
  const parts: Part[] = [];
  const { ground } = track;
  if (ground) parts.push(...landRows(ground, area.w, area.d, colours.ground, colours.surfaces.water ?? 0x5fa3c4));
  const edges = makeshift?.border[0]?.colours[0] ?? colours.barrier;
  for (let i = 0; i < m; i += PIECE) {
    const mid = i + PIECE / 2;
    if (track.pit[mid % m]) continue;
    const deck = deckAt(mid);
    const [half, next] = [track.half[i % m] as number, track.half[(i + PIECE) % m] as number];
    const [a, b, c, d] = [point(i, half), point(i, -half), point(i + PIECE, -next), point(i + PIECE, next)];
    const high = Math.max(a[2], b[2], c[2], d[2]);
    const y = Math.min(a[1], b[1], c[1], d[1]);
    const wet = Math.abs(track.flow[mid % m] as number) > 0.05 ? (makeshift?.band === undefined ? colours.surfaces.water : 0x2b2e33) : undefined;
    const colour = wet ?? (deck?.under === 'books' ? 0xb5533c : deck?.colour) ?? track.floors.map((f) => (mid >= f.from && mid < f.to ? colours.surfaces[f.surface] : undefined)).find((v) => v !== undefined) ?? (makeshift?.worn && !makeshift.border.length ? brighter(colours.road) : colours.road);
    parts.push({
      // What lies on the ground is under everything that stands there.
      near: ground ? -y - 0.1 + (laid(track, mid % m) ? 0 : 0.6) : high < 0.08 ? -500 + i / m : -y + high * 0.4 - 0.4,
      el: () => {
        const g = svg('g', {});
        if (ground ? !laid(track, mid % m) : high > 0.08) {
          // What carries it: a dark side below the edge that faces the viewer.
          const thick = (q: V3): V3 => [q[0], q[1], Math.max(ground ? -9 : 0, q[2] - (deck?.under === 'solid' || deck?.under === 'books' ? 9 : 0.16))];
          for (const [p, q] of [[a, d], [b, c], [a, b], [d, c]] as const) if (Math.min(p[1], q[1]) <= y + 0.25) g.append(path(poly(p, q, thick(q), thick(p)), tone(colour, 0.6)));
          if (deck?.under === 'posts' && (i / PIECE) % 4 === 0) for (const q of [a, b]) g.append(path(poly([q[0] - 0.07, q[1], 0], [q[0] + 0.07, q[1], 0], [q[0] + 0.07, q[1], q[2]], [q[0] - 0.07, q[1], q[2]]), tone(deck.post ?? colour, 0.75)));
        }
        g.append(svg('path', { d: poly(a, b, c, d), fill: tone(colour, 1), stroke: tone(colour, 1), 'stroke-width': 0.05 }));
        const light = (i / PIECE) % 2 ? 1 : 0.62;
        for (const [side, p, q] of [[track.openLeft, a, d], [track.openRight, b, c]] as const)
          if (!side[mid % m] && !(ground && !makeshift?.border.length)) g.append(svg('path', { d: `M${on(p).map(n).join(' ')}L${on(q).map(n).join(' ')}`, stroke: (i / PIECE) % 3 ? tone(edges, light) : '#f4f1e6', 'stroke-width': 0.26 }));
        return g;
      }
    });
  }
  const placed = (makeshift?.obstacles ?? []).flatMap((group, k) => {
    const o = track.obstacles[k];
    return o ? group.map((p) => ({ ...p, x: p.x + o.x, y: p.y + o.y })) : [];
  });
  for (const { rect } of track.belts) parts.push({ near: -400, el: () => path(poly([rect[0], rect[1], 0], [rect[2], rect[1], 0], [rect[2], rect[3], 0], [rect[0], rect[3], 0]), '#33373c') });
  const covers = (makeshift?.covers ?? []).flatMap((c) => c.props);
  // Trains, cars and ducks stand where they are at the start.
  const moving = track.movers.flatMap((def, k) =>
    moverOn(track, def, 0).flatMap((q, i) => {
      const look = makeshift?.movers?.[k];
      const turn = look?.still ? 0 : Math.atan2(q.dir[1], q.dir[0]);
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      return (look?.parts[i % Math.max(1, look.parts.length)] ?? []).map((p): Prop => ({ ...p, x: q.x + p.x * c - p.y * s, y: q.y + p.x * s + p.y * c, z: q.z + (p.z ?? 0), rot: (p.rot ?? 0) + turn }));
    })
  );
  // Lamps and beams high above a room would hide the road.
  // So would the crowns of trees that stand in the middle of it.
  for (const p of [...grounded(track.ground, place.props), ...(makeshift?.high ?? []), ...placed, ...covers, ...moving]) if (((p.z ?? 0) < 2 || area.h <= 0) && !(p.shape === 'bush' && (p.z ?? 0) > 2) && p.shape !== 'window') parts.push(...body(p));
  // A looping stands across the road as a ring.
  for (const l of track.loops) {
    const ring = (r: number) => Array.from({ length: 33 }, (_, j) => {
      const a = (j / 32) * 2 * Math.PI;
      const left = (j / 32 - 0.5) * l.lane;
      return on([l.x + l.dir[0] * r * Math.sin(a) - l.dir[1] * left, l.y + l.dir[1] * r * Math.sin(a) + l.dir[0] * left, l.radius - r * Math.cos(a)]).map(n).join(' ');
    }).join('L');
    const stroke = (colour: number, width: number) => svg('path', { d: `M${ring(l.radius)}`, fill: 'none', stroke: tone(colour, 1), 'stroke-width': width, 'data-loop': 1 });
    parts.push({ near: -l.y + 1, el: () => svg('g', {}, stroke(makeshift?.loop?.back ?? 0x2f5fa8, 0.62), stroke(makeshift?.loop?.colour ?? 0xf2a02e, 0.32)) });
  }
  parts.sort((p, q) => p.near - q.near);

  const { gates } = track;
  const g0 = gates[0];
  const back = area.h > 0 ? WALL : 1.6;
  const top = on([0, area.d, back])[1];
  // One shape for all pictures; what is missing in width is more of the ground beside the place.
  const width = Math.max(area.w * 1.06, (-top * 16) / 9);
  const left = (area.w - width) / 2;
  return svg(
    'svg',
    { viewBox: `${n(left)} ${n(top)} ${n(width)} ${n(-top)}`, preserveAspectRatio: 'xMidYMid slice', class: 'wp-rcr__preview', 'aria-hidden': 'true', focusable: 'false', 'data-preview': id },
    svg('rect', { x: n(left), y: n(top), width: n(width), height: n(-top), fill: tone(area.h > 0 ? colours.wall : colours.sky, 1) }),
    path(poly([left, ground ? -3 : 0, 0], [left + width, ground ? -3 : 0, 0], [left + width, area.d, 0], [left, area.d, 0]), tone(colours.ground, 1)),
    ...parts.map((p) => p.el()),
    ...(g0 ? [svg('path', { d: `M${on([g0.ax, g0.ay, track.height[0] ?? 0]).map(n).join(' ')}L${on([g0.bx, g0.by, track.height[0] ?? 0]).map(n).join(' ')}`, stroke: '#fff', 'stroke-width': 0.4, 'stroke-dasharray': '0.3 0.15' })] : [])
  );
}
