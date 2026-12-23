import type { Adventure, Cond, Effect, Hotspot, Shape } from '@wp/adventure-engine';
import { STEP_OUT } from './town';

/**
 * Adventure C, chapter 6 (`marked-copy`, docs/design/adventure-c.md § 2.2, § 4): three suspects, three versions, one
 * experiment. Each of the three trays gets a sentence about where Nobody will be on Sunday: at the pier, in the palm
 * house, at the observatory. The versions must differ, and nobody may be told of a place where they would see for
 * themselves on Sunday that it is not true. Of the 27 ways exactly one proves anything (tested exhaustively).
 *
 * The result proves a way, not a hand: the sentence went out through the director's room. Who wrote it stays open until
 * chapter 12 (she dictates what goes into Nobody's file, and somebody takes it down).
 */

export const COPY_SHAPES = {
  'tea-kitchen': {
    'kitchen-messenger': { x: 520, y: 310, w: 210, h: 430 },
    kettle: { x: 860, y: 440, w: 170, h: 150 },
    'choir-bill': { x: 1080, y: 170, w: 180, h: 240 },
    'evening-letter': { x: 780, y: 640, w: 200, h: 110 },
    'to-corridor': { x: 1330, y: 230, w: 220, h: 540 },
    'area-steps': { x: 50, y: 230, w: 220, h: 540 }
  },
  'long-corridor': {
    'sunday-registrar': { x: 190, y: 270, w: 190, h: 300 },
    'sunday-cutter': { x: 660, y: 270, w: 190, h: 300 },
    'sunday-director': { x: 1130, y: 270, w: 190, h: 300 },
    'tray-registrar': { x: 200, y: 600, w: 190, h: 110 },
    'tray-cutter': { x: 670, y: 600, w: 190, h: 110 },
    'tray-director': { x: 1140, y: 600, w: 190, h: 110 },
    'to-kitchen': { x: 1410, y: 230, w: 170, h: 540 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = COPY_SHAPES;
const all = (...cs: Cond[]): Cond => ({ all: cs });
const any = (...cs: Cond[]): Cond => ({ any: cs });
const not = (c: Cond): Cond => ({ not: c });
const eq = (flag: string, n: number): Cond => ({ flag, eq: n });

export const SUSPECTS = ['registrar', 'cutter', 'director'] as const;
type Suspect = (typeof SUSPECTS)[number];
/** What a tray can hold (flag `tray-*`): nothing, or one of the three sentences. */
export const VERSIONS = ['empty', 'pier', 'palms', 'stars'] as const;
type Version = Exclude<(typeof VERSIONS)[number], 'empty'>;
/** Where each of them would see on Sunday that Nobody is not there. */
export const SEES: Readonly<Record<Suspect, readonly Version[]>> = { registrar: ['pier'], cutter: ['palms', 'pier'], director: ['stars'] };
const holds = (p: Suspect, v: Version): Cond => eq(`tray-${p}`, VERSIONS.indexOf(v));
const sees = (p: Suspect): Cond => any(...SEES[p].map((v) => holds(p, v)));
const same = (a: Suspect, b: Suspect): Cond => any(...(['pier', 'palms', 'stars'] as const).map((v) => all(holds(a, v), holds(b, v))));
const EMPTY_TRAYS: Effect[] = SUSPECTS.map((p) => ({ set: `tray-${p}`, to: 0 }));
const ASKED = all(...SUSPECTS.map((p): Cond => ({ knows: `${p}-sunday` })));
const OPEN: Cond = not({ knows: 'came-back' });

const tray = (p: Suspect): Hotspot => ({
  id: `tray-${p}`,
  shape: S['long-corridor'][`tray-${p}`],
  visible: OPEN,
  timeless: true,
  on: {
    examine: VERSIONS.map((_, n) => ({ when: eq(`tray-${p}`, n) })),
    use: VERSIONS.map((_, n) => ({ when: eq(`tray-${p}`, n), then: [{ set: `tray-${p}`, to: (n + 1) % VERSIONS.length }] }))
  }
});
const suspect = (p: Suspect): Hotspot => ({ id: `sunday-${p}`, shape: S['long-corridor'][`sunday-${p}`], on: { talk: [{ then: [{ learn: `${p}-sunday` }] }] } });

type Part = Pick<Adventure, 'scenes' | 'clues' | 'dialogues' | 'goals' | 'chapters'> & { flags: Adventure['flags'] };

export const COPY: Part = {
  flags: { 'tray-registrar': { max: 3 }, 'tray-cutter': { max: 3 }, 'tray-director': { max: 3 }, 'copy-done': { max: 1 } },
  clues: [{ id: 'three-colours' }, { id: 'registrar-sunday' }, { id: 'cutter-sunday' }, { id: 'director-sunday' }, { id: 'came-back' }, { id: 'directors-room' }],
  scenes: [
    {
      id: 'tea-kitchen',
      region: 'back-home',
      timeless: true,
      onEnter: [{ when: { not: { visited: 'long-corridor' } } }, {}],
      hotspots: [
        { id: 'kitchen-messenger', shape: S['tea-kitchen']['kitchen-messenger'], on: { talk: [{ when: OPEN, then: [{ dialogue: 'three-pipes' }] }, {}] } },
        { id: 'kettle', shape: S['tea-kitchen'].kettle, on: { examine: [{}] } },
        { id: 'choir-bill', shape: S['tea-kitchen']['choir-bill'], on: { examine: [{}] } },
        { id: 'evening-letter', shape: S['tea-kitchen']['evening-letter'], visible: { knows: 'came-back' }, on: { examine: [{ then: [{ learn: 'directors-room' }] }] } },
        { id: 'to-corridor', shape: S['tea-kitchen']['to-corridor'], on: { use: [{ when: OPEN, then: [{ go: 'long-corridor' }] }, {}] } },
        { id: 'area-steps', shape: S['tea-kitchen']['area-steps'], on: { use: [{ when: { knows: 'directors-room' }, then: [{ set: 'copy-done', to: 1 }, ...STEP_OUT] }, {}] } }
      ]
    },
    {
      id: 'long-corridor',
      region: 'back-home',
      timeless: true,
      onEnter: [{}],
      hotspots: [...SUSPECTS.map(suspect), ...SUSPECTS.map(tray), { id: 'to-kitchen', shape: S['long-corridor']['to-kitchen'], on: { use: [{ then: [{ go: 'tea-kitchen' }] }] } }]
    }
  ],
  dialogues: [
    {
      id: 'three-pipes',
      nodes: [
        {
          id: 'hello',
          options: [
            { id: 'leak', next: 'leak', then: [{ learn: 'three-colours' }] },
            { id: 'sentences', when: { knows: 'three-colours' }, next: 'sentences' },
            { id: 'send-unasked', when: all({ knows: 'three-colours' }, not(ASKED)), next: 'unasked' },
            // What the trays prove, checked in this order; only the last one sends the three sentences on their way.
            { id: 'send-missing', when: all({ knows: 'three-colours' }, ASKED, any(...SUSPECTS.map((p) => eq(`tray-${p}`, 0)))), next: 'missing' },
            { id: 'send-same', when: all({ knows: 'three-colours' }, ASKED, ...SUSPECTS.map((p) => not(eq(`tray-${p}`, 0))), any(same('registrar', 'cutter'), same('registrar', 'director'), same('cutter', 'director'))), next: 'same' },
            { id: 'send-seen', when: all({ knows: 'three-colours' }, ASKED, ...SUSPECTS.map((p) => not(eq(`tray-${p}`, 0))), not(any(same('registrar', 'cutter'), same('registrar', 'director'), same('cutter', 'director'))), any(...SUSPECTS.map(sees))), next: 'seen' },
            { id: 'send', when: all({ knows: 'three-colours' }, ASKED, ...SUSPECTS.map((p) => not(eq(`tray-${p}`, 0))), not(any(same('registrar', 'cutter'), same('registrar', 'director'), same('cutter', 'director'))), not(any(...SUSPECTS.map(sees)))), next: 'evening', then: [...EMPTY_TRAYS, { learn: 'came-back' }] },
            { id: 'bye', next: null }
          ]
        },
        ...['leak', 'sentences', 'unasked', 'missing', 'same', 'seen'].map((id) => ({ id, options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] })),
        { id: 'evening', options: [{ id: 'read', next: null }] }
      ]
    }
  ],
  goals: [
    { id: 'find-method', active: { visited: 'tea-kitchen' }, done: { knows: 'three-colours' } },
    { id: 'ask-sundays', active: { knows: 'three-colours' }, done: ASKED },
    { id: 'three-versions', active: { knows: 'three-colours' }, done: { knows: 'came-back' } },
    { id: 'read-answer', active: { knows: 'came-back' }, done: { knows: 'directors-room' } },
    { id: 'go-out', active: { knows: 'directors-room' }, done: { flag: 'copy-done' } }
  ],
  chapters: [{ id: 'marked-copy', done: { flag: 'copy-done' } }]
};
