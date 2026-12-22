import type { Adventure, Cond, Hotspot, Rule, Shape } from '@wp/adventure-engine';

/**
 * Adventure C, prologue and chapter 1 (docs/design/adventure-c.md § 4): the Office for Undeliverable Letters.
 *
 * - Prologue (`dead-letters`): three letters without an address go into three pigeonholes by what is on the envelope and
 *   what the postmen have written about their rounds. Then the messenger brings a fourth, for an agent called Nobody.
 * - Chapter 1 (`file`): sixteen years of expenses. **Deductions**: a night train on a Wednesday + the timetable ⇒ that
 *   train never ran; a dinner in one capital + a hat at the opera of the other, the same evening ⇒ nobody can be in two
 *   places; both ⇒ there is no such agent (`nobody-invented`). The director adds why, and what has come in the post.
 *
 * Planted for later (never needed here): the registrar's round hand on labels and reports, the founder's bicycle.
 */

export const OFFICE_SHAPES = {
  'sorting-room': {
    'letter-door': { x: 560, y: 560, w: 130, h: 110 },
    'letter-light': { x: 720, y: 570, w: 130, h: 110 },
    'letter-dog': { x: 880, y: 560, w: 130, h: 110 },
    rounds: { x: 90, y: 180, w: 260, h: 230 },
    'hole-harbour': { x: 460, y: 170, w: 190, h: 170 },
    'hole-hill': { x: 680, y: 170, w: 190, h: 170 },
    'hole-station': { x: 900, y: 170, w: 190, h: 170 },
    cat: { x: 380, y: 640, w: 150, h: 130 },
    messenger: { x: 1130, y: 330, w: 190, h: 430 },
    hatch: { x: 1370, y: 230, w: 200, h: 270 }
  },
  registry: {
    registrar: { x: 1010, y: 280, w: 210, h: 330 },
    file: { x: 560, y: 470, w: 230, h: 150 },
    'slip-train': { x: 250, y: 650, w: 140, h: 120 },
    'slip-dinner': { x: 420, y: 660, w: 140, h: 120 },
    'slip-opera': { x: 590, y: 660, w: 140, h: 120 },
    'slip-gloves': { x: 760, y: 650, w: 140, h: 120 },
    timetable: { x: 80, y: 180, w: 210, h: 280 },
    labels: { x: 340, y: 130, w: 560, h: 230 },
    stair: { x: 1330, y: 240, w: 240, h: 540 }
  },
  'director-room': {
    director: { x: 640, y: 300, w: 230, h: 360 },
    map: { x: 90, y: 150, w: 400, h: 300 },
    portrait: { x: 980, y: 150, w: 190, h: 240 },
    door: { x: 1310, y: 210, w: 240, h: 570 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = OFFICE_SHAPES;
const got = (item: string): Cond => ({ any: [{ has: item }, { used: item }] });
const all = (...cs: Cond[]): Cond => ({ all: cs });

/** Which pigeonhole each letter belongs in, by its envelope and the postmen's notes. */
export const LETTERS = { 'letter-door': 'hole-station', 'letter-light': 'hole-harbour', 'letter-dog': 'hole-hill' } as const;
type Letter = keyof typeof LETTERS;
const IDS = Object.keys(LETTERS) as Letter[];
const letter = (id: Letter): Hotspot => ({ id, shape: S['sorting-room'][id], visible: { not: got(id) }, on: { examine: [{}], take: [{ then: [{ give: id }] }] } });
const hole = (id: (typeof LETTERS)[Letter]): Hotspot => ({
  id,
  shape: S['sorting-room'][id],
  timeless: true,
  items: Object.fromEntries(IDS.map((l): [string, Rule[]] => [l, LETTERS[l] === id ? [{ then: [{ take: l }] }] : [{}]]))
});
export const SORTED: Cond = all(...IDS.map((l) => ({ used: l })));

type Part = Pick<Adventure, 'scenes' | 'items' | 'clues' | 'deductions' | 'dialogues' | 'goals' | 'chapters'> & { flags: Adventure['flags'] };

export const OFFICE: Part = {
  flags: {
    'file-asked': { max: 1 },
    accepted: { max: 1 },
    'file-closed': { max: 1 }
  },
  items: [...IDS.map((id) => ({ id })), { id: 'letter-nobody' }],
  clues: [
    { id: 'rounds' },
    { id: 'train-slip' },
    { id: 'train-days' },
    { id: 'dinner-slip' },
    { id: 'opera-slip' },
    { id: 'no-such-train' },
    { id: 'two-places' },
    { id: 'nobody-invented' },
    { id: 'forged-offer' }
  ],
  scenes: [
    // ── Prologue: the sorting room ──────────────────────────────────────────────────────────────────
    {
      id: 'sorting-room',
      region: 'office',
      timeless: true,
      onEnter: [{}],
      hotspots: [
        letter('letter-door'),
        letter('letter-light'),
        letter('letter-dog'),
        { id: 'rounds', shape: S['sorting-room'].rounds, on: { examine: [{ then: [{ learn: 'rounds' }] }] } },
        hole('hole-harbour'),
        hole('hole-hill'),
        hole('hole-station'),
        { id: 'cat', shape: S['sorting-room'].cat, on: { examine: [{}] } },
        { id: 'messenger', shape: S['sorting-room'].messenger, timeless: true, on: { talk: [{ when: { not: SORTED } }, { when: { not: got('letter-nobody') }, then: [{ give: 'letter-nobody' }] }, {}] } },
        { id: 'hatch', shape: S['sorting-room'].hatch, on: { use: [{}] }, items: { 'letter-nobody': [{ then: [{ set: 'file-asked', to: 1 }, { go: 'registry' }] }] } }
      ]
    },
    // ── Chapter 1: the file ─────────────────────────────────────────────────────────────────────────
    {
      id: 'registry',
      region: 'file',
      timeless: true,
      onEnter: [{ when: { not: { visited: 'director-room' } } }, {}],
      hotspots: [
        { id: 'registrar', shape: S.registry.registrar, on: { talk: [{ then: [{ dialogue: 'registrar' }] }] } },
        { id: 'file', shape: S.registry.file, on: { examine: [{}] } },
        { id: 'slip-train', shape: S.registry['slip-train'], on: { examine: [{ then: [{ learn: 'train-slip' }] }] } },
        { id: 'slip-dinner', shape: S.registry['slip-dinner'], on: { examine: [{ then: [{ learn: 'dinner-slip' }] }] } },
        { id: 'slip-opera', shape: S.registry['slip-opera'], on: { examine: [{ then: [{ learn: 'opera-slip' }] }] } },
        { id: 'slip-gloves', shape: S.registry['slip-gloves'], on: { examine: [{}] } },
        { id: 'timetable', shape: S.registry.timetable, on: { examine: [{ then: [{ learn: 'train-days' }] }] } },
        { id: 'labels', shape: S.registry.labels, on: { examine: [{}] } },
        { id: 'stair', shape: S.registry.stair, on: { use: [{ when: { knows: 'nobody-invented' }, then: [{ go: 'director-room' }] }, {}] } }
      ]
    },
    {
      id: 'director-room',
      region: 'file',
      timeless: true,
      onEnter: [{}],
      hotspots: [
        { id: 'director', shape: S['director-room'].director, on: { talk: [{ when: { not: { flag: 'accepted' } }, then: [{ dialogue: 'director' }] }, {}] } },
        { id: 'map', shape: S['director-room'].map, on: { examine: [{}] } },
        { id: 'portrait', shape: S['director-room'].portrait, on: { examine: [{}] } },
        { id: 'door', shape: S['director-room'].door, on: { use: [{ when: { flag: 'accepted' }, then: [{ set: 'file-closed', to: 1 }, { go: 'stamp-room' }] }, {}] } }
      ]
    }
  ],
  deductions: [
    { clues: ['train-slip', 'train-days'], rules: [{ then: [{ learn: 'no-such-train' }] }] },
    { clues: ['dinner-slip', 'opera-slip'], rules: [{ then: [{ learn: 'two-places' }] }] },
    { clues: ['no-such-train', 'two-places'], rules: [{ then: [{ learn: 'nobody-invented' }] }] }
  ],
  dialogues: [
    {
      id: 'registrar',
      nodes: [
        {
          id: 'hello',
          options: [
            { id: 'who', next: 'who' },
            { id: 'slips', next: 'slips' },
            { id: 'invented', when: { knows: 'nobody-invented' }, next: 'invented' },
            { id: 'bye', next: null }
          ]
        },
        { id: 'who', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'slips', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] },
        { id: 'invented', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
      ]
    },
    {
      id: 'director',
      nodes: [
        { id: 'hello', options: [{ id: 'invented', next: 'why' }, { id: 'later', next: null }] },
        { id: 'why', options: [{ id: 'peace', next: 'peace' }, { id: 'letter', next: 'letter', then: [{ take: 'letter-nobody' }, { learn: 'forged-offer' }] }] },
        { id: 'peace', options: [{ id: 'letter', next: 'letter', then: [{ take: 'letter-nobody' }, { learn: 'forged-offer' }] }] },
        { id: 'letter', options: [{ id: 'who', next: 'who' }] },
        { id: 'who', options: [{ id: 'me', next: 'me' }] },
        { id: 'me', options: [{ id: 'accept', next: null, then: [{ set: 'accepted', to: 1 }] }] }
      ]
    }
  ],
  goals: [
    { id: 'sort-letters', active: { visited: 'sorting-room' }, done: SORTED },
    { id: 'fourth-letter', active: SORTED, done: got('letter-nobody') },
    { id: 'ask-registry', active: got('letter-nobody'), done: { flag: 'file-asked' } },
    { id: 'check-file', active: { visited: 'registry' }, done: { knows: 'nobody-invented' } },
    { id: 'tell-director', active: { knows: 'nobody-invented' }, done: { flag: 'accepted' } },
    { id: 'leave-office', active: { flag: 'accepted' }, done: { flag: 'file-closed' } }
  ],
  chapters: [
    { id: 'dead-letters', done: { flag: 'file-asked' } },
    { id: 'file', done: { flag: 'file-closed' } }
  ]
};
