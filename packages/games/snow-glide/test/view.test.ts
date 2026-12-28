// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import type { GameInstance } from '@wp/game-core';
import { createTestContext } from '@wp/testing';
import game from '../src/index';
import type { SnowRenderer } from '../src/render3d';
import { COUNTDOWN, type RunState } from '../src/rules';
import { createSnowGlide, formatClock, RESUME_SECONDS } from '../src/view';
import { at, away } from './run';

const mounted: GameInstance<RunState>[] = [];
afterEach(() => mounted.splice(0).forEach((m) => m.dispose()));
function mount() {
  const calls = { renders: 0, cuts: 0, disposed: 0 };
  let queue: ((now: number) => void)[] = [];
  let now = 1000;
  const renderer: SnowRenderer = { canvas: document.createElement('canvas'), render: () => void calls.renders++, resize: () => undefined, setQuality: () => undefined, cut: () => void calls.cuts++, dispose: () => void calls.disposed++, triangles: () => 0 };
  const ctx = createTestContext(game as never);
  const instance = createSnowGlide(ctx.context, { createRenderer: () => renderer, schedule: (fn) => queue.push(fn), cancel: () => void (queue = []) });
  mounted.push(instance);
  const frames = (n: number) => {
    for (let i = 0; i < n; i++) {
      const q = queue;
      queue = [];
      now += 1000 / 60 + 0.001;
      for (const fn of q) fn(now);
    }
  };
  const q = <T extends HTMLElement = HTMLElement>(id: string) => ctx.context.root.querySelector<T>(`[data-testid="${id}"]`);
  const key = (type: 'keydown' | 'keyup', k: string) => q('stage')!.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true }));
  const pointer = (type: string, id: number, x: number, y: number) => q('pad')!.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }), { pointerId: id, pointerType: 'touch' }));
  return { ctx, calls, instance, frames, q, key, pointer };
}
const running = () => {
  const m = mount();
  m.instance.newGame({ seed: 4 });
  m.q('start')!.click();
  m.frames(COUNTDOWN + 2);
  return m;
};

describe('view', () => {
  it('goes from the menu over the countdown onto the slope', () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    expect(m.q('stage')!.hidden).toBe(true);
    m.q('start')!.click();
    expect(m.q('menu')!.hidden).toBe(true);
    expect(m.q('countdown')!.textContent).toBe('3');
    m.frames(COUNTDOWN + 120);
    expect(m.instance.serialize().phase).toBe('running');
    expect(m.q('overlay')!.hidden).toBe(true);
    expect(m.q('hud-speed')!.textContent).toMatch(/^\d+ km\/h$/);
    expect(m.q('hud-ground')!.textContent).toBe('Piste');
  });
  it('remembers figure, gear and help from their pages', () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    m.q('menu-figure')!.click();
    m.q('choose-gear')!.querySelector<HTMLInputElement>('input[value="board"]')!.click();
    m.q('choose-figure')!.querySelector<HTMLInputElement>('input[value="odo"]')!.click();
    m.q('menu-back')!.click();
    expect(document.activeElement).toBe(m.q('menu-figure'));
    m.q('menu-settings')!.click();
    m.q('choose-help')!.querySelector<HTMLInputElement>('input[value="free"]')!.click();
    expect(m.instance.serialize()).toMatchObject({ gear: 'board', figure: 'odo', help: 'free' });
    expect(m.ctx.preferences.get('setup')).toMatchObject({ gear: 'board', figure: 'odo', help: 'free' });
  });
  it('steers with keys and with the left thumb; right on the screen is right', () => {
    const m = running();
    m.frames(60);
    m.key('keydown', 'ArrowRight');
    m.frames(20);
    expect(m.instance.serialize().body.lean).toBeLessThan(-0.5);
    m.key('keyup', 'ArrowRight');
    m.pointer('pointerdown', 5, -30, 100);
    m.pointer('pointermove', 5, -130, 100);
    m.frames(20);
    expect(m.instance.serialize().body.lean).toBeGreaterThan(0.5);
  });
  it('jumps by button, space and a tap on the right', () => {
    for (const how of [(m: ReturnType<typeof running>) => m.q('deed')!.click(), (m: ReturnType<typeof running>) => m.key('keydown', ' '), (m: ReturnType<typeof running>) => m.pointer('pointerdown', 9, 40, 10)]) {
      const m = running();
      m.frames(60);
      expect(m.q('deed')!.textContent).toBe('Jump');
      how(m);
      m.frames(2);
      expect(m.instance.serialize().body.ground).toBe(false);
    }
  });
  it('pauses, and goes on after three seconds', () => {
    const m = running();
    m.key('keydown', 'p');
    const held = m.instance.serialize();
    m.frames(30);
    expect(m.instance.serialize()).toEqual(held);
    expect(document.activeElement).toBe(m.q('continue-run'));
    m.q('continue-run')!.click();
    m.frames(RESUME_SECONDS * 60 - 5);
    expect(m.instance.serialize()).toEqual(held);
    m.frames(20);
    expect(m.instance.serialize().clock).toBeGreaterThan(held.clock);
  });
  it('restores a run paused, also under the glider', () => {
    const m = mount();
    const base = at(away(), 700, 0);
    const s: RunState = { ...base, clock: 1900, body: { ...base.body, ground: false, wing: true, p: [700, base.body.p[1], base.body.p[2] + 30], v: [14, 0, -2] } };
    m.instance.restore(s);
    expect(m.q('continue-run')).not.toBeNull();
    m.frames(30);
    expect(m.instance.serialize()).toEqual(s);
  });
  it('tells of the edge in words', () => {
    const m = mount();
    m.instance.restore(at(away(), 463, 0));
    expect(m.q('hud-notice')!.textContent).toBe('Edge in 100 m: glider!');
    // The number of the countdown takes its place.
    m.q('continue-run')!.click();
    expect(m.q('countdown')!.textContent).toBe('3');
    expect(m.q('hud-notice')!.hidden).toBe(true);
    m.frames(RESUME_SECONDS * 60 + 5);
    expect(m.q('hud-notice')!.hidden).toBe(false);
  });
  it('shows time and best time in the village and never starts again by itself', () => {
    const m = mount();
    m.instance.restore(at(away(), 1495, 0, { v: [15, 0, 0] }));
    m.q('continue-run')!.click();
    m.frames(RESUME_SECONDS * 60 + 60);
    expect(m.instance.serialize().phase).toBe('finished');
    expect(m.q('result-time')!.textContent).toMatch(/^Your time: \d:\d\d\.\d\d$/);
    expect(m.ctx.preferences.get('best')).toEqual({ 'lights@2/ski': m.instance.serialize().clock });
    m.frames(600);
    expect(m.instance.serialize().phase).toBe('finished');
  });
  it('fills the screen if the option says so; leaving by the button counts for this run only', () => {
    const m = mount();
    m.ctx.preferences.set('fullscreen', 'on');
    m.instance.newGame({ seed: 4 });
    const full = () => m.q('stage')!.classList.contains('is-full');
    m.q('start')!.click();
    expect(full()).toBe(true);
    m.q('fullscreen')!.click();
    m.key('keydown', 'p');
    m.q('continue-run')!.click();
    expect(full()).toBe(false);
    expect(m.ctx.preferences.get('fullscreen')).toBe('on');
    m.key('keydown', 'p');
    m.q('end-run')!.click();
    m.q('again')!.click();
    expect(full()).toBe(true);
  });
  it('tells where one may fly beside the piste, and of speed won with the legs', () => {
    const m = mount();
    m.instance.restore(at(away({ mountain: 'gorge', help: 'free' }), 200, 0));
    expect(m.q('hud-notice')!.textContent).toBe('To the right: into the gorge');
    const k = mount();
    k.instance.restore({ ...at(away({ mountain: 'mats', help: 'free' }), 143, 0, { v: [15, 0, -4] }) });
    k.q('continue-run')!.click();
    k.frames(RESUME_SECONDS * 60 + 2);
    k.key('keydown', 'ArrowUp');
    k.frames(30);
    k.key('keyup', 'ArrowUp');
    k.frames(24);
    expect(k.q('hud-notice')!.textContent).toMatch(/^Swing! \+\d km\/h$/);
  });
  it('offers every mountain with its picture and says what it is like', () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    expect(m.q('choose-mountain')!.querySelectorAll('svg')).toHaveLength(6);
    m.q('choose-mountain')!.querySelector<HTMLInputElement>('input[value="dunes"]')!.click();
    expect(m.q('about-mountain')!.textContent).toContain('oasis');
    expect(m.instance.serialize().mountain).toBe('dunes');
    m.q('menu-tricks')!.click();
    expect(m.q('menu')!.querySelectorAll('li svg')).toHaveLength(6);
  });
  it('writes clocks', () => {
    expect([formatClock(0), formatClock(90), formatClock(3661)]).toEqual(['0:00.00', '0:01.50', '1:01.02']);
  });
});
