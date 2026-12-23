import type { Adventure, Cond, Effect, Hotspot, Pursuit, Shape } from '@wp/adventure-engine';

/**
 * Adventure C, chapter 7 (`watcher`, docs/design/adventure-c.md § 4): shedding a follower on a street plan, turn by turn.
 *
 * He keeps two streets away and always takes the shortest way (engine: `Pursuit`). Two bridges cross the canal: the
 * swing bridge in the middle and the stone bridge far out. He waits on the far side, in your way. So lure him round over
 * the stone bridge, turn back, and cross by the swing bridge: he comes after you, and when you are with the bridge
 * keeper, he is on her bridge, and she turns it.  No position is lost for you; the plan is small enough to be checked completely.
 */

/** The places of the plan; the index is the value of the flags `walk-self` and `walk-foe`. */
export const PLACES = ['post', 'market', 'fish', 'stone', 'garden', 'tram', 'theatre', 'hut', 'swing'] as const;
export type Place = (typeof PLACES)[number];
export const STREETS: Pursuit['ways'] = [
  ['post', 'market'], ['market', 'fish'], ['post', 'fish'], ['fish', 'stone'], ['stone', 'garden'], ['garden', 'tram'],
  ['garden', 'theatre'], ['theatre', 'hut'], ['tram', 'hut'], ['swing', 'tram'], ['post', 'swing']
];
/** Where he stands when you step out of the office: across the canal. */
export const HE_STARTS = 'tram';
export const KEEPS = 2;
/** The places he ever comes to (tested over all positions): his ways lead over the two bridges, never past the others. */
export const HIS_PLACES: readonly Place[] = ['post', 'fish', 'stone', 'garden', 'tram', 'swing'];

/** Every place at least 190 units wide and high: then the whole plan fits a phone's width, with both of you in view. */
export const TOWN_SHAPES = {
  'old-town': {
    'to-post': { x: 940, y: 600, w: 220, h: 190 },
    'to-market': { x: 560, y: 690, w: 220, h: 190 },
    'to-fish': { x: 190, y: 590, w: 230, h: 190 },
    'to-stone': { x: 205, y: 365, w: 200, h: 190 },
    'to-garden': { x: 210, y: 110, w: 230, h: 200 },
    'to-tram': { x: 850, y: 150, w: 230, h: 190 },
    'to-theatre': { x: 1110, y: 10, w: 220, h: 190 },
    'to-hut': { x: 1190, y: 215, w: 195, h: 190 },
    'to-swing': { x: 900, y: 360, w: 230, h: 190 },
    'bridge-keeper': { x: 1395, y: 200, w: 195, h: 230 },
    'shop-window': { x: 1190, y: 610, w: 190, h: 240 },
    watcher: { x: 1390, y: 570, w: 190, h: 300 }
  },
  kiosk: {
    'kiosk-seller': { x: 690, y: 330, w: 220, h: 230 },
    'paper-rack': { x: 380, y: 420, w: 230, h: 300 },
    'kiosk-lamp': { x: 1010, y: 190, w: 160, h: 220 },
    'coast-tram': { x: 1210, y: 330, w: 360, h: 420 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = TOWN_SHAPES;
const got = (item: string): Cond => ({ any: [{ has: item }, { used: item }] });
const all = (...cs: Cond[]): Cond => ({ all: cs });
const not = (c: Cond): Cond => ({ not: c });
const at = (flag: 'walk-self' | 'walk-foe', p: Place): Cond => ({ flag, eq: PLACES.indexOf(p) });
const near = (p: Place): Cond => ({ any: STREETS.flatMap(([a, b]): Cond[] => (a === p ? [at('walk-self', b as Place)] : b === p ? [at('walk-self', a as Place)] : [])) });

const street = (p: Place): Hotspot => ({
  id: `to-${p}`,
  shape: S['old-town'][`to-${p}`],
  timeless: true,
  // One street further; he stands there himself; you are there, or it is too far for one step.
  on: { use: [{ when: all(near(p), not(at('walk-foe', p))), then: [{ pursue: 'old-town', to: p }] }, ...(HIS_PLACES.includes(p) ? [{ when: at('walk-foe', p) }] : []), {}] }
});
/** Stepping out into the old town: you in front of the office, he across the canal. */
export const STEP_OUT: readonly Effect[] = [{ set: 'walk-self', to: PLACES.indexOf('post') }, { set: 'walk-foe', to: PLACES.indexOf(HE_STARTS) }, { go: 'old-town' }];

type Part = Pick<Adventure, 'scenes' | 'items' | 'clues' | 'goals' | 'chapters'> & Required<Pick<Adventure, 'pursuits'>> & { flags: Adventure['flags'] };

export const TOWN: Part = {
  flags: { 'walk-self': { max: PLACES.length - 1 }, 'walk-foe': { max: PLACES.length - 1 }, shaken: { max: 1 }, 'watcher-done': { max: 1 } },
  items: [{ id: 'yesterdays-paper' }],
  clues: [{ id: 'short-way' }, { id: 'nine-oclock' }],
  scenes: [
    {
      id: 'old-town',
      region: 'old-town',
      whole: true,
      timeless: true,
      map: false,
      onEnter: [{}],
      hotspots: [
        ...PLACES.map(street),
        {
          id: 'bridge-keeper',
          shape: S['old-town']['bridge-keeper'],
          visible: at('walk-self', 'hut'),
          timeless: true,
          on: { talk: [{ when: at('walk-foe', 'swing'), then: [{ set: 'shaken', to: 1 }, { set: 'walk-self', to: 0 }, { set: 'walk-foe', to: 0 }, { go: 'kiosk' }] }, {}] }
        },
        { id: 'shop-window', shape: S['old-town']['shop-window'], on: { examine: [{ then: [{ learn: 'short-way' }] }] } },
        { id: 'watcher', shape: S['old-town'].watcher, on: { examine: HIS_PLACES.map((p) => ({ when: at('walk-foe', p) })) } }
      ]
    },
    {
      id: 'kiosk',
      region: 'harbour',
      timeless: true,
      map: false,
      onEnter: [{}],
      hotspots: [
        { id: 'kiosk-seller', shape: S.kiosk['kiosk-seller'], timeless: true, on: { talk: [{ when: not(got('yesterdays-paper')), then: [{ give: 'yesterdays-paper' }] }, {}] } },
        { id: 'paper-rack', shape: S.kiosk['paper-rack'], on: { examine: [{}] } },
        { id: 'kiosk-lamp', shape: S.kiosk['kiosk-lamp'], on: { examine: [{}] }, items: { 'yesterdays-paper': [{ then: [{ learn: 'nine-oclock' }] }] } },
        { id: 'coast-tram', shape: S.kiosk['coast-tram'], on: { use: [{ when: { knows: 'nine-oclock' }, then: [{ set: 'watcher-done', to: 1 }, { go: 'cable-station' }] }, {}] } }
      ]
    }
  ],
  goals: [
    { id: 'shake-off', active: { visited: 'old-town' }, done: { flag: 'shaken' } },
    { id: 'his-paper', active: { visited: 'kiosk' }, done: { knows: 'nine-oclock' } },
    { id: 'to-coast', active: { knows: 'nine-oclock' }, done: { flag: 'watcher-done' } }
  ],
  chapters: [{ id: 'watcher', done: { flag: 'watcher-done' } }],
  pursuits: [{ id: 'old-town', places: PLACES, ways: STREETS, self: 'walk-self', foe: 'walk-foe', keeps: KEEPS, shown: { scene: 'old-town', hs: 'watcher' } }]
};
