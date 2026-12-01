import type { ContentMigrations } from '@wp/adventure-engine';

/**
 * Content migrations of Adventure A (docs/design/adventures.md § 5.2): one step per released content version.
 *
 * 1 → 2 (chapter 1 added): the prologue used to end the game when the ferry crossed. A save that ended there
 * continues on the far shore, where chapter 1 begins; every other version-1 save is already a valid
 * version-2 save (ids are append-only).
 *
 * 2 → 3 (chapter 2 added): the reading room inside the dam starts full (a start flag older saves never got),
 * and a save that ended with chapter 1 continues at the open gate, where the passage into the works now is.
 */
export const MIGRATIONS: ContentMigrations = {
  1: (s) => {
    if (s['ended'] !== 'prologue-end') return s;
    const visited = Array.isArray(s['visited']) ? (s['visited'] as unknown[]) : [];
    return { ...s, ended: null, dialogue: null, scene: 'landing', visited: visited.includes('landing') ? visited : [...visited, 'landing'] };
  },
  2: (s) => {
    const flags = typeof s['flags'] === 'object' && s['flags'] !== null ? (s['flags'] as Record<string, unknown>) : {};
    const out = { ...s, flags: { ...flags, room: 3 } };
    return s['ended'] === 'shore-end' ? { ...out, ended: null, dialogue: null, scene: 'gate' } : out;
  }
};
