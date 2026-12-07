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



/** Chapter 2, from the open gate down the archive stair. Reading the keepers' plan is optional (the shortest solution skips it). */
export const CHAPTER_2_WALK: readonly Action[] = [
  { a: 'use', hs: 'passage' },
  { a: 'use', hs: 'lodge' },
  { a: 'use', hs: 'desk' },
  { a: 'take', hs: 'crank' },
  { a: 'take', hs: 'oil-can' },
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

/** Chapter 3, from the reading room down through the trapdoor. */
export const CHAPTER_3_WALK: readonly Action[] = [
  { a: 'use', hs: 'desk' },
  { a: 'use', hs: 'cell' },
  { a: 'useItem', item: 'rake', hs: 'keys' },
  { a: 'use', hs: 'chest' },
  { a: 'use', hs: 'door' },
  { a: 'use', hs: 'catalogue' },
  { a: 'examine', hs: 'sluice' },
  { a: 'examine', hs: 'town' },
  { a: 'examine', hs: 'scratched' },
  { a: 'deduce', x: 'card-scratched', y: 'card-sluice' },
  { a: 'deduce', x: 'card-scratched', y: 'card-town' },
  { a: 'deduce', x: 'section-heron', y: 'shelf-four' },
  { a: 'use', hs: 'back' },
  { a: 'useItem', item: 'stacks-key', hs: 'gate' },
  { a: 'use', hs: 'heron' },
  { a: 'combine', x: 'ledger', y: 'blotter' },
  { a: 'use', hs: 'trapdoor' }
];

/** Chapter 4, from the foot of the stair to the open foundry gate. Five waits let both lanterns look away. */
export const CHAPTER_4_WALK: readonly Action[] = [
  { a: 'use', hs: 'street' },
  { a: 'use', hs: 'doorway' },
  { a: 'use', hs: 'doorway' },
  { a: 'use', hs: 'doorway' },
  { a: 'use', hs: 'doorway' },
  { a: 'use', hs: 'doorway' },
  { a: 'use', hs: 'house' },
  { a: 'talk', hs: 'echo' },
  { a: 'choose', option: 'order' },
  { a: 'choose', option: 'more' },
  { a: 'choose', option: 'foundry' },
  { a: 'choose', option: 'bye' },
  { a: 'take', hs: 'gaff' },
  { a: 'use', hs: 'square' },
  { a: 'useItem', item: 'gaff', hs: 'gate' },
  { a: 'use', hs: 'gate' }
];

/** The hound's cycle is growl, lunge, snap, sink: strike on the growl, brace for the lunge, sidestep the snap. */
const HOUND_ROUND: readonly Action[] = [
  { a: 'fight', move: 'strike' },
  { a: 'fight', move: 'brace' },
  { a: 'fight', move: 'sidestep' },
  { a: 'fight', move: 'brace' }
];

export const CHAPTER_5_WALK: readonly Action[] = [
  { a: 'use', hs: 'office' },
  { a: 'use', hs: 'moulds' },
  { a: 'use', hs: 'door' },
  { a: 'use', hs: 'pit' },
  ...HOUND_ROUND,
  ...HOUND_ROUND,
  { a: 'fight', move: 'strike' },
  { a: 'useItem', item: 'box-key', hs: 'strongbox' },
  { a: 'use', hs: 'stairs' },
  { a: 'use', hs: 'furnace' }
];

export const CHAPTER_6_WALK: readonly Action[] = [
  { a: 'examine', hs: 'board' },
  { a: 'use', hs: 'doors' },
  { a: 'present', clue: 'summons', hs: 'clerk' },
  { a: 'present', clue: 'ledger-entry', hs: 'clerk' },
  { a: 'present', clue: 'master-seal', hs: 'clerk' },
  { a: 'examine', hs: 'table' },
  { a: 'examine', hs: 'minutes' },
  { a: 'deduce', x: 'minutes-gap', y: 'seat-plates' },
  { a: 'use', hs: 'records' },
  { a: 'examine', hs: 'slips' },
  { a: 'deduce', x: 'first-councillor', y: 'vote-tally' },
  { a: 'use', hs: 'door' },
  { a: 'talk', hs: 'clerk' },
  { a: 'choose', option: 'vote' },
  { a: 'choose', option: 'bye' },
  { a: 'use', hs: 'records' },
  { a: 'useItem', item: 'gaff', hs: 'water-gate' }
];

/** The eels circle, rise and drag: brace, jab, brace, then brace and jab again. */
export const CHAPTER_7_WALK: readonly Action[] = [
  { a: 'take', hs: 'pole' },
  { a: 'use', hs: 'fill-paddle' },
  { a: 'use', hs: 'fill-paddle' },
  { a: 'use', hs: 'lock' },
  { a: 'use', hs: 'empty-paddle' },
  { a: 'use', hs: 'weir' },
  { a: 'use', hs: 'lower-gate' },
  { a: 'fight', move: 'brace' },
  { a: 'fight', move: 'jab' },
  { a: 'fight', move: 'brace' },
  { a: 'fight', move: 'brace' },
  { a: 'fight', move: 'jab' },
  { a: 'use', hs: 'tunnel' }
];

export const WALKTHROUGH: readonly Action[] = [...PROLOGUE_WALK, ...CHAPTER_1_WALK, ...CHAPTER_2_WALK, ...CHAPTER_3_WALK, ...CHAPTER_4_WALK, ...CHAPTER_5_WALK, ...CHAPTER_6_WALK, ...CHAPTER_7_WALK];
