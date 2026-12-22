import type { Action } from '@wp/adventure-engine';

/** The golden walkthrough: looks at everything it needs, asks everybody, makes no mistake. */
const uses = (...hs: string[]): Action[] => hs.map((x) => ({ a: 'use', hs: x }));
const examines = (...hs: string[]): Action[] => hs.map((x) => ({ a: 'examine', hs: x }));
const says = (...options: string[]): Action[] => options.map((option) => ({ a: 'choose', option }));

/** Prologue: three letters to their rounds, the fourth to the registry. */
export const PROLOGUE_WALK: readonly Action[] = [
  ...examines('rounds', 'letter-door', 'letter-light', 'letter-dog'),
  ...['letter-door', 'letter-light', 'letter-dog'].map((hs): Action => ({ a: 'take', hs })),
  { a: 'useItem', item: 'letter-door', hs: 'hole-station' },
  { a: 'useItem', item: 'letter-light', hs: 'hole-harbour' },
  { a: 'useItem', item: 'letter-dog', hs: 'hole-hill' },
  { a: 'talk', hs: 'messenger' },
  { a: 'useItem', item: 'letter-nobody', hs: 'hatch' }
];
/** Chapter 1: four slips, one timetable, three conclusions; then the director. */
export const CHAPTER_1_WALK: readonly Action[] = [
  { a: 'talk', hs: 'registrar' },
  ...says('who', 'more', 'slips', 'bye'),
  ...examines('file', 'slip-train', 'timetable', 'slip-dinner', 'slip-opera'),
  { a: 'deduce', x: 'train-slip', y: 'train-days' },
  { a: 'deduce', x: 'dinner-slip', y: 'opera-slip' },
  { a: 'deduce', x: 'no-such-train', y: 'two-places' },
  ...uses('stair'),
  { a: 'talk', hs: 'director' },
  ...says('invented', 'peace', 'letter', 'who', 'me', 'accept'),
  ...uses('door')
];
/** The permit: top ring twice, middle ring twice, bottom ring twice, the lever. */
export const PERMIT_WALK: readonly Action[] = uses('ring-top', 'ring-top', 'ring-middle', 'ring-middle', 'ring-bottom', 'ring-bottom', 'press');
/** The porter's three questions in his order. */
export const PORTER_WALK: readonly Action[] = ['show-permit', 'lift-foot', 'name-key'].map((move) => ({ a: 'fight', move }));
/** Chapter 2: a paper, a tool, something to say; the porter; the key that sticks. */
export const CHAPTER_2_WALK: readonly Action[] = [
  { a: 'talk', hs: 'stamp-cutter' },
  ...says('tuner', 'more', 'press', 'bye'),
  ...examines('old-permit', 'gazette'),
  ...PERMIT_WALK,
  ...uses('street'),
  ...examines('sand-board'),
  ...uses('fork-short', 'fork-middle'),
  { a: 'take', hs: 'fork-middle' },
  { a: 'talk', hs: 'old-tuner' },
  ...says('piano', 'more', 'shoes', 'bye'),
  { a: 'take', hs: 'felt-shoes' },
  ...uses('gate'),
  ...PORTER_WALK,
  ...uses('piano', 'revolving-door')
];
export const WALKTHROUGH: readonly Action[] = [...PROLOGUE_WALK, ...CHAPTER_1_WALK, ...CHAPTER_2_WALK];
