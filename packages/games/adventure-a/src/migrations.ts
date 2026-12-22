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
 *
 * 3 → 4 (chapter 3 added): the keepers' plan is read at the desk instead of being carried in two halves. A save
 * holding either half (or having used them) knows the plan; the halves leave the inventory and the selection.
 * A save that ended with chapter 2 continues in the reading room of the archive.
 *
 * 4 → 5 (chapters 4 and 5 added in one release): a save that ended with chapter 3 continues at the foot of the stair into the
 * Undercroft. (Chapter 1's warden also gained a conversation topic; that needs nothing in a save.)
 *
 * 5 → 6 (chapter 6 added): a save that ended with chapter 5 continues in the antechamber of the council chamber,
 * with the hound fight's counters at rest as the new chapter exit leaves them.
 *
 * 6 → 7 (chapter 7 added): a save that ended with chapter 6 continues on the canal quay, the canal head full as
 * the water-gate now leaves it.
 *
 * 7 → 8 (chapters 8–13 added, to the end): a save that ended with chapter 7 continues at the mouth of the old
 * shafts, the canal's water and the eel fight's counters at rest as the chapter exit leaves them.
 *
 * 8 → 9 (the second season, chapters 14–17): the road out of the valley used to end the game, in either of two endings.
 * Now it leads north. A save that ended there continues in the waystation below the pass, whichever way the great sluice
 * was left; the tools the road leaves with the keepers are used up, in the road's order, so the save equals a new
 * playthrough at the turn.
 *
 * 9 → 10 (chapters 18–21): the door in the dam used to end the game. A save that ended there continues behind it, in the warm
 * gallery.
 *
 * 10 → 11 (chapters 22–26, to the end): the far arch under the dam used to end the game. A save that ended there continues on
 * the shore of the older water.
 */

const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const visit = (s: Record<string, unknown>, scene: string): unknown[] => (list(s['visited']).includes(scene) ? list(s['visited']) : [...list(s['visited']), scene]);
const HALVES = ['plan-top', 'plan-bottom'];
/** What stays with the keepers when the road leads north (`homecoming`, `road`). */
const LEFT_BEHIND = ['rake', 'oil-can', 'ledger', 'punt-pole'];
export const MIGRATIONS: ContentMigrations = {
  1: (s) => {
    if (s['ended'] !== 'prologue-end') return s;
    return { ...s, ended: null, dialogue: null, scene: 'landing', visited: visit(s, 'landing') };
  },
  2: (s) => {
    const flags = typeof s['flags'] === 'object' && s['flags'] !== null ? (s['flags'] as Record<string, unknown>) : {};
    const out = { ...s, flags: { ...flags, room: 3 } };
    return s['ended'] === 'shore-end' ? { ...out, ended: null, dialogue: null, scene: 'gate', visited: visit(s, 'gate') } : out;
  },
  3: (s) => {
    const items = list(s['items']);
    const used = list(s['used']);
    const hadHalf = [...items, ...used].some((x) => HALVES.includes(x as string));
    const clues = list(s['clues']);
    const out: Record<string, unknown> = {
      ...s,
      items: items.filter((x) => !HALVES.includes(x as string)),
      used: used.filter((x) => !HALVES.includes(x as string)),
      clues: hadHalf && !clues.includes('sluice-plan') ? [...clues, 'sluice-plan'] : clues,
      selected: HALVES.includes(s['selected'] as string) ? null : s['selected']
    };
    return s['ended'] === 'works-end' ? { ...out, ended: null, dialogue: null, scene: 'reading-room', visited: visit(s, 'reading-room') } : out;
  },
  4: (s) => (s['ended'] === 'archive-end' ? { ...s, ended: null, dialogue: null, scene: 'stair-foot', visited: visit(s, 'stair-foot') } : s),
  5: (s) => {
    if (s['ended'] !== 'foundry-end') return s;
    const flags = typeof s['flags'] === 'object' && s['flags'] !== null ? { ...(s['flags'] as Record<string, unknown>) } : {};
    for (const f of ['fatigue', 'hound-wounds', 'hound-step']) delete flags[f];
    return { ...s, flags, ended: null, dialogue: null, scene: 'antechamber', visited: visit(s, 'antechamber') };
  },
  6: (s) => {
    if (s['ended'] !== 'council-end') return s;
    const flags = typeof s['flags'] === 'object' && s['flags'] !== null ? (s['flags'] as Record<string, unknown>) : {};
    return { ...s, flags: { ...flags, 'canal-head': 3 }, ended: null, dialogue: null, scene: 'quay', visited: visit(s, 'quay') };
  },
  7: (s) => (s['ended'] === 'canals-end' ? { ...s, ended: null, dialogue: null, scene: 'shaft-mouth', visited: visit(s, 'shaft-mouth') } : s),
  8: (s) => {
    if (s['ended'] !== 'restored-end' && s['ended'] !== 'opened-end') return s;
    const items = list(s['items']);
    const behind = LEFT_BEHIND.filter((x) => items.includes(x));
    return {
      ...s,
      items: items.filter((x) => !behind.includes(x as string)),
      used: [...list(s['used']), ...behind],
      selected: behind.includes(s['selected'] as string) ? null : s['selected'],
      ended: null,
      dialogue: null,
      scene: 'way-hut',
      visited: visit(s, 'way-hut')
    };
  },
  9: (s) => (s['ended'] === 'dam-end' ? { ...s, ended: null, dialogue: null, scene: 'warm-gallery', visited: visit(s, 'warm-gallery') } : s),
  10: (s) => (s['ended'] === 'lake-end' ? { ...s, ended: null, dialogue: null, scene: 'lake-shore', visited: visit(s, 'lake-shore') } : s)
};
