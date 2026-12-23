import type { Adventure } from '@wp/adventure-engine';
import { BALL } from './ball';
import { CARD_GAME } from './cards';
import { COAST } from './coast';
import { COPY } from './copy';
import { OFFICE } from './office';
import { PAPERS } from './papers';
import { SPA } from './spa';
import { TOWN } from './town';
import { TRAIN } from './train';

/**
 * Adventure C, working title *Agent Nobody* (docs/design/adventure-c.md): a clerk of the Office for Undeliverable Letters
 * takes on the role of an agent who was never more than a file. Increments C1 (prologue, chapters 1–2), C2 (3–6) and
 * C3 (7–10).
 *
 * Structure only: ids, geometry, conditions, effects. Every text is in `content/`, every picture in `art*.ts`.
 */
export const ADVENTURE_C: Adventure = {
  id: 'adventure-c',
  contentVersion: 3,
  start: { scene: 'sorting-room' },
  flags: { ...OFFICE.flags, ...PAPERS.flags, ...TRAIN.flags, ...SPA.flags, ...COPY.flags, ...TOWN.flags, ...COAST.flags, ...CARD_GAME.flags, ...BALL.flags },
  items: [...OFFICE.items, ...PAPERS.items, ...TRAIN.items, ...SPA.items, ...TOWN.items, ...COAST.items, ...CARD_GAME.items, ...BALL.items],
  clues: [...OFFICE.clues, ...PAPERS.clues, ...TRAIN.clues, ...SPA.clues, ...COPY.clues, ...TOWN.clues, ...COAST.clues, ...CARD_GAME.clues, ...BALL.clues],
  scenes: [...OFFICE.scenes, ...PAPERS.scenes, ...TRAIN.scenes, ...SPA.scenes, ...COPY.scenes, ...TOWN.scenes, ...COAST.scenes, ...CARD_GAME.scenes, ...BALL.scenes],
  combinations: TRAIN.combinations,
  deductions: [...OFFICE.deductions, ...SPA.deductions, ...COAST.deductions, ...BALL.deductions],
  dialogues: [...OFFICE.dialogues, ...PAPERS.dialogues, ...TRAIN.dialogues, ...COPY.dialogues, ...COAST.dialogues],
  goals: [...OFFICE.goals, ...PAPERS.goals, ...TRAIN.goals, ...SPA.goals, ...COPY.goals, ...TOWN.goals, ...COAST.goals, ...CARD_GAME.goals, ...BALL.goals],
  chapters: [...OFFICE.chapters, ...PAPERS.chapters, ...TRAIN.chapters, ...SPA.chapters, ...COPY.chapters, ...TOWN.chapters, ...COAST.chapters, ...CARD_GAME.chapters, ...BALL.chapters],
  // The first chapter is the prologue (progress labels: "Prologue", then "Chapter 1" …).
  prologue: true,
  // Not `complete`: the ending is provisional ("more to come").
  endings: BALL.endings,
  duels: [...PAPERS.duels, ...TRAIN.duels, ...BALL.duels],
  pursuits: TOWN.pursuits,
  guises: [
    { id: 'guest', when: { flag: 'guest-cover' } },
    { id: 'dancer', when: { flag: 'ball-cover', eq: 1 } },
    { id: 'inspector', when: { flag: 'ball-cover', eq: 2 } },
    { id: 'tuner', when: { any: [{ flag: 'tuner-cover' }, { flag: 'ball-cover', eq: 3 }] } },
    { id: 'clerk', when: { not: { flag: 'tuner-cover' } } }
  ]
};
