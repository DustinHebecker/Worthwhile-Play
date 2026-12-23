import type { Adventure, Cond, Effect, Hotspot, Rule, Shape } from '@wp/adventure-engine';

/**
 * Adventure C, chapter 9 (`card-game`, docs/design/adventure-c.md § 4): bluffing with open rules. What counts is not your
 * card but what your opponent believes it is.
 *
 * King beats Knave, Knave beats Nobody, Nobody beats King. If you keep a straight face, she plays the King. If you
 * sigh, she remembers which card you laid the last time you sighed, takes it for your card and plays the one that beats
 * it. Only when the same sigh has meant the same card twice does she put the invitation on the table. So the way to win
 * is to tell the truth twice, and then not.
 */

export const CARDS = ['king', 'knave', 'nobody'] as const;
export type Card = (typeof CARDS)[number];
/** The card that beats a card. */
export const BEATEN_BY: Readonly<Record<Card, Card>> = { king: 'nobody', knave: 'king', nobody: 'knave' };

export const CARD_SHAPES = {
  'ferry-deck': {
    'ball-poster': { x: 300, y: 210, w: 200, h: 280 },
    sailor: { x: 610, y: 320, w: 200, h: 420 },
    'saloon-door': { x: 900, y: 240, w: 210, h: 510 },
    gangway: { x: 1260, y: 420, w: 310, h: 380 }
  },
  'ferry-saloon': {
    widow: { x: 680, y: 170, w: 240, h: 300 },
    barman: { x: 210, y: 240, w: 210, h: 380 },
    face: { x: 1160, y: 560, w: 220, h: 230 },
    'card-king': { x: 470, y: 610, w: 190, h: 230 },
    'card-knave': { x: 690, y: 640, w: 190, h: 230 },
    'card-nobody': { x: 910, y: 610, w: 190, h: 230 },
    'to-deck': { x: 1385, y: 220, w: 190, h: 320 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = CARD_SHAPES;
const got = (item: string): Cond => ({ any: [{ has: item }, { used: item }] });
const PLAYING: Cond = { not: got('invitation') };
const all = (...cs: Cond[]): Cond => ({ all: cs });
const not = (c: Cond): Cond => ({ not: c });
const means = (c: Card): Cond => ({ flag: 'sigh-means', eq: CARDS.indexOf(c) + 1 });
const SURE: Cond = { flag: 'sigh-sure' };
const SIGH: Cond = { flag: 'sighing' };

/** What laying a card does. She expects `means`; `c` beats her answer, meets the same card, or is beaten by it. */
const lay = (c: Card): readonly Rule[] => {
  const believes = (sure: 0 | 1): Effect[] => [{ set: 'sigh-means', to: CARDS.indexOf(c) + 1 }, { set: 'sigh-sure', to: sure }];
  /** The belief under which your card beats her answer. */
  const beats = CARDS.find((m) => BEATEN_BY[BEATEN_BY[m]] === c) as Card;
  return [
    { when: not(SIGH) },
    { when: all(SURE, means(c)) },
    { when: all(SURE, means(beats)), then: [{ set: 'sighing', to: 0 }, { set: 'sigh-means', to: 0 }, { set: 'sigh-sure', to: 0 }, { give: 'invitation' }, { give: 'opera-cloak' }] },
    { when: SURE, then: believes(0) },
    { when: means(c), then: believes(1) },
    { when: { flag: 'sigh-means', eq: 0 }, then: believes(0) },
    { when: means(beats), then: believes(0) },
    { then: believes(0) }
  ];
};
const card = (c: Card): Hotspot => ({ id: `card-${c}`, shape: S['ferry-saloon'][`card-${c}`], visible: PLAYING, timeless: true, on: { use: lay(c) } });

type Part = Pick<Adventure, 'scenes' | 'items' | 'clues' | 'goals' | 'chapters'> & { flags: Adventure['flags'] };

export const CARD_GAME: Part = {
  flags: {
    /** Your face when the card is laid: straight, or with a sigh. */
    sighing: { max: 1 },
    /** Which card she takes a sigh for (0: she has not seen one yet; else index in `CARDS` + 1). */
    'sigh-means': { max: 3 },
    /** The same sigh has meant the same card twice: she is sure, and puts the invitation on the table. */
    'sigh-sure': { max: 1 },
    'ball-cover': { max: 3 },
    'cards-done': { max: 1 }
  },
  items: [{ id: 'invitation' }, { id: 'opera-cloak' }],
  clues: [{ id: 'widow-card' }, { id: 'card-rules' }, { id: 'widow-habit' }],
  scenes: [
    {
      id: 'ferry-deck',
      region: 'ferry',
      timeless: true,
      map: false,
      onEnter: [{ when: not({ visited: 'ferry-saloon' }) }, {}],
      hotspots: [
        { id: 'ball-poster', shape: S['ferry-deck']['ball-poster'], on: { examine: [{}] } },
        { id: 'sailor', shape: S['ferry-deck'].sailor, on: { talk: [{ when: PLAYING, then: [{ learn: 'widow-card' }] }, {}] } },
        { id: 'saloon-door', shape: S['ferry-deck']['saloon-door'], on: { use: [{ then: [{ go: 'ferry-saloon' }] }] } },
        { id: 'gangway', shape: S['ferry-deck'].gangway, on: { use: [{ when: PLAYING }, { then: [{ set: 'cards-done', to: 1 }, { set: 'ball-cover', to: 1 }, { go: 'embassy-steps' }] }] } }
      ]
    },
    {
      id: 'ferry-saloon',
      region: 'ferry',
      whole: true,
      timeless: true,
      map: false,
      onEnter: [{ when: PLAYING }, {}],
      hotspots: [
        {
          id: 'widow',
          shape: S['ferry-saloon'].widow,
          on: {
            // What she believes about a sigh: nothing yet; this card, she thinks; this card, she is sure.
            examine: [{ when: not(PLAYING) }, { when: { flag: 'sigh-means', eq: 0 } }, ...CARDS.map((c) => ({ when: all(means(c), SURE) })), ...CARDS.map((c) => ({ when: means(c) }))],
            talk: [{ when: PLAYING, then: [{ learn: 'card-rules' }] }, {}]
          }
        },
        { id: 'barman', shape: S['ferry-saloon'].barman, on: { talk: [{ when: PLAYING, then: [{ learn: 'widow-habit' }] }, {}] } },
        { id: 'face', shape: S['ferry-saloon'].face, visible: PLAYING, timeless: true, on: { use: [{ when: SIGH, then: [{ set: 'sighing', to: 0 }] }, { then: [{ set: 'sighing', to: 1 }] }] } },
        ...CARDS.map(card),
        { id: 'to-deck', shape: S['ferry-saloon']['to-deck'], on: { use: [{ then: [{ go: 'ferry-deck' }] }] } }
      ]
    }
  ],
  goals: [
    { id: 'find-invitation', active: { visited: 'ferry-deck' }, done: { any: [{ knows: 'widow-card' }, got('invitation')] } },
    { id: 'win-invitation', active: { any: [{ knows: 'widow-card' }, { visited: 'ferry-saloon' }] }, done: got('invitation') },
    { id: 'go-ashore', active: got('invitation'), done: { flag: 'cards-done' } }
  ],
  chapters: [{ id: 'card-game', done: { flag: 'cards-done' } }]
};
