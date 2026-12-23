import { isRecord } from '@wp/game-core';
import type { ContentMigrations } from '@wp/adventure-engine';
import { HE_STARTS, PLACES } from './town';

/**
 * Content migrations of Adventure C (pure JSON → JSON, tested with fixtures of released versions).
 *
 * 1 → 2 (chapters 3–6 added): chapter 2 used to end the game with the ticket in hand. Now that moment is the way to the
 * station. A save that ended there goes on at the platform, as the new way out of the hotel leaves it; every other
 * version-1 save is already a valid version-2 save.
 *
 * 2 → 3 (chapters 7–10 added): the provisional end after chapter 6 becomes the first step into the old town, with the
 * follower where he waits for you.
 *
 * 3 → 4 (chapters 11–13 added, both endings): the hand on your sleeve after the ball leads to the harbour police.
 */
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const visit = (s: Record<string, unknown>, scene: string): unknown[] => (list(s['visited']).includes(scene) ? list(s['visited']) : [...list(s['visited']), scene]);

export const MIGRATIONS: ContentMigrations = {
  1: (s) => (s['ended'] === 'ticket-end' ? { ...s, ended: null, dialogue: null, scene: 'platform', visited: visit(s, 'platform') } : s),
  2: (s) => (s['ended'] === 'marked-end' ? { ...s, ended: null, dialogue: null, scene: 'old-town', visited: visit(s, 'old-town'), flags: { ...(isRecord(s['flags']) ? s['flags'] : {}), 'walk-foe': PLACES.indexOf(HE_STARTS) } } : s),
  3: (s) => (s['ended'] === 'ball-end' ? { ...s, ended: null, dialogue: null, scene: 'watch-bench', visited: visit(s, 'watch-bench') } : s)
};
