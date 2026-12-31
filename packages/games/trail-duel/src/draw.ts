/**
 * The picture, on two canvases: the lower one keeps the cloth and every finished piece and only ever gets new ones; the upper one
 * holds what moves and is wiped only where something was. Widths are those of rules.ts: what one sees is what one hits.
 */
import { EDGE, growing, piecesOf, RADIUS, CIRCLE, type Hit, type Piece, type TrailState } from './rules';
import { toScreen, type Layout } from './layout';

/** Colour, sign and stitch of each seat; never the colour alone. */
export const SIGNS = ['circle', 'square', 'triangle', 'star'] as const;
/** Pieces between the end of a thread and its newest mark. */
const LAG = 3;
export interface Palette {
  readonly cloth: string;
  readonly weave: string;
  readonly hem: string;
  readonly ink: string;
  /** Marks on the threads. */
  readonly stitch: string;
  readonly threads: readonly string[];
}
export const LIGHT: Palette = { cloth: '#f1e9da', weave: 'rgb(90 70 40 / 0.09)', hem: '#8a7452', ink: '#26231d', stitch: '#fff8ea', threads: ['#c04a00', '#1259a8', '#2a2a35', '#a82a78'] };
export const DARK: Palette = { cloth: '#1d2130', weave: 'rgb(200 210 255 / 0.06)', hem: '#7d87a8', ink: '#f3efe4', stitch: '#141722', threads: ['#ff9d5c', '#6db3ff', '#f4efe2', '#ff8ac6'] };

/** Outline of a sign with radius 1 around 0, 0. */
export function signPoints(seat: number): readonly (readonly [number, number])[] {
  const ring = (n: number, r: (i: number) => number, from: number) => Array.from({ length: n }, (_, i) => [Math.cos(from + (i * 2 * Math.PI) / n) * r(i), Math.sin(from + (i * 2 * Math.PI) / n) * r(i)] as const);
  const up = -Math.PI / 2;
  if (seat === 0) return ring(24, () => 0.95, 0);
  if (seat === 1) return ring(4, () => 1.15, Math.PI / 4);
  if (seat === 2) return ring(3, () => 1.25, up);
  return ring(10, (i) => (i % 2 ? 0.55 : 1.3), up);
}

export interface Scene {
  readonly state: TrailState;
  /** Heads before the last step, and how much of it has been shown. */
  readonly prev: readonly { readonly x: number; readonly y: number }[];
  readonly part: number;
  /** Signs and directions at the heads, 0 … 1. */
  readonly signs: number;
  /** Rings around fresh hits, 0 … 1 by hit (1: just happened). */
  readonly fresh: (hit: Hit) => number;
}
export interface Picture {
  readonly el: HTMLElement;
  fit(layout: Layout, palette: Palette): void;
  show(scene: Scene): void;
}

export function createPicture(): Picture {
  const lower = document.createElement('canvas');
  const upper = document.createElement('canvas');
  const el = document.createElement('div');
  el.className = 'wp-td__cloth';
  el.append(lower, upper);
  const base = lower.getContext?.('2d') ?? null;
  const top = upper.getContext?.('2d') ?? null;
  let layout: Layout | null = null;
  let palette = LIGHT;
  let ratio = 1;
  /** Pieces already on the lower canvas, by seat and stroke; hits already marked. */
  let done: number[][] = [];
  let marked = 0;
  /** Which cloth is drawn: another one starts anew. */
  let key = '';
  let dirty: [number, number, number, number][] = [];

  const at = (s: TrailState, x: number, y: number): [number, number] => toScreen(layout as Layout, s.field, x, y);
  const px = (units: number) => units * (layout?.scale ?? 1);

  const clean = (g: CanvasRenderingContext2D, s: TrailState) => {
    const { w, h } = (layout as Layout).field;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.fillStyle = palette.cloth;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = palette.weave;
    g.lineWidth = 1;
    g.beginPath();
    for (let x = 0; x < w; x += px(2.5)) {
      g.moveTo(x, 0);
      g.lineTo(x, h);
    }
    for (let y = 0; y < h; y += px(2.5)) {
      g.moveTo(0, y);
      g.lineTo(w, y);
    }
    g.stroke();
    done = s.lines.map(() => []);
    marked = 0;
  };
  const piece = (g: CanvasRenderingContext2D, s: TrailState, seat: number, ax: number, ay: number, bx: number, by: number) => {
    const [x0, y0] = at(s, ax, ay);
    const [x1, y1] = at(s, bx, by);
    g.strokeStyle = palette.threads[seat] as string;
    g.lineCap = 'round';
    g.lineWidth = px(2 * RADIUS);
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  };
  /** The stitch marks of the owner, inside the thread: none, dots, dashes, bars. */
  const stitch = (g: CanvasRenderingContext2D, s: TrailState, seat: number, p: Piece, nth: number) => {
    if (seat === 0) return;
    const [x0, y0] = at(s, p.ax, p.ay);
    const [x1, y1] = at(s, p.bx, p.by);
    g.strokeStyle = palette.stitch;
    g.fillStyle = palette.stitch;
    g.lineCap = 'butt';
    const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
    g.beginPath();
    if (seat === 1 && nth % 5 === 2) {
      g.arc(mx, my, px(RADIUS * 0.6), 0, 7);
      g.fill();
    } else if (seat === 2 && nth % 8 < 4) {
      g.lineWidth = px(RADIUS * 0.7);
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
    } else if (seat === 3 && nth % 4 === 2) {
      const a = Math.atan2(y1 - y0, x1 - x0);
      const r = px(RADIUS);
      g.lineWidth = px(RADIUS * 0.7);
      g.moveTo(mx - Math.sin(a) * r, my + Math.cos(a) * r);
      g.lineTo(mx + Math.sin(a) * r, my - Math.cos(a) * r);
      g.stroke();
    }
  };
  /** Where somebody was out: a ring around the place that was touched, and a cross at it. */
  const mark = (g: CanvasRenderingContext2D, s: TrailState, hit: Hit, r: number, wide: number) => {
    const [x, y] = at(s, hit.x, hit.y);
    g.lineWidth = wide;
    for (const [color, extra] of [[palette.cloth, 3], [palette.ink, 0]] as const) {
      g.strokeStyle = color;
      g.lineWidth = wide + extra;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.stroke();
    }
    return [x, y] as const;
  };
  const sign = (g: CanvasRenderingContext2D, seat: number, x: number, y: number, r: number) => {
    g.beginPath();
    signPoints(seat).forEach(([dx, dy], i) => (i ? g.lineTo(x + dx * r, y + dy * r) : g.moveTo(x + dx * r, y + dy * r)));
    g.closePath();
    g.fillStyle = palette.threads[seat] as string;
    g.strokeStyle = palette.cloth;
    g.lineJoin = 'round';
    g.lineWidth = 3;
    g.stroke();
    g.fill();
  };

  return {
    el,
    fit(next, colors) {
      layout = next;
      palette = colors;
      ratio = Math.min(3, globalThis.devicePixelRatio || 1);
      const { x, y, w, h } = next.field;
      Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
      for (const c of [lower, upper]) {
        c.width = Math.round(w * ratio);
        c.height = Math.round(h * ratio);
      }
      key = '';
      dirty = [];
    },
    show({ state: s, prev, part, signs, fresh }) {
      if (!base || !top || !layout) return;
      const now = `${s.seed}:${s.round}:${s.lines.length}`;
      if (now !== key) {
        key = now;
        clean(base, s);
      }
      s.lines.forEach((line, seat) =>
        line.strokes.forEach((stroke, k) => {
          const known = done[seat] as number[];
          const have = known[k] ?? 0;
          const total = stroke.p.length / 2 - 1;
          if (total <= have) return;
          const pieces = piecesOf(seat, stroke);
          for (let i = have; i < total; i++) {
            const p = pieces[i] as (typeof pieces)[number];
            piece(base, s, seat, p.ax, p.ay, p.bx, p.by);
            // The round end of the next pieces would cover a mark that is set at once.
            if (i >= LAG) stitch(base, s, seat, pieces[i - LAG] as Piece, i - LAG);
          }
          known[k] = total;
        })
      );
      for (; marked < s.hits.length; marked++) {
        const hit = s.hits[marked] as Hit;
        const [x, y] = mark(base, s, hit, px(2.6), 2);
        if (hit.by === EDGE) continue;
        base.beginPath();
        base.arc(x, y, 2, 0, 7);
        base.fillStyle = palette.ink;
        base.fill();
      }
      top.setTransform(ratio, 0, 0, ratio, 0, 0);
      for (const [x, y, w, h] of dirty) top.clearRect(x, y, w, h);
      dirty = [];
      const spot = (x: number, y: number, r: number) => dirty.push([x - r, y - r, 2 * r, 2 * r]);
      s.lines.forEach((line, seat) => {
        const p = prev[seat] ?? line;
        const [hx, hy] = line.alive ? [p.x + (line.x - p.x) * part, p.y + (line.y - p.y) * part] : [line.x, line.y];
        const [x, y] = at(s, hx, hy);
        const g = growing(s, seat);
        if (g) {
          piece(top, s, seat, g.ax, g.ay, hx, hy);
          const [gx, gy] = at(s, g.ax, g.ay);
          spot(gx, gy, px(RADIUS) + 3);
        }
        top.beginPath();
        // In a gap the thread runs under the cloth: a hollow head.
        top.arc(x, y, px(RADIUS) - (line.drawing ? 0 : 1), 0, 7);
        if (line.drawing) {
          top.fillStyle = palette.ink;
          top.fill();
        } else {
          top.fillStyle = palette.cloth;
          top.fill();
          top.strokeStyle = palette.threads[seat] as string;
          top.lineWidth = 2;
          top.stroke();
        }
        spot(x, y, px(RADIUS) + 3);
        if (signs <= 0 || !line.alive) return;
        const a = ((line.h * 2) / CIRCLE) * Math.PI - (layout?.turned ? Math.PI / 2 : 0);
        top.globalAlpha = signs;
        const [ux, uy] = [Math.cos(a), Math.sin(a)];
        const r = Math.max(9, px(3.2));
        // The sign stands behind the head, an arrow before it.
        sign(top, seat, x - ux * r * 1.7, y - uy * r * 1.7, r);
        top.strokeStyle = palette.ink;
        top.lineCap = 'round';
        top.lineJoin = 'round';
        top.lineWidth = 2.5;
        top.beginPath();
        const [tx, ty] = [x + ux * r * 2.4, y + uy * r * 2.4];
        top.moveTo(x + ux * r * 0.8, y + uy * r * 0.8);
        top.lineTo(tx, ty);
        for (const side of [-1, 1]) {
          top.moveTo(tx, ty);
          top.lineTo(tx - (ux - side * uy) * r * 0.6, ty - (uy + side * ux) * r * 0.6);
        }
        top.stroke();
        top.globalAlpha = 1;
        spot(x, y, r * 4);
      });
      for (const hit of s.hits) {
        const f = fresh(hit);
        if (f <= 0) continue;
        const r = px(2.6) + px(6) * f;
        const [x, y] = mark(top, s, hit, r, 3);
        spot(x, y, r + 5);
      }
    }
  };
}
