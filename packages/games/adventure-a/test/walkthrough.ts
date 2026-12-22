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

const fight = (...moves: string[]): Action[] => moves.map((move) => ({ a: 'fight', move }));

/** The reliefs: first stone wave (as it is), second tower (one turn), third key (two turns). */
export const CHAPTER_8_WALK: readonly Action[] = [
  { a: 'use', hs: 'relief-door' },
  { a: 'use', hs: 'stone-2' },
  { a: 'use', hs: 'stone-3' },
  { a: 'use', hs: 'stone-3' },
  { a: 'use', hs: 'door' },
  { a: 'take', hs: 'rubble' },
  { a: 'useItem', item: 'pebbles', hs: 'well' },
  { a: 'use', hs: 'passage' }
];

/** The shade watches, sweeps, reaches, fades: flash, step back, duck, wait — three times round. */
export const CHAPTER_9_WALK: readonly Action[] = [
  { a: 'use', hs: 'mirror-1' },
  { a: 'use', hs: 'mirror-2' },
  { a: 'use', hs: 'crystal' },
  { a: 'take', hs: 'crystal' },
  { a: 'talk', hs: 'echoes' },
  { a: 'choose', option: 'why' },
  { a: 'choose', option: 'bye' },
  { a: 'use', hs: 'archway' },
  ...fight('flash', 'step-back', 'duck', 'duck', 'flash', 'step-back', 'duck', 'duck', 'flash'),
  { a: 'use', hs: 'gate' }
];

export const CHAPTER_10_WALK: readonly Action[] = [
  { a: 'take', hs: 'lectern' },
  { a: 'take', hs: 'brazier' },
  { a: 'combine', x: 'charcoal', y: 'vellum' },
  { a: 'useItem', item: 'rubbing-kit', hs: 'wall' },
  { a: 'examine', hs: 'founding-stone' },
  { a: 'deduce', x: 'rubbing', y: 'guild-stone' },
  { a: 'use', hs: 'stair' }
];

/** The guardian's shell, then its core; inside, the lens lights the beam and the great weight balances it. */
export const CHAPTER_11_WALK: readonly Action[] = [
  ...fight('strike', 'leap', 'brace', 'strike'),
  ...fight('shine', 'shield', 'kneel', 'shine'),
  { a: 'use', hs: 'gate' },
  { a: 'useItem', item: 'lens', hs: 'socket' },
  { a: 'use', hs: 'great-weight' },
  { a: 'use', hs: 'inner-gate' }
];

/** The golden walkthrough closes the great sluice; the checker proves the other ending reachable too. */
export const CHAPTER_12_WALK: readonly Action[] = [
  { a: 'talk', hs: 'venn' },
  { a: 'choose', option: 'guild' },
  { a: 'choose', option: 'bye' },
  { a: 'take', hs: 'charter' },
  { a: 'use', hs: 'close-wheel' }
];

export const CHAPTER_13_WALK: readonly Action[] = [
  { a: 'useItem', item: 'charter', hs: 'warden' },
  { a: 'use', hs: 'road' }
];

/** Chapter 14, the pass: read letter and wall, make the snowshoes, go from cairn to cairn, down to the village. */
export const CHAPTER_14_WALK: readonly Action[] = [
  { a: 'examine', hs: 'letter' },
  { a: 'examine', hs: 'wall' },
  { a: 'take', hs: 'frames' },
  { a: 'take', hs: 'chest' },
  { a: 'combine', x: 'frames', y: 'straps' },
  { a: 'use', hs: 'door' },
  { a: 'examine', hs: 'cairn' },
  { a: 'use', hs: 'rock' },
  { a: 'examine', hs: 'cairn' },
  { a: 'use', hs: 'pine' },
  { a: 'examine', hs: 'cairn' },
  { a: 'examine', hs: 'streamer' },
  { a: 'use', hs: 'gap' },
  { a: 'examine', hs: 'dam' },
  { a: 'use', hs: 'track' }
];
/** Chapter 15, the winter village: the finished survey + the guest book, told to the bell keeper; the sled loaded. */
export const CHAPTER_15_WALK: readonly Action[] = [
  { a: 'examine', hs: 'board' },
  { a: 'use', hs: 'inn-door' },
  { a: 'examine', hs: 'guest-book' },
  { a: 'use', hs: 'out' },
  { a: 'use', hs: 'toll-door' },
  { a: 'talk', hs: 'assessor' },
  { a: 'choose', option: 'work' },
  { a: 'choose', option: 'bye' },
  { a: 'examine', hs: 'survey' },
  { a: 'take', hs: 'glass-case' },
  { a: 'use', hs: 'out' },
  { a: 'deduce', x: 'survey-written', y: 'assessor-early' },
  { a: 'use', hs: 'bell-door' },
  { a: 'talk', hs: 'bell-keeper' },
  { a: 'choose', option: 'bell' },
  { a: 'choose', option: 'more' },
  { a: 'choose', option: 'sham' },
  { a: 'choose', option: 'bye' },
  { a: 'use', hs: 'out' },
  { a: 'talk', hs: 'smith' },
  { a: 'use', hs: 'inn-door' },
  { a: 'take', hs: 'candles' },
  { a: 'use', hs: 'out' },
  { a: 'useItem', item: 'ice-key', hs: 'ice-gate' }
];
/** The crossing in seven moves, then the rime wolf. */
export const CROSSING_WALK: readonly Action[] = [
  { a: 'use', hs: 'fire-near' },
  { a: 'use', hs: 'walk' },
  { a: 'use', hs: 'pitch-near' },
  { a: 'use', hs: 'fire-far' },
  { a: 'use', hs: 'candles-near' },
  { a: 'use', hs: 'walk' },
  { a: 'use', hs: 'fire-near' }
];
export const WOLF_WALK: readonly Action[] = [
  { a: 'examine', hs: 'wolf' },
  { a: 'combine', x: 'fire-pot', y: 'pitch' },
  ...[1, 2, 3].flatMap(() => fight('turn-away', 'turn-away', 'step-aside', 'thrust'))
];
export const CHAPTER_16_WALK: readonly Action[] = [{ a: 'useItem', item: 'gaff', hs: 'ice' }, ...CROSSING_WALK, { a: 'use', hs: 'bank' }, ...WOLF_WALK, { a: 'use', hs: 'way' }];
/** Chapter 17, the dam of ice: the old marks by candlelight, three stakes from two footings, the door's three signs. */
export const CHAPTER_17_WALK: readonly Action[] = [
  { a: 'useItem', item: 'candles', hs: 'plaque' },
  { a: 'examine', hs: 'lintel' },
  { a: 'use', hs: 'ladder' },
  { a: 'useItem', item: 'sighting-glass', hs: 'stake-1' },
  { a: 'use', hs: 'stand' },
  { a: 'useItem', item: 'sighting-glass', hs: 'stake-2' },
  { a: 'useItem', item: 'sighting-glass', hs: 'stake-3' },
  { a: 'examine', hs: 'field-book' },
  { a: 'examine', hs: 'black-lake' },
  { a: 'deduce', x: 'old-marks', y: 'stakes-now' },
  { a: 'use', hs: 'down' },
  { a: 'use', hs: 'wave' },
  { a: 'use', hs: 'tower' },
  { a: 'use', hs: 'key' },
  { a: 'use', hs: 'door' }
];
const uses = (...hs: string[]): Action[] => hs.map((x) => ({ a: 'use', hs: x }));
/** Chapter 18, the warm gallery: the guild's pipe and its seal; four measures out of five and three. */
export const MEASURE_WALK: readonly Action[] = uses('tap-great', 'great-trough', 'drain', 'great-trough', 'tap-great', 'great-trough', 'gate');
export const CHAPTER_18_WALK: readonly Action[] = [
  { a: 'examine', hs: 'pipe' },
  { a: 'take', hs: 'seal' },
  { a: 'examine', hs: 'chalk' },
  ...uses('steps'),
  ...MEASURE_WALK,
  ...uses('passage')
];
/** Chapter 19, the winding hall: the stair of stones raised by two notches, always away from the counterweight. */
export const WINCH_WALK: readonly Action[] = uses('winch-2', 'winch-1', 'winch-2', 'winch-3', 'winch-3', 'winch-1');
export const CHAPTER_19_WALK: readonly Action[] = [{ a: 'examine', hs: 'plate' }, ...WINCH_WALK, ...uses('grille')];
/** Chapter 20, the names in the ice: four moments in the order of the candle; the list through the magnifier; Marit Holm. */
export const CHAPTER_20_WALK: readonly Action[] = [
  ...['council', 'boat', 'pass', 'water'].map((hs): Action => ({ a: 'useItem', item: 'candles', hs })),
  { a: 'useItem', item: 'magnifier', hs: 'water' },
  { a: 'talk', hs: 'marit' },
  ...['who', 'more', 'names', 'more', 'pipe', 'bye'].map((option): Action => ({ a: 'choose', option })),
  ...uses('way')
];
/** Chapter 21, the hall of the first keepers: two carvings make a reason; the figure is led onto the thin slab. */
export const MIRROR_WALK: readonly Action[] = uses('to-wave', 'to-wave', 'to-wall', 'to-key', 'to-key', 'to-wall', 'to-key');
export const CHAPTER_21_WALK: readonly Action[] = [
  { a: 'examine', hs: 'panel-tell' },
  { a: 'examine', hs: 'panel-call' },
  { a: 'deduce', x: 'sign-tell', y: 'sign-call' },
  ...uses('floor-stair'),
  { a: 'examine', hs: 'thin-ice' },
  ...MIRROR_WALK,
  ...uses('far-arch')
];
/** Chapter 22, the older water: wax from the candles, the Singer first unheard (two rounds), then listening. */
export const TIDE_WALK: readonly Action[] = Array.from({ length: 2 }, () => ['look-down', 'hold-rock', 'go-on']).flat().map((move): Action => ({ a: 'fight', move }));
export const SONG_WALK: readonly Action[] = ['knock-twice', 'tell', 'say-where', 'tell', 'knock-twice', 'tell'].map((move): Action => ({ a: 'fight', move }));
export const CHAPTER_22_WALK: readonly Action[] = [
  { a: 'examine', hs: 'water' },
  { a: 'examine', hs: 'niche' },
  { a: 'combine', x: 'candles', y: 'fire-pot' },
  ...uses('ledge'),
  { a: 'examine', hs: 'singer' },
  ...TIDE_WALK,
  ...SONG_WALK,
  ...uses('stair')
];
/** Chapter 23, the assessor's sled: one chipped seal, one letter in the mirror, one letter from home. */
export const CHAPTER_23_WALK: readonly Action[] = [
  { a: 'useItem', item: 'magnifier', hs: 'seal-press' },
  { a: 'combine', x: 'magnifier', y: 'lead-seal' },
  { a: 'deduce', x: 'press-nick', y: 'seal-nick' },
  { a: 'examine', hs: 'mail-sack' },
  ...uses('back-door'),
  { a: 'take', hs: 'mirror' },
  { a: 'useItem', item: 'hand-mirror', hs: 'blotter' },
  { a: 'examine', hs: 'blue-books' },
  { a: 'deduce', x: 'guild-order', y: 'other-survey' },
  ...uses('out', 'lane')
];
/** Chapter 24, the moot: four claims, four proofs; then the pen. */
export const CHAPTER_24_WALK: readonly Action[] = [
  { a: 'talk', hs: 'assessor' },
  { a: 'present', clue: 'dam-moving', hs: 'assessor' },
  { a: 'useItem', item: 'lead-seal', hs: 'assessor' },
  { a: 'present', clue: 'guild-plan', hs: 'assessor' },
  { a: 'present', clue: 'valley-letter', hs: 'assessor' },
  ...uses('survey')
];
/** Chapter 25, the night of the thaw: three helpers, three posts, and Marit Holm before the two wheels. */
export const POSTS_WALK: readonly Action[] = [
  ['smith', 'pipe'],
  ['innkeeper', 'bell'],
  ['bell-keeper', 'lake']
].flatMap(([hs, post]): Action[] => [{ a: 'talk', hs: hs as string }, { a: 'choose', option: 'ask' }, { a: 'choose', option: 'more' }, { a: 'choose', option: post as string }]);
export const NIGHT_WALK: readonly Action[] = [{ a: 'examine', hs: 'snow-plan' }, ...POSTS_WALK, ...uses('lantern'), { a: 'talk', hs: 'marit' }, ...['keep', 'more', 'release', 'more', 'promise', 'bye'].map((option): Action => ({ a: 'choose', option }))];
export const CHAPTER_25_WALK: readonly Action[] = [...NIGHT_WALK, ...uses('winch-wheel')];
/** Chapter 26, spring: the valley, the chisel, the wall, and out through the door. */
export const CHAPTER_26_WALK: readonly Action[] = [
  { a: 'present', clue: 'brother-voice', hs: 'innkeeper' },
  { a: 'talk', hs: 'smith' },
  ...uses('track'),
  { a: 'examine', hs: 'collar' },
  { a: 'useItem', item: 'chisel', hs: 'wall' },
  ...uses('door')
];
/** The second season: its beginning (chapters 14–17), the inside of the dam (18–21), its end (22–26), and all of it. */
export const PASS_TO_DAM_WALK: readonly Action[] = [...CHAPTER_14_WALK, ...CHAPTER_15_WALK, ...CHAPTER_16_WALK, ...CHAPTER_17_WALK];
export const DEEP_WALK: readonly Action[] = [...CHAPTER_18_WALK, ...CHAPTER_19_WALK, ...CHAPTER_20_WALK, ...CHAPTER_21_WALK];
export const FINALE_WALK: readonly Action[] = [...CHAPTER_22_WALK, ...CHAPTER_23_WALK, ...CHAPTER_24_WALK, ...CHAPTER_25_WALK, ...CHAPTER_26_WALK];
export const NORTH_WALK: readonly Action[] = [...PASS_TO_DAM_WALK, ...DEEP_WALK, ...FINALE_WALK];

/** Chapters 8 to the end, after the canals. */
export const REST_WALK: readonly Action[] = [
  ...CHAPTER_8_WALK,
  ...CHAPTER_9_WALK,
  ...CHAPTER_10_WALK,
  ...CHAPTER_11_WALK,
  ...CHAPTER_12_WALK,
  ...CHAPTER_13_WALK,
  ...NORTH_WALK
];

export const WALKTHROUGH: readonly Action[] = [
  ...PROLOGUE_WALK,
  ...CHAPTER_1_WALK,
  ...CHAPTER_2_WALK,
  ...CHAPTER_3_WALK,
  ...CHAPTER_4_WALK,
  ...CHAPTER_5_WALK,
  ...CHAPTER_6_WALK,
  ...CHAPTER_7_WALK,
  ...CHAPTER_8_WALK,
  ...CHAPTER_9_WALK,
  ...CHAPTER_10_WALK,
  ...CHAPTER_11_WALK,
  ...CHAPTER_12_WALK,
  ...CHAPTER_13_WALK,
  ...NORTH_WALK
];
