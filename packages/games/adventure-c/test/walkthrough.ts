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
/** Chapter 3, one round: stay in seven, scissors from five, the peg, back to the lady; the booklet in eight, wait there. */
export const PEG_WALK: readonly Action[] = [...uses('door-seven', 'door-five', 'folding-seat', 'door-seven'), { a: 'talk', hs: 'lady' }, ...says('peg', 'bye')];
export const CHAPTER_3_WALK: readonly Action[] = [
  ...examines('station-clock', 'newspaper-man'),
  { a: 'talk', hs: 'late-messenger' },
  ...uses('carriage'),
  { a: 'talk', hs: 'lady' },
  ...says('promised', 'more', 'proof', 'bye'),
  ...examines('folding-seat', 'conductor'),
  ...PEG_WALK,
  ...uses('door-eight', 'door-eight', 'van-door')
];
/** The gentleman's three moves in his order, each with its own answer; the fourth is his first again. */
export const STICK_WALK: readonly Action[] = ['open-umbrella', 'hop', 'crook', 'open-umbrella'].map((move) => ({ a: 'fight', move }));
export const CHAPTER_4_WALK: readonly Action[] = [
  ...examines('gentleman'),
  ...STICK_WALK,
  { a: 'talk', hs: 'gentleman' },
  ...says('orders', 'more', 'three', 'bye'),
  ...examines('half-waves', 'half-teeth', 'half-steps'),
  { a: 'take', hs: 'half-teeth' },
  { a: 'combine', x: 'first-half', y: 'second-half' },
  ...examines('lookout', 'open-book'),
  ...uses('label-spa')
];
/** Chapter 5: as the tuner to the pianist in the morning, as a guest for the water in the afternoon, as the tuner again. */
export const CHAPTER_5_WALK: readonly Action[] = [
  ...examines('brochure'),
  ...uses('trunk', 'to-music'),
  { a: 'talk', hs: 'pianist' },
  ...examines('metronome'),
  ...uses('out-music', 'screen', 'couch', 'to-pump'),
  { a: 'talk', hs: 'attendant' },
  ...examines('spring-board'),
  ...uses('spring-three', 'out-pump', 'screen', 'to-music'),
  { a: 'useItem', item: 'glass', hs: 'spa-piano' },
  ...uses('out-music'),
  { a: 'deduce', x: 'paid-in-stamps', y: 'old-form' },
  ...uses('to-station')
];
/** Chapter 6: the slips that prove something: registrar palm house, stamp cutter observatory, director pier. */
export const TRAY_WALK: readonly Action[] = uses('tray-registrar', 'tray-registrar', 'tray-cutter', 'tray-cutter', 'tray-cutter', 'tray-director');
export const CHAPTER_6_WALK: readonly Action[] = [
  { a: 'talk', hs: 'kitchen-messenger' },
  ...says('leak', 'more', 'sentences', 'bye'),
  ...examines('choir-bill'),
  ...uses('to-corridor'),
  ...['sunday-registrar', 'sunday-cutter', 'sunday-director'].map((hs): Action => ({ a: 'talk', hs })),
  ...TRAY_WALK,
  ...uses('to-kitchen'),
  { a: 'talk', hs: 'kitchen-messenger' },
  ...says('send', 'read'),
  ...examines('evening-letter'),
  ...uses('area-steps')
];
/** Chapter 7: lure him round over the stone bridge, turn back, cross; the keeper turns her bridge under him. */
export const CHASE_WALK: readonly Action[] = [...uses('to-fish', 'to-post', 'to-swing', 'to-tram', 'to-hut'), { a: 'talk', hs: 'bridge-keeper' }];
export const CHAPTER_7_WALK: readonly Action[] = [
  ...examines('shop-window', 'watcher'),
  ...CHASE_WALK,
  { a: 'talk', hs: 'kiosk-seller' },
  { a: 'useItem', item: 'yesterdays-paper', hs: 'kiosk-lamp' },
  ...uses('coast-tram')
];
/** Chapter 8: a line from each loop, the lightship's error by the harbour horn, the cap, the ice house. */
export const CHAPTER_8_WALK: readonly Action[] = [
  { a: 'talk', hs: 'operator' },
  ...says('stranger', 'more', 'loop', 'more', 'lightship', 'bye'),
  ...uses('loop-a', 'loop-a', 'loop-a'),
  ...examines('telegram'),
  ...uses('to-lighthouse'),
  { a: 'talk', hs: 'light-keeper' },
  ...uses('loop-b', 'loop-b', 'loop-b', 'rope-back', 'to-chart'),
  ...examines('isle-ice-house', 'chart-posts', 'chart-horn'),
  { a: 'deduce', x: 'lightship-report', y: 'horn-true' },
  ...uses('fold-chart'),
  { a: 'talk', hs: 'operator' },
  ...says('notch', 'bye'),
  ...uses('to-chart', 'isle-ice-house'),
  ...examines('sender', 'strip', 'key-label'),
  ...uses('ice-door')
];
/** Chapter 9: sigh honestly twice, then not. */
export const CARDS_WALK: readonly Action[] = uses('face', 'card-nobody', 'card-nobody', 'card-king');
export const CHAPTER_9_WALK: readonly Action[] = [
  ...examines('ball-poster'),
  { a: 'talk', hs: 'sailor' },
  ...uses('saloon-door'),
  { a: 'talk', hs: 'widow' },
  { a: 'talk', hs: 'barman' },
  ...CARDS_WALK,
  ...uses('to-deck', 'gangway')
];
/** Chapter 10: the porter; lights out as the inspector; the lady as the tuner; the consul in the dark; out as a guest. */
export const SHOES_WALK: readonly Action[] = ['show-invitation', 'praise-shoes', 'name-nobody'].map((move) => ({ a: 'fight', move }));
export const DARK_WALK: readonly Action[] = [
  ...uses('hook-inspector', 'to-gallery', 'switchboard', 'out-gallery', 'hook-tuner', 'to-garden'),
  { a: 'talk', hs: 'garden-lady' },
  ...uses('out-garden', 'to-ballroom'),
  { a: 'talk', hs: 'ball-consul' },
  ...uses('out-ballroom')
];
export const CHAPTER_10_WALK: readonly Action[] = [
  ...examines('new-shoes'),
  ...SHOES_WALK,
  ...uses('embassy-door'),
  ...examines('house-plan'),
  ...DARK_WALK,
  { a: 'deduce', x: 'windward-night', y: 'leeward-night' },
  ...uses('hook-dancer', 'to-steps')
];
/** Everything up to the end of chapter n (chapter 0 is the prologue). */
const CHAPTERS = [PROLOGUE_WALK, CHAPTER_1_WALK, CHAPTER_2_WALK, CHAPTER_3_WALK, CHAPTER_4_WALK, CHAPTER_5_WALK, CHAPTER_6_WALK, CHAPTER_7_WALK, CHAPTER_8_WALK, CHAPTER_9_WALK, CHAPTER_10_WALK];
export const through = (n: number): readonly Action[] => CHAPTERS.slice(0, n + 1).flat();
export const WALKTHROUGH: readonly Action[] = through(10);
