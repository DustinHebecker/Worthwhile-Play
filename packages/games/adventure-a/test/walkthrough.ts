import type { Action } from '@wp/adventure-engine';

/** The golden walkthrough of the prologue (the shortest solution the checker finds starts with it). */
export const PROLOGUE_WALK: readonly Action[] = [
  { a: 'talk', hs: 'keeper' },
  { a: 'choose', option: 'crossing' },
  { a: 'choose', option: 'bye' },
  { a: 'take', hs: 'lamp' },
  { a: 'use', hs: 'path' },
  { a: 'examine', hs: 'board' },
  { a: 'use', hs: 'door' },
  { a: 'take', hs: 'flask' },
  { a: 'combine', x: 'lamp', y: 'oil' },
  { a: 'useItem', item: 'lamp-filled', hs: 'hearth' },
  { a: 'deduce', x: 'ferry-rule', y: 'heron-notches' },
  { a: 'travel', scene: 'jetty' },
  { a: 'useItem', item: 'lamp-lit', hs: 'keeper' },
  { a: 'use', hs: 'lock' },
  { a: 'use', hs: 'boat' }
];

/** Chapter 1, from the far landing to the open gate of the sluice works. */
export const CHAPTER_1_WALK: readonly Action[] = [
  { a: 'use', hs: 'steps' },
  { a: 'talk', hs: 'mender' },
  { a: 'choose', option: 'bell' },
  { a: 'choose', option: 'more' },
  { a: 'choose', option: 'night' },
  { a: 'choose', option: 'bye' },
  { a: 'use', hs: 'boathouse' },
  { a: 'take', hs: 'rope' },
  { a: 'take', hs: 'pole' },
  { a: 'take', hs: 'rake-head' },
  { a: 'use', hs: 'door' },
  { a: 'useItem', item: 'pole', hs: 'tower' },
  { a: 'use', hs: 'tower' },
  { a: 'examine', hs: 'marks' },
  { a: 'useItem', item: 'rope', hs: 'bell' },
  { a: 'combine', x: 'pole', y: 'rake-head' },
  { a: 'deduce', x: 'bell-call', y: 'bell-marks' },
  { a: 'use', hs: 'bell' },
  { a: 'travel', scene: 'landing' },
  { a: 'useItem', item: 'rake', hs: 'wreck' },
  { a: 'use', hs: 'steps' },
  { a: 'use', hs: 'gatehouse' },
  { a: 'talk', hs: 'warden' },
  { a: 'choose', option: 'gate' },
  { a: 'choose', option: 'bye' },
  { a: 'deduce', x: 'mender-story', y: 'warden-story' },
  { a: 'present', clue: 'night-contradiction', hs: 'warden' },
  { a: 'use', hs: 'gate' },
  { a: 'useItem', item: 'gate-key', hs: 'gate' }
];



/** Chapter 2, from the open gate down the archive stair. Reading the torn plan is optional (the shortest solution skips it). */
export const CHAPTER_2_WALK: readonly Action[] = [
  { a: 'use', hs: 'passage' },
  { a: 'use', hs: 'lodge' },
  { a: 'use', hs: 'desk' },
  { a: 'use', hs: 'coat' },
  { a: 'take', hs: 'crank' },
  { a: 'take', hs: 'oil-can' },
  { a: 'combine', x: 'plan-top', y: 'plan-bottom' },
  { a: 'use', hs: 'door' },
  { a: 'use', hs: 'gallery' },
  { a: 'useItem', item: 'crank', hs: 'heron' },
  { a: 'useItem', item: 'oil-can', hs: 'frog' },
  { a: 'use', hs: 'frog' },
  { a: 'use', hs: 'heron' },
  { a: 'use', hs: 'fish' },
  { a: 'use', hs: 'hall' },
  { a: 'use', hs: 'stair' },
  { a: 'use', hs: 'shaft' }
];

export const WALKTHROUGH: readonly Action[] = [...PROLOGUE_WALK, ...CHAPTER_1_WALK, ...CHAPTER_2_WALK];
