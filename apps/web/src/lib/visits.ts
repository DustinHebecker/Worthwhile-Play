/** What the start page remembers for the way back: the games opened last, and the section one came from. On this device only. */
import type { KeyValueStorage } from './preferences';

/** Among the preferences, so that "Delete all saved games" removes it as well. */
const RECENT = 'wp:pref:~home:recent';
const MOST = 12;
type Some = Pick<KeyValueStorage, 'getItem' | 'setItem'> | undefined;

export function recentGames(storage: Some): string[] {
  try {
    const value: unknown = JSON.parse(storage?.getItem(RECENT) ?? '[]');
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string').slice(0, MOST) : [];
  } catch {
    return [];
  }
}
export function noteGame(storage: Some, id: string): void {
  try {
    storage?.setItem(RECENT, JSON.stringify([id, ...recentGames(storage).filter((x) => x !== id)].slice(0, MOST)));
  } catch {
    // Not remembered.
  }
}

let from = '/';
/** Where "back to the games" leads: the section it was opened from, as long as the page lives. */
export const homeHref = (): string => from;
export const cameFrom = (href: string): void => {
  from = href;
};
