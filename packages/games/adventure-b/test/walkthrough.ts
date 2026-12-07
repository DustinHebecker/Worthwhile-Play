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

export const END_WALK: readonly Action[] = [{ a: 'useItem', item: 'core', hs: 'dock' }];

export const WALKTHROUGH: readonly Action[] = [...BAY_WALK, ...DUCT_WALK, ...RING_WALK, ...LAB_WALK, ...END_WALK];
