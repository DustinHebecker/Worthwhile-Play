import type { ContentMigrations } from '@wp/adventure-engine';

/**
 * Content migrations of Adventure A (docs/design/adventures.md § 5.2): one step per released content version.
 *
 * 1 → 2 (chapter 1 added): the prologue used to end the game when the ferry crossed. A save that ended there
 * continues on the far shore, where chapter 1 begins; every other version-1 save is already a valid
 * version-2 save (ids are append-only).
 */
export const MIGRATIONS: ContentMigrations = {
  1: (s) => {
    if (s['ended'] !== 'prologue-end') return s;
    const visited = Array.isArray(s['visited']) ? (s['visited'] as unknown[]) : [];
    return { ...s, ended: null, dialogue: null, scene: 'landing', visited: visited.includes('landing') ? visited : [...visited, 'landing'] };
  }
};
