import type { ContentMigrations } from '@wp/adventure-engine';

/**
 * Content migrations of Adventure B (docs/design/adventures.md § 5.2): one step per released content version.
 *
 * 1 → 2 (chapter 2 added, the Bronze-Age site): chapter 1 used to end the game when the core went into the tuner dock.
 * Now that moment is the chapter turn: the fold pulls the technician to the hill settlement (story travel). A save
 * that ended there continues on the hill, as the new chapter exit leaves it; every other version-1 save is already a
 * valid version-2 save (ids are append-only; the eras are derived from the scene, so a save needs nothing for them).
 */

const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const visit = (s: Record<string, unknown>, scene: string): unknown[] => (list(s['visited']).includes(scene) ? list(s['visited']) : [...list(s['visited']), scene]);

export const MIGRATIONS: ContentMigrations = {
  1: (s) => (s['ended'] === 'slice-end' ? { ...s, ended: null, dialogue: null, scene: 'hill', visited: visit(s, 'hill') } : s)
};
