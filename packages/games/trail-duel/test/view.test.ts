// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GameInstance } from '@wp/game-core';
import { createTestContext } from '@wp/testing';
import game from '../src/index';
import { ROW_LENGTHS } from '../src/messages';
import { FINE, isValidState, type TrailState } from '../src/rules';
import { BEAT, BEATS, BREATH, createTrailDuel, GRACE } from '../src/view';
import { table } from './table';

const mounted: GameInstance<TrailState>[] = [];
afterEach(() => {
  mounted.splice(0).forEach((m) => m.dispose());
  vi.restoreAllMocks();
});
const STEP = 1000 / 60;

function mount(names: readonly string[], options: { fingers?: number; choice?: object; locale?: 'ar' } = {}) {
  let queue: ((now: number) => void)[] = [];
  let now = 1000;
  let clock = 5000;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  const kept: string[][] = [];
  const ctx = createTestContext(game as never, options.locale ?? 'en', undefined, { people: { get: () => names, set: (n) => void kept.push([...n]) } });
  if (options.choice) ctx.preferences.set('choice', options.choice);
  const instance = createTrailDuel(ctx.context, {
    schedule: (fn) => queue.push(fn),
    cancel: () => void (queue = []),
    audio: undefined,
    fingers: options.fingers ?? 5
  });
  mounted.push(instance);
  instance.newGame({ seed: 7 });
  const root = ctx.context.root;
  const q = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const stage = q('stage')!;
  const pointer = (type: string, id: number, x: number, y: number) => {
    const e = new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, button: 0, cancelable: true });
    Object.assign(e, { pointerId: id });
    stage.dispatchEvent(e);
  };
  return {
    ctx, instance, root, q, stage, kept,
    /** jsdom has no sizes: the view then takes 360 × 640. Places: near left, far right, near right, far left. */
    spots: [[70, 580], [270, 60], [290, 580], [90, 60]] as const,
    down: (id: number, x: number, y: number) => pointer('pointerdown', id, x, y),
    move: (id: number, x: number, y: number) => pointer('pointermove', id, x, y),
    up: (id: number, type = 'pointerup') => pointer(type, id, 0, 0),
    key: (type: 'keydown' | 'keyup', key: string) => stage.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true })),
    pass: (ms: number) => void (clock += ms),
    frames: (n: number) => {
      for (let i = 0; i < n; i++) {
        const now1 = queue;
        queue = [];
        now += STEP;
        now1.forEach((fn) => fn(now));
      }
    },
    idle: () => queue.length === 0
  };
}
const COUNT = BEAT * BEATS + 4;
const alone = { computers: 1, goal: 'fun' };

describe('the start', () => {
  it('shows who plays, keeps names and choices, and starts with one press', () => {
    const m = mount(['Ann', 'Bo']);
    expect(m.stage.hidden).toBe(true);
    m.q('choose-computers')!.querySelector<HTMLInputElement>('input[value="1"]')!.click();
    m.q('choose-speed')!.querySelector<HTMLInputElement>('input[value="quick"]')!.click();
    m.q('add-player')!.click();
    // The third person takes the computer's place.
    expect(m.instance.serialize()).toMatchObject({ computers: 0, speed: 'quick', people: ['Ann', 'Bo', 'Player 3'] });
    expect(m.kept.at(-1)).toEqual(['Ann', 'Bo', 'Player 3']);
    expect(m.ctx.preferences.get('choice')).toMatchObject({ speed: 'quick' });
    m.q('start')!.click();
    expect(m.stage.hidden).toBe(false);
    expect(m.instance.serialize().phase).toBe('ready');
    expect(m.q('pad-3')).not.toBeNull();
    expect(m.q('told-1')!.textContent).toBe('Thumb here');
  });
  it('says so when the screen knows fewer fingers than there are people', () => {
    expect(mount(['A', 'B', 'C'], { fingers: 2 }).q('few-fingers')!.textContent).toContain('2');
    expect(mount(['A', 'B'], { fingers: 2 }).q('few-fingers')).toBeNull();
  });
  it('junk from the device changes nothing', () => {
    const m = mount([], { choice: { computers: 99, speed: {}, goal: 'x' } });
    expect(isValidState(m.instance.serialize())).toBe(true);
    expect(m.instance.serialize().people).toEqual(['Player 1']);
  });
});

describe('thumbs', () => {
  const started = (names: string[], choice: object = { computers: 0, goal: 'fun' }) => {
    const m = mount(names, { choice });
    m.q('start')!.click();
    return m;
  };
  it('the threads run only when everybody has a thumb down, after three beats', () => {
    const m = started(['Ann', 'Bo']);
    m.down(1, 100, 580);
    expect(m.stage.dataset.mode).toBe('wait');
    expect(m.q('missing')!.textContent).toBe('Waiting for: Bo');
    m.down(2, ...m.spots[1]);
    expect(m.stage.dataset.mode).toBe('count');
    expect(m.q('count')!.textContent).toBe('3');
    m.frames(BEAT + 2);
    expect(m.q('count')!.textContent).toBe('2');
    expect(m.instance.serialize().t).toBe(0);
    m.frames(COUNT);
    expect(m.stage.dataset.mode).toBe('play');
    expect(m.instance.serialize().t).toBeGreaterThan(0);
  });
  it('lifting during the count stops it', () => {
    const m = started(['Ann', 'Bo']);
    m.down(1, 100, 580);
    m.down(2, ...m.spots[1]);
    m.up(2);
    m.frames(COUNT + 10);
    expect(m.stage.dataset.mode).toBe('wait');
    expect(m.instance.serialize()).toMatchObject({ phase: 'ready', t: 0 });
  });
  const running = (names: string[], choice?: object) => {
    const m = started(names, choice);
    names.forEach((_, i) => m.down(i + 1, ...((names.length === 1 ? [200, 580] : m.spots[i]!) as readonly [number, number])));
    m.frames(COUNT);
    expect(m.stage.dataset.mode).toBe('play');
    return m;
  };
  it('a thumb that is back at once loses nothing; one that stays away stops everything', () => {
    const m = running(['Ann', 'Bo']);
    m.up(1);
    m.frames(GRACE - 4);
    m.down(9, 100, 580);
    m.frames(GRACE + 10);
    expect(m.stage.dataset.mode).toBe('play');
    // The browser took the finger, e.g. for its own gesture.
    m.up(9, 'pointercancel');
    m.frames(GRACE + 4);
    expect(m.stage.dataset.mode).toBe('wait');
    expect(m.idle()).toBe(true);
    const t = m.instance.serialize().t;
    expect(m.q('headline')!.textContent).toBe('Paused');
    // All of them put it down anew.
    m.down(10, 100, 580);
    expect(m.stage.dataset.mode).toBe('wait');
    m.up(2);
    m.down(11, ...m.spots[1]);
    expect(m.stage.dataset.mode).toBe('count');
    expect(m.instance.serialize().t).toBe(t);
  });
  it('the thread turns to where the thumb points, on the screen of the person', () => {
    const m = running(['Ann'], alone);
    m.move(1, 200, 540);
    m.frames(150);
    expect(m.instance.serialize().lines[0]!.h).toBeCloseTo(27000, -3);
  });
  it('left and right are those of the person opposite', () => {
    const m = running(['Ann', 'Bo'], { computers: 0, goal: 'fun', steering: 'slide' });
    const before = m.instance.serialize().lines.map((l) => l.h);
    m.move(1, m.spots[0][0] + 40, m.spots[0][1]);
    m.move(2, m.spots[1][0] + 40, m.spots[1][1]);
    m.frames(12);
    const after = m.instance.serialize().lines.map((l) => l.h);
    const turned = after.map((h, i) => ((h - before[i]! + 54000) % 36000) - 18000);
    expect(turned[0]).toBeGreaterThan(500);
    expect(turned[1]).toBeLessThan(-500);
  });
  it('the pause button stops, and a hidden page does', () => {
    const m = running(['Ann'], alone);
    m.q('pause')!.click();
    expect(m.stage.dataset.mode).toBe('wait');
    m.down(3, 200, 580);
    m.frames(COUNT);
    expect(m.stage.dataset.mode).toBe('play');
    m.instance.pause();
    expect(m.stage.dataset.mode).toBe('wait');
    m.instance.resume();
    expect(m.stage.dataset.mode).toBe('wait');
  });
});

describe('keys', () => {
  it('two people at one keyboard', () => {
    const m = mount(['Ann', 'Bo'], { fingers: 0, choice: { computers: 0, goal: 'fun' } });
    m.q('start')!.click();
    expect(m.q('told-1')!.textContent).toBe('Keys A and D');
    expect(m.q('told-2')!.textContent).toBe('Keys ← and →');
    m.key('keydown', 'd');
    m.key('keyup', 'd');
    expect(m.stage.dataset.mode).toBe('wait');
    m.key('keydown', 'ArrowLeft');
    m.key('keyup', 'ArrowLeft');
    m.frames(COUNT);
    expect(m.stage.dataset.mode).toBe('play');
    const before = m.instance.serialize().lines.map((l) => l.h);
    m.key('keydown', 'd');
    m.key('keydown', 'ArrowLeft');
    m.frames(10);
    const turned = m.instance.serialize().lines.map((l, i) => ((l.h - before[i]! + 54000) % 36000) - 18000);
    expect(turned[0]).toBeGreaterThan(500);
    expect(turned[1]).toBeLessThan(-500);
    m.key('keydown', 'p');
    expect(m.stage.dataset.mode).toBe('wait');
    // One press for everybody.
    m.q('go')!.click();
    expect(m.stage.dataset.mode).toBe('count');
  });
  it('one person has the arrows as well', () => {
    const m = mount(['Ann'], { fingers: 0, choice: alone });
    m.q('start')!.click();
    m.key('keydown', 'ArrowRight');
    expect(m.stage.dataset.mode).toBe('count');
  });
});

describe('the end of a round', () => {
  /** Ann is about to hit the edge, Bo has all the room. */
  const last = (points: number[], goal: 'fun' | 'short') => {
    const s = table([{ x: 97, y: 40 }, { x: 10, y: 100 }], { goal });
    s.points = points;
    const m = mount(['Ann', 'Bo']);
    m.instance.restore(s);
    expect(m.stage.dataset).toMatchObject({ mode: 'wait', phase: 'running' });
    m.down(1, ...m.spots[0]);
    m.down(2, ...m.spots[1]);
    m.frames(COUNT + 60);
    return m;
  };
  it('first the cloth, then the points, then the next round when all are ready again', () => {
    const m = last([0, 0], 'fun');
    expect(m.instance.serialize()).toMatchObject({ phase: 'over', points: [0, 1] });
    expect(m.q('told-1')!.textContent).toBe('Edge');
    expect(m.q('scores')).toBeNull();
    m.frames(90);
    expect(m.q('scores')!.textContent).toContain('1 (+1)');
    expect(m.q('headline')!.textContent).toBe('Round 1 is over');
    // Thumbs that still lie there do not start anything; neither does a press in the first moment.
    m.frames(200);
    expect(m.instance.serialize().round).toBe(1);
    m.up(1);
    m.down(3, ...m.spots[0]);
    m.up(2);
    m.pass(BREATH + 1);
    m.down(4, ...m.spots[1]);
    expect(m.instance.serialize().round).toBe(1);
    m.up(3);
    m.down(5, ...m.spots[0]);
    expect(m.instance.serialize()).toMatchObject({ round: 2, phase: 'ready', points: [0, 1] });
    expect(m.stage.dataset.mode).toBe('count');
    expect(m.ctx.results).toEqual([]);
  });
  it('tells the host once that the game is over, and calls nobody a loser', () => {
    const m = last([0, 3], 'short');
    m.frames(90);
    expect(m.instance.serialize().phase).toBe('done');
    expect(m.ctx.results).toEqual([{ outcome: 'completed', stats: { rounds: 1 } }]);
    expect(m.q('first')!.textContent).toBe('P2 has the most points.');
    m.frames(50);
    m.instance.pause();
    expect(m.ctx.results).toHaveLength(1);
  });
  it('a game that is closed at that moment has ended all the same', () => {
    const m = last([0, 3], 'short');
    expect(m.ctx.results).toEqual([]);
    m.instance.pause();
    expect(m.ctx.results).toHaveLength(1);
  });
  it('can be ended whenever everybody has had enough', () => {
    const m = last([0, 0], 'fun');
    m.frames(90);
    m.q('finish')!.click();
    expect(m.ctx.results).toHaveLength(1);
    expect(m.instance.serialize().phase).toBe('done');
  });
});

describe('other sizes and languages', () => {
  it('a round begun on another shape keeps its cloth', () => {
    const s = table([{ x: 50, y: 40 }, { x: 10, y: 100 }]);
    const m = mount(['Ann', 'Bo']);
    m.instance.restore(s);
    expect(m.instance.serialize()).toEqual(s);
    const cloth = m.root.querySelector<HTMLElement>('.wp-td__cloth')!;
    expect(parseFloat(cloth.style.height) / parseFloat(cloth.style.width)).toBeCloseTo(1.4, 2);
    expect(s.lines[0]!.x).toBe(50 * FINE);
  });
  it('the table is not mirrored, its texts are', () => {
    const m = mount(['Ann'], { locale: 'ar', choice: alone });
    m.q('start')!.click();
    expect(m.q('overlay')!.dir).toBe('rtl');
    expect(m.root.querySelector<HTMLElement>('.wp-td__inner')!.dir).toBe('rtl');
    expect(m.ctx.missingKeys).toEqual([]);
  });
  it('has every text in every language', () => {
    expect(new Set(ROW_LENGTHS)).toEqual(new Set([0]));
    expect(ROW_LENGTHS).toHaveLength(16);
  });
});
