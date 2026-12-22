/**
 * Games shown as one catalogue card with a chooser page (`/collections/<id>`). Each member stays a game of its own:
 * own id, own save, own URL (`/games/<id>`, deep links and installed-app starts keep working).
 */
export interface Collection {
  readonly id: string;
  /** Member game ids, in the order the chooser lists them; the card takes the place of the first one. */
  readonly members: readonly string[];
}

/** Owner (2026-12-10): the adventure campaigns as one card with a chooser; each keeps its own saved game (C since 2026-12-22). */
export const COLLECTIONS: readonly Collection[] = [{ id: 'adventures', members: ['adventure-a', 'adventure-b', 'adventure-c'] }];

export const findCollection = (id: string): Collection | undefined => COLLECTIONS.find((c) => c.id === id);
export const collectionOf = (gameId: string): Collection | undefined => COLLECTIONS.find((c) => c.members.includes(gameId));
