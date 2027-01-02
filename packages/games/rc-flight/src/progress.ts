/** Keeps which missions are done: in the game's library (ADR 0012), so it outlives every flight and travels with export and import. */
import type { GameContext } from '@wp/game-core';
import { joined, NO_PROGRESS, noteStory, readProgress, type Progress, type Story } from './story';

const ID = 'story';
export interface ProgressStore {
  readonly now: () => Progress;
  /** Resolves when what was kept has been read, or cannot be read. */
  readonly ready: Promise<void>;
  /** A mission has ended. Resolves to false if that could not be kept. */
  note(story: Story): Promise<boolean>;
}
export function createProgress({ library, preferences }: Pick<GameContext, 'library' | 'preferences'>, name: string): ProgressStore {
  let mine: Progress = NO_PROGRESS;
  const read = async (): Promise<Progress> => readProgress(library ? (await library.get(ID))?.data : preferences?.get(ID));
  const ready = read().then(
    (kept) => void (mine = joined(mine, kept)),
    () => undefined
  );
  /** One after the other, so that none overwrites a newer one. */
  let last: Promise<unknown> = ready;
  const keep = async (): Promise<boolean> => {
    try {
      // Another tab may have finished something meanwhile.
      const data = readProgress({ done: [...mine.done, ...(await read()).done], late: mine.late });
      if (library) await library.put({ id: ID, name, data });
      else preferences?.set(ID, data);
      mine = { done: joined(mine, data).done, late: mine.late };
      return true;
    } catch {
      return false;
    }
  };
  return {
    now: () => mine,
    ready,
    note(story) {
      mine = noteStory(mine, story);
      const done = last.then(keep);
      last = done;
      return done;
    }
  };
}
