import type { Adventure } from '@wp/adventure-engine';
import { COPY } from './copy';
import { OFFICE } from './office';
import { PAPERS } from './papers';
import { SPA } from './spa';
import { TRAIN } from './train';

/**
 * Adventure C, working title *Agent Nobody* (docs/design/adventure-c.md): a clerk of the Office for Undeliverable Letters
 * takes on the role of an agent who was never more than a file. Increments C1 (prologue, chapters 1–2) and C2 (3–6).
 *
 * Structure only: ids, geometry, conditions, effects. Every text is in `content/`, every picture in `art*.ts`.
 */
export const ADVENTURE_C: Adventure = {
  id: 'adventure-c',
  contentVersion: 2,
  start: { scene: 'sorting-room' },
  flags: { ...OFFICE.flags, ...PAPERS.flags, ...TRAIN.flags, ...SPA.flags, ...COPY.flags },
  items: [...OFFICE.items, ...PAPERS.items, ...TRAIN.items, ...SPA.items],
  clues: [...OFFICE.clues, ...PAPERS.clues, ...TRAIN.clues, ...SPA.clues, ...COPY.clues],
  scenes: [...OFFICE.scenes, ...PAPERS.scenes, ...TRAIN.scenes, ...SPA.scenes, ...COPY.scenes],
  combinations: TRAIN.combinations,
  deductions: [...OFFICE.deductions, ...SPA.deductions],
  dialogues: [...OFFICE.dialogues, ...PAPERS.dialogues, ...TRAIN.dialogues, ...COPY.dialogues],
  goals: [...OFFICE.goals, ...PAPERS.goals, ...TRAIN.goals, ...SPA.goals, ...COPY.goals],
  chapters: [...OFFICE.chapters, ...PAPERS.chapters, ...TRAIN.chapters, ...SPA.chapters, ...COPY.chapters],
  // The first chapter is the prologue (progress labels: "Prologue", then "Chapter 1" …).
  prologue: true,
  // Not `complete`: the ending is provisional ("more to come").
  endings: COPY.endings,
  duels: [...PAPERS.duels, ...TRAIN.duels],
  guises: [
    { id: 'guest', when: { flag: 'guest-cover' } },
    { id: 'tuner', when: { flag: 'tuner-cover' } },
    { id: 'clerk', when: { not: { flag: 'tuner-cover' } } }
  ]
};
