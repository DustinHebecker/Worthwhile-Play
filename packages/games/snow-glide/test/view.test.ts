// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import type { GameInstance } from '@wp/game-core';
import { createTestContext } from '@wp/testing';
import game from '../src/index';
import type { SnowRenderer } from '../src/render3d';
import { mountainOf } from '../src/mountains';
import { COUNTDOWN, isSettled, newRun, type RunState } from '../src/rules';
import { createSnowGlide, formatClock, RESUME_SECONDS } from '../src/view';
import { at, away } from './run';

const mounted: GameInstance<RunState>[] = [];
afterEach(() => mounted.splice(0).forEach((m) => m.dispose()));
/** Web Audio that only counts. */
function fakeAudio() {
  const log = { made: 0, suspended: 0, closed: 0, started: 0 };
  const param = () => ({ value: 0, setTargetAtTime: () => undefined, setValueAtTime: () => undefined, linearRampToValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined });
  const node = () => ({ gain: param(), frequency: param(), Q: param(), playbackRate: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), connect: () => undefined, disconnect: () => undefined, start: () => void log.started++, stop: () => undefined });
  class Context {
    currentTime = 0;
    sampleRate = 800;
    state = 'running';
    destination = node();
    createGain = node;
    createBiquadFilter = node;
    createOscillator = node;
    createBufferSource = node;
    createDynamicsCompressor = node;
    createBuffer = (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n) });
    constructor() {
      log.made++;
    }
    resume = () => Promise.resolve();
    suspend = () => Promise.resolve(void log.suspended++);
    close = () => Promise.resolve(void log.closed++);
  }
  return { log, ctor: Context as never };
}
/** A gamepad whose stick and buttons the test moves. */
function plugIn() {
  const pad = { connected: true, axes: [0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })) };
  const pads: (typeof pad)[] = [pad];
  Object.defineProperty(navigator, 'getGamepads', { value: () => pads, configurable: true });
  return { pad, hold: (i: number, on: boolean) => void (pad.buttons[i] = { pressed: on, value: Number(on) }), pullOut: () => {
    pads.length = 0;
    window.dispatchEvent(new Event('gamepaddisconnected'));
  } };
}
afterEach(() => void Reflect.deleteProperty(navigator, 'getGamepads'));
function mount() {
  const sound = fakeAudio();
  const calls = { renders: 0, cuts: 0, disposed: 0, others: 0, names: [] as (string | undefined)[] };
  let queue: ((now: number) => void)[] = [];
  let now = 1000;
  const renderer: SnowRenderer = { canvas: document.createElement('canvas'), render: (_p, _c, _a, scene) => {
    calls.renders++;
    calls.others = scene.others?.length ?? 0;
  }, resize: () => undefined, setQuality: () => undefined, cut: () => void calls.cuts++, dispose: () => void calls.disposed++, triangles: () => 0 };
  const ctx = createTestContext(game as never);
  const instance = createSnowGlide(ctx.context, { createRenderer: (_m, o) => {
    calls.names = (o.others ?? []).map((x) => x.name);
    return renderer;
  }, schedule: (fn) => queue.push(fn), cancel: () => void (queue = []), audio: sound.ctor });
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
  return { ctx, sound: sound.log, calls, instance, frames, q, key, pointer };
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
    expect(m.q('hud-notice')!.textContent).toBe('Edge in 100\u00a0m: glider!');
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
    expect(k.q('hud-notice')!.textContent).toMatch(/^Swing! \+\d\skm\/h$/);
  });
  it('offers every mountain with its picture and says what it is like', () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    expect(m.q('choose-mountain')!.querySelectorAll('svg')).toHaveLength(6);
    m.q('choose-mountain')!.querySelector<HTMLInputElement>('input[value="dunes"]')!.click();
    expect(m.q('about-mountain')!.textContent).toContain('oasis');
    expect(m.instance.serialize().mountain).toBe('dunes');
    m.q('menu-tricks')!.click();
    expect(m.q('menu')!.querySelectorAll('li svg')).toHaveLength(7);
  });
  it('writes clocks', () => {
    expect([formatClock(0), formatClock(90), formatClock(3661)]).toEqual(['0:00.00', '0:01.50', '1:01.02']);
  });
});

describe('sound', () => {
  it('makes no audio before a press, and none at all while it is off', () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    expect(m.sound.made).toBe(0);
    m.q('menu-settings')!.click();
    m.q('choose-sound')!.querySelector<HTMLInputElement>('input[value="off"]')!.click();
    expect(m.ctx.preferences.get('sound')).toBe('off');
    m.q('menu-back')!.click();
    m.q('start')!.click();
    m.frames(COUNTDOWN + 60);
    expect(m.sound.made).toBe(0);
  });
  it('sounds during the run, rests in the pause and ends with the game', async () => {
    const m = running();
    expect(m.sound.made).toBe(1);
    const count = m.sound.started;
    m.key('keydown', ' ');
    m.frames(90);
    expect(m.sound.started).toBeGreaterThan(count);
    m.q('pause')!.click();
    await new Promise((r) => setTimeout(r, 300));
    expect(m.sound.suspended).toBe(1);
    m.instance.dispose();
    expect(m.sound.closed).toBe(1);
  });
  it('M and the button switch it, say so, and bring back the chosen level', () => {
    const m = mount();
    m.ctx.context.preferences!.set('sound', 'quiet');
    m.instance.newGame({ seed: 4 });
    m.q('start')!.click();
    m.frames(COUNTDOWN + 2);
    m.key('keydown', 'm');
    expect(m.q('sound')!.classList.contains('is-off')).toBe(true);
    expect(m.q('sound')!.getAttribute('aria-label')).toBe('Sound: Off');
    m.q('sound')!.click();
    expect(m.q('sound')!.getAttribute('aria-label')).toMatch(/^Sound: (Normal|Quiet)$/);
    expect(document.activeElement).toBe(m.q('stage'));
  });
});

describe('gamepad', () => {
  it('steers, jumps once per press, and leaves the keys their say', () => {
    const { pad, hold } = plugIn();
    const m = running();
    m.frames(60);
    pad.axes = [1, 0];
    m.frames(20);
    expect(m.instance.serialize().body.lean).toBeLessThan(-0.5);
    pad.axes = [0, 0];
    m.frames(30);
    hold(0, true);
    m.frames(3);
    expect(m.instance.serialize().body.ground).toBe(false);
    const wing = m.instance.serialize().body.wing;
    m.frames(3);
    expect(m.instance.serialize().body.wing).toBe(wing);
  });
  it('pauses, goes on and starts from its buttons, also while nothing moves', async () => {
    const { hold } = plugIn();
    const m = running();
    hold(9, true);
    m.frames(2);
    expect(m.q('continue-run')).not.toBeNull();
    hold(9, false);
    await new Promise((r) => setTimeout(r, 120));
    hold(0, true);
    await new Promise((r) => setTimeout(r, 120));
    expect(m.q('continue-run')).toBeNull();
    const clock = m.instance.serialize().clock;
    m.frames(RESUME_SECONDS * 60 + 30);
    expect(m.instance.serialize().clock).toBeGreaterThan(clock);
  });
  it('pulled out, the run waits', () => {
    const { pullOut } = plugIn();
    const m = running();
    m.frames(10);
    pullOut();
    expect(m.q('continue-run')).not.toBeNull();
  });
});

describe('race', () => {
  const racing = () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    m.q('choose-mode')!.querySelector<HTMLInputElement>('input[value="race"]')!.click();
    return m;
  };
  it('asks how fast the others are only where it matters, and remembers it', () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    expect(m.q('choose-level')!.hidden).toBe(true);
    m.q('choose-mode')!.querySelector<HTMLInputElement>('input[value="race"]')!.click();
    expect(m.q('choose-level')!.hidden).toBe(false);
    m.q('choose-level')!.querySelector<HTMLInputElement>('input[value="easy"]')!.click();
    expect(m.instance.serialize()).toMatchObject({ mode: 'race', level: 'easy' });
    expect(m.instance.serialize().rivals).toHaveLength(3);
    expect(m.ctx.preferences.get('setup')).toMatchObject({ mode: 'race', level: 'easy' });
  });
  it('shows the place and who is next, and draws the others', () => {
    const m = racing();
    m.q('start')!.click();
    m.frames(COUNTDOWN + 240);
    expect(m.q('hud-place')!.textContent).toMatch(/^Place [1-4]\/4$/);
    expect(m.q('hud-lanterns')!.textContent).toMatch(/^(Nilo|Tilda|Odo) \d+\sm (ahead|behind)$/);
    expect(m.calls.others).toBe(3);
    expect(m.calls.names).toEqual(['Nilo', 'Tilda', 'Odo']);
  });
  it('has no place without others', () => {
    const m = running();
    expect(m.q('hud-place')!.hidden).toBe(true);
    expect(m.q('hud-lanterns')!.textContent).toMatch(/^Lanterns/);
    expect(m.calls.others).toBe(0);
  });
  it('ends with place and order; the times of who is still on the way follow', () => {
    const m = racing();
    const s = away({ mode: 'race', help: 'free' });
    const { def } = mountainOf('lights');
    const lit = def.lanterns.slice(1).map(() => 0);
    m.instance.restore({ ...s, body: { ...at(s, def.end - 2, 0).body, v: [12, 0, -3] }, lit, rivals: s.rivals.map((r, i) => ({ ...r, body: at(s, def.end - 60 - 5 * i, 0).body, lit })) });
    m.q('continue-run')!.click();
    m.frames(RESUME_SECONDS * 60 + 20);
    expect(m.q('overlay')!.querySelector('h2')!.textContent).toBe('Place 1 of 4');
    m.frames(60);
    const rows = [...m.q('order')!.querySelectorAll('li')].map((li) => li.textContent);
    expect(rows).toHaveLength(4);
    expect(rows[0]).toMatch(/^Mika \(you\)0:/);
    for (const row of rows.slice(1)) expect(row).toMatch(/\d:\d\d\.\d\d$/);
    expect(isSettled(m.instance.serialize())).toBe(true);
    m.q('again')!.click();
    expect(m.instance.serialize()).toMatchObject({ mode: 'race', phase: 'countdown', seed: newRun({ seed: s.seed + 1 }).seed });
  });
});

describe('the gauge', () => {
  it('shows speed, trend and cause while riding, and helps to find out by trying', () => {
    const m = running();
    expect(m.q('gauge')!.hidden).toBe(false);
    m.frames(240);
    expect(m.q('hud-speed')!.textContent).toMatch(/^\d+ km\/h$/);
    m.key('keydown', 'ArrowUp');
    m.frames(150);
    expect(m.q('why-up')!.textContent).toBe('▲ Crouching');
    expect(m.q('trend')!.textContent).toMatch(/^▲/);
    expect(m.q('gauge')!.classList.contains('is-faster')).toBe(true);
    m.key('keyup', 'ArrowUp');
    m.key('keydown', 'ArrowDown');
    m.frames(45);
    expect(m.q('why-down')!.textContent).toBe('▼ Braking');
    expect(m.q('trend')!.textContent).toMatch(/^▼/);
    expect(m.q('gauge')!.classList.contains('is-slower')).toBe(true);
  });
  it('says that the hand brakes while the player does nothing', () => {
    const m = running();
    m.frames(600);
    expect(m.q('why-down')!.textContent).toBe('▼ Help brakes');
    m.key('keydown', 'ArrowDown');
    m.frames(60);
    expect(m.q('why-down')!.textContent).toBe('▼ Braking');
  });
  it('names the ground in the words of the place', () => {
    const m = mount();
    const s = away({ mountain: 'dunes', help: 'free' });
    m.instance.restore(at(s, 60, 21, { v: [14, 0, -3] }));
    m.q('continue-run')!.click();
    m.frames(RESUME_SECONDS * 60 + 40);
    expect(m.q('why-down')!.textContent).toBe('▼ Deep sand');
  });
  it('is not there while counting, in the pause and in the menu', () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    m.q('start')!.click();
    m.frames(5);
    expect(m.q('gauge')!.hidden).toBe(true);
    m.frames(COUNTDOWN);
    m.q('pause')!.click();
    expect(m.q('gauge')!.hidden).toBe(true);
  });
});
