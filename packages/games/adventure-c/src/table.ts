import type { Adventure, Cond, Effect, Hotspot, Rule, Shape } from '@wp/adventure-engine';

/**
 * Adventure C, chapter 13 (`table`, docs/design/adventure-c.md § 4): both delegations, one true letter, and the choice.
 *
 * One rule, told before the first paper is laid: nobody at this table may ever know more than the other. You lay papers
 * face down at two places and in the middle, and ring; then all of them are turned over at once. Three rounds: each side
 * gets what the *other* one has promised; the one love letter goes to the middle, where both have to bend over it; the
 * light book is torn again along its old tear, and each side gets a half that is useless without the other. A wrong
 * round costs a cup of coffee.
 *
 * Then both ask who Nobody is, and there are two answers.
 */

export const PAPERS_ON_TABLE = ['empty', 'windward', 'leeward', 'love'] as const;
export const HALVES = ['empty', 'signals', 'places'] as const;
export const SIDES = ['lady', 'consul'] as const;
type Side = (typeof SIDES)[number];

export const TABLE_SHAPES = {
  'last-evening': {
    'last-lady': { x: 120, y: 330, w: 190, h: 430 },
    'last-director': { x: 370, y: 380, w: 190, h: 370 },
    'ships-window': { x: 620, y: 90, w: 360, h: 210 },
    'last-band': { x: 620, y: 330, w: 210, h: 400 },
    'last-porter': { x: 880, y: 320, w: 200, h: 440 },
    'last-consul': { x: 1290, y: 330, w: 190, h: 430 }
  },
  'round-table': {
    'table-lady': { x: 210, y: 220, w: 210, h: 330 },
    'table-consul': { x: 1180, y: 220, w: 210, h: 330 },
    'dark-water': { x: 620, y: 80, w: 360, h: 230 },
    'table-bell': { x: 705, y: 390, w: 190, h: 190 },
    'place-lady': { x: 370, y: 585, w: 240, h: 190 },
    'place-middle': { x: 690, y: 585, w: 220, h: 190 },
    'place-consul': { x: 990, y: 585, w: 240, h: 190 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = TABLE_SHAPES;
const all = (...cs: Cond[]): Cond => ({ all: cs });
const any = (...cs: Cond[]): Cond => ({ any: cs });
const not = (c: Cond): Cond => ({ not: c });
const eq = (flag: string, n: number): Cond => ({ flag, eq: n });
const round = (n: number): Cond => eq('table-round', n);
const DEALING: Cond = { flag: 'table-round', lte: 2 };
/** Rounds 1 and 2 deal in letters, round 3 in the two halves of the light book. */
const LETTERS_OUT: Cond = { flag: 'table-round', lte: 1 };
const lies = (p: Side, n: number): Cond => eq(`lay-${p}`, n);
const paper = (p: Side, what: (typeof PAPERS_ON_TABLE)[number]): Cond => lies(p, PAPERS_ON_TABLE.indexOf(what));
const MIDDLE: Cond = { flag: 'lay-middle' };
const CLEAR: readonly Effect[] = [{ set: 'lay-lady', to: 0 }, { set: 'lay-consul', to: 0 }, { set: 'lay-middle', to: 0 }];
const BOTH_WAIT: Cond = all({ knows: 'lady-second' }, { knows: 'consul-second' });

const place = (p: Side): Hotspot => ({
  id: `place-${p}`,
  shape: S['round-table'][`place-${p}`],
  visible: DEALING,
  timeless: true,
  on: {
    examine: [...PAPERS_ON_TABLE.map((_, n) => ({ when: all(LETTERS_OUT, lies(p, n)) })), ...HALVES.slice(1).map((_, n) => ({ when: lies(p, n + 1) })), {}],
    use: [
      ...PAPERS_ON_TABLE.map((_, n): Rule => ({ when: all(LETTERS_OUT, lies(p, n)), then: [{ set: `lay-${p}`, to: (n + 1) % PAPERS_ON_TABLE.length }] })),
      ...HALVES.map((_, n): Rule => ({ when: lies(p, n), then: [{ set: `lay-${p}`, to: (n + 1) % HALVES.length }] }))
    ]
  }
});
const talkTo = (p: Side): Hotspot => ({
  id: `table-${p}`,
  shape: S['round-table'][`table-${p}`],
  timeless: true,
  on: { talk: [{ when: round(0) }, { when: round(1) }, { when: round(2) }, { then: [{ dialogue: 'last-question' }] }] }
});

type Part = Pick<Adventure, 'scenes' | 'clues' | 'dialogues' | 'goals' | 'chapters' | 'endings'> & { flags: Adventure['flags'] };

export const TABLE: Part = {
  flags: {
    'both-in': { max: 1 },
    /** Rounds dealt: the answers, the love letter, the halves of the light book. */
    'table-round': { max: 3 },
    'lay-lady': { max: PAPERS_ON_TABLE.length - 1 },
    'lay-consul': { max: PAPERS_ON_TABLE.length - 1 },
    'lay-middle': { max: 1 },
    /** 1: there is no Nobody. 2: Nobody stays. */
    'last-word': { max: 2 }
  },
  clues: [{ id: 'lady-second' }, { id: 'consul-second' }, { id: 'table-rule' }],
  scenes: [
    {
      id: 'last-evening',
      region: 'last-night',
      whole: true,
      timeless: true,
      map: false,
      onEnter: [{}],
      hotspots: [
        { id: 'last-lady', shape: S['last-evening']['last-lady'], on: { talk: [{ then: [{ learn: 'lady-second' }] }] } },
        { id: 'last-director', shape: S['last-evening']['last-director'], on: { talk: [{}] } },
        { id: 'ships-window', shape: S['last-evening']['ships-window'], on: { examine: [{}] } },
        { id: 'last-band', shape: S['last-evening']['last-band'], on: { talk: [{ when: not(BOTH_WAIT) }, { then: [{ set: 'both-in', to: 1 }, { learn: 'table-rule' }, { go: 'round-table' }] }] } },
        { id: 'last-porter', shape: S['last-evening']['last-porter'], on: { talk: [{}] } },
        { id: 'last-consul', shape: S['last-evening']['last-consul'], on: { talk: [{ then: [{ learn: 'consul-second' }] }] } }
      ]
    },
    {
      id: 'round-table',
      region: 'last-night',
      whole: true,
      timeless: true,
      map: false,
      onEnter: [{}],
      hotspots: [
        talkTo('lady'),
        talkTo('consul'),
        { id: 'dark-water', shape: S['round-table']['dark-water'], timeless: true, on: { examine: [{ when: DEALING }, {}] } },
        place('lady'),
        {
          id: 'place-middle',
          shape: S['round-table']['place-middle'],
          visible: DEALING,
          timeless: true,
          on: {
            examine: [{ when: not(MIDDLE) }, { when: LETTERS_OUT }, {}],
            use: [
              { when: MIDDLE, then: [{ set: 'lay-middle', to: 0 }] },
              { when: LETTERS_OUT, then: [{ set: 'lay-middle', to: 1 }] },
              { then: [{ set: 'lay-middle', to: 1 }] }
            ]
          }
        },
        place('consul'),
        {
          id: 'table-bell',
          shape: S['round-table']['table-bell'],
          visible: DEALING,
          timeless: true,
          on: {
            use: [
              { when: all(not(MIDDLE), lies('lady', 0), lies('consul', 0)) },
              // Round 1: what the other side has promised, to both at once.
              { when: all(round(0), not(MIDDLE), paper('lady', 'leeward'), paper('consul', 'windward')), then: [...CLEAR, { set: 'table-round', to: 1 }] },
              { when: all(round(0), not(MIDDLE), paper('lady', 'windward'), paper('consul', 'leeward')), then: CLEAR },
              { when: all(LETTERS_OUT, any(...[1, 2, 3].map((n) => all(lies('lady', n), lies('consul', n))))), then: CLEAR },
              { when: all(round(0), MIDDLE), then: CLEAR },
              { when: all(round(0), any(lies('lady', 0), lies('consul', 0))), then: CLEAR },
              { when: round(0), then: CLEAR },
              // Round 2: one letter for both.
              { when: all(round(1), MIDDLE, lies('lady', 0), lies('consul', 0)), then: [...CLEAR, { set: 'table-round', to: 2 }] },
              { when: all(round(1), any(paper('lady', 'love'), paper('consul', 'love'))), then: CLEAR },
              { when: round(1), then: CLEAR },
              // Round 3: a half each.
              { when: all(not(MIDDLE), any(all(lies('lady', 1), lies('consul', 2)), all(lies('lady', 2), lies('consul', 1)))), then: [...CLEAR, { set: 'table-round', to: 3 }] },
              { when: MIDDLE, then: CLEAR },
              { then: CLEAR }
            ]
          }
        }
      ]
    }
  ],
  dialogues: [
    {
      id: 'last-question',
      nodes: [
        { id: 'hello', options: [{ id: 'retire', next: 'retire' }, { id: 'stay', next: 'stay' }, { id: 'think', next: null }] },
        { id: 'retire', options: [{ id: 'yes', next: null, then: [{ set: 'last-word', to: 1 }] }, { id: 'back', next: 'hello' }] },
        { id: 'stay', options: [{ id: 'yes', next: null, then: [{ set: 'last-word', to: 2 }] }, { id: 'back', next: 'hello' }] }
      ]
    }
  ],
  goals: [
    { id: 'who-first', active: { visited: 'last-evening' }, done: { flag: 'both-in' } },
    { id: 'open-answers', active: { visited: 'round-table' }, done: { flag: 'table-round', gte: 1 } },
    { id: 'one-letter', active: { flag: 'table-round', gte: 1 }, done: { flag: 'table-round', gte: 2 } },
    { id: 'call-back', active: { flag: 'table-round', gte: 2 }, done: { flag: 'table-round', gte: 3 } },
    { id: 'last-word', active: { flag: 'table-round', gte: 3 }, done: { flag: 'last-word' } }
  ],
  chapters: [{ id: 'table', done: { flag: 'last-word' } }],
  endings: [
    { id: 'nobody-retires', when: eq('last-word', 1) },
    { id: 'nobody-stays', when: eq('last-word', 2) }
  ]
};
