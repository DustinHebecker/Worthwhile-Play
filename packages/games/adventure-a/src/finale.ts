import type { Adventure, Cond, Dialogue, Effect, Hotspot, Rule, Shape } from '@wp/adventure-engine';

/**
 * Adventure A, second season, chapters 22–26 (docs/design/adventures.md § 10.5): from the older water to spring, the end of
 * the story. Merged into `ADVENTURE_A` by `structure.ts`.
 *
 * - Chapter 22 (`older-water`): the ledge along the singing lake. Wax kneaded from the candles stops the ears; then the
 *   Singer (fight in two phases, P1): first deaf, by watching the water; then with open ears, by telling it a story
 *   whenever it draws breath. It lets you pass, and the innkeeper's brother sends word.
 * - Chapter 23 (`sled`): evidence behind the toll house. **Deductions**: the nick in the seal press + the nick in the lead
 *   seal ⇒ the pipe is the guild's (`seal-match`); the order read from the blotter in a mirror + the same figures in a
 *   survey of another valley ⇒ this is how the guild does it everywhere (`guild-plan`). The first valley answers by
 *   letter, as the choice of season one left it.
 * - Chapter 24 (`moot`): the assessor makes four claims, each is answered with the one proof that fits (puzzle enemy with
 *   words instead of blows, P1). A wrong proof costs nothing.
 * - Chapter 25 (`thaw-night`): three helpers, three posts; what each can and cannot do is what they tell you. Then the
 *   **choice**: mend the dam and keep the water (`fate` 1), or let it go down the river, slowly (`fate` 2).
 * - Chapter 26 (`spring`): the valley as the choice left it, news of the first valley, and the reason carved where the
 *   next traveller will read it. Endings `kept-end` and `released-end`; neither is "bad".
 *
 * Every chapter is entered one way and its exit puts its chapter-local flags back to rest.
 */

export const FINALE_SHAPES = {
  'lake-shore': {
    water: { x: 560, y: 330, w: 640, h: 260 },
    niche: { x: 90, y: 230, w: 260, h: 230 },
    boots: { x: 400, y: 640, w: 200, h: 140 },
    ledge: { x: 1250, y: 380, w: 320, h: 400 }
  },
  'singer-rock': {
    singer: { x: 560, y: 130, w: 480, h: 520 },
    stair: { x: 1260, y: 160, w: 300, h: 520 }
  },
  'sled-yard': {
    'seal-press': { x: 760, y: 400, w: 200, h: 200 },
    'mail-sack': { x: 520, y: 470, w: 200, h: 180 },
    'back-door': { x: 90, y: 280, w: 240, h: 460 },
    lane: { x: 1280, y: 300, w: 280, h: 480 }
  },
  'back-room': {
    mirror: { x: 180, y: 220, w: 170, h: 220 },
    blotter: { x: 640, y: 540, w: 300, h: 140 },
    'blue-books': { x: 1010, y: 230, w: 270, h: 200 },
    out: { x: 1350, y: 220, w: 220, h: 560 }
  },
  'moot-hall': {
    assessor: { x: 960, y: 300, w: 220, h: 440 },
    'bell-keeper': { x: 330, y: 330, w: 220, h: 400 },
    benches: { x: 20, y: 300, w: 280, h: 460 },
    survey: { x: 650, y: 560, w: 240, h: 150 }
  },
  'night-square': {
    'snow-plan': { x: 640, y: 640, w: 330, h: 170 },
    smith: { x: 250, y: 370, w: 200, h: 400 },
    innkeeper: { x: 480, y: 350, w: 180, h: 280 },
    'bell-keeper': { x: 960, y: 350, w: 190, h: 280 },
    assessor: { x: 1180, y: 380, w: 180, h: 380 },
    lantern: { x: 1390, y: 380, w: 180, h: 340 }
  },
  'night-crown': {
    marit: { x: 640, y: 400, w: 220, h: 400 },
    lights: { x: 60, y: 520, w: 380, h: 240 },
    'winch-wheel': { x: 420, y: 330, w: 200, h: 330 },
    'gate-wheel': { x: 960, y: 330, w: 220, h: 330 },
    lake: { x: 1200, y: 480, w: 380, h: 240 }
  },
  'spring-square': {
    'bell-keeper': { x: 1190, y: 400, w: 180, h: 370 },
    innkeeper: { x: 190, y: 400, w: 190, h: 370 },
    smith: { x: 830, y: 420, w: 200, h: 370 },
    assessor: { x: 590, y: 430, w: 180, h: 340 },
    board: { x: 400, y: 380, w: 170, h: 230 },
    track: { x: 1400, y: 330, w: 180, h: 440 }
  },
  'spring-hut': {
    wall: { x: 120, y: 160, w: 380, h: 300 },
    collar: { x: 640, y: 520, w: 240, h: 140 },
    door: { x: 1320, y: 200, w: 230, h: 560 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = FINALE_SHAPES;
const got = (item: string): Cond => ({ any: [{ has: item }, { used: item }] });
const notTaken = (item: string): Cond => ({ not: got(item) });
const zero = (...flags: string[]): Effect[] => flags.map((f) => ({ set: f, to: 0 }));
const all = (...cs: Cond[]): Cond => ({ all: cs });
const any = (...cs: Cond[]): Cond => ({ any: cs });
const not = (c: Cond): Cond => ({ not: c });
const eq = (flag: string, n: number): Cond => ({ flag, eq: n });
/** The first valley as season one left it: the lake back over the town. */
const LAKE_CLOSED: Cond = eq('choice', 1);
/** The older water kept behind the mended dam. */
const KEPT: Cond = eq('fate', 1);

// ── Chapter 24: four claims, four proofs ───────────────────────────────────────────────────────────

/** In the order in which the assessor makes his claims: the proof that answers each. */
export const PROOFS = ['dam-moving', 'lead-seal', 'guild-plan', 'valley-letter'] as const;
const CLAIMS = PROOFS.length;
/** The right proof in its turn; else it is true, but no answer to what he has just said. */
const answer = (n: number, variants: readonly (Cond | null)[] = [null]): Rule[] => [
  ...variants.map((v): Rule => ({ when: v === null ? eq('claim', n) : all(eq('claim', n), v), then: [{ set: 'claim', to: n + 1 }] })),
  {}
];

// ── Chapter 25: three helpers, three posts ─────────────────────────────────────────────────────────

export const POSTS = ['bell', 'pipe', 'lake'] as const;
type Post = (typeof POSTS)[number];
/** Where each can hold out the night, by what they tell of themselves. */
export const HELPERS = { smith: 'pipe', innkeeper: 'bell', 'bell-keeper': 'lake' } as const satisfies Record<string, Post>;
type Helper = keyof typeof HELPERS;
const NAMES = Object.keys(HELPERS) as Helper[];
const postNo = (p: Post): number => POSTS.indexOf(p) + 1;
const at = (h: Helper, p: Post): Cond => eq(`post-${h}`, postNo(p));
/** Asked what they can do; sent to one of the three posts (or to another one, until the lantern is lit). */
const helper = (h: Helper): Dialogue => ({
  id: `night-${h}`,
  nodes: [
    { id: 'hello', options: [{ id: 'ask', next: 'ask' }, ...POSTS.map((p) => ({ id: p, next: null, then: [{ set: `post-${h}`, to: postNo(p) }] })), { id: 'bye', next: null }] },
    { id: 'ask', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] }
  ]
});
const helperSpot = (h: Helper): Hotspot => ({
  id: h,
  shape: S['night-square'][h],
  timeless: true,
  on: { examine: [...POSTS.map((p): Rule => ({ when: at(h, p) })), {}], talk: [{ then: [{ dialogue: `night-${h}` }] }] }
});
const POSTED: Cond = all(...NAMES.map((h) => at(h, HELPERS[h])));

type Part = Pick<Adventure, 'scenes' | 'items' | 'clues' | 'combinations' | 'deductions' | 'dialogues' | 'goals' | 'chapters' | 'endings'> &
  Required<Pick<Adventure, 'duels'>> & { flags: Adventure['flags'] };

export const FINALE: Part = {
  flags: {
    // Chapter 22: the Singer in its two phases.
    'tide-crossed': { max: 2 },
    'tide-pull': { max: 3 },
    'tide-step': { max: 2 },
    'song-told': { max: 3 },
    'song-pull': { max: 3 },
    'song-step': { max: 3 },
    'singer-calm': { max: 1 },
    'water-passed': { max: 1 },
    // Chapter 23.
    'proofs-ready': { max: 1 },
    // Chapter 24.
    claim: { max: CLAIMS },
    'moot-won': { max: 1 },
    // Chapter 25.
    'post-smith': { max: POSTS.length },
    'post-innkeeper': { max: POSTS.length },
    'post-bell-keeper': { max: POSTS.length },
    'night-begun': { max: 1 },
    'marit-asked': { max: 1 },
    /** 1: the dam is mended and the water kept; 2: the water goes down the river. */
    fate: { max: 2 },
    // Chapter 26.
    'reason-carved': { max: 1 },
    'season-done': { max: 1 }
  },
  items: [{ id: 'ear-wax' }, { id: 'hand-mirror' }, { id: 'chisel' }],
  clues: [
    { id: 'wax-lumps' },
    { id: 'brother-voice' },
    { id: 'press-nick' },
    { id: 'seal-nick' },
    { id: 'seal-match' },
    { id: 'guild-order' },
    { id: 'other-survey' },
    { id: 'guild-plan' },
    { id: 'valley-letter' }
  ],
  scenes: [
    // ── Chapter 22: the older water ─────────────────────────────────────────────────────────────────
    {
      id: 'lake-shore',
      region: 'older-water',
      timeless: true,
      onEnter: [{}],
      hotspots: [
        { id: 'water', shape: S['lake-shore'].water, on: { examine: [{}] } },
        { id: 'niche', shape: S['lake-shore'].niche, on: { examine: [{ then: [{ learn: 'wax-lumps' }] }] } },
        { id: 'boots', shape: S['lake-shore'].boots, on: { examine: [{}] } },
        { id: 'ledge', shape: S['lake-shore'].ledge, on: { use: [{ when: { has: 'ear-wax' }, then: [{ go: 'singer-rock' }] }, {}] } }
      ]
    },
    {
      id: 'singer-rock',
      region: 'older-water',
      desc: [{ when: not({ flag: 'singer-calm' }) }, {}],
      map: false,
      onEnter: [{}],
      hotspots: [
        { id: 'singer', shape: S['singer-rock'].singer, on: { examine: [{ when: not({ flag: 'tide-crossed', gte: 2 }) }, { when: not({ flag: 'singer-calm' }) }, {}] } },
        {
          id: 'stair',
          shape: S['singer-rock'].stair,
          on: { use: [{ when: { flag: 'singer-calm' }, then: [...zero('tide-crossed', 'tide-pull', 'tide-step', 'song-told', 'song-pull', 'song-step'), { set: 'water-passed', to: 1 }, { go: 'sled-yard' }] }, {}] }
        }
      ]
    },
    // ── Chapter 23: the assessor's sled ─────────────────────────────────────────────────────────────
    {
      id: 'sled-yard',
      region: 'sled',
      timeless: true,
      onEnter: [{ when: not({ visited: 'back-room' }) }, {}],
      hotspots: [
        { id: 'seal-press', shape: S['sled-yard']['seal-press'], on: { examine: [{ when: { knows: 'press-nick' } }, {}] }, items: { magnifier: [{ then: [{ learn: 'press-nick' }] }], 'lead-seal': [{}] } },
        // The first valley answers, as season one left it.
        { id: 'mail-sack', shape: S['sled-yard']['mail-sack'], on: { examine: [{ when: LAKE_CLOSED, then: [{ learn: 'valley-letter' }] }, { then: [{ learn: 'valley-letter' }] }] } },
        { id: 'back-door', shape: S['sled-yard']['back-door'], on: { use: [{ then: [{ go: 'back-room' }] }] } },
        {
          id: 'lane',
          shape: S['sled-yard'].lane,
          on: { use: [{ when: all({ knows: 'seal-match' }, { knows: 'guild-plan' }, { knows: 'valley-letter' }), then: [{ take: 'hand-mirror' }, { set: 'proofs-ready', to: 1 }, { go: 'moot-hall' }] }, {}] }
        }
      ]
    },
    {
      id: 'back-room',
      region: 'sled',
      timeless: true,
      onEnter: [{}],
      hotspots: [
        { id: 'mirror', shape: S['back-room'].mirror, visible: notTaken('hand-mirror'), on: { take: [{ then: [{ give: 'hand-mirror' }] }] } },
        { id: 'blotter', shape: S['back-room'].blotter, on: { examine: [{ when: not({ knows: 'guild-order' }) }, {}] }, items: { 'hand-mirror': [{ then: [{ learn: 'guild-order' }] }] } },
        { id: 'blue-books', shape: S['back-room']['blue-books'], on: { examine: [{ then: [{ learn: 'other-survey' }] }] } },
        { id: 'out', shape: S['back-room'].out, on: { use: [{ then: [{ go: 'sled-yard' }] }] } }
      ]
    },
    // ── Chapter 24: the moot ────────────────────────────────────────────────────────────────────────
    {
      id: 'moot-hall',
      region: 'moot',
      timeless: true,
      onEnter: [{}],
      hotspots: [
        {
          id: 'assessor',
          shape: S['moot-hall'].assessor,
          timeless: true,
          on: { talk: [...Array.from({ length: CLAIMS }, (_, n): Rule => ({ when: eq('claim', n) })), {}] },
          items: { 'lead-seal': answer(1), gaff: [{}] },
          clues: { 'dam-moving': answer(0), 'sham-survey': [{}], 'guild-plan': answer(2), 'valley-letter': answer(3, [LAKE_CLOSED, null]), 'bell-why': [{}] }
        },
        { id: 'bell-keeper', shape: S['moot-hall']['bell-keeper'], on: { talk: [{ when: not(eq('claim', CLAIMS)) }, {}] } },
        { id: 'benches', shape: S['moot-hall'].benches, on: { examine: Array.from({ length: CLAIMS + 1 }, (_, n): Rule => ({ when: eq('claim', n) })) } },
        { id: 'survey', shape: S['moot-hall'].survey, on: { use: [{ when: eq('claim', CLAIMS), then: [{ take: 'lead-seal' }, ...zero('claim'), { set: 'moot-won', to: 1 }, { go: 'night-square' }] }, {}] } }
      ]
    },
    // ── Chapter 25: the night of the thaw ───────────────────────────────────────────────────────────
    {
      id: 'night-square',
      region: 'thaw-night',
      timeless: true,
      onEnter: [{}],
      hotspots: [
        { id: 'snow-plan', shape: S['night-square']['snow-plan'], on: { examine: [{}] } },
        ...NAMES.map(helperSpot),
        { id: 'assessor', shape: S['night-square'].assessor, on: { talk: [{}] } },
        {
          id: 'lantern',
          shape: S['night-square'].lantern,
          on: {
            use: [
              { when: POSTED, then: [...zero(...NAMES.map((h) => `post-${h}`)), { set: 'night-begun', to: 1 }, { go: 'night-crown' }] },
              // A post without anybody, then what goes wrong with the first who cannot hold theirs.
              { when: any(...POSTS.map((p) => all(...NAMES.map((h) => not(at(h, p)))))) },
              { when: at('innkeeper', 'lake') },
              { when: at('smith', 'bell') },
              {}
            ]
          }
        }
      ]
    },
    {
      id: 'night-crown',
      region: 'thaw-night',
      timeless: true,
      map: false,
      onEnter: [{}],
      hotspots: [
        { id: 'marit', shape: S['night-crown'].marit, on: { talk: [{ then: [{ dialogue: 'marit-night' }] }] } },
        { id: 'lights', shape: S['night-crown'].lights, on: { examine: [{}] } },
        { id: 'winch-wheel', shape: S['night-crown']['winch-wheel'], on: { use: [{ when: { flag: 'marit-asked' }, then: [{ set: 'fate', to: 1 }, ...zero('marit-asked'), { go: 'spring-square' }] }, {}] } },
        { id: 'gate-wheel', shape: S['night-crown']['gate-wheel'], on: { use: [{ when: { flag: 'marit-asked' }, then: [{ set: 'fate', to: 2 }, ...zero('marit-asked'), { go: 'spring-square' }] }, {}] } },
        { id: 'lake', shape: S['night-crown'].lake, on: { examine: [{}] } }
      ]
    },
    // ── Chapter 26: spring ──────────────────────────────────────────────────────────────────────────
    {
      id: 'spring-square',
      region: 'spring',
      // Described as the choice left it; nothing you do here changes that.
      timeless: true,
      desc: [{ when: KEPT }, {}],
      map: false,
      onEnter: [{ when: KEPT }, {}],
      hotspots: [
        { id: 'innkeeper', shape: S['spring-square'].innkeeper, on: { talk: [{ when: KEPT }, {}] }, clues: { 'brother-voice': [{ when: KEPT }, {}] } },
        { id: 'board', shape: S['spring-square'].board, on: { examine: [{ when: LAKE_CLOSED }, {}] } },
        { id: 'assessor', shape: S['spring-square'].assessor, on: { talk: [{ when: KEPT }, {}] } },
        { id: 'smith', shape: S['spring-square'].smith, timeless: true, on: { talk: [{ when: notTaken('chisel'), then: [{ give: 'chisel' }] }, {}] } },
        { id: 'bell-keeper', shape: S['spring-square']['bell-keeper'], on: { talk: [{ when: KEPT }, {}] } },
        { id: 'track', shape: S['spring-square'].track, on: { use: [{ when: { has: 'chisel' }, then: [{ go: 'spring-hut' }] }, {}] } }
      ]
    },
    {
      id: 'spring-hut',
      region: 'spring',
      timeless: true,
      map: false,
      onEnter: [{}],
      hotspots: [
        {
          id: 'wall',
          shape: S['spring-hut'].wall,
          on: { examine: [{ when: not({ flag: 'reason-carved' }) }, { when: KEPT }, {}] },
          items: { chisel: [{ when: { flag: 'reason-carved' } }, { when: KEPT, then: [{ set: 'reason-carved', to: 1 }] }, { then: [{ set: 'reason-carved', to: 1 }] }] }
        },
        { id: 'collar', shape: S['spring-hut'].collar, on: { examine: [{}] } },
        { id: 'door', shape: S['spring-hut'].door, on: { use: [{ when: { flag: 'reason-carved' }, then: [{ set: 'season-done', to: 1 }] }, {}] } }
      ]
    }
  ],
  combinations: [
    // Not before the lake: until then the candles are needed as candles (old marks, moments in the ice).
    { items: ['candles', 'fire-pot'], rules: [{ when: { visited: 'lake-shore' }, then: [{ take: 'candles' }, { give: 'ear-wax' }] }, {}] },
    { items: ['magnifier', 'lead-seal'], rules: [{ when: { visited: 'sled-yard' }, then: [{ learn: 'seal-nick' }] }, {}] }
  ],
  deductions: [
    { clues: ['press-nick', 'seal-nick'], rules: [{ then: [{ learn: 'seal-match' }] }] },
    { clues: ['guild-order', 'other-survey'], rules: [{ then: [{ learn: 'guild-plan' }] }] }
  ],
  dialogues: [
    ...NAMES.map(helper),
    {
      id: 'marit-night',
      nodes: [
        { id: 'hello', options: [{ id: 'keep', next: 'keep' }, { id: 'release', next: 'release' }, { id: 'promise', next: 'promise' }] },
        { id: 'keep', options: [{ id: 'more', next: 'hello' }] },
        { id: 'release', options: [{ id: 'more', next: 'hello' }] },
        { id: 'promise', options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null, then: [{ set: 'marit-asked', to: 1 }] }] }
      ]
    }
  ],
  goals: [
    { id: 'stop-ears', active: { visited: 'lake-shore' }, done: got('ear-wax') },
    { id: 'pass-singer', active: got('ear-wax'), done: { flag: 'water-passed' } },
    { id: 'match-seal', active: { visited: 'sled-yard' }, done: { knows: 'seal-match' } },
    { id: 'read-order', active: { visited: 'sled-yard' }, done: { knows: 'guild-plan' } },
    { id: 'open-mail', active: { visited: 'sled-yard' }, done: { knows: 'valley-letter' } },
    { id: 'call-moot', active: all({ knows: 'seal-match' }, { knows: 'guild-plan' }, { knows: 'valley-letter' }), done: { flag: 'proofs-ready' } },
    { id: 'win-moot', active: { visited: 'moot-hall' }, done: { flag: 'moot-won' } },
    { id: 'man-posts', active: { visited: 'night-square' }, done: { flag: 'night-begun' } },
    { id: 'choose-fate', active: { visited: 'night-crown' }, done: { flag: 'fate', gte: 1 } },
    { id: 'carve-reason', active: { visited: 'spring-square' }, done: { flag: 'season-done' } }
  ],
  chapters: [
    { id: 'older-water', done: { flag: 'water-passed' } },
    { id: 'sled', done: { flag: 'proofs-ready' } },
    { id: 'moot', done: { flag: 'moot-won' } },
    { id: 'thaw-night', done: { flag: 'fate', gte: 1 } },
    { id: 'spring', done: { flag: 'season-done' } }
  ],
  endings: [
    { id: 'kept-end', when: all({ flag: 'season-done' }, KEPT) },
    { id: 'released-end', when: { flag: 'season-done' } }
  ],
  duels: [
    {
      id: 'tide',
      scene: 'singer-rock',
      foe: 'tide-crossed',
      self: 'tide-pull',
      step: 'tide-step',
      // With stopped ears: it beckons, it surges, it draws back; only over bare stone is there a way forward.
      intents: [{ id: 'beckon', hits: 1, guard: true }, { id: 'surge', hits: 2, guard: true }, { id: 'ebb', hits: 0 }],
      moves: [
        { id: 'go-on', damage: 1, item: 'ear-wax' },
        { id: 'look-down', damage: 0, blocks: ['beckon'] },
        { id: 'hold-rock', damage: 0, blocks: ['surge'] }
      ],
      // Halfway the wax comes out: what the Singer wants can only be heard.
      won: [{ take: 'ear-wax' }]
    },
    {
      id: 'song',
      scene: 'singer-rock',
      foe: 'song-told',
      self: 'song-pull',
      step: 'song-step',
      // With open ears: a verse and a chorus that call you, and after each a breath, in which a story can be told.
      intents: [{ id: 'verse', hits: 1, guard: true }, { id: 'breath', hits: 0 }, { id: 'chorus', hits: 2, guard: true }, { id: 'silence', hits: 0 }],
      moves: [
        { id: 'tell', damage: 1 },
        { id: 'knock-twice', damage: 0, blocks: ['verse'] },
        { id: 'say-where', damage: 0, blocks: ['chorus'] }
      ],
      won: [{ learn: 'brother-voice' }, { set: 'singer-calm', to: 1 }]
    }
  ]
};
