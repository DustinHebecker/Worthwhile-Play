import type { Dialogue, Goal, Scene, Shape, TimeRoom } from '@wp/adventure-engine';
import { all, any, at, chain, loop, not } from './layers';

/**
 * Adventure B, chapter 13, the finale (docs/design/adventures.md § 10.2): *the night resolved without harm*, in the
 * station `now`, region `last`: the calibration bay, where it began.
 *
 * With the layers one again (end of chapter 12), the bay is lit and whole, and beside the rig lies the chief as she was
 * that night: caught between the layers since the calibration failed, not a day older. Both chiefs are here — the one
 * who stayed in the night, and the one who lived on in the other layer. The night itself is not changed (T7): the run
 * failed, the interlock was switched off; but the fold is still open, and it has to be closed forward.
 *
 * - **Calibration bay, one again** (`last-bay`, hub): the calibration log still reads 2, 4, 6 — 11. **Deduction**: the
 *   founders' note (the interlock cuts the line above 8, chapter 6) + the founders' key (one side *cut*, the other *fold*,
 *   chapter 11) ⇒ the interlock can fold the line instead of cutting it (`fold-setting`). Told to both chiefs (P2), they
 *   agree to run the rig to eleven once more, with the interlock on.
 * - **The interlock** (`retune`, time room, **hold + hasten at once**, `needs: { powers: 2, capacity: 2 }`): the dial
 *   turns only while the run stands at six, the last safe setting (the deduction of chapter 1), and only hastened; past
 *   eight a dial between its marks springs back to *cut*. Hold the run at six, turn the dial to *fold*, let the run go on.
 * - **The last run** (`last-run`, time room, real time, **four effects at once**, `needs: { powers: 3, capacity: 4 }`):
 *   at eleven the fold closes gently, in three stages, if the run stands there, the ninth pylon stands plumb, and the line
 *   does not start to sing. Hold the run, hold the pylon, slow the line, hasten the fold. Solving sets the station fact
 *   `healed`: from here on, recording and night agree. The chapter is complete.
 * - Then a choice, neither of them bad: stay in the station now, steady and whole (`steady-end`), or go with the older
 *   chief to keep the folds closed (`keeper-end`).
 */

/** Hotspot shapes in scene units (1600 × 900); the art draws its objects at the same places. */
export const FINALE_SHAPES = {
  'last-bay': {
    rig: { x: 560, y: 110, w: 380, h: 520 },
    log: { x: 160, y: 130, w: 260, h: 190 },
    console: { x: 1010, y: 190, w: 190, h: 230 },
    panel: { x: 1010, y: 470, w: 190, h: 200 },
    chiefs: { x: 170, y: 420, w: 330, h: 380 },
    door: { x: 1380, y: 220, w: 200, h: 460 },
    'last-fold': { x: 600, y: 680, w: 320, h: 170 }
  },
  retune: {
    run: { x: 180, y: 140, w: 460, h: 460 },
    dial: { x: 860, y: 140, w: 480, h: 460 },
    out: { x: 20, y: 720, w: 180, h: 160 }
  },
  'last-run': {
    run: { x: 100, y: 150, w: 320, h: 420 },
    line: { x: 500, y: 60, w: 160, h: 560 },
    fold: { x: 720, y: 200, w: 420, h: 420 },
    pylon: { x: 1230, y: 90, w: 260, h: 600 },
    out: { x: 20, y: 720, w: 180, h: 160 }
  }
} as const satisfies Record<string, Record<string, Shape>>;

const S = FINALE_SHAPES;
const CLIMB = ['two', 'four', 'six', 'eight', 'eleven'] as const;
const DIAL = ['cut', 'between', 'fold', 'past'] as const;

/**
 * The interlock: turn the dial from *cut* to *fold* while the run is held at six.
 *
 * Why both at once (P15/P16): the dial turns only hastened (rest states) and only while the run stands at six, two
 * stages; the run stands there for one beat unless it is held.
 */
export const RETUNE: TimeRoom = {
  id: 'retune',
  scene: 'retune',
  needs: { powers: 2, capacity: 2 },
  objects: [
    // The run, climbing by itself, a step a beat. Marked for hold.
    { id: 'climb', hs: 'run', states: CLIMB, next: chain(CLIMB), holdable: true },
    // The interlock's dial. Marked for slow and hasten.
    { id: 'dial', hs: 'dial', states: DIAL, next: loop(DIAL), every: 8, rest: DIAL, scalable: true, trigger: at('climb', 'six') }
  ],
  // Past the last safe setting a dial between its marks springs back to cut.
  rules: [{ when: all(at('climb', 'eight', 'eleven'), at('dial', 'between', 'past')), then: [{ obj: 'dial', to: 'cut' }] }],
  stages: [{ goal: all(at('dial', 'fold'), at('climb', 'eight')), failure: at('climb', 'eleven'), solved: [{ take: 'seal-key' }, { go: 'last-bay' }] }]
};

const RUN = ['eight', 'eleven', 'over'] as const;
const LINE = ['slack', 'taut', 'singing'] as const;
const MOUTH = ['wide', 'half', 'narrow', 'closed'] as const;
const LEAN = ['plumb', 'leaning', 'back'] as const;

/**
 * The last run: hold the run at eleven, hold the pylon plumb, slow the line, hasten the closing fold.
 *
 * Why four at once (P15/P16): the fold closes only hastened, in three stages, only at eleven and only under a plumb pylon;
 * the run stands at eleven, and the pylon stands plumb, for one beat each; and the line, drawn tight at eleven, sings on
 * its second rise unless slowed — which stops the fold.
 */
export const LAST_RUN: TimeRoom = {
  id: 'last-run',
  scene: 'last-run',
  needs: { powers: 3, capacity: 4 },
  realtime: true,
  objects: [
    // The ninth pylon, leaning with the run. Marked for hold.
    { id: 'lean', hs: 'pylon', states: LEAN, next: loop(LEAN), holdable: true },
    // The anchor's line, drawn tight at eleven. Marked for slow and hasten.
    { id: 'line', hs: 'line', states: LINE, next: chain(LINE), scalable: true, trigger: at('run', 'eleven') },
    // The run. Marked for hold.
    { id: 'run', hs: 'run', states: RUN, next: chain(RUN), holdable: true },
    // The fold's mouth (its id sorts last: it closes on what the others are now). Marked for slow and hasten.
    { id: 'seam-mouth', hs: 'fold', states: MOUTH, next: chain(MOUTH), every: 8, rest: ['wide', 'half', 'narrow'], scalable: true, trigger: all(at('run', 'eleven'), at('lean', 'plumb'), not(at('line', 'singing'))) }
  ],
  stages: [{ entry: { lean: 'leaning' }, goal: at('seam-mouth', 'closed'), failure: any(at('run', 'over'), at('line', 'singing')), solved: [{ set: 'healed', to: 1 }, { go: 'last-bay' }] }]
};

export const FINALE_SCENES: readonly Scene[] = [
  {
    id: 'last-bay',
    region: 'last',
    era: 'now',
    timeless: true,
    onEnter: [{ when: { not: { visited: 'retune' } } }, { when: { not: { room: 'retune' } } }, { when: { not: { flag: 'healed' } } }, {}],
    hotspots: [
      { id: 'rig', shape: S['last-bay'].rig, on: { use: [{ when: { flag: 'healed' } }, { when: { room: 'retune' }, then: [{ go: 'last-run' }] }, {}] } },
      { id: 'log', shape: S['last-bay'].log, on: { examine: [{ when: { not: { flag: 'healed' } } }, {}] } },
      { id: 'console', shape: S['last-bay'].console, on: { talk: [{ when: { not: { flag: 'healed' } } }, {}] } },
      {
        id: 'panel',
        shape: S['last-bay'].panel,
        // Set to cut, then to fold (checker rule P17).
        on: { examine: [{ when: { not: { room: 'retune' } } }, {}] },
        items: { 'seal-key': [{ when: { flag: 'agreed' }, then: [{ go: 'retune' }] }, {}] }
      },
      { id: 'chiefs', shape: S['last-bay'].chiefs, on: { talk: [{ then: [{ dialogue: 'two-chiefs' }] }] }, items: { cap: [{}], cradle: [{}] } },
      // The two ways to end, once the fold is healed.
      { id: 'door', shape: S['last-bay'].door, on: { use: [{ when: { flag: 'healed' }, then: [{ set: 'stayed', to: 1 }] }, {}] } },
      { id: 'last-fold', shape: S['last-bay']['last-fold'], visible: { flag: 'healed' }, on: { use: [{ then: [{ set: 'went', to: 1 }] }] } }
    ]
  },
  {
    id: 'retune',
    region: 'last',
    era: 'now',
    map: false,
    timeless: true,
    hotspots: [
      { id: 'run', shape: S.retune.run },
      { id: 'dial', shape: S.retune.dial },
      { id: 'out', shape: S.retune.out, on: { use: [{ then: [{ go: 'last-bay' }] }] } }
    ]
  },
  {
    id: 'last-run',
    region: 'last',
    era: 'now',
    map: false,
    timeless: true,
    hotspots: [
      { id: 'run', shape: S['last-run'].run },
      { id: 'line', shape: S['last-run'].line },
      { id: 'fold', shape: S['last-run'].fold },
      { id: 'pylon', shape: S['last-run'].pylon },
      { id: 'out', shape: S['last-run'].out, on: { use: [{ then: [{ go: 'last-bay' }] }] } }
    ]
  }
];

const back = (id: string) => ({ id, options: [{ id: 'more', next: 'hello' }, { id: 'bye', next: null }] });

/** Both chiefs: the night, the two of them; the setting (P2); and, once the fold is healed, the choice. */
export const TWO_CHIEFS: Dialogue = {
  id: 'two-chiefs',
  nodes: [
    {
      id: 'hello',
      options: [
        { id: 'night', when: { not: { flag: 'healed' } }, next: 'night' },
        { id: 'both', when: { not: { flag: 'healed' } }, next: 'both' },
        { id: 'setting', when: { all: [{ knows: 'fold-setting' }, { not: { flag: 'agreed' } }] }, next: 'setting', then: [{ set: 'agreed', to: 1 }] },
        { id: 'choice', when: { flag: 'healed' }, next: 'choice' },
        { id: 'bye', next: null }
      ]
    },
    back('night'),
    back('both'),
    back('setting'),
    back('choice')
  ]
};

export const FINALE_GOALS: readonly Goal[] = [
  { id: 'last-setting', active: { visited: 'last-bay' }, done: { flag: 'agreed' } },
  { id: 'last-tune', active: { flag: 'agreed' }, done: { room: 'retune' } },
  { id: 'last-heal', active: { room: 'retune' }, done: { flag: 'healed' } },
  { id: 'last-choice', active: { flag: 'healed' }, done: { any: [{ flag: 'stayed' }, { flag: 'went' }] } }
];
