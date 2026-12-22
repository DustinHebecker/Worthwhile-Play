import type { Adventure } from '@wp/adventure-engine';
import { OFFICE } from './office';
import { PAPERS } from './papers';

/**
 * Adventure C, working title *Agent Nobody* (docs/design/adventure-c.md): a clerk of the Office for Undeliverable Letters
 * takes on the role of an agent who was never more than a file. Increment C1: prologue and chapters 1–2.
 *
 * Structure only: ids, geometry, conditions, effects. Every text is in `content/`, every picture in `art.ts`.
 */
export const ADVENTURE_C: Adventure = {
  id: 'adventure-c',
  contentVersion: 1,
  start: { scene: 'sorting-room' },
  flags: { ...OFFICE.flags, ...PAPERS.flags },
  items: [...OFFICE.items, ...PAPERS.items],
  clues: [...OFFICE.clues, ...PAPERS.clues],
  scenes: [...OFFICE.scenes, ...PAPERS.scenes],
  combinations: [],
  deductions: OFFICE.deductions,
  dialogues: [...OFFICE.dialogues, ...PAPERS.dialogues],
  goals: [...OFFICE.goals, ...PAPERS.goals],
  chapters: [...OFFICE.chapters, ...PAPERS.chapters],
  // The first chapter is the prologue (progress labels: "Prologue", then "Chapter 1" …).
  prologue: true,
  // Not `complete`: the ending is provisional ("more to come").
  endings: PAPERS.endings,
  duels: PAPERS.duels,
  guises: [{ id: 'tuner', when: { flag: 'tuner-cover' } }, { id: 'clerk', when: { not: { flag: 'tuner-cover' } } }]
};
