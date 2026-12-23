import type { Adventure, Cond, Effect, Hotspot, Rule, Shape } from '@wp/adventure-engine';

/**
 * Adventure C, chapter 10 (`embassy-ball`, docs/design/adventure-c.md § 4): three covers in one evening, in rooms that see
 * each other.
 *
 * Ballroom, gallery and winter garden look into each other (arches, a glass wall), so with the lights on the lady of
 * Windward and the consul of Leeward see you in rooms you only pass through, and remember who you were. Neither hands
 * anything over while the other side can see it. So: as the line inspector to the switchboard in the gallery, lights
 * out; the dark lasts for four doors. As the tuner to the lady, who has a candle and knows the felt shoes from the night
 * train. To the consul as whoever you like: in the dark he asks who is there, and the right answer is your name.
 *
 * Being recognised ends the evening, not the ball: it lasts a week, and nothing in your pockets is lost.
 */

export const COVERS = ['dancer', 'inspector', 'tuner'] as const;
export type Cover = (typeof COVERS)[number];
/** Flag `dark` after the switch: this many doors, the last one still in the dark. */
export const DARK_DOORS = 5;

export const BALL_SHAPES = {
  'embassy-steps': {
    'new-shoes': { x: 640, y: 690, w: 220, h: 120 },
    'porter-again': { x: 640, y: 260, w: 220, h: 420 },
    'two-flags': { x: 260, y: 60, w: 280, h: 240 },
    'embassy-door': { x: 930, y: 220, w: 300, h: 540 }
  },
  cloakroom: {
    'hook-dancer': { x: 330, y: 230, w: 170, h: 330 },
    'hook-inspector': { x: 530, y: 230, w: 170, h: 330 },
    'hook-tuner': { x: 730, y: 230, w: 170, h: 330 },
    'cloakroom-boy': { x: 930, y: 420, w: 170, h: 320 },
    'house-plan': { x: 940, y: 130, w: 170, h: 200 },
    'to-gallery': { x: 1140, y: 230, w: 130, h: 520 },
    'to-garden': { x: 1290, y: 230, w: 130, h: 520 },
    'to-ballroom': { x: 1440, y: 230, w: 130, h: 520 },
    'home-bed': { x: 30, y: 560, w: 260, h: 200 },
    'to-steps': { x: 60, y: 200, w: 180, h: 340 }
  },
  gallery: {
    switchboard: { x: 320, y: 220, w: 230, h: 340 },
    balustrade: { x: 640, y: 480, w: 560, h: 270 },
    'out-gallery': { x: 1370, y: 220, w: 190, h: 560 }
  },
  'winter-garden': {
    'garden-lady': { x: 640, y: 320, w: 220, h: 430 },
    'glass-wall': { x: 180, y: 120, w: 380, h: 480 },
    'palm-tree': { x: 1000, y: 120, w: 260, h: 620 },
    'out-garden': { x: 1370, y: 220, w: 190, h: 560 }
  },
  ballroom: {
    'ball-consul': { x: 860, y: 330, w: 210, h: 430 },
    bandmaster: { x: 420, y: 300, w: 200, h: 380 },
    'ball-piano': { x: 90, y: 440, w: 300, h: 300 },
    'out-ballroom': { x: 1370, y: 220, w: 190, h: 560 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = BALL_SHAPES;
const got = (item: string): Cond => ({ any: [{ has: item }, { used: item }] });
const all = (...cs: Cond[]): Cond => ({ all: cs });
const any = (...cs: Cond[]): Cond => ({ any: cs });
const not = (c: Cond): Cond => ({ not: c });
const eq = (flag: string, n: number): Cond => ({ flag, eq: n });

const wears = (c: Cover): Cond => eq('ball-cover', COVERS.indexOf(c) + 1);
const DARK: Cond = { flag: 'dark' };
/** Going through a door while the dark lasts beyond it. */
const DARK_THERE: Cond = { flag: 'dark', gte: 2 };
type Witness = 'lady' | 'consul';
/** Somebody remembers you as somebody else than you are now. */
const recognises = (w: Witness): Cond => all({ flag: `ball-${w}` }, not(any(...COVERS.map((_, i) => all(eq(`ball-${w}`, i + 1), eq('ball-cover', i + 1))))));
const seenBy = (ws: readonly Witness[], c: Cover): Effect[] => ws.map((w) => ({ set: `ball-${w}`, to: COVERS.indexOf(c) + 1 }));
const DOOR: Effect = { add: 'dark', by: -1 };
/** The next evening: the lights are on, and after so much champagne nobody remembers a face. */
const NEXT_EVENING: readonly Effect[] = [{ set: 'dark', to: 0 }, { set: 'ball-lady', to: 0 }, { set: 'ball-consul', to: 0 }];

/** A door out of the cloakroom: recognised by one or the other; else in, seen as what you are by whoever can see you. */
const wayIn = (id: 'to-gallery' | 'to-garden' | 'to-ballroom', to: string, before: readonly Rule[], lit: readonly Witness[], dark: readonly Witness[], covers: readonly Cover[]): Hotspot => {
  const enters = (ws: readonly Witness[], when: readonly Cond[]): Rule[] =>
    ws.length === 0 ? [{ when: all(...when), then: [DOOR, { go: to }] }] : covers.map((c) => ({ when: all(...when, ...(covers.length > 1 ? [wears(c)] : [])), then: [...seenBy(ws, c), DOOR, { go: to }] }));
  return {
    id,
    shape: S.cloakroom[id],
    timeless: true,
    on: {
      use: [
        ...before,
        ...lit.map((w): Rule => ({ when: dark.includes(w) ? recognises(w) : all(recognises(w), not(DARK_THERE)), then: NEXT_EVENING })),
        ...enters(dark, [DARK_THERE]),
        ...enters(lit, [not(DARK_THERE)])
      ]
    }
  };
};
const hook = (c: Cover): Hotspot => ({ id: `hook-${c}`, shape: S.cloakroom[`hook-${c}`], ...(c === 'dancer' ? { visible: got('opera-cloak') } : {}), timeless: true, on: { use: [{ when: wears(c) }, { then: [{ set: 'ball-cover', to: COVERS.indexOf(c) + 1 }] }] } });
const wayOut = (id: 'out-gallery' | 'out-garden' | 'out-ballroom', shape: Shape): Hotspot => ({ id, shape, timeless: true, on: { use: [{ then: [DOOR, { go: 'cloakroom' }] }] } });

type Part = Pick<Adventure, 'scenes' | 'items' | 'clues' | 'deductions' | 'goals' | 'chapters' | 'endings'> & Required<Pick<Adventure, 'duels'>> & { flags: Adventure['flags'] };

export const BALL: Part = {
  flags: {
    'porter-charmed': { max: 3 },
    poise: { max: 2 },
    'porter-asks': { max: 2 },
    'ball-open': { max: 1 },
    dark: { max: DARK_DOORS },
    'ball-lady': { max: 3 },
    'ball-consul': { max: 3 },
    'ball-done': { max: 1 }
  },
  items: [{ id: 'letter-windward' }, { id: 'letter-leeward' }],
  clues: [{ id: 'rooms-see' }, { id: 'windward-night' }, { id: 'leeward-night' }, { id: 'same-night' }],
  scenes: [
    {
      id: 'embassy-steps',
      region: 'embassy',
      timeless: true,
      map: false,
      onEnter: [{}],
      hotspots: [
        { id: 'porter-again', shape: S['embassy-steps']['porter-again'], on: { examine: [{ when: not({ flag: 'ball-open' }) }, {}] } },
        { id: 'new-shoes', shape: S['embassy-steps']['new-shoes'], on: { examine: [{}] } },
        { id: 'two-flags', shape: S['embassy-steps']['two-flags'], on: { examine: [{}] } },
        { id: 'embassy-door', shape: S['embassy-steps']['embassy-door'], on: { use: [{ when: not({ flag: 'ball-open' }) }, { then: [{ go: 'cloakroom' }] }] } }
      ]
    },
    {
      id: 'cloakroom',
      region: 'embassy',
      timeless: true,
      map: false,
      onEnter: [{ when: not(any({ visited: 'gallery' }, { visited: 'winter-garden' }, { visited: 'ballroom' })) }, { when: DARK }, {}],
      hotspots: [
        ...COVERS.map(hook),
        { id: 'cloakroom-boy', shape: S.cloakroom['cloakroom-boy'], on: { talk: [{}] } },
        { id: 'house-plan', shape: S.cloakroom['house-plan'], on: { examine: [{ then: [{ learn: 'rooms-see' }] }] } },
        wayIn('to-gallery', 'gallery', [{ when: not(wears('inspector')) }], ['consul'], [], ['inspector']),
        wayIn('to-garden', 'winter-garden', [], ['lady', 'consul'], ['lady'], COVERS),
        wayIn('to-ballroom', 'ballroom', [], ['lady', 'consul'], [], COVERS),
        { id: 'home-bed', shape: S.cloakroom['home-bed'], timeless: true, on: { use: [{ then: NEXT_EVENING }] } },
        {
          id: 'to-steps',
          shape: S.cloakroom['to-steps'],
          on: { use: [{ when: not({ knows: 'same-night' }) }, { when: not(wears('dancer')) }, { then: [...NEXT_EVENING, { set: 'ball-done', to: 1 }] }] }
        }
      ]
    },
    {
      id: 'gallery',
      region: 'embassy',
      timeless: true,
      map: false,
      hotspots: [
        { id: 'switchboard', shape: S.gallery.switchboard, timeless: true, on: { use: [{ when: DARK }, { then: [{ set: 'dark', to: DARK_DOORS }] }] } },
        { id: 'balustrade', shape: S.gallery.balustrade, on: { examine: [{ when: DARK }, {}] } },
        wayOut('out-gallery', S.gallery['out-gallery'])
      ]
    },
    {
      id: 'winter-garden',
      region: 'embassy',
      timeless: true,
      map: false,
      hotspots: [
        {
          id: 'garden-lady',
          shape: S['winter-garden']['garden-lady'],
          timeless: true,
          on: { talk: [{ when: got('letter-windward') }, { when: not(DARK) }, { when: not(wears('tuner')) }, { then: [{ give: 'letter-windward' }, { learn: 'windward-night' }] }] }
        },
        { id: 'glass-wall', shape: S['winter-garden']['glass-wall'], on: { examine: [{ when: DARK }, {}] } },
        { id: 'palm-tree', shape: S['winter-garden']['palm-tree'], on: { examine: [{}] } },
        wayOut('out-garden', S['winter-garden']['out-garden'])
      ]
    },
    {
      id: 'ballroom',
      region: 'embassy',
      timeless: true,
      map: false,
      hotspots: [
        {
          id: 'ball-consul',
          shape: S.ballroom['ball-consul'],
          timeless: true,
          on: { talk: [{ when: got('letter-leeward') }, { when: not(DARK) }, { then: [{ give: 'letter-leeward' }, { learn: 'leeward-night' }] }] }
        },
        { id: 'bandmaster', shape: S.ballroom.bandmaster, on: { talk: [{ when: DARK }, {}] } },
        { id: 'ball-piano', shape: S.ballroom['ball-piano'], on: { examine: [{}] } },
        wayOut('out-ballroom', S.ballroom['out-ballroom'])
      ]
    }
  ],
  deductions: [{ clues: ['windward-night', 'leeward-night'], rules: [{ then: [{ learn: 'same-night' }] }] }],
  goals: [
    { id: 'charm-porter', active: { visited: 'embassy-steps' }, done: { visited: 'cloakroom' } },
    { id: 'make-dark', active: { visited: 'cloakroom' }, done: any(DARK, all(got('letter-windward'), got('letter-leeward'))) },
    { id: 'windward-answer', active: { visited: 'cloakroom' }, done: got('letter-windward') },
    { id: 'leeward-answer', active: { visited: 'cloakroom' }, done: got('letter-leeward') },
    { id: 'two-answers', active: all(got('letter-windward'), got('letter-leeward')), done: { knows: 'same-night' } },
    { id: 'leave-ball', active: { knows: 'same-night' }, done: { flag: 'ball-done' } }
  ],
  chapters: [{ id: 'embassy-ball', done: { flag: 'ball-done' } }],
  // Provisional: chapter 11 (the interrogation) goes on from here with a migration.
  endings: [{ id: 'ball-end', when: { flag: 'ball-done' } }],
  duels: [
    {
      id: 'porter-again',
      scene: 'embassy-steps',
      foe: 'porter-charmed',
      self: 'poise',
      step: 'porter-asks',
      talk: true,
      // A hand held out; a glance at his own shoes; a question. What helped last time does not help today.
      intents: [{ id: 'hand', hits: 1 }, { id: 'own-shoes', hits: 1 }, { id: 'question', hits: 1 }],
      moves: [
        { id: 'show-invitation', damage: 1, item: 'invitation', on: ['hand'], blocks: ['hand'] },
        { id: 'praise-shoes', damage: 1, on: ['own-shoes'], blocks: ['own-shoes'] },
        { id: 'name-nobody', damage: 1, on: ['question'], blocks: ['question'] },
        { id: 'lift-foot-again', damage: 0 }
      ],
      won: [{ set: 'ball-open', to: 1 }, { set: 'poise', to: 0 }]
    }
  ]
};
