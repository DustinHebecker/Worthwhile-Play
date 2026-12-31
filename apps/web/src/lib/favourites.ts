/**
 * The player's own favourites: ids of cards in the player's order, on this device only. They can be taken to another device
 * by a link or a line of text (owner 2026-12-31); what comes in is untrusted and never replaces anything by itself.
 */
import type { KeyValueStorage } from './preferences';

const KEY = 'wp:favourites';
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MOST = 200;
/** Name of the parameter in a link that carries favourites. */
export const PARAM = 'favourites';

const clean = (ids: readonly unknown[]): string[] => [...new Set(ids.filter((id): id is string => typeof id === 'string' && id.length <= 64 && ID.test(id)))].slice(0, MOST);

export interface Favourites {
  list(): readonly string[];
  has(id: string): boolean;
  /** Adds at the end or removes; tells whether it is one now. */
  toggle(id: string): boolean;
  add(ids: readonly string[]): void;
  /** Moves one by `by` places. */
  move(id: string, by: number): void;
}
export function createFavourites(storage: Pick<KeyValueStorage, 'getItem' | 'setItem' | 'removeItem'> | undefined): Favourites {
  let kept: string[] = [];
  const read = (): string[] => {
    try {
      const raw = storage?.getItem(KEY);
      const value: unknown = raw ? JSON.parse(raw) : raw === null ? [] : kept;
      kept = Array.isArray(value) ? clean(value) : [];
    } catch {
      // Storage blocked: they last as long as the page.
    }
    return kept;
  };
  const write = (ids: readonly string[]) => {
    kept = clean(ids);
    try {
      if (kept.length) storage?.setItem(KEY, JSON.stringify(kept));
      else storage?.removeItem(KEY);
    } catch {
      // As above.
    }
  };
  return {
    list: read,
    has: (id) => read().includes(id),
    toggle(id) {
      const now = read();
      const next = !now.includes(id);
      write(next ? [...now, id] : now.filter((x) => x !== id));
      return next;
    },
    add: (ids) => write([...read(), ...ids]),
    move(id, by) {
      const now = [...read()];
      const from = now.indexOf(id);
      const to = from + by;
      if (from < 0 || to < 0 || to >= now.length) return;
      now.splice(to, 0, ...now.splice(from, 1));
      write(now);
    }
  };
}

export const toLink = (ids: readonly string[], origin: string): string => `${origin}/?${PARAM}=${ids.join(',')}`;
/** Ids in a pasted link or list, in their order: anything that is not an id is only a separator. Unknown ones are left out by `known`. */
export function fromText(text: string, known: (id: string) => boolean): string[] {
  const at = text.indexOf(`${PARAM}=`);
  let part = at < 0 ? text : text.slice(at + PARAM.length + 1).split(/[&#\s]/)[0]!;
  try {
    part = decodeURIComponent(part);
  } catch {
    // Not encoded: as it is.
  }
  return clean(part.slice(0, 20_000).toLowerCase().split(/[^a-z0-9-]+/)).filter(known);
}
