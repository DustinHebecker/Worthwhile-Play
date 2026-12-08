import type { Action } from '@wp/adventure-engine';

/** Chapter 1, the calibration bay: ask Ilo, deduce the last safe setting, unseal hold, open the vent grille. */
export const BAY_WALK: readonly Action[] = [
  { a: 'talk', hs: 'console' },
  { a: 'choose', option: 'what' },
  { a: 'choose', option: 'more' },
  { a: 'choose', option: 'out' },
  { a: 'choose', option: 'bye' },
  { a: 'examine', hs: 'log' },
  { a: 'examine', hs: 'rig' },
  { a: 'deduce', x: 'log-steps', y: 'rig-limit' },
  { a: 'talk', hs: 'console' },
  { a: 'choose', option: 'setting' },
  { a: 'choose', option: 'bye' },
  { a: 'use', hs: 'locker' },
  { a: 'useItem', item: 'driver', hs: 'grille' },
  { a: 'use', hs: 'grille' }
];

/**
 * The vent duct (hold, capacity 1). The near fan's gap is at the floor every 4th beat, the far fan's every 3rd:
 * hold the near fan there, crawl through, release it, wait for the far fan, hold it, crawl through.
 */
export const DUCT_WALK: readonly Action[] = [
  { a: 'wait', beats: 2 },
  { a: 'power', power: 'hold', obj: 'fan-a' },
  { a: 'use', hs: 'crawl' },
  { a: 'use', hs: 'crawl' },
  { a: 'release', obj: 'fan-a' },
  { a: 'wait', beats: 2 },
  { a: 'power', power: 'hold', obj: 'fan-b' },
  { a: 'use', hs: 'crawl' },
  { a: 'use', hs: 'crawl' }
];

/** The outer ring: ask Ilo about the lab, take the chief's card from the jacket, unseal slow at the dock. */
export const RING_WALK: readonly Action[] = [
  { a: 'talk', hs: 'speaker' },
  { a: 'choose', option: 'lab' },
  { a: 'choose', option: 'bye' },
  { a: 'take', hs: 'jacket' },
  { a: 'useItem', item: 'card', hs: 'dock' },
  { a: 'use', hs: 'lab-door' }
];

/** The shear lab (slow): slow the shutter first, then step off, unclamp, take the core and duck out. */
export const LAB_WALK: readonly Action[] = [
  { a: 'power', power: 'slow', obj: 'shutter' },
  { a: 'use', hs: 'plate' },
  { a: 'use', hs: 'core' },
  { a: 'take', hs: 'core' },
  { a: 'use', hs: 'doorway' }
];

/** The chapter turn: the core in the dock; its record, then the fold pulls you to the Bronze-Age hill. */
export const END_WALK: readonly Action[] = [{ a: 'useItem', item: 'core', hs: 'dock' }];

export const CHAPTER_1_WALK: readonly Action[] = [...BAY_WALK, ...DUCT_WALK, ...RING_WALK, ...LAB_WALK, ...END_WALK];

/**
 * Chapter 2, the hill settlement: show the elder the tuner (she gives the chip of the cracked stone), hold it to the
 * tuner (rewind), ask about the circle, read the painted hide, deduce the raft plan and show it to her.
 */
export const HILL_WALK: readonly Action[] = [
  { a: 'examine', hs: 'circle-path' },
  { a: 'talk', hs: 'elder' },
  { a: 'choose', option: 'tuner' },
  { a: 'choose', option: 'more' },
  { a: 'choose', option: 'circle' },
  { a: 'choose', option: 'bye' },
  { a: 'combine', x: 'tuner', y: 'shard' },
  { a: 'examine', hs: 'hide' },
  { a: 'deduce', x: 'hide-signs', y: 'rewind-rule' },
  { a: 'talk', hs: 'elder' },
  { a: 'choose', option: 'plan' },
  { a: 'choose', option: 'bye' }
];

/** The quarry (rewind): free the slab, climb down (it has cracked by then), rewind it to lying across, cross. */
export const QUARRY_WALK: readonly Action[] = [
  { a: 'use', hs: 'quarry-path' },
  { a: 'use', hs: 'stake' },
  { a: 'use', hs: 'slope' },
  { a: 'power', power: 'rewind', obj: 'slab', k: 1 },
  { a: 'use', hs: 'slab' }
];

/** The river bend (rewind): wait for the raft at the bank, load the beam, rewind the raft up to the landing. */
export const RIVER_WALK: readonly Action[] = [
  { a: 'use', hs: 'river-path' },
  { a: 'wait', beats: 2 },
  { a: 'use', hs: 'beam' },
  { a: 'power', power: 'rewind', obj: 'raft', k: 3 }
];

/** The stone circle (hold + rewind): free the rammer, let it haul the stone up, hold it, pack, rewind the rammer. */
export const CIRCLE_WALK: readonly Action[] = [
  { a: 'use', hs: 'circle-path' },
  { a: 'use', hs: 'chock' },
  { a: 'wait', beats: 1 },
  { a: 'power', power: 'hold', obj: 'stone' },
  { a: 'useItem', item: 'packers', hs: 'pit' },
  { a: 'power', power: 'rewind', obj: 'rammer', k: 2 }
];

export const CHAPTER_2_WALK: readonly Action[] = [...HILL_WALK, ...QUARRY_WALK, ...RIVER_WALK, ...CIRCLE_WALK];

export const WALKTHROUGH: readonly Action[] = [...CHAPTER_1_WALK, ...CHAPTER_2_WALK];
