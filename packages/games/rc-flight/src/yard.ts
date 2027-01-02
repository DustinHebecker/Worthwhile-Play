/** What stands near the pilot in free flight to practise with (pure): loads, modules of the crane helicopter, a ring to set down in, a bowl with a fire. */
import { itemAt, ITEMS, type Item, type ItemKind } from './cargo';
import { length, sub, type Vec3 } from './math';
import { clearance, floorAt, REACH, overWater, type PlaceDef } from './place';

export interface Fire {
  readonly p: Vec3;
  /** Radius within which water reaches it, m. */
  readonly r: number;
}
export interface Yard {
  readonly items: readonly Item[];
  /** Middle of the ring to set down in, and its radius, m. */
  readonly ring: { readonly p: Vec3; readonly r: number } | null;
  readonly fires: readonly Fire[];
}
const KINDS: readonly ItemKind[] = ['winch', 'tank', 'box', 'parcel', 'food', 'crate', 'pot', 'beam', 'bulb'];
export const RING = 2.2;
/** Distance between what stands there, m, and how far round the start it may be. */
const APART = 3.6;
const FAR = 64;
/** Nothing stands nearer to where aircraft are thrown, m. */
const NEAR = 5;

/** Level, dry, nothing beside it and free above: its floor, or null. */
export function spotAt(place: PlaceDef, x: number, y: number, top: number, room: number): Vec3 | null {
  const z = floorAt(place, x, y, top);
  if (overWater(place, x, y, top) || Math.abs(x) > place.half[0] - 30 || Math.abs(y) > place.half[1] - 30) return null;
  for (let k = 0; k < 8; k++) {
    const [a, b] = [x + Math.cos((k * Math.PI) / 4) * room, y + Math.sin((k * Math.PI) / 4) * room];
    if (overWater(place, a, b, top) || Math.abs(floorAt(place, a, b, top) - z) > 0.16 * room) return null;
  }
  for (const up of [0.4 + room * 0.5, room + 1, room + 3, room + 6]) if (clearance(place, [x, y, z + up]) < Math.min(up, room, REACH) - 1e-6) return null;
  return [x, y, z];
}
const cache = new WeakMap<PlaceDef, Yard>();
/** Rings round the start, nearest first, always in the same order: the same spots in every flight. */
export function yardOf(place: PlaceDef): Yard {
  const known = cache.get(place);
  if (known) return known;
  const { p: s, h } = place.start;
  const taken: Vec3[] = [];
  const next = (room: number): Vec3 | null => {
    for (let r = NEAR; r <= FAR; r += 2.4)
      for (let k = 0, n = Math.round(r * 1.7); k < n; k++) {
        // Beside and ahead of where one looks at the start, then behind.
        const a = h + (k % 2 ? 1 : -1) * (0.35 + (Math.ceil(k / 2) / n) * 2 * Math.PI);
        const at = spotAt(place, s[0] + Math.cos(a) * r, s[1] + Math.sin(a) * r, s[2] + 1, room);
        if (at && taken.every((t) => length(sub(t, at)) > APART + room)) {
          taken.push(at);
          return at;
        }
      }
    return null;
  };
  const ring = next(RING);
  const items = KINDS.flatMap((kind): Item[] => {
    const at = next(kind === 'beam' ? 1.7 : 1);
    return at ? [itemAt(kind, [at[0], at[1], at[2] + ITEMS[kind].half[2]], h)] : [];
  });
  const fire = next(1.6);
  const yard: Yard = { items, ring: ring && { p: ring, r: RING }, fires: fire ? [{ p: fire, r: 3.2 }] : [] };
  cache.set(place, yard);
  return yard;
}
