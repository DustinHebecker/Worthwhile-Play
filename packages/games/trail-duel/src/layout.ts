/**
 * Where cloth and thumbs go on a screen (pure, CSS pixels). The long side of the cloth lies along the long side of the screen; the
 * thumbs have their places at the two short ends, beside the cloth and never on it. Lying across, the whole picture is turned, not
 * mirrored.
 */
import { CIRCLE, FINE, fieldFor, turnOf } from './rules';

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}
export interface Pad extends Box {
  readonly seat: number;
  /** Which way is up for the person: 0 upright, CIRCLE / 2 for the one opposite. */
  readonly facing: number;
}
export interface Layout {
  readonly turned: boolean;
  /** Pixels per unit. */
  readonly scale: number;
  readonly field: Box;
  readonly pads: readonly Pad[];
  readonly pause: Box;
}
/** Depth of the strip for thumbs, and of the one that only shows names and keys. */
export const STRIP = { least: 116, share: 0.16, most: 180, names: 52 } as const;
export const BUTTON = 48;
const SPACE = 6;

/** People at the near end (bottom, or right when lying across): 1st and 3rd; the others sit opposite. */
const near = (seat: number): boolean => seat % 2 === 0;

/** `field`: the cloth of a round under way, which keeps its shape; null picks the shape that fits. */
export function layoutOf(width: number, height: number, people: number, touch: boolean, field: { readonly w: number; readonly h: number } | null): Layout {
  const turned = width > height;
  const [long, short] = turned ? [width, height] : [height, width];
  const depth = touch ? Math.round(Math.max(STRIP.least, Math.min(STRIP.most, long * STRIP.share))) : STRIP.names;
  const far = people > 1 && touch ? depth : 0;
  const room = { long: Math.max(60, long - depth - far - 2 * SPACE), short: Math.max(60, short - 2 * SPACE) };
  const { w, h } = field ?? fieldFor(Math.min(room.short, room.long), room.long);
  const scale = Math.min(room.long / h, room.short / w);
  // Along: from the far end to the near one. Across: from left to right for the person at the near end.
  const place = (along: number, across: number, l: number, a: number): Box => (turned ? { x: along, y: short - across - a, w: l, h: a } : { x: across, y: along, w: a, h: l });
  const middle = (a: number, b: number) => (a - b) / 2;
  const box = place(far + SPACE + middle(room.long, h * scale), SPACE + middle(room.short, w * scale), h * scale, w * scale);
  const seats = Array.from({ length: people }, (_, i) => i);
  // Without touch everybody sits before the screen: one row of names.
  const row = (at: readonly number[], along: number, wide: number, facing: number): Pad[] => {
    const button = wide < short ? BUTTON + SPACE : 0;
    const each = wide / at.length;
    return at.map((seat, i) => ({ seat, facing, ...place(along, i * each + (at.length === 1 || i >= at.length / 2 ? button : 0), depth, each) }));
  };
  const upright = people === 1 || !touch;
  const facing = upright ? 0 : turned ? (CIRCLE * 3) / 4 : 0;
  const close = touch ? seats.filter(near) : seats;
  const pads = [
    ...row(close, long - depth, short - BUTTON - SPACE, facing),
    // The person opposite sees the cloth from the other side: left and right change places.
    ...(touch ? row(seats.filter((s) => !near(s)).reverse(), 0, short, turnOf(facing + CIRCLE / 2)) : [])
  ].sort((a, b) => a.seat - b.seat);
  const left = close.length === 1 ? 0 : Math.ceil(close.length / 2) * ((short - BUTTON - SPACE) / close.length);
  return { turned, scale, field: box, pads, pause: place(long - depth + (depth - BUTTON) / 2, left + SPACE / 2, BUTTON, BUTTON) };
}

/** Which person's place is this? One person alone may put the thumb anywhere. */
export function padAt(l: Layout, x: number, y: number): number | null {
  if (l.pads.length === 1) return 0;
  return l.pads.find((p) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h)?.seat ?? null;
}
/** A direction on the screen as one on the cloth. */
export const toField = (l: Pick<Layout, 'turned'>, angle: number): number => turnOf(l.turned ? angle + CIRCLE / 4 : angle);
/** A place on the cloth (state numbers) on the screen, relative to the corner of the field. */
export function toScreen(l: Pick<Layout, 'turned' | 'scale'>, field: { readonly w: number }, x: number, y: number): [number, number] {
  const k = l.scale / FINE;
  return l.turned ? [y * k, field.w * l.scale - x * k] : [x * k, y * k];
}
