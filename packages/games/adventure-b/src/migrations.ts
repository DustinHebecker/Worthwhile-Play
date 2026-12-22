import type { ContentMigrations } from '@wp/adventure-engine';

/**
 * Content migrations of Adventure B (docs/design/adventures.md § 5.2): one step per released content version.
 *
 * 1 → 2 (chapter 2 added, the Bronze-Age site): chapter 1 used to end the game when the core went into the tuner dock.
 * Now that moment is the chapter turn: the fold pulls the technician to the hill settlement (story travel). A save
 * that ended there continues on the hill, as the new chapter exit leaves it; every other version-1 save is already a
 * valid version-2 save (ids are append-only; the eras are derived from the scene, so a save needs nothing for them).
 *
 * 2 → 3 (chapter 3 added, the harbour town): chapter 2 used to end the game when the new stone stood in the circle.
 * Now that moment is the chapter turn: the fold carries the technician on to the harbour quay (story travel, era
 * `harbour`). A save that ended there continues on the quay, as the new chapter exit leaves it (the circle's stage is
 * solved and its room run already cleared); every other version-2 save is already a valid version-3 save.
 *
 * 3 → 4 (chapter 4 added, the station now, changed): chapter 3 used to end the game when the brig crossed the bar.
 * Now that moment is the chapter turn: the fold carries the technician forward to the station's calibration bay (era
 * `now`). A save that ended there continues in the bay, as the new chapter exit leaves it — including the flag the
 * arrival sets (`now-back`: the arrival has been told), so the save equals a new playthrough at the turn; every other
 * version-3 save is already a valid version-4 save.
 *
 * 4 → 5 (chapter 5 added, the calibration night): chapter 4 used to end the game when the recorder woke. Now that moment
 * is the chapter turn: the recorder plays the night of the failed calibration (the clue `night-record`), and the fold
 * carries the technician back into that night, to the calibration bay hours before chapter 1 (era `calibration`). A save
 * that ended there continues in that bay, as the new chapter exit leaves it — the recording learned, so the save equals
 * a new playthrough at the turn; every other version-4 save is already a valid version-5 save.
 *
 * 5 → 6 (chapter 6 added, the founding): chapter 5 used to end the game when the interlock switch flipped inside the
 * rig. Now that moment is the chapter turn: the run jumps to 11, and the fold carries the technician further back, to
 * the station's spine under construction (era `founding`). A save that ended there continues at the half-built anchor
 * ring, as the new chapter exit leaves it (the rig's stage solved and its run cleared, nothing else set on arrival), so
 * the save equals a new playthrough at the turn; every other version-5 save is already a valid version-6 save.
 *
 * 6 → 7 (chapter 7 added, the harbour decades later): chapter 6 used to end the game when the wedges locked at the ninth
 * pylon. Now that moment is the chapter turn: the fold carries the technician back to the harbour town, decades after
 * the brig first sailed (era `harbour-late`). A save that ended there continues on that quay, as the new chapter exit
 * leaves it (the wedging's stage solved and its run cleared, nothing set on arrival), so the save equals a new
 * playthrough at the turn; every other version-6 save is already a valid version-7 save.
 *
 * 7 → 8 (chapter 1 revised after the owner's playtest, 2026-12-08): the outer ring got its story (the fold through the
 * window, the chief's run plan, her recorder, Ilo's doubts and the chief it cannot find) and slow is earned — the tuner dock takes the chief's card
 * only once you know what the lab needs (the deduction `slow-plan`: the shutter's three beats against four moves, and
 * the chief's word that slowed it takes twice as long). In version 7, Ilo's lab topic said so itself ("slow mode would
 * give you time, but it needs a crew key card"), so a save that heard it (`chief-card`) but has not unsealed slow yet
 * keeps that promise: it learns the conclusion, and the card works in the dock as before. Every other version-7 save
 * is already a valid version-8 save (the new ids are added, none removed; no new flags or items).
 *
 * 8 → 9 (chapter 8 added, the hill generations later): chapter 7 used to end the game when the brig settled on the keel
 * blocks in the dry dock. Now that moment is the chapter turn: the green hill above the town shimmers like a fold, and
 * the fold carries the technician back to it, generations after the stone was raised (era `bronze-late`). A save that
 * ended there continues on that hill, as the new chapter exit leaves it (the dock's stage solved and its run cleared,
 * nothing set on arrival), so the save equals a new playthrough at the turn; every other version-8 save is already a
 * valid version-9 save.
 *
 * 9 → 10 (chapter 9 added, the second traveller's trail): chapter 8 used to end the game when the grove's roots bound the
 * slope below the circle. Now that moment is the chapter turn: the air over the circle folds and carries the technician
 * along a trail of small diamonds into the station now, to the keel gallery (era `now`). A save that ended there continues
 * in the gallery, as the new chapter exit leaves it (the slope's stage solved and its run cleared, nothing set on
 * arrival), so the save equals a new playthrough at the turn; every other version-9 save is already a valid version-10
 * save.
 *
 * 10 → 11 (chapter 10 added, the far-future station): chapter 9 used to end the game when the technician stepped into the
 * fold at the end of the keel gallery. Now that moment is the chapter turn: the fold carries the technician to the station
 * far in the future, to its calibration bay (era `far`). A save that ended there continues in that bay, as the new chapter
 * exit leaves it (nothing set on arrival), so the save equals a new playthrough at the turn; every other version-10 save
 * is already a valid version-11 save.
 *
 * 11 → 12 (chapters 11 to 13 added, the story complete): chapter 10 used to end the game when the prism in the heart was
 * whole. Now that moment is the chapter turn: the fold carries the technician back to the station now, to the outer ring
 * that stands twice (era `now`). A save that ended there continues at that seam, as the new chapter exit leaves it (the
 * heart's stage solved and its run cleared, nothing set on arrival), so the save equals a new playthrough at the turn;
 * every other version-11 save is already a valid version-12 save.
 *
 * 12 → 13 (time rooms run in real time, after the owner's playtest, 2026-12-22): a room in progress was counted in beats
 * and half beats; now it runs in ticks, and some rooms were retuned. A save in the middle of a room starts that room
 * again at its entry state (as "Reset room" does; nothing else is lost: solved rooms, items, clues and flags stay).
 * Every other version-12 save is already a valid version-13 save.
 */

const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const visit = (s: Record<string, unknown>, scene: string): unknown[] => (list(s['visited']).includes(scene) ? list(s['visited']) : [...list(s['visited']), scene]);
const learn = (s: Record<string, unknown>, clue: string): unknown[] => (list(s['clues']).includes(clue) ? list(s['clues']) : [...list(s['clues']), clue]);

export const MIGRATIONS: ContentMigrations = {
  1: (s) => (s['ended'] === 'slice-end' ? { ...s, ended: null, dialogue: null, scene: 'hill', visited: visit(s, 'hill') } : s),
  2: (s) => (s['ended'] === 'circle-end' ? { ...s, ended: null, dialogue: null, scene: 'quay', visited: visit(s, 'quay') } : s),
  3: (s) =>
    s['ended'] === 'harbour-end'
      ? { ...s, ended: null, dialogue: null, scene: 'bay', visited: visit(s, 'bay'), flags: { ...(s['flags'] as Record<string, number>), 'now-back': 1 } }
      : s,
  4: (s) =>
    s['ended'] === 'station-end'
      ? { ...s, ended: null, dialogue: null, scene: 'night-bay', visited: visit(s, 'night-bay'), clues: learn(s, 'night-record') }
      : s,
  5: (s) => (s['ended'] === 'night-end' ? { ...s, ended: null, dialogue: null, scene: 'found-spine', visited: visit(s, 'found-spine') } : s),
  6: (s) => (s['ended'] === 'founding-end' ? { ...s, ended: null, dialogue: null, scene: 'late-quay', visited: visit(s, 'late-quay') } : s),
  7: (s) => {
    const flags = (s['flags'] ?? {}) as Record<string, unknown>;
    return list(s['clues']).includes('chief-card') && !flags['p-slow'] ? { ...s, clues: learn(s, 'slow-plan') } : s;
  },
  8: (s) => (s['ended'] === 'harbour-late-end' ? { ...s, ended: null, dialogue: null, scene: 'hill-late', visited: visit(s, 'hill-late') } : s),
  9: (s) => (s['ended'] === 'grove-end' ? { ...s, ended: null, dialogue: null, scene: 'keel', visited: visit(s, 'keel') } : s),
  10: (s) => (s['ended'] === 'trail-end' ? { ...s, ended: null, dialogue: null, scene: 'far-bay', visited: visit(s, 'far-bay') } : s),
  11: (s) => (s['ended'] === 'far-end' ? { ...s, ended: null, dialogue: null, scene: 'seam', visited: visit(s, 'seam') } : s),
  12: (s) => {
    const time = s['time'] as Record<string, unknown> | undefined;
    return time?.['room'] ? { ...s, time: { ...time, room: null } } : s;
  }
};
