import type { Adventure, Cond, Effect, Hotspot, Rule, Shape } from '@wp/adventure-engine';

/**
 * Adventure C, chapter 11 (`interrogation`, docs/design/adventure-c.md § 4): the harbour police ask, you answer truthfully
 * and still say nothing.
 *
 * Five questions, printed on a form that hangs in the waiting room; five true answers, each a thing on the table. No
 * answer is taken twice. Most answers fit more than one question, “Nobody” fits nearly all of them, and the last question
 * takes nothing else: so the answer that has helped for three chapters has to be saved. Of the 120 orders exactly one
 * gets to the end of the form (tested exhaustively). A wrong answer costs a sheet of paper.
 */

export const QUESTIONS = ['name', 'purpose', 'met', 'light', 'employer'] as const;
export type Question = (typeof QUESTIONS)[number];
export const ANSWERS = ['paper', 'invited', 'dark', 'line', 'nobody'] as const;
export type Answer = (typeof ANSWERS)[number];
/** The questions each answer is true for and says nothing about. */
export const FITS: Readonly<Record<Answer, readonly Question[]>> = {
  paper: ['name'],
  invited: ['purpose'],
  dark: ['met', 'light'],
  line: ['light'],
  nobody: ['name', 'met', 'light', 'employer']
};

export const WATCH_SHAPES = {
  'watch-bench': {
    'bench-reader': { x: 170, y: 330, w: 190, h: 420 },
    'bench-other': { x: 390, y: 330, w: 190, h: 420 },
    'form-board': { x: 640, y: 130, w: 230, h: 290 },
    'wanted-poster': { x: 885, y: 140, w: 190, h: 220 },
    'question-door': { x: 1090, y: 220, w: 220, h: 550 },
    'watch-exit': { x: 1350, y: 220, w: 220, h: 550 }
  },
  'question-room': {
    commissioner: { x: 690, y: 170, w: 220, h: 330 },
    record: { x: 970, y: 385, w: 200, h: 190 },
    'say-paper': { x: 170, y: 585, w: 200, h: 190 },
    'say-invited': { x: 375, y: 585, w: 200, h: 190 },
    'say-dark': { x: 580, y: 585, w: 200, h: 190 },
    'say-line': { x: 785, y: 585, w: 200, h: 190 },
    'say-nobody': { x: 990, y: 585, w: 200, h: 190 },
    'to-bench': { x: 1350, y: 220, w: 210, h: 550 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = WATCH_SHAPES;
const all = (...cs: Cond[]): Cond => ({ all: cs });
const not = (c: Cond): Cond => ({ not: c });
/** The question being asked (index in `QUESTIONS`); `QUESTIONS.length` once the form is filled in. */
const asked = (n: number): Cond => ({ flag: 'form-line', eq: n });
const FILLED: Cond = asked(QUESTIONS.length);
const said = (a: Answer): Cond => ({ flag: `said-${a}` });
/** A new sheet: the first question again, and nothing has been said yet. */
const NEW_SHEET: readonly Effect[] = [{ set: 'form-line', to: 0 }, ...ANSWERS.map((a): Effect => ({ set: `said-${a}`, to: 0 }))];
/** The form is full: what was said comes to rest. */
const FULL: readonly Effect[] = [...ANSWERS.map((a): Effect => ({ set: `said-${a}`, to: 0 })), { set: 'form-line', to: QUESTIONS.length }];

/** An answer: said before; fits this question (one text each); or fits another one. */
const answer = (a: Answer): Hotspot => ({
  id: `say-${a}`,
  shape: S['question-room'][`say-${a}`],
  visible: not(FILLED),
  timeless: true,
  on: {
    examine: [{ when: said(a) }, {}],
    use: [
      { when: said(a), then: NEW_SHEET },
      ...FITS[a].map((q): Rule => {
        const n = QUESTIONS.indexOf(q);
        return { when: asked(n), then: n === QUESTIONS.length - 1 ? FULL : [{ set: `said-${a}`, to: 1 }, { set: 'form-line', to: n + 1 }] };
      }),
      { then: NEW_SHEET }
    ]
  }
});

type Part = Pick<Adventure, 'scenes' | 'clues' | 'dialogues' | 'goals' | 'chapters'> & { flags: Adventure['flags'] };

export const WATCH: Part = {
  flags: { 'form-line': { max: QUESTIONS.length }, ...Object.fromEntries(ANSWERS.map((a) => [`said-${a}`, { max: 1 }])), 'watch-done': { max: 1 } },
  clues: [{ id: 'five-lines' }, { id: 'never-twice' }, { id: 'post-for-nobody' }],
  scenes: [
    {
      id: 'watch-bench',
      region: 'harbour-watch',
      whole: true,
      timeless: true,
      map: false,
      onEnter: [{ when: not({ visited: 'question-room' }) }, {}],
      hotspots: [
        { id: 'bench-reader', shape: S['watch-bench']['bench-reader'], on: { talk: [{ then: [{ learn: 'never-twice' }] }] } },
        { id: 'bench-other', shape: S['watch-bench']['bench-other'], on: { talk: [{}] } },
        { id: 'form-board', shape: S['watch-bench']['form-board'], on: { examine: [{ then: [{ learn: 'five-lines' }] }] } },
        { id: 'wanted-poster', shape: S['watch-bench']['wanted-poster'], on: { examine: [{}] } },
        { id: 'question-door', shape: S['watch-bench']['question-door'], on: { use: [{ then: [{ go: 'question-room' }] }] } },
        { id: 'watch-exit', shape: S['watch-bench']['watch-exit'], on: { use: [{ when: { knows: 'post-for-nobody' }, then: [{ set: 'watch-done', to: 1 }, { go: 'night-room' }] }, {}] } }
      ]
    },
    {
      id: 'question-room',
      region: 'harbour-watch',
      whole: true,
      timeless: true,
      map: false,
      onEnter: [{ when: FILLED }, {}],
      hotspots: [
        {
          id: 'commissioner',
          shape: S['question-room'].commissioner,
          timeless: true,
          on: { examine: [...QUESTIONS.map((_, n) => ({ when: asked(n) })), {}], talk: [{ when: not(FILLED) }, { then: [{ dialogue: 'commissioner' }] }] }
        },
        { id: 'record', shape: S['question-room'].record, timeless: true, on: { examine: [{ when: FILLED }, { when: asked(0) }, {}] } },
        ...ANSWERS.map(answer),
        { id: 'to-bench', shape: S['question-room']['to-bench'], on: { use: [{ then: [{ go: 'watch-bench' }] }] } }
      ]
    }
  ],
  dialogues: [
    {
      id: 'commissioner',
      nodes: [
        { id: 'hello', options: [{ id: 'free', next: 'free' }, { id: 'bye', next: null }] },
        { id: 'free', options: [{ id: 'ships', next: 'ships' }] },
        { id: 'ships', options: [{ id: 'stop', next: 'stop' }] },
        { id: 'stop', options: [{ id: 'post', next: 'post', then: [{ learn: 'post-for-nobody' }] }] },
        { id: 'post', options: [{ id: 'bye', next: null }] }
      ]
    }
  ],
  goals: [
    { id: 'read-form', active: { visited: 'watch-bench' }, done: { any: [{ knows: 'five-lines' }, FILLED] } },
    { id: 'five-answers', active: { any: [{ knows: 'five-lines' }, { visited: 'question-room' }] }, done: FILLED },
    { id: 'after-the-form', active: FILLED, done: { knows: 'post-for-nobody' } },
    { id: 'leave-watch', active: { knows: 'post-for-nobody' }, done: { flag: 'watch-done' } }
  ],
  chapters: [{ id: 'interrogation', done: all({ flag: 'watch-done' }) }]
};
