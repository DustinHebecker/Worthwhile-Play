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
  { a: 'wait', beats: 1 },
  { a: 'power', power: 'hold', obj: 'fan-b' },
  { a: 'use', hs: 'crawl' },
  { a: 'use', hs: 'crawl' }
];

/**
 * The outer ring (revised after the owner's playtest, content version 8): look at the fold through the window and at
 * the chief's run plan, ask Ilo about the lab, the fold and the chief; listen to her recorder on the jacket and take her
 * card; look through the lab door's port; deduce that the lab needs slow; the card in the dock unseals it.
 */
export const RING_WALK: readonly Action[] = [
  { a: 'examine', hs: 'window' },
  { a: 'examine', hs: 'board' },
  { a: 'talk', hs: 'speaker' },
  { a: 'choose', option: 'lab' },
  { a: 'choose', option: 'more' },
  { a: 'choose', option: 'fold' },
  { a: 'choose', option: 'more' },
  { a: 'choose', option: 'chief' },
  { a: 'choose', option: 'bye' },
  { a: 'examine', hs: 'jacket' },
  { a: 'take', hs: 'jacket' },
  { a: 'examine', hs: 'lab-door' },
  { a: 'deduce', x: 'lab-timing', y: 'chief-voice' },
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
  { a: 'wait', beats: 1 },
  { a: 'power', power: 'rewind', obj: 'slab' },
  { a: 'wait', beats: 1 },
  { a: 'use', hs: 'slab' }
];

/** The river bend (rewind): wait for the raft at the bank, load the beam, rewind the raft up to the landing. */
export const RIVER_WALK: readonly Action[] = [
  { a: 'use', hs: 'river-path' },
  { a: 'wait', beats: 2 },
  { a: 'use', hs: 'beam' },
  { a: 'power', power: 'rewind', obj: 'raft' },
  { a: 'wait', beats: 3 }
];

/** The stone circle (hold + rewind): free the rammer, let it haul the stone up, hold it, pack, rewind the rammer. */
export const CIRCLE_WALK: readonly Action[] = [
  { a: 'use', hs: 'circle-path' },
  { a: 'use', hs: 'chock' },
  { a: 'wait', beats: 2 },
  { a: 'power', power: 'hold', obj: 'stone' },
  { a: 'useItem', item: 'packers', hs: 'pit' },
  { a: 'power', power: 'rewind', obj: 'rammer' },
  { a: 'wait', beats: 2 }
];

export const CHAPTER_2_WALK: readonly Action[] = [...HILL_WALK, ...QUARRY_WALK, ...RIVER_WALK, ...CIRCLE_WALK];

/**
 * Chapter 3, the quay: ask the harbour master about the tide (her spyglass) and the brig; look at the hill through the
 * glass (hasten); read the lock-keeper's board, deduce the tide plan and tell her.
 */
export const QUAY_WALK: readonly Action[] = [
  { a: 'talk', hs: 'master' },
  { a: 'choose', option: 'tide' },
  { a: 'choose', option: 'more' },
  { a: 'choose', option: 'brig' },
  { a: 'choose', option: 'bye' },
  { a: 'useItem', item: 'spyglass', hs: 'hill' },
  { a: 'examine', hs: 'board' },
  { a: 'deduce', x: 'lock-board', y: 'hasten-rule' },
  { a: 'talk', hs: 'master' },
  { a: 'choose', option: 'plan' },
  { a: 'choose', option: 'bye' }
];

/** The crane yard (hold + rewind): hold the second crane's arm, let the crate land, load the cask, rewind the crate. */
export const YARD_WALK: readonly Action[] = [
  { a: 'use', hs: 'yard-path' },
  { a: 'power', power: 'hold', obj: 'arm' },
  { a: 'wait', beats: 2 },
  { a: 'use', hs: 'cask' },
  { a: 'power', power: 'rewind', obj: 'crate' },
  { a: 'wait', beats: 2 }
];

/**
 * The lock (hasten + slow): hasten the stalled tide two beats (rising), release it, let it come level, slow it,
 * open the gates and heave three times. Level lasts three beats at normal speed, six slowed.
 */
export const LOCK_WALK: readonly Action[] = [
  { a: 'use', hs: 'lock-path' },
  { a: 'power', power: 'hasten', obj: 'tide' },
  { a: 'wait', beats: 2 },
  { a: 'release', obj: 'tide' },
  { a: 'wait', beats: 2 },
  { a: 'power', power: 'slow', obj: 'tide' },
  { a: 'use', hs: 'gate' },
  { a: 'use', hs: 'capstan' },
  { a: 'use', hs: 'capstan' },
  { a: 'use', hs: 'capstan' }
];

/** Back on the quay: the harbour master explains the signal gun. */
export const GUN_WALK: readonly Action[] = [
  { a: 'talk', hs: 'master' },
  { a: 'choose', option: 'gun' },
  { a: 'choose', option: 'bye' }
];

/** The harbour wall (hasten + slow, capacity 2): hasten the fog off the bar and slow the fuse at the same time. */
export const WALL_WALK: readonly Action[] = [
  { a: 'use', hs: 'wall-path' },
  { a: 'power', power: 'hasten', obj: 'fog' },
  { a: 'power', power: 'hold', obj: 'fuse' },
  { a: 'wait', beats: 3 },
  { a: 'release', obj: 'fuse' },
  { a: 'wait', beats: 2 }
];

export const CHAPTER_3_WALK: readonly Action[] = [...QUAY_WALK, ...YARD_WALK, ...LOCK_WALK, ...GUN_WALK, ...WALL_WALK];

/**
 * Chapter 4, back in the calibration bay, changed: the log reaches back to the founding charter (the brig's log); Ilo
 * tells what changed; the bulkhead, jammed in chapter 1, opens onto the spine. There Ilo tells the way to the core.
 */
export const BAY_NOW_WALK: readonly Action[] = [
  { a: 'examine', hs: 'log' },
  { a: 'talk', hs: 'console' },
  { a: 'choose', option: 'changed' },
  { a: 'choose', option: 'bye' },
  { a: 'use', hs: 'door' },
  { a: 'talk', hs: 'speaker' },
  { a: 'choose', option: 'core' },
  { a: 'choose', option: 'bye' }
];

/**
 * The stores (hold + slow, capacity 2): hold the trolley while it is over the belt, slow the canister, lower the hook
 * and latch it while the canister is under it, crank it up.
 */
export const STORES_WALK: readonly Action[] = [
  { a: 'use', hs: 'stores-door' },
  { a: 'power', power: 'hold', obj: 'trolley' },
  { a: 'wait', beats: 1 },
  { a: 'power', power: 'slow', obj: 'canister' },
  { a: 'wait', beats: 2 },
  { a: 'use', hs: 'hook' },
  { a: 'use', hs: 'hook' },
  { a: 'use', hs: 'hook' }
];

/** The core lift (hold + hasten): hold the cage at the landing, pour the resin, hasten it hard. */
export const LIFT_WALK: readonly Action[] = [
  { a: 'use', hs: 'lift-door' },
  { a: 'power', power: 'hold', obj: 'cage' },
  { a: 'useItem', item: 'resin', hs: 'rail' },
  { a: 'power', power: 'hasten', obj: 'resin' },
  { a: 'wait', beats: 2 }
];

/** The anchor: its ninth pylon's stone + the founding charter ⇒ the tuner held to the pylon opens a third slot. */
export const ANCHOR_WALK: readonly Action[] = [
  { a: 'examine', hs: 'anchor' },
  { a: 'deduce', x: 'founding', y: 'anchor-stone' },
  { a: 'useItem', item: 'tuner', hs: 'anchor' }
];

/** The shear core (hold + slow + hasten at once, capacity 3): hold the ring, slow the shield, hasten the cell, crawl. */
export const SHEAR_WALK: readonly Action[] = [
  { a: 'use', hs: 'lift-door' },
  { a: 'power', power: 'hold', obj: 'port-ring' },
  { a: 'power', power: 'slow', obj: 'shield' },
  { a: 'power', power: 'hasten', obj: 'cell' },
  { a: 'wait', beats: 3 },
  { a: 'use', hs: 'port' },
  { a: 'use', hs: 'port' }
];

export const CHAPTER_4_WALK: readonly Action[] = [...BAY_NOW_WALK, ...STORES_WALK, ...LIFT_WALK, ...ANCHOR_WALK, ...SHEAR_WALK];

/**
 * Chapter 5, the calibration bay that night: the chief and young Ilo; the live log's clock against the recording's
 * stamp (one beat apart) — the deduction; then follow whoever opened the vent grille.
 */
export const NIGHT_BAY_WALK: readonly Action[] = [
  { a: 'talk', hs: 'chief' },
  { a: 'choose', option: 'who' },
  { a: 'choose', option: 'more' },
  { a: 'choose', option: 'run' },
  { a: 'choose', option: 'bye' },
  { a: 'examine', hs: 'log' },
  { a: 'talk', hs: 'console' },
  { a: 'choose', option: 'who' },
  { a: 'choose', option: 'more' },
  { a: 'choose', option: 'clock' },
  { a: 'choose', option: 'bye' },
  { a: 'deduce', x: 'night-record', y: 'night-clock' },
  { a: 'use', hs: 'grille' }
];

/**
 * The vent duct that night (hold + rewind): wait for the fan's gap, hold it, crawl past; the brass thing has dropped
 * through the grate by then — rewind it two changes back onto the floor and take it.
 */
export const NIGHT_DUCT_WALK: readonly Action[] = [
  { a: 'wait', beats: 2 },
  { a: 'power', power: 'hold', obj: 'night-fan' },
  { a: 'use', hs: 'crawl' },
  { a: 'use', hs: 'crawl' },
  { a: 'power', power: 'rewind', obj: 'lens' },
  { a: 'wait', beats: 2 },
  { a: 'take', hs: 'lens' }
];

/** The outer ring that night: the reflection a beat late; on into the shear lab. */
export const NIGHT_RING_WALK: readonly Action[] = [
  { a: 'examine', hs: 'window' },
  { a: 'use', hs: 'lab-door' }
];

/** The shear lab that night (slow + hasten, capacity 2): hasten the frost, slow the shutter, take the spare key, duck out. */
export const NIGHT_LAB_WALK: readonly Action[] = [
  { a: 'power', power: 'hasten', obj: 'frost' },
  { a: 'power', power: 'slow', obj: 'night-shutter' },
  { a: 'wait', beats: 2 },
  { a: 'use', hs: 'cover' },
  { a: 'take', hs: 'key' },
  { a: 'use', hs: 'doorway' }
];

/** Back in the bay: tell the chief (P2) — she takes the spare key back and opens the rig's service hatch. */
export const NIGHT_CHIEF_WALK: readonly Action[] = [
  { a: 'travel', scene: 'night-bay' },
  { a: 'talk', hs: 'chief' },
  { a: 'choose', option: 'layer' },
  { a: 'choose', option: 'bye' },
  { a: 'use', hs: 'rig' }
];

/**
 * Inside the rig (hold + slow + hasten at once, capacity 3): hold the inner ring at its gap, let the vent puff once,
 * slow it, hasten the glass four beats until it is clear.
 */
export const NIGHT_RIG_WALK: readonly Action[] = [
  { a: 'power', power: 'hold', obj: 'inner' },
  { a: 'power', power: 'slow', obj: 'vent' },
  { a: 'power', power: 'hasten', obj: 'glass' },
  { a: 'wait', beats: 4 }
];

export const CHAPTER_5_WALK: readonly Action[] = [...NIGHT_BAY_WALK, ...NIGHT_DUCT_WALK, ...NIGHT_RING_WALK, ...NIGHT_LAB_WALK, ...NIGHT_CHIEF_WALK, ...NIGHT_RIG_WALK];

/** The spine under construction: ask the founders' engineer who he is and what the ninth pylon needs; on to his workshop. */
export const FOUND_SPINE_WALK: readonly Action[] = [
  { a: 'examine', hs: 'anchor' },
  { a: 'talk', hs: 'engineer' },
  { a: 'choose', option: 'who' },
  { a: 'choose', option: 'more' },
  { a: 'choose', option: 'ninth' },
  { a: 'choose', option: 'bye' },
  { a: 'use', hs: 'workshop-door' }
];

/**
 * The founders' workshop: the tuner itself on the bench, beside the interlock's design note; the cap you found matches
 * the bench's caps; the charter names two strangers. The deduction (the note + the switch you saw flip), told to the
 * engineer (P2); then the ninth core from the crates.
 */
export const WORKSHOP_WALK: readonly Action[] = [
  { a: 'examine', hs: 'bench' },
  { a: 'useItem', item: 'cap', hs: 'bench' },
  { a: 'examine', hs: 'charter' },
  { a: 'deduce', x: 'interlock-note', y: 'marked-switch' },
  { a: 'travel', scene: 'found-spine' },
  { a: 'talk', hs: 'engineer' },
  { a: 'choose', option: 'line' },
  { a: 'choose', option: 'bye' },
  { a: 'travel', scene: 'workshop' },
  { a: 'take', hs: 'crates' },
  { a: 'use', hs: 'door' },
  { a: 'use', hs: 'ninth' }
];

/**
 * The hoist (hold + rewind, riding): wait for the pallet to hit the floor, hold the collar hot, put the core on the
 * pallet, rewind the pallet two changes up to the head (the core rides along and drops into the collar), release the
 * collar and let it cool and grip.
 */
export const HOIST_WALK: readonly Action[] = [
  { a: 'wait', beats: 2 },
  { a: 'power', power: 'hold', obj: 'collar' },
  { a: 'useItem', item: 'ninth-core', hs: 'pallet' },
  { a: 'power', power: 'rewind', obj: 'pallet' },
  { a: 'wait', beats: 2 },
  { a: 'release', obj: 'collar' },
  { a: 'wait', beats: 1 }
];

/** The raising (hold + slow at once, capacity 2): slow the grout, hold the pylon over the socket, wind the foot down twice. */
export const RAISE_WALK: readonly Action[] = [
  { a: 'use', hs: 'ninth' },
  { a: 'power', power: 'slow', obj: 'grout' },
  { a: 'wait', beats: 1 },
  { a: 'power', power: 'hold', obj: 'swing' },
  { a: 'use', hs: 'winch' },
  { a: 'use', hs: 'winch' }
];

/**
 * The wedging (hold + slow + hasten at once, capacity 3): bring the two hammers into step — slow the light hammer, hasten
 * the heavy ram — then pull the signal (it ends plumb), hold the pylon, and wait until the double blow has bitten.
 */
export const WEDGE_WALK: readonly Action[] = [
  { a: 'use', hs: 'ninth' },
  { a: 'power', power: 'slow', obj: 'hammer' },
  { a: 'power', power: 'hasten', obj: 'ram' },
  { a: 'wait', beats: 1 },
  { a: 'use', hs: 'signal' },
  { a: 'power', power: 'hold', obj: 'sway' },
  { a: 'wait', beats: 5 }
];

export const CHAPTER_6_WALK: readonly Action[] = [...FOUND_SPINE_WALK, ...WORKSHOP_WALK, ...HOIST_WALK, ...RAISE_WALK, ...WEDGE_WALK];

/**
 * The quay, decades later: the hill, the old brig on the rocks, the harbour master (who he is; the brig's log in her stern
 * and that she must stay whole). The deduction (the stern locker + rewind), told to him (P2); then down to the brig.
 */
export const LATE_QUAY_WALK: readonly Action[] = [
  { a: 'examine', hs: 'hill' },
  { a: 'examine', hs: 'brig' },
  { a: 'talk', hs: 'master' },
  { a: 'choose', option: 'who' },
  { a: 'choose', option: 'more' },
  { a: 'choose', option: 'brig' },
  { a: 'choose', option: 'bye' },
  { a: 'useItem', item: 'cap', hs: 'master' },
  { a: 'deduce', x: 'stern-locker', y: 'rewind-rule' },
  { a: 'talk', hs: 'master' },
  { a: 'choose', option: 'mend' },
  { a: 'choose', option: 'bye' },
  { a: 'use', hs: 'wall-path' }
];

/**
 * Below the harbour wall (hasten + slow at once, then rewind): hasten the stern until it splits, slow the flood, release
 * the stern before it breaks, prise the log loose and take it, then rewind the stern two changes to whole.
 */
export const LATE_WALL_WALK: readonly Action[] = [
  { a: 'power', power: 'hasten', obj: 'stern' },
  { a: 'power', power: 'slow', obj: 'flood' },
  { a: 'wait', beats: 2 },
  { a: 'release', obj: 'stern' },
  { a: 'use', hs: 'locker' },
  { a: 'take', hs: 'locker' },
  { a: 'power', power: 'rewind', obj: 'stern' },
  { a: 'wait', beats: 2 }
];

/** Back on the quay: the harbour master reads the saved log with you (the line the archive copy lacks); on to the yard. */
export const LATE_LOG_WALK: readonly Action[] = [
  { a: 'talk', hs: 'master' },
  { a: 'choose', option: 'log' },
  { a: 'choose', option: 'bye' },
  { a: 'use', hs: 'yard-path' }
];

/**
 * The shipwrights' yard (slow, then hold): slow the slewing jib until it stops over the lighter (three beats), release the
 * slow, hold it there, and wind the keel block down twice.
 */
export const LATE_YARD_WALK: readonly Action[] = [
  { a: 'power', power: 'slow', obj: 'jib' },
  { a: 'wait', beats: 3 },
  { a: 'power', power: 'hold', obj: 'jib' },
  { a: 'use', hs: 'winch' },
  { a: 'use', hs: 'winch' }
];

/**
 * The lock and its dry dock (hold + rewind): hold the brig before she settles, let the flood come to high water, heave her
 * over the sill, then rewind the tide five changes to low water: she settles on the blocks, inside.
 */
export const LATE_LOCK_WALK: readonly Action[] = [
  { a: 'use', hs: 'lock-path' },
  { a: 'power', power: 'hold', obj: 'old-brig' },
  { a: 'wait', beats: 4 },
  { a: 'use', hs: 'capstan' },
  { a: 'power', power: 'rewind', obj: 'late-tide' },
  { a: 'wait', beats: 3 }
];

export const CHAPTER_7_WALK: readonly Action[] = [...LATE_QUAY_WALK, ...LATE_WALL_WALK, ...LATE_LOG_WALK, ...LATE_YARD_WALK, ...LATE_LOCK_WALK];

/**
 * Chapter 8, the hill generations later (hub): read the story post (two strangers with the diamond), look at the stone you
 * raised (the scratch runs on under the packing), ask the keeper with the tuner, show her the worn cap, deduce that you
 * are the one who raised it and act it out for her (P2): she gives you the seed basket; down to the quarry.
 */
export const HILL_LATE_WALK: readonly Action[] = [
  { a: 'examine', hs: 'post' },
  { a: 'examine', hs: 'stones' },
  { a: 'talk', hs: 'keeper' },
  { a: 'choose', option: 'tuner' },
  { a: 'choose', option: 'more' },
  { a: 'choose', option: 'hill' },
  { a: 'choose', option: 'bye' },
  { a: 'useItem', item: 'cap', hs: 'keeper' },
  { a: 'deduce', x: 'hill-strangers', y: 'diamond-scratch' },
  { a: 'talk', hs: 'keeper' },
  { a: 'choose', option: 'raised' },
  { a: 'choose', option: 'bye' },
  { a: 'use', hs: 'quarry-path' }
];

/**
 * The quarry, generations later (hasten + rewind): put the basket in the sapling's fork, hasten the oak two generations
 * until it lifts the basket under the old oak's boughs (it fills), release it, rewind it two changes to a sapling, and
 * take the full basket.
 */
export const QUARRY_LATE_WALK: readonly Action[] = [
  { a: 'useItem', item: 'basket', hs: 'basket' },
  { a: 'power', power: 'hasten', obj: 'oak' },
  { a: 'wait', beats: 2 },
  { a: 'release', obj: 'oak' },
  { a: 'power', power: 'rewind', obj: 'oak' },
  { a: 'wait', beats: 2 },
  { a: 'take', hs: 'basket' }
];

/**
 * The river bend, generations later (hold + rewind): let the stakes root, hold the willows low while the flood leaves
 * its silt, let it ebb, rewind the flood two changes so that it comes again, and let it ebb once more.
 */
export const RIVER_LATE_WALK: readonly Action[] = [
  { a: 'use', hs: 'river-path' },
  { a: 'wait', beats: 1 },
  { a: 'power', power: 'hold', obj: 'withies' },
  { a: 'wait', beats: 3 },
  { a: 'power', power: 'rewind', obj: 'bend-flood' },
  { a: 'wait', beats: 3 }
];

/**
 * The slope below the circle (hold + slow + hasten at once): slow the slope, plant the acorns, hasten the grove, and hold
 * the year in autumn before the winter comes, until the grove's roots bind the slope.
 */
export const CIRCLE_LATE_WALK: readonly Action[] = [
  { a: 'use', hs: 'circle-path' },
  { a: 'power', power: 'slow', obj: 'slip' },
  { a: 'useItem', item: 'acorns', hs: 'grove' },
  { a: 'power', power: 'hasten', obj: 'grove' },
  { a: 'power', power: 'hold', obj: 'seasons' },
  { a: 'wait', beats: 3 }
];

export const CHAPTER_8_WALK: readonly Action[] = [...HILL_LATE_WALK, ...QUARRY_LATE_WALK, ...RIVER_LATE_WALK, ...CIRCLE_LATE_WALK];

/**
 * Chapter 9, the keel gallery (hub): ask Ilo about the gallery, the brig's log and what you saw that night; look at the
 * trail of worn diamonds, the ninth pylon's two marks, the anchor gauge and the shimmer (still shut); into the cargo spur.
 */
export const KEEL_WALK: readonly Action[] = [
  { a: 'talk', hs: 'speaker' },
  { a: 'choose', option: 'gallery' },
  { a: 'choose', option: 'more' },
  { a: 'choose', option: 'log' },
  { a: 'choose', option: 'more' },
  { a: 'choose', option: 'night' },
  { a: 'choose', option: 'bye' },
  { a: 'examine', hs: 'marks' },
  { a: 'examine', hs: 'pylon' },
  { a: 'examine', hs: 'gauge' },
  { a: 'examine', hs: 'shimmer' },
  { a: 'use', hs: 'shimmer' },
  { a: 'use', hs: 'spur-hatch' }
];

/**
 * The cargo spur (hold + rewind): let her hold fade and the hatch shut, rewind it two changes (open, free of her hold),
 * hold it, go through the doorway, take the cradle and come back out.
 */
export const SPUR_WALK: readonly Action[] = [
  { a: 'wait', beats: 2 },
  { a: 'power', power: 'hold', obj: 'hatch' },
  { a: 'use', hs: 'alcove' },
  { a: 'use', hs: 'alcove' },
  { a: 'take', hs: 'cradle' },
  { a: 'use', hs: 'alcove' },
  { a: 'use', hs: 'alcove' }
];

/** Back in the gallery: the worn cap into the chief's cradle (its nick fits the catch); show Ilo the cradle; on to the hydroponics. */
export const KEEL_CRADLE_WALK: readonly Action[] = [
  { a: 'combine', x: 'cap', y: 'cradle' },
  { a: 'useItem', item: 'cradle', hs: 'speaker' },
  { a: 'use', hs: 'hydro-door' }
];

/** The hydroponics (hold + hasten): hasten the ice while her hold keeps the drain open, then hold the drain yourself. */
export const HYDRO_WALK: readonly Action[] = [
  { a: 'power', power: 'hasten', obj: 'ice' },
  { a: 'wait', beats: 1 },
  { a: 'power', power: 'hold', obj: 'drain' },
  { a: 'wait', beats: 2 }
];

/** Back in the gallery: the node to Ilo (the one frame it kept), the first deduction, on to the relay bay. */
export const KEEL_NODE_WALK: readonly Action[] = [
  { a: 'useItem', item: 'node', hs: 'speaker' },
  { a: 'deduce', x: 'cap-seat', y: 'worn-frame' },
  { a: 'use', hs: 'relay-door' }
];

/**
 * The relay bay (hold + slow + hasten at once): slow the hum and hasten the reel as the fold opens; her echo grips the
 * fold open for one more beat; then hold it yourself for the third.
 */
export const RELAY_WALK: readonly Action[] = [
  { a: 'power', power: 'slow', obj: 'hum' },
  { a: 'power', power: 'hasten', obj: 'reel' },
  { a: 'wait', beats: 3 },
  { a: 'power', power: 'hold', obj: 'fold' },
  { a: 'wait', beats: 3 }
];

/** The second deduction, told to Ilo (P2): Ilo opens the fold where her trail ends; step into it. */
export const KEEL_END_WALK: readonly Action[] = [
  { a: 'deduce', x: 'chief-tuner', y: 'older-voice' },
  { a: 'talk', hs: 'speaker' },
  { a: 'choose', option: 'older' },
  { a: 'choose', option: 'bye' },
  { a: 'use', hs: 'shimmer' }
];

export const CHAPTER_9_WALK: readonly Action[] = [...KEEL_WALK, ...SPUR_WALK, ...KEEL_CRADLE_WALK, ...HYDRO_WALK, ...KEEL_NODE_WALK, ...RELAY_WALK, ...KEEL_END_WALK];

/**
 * Chapter 10, the calibration bay far in the future (hub): ask the older chief who she is and about the founders'
 * interlock, ask old Ilo how long and about her; look at the rig and the roots; the ring and the heart are still shut;
 * into the wild garden.
 */
export const FAR_BAY_WALK: readonly Action[] = [
  { a: 'talk', hs: 'chief' },
  { a: 'choose', option: 'you' },
  { a: 'choose', option: 'more' },
  { a: 'choose', option: 'line' },
  { a: 'choose', option: 'bye' },
  { a: 'talk', hs: 'lens' },
  { a: 'choose', option: 'years' },
  { a: 'choose', option: 'more' },
  { a: 'choose', option: 'chief' },
  { a: 'choose', option: 'bye' },
  { a: 'examine', hs: 'rig' },
  { a: 'examine', hs: 'roots' },
  { a: 'use', hs: 'ring-door' },
  { a: 'use', hs: 'heart-door' },
  { a: 'use', hs: 'garden-door' }
];

/**
 * The wild garden (hasten, then hold): hasten the vines past their withering until they fall back into it, reach in, hold
 * them withered, grip and pull the cell out.
 */
export const FAR_GARDEN_WALK: readonly Action[] = [
  { a: 'examine', hs: 'beds' },
  { a: 'power', power: 'hasten', obj: 'vines' },
  { a: 'wait', beats: 3 },
  { a: 'power', power: 'hold', obj: 'vines' },
  { a: 'use', hs: 'cell' },
  { a: 'use', hs: 'cell' },
  { a: 'take', hs: 'cell' }
];

/** Back in the bay: the fresh cell wakes old Ilo, which opens the ring. */
export const FAR_ILO_WALK: readonly Action[] = [
  { a: 'useItem', item: 'battery', hs: 'lens' },
  { a: 'use', hs: 'ring-door' }
];

/** The broken ring (hold + rewind): wait for the panel to clear and hold it, rewind the chart within reach, hook and reel. */
export const FAR_RING_WALK: readonly Action[] = [
  { a: 'examine', hs: 'window' },
  { a: 'wait', beats: 2 },
  { a: 'power', power: 'hold', obj: 'panel' },
  { a: 'power', power: 'rewind', obj: 'chart' },
  { a: 'wait', beats: 1 },
  { a: 'use', hs: 'chart' },
  { a: 'use', hs: 'chart' }
];

/** Back in the bay: her chart shown to her; the deduction told to her (P2): capacity 4; into the heart. */
export const FAR_WHY_WALK: readonly Action[] = [
  { a: 'useItem', item: 'chart', hs: 'chief' },
  { a: 'deduce', x: 'line-kept', y: 'tide-chart' },
  { a: 'talk', hs: 'chief' },
  { a: 'choose', option: 'why' },
  { a: 'choose', option: 'bye' },
  { a: 'use', hs: 'heart-door' }
];

/** The heart (four effects at once): step onto the path, slow the iris and the heat, hasten the prism, hold the tide at slack, step into the core, and wait. */
export const FAR_HEART_WALK: readonly Action[] = [
  { a: 'use', hs: 'path' },
  { a: 'power', power: 'slow', obj: 'iris' },
  { a: 'power', power: 'slow', obj: 'heat' },
  { a: 'power', power: 'hasten', obj: 'prism' },
  { a: 'power', power: 'hold', obj: 'flow' },
  { a: 'use', hs: 'path' },
  { a: 'wait', beats: 3 }
];

export const CHAPTER_10_WALK: readonly Action[] = [...FAR_BAY_WALK, ...FAR_GARDEN_WALK, ...FAR_ILO_WALK, ...FAR_RING_WALK, ...FAR_WHY_WALK, ...FAR_HEART_WALK];

const use = (hs: string): Action => ({ a: 'use', hs });
const wait = (beats: number): Action => ({ a: 'wait', beats });
const effect = (power: 'hold' | 'slow' | 'hasten' | 'rewind', obj: string): Action => ({ a: 'power', power, obj });
const release = (obj: string): Action => ({ a: 'release', obj });
/** A conversation: talk to `hs`, then choose the options one after another. */
const say = (hs: string, ...options: string[]): readonly Action[] => [{ a: 'talk', hs }, ...options.map((option): Action => ({ a: 'choose', option }))];

/** Chapter 11, the outer ring, twice (hub): the chief's rule, the two clocks, Ilo; the tank and the doors wait; into the lab. */
export const SEAM_WALK: readonly Action[] = [
  ...say('chief', 'rule', 'more', 'here', 'bye'),
  { a: 'examine', hs: 'clocks' },
  { a: 'examine', hs: 'window' },
  { a: 'talk', hs: 'speaker' },
  use('tank-hatch'),
  use('seam-doors'),
  use('lab-door')
];
/** The shear lab, twice: hold her rod in the air, hasten your clamp until it is open. */
export const TWIN_LAB_WALK: readonly Action[] = [effect('hold', 'rod-b'), effect('hasten', 'clamp-a'), wait(3)];
/** The deduction told to the chief (P2), then the ballast tank: hold her hatch at her high water, yours at yours, climb out. */
export const SEAM_PLAN_WALK: readonly Action[] = [{ a: 'deduce', x: 'drift-clock', y: 'tide-read' }, ...say('chief', 'tie', 'bye'), use('tank-hatch')];
export const TWIN_TANK_WALK: readonly Action[] = [wait(3), effect('hold', 'hatch-b'), wait(4), use('raft'), wait(2), effect('hold', 'ballast'), use('raft'), use('raft')];
/** The doors in the seam: slow the edge, hold your door while it is ajar, cross in two moves. */
export const TWIN_DOORS_WALK: readonly Action[] = [use('seam-doors'), effect('slow', 'edge'), wait(4), effect('hold', 'door-a'), use('way'), use('way')];
export const CHAPTER_11_WALK: readonly Action[] = [...SEAM_WALK, ...TWIN_LAB_WALK, ...SEAM_PLAN_WALK, ...TWIN_TANK_WALK, ...TWIN_DOORS_WALK];

/** Chapter 12, the anchor, twice (hub): everything waits for the coupling rod; set it; onto the catwalk. */
export const JOINT_WALK: readonly Action[] = [
  { a: 'examine', hs: 'anchor' },
  ...say('chief', 'how', 'more', 'after', 'bye'),
  use('catwalk'),
  use('splice-way'),
  { a: 'useItem', item: 'coupling', hs: 'anchor' },
  { a: 'examine', hs: 'anchor' },
  use('ring-stair'),
  use('catwalk')
];
/** The catwalk, in step: slow the steam, hold the arm while it is away, set off as the steam turns calm. */
export const IN_STEP_WALK: readonly Action[] = [effect('slow', 'steam-a'), wait(2), effect('hold', 'arm-b'), wait(4), use('walk'), use('walk'), use('walk'), use('walk'), wait(2)];
/** What the rings need: how early they are + what a held and a rewound beat cost. */
export const RING_PLAN_WALK: readonly Action[] = [{ a: 'examine', hs: 'rings' }, ...say('chief', 'beats', 'bye'), { a: 'deduce', x: 'ring-marks', y: 'her-beat' }, use('ring-stair')];
/** The three rings: hers held for one beat, the founders' rewound by one change, then all three reach the mark. */
export const THREE_RINGS_WALK: readonly Action[] = [effect('hold', 'ring-b'), wait(1), release('ring-b'), effect('rewind', 'ring-c'), wait(2)];
/** The splice: slow the spark, hasten the tie, hold her pull at slack; rewind the strand to whole, hold it, wait. */
export const SPLICE_WALK: readonly Action[] = [
  use('splice-way'),
  effect('slow', 'spark'),
  effect('hasten', 'tie'),
  wait(3),
  effect('hold', 'pull-b'),
  wait(1),
  effect('rewind', 'strand-b'),
  wait(1),
  effect('hold', 'strand-b'),
  wait(3)
];
export const CHAPTER_12_WALK: readonly Action[] = [...JOINT_WALK, ...IN_STEP_WALK, ...RING_PLAN_WALK, ...THREE_RINGS_WALK, ...SPLICE_WALK];

/** Chapter 13, the calibration bay, one again (hub): both chiefs, the log, Ilo, the panel; the second setting; the key. */
export const LAST_BAY_WALK: readonly Action[] = [
  ...say('chiefs', 'night', 'more', 'both', 'bye'),
  { a: 'examine', hs: 'log' },
  { a: 'talk', hs: 'console' },
  { a: 'examine', hs: 'panel' },
  { a: 'useItem', item: 'seal-key', hs: 'panel' },
  use('rig'),
  use('door'),
  { a: 'useItem', item: 'cap', hs: 'chiefs' },
  { a: 'useItem', item: 'cradle', hs: 'chiefs' },
  { a: 'deduce', x: 'interlock-note', y: 'founders-key' },
  ...say('chiefs', 'setting', 'bye'),
  { a: 'useItem', item: 'seal-key', hs: 'panel' }
];
/** The interlock: hasten the dial, hold the run at six until the dial stands at fold, let the run go on. */
export const RETUNE_WALK: readonly Action[] = [effect('hasten', 'dial'), wait(2), effect('hold', 'climb'), wait(2), release('dial'), release('climb'), wait(1)];
/** The last run: hold the run at eight, slow the line, hold the pylon plumb, hasten the fold; let the run go, hold it at eleven. */
export const LAST_RUN_WALK: readonly Action[] = [
  { a: 'examine', hs: 'panel' },
  use('rig'),
  effect('hold', 'run'),
  effect('slow', 'line'),
  wait(2),
  effect('hold', 'lean'),
  effect('hasten', 'seam-mouth'),
  release('run'),
  wait(1),
  effect('hold', 'run'),
  wait(3)
];
/** The fold healed: the log and Ilo agree, the chiefs name both ways; then stay (the walkthrough's end). */
export const LAST_CHOICE_WALK: readonly Action[] = [{ a: 'examine', hs: 'log' }, { a: 'talk', hs: 'console' }, use('rig'), ...say('chiefs', 'choice', 'bye'), use('door')];
export const CHAPTER_13_WALK: readonly Action[] = [...LAST_BAY_WALK, ...RETUNE_WALK, ...LAST_RUN_WALK, ...LAST_CHOICE_WALK];

const CHAPTER_WALKS: readonly (readonly Action[])[] = [
  CHAPTER_1_WALK,
  CHAPTER_2_WALK,
  CHAPTER_3_WALK,
  CHAPTER_4_WALK,
  CHAPTER_5_WALK,
  CHAPTER_6_WALK,
  CHAPTER_7_WALK,
  CHAPTER_8_WALK,
  CHAPTER_9_WALK,
  CHAPTER_10_WALK,
  CHAPTER_11_WALK,
  CHAPTER_12_WALK,
  CHAPTER_13_WALK
];

/** The walkthrough of chapters `from` to `to` (both included, counted from 1). */
export const chapters = (from: number, to: number): readonly Action[] => CHAPTER_WALKS.slice(from - 1, to).flat();

export const WALKTHROUGH: readonly Action[] = chapters(1, CHAPTER_WALKS.length);
