import type { Adventure, Cond, Effect, Hotspot, Rule, Shape } from '@wp/adventure-engine';

/**
 * Adventure C, chapters 3 and 4 (`night-train`, `luggage-van`, docs/design/adventure-c.md § 4).
 *
 * - Chapter 3: planning without a clock. Every door you go to (or stay behind) takes one minute, and the conductor goes
 *   one place further on his round: his seat, five, six, seven, eight, the lamp at the van, and back along the corridor.
 *   Whoever is where he goes next is written down and starts over in compartment seven; nothing is lost. Compartments
 *   are dark, and open to you, only after he has been there. So the way through is to walk behind him: scissors from
 *   five, your peg from his board while he is far enough away, and back to the lady before the round ends.
 * - Chapter 4: umbrella against walking stick (P1; three announced moves, each with its own counter); then of three torn
 *   halves of a book the one whose edge fits, and a light signal read across both halves, one of which counts from below.
 */

export const TRAIN_SHAPES = {
  platform: {
    'late-messenger': { x: 300, y: 330, w: 200, h: 430 },
    'station-clock': { x: 620, y: 70, w: 190, h: 190 },
    'newspaper-man': { x: 90, y: 380, w: 170, h: 370 },
    carriage: { x: 960, y: 260, w: 520, h: 520 }
  },
  wagon: {
    'folding-seat': { x: 60, y: 300, w: 200, h: 400 },
    'door-five': { x: 290, y: 280, w: 220, h: 420 },
    'door-six': { x: 540, y: 280, w: 220, h: 420 },
    'door-seven': { x: 790, y: 280, w: 220, h: 420 },
    'door-eight': { x: 1040, y: 280, w: 220, h: 420 },
    'van-door': { x: 1330, y: 300, w: 200, h: 400 },
    conductor: { x: 640, y: 702, w: 320, h: 190 },
    lady: { x: 840, y: 80, w: 190, h: 190 }
  },
  van: {
    gentleman: { x: 640, y: 290, w: 220, h: 430 },
    lookout: { x: 180, y: 110, w: 220, h: 160 },
    dog: { x: 60, y: 560, w: 260, h: 220 },
    'half-waves': { x: 460, y: 690, w: 120, h: 120 },
    'half-teeth': { x: 600, y: 730, w: 120, h: 120 },
    'half-steps': { x: 740, y: 730, w: 120, h: 120 },
    'open-book': { x: 900, y: 620, w: 230, h: 170 },
    'label-salt': { x: 1200, y: 170, w: 150, h: 110 },
    'label-ferry': { x: 1390, y: 170, w: 150, h: 110 },
    'label-spa': { x: 1200, y: 310, w: 150, h: 110 },
    'label-customs': { x: 1390, y: 310, w: 150, h: 110 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = TRAIN_SHAPES;
const got = (item: string): Cond => ({ any: [{ has: item }, { used: item }] });
const notTaken = (item: string): Cond => ({ not: got(item) });
const all = (...cs: Cond[]): Cond => ({ all: cs });
const not = (c: Cond): Cond => ({ not: c });
const eq = (flag: string, n: number): Cond => ({ flag, eq: n });

/** Where the conductor is on his round (flag `round`), in his order. */
export const ROUND = ['seat', 'five', 'six', 'seven', 'eight', 'lamp'] as const;
/** Where you are (flag `place`): 0 is compartment seven, where you start and where you are taken back to. */
export const PLACES = ['seven', 'five', 'six', 'eight', 'seat'] as const;
type Place = (typeof PLACES)[number];
const WRITTEN_DOWN: Effect[] = [{ set: 'round', to: 0 }, { set: 'place', to: 0 }];
const minute = (place: Place, ...then: Effect[]): Effect[] => [{ add: 'round', by: 1 }, { set: 'place', to: PLACES.indexOf(place) }, ...then];

/**
 * The rules of a compartment door, in order: (0) he is coming back along the corridor and you are in it; (1) he passes
 * while you stay behind this door; (2) he opens this door next; (3) its lamp is still lit, he has not been there yet;
 * then what the place has to offer.
 */
const compartment = (place: Exclude<Place, 'seat'>, offers: readonly Rule[]): Hotspot => {
  const at = ROUND.indexOf(place);
  return {
    id: `door-${place}`,
    shape: S.wagon[`door-${place}`],
    timeless: true,
    on: {
      use: [
        { when: all(eq('round', 5), not(eq('place', PLACES.indexOf(place)))), then: WRITTEN_DOWN },
        { when: eq('round', 5), then: [{ set: 'round', to: 0 }] },
        { when: eq('round', at - 1), then: WRITTEN_DOWN },
        ...(place === 'six' || place === 'eight' ? [{ when: { flag: 'round', lte: at - 2 } }] : []),
        ...offers.map((r): Rule => ({ ...(r.when ? { when: r.when } : {}), then: minute(place, ...(r.then ?? [])) }))
      ]
    }
  };
};

/** The torn halves in the gentleman's bag, by their edge; yours has teeth. */
export const EDGES = ['waves', 'teeth', 'steps'] as const;
const half = (edge: (typeof EDGES)[number]): Hotspot => ({
  id: `half-${edge}`,
  shape: S.van[`half-${edge}`],
  visible: all({ flag: 'stick-down' }, notTaken('second-half')),
  timeless: true,
  on: { examine: [{}], take: [edge === 'teeth' ? { then: [{ give: 'second-half' }] } : {}] }
});

/** The four lines of the joined page: signals from the top; the places were torn from a book that stood on its head. */
export const SIGNALS = ['short-short-long', 'long-long-short', 'long-short-long', 'short-long-short'] as const;
export const STOPS_FROM_TOP = ['salt', 'ferry', 'spa', 'customs'] as const;
export const SEEN_SIGNAL = 'long-long-short';
type Stop = (typeof STOPS_FROM_TOP)[number];
/** The place that belongs to a signal: line n from the top on one half is line n from the bottom on the other. */
export const stopOf = (signal: (typeof SIGNALS)[number]): Stop => STOPS_FROM_TOP[STOPS_FROM_TOP.length - 1 - SIGNALS.indexOf(signal)] as Stop;
const READY = all({ knows: 'light-signal' }, { knows: 'two-halves' });
/** Who hired the gentleman is needed in chapter 5, and he stays on the train: nobody leaves without having asked him. */
const ASKED: Cond = { knows: 'paid-in-stamps' };
/** Whoever has got this far knows the round and the three blows, booklet or not (and later chapters meet one case less). */
const LESSONS_LEARNED: readonly Effect[] = [{ learn: 'round-order' }, { learn: 'stick-lesson' }];
const label = (stop: Stop): Hotspot => ({
  id: `label-${stop}`,
  shape: S.van[`label-${stop}`],
  timeless: true,
  on: { use: [{ when: not(READY) }, ...(stopOf(SEEN_SIGNAL) === stop ? [{ when: not(ASKED) }, { then: [{ set: 'van-done', to: 1 }, { set: 'breath', to: 0 }, ...LESSONS_LEARNED, { go: 'bath-cabin' }] }] : [{}])] }
});

type Part = Pick<Adventure, 'scenes' | 'items' | 'clues' | 'combinations' | 'dialogues' | 'goals' | 'chapters'> & Required<Pick<Adventure, 'duels'>> & { flags: Adventure['flags'] };

export const TRAIN: Part = {
  flags: {
    round: { max: 5 },
    place: { max: 4 },
    'train-done': { max: 1 },
    'stick-hurt': { max: 3 },
    breath: { max: 3 },
    'stick-step': { max: 2 },
    'stick-down': { max: 1 },
    'van-done': { max: 1 }
  },
  items: [{ id: 'umbrella' }, { id: 'scissors' }, { id: 'peg' }, { id: 'first-half' }, { id: 'second-half' }, { id: 'light-book' }],
  clues: [{ id: 'round-order' }, { id: 'van-courier' }, { id: 'stick-lesson' }, { id: 'light-signal' }, { id: 'two-halves' }, { id: 'paid-in-stamps' }],
  scenes: [
    // ── Chapter 3: the night train ──────────────────────────────────────────────────────────────────
    {
      id: 'platform',
      region: 'station',
      timeless: true,
      onEnter: [{}],
      hotspots: [
        { id: 'late-messenger', shape: S.platform['late-messenger'], timeless: true, on: { talk: [{ when: notTaken('umbrella'), then: [{ give: 'umbrella' }] }, {}] } },
        { id: 'station-clock', shape: S.platform['station-clock'], on: { examine: [{}] } },
        { id: 'newspaper-man', shape: S.platform['newspaper-man'], on: { examine: [{}] } },
        { id: 'carriage', shape: S.platform.carriage, on: { use: [{ when: notTaken('umbrella') }, { then: [{ go: 'wagon' }] }] } }
      ]
    },
    {
      id: 'wagon',
      region: 'train',
      whole: true,
      timeless: true,
      map: false,
      onEnter: [{}],
      hotspots: [
        {
          id: 'folding-seat',
          shape: S.wagon['folding-seat'],
          timeless: true,
          on: {
            examine: [{ when: notTaken('peg') }, {}],
            use: [
              { when: eq('round', 5), then: WRITTEN_DOWN },
              { when: eq('round', 0) },
              { when: eq('round', 1) },
              { when: eq('round', 4) },
              { when: notTaken('scissors'), then: minute('seat') },
              { when: notTaken('peg'), then: minute('seat', { give: 'peg' }) },
              { then: minute('seat') }
            ]
          }
        },
        compartment('five', [{ when: notTaken('scissors'), then: [{ give: 'scissors' }] }, {}]),
        compartment('six', [{ when: not({ knows: 'round-order' }), then: [{ learn: 'round-order' }] }, {}]),
        compartment('seven', [{ when: eq('place', 0) }, {}]),
        compartment('eight', [{ when: not({ knows: 'stick-lesson' }), then: [{ learn: 'stick-lesson' }] }, {}]),
        {
          id: 'van-door',
          shape: S.wagon['van-door'],
          timeless: true,
          on: { use: [{ when: { flag: 'round', gte: 4 }, then: WRITTEN_DOWN }, { when: notTaken('first-half') }, { then: [...WRITTEN_DOWN, { set: 'train-done', to: 1 }, { go: 'van' }] }] }
        },
        { id: 'conductor', shape: S.wagon.conductor, on: { examine: ROUND.map((_, n) => ({ when: eq('round', n) })) } },
        { id: 'lady', shape: S.wagon.lady, visible: eq('place', 0), on: { talk: [{ then: [{ dialogue: 'lady' }] }] } }
      ]
    },
    // ── Chapter 4: the luggage van ──────────────────────────────────────────────────────────────────
    {
      id: 'van',
      region: 'van',
      timeless: true,
      onEnter: [{}],
      hotspots: [
        { id: 'gentleman', shape: S.van.gentleman, on: { examine: [{ when: not({ flag: 'stick-down' }) }, {}], talk: [{ when: not({ flag: 'stick-down' }) }, { then: [{ dialogue: 'gentleman' }] }] } },
        { id: 'lookout', shape: S.van.lookout, on: { examine: [{ then: [{ learn: 'light-signal' }] }] } },
        { id: 'dog', shape: S.van.dog, on: { examine: [{}] } },
        ...EDGES.map(half),
        { id: 'open-book', shape: S.van['open-book'], visible: { has: 'light-book' }, on: { examine: [{ then: [{ learn: 'two-halves' }] }] } },
        ...STOPS_FROM_TOP.map(label)
      ]
    }
  ],
  combinations: [{ items: ['first-half', 'second-half'], rules: [{ then: [{ take: 'first-half' }, { take: 'second-half' }, { give: 'light-book' }] }] }],
  dialogues: [
    {
      id: 'lady',
      nodes: [
        {
          id: 'hello',
          options: [
            { id: 'promised', next: 'promised' },
            { id: 'proof', when: notTaken('first-half'), next: 'proof' },
            { id: 'peg', when: { has: 'peg' }, next: 'half', then: [{ take: 'peg' }, { give: 'first-half' }, { learn: 'van-courier' }] },
            { id: 'other-half', when: got('first-half'), next: 'half' },
            { id: 'bye', next: null }
          ]
        },
        ...['promised', 'proof', 'half'].map((id) => ({ id, options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }))
      ]
    },
    {
      id: 'gentleman',
      nodes: [
        { id: 'hello', options: [{ id: 'orders', next: 'orders', then: [{ learn: 'paid-in-stamps' }] }, { id: 'three', next: 'three' }, { id: 'light', next: 'light' }, { id: 'bye', next: null }] },
        ...['orders', 'three', 'light'].map((id) => ({ id, options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }))
      ]
    }
  ],
  goals: [
    { id: 'board-train', active: { visited: 'platform' }, done: { visited: 'wagon' } },
    { id: 'pull-peg', active: { visited: 'wagon' }, done: got('peg') },
    { id: 'show-peg', active: got('peg'), done: got('first-half') },
    { id: 'reach-van', active: got('first-half'), done: { flag: 'train-done' } },
    { id: 'beat-stick', active: { visited: 'van' }, done: { flag: 'stick-down' } },
    { id: 'join-book', active: { flag: 'stick-down' }, done: got('light-book') },
    { id: 'read-signal', active: got('light-book'), done: { flag: 'van-done' } }
  ],
  chapters: [
    { id: 'night-train', done: { flag: 'train-done' } },
    { id: 'luggage-van', done: { flag: 'van-done' } }
  ],
  duels: [
    {
      id: 'stick',
      scene: 'van',
      foe: 'stick-hurt',
      self: 'breath',
      step: 'stick-step',
      // A straight lunge, a sweep at the ankles, the crook reaching for the umbrella.
      intents: [{ id: 'lunge', hits: 1 }, { id: 'sweep', hits: 1 }, { id: 'hook', hits: 2 }],
      moves: [
        { id: 'open-umbrella', damage: 1, item: 'umbrella', on: ['lunge'], blocks: ['lunge'] },
        { id: 'hop', damage: 0, blocks: ['sweep'] },
        { id: 'crook', damage: 1, item: 'umbrella', on: ['hook'], blocks: ['hook'] },
        { id: 'stand-tall', damage: 0 }
      ],
      won: [{ set: 'stick-down', to: 1 }]
    }
  ]
};
