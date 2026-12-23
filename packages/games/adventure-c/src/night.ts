import type { Adventure, Cond, Effect, Shape } from '@wp/adventure-engine';

/**
 * Adventure C, chapter 12 (`night-office`, docs/design/adventure-c.md § 2.3, § 4): the office at night. The forger is one of
 * us, and the proof lies among the undeliverable letters, where nobody ever looks: under the cat.
 *
 * The **grille**: a card with windows, laid over a letter, leaves five words standing. Three letters, four ways to lay the
 * card; only one of the twelve gives the offer both shores have accepted, word for word. The card is cut from an old
 * form, so the anchor on it belongs upright. Not one word was ever invented: the registrar took all of them out of letters
 * that never arrived, and the offer that is about to start a war was a love letter.
 *
 * Then a duel of words with the registrar (P1): three excuses, each with its own proof, and one silence that must not be
 * interrupted. And one more hand to compare: the love letter and the first page of Nobody's file.
 */

export const SHEETS = ['soup', 'aunt', 'love'] as const;
/** Where the anchor on the card points, in turning order. The old forms carry it upright. */
export const TURNS = ['down', 'stove', 'up', 'steps'] as const;
export const SOLUTION = { sheet: 'love', turn: 'up' } as const;

export const NIGHT_SHAPES = {
  'night-room': {
    'night-stove': { x: 80, y: 430, w: 190, h: 320 },
    'night-messenger': { x: 285, y: 330, w: 190, h: 430 },
    'night-cat': { x: 485, y: 555, w: 190, h: 190 },
    'night-pile': { x: 485, y: 555, w: 190, h: 190 },
    'night-table': { x: 875, y: 555, w: 210, h: 215 },
    'letter-sheet': { x: 680, y: 585, w: 190, h: 190 },
    windows: { x: 875, y: 555, w: 210, h: 215 },
    'grille-card': { x: 1090, y: 585, w: 190, h: 190 },
    'night-hatch': { x: 1120, y: 170, w: 210, h: 270 },
    'night-steps': { x: 1370, y: 200, w: 200, h: 570 }
  },
  'night-registry': {
    'key-hooks': { x: 105, y: 165, w: 190, h: 225 },
    'night-drawers': { x: 340, y: 130, w: 560, h: 230 },
    'ministry-letter': { x: 175, y: 520, w: 195, h: 190 },
    'label-card': { x: 405, y: 520, w: 190, h: 190 },
    typewriter: { x: 640, y: 510, w: 230, h: 200 },
    'first-page': { x: 915, y: 520, w: 200, h: 190 },
    'empty-chair': { x: 1120, y: 400, w: 200, h: 350 },
    'to-sorting': { x: 1360, y: 220, w: 210, h: 550 }
  },
  'lamp-registry': {
    'lamp-registrar': { x: 660, y: 240, w: 220, h: 330 },
    'lamp-tea': { x: 405, y: 520, w: 190, h: 190 },
    'lamp-page': { x: 915, y: 520, w: 200, h: 190 },
    'lamp-back': { x: 1360, y: 220, w: 210, h: 550 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = NIGHT_SHAPES;
const got = (item: string): Cond => ({ any: [{ has: item }, { used: item }] });
const all = (...cs: Cond[]): Cond => ({ all: cs });
const not = (c: Cond): Cond => ({ not: c });
const eq = (flag: string, n: number): Cond => ({ flag, eq: n });

const READ: Cond = { knows: 'borrowed-words' };
/** The card lies on the letters and still hides more than it shows. */
const LAID: Cond = all({ flag: 'grille-laid' }, not(READ));
const CAT_WARM: readonly Effect[] = [{ set: 'cat-moved', to: 1 }];
const isRight = (sheet: string, turn: string): boolean => sheet === SOLUTION.sheet && turn === SOLUTION.turn;

type Part = Pick<Adventure, 'scenes' | 'items' | 'clues' | 'deductions' | 'dialogues' | 'goals' | 'chapters'> & Required<Pick<Adventure, 'duels'>> & { flags: Adventure['flags'] };

export const NIGHT: Part = {
  flags: {
    'cat-moved': { max: 1 },
    'grille-laid': { max: 1 },
    'on-top': { max: SHEETS.length - 1 },
    'grille-turn': { max: TURNS.length - 1 },
    'registrar-owns': { max: 3 },
    calm: { max: 2 },
    'registrar-says': { max: 3 },
    'owned-up': { max: 1 },
    'founder-told': { max: 1 },
    'night-done': { max: 1 }
  },
  items: [{ id: 'grille' }, { id: 'love-letter' }],
  clues: [{ id: 'closing-down' }, { id: 'first-page' }, { id: 'borrowed-words' }, { id: 'steep-hand' }, { id: 'registrar-wrote' }, { id: 'registrar-reason' }, { id: 'founder-hand' }, { id: 'common-enemy' }],
  scenes: [
    {
      id: 'night-room',
      region: 'office-night',
      whole: true,
      timeless: true,
      map: false,
      onEnter: [{ when: not({ any: [{ visited: 'night-registry' }, { visited: 'lamp-registry' }] }) }, { when: { knows: 'registrar-reason' } }, {}],
      hotspots: [
        { id: 'night-stove', shape: S['night-room']['night-stove'], on: { examine: [{ when: not({ flag: 'cat-moved' }) }, {}] }, items: { bathrobe: [{ when: not({ flag: 'cat-moved' }), then: CAT_WARM }, {}] } },
        {
          id: 'night-messenger',
          shape: S['night-room']['night-messenger'],
          visible: { knows: 'registrar-reason' },
          on: { talk: [{ when: not({ knows: 'founder-hand' }) }, { when: not({ flag: 'founder-told' }), then: [{ dialogue: 'founder' }] }, {}] }
        },
        { id: 'night-cat', shape: S['night-room']['night-cat'], visible: not({ flag: 'cat-moved' }), on: { examine: [{}], use: [{}] }, items: { bathrobe: [{ then: CAT_WARM }] } },
        { id: 'night-pile', shape: S['night-room']['night-pile'], visible: { flag: 'cat-moved' }, on: { examine: [{}] } },
        {
          id: 'night-table',
          shape: S['night-room']['night-table'],
          visible: { any: [not({ flag: 'grille-laid' }), READ] },
          on: { examine: [{ when: READ }, { when: { flag: 'cat-moved' } }, {}] },
          items: { grille: [{ when: not({ flag: 'cat-moved' }) }, { then: [{ take: 'grille' }, { set: 'grille-laid', to: 1 }] }] }
        },
        {
          id: 'letter-sheet',
          shape: S['night-room']['letter-sheet'],
          visible: LAID,
          timeless: true,
          on: { examine: SHEETS.map((_, n) => ({ when: eq('on-top', n) })), use: SHEETS.map((_, n) => ({ when: eq('on-top', n), then: [{ set: 'on-top', to: (n + 1) % SHEETS.length }] })) }
        },
        {
          id: 'windows',
          shape: S['night-room'].windows,
          visible: LAID,
          timeless: true,
          // What stands in the five windows: three letters, four ways to lay the card.
          on: {
            examine: SHEETS.flatMap((sheet, a) =>
              TURNS.map((turn, b) => ({
                when: all(eq('on-top', a), eq('grille-turn', b)),
                ...(isRight(sheet, turn) ? { then: [{ learn: 'borrowed-words' }, { learn: 'steep-hand' }, { give: 'love-letter' }, { set: 'on-top', to: 0 }, { set: 'grille-turn', to: 0 }] } : {})
              }))
            )
          }
        },
        {
          id: 'grille-card',
          shape: S['night-room']['grille-card'],
          visible: LAID,
          timeless: true,
          on: { examine: TURNS.map((_, n) => ({ when: eq('grille-turn', n) })), use: TURNS.map((_, n) => ({ when: eq('grille-turn', n), then: [{ set: 'grille-turn', to: (n + 1) % TURNS.length }] })) }
        },
        {
          id: 'night-hatch',
          shape: S['night-room']['night-hatch'],
          on: { use: [{ when: { knows: 'registrar-reason' } }, { when: { knows: 'registrar-wrote' }, then: [{ go: 'lamp-registry' }] }, { then: [{ go: 'night-registry' }] }] }
        },
        {
          id: 'night-steps',
          shape: S['night-room']['night-steps'],
          on: { use: [{ when: { flag: 'founder-told' }, then: [{ set: 'night-done', to: 1 }, { go: 'last-evening' }] }, { when: { knows: 'registrar-reason' } }, {}] }
        }
      ]
    },
    {
      id: 'night-registry',
      region: 'office-night',
      whole: true,
      timeless: true,
      map: false,
      onEnter: [{}],
      hotspots: [
        { id: 'key-hooks', shape: S['night-registry']['key-hooks'], on: { examine: [{}] } },
        { id: 'night-drawers', shape: S['night-registry']['night-drawers'], on: { examine: [{}] } },
        { id: 'ministry-letter', shape: S['night-registry']['ministry-letter'], on: { examine: [{ then: [{ learn: 'closing-down' }] }] } },
        { id: 'label-card', shape: S['night-registry']['label-card'], visible: not(got('grille')), on: { examine: [{}], take: [{ then: [{ give: 'grille' }] }] } },
        { id: 'typewriter', shape: S['night-registry'].typewriter, on: { examine: [{}] } },
        { id: 'first-page', shape: S['night-registry']['first-page'], on: { examine: [{ then: [{ learn: 'first-page' }] }] } },
        { id: 'empty-chair', shape: S['night-registry']['empty-chair'], on: { examine: [{}] } },
        { id: 'to-sorting', shape: S['night-registry']['to-sorting'], on: { use: [{ then: [{ go: 'night-room' }] }] } }
      ]
    },
    {
      id: 'lamp-registry',
      region: 'office-night',
      whole: true,
      timeless: true,
      map: false,
      onEnter: [{}],
      hotspots: [
        { id: 'lamp-registrar', shape: S['lamp-registry']['lamp-registrar'], timeless: true, on: { examine: [{ when: not({ flag: 'owned-up' }) }, {}], talk: [{ when: not({ flag: 'owned-up' }) }, { then: [{ dialogue: 'registrar-night' }] }] } },
        { id: 'lamp-tea', shape: S['lamp-registry']['lamp-tea'], on: { examine: [{}] } },
        { id: 'lamp-page', shape: S['lamp-registry']['lamp-page'], on: { examine: [{ then: [{ learn: 'first-page' }] }] } },
        { id: 'lamp-back', shape: S['lamp-registry']['lamp-back'], on: { use: [{ when: not({ knows: 'registrar-reason' }) }, { when: not({ knows: 'first-page' }) }, { then: [{ go: 'night-room' }] }] } }
      ]
    }
  ],
  deductions: [
    { clues: ['round-hand', 'borrowed-words'], rules: [{ then: [{ learn: 'registrar-wrote' }] }] },
    { clues: ['first-page', 'steep-hand'], rules: [{ then: [{ learn: 'founder-hand' }] }] }
  ],
  dialogues: [
    {
      id: 'registrar-night',
      nodes: [
        { id: 'hello', options: [{ id: 'why', next: 'why', then: [{ learn: 'registrar-reason' }] }, { id: 'words', next: 'words' }, { id: 'bye', next: null }] },
        { id: 'why', options: [{ id: 'answered', next: 'answered' }] },
        { id: 'answered', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'words', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
      ]
    },
    {
      id: 'founder',
      nodes: [
        { id: 'hello', options: [{ id: 'you', next: 'you' }, { id: 'bye', next: null }] },
        { id: 'you', options: [{ id: 'enemy', next: 'enemy', then: [{ learn: 'common-enemy' }] }] },
        { id: 'enemy', options: [{ id: 'letter', next: 'letter' }] },
        { id: 'letter', options: [{ id: 'now', next: 'now' }] },
        { id: 'now', options: [{ id: 'ride', next: null, then: [{ set: 'founder-told', to: 1 }] }] }
      ]
    }
  ],
  goals: [
    { id: 'move-cat', active: { visited: 'night-room' }, done: { flag: 'cat-moved' } },
    { id: 'find-tool', active: { visited: 'night-room' }, done: got('grille') },
    { id: 'read-windows', active: all(got('grille'), { flag: 'cat-moved' }), done: READ },
    { id: 'whose-hand', active: READ, done: { knows: 'registrar-wrote' } },
    { id: 'face-registrar', active: { knows: 'registrar-wrote' }, done: { flag: 'owned-up' } },
    { id: 'hear-registrar', active: { flag: 'owned-up' }, done: { knows: 'registrar-reason' } },
    { id: 'first-hand', active: { knows: 'registrar-reason' }, done: { knows: 'founder-hand' } },
    { id: 'hear-founder', active: all({ knows: 'registrar-reason' }, { knows: 'founder-hand' }), done: { flag: 'founder-told' } },
    { id: 'ride-out', active: { flag: 'founder-told' }, done: { flag: 'night-done' } }
  ],
  chapters: [{ id: 'night-office', done: { flag: 'night-done' } }],
  duels: [
    {
      id: 'lamp-letters',
      scene: 'lamp-registry',
      foe: 'registrar-owns',
      self: 'calm',
      step: 'registrar-says',
      talk: true,
      // Three excuses, each with its own proof; between them a silence that must be left alone.
      intents: [{ id: 'labels', hits: 1 }, { id: 'words', hits: 1 }, { id: 'silence', hits: 1, guard: true }, { id: 'paper', hits: 1 }],
      moves: [
        { id: 'say-label', damage: 1, on: ['labels'], blocks: ['labels'] },
        { id: 'lay-letter', damage: 1, item: 'love-letter', on: ['words'], blocks: ['words'] },
        { id: 'pour-tea', damage: 0, blocks: ['silence'] },
        { id: 'lay-answers', damage: 1, item: 'letter-windward', on: ['paper'], blocks: ['paper'] }
      ],
      won: [{ set: 'owned-up', to: 1 }, { set: 'calm', to: 0 }]
    }
  ]
};
