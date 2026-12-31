/**
 * How the start page is divided (owner 2026-12-31: "sections wie recommended ..., favourits, aufwendige spiele, mini spiele,
 * multiplayer, lernspiele, lernanwendung"). An entry is a game or a collection, named by the id of its card. Every entry has
 * one kind; games for several people are found by `metadata.players`; "recommended" is a list kept by hand.
 */
import type { GameMetadata } from '@wp/game-core';
import { collectionOf } from './collections';

export const SECTIONS = ['recommended', 'favourites', 'together', 'big', 'mini', 'learn', 'practice', 'all'] as const;
export type SectionId = (typeof SECTIONS)[number];
export type Kind = 'big' | 'mini' | 'learn' | 'practice';

/** The card a game stands on: its collection's, or its own. */
export const cardOf = (gameId: string): string => collectionOf(gameId)?.id ?? gameId;

/** The large games and those that stood at the top before there were sections, in that order (owner 2026-10-14, 2026-12-31). */
export const RECOMMENDED: readonly string[] = [
  'relay-command', 'card-quest', 'nonogram', 'tower-defense', 'node-conquest', 'pixel-peel', 'hold-the-line', 'adventures', 'rc-racer', 'rc-flight',
  'snow-glide', 'chess', 'minesweeper', 'word-guess', 'stack-duel', 'skyscrapers', 'lights-out', 'sokoban', 'laser-circuit', 'circuit-puzzle', 'memory',
  'poker', 'skat', 'many-lives'
];
const BIG = ['relay-command', 'card-quest', 'tower-defense', 'node-conquest', 'hold-the-line', 'adventures', 'rc-racer', 'rc-flight', 'snow-glide', 'chess', 'poker', 'skat', 'many-lives'];
/** Something about the world is learned while playing. */
const LEARN = ['memory', 'atlas-explorer', 'timeline', 'harmony', 'balance-lab', 'ecosystem', 'fermi-lab', 'probability-detective', 'logic-path', 'mini-optimizer'];
/** Exercises for one ability or for one's own material. */
const PRACTICE = [
  'review', 'association', 'faces-names', 'sequence-memory', 'spatial-memory', 'n-back', 'prospective-memory', 'signal-watch', 'visual-search',
  'distractor-control', 'deep-read', 'audience-switch', 'compression-challenge', 'briefing-game', 'ambiguity-detector'
];
const KINDS = new Map<string, Kind>([...BIG.map((id) => [id, 'big'] as const), ...LEARN.map((id) => [id, 'learn'] as const), ...PRACTICE.map((id) => [id, 'practice'] as const)]);
/** Whatever is not listed is a small game: puzzles, board games, games for the table. */
export const kindOf = (cardId: string): Kind => KINDS.get(cardId) ?? 'mini';
export const LISTED: readonly string[] = [...RECOMMENDED, ...KINDS.keys()];

export const isSection = (v: unknown): v is SectionId => (SECTIONS as readonly unknown[]).includes(v);

export interface Entry {
  readonly id: string;
  readonly metadata: Pick<GameMetadata, 'players'>;
}
/** The entries of a section in their order: hand-made lists as written, all others as in the catalogue. */
export function entriesOf<T extends Entry>(section: SectionId, entries: readonly T[], favourites: readonly string[]): T[] {
  const listed = (ids: readonly string[]) => ids.flatMap((id) => entries.find((e) => e.id === id) ?? []);
  switch (section) {
    case 'recommended':
      return listed(RECOMMENDED);
    case 'favourites':
      return listed(favourites);
    case 'together':
      return entries.filter((e) => e.metadata.players);
    case 'all':
      return [...entries];
    default:
      return entries.filter((e) => kindOf(e.id) === section);
  }
}

/** Letters without marks, lower case: "Schätz" finds "schatz", and the other way round. */
const plain = (s: string): string => s.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase();
/** Does every word of the search stand somewhere in the texts? */
export function matches(search: string, texts: readonly string[]): boolean {
  const all = plain(texts.join(' '));
  return plain(search).split(/\s+/).every((word) => all.includes(word));
}
