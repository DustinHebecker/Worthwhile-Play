import type { Adventure, Duel } from '../src';

/**
 * Fight fixture (mechanism `duel`, design § 10.4): a hound circles (no blow), crouches (guards: strikes glance
 * off) and springs (a heavy blow, 2). The player strikes with the gaff (1 wound, only while it is held) or
 * braces (blocks the spring). Three wounds beat it; three blows wear the player out and the fight starts over.
 */
const box = { x: 100, y: 100, w: 200, h: 200 };
export const HOUND: Duel = {
  id: 'hound',
  scene: 'yard',
  foe: 'hound-wounds',
  self: 'fatigue',
  step: 'hound-step',
  intents: [{ id: 'circle', hits: 0 }, { id: 'crouch', hits: 1, guard: true }, { id: 'spring', hits: 2 }],
  moves: [
    { id: 'strike', damage: 1, item: 'gaff' },
    { id: 'brace', damage: 0, blocks: ['spring'] }
  ],
  won: [{ set: 'safe', to: 1 }]
};
export const FIGHT: Adventure = {
  id: 'fight',
  contentVersion: 1,
  start: { scene: 'yard', items: ['gaff'] },
  flags: { 'hound-wounds': { max: 3 }, fatigue: { max: 3 }, 'hound-step': { max: 2 }, safe: { max: 1 } },
  items: [{ id: 'gaff' }],
  clues: [],
  scenes: [
    {
      id: 'yard',
      region: 'r', timeless: true,
      hotspots: [
        {
          id: 'hound',
          shape: box,
          visible: { not: { flag: 'safe' } },
          on: { use: [{ then: [{ duel: 'hound', move: 'strike' }] }], talk: [{ then: [{ duel: 'hound', move: 'brace' }] }] }
        }
      ]
    }
  ],
  combinations: [],
  deductions: [],
  dialogues: [],
  goals: [{ id: 'win', active: { not: { flag: 'safe' } }, done: { flag: 'safe' } }],
  chapters: [],
  endings: [{ id: 'safe', when: { flag: 'safe' } }],
  duels: [HOUND]
};
