import type { Adventure, Cond, Effect, Hotspot, Rule, Shape } from '@wp/adventure-engine';

/**
 * Adventure C, chapter 5 (`spa`, docs/design/adventure-c.md § 2.1, § 4): two covers in one house.
 *
 * Everybody who has met you remembers one cover (flags `known-*`: 0 not met, 1 as the piano tuner, 2 as a guest). Going
 * into a room as somebody else than the people in it know you ends the day. The famous third spring makes the whole
 * house forget the day by the next morning, so nothing is ever lost, and "sleep until tomorrow" is always there.
 *
 * Who is where: the attendant in the pump room and the pianist in the music room, all day; the consul in the pump room
 * in the morning and in the music room in the afternoon. The attendant serves guests only, the pianist lets nobody but a
 * tuner at the piano. So the consul must not meet the guest: fetch the water in the afternoon.
 */

export const SPA_SHAPES = {
  'bath-cabin': {
    trunk: { x: 180, y: 560, w: 260, h: 190 },
    screen: { x: 500, y: 250, w: 260, h: 470 },
    couch: { x: 820, y: 560, w: 330, h: 180 },
    brochure: { x: 860, y: 200, w: 190, h: 210 },
    'to-pump': { x: 1180, y: 250, w: 180, h: 480 },
    'to-music': { x: 1390, y: 250, w: 180, h: 480 },
    'to-station': { x: 30, y: 260, w: 130, h: 480 }
  },
  'pump-room': {
    attendant: { x: 700, y: 270, w: 200, h: 420 },
    'consul-morning': { x: 1080, y: 330, w: 200, h: 420 },
    'spring-one': { x: 160, y: 330, w: 140, h: 220 },
    'spring-two': { x: 330, y: 330, w: 140, h: 220 },
    'spring-three': { x: 500, y: 330, w: 140, h: 220 },
    'spring-board': { x: 200, y: 90, w: 400, h: 180 },
    'out-pump': { x: 1390, y: 230, w: 180, h: 540 }
  },
  'music-room': {
    pianist: { x: 420, y: 290, w: 200, h: 420 },
    'spa-piano': { x: 640, y: 420, w: 400, h: 310 },
    metronome: { x: 780, y: 280, w: 110, h: 130 },
    'consul-afternoon': { x: 1090, y: 310, w: 200, h: 430 },
    'out-music': { x: 40, y: 230, w: 190, h: 540 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = SPA_SHAPES;
const got = (item: string): Cond => ({ any: [{ has: item }, { used: item }] });
const notTaken = (item: string): Cond => ({ not: got(item) });
const all = (...cs: Cond[]): Cond => ({ all: cs });
const any = (...cs: Cond[]): Cond => ({ any: cs });
const not = (c: Cond): Cond => ({ not: c });
const eq = (flag: string, n: number): Cond => ({ flag, eq: n });

export const PEOPLE = ['attendant', 'consul', 'pianist'] as const;
type Person = (typeof PEOPLE)[number];
const GUEST: Cond = { flag: 'guest-cover' };
const TUNER: Cond = not(GUEST);
const AFTERNOON: Cond = { flag: 'noon' };
const MORNING: Cond = not(AFTERNOON);
/** A person knows you as somebody else than you are now. */
const recognises = (p: Person): Cond => any(all(eq(`known-${p}`, 1), GUEST), all(eq(`known-${p}`, 2), TUNER));
const meets = (people: readonly Person[], as: 1 | 2): Effect[] => people.map((p) => ({ set: `known-${p}`, to: as }));
/** The third spring: by tomorrow morning nobody remembers today. */
const NEXT_MORNING: Effect[] = [{ set: 'noon', to: 0 }, ...PEOPLE.map((p): Effect => ({ set: `known-${p}`, to: 0 }))];

/**
 * A door to a room with `always` in it, and the consul at the time of day `consulWhen`. Rules: recognised by the one (in
 * the music room also by the other); then in as a guest or as the tuner, with the consul there or not.
 */
const roomDoor = (id: 'to-pump' | 'to-music', to: string, always: Person, consulWhen: Cond): Hotspot => ({
  id,
  shape: S['bath-cabin'][id],
  timeless: true,
  on: {
    use: [
      { when: recognises(always), then: NEXT_MORNING },
      // In the pump room the consul never knows you as somebody else than the attendant does: both met you there, or nobody.
      ...(id === 'to-music' ? [{ when: all(consulWhen, recognises('consul')), then: NEXT_MORNING }] : []),
      { when: all(GUEST, consulWhen), then: [...meets([always, 'consul'], 2), { go: to }] },
      { when: GUEST, then: [...meets([always], 2), { go: to }] },
      { when: consulWhen, then: [...meets([always, 'consul'], 1), { go: to }] },
      { then: [...meets([always], 1), { go: to }] }
    ]
  }
});

const spring = (id: 'one' | 'two' | 'three', n: number): Hotspot => ({
  id: `spring-${id}`,
  shape: S['pump-room'][`spring-${id}`],
  timeless: true,
  on: { use: [{ when: TUNER }, { when: not({ has: 'glass' }) }, { then: [{ set: 'water', to: n }] }] }
});
/** The spring that makes people forget. */
export const FORGETTING = 3;

type Part = Pick<Adventure, 'scenes' | 'items' | 'clues' | 'deductions' | 'dialogues' | 'goals' | 'chapters'> & { flags: Adventure['flags'] };
const talk = (...rules: Rule[]): NonNullable<Hotspot['on']> => ({ talk: rules });

export const SPA: Part = {
  flags: {
    /** You wear the bathrobe: a guest who has arrived without a name. Otherwise you are still the piano tuner. */
    'guest-cover': { max: 1 },
    noon: { max: 1 },
    'known-attendant': { max: 2 },
    'known-consul': { max: 2 },
    'known-pianist': { max: 2 },
    /** Which spring the water in the glass comes from. */
    water: { max: 3 },
    'spa-done': { max: 1 }
  },
  items: [{ id: 'bathrobe' }, { id: 'glass' }, { id: 'consul-letter' }],
  clues: [{ id: 'house-forgets' }, { id: 'third-spring' }, { id: 'metronome-post' }, { id: 'old-form' }, { id: 'leak-at-home' }],
  scenes: [
    {
      id: 'bath-cabin',
      region: 'spa',
      timeless: true,
      map: false,
      onEnter: [{ when: { not: { any: [{ visited: 'pump-room' }, { visited: 'music-room' }] } } }, { when: MORNING }, {}],
      hotspots: [
        { id: 'trunk', shape: S['bath-cabin'].trunk, timeless: true, on: { examine: [{}], use: [{ when: notTaken('bathrobe'), then: [{ give: 'bathrobe' }] }, {}] } },
        {
          id: 'screen',
          shape: S['bath-cabin'].screen,
          timeless: true,
          on: { use: [{ when: notTaken('bathrobe') }, { when: GUEST, then: [{ set: 'guest-cover', to: 0 }] }, { then: [{ set: 'guest-cover', to: 1 }] }] }
        },
        { id: 'couch', shape: S['bath-cabin'].couch, timeless: true, on: { use: [{ when: MORNING, then: [{ set: 'noon', to: 1 }] }, { then: NEXT_MORNING }] } },
        { id: 'brochure', shape: S['bath-cabin'].brochure, on: { examine: [{ then: [{ learn: 'house-forgets' }] }] } },
        roomDoor('to-pump', 'pump-room', 'attendant', MORNING),
        roomDoor('to-music', 'music-room', 'pianist', AFTERNOON),
        {
          id: 'to-station',
          shape: S['bath-cabin']['to-station'],
          on: { use: [{ when: { knows: 'leak-at-home' }, then: [...NEXT_MORNING, { set: 'guest-cover', to: 0 }, { set: 'tuner-cover', to: 0 }, { set: 'water', to: 0 }, { set: 'spa-done', to: 1 }, { go: 'tea-kitchen' }] }, {}] }
        }
      ]
    },
    {
      id: 'pump-room',
      region: 'spa',
      timeless: true,
      map: false,
      hotspots: [
        { id: 'attendant', shape: S['pump-room'].attendant, timeless: true, on: talk({ when: TUNER }, { when: notTaken('glass'), then: [{ give: 'glass' }] }, {}) },
        { id: 'consul-morning', shape: S['pump-room']['consul-morning'], visible: MORNING, on: talk({ when: TUNER }, {}) },
        spring('one', 1),
        spring('two', 2),
        spring('three', FORGETTING),
        { id: 'spring-board', shape: S['pump-room']['spring-board'], on: { examine: [{ then: [{ learn: 'third-spring' }] }] } },
        { id: 'out-pump', shape: S['pump-room']['out-pump'], on: { use: [{ then: [{ go: 'bath-cabin' }] }] } }
      ]
    },
    {
      id: 'music-room',
      region: 'spa',
      timeless: true,
      map: false,
      hotspots: [
        { id: 'pianist', shape: S['music-room'].pianist, on: talk({ when: GUEST }, { when: got('consul-letter') }, { then: [{ learn: 'metronome-post' }] }) },
        {
          id: 'spa-piano',
          shape: S['music-room']['spa-piano'],
          timeless: true,
          on: { use: [{ when: GUEST }, {}] },
          items: {
            glass: [
              { when: GUEST },
              { when: not({ knows: 'metronome-post' }) },
              { when: MORNING },
              { when: eq('water', 0) },
              { when: eq('water', FORGETTING), then: [{ take: 'glass' }, { give: 'consul-letter' }, { learn: 'old-form' }, { set: 'water', to: 0 }] },
              { when: eq('water', 1), then: [{ set: 'water', to: 0 }] },
              { then: [{ set: 'water', to: 0 }] }
            ]
          }
        },
        { id: 'metronome', shape: S['music-room'].metronome, on: { examine: [{ when: got('consul-letter') }, { when: AFTERNOON }, {}] } },
        { id: 'consul-afternoon', shape: S['music-room']['consul-afternoon'], visible: AFTERNOON, on: talk({ when: got('consul-letter') }, { when: GUEST }, {}) },
        { id: 'out-music', shape: S['music-room']['out-music'], on: { use: [{ then: [{ go: 'bath-cabin' }] }] } }
      ]
    }
  ],
  deductions: [{ clues: ['paid-in-stamps', 'old-form'], rules: [{ then: [{ learn: 'leak-at-home' }] }] }],
  dialogues: [],
  goals: [
    { id: 'find-robe', active: { visited: 'bath-cabin' }, done: got('bathrobe') },
    { id: 'ask-pianist', active: { visited: 'bath-cabin' }, done: { knows: 'metronome-post' } },
    { id: 'get-glass', active: { visited: 'pump-room' }, done: got('glass') },
    { id: 'get-letter', active: { knows: 'metronome-post' }, done: got('consul-letter') },
    { id: 'whose-form', active: got('consul-letter'), done: { knows: 'leak-at-home' } },
    { id: 'leave-spa', active: { knows: 'leak-at-home' }, done: { flag: 'spa-done' } }
  ],
  chapters: [{ id: 'spa', done: { flag: 'spa-done' } }]
};
