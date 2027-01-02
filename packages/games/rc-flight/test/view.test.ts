// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GameInstance } from '@wp/game-core';
import { createTestContext } from '@wp/testing';
import { FIGURES } from '../src/figures';
import game from '../src/index';
import { axesOf, headingOf, length } from '../src/math';
import type { FlightRenderer } from '../src/render3d';
import { COUNTDOWN, newFlight, placeOf, type FlightState } from '../src/rules';
import { BANNER_SECONDS, createRcFlight, formatClock, formatTime, HELP_SECONDS, RESUME_SECONDS, SAVE_EVERY } from '../src/view';
import { aloft } from './fly';

const mounted: GameInstance<FlightState>[] = [];
afterEach(() => mounted.splice(0).forEach((m) => m.dispose()));

/** An audio context that only counts: every node takes every connection and value. */
function fakeAudio() {
  const log = { made: 0, resumed: 0, suspended: 0, closed: 0, started: 0 };
  const param = () => ({ value: 0, setTargetAtTime: () => undefined, setValueAtTime: () => undefined, linearRampToValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined });
  const node = () => ({ gain: param(), frequency: param(), Q: param(), detune: param(), pan: param(), playbackRate: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), connect: () => undefined, disconnect: () => undefined, start: () => void log.started++, stop: () => undefined });
  class Context {
    currentTime = 0;
    sampleRate = 800;
    state = 'running';
    destination = node();
    createGain = node;
    createBiquadFilter = node;
    createOscillator = node;
    createBufferSource = node;
    createStereoPanner = node;
    createDynamicsCompressor = node;
    createBuffer = (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n) });
    constructor() {
      log.made++;
    }
    resume = () => Promise.resolve(void log.resumed++);
    suspend = () => Promise.resolve(void log.suspended++);
    close = () => Promise.resolve(void log.closed++);
  }
  return { log, ctor: Context as never };
}

function mount(slow = false) {
  const sound = fakeAudio();
  const calls = { renders: 0, cuts: 0, cameras: [] as string[], levels: [] as number[], disposed: 0, at: { x: 0, y: 0, ahead: true } };
  let queue: ((now: number) => void)[] = [];
  let now = 1000;
  const renderer: FlightRenderer = {
    canvas: document.createElement('canvas'),
    render: () => void calls.renders++,
    resize: () => undefined,
    setQuality: (q) => void calls.levels.push(q.resolution),
    setCamera: (m) => void calls.cameras.push(m),
    cut: () => void calls.cuts++,
    where: () => calls.at,
    dispose: () => void calls.disposed++
  };
  const ctx = createTestContext(game as never);
  const instance = createRcFlight(ctx.context, { createRenderer: () => renderer, schedule: (fn) => queue.push(fn), cancel: () => void (queue = []), audio: sound.ctor });
  mounted.push(instance);
  const frames = (n: number) => {
    for (let i = 0; i < n; i++) {
      const q = queue;
      queue = [];
      now += slow ? 50 : 1000 / 60 + 0.001;
      for (const fn of q) fn(now);
    }
  };
  const q = <T extends HTMLElement = HTMLElement>(id: string) => ctx.context.root.querySelector<T>(`[data-testid="${id}"]`);
  const key = (type: 'keydown' | 'keyup', k: string) => q('stage')!.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true }));
  const pointer = (type: string, id: number, x: number, y: number) => q('pad')!.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }), { pointerId: id, pointerType: 'touch' }));
  return { ctx, sound: sound.log, calls, instance, frames, q, key, pointer, pending: () => queue.length };
}
const flying = (slow = false) => {
  const m = mount(slow);
  m.instance.newGame({ seed: 4 });
  m.q('start')!.click();
  m.frames(COUNTDOWN + 2);
  return m;
};

/** `announce` speaks a moment later. */
const said = () => new Promise((r) => setTimeout(r, 50));

describe('start', () => {
  it('shows the menu, then counts down and flies', async () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    expect(m.q('menu')!.hidden).toBe(false);
    expect(m.q('stage')!.hidden).toBe(true);
    m.q('start')!.click();
    expect(m.q('menu')!.hidden).toBe(true);
    expect(m.q('countdown')!.textContent).toBe('3');
    m.frames(COUNTDOWN + 2);
    expect(m.instance.serialize().phase).toBe('flying');
    expect(m.q('overlay')!.hidden).toBe(true);
    await said();
    expect(m.q('live')!.textContent).toBe('In the air');
    expect(m.q('hud-speed')!.textContent).toMatch(/^\d+ km\/h$/);
  });
  it('uses and remembers the chosen help and stick direction', () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    // Help is on the first page, with what it means.
    expect(m.q('assist-about')!.textContent).toContain('No loops');
    m.q('choose-assist')!.querySelector<HTMLInputElement>('input[value="helped"]')!.click();
    expect(m.q('assist-about')!.textContent).toContain('loops, rolls');
    m.q('menu-options')!.click();
    expect(m.q('choose-pitch')!.querySelector<HTMLInputElement>('input:checked')!.value).toBe('inverted');
    m.q('choose-pitch')!.querySelector<HTMLInputElement>('input[value="normal"]')!.click();
    m.q('menu-back')!.click();
    expect(document.activeElement).toBe(m.q('menu-options'));
    expect(m.instance.serialize().assist).toBe('helped');
    expect(m.ctx.preferences.get('setup')).toEqual({ place: 'bridges', mode: 'free', plane: 'trainer', assists: { trainer: 'helped' }, stunt: 'helped', skill: 'medium', rivals: 3, time: 'day', weather: 'clear', mission: 'parcel', flyer: 'trainer' });
    expect(m.ctx.preferences.get('invert')).toBe(false);
    m.q('start')!.click();
    m.frames(COUNTDOWN + 180);
    const before = m.instance.serialize().body.p[2];
    m.key('keydown', 'ArrowDown');
    m.frames(40);
    expect(m.instance.serialize().body.p[2]).toBeLessThan(before);
  });
  it('offers each aircraft with the help that suits it', () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    m.q('menu-planes')!.click();
    m.q('choose-plane')!.querySelector<HTMLInputElement>('input[value="wing"]')!.click();
    m.q('menu-back')!.click();
    expect(m.q('choose-assist')!.querySelector<HTMLInputElement>('input:checked')!.value).toBe('helped');
    expect(m.instance.serialize()).toMatchObject({ plane: 'wing', assist: 'helped' });
  });
  it('has a button of its own for aircraft that hover, and the lever begins where it holds the height', () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    m.q('menu-planes')!.click();
    m.q('choose-plane')!.querySelector<HTMLInputElement>('input[value="tiltrotor"]')!.click();
    m.q('start')!.click();
    m.frames(COUNTDOWN + 60);
    m.key('keydown', 'w');
    m.frames(20);
    m.key('keyup', 'w');
    expect(m.q('device')!.textContent).toBe('Hover');
    m.q('device')!.click();
    m.frames(200);
    expect(m.instance.serialize()).toMatchObject({ on: true, tilt: 1, throttle: 0.45 });
    expect(m.q('device')!.textContent).toBe('Fly forward');
    expect(m.q('hud-throttle')!.textContent).toBe('holds its height');
    m.key('keydown', 'e');
    expect(m.instance.serialize().on).toBe(false);
    // Throttle cut on the way: the motor still carries it, so it is not called off.
    m.frames(50);
    m.key('keydown', 's');
    m.frames(40);
    expect(m.instance.serialize()).toMatchObject({ on: false, throttle: 0 });
    expect(m.q('hud-throttle')!.textContent).toBe('sinks');
    m.key('keyup', 's');
    m.key('keydown', 'p');
    m.key('keydown', 'e');
    expect(m.instance.serialize().on).toBe(false);
  });
  it('has a button for a landing gear that moves, says where it is, and "Steady" works it by itself', () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    m.instance.restore({ ...aloft({ p: [0, 0, 40], assist: 'helped' }), plane: 'jumbo', self: false });
    m.q('continue-flight')!.click();
    m.frames(200);
    expect(m.q('gear')!.textContent).toBe('Gear up');
    expect(m.q('hud-gear')!.textContent).toBe('Gear is down');
    m.q('gear')!.click();
    m.frames(20);
    expect(m.q('hud-gear')!.textContent).toBe('Gear is moving');
    m.frames(90);
    expect(m.q('hud-gear')!.hidden).toBe(true);
    expect(m.q('gear')!.textContent).toBe('Gear down');
    m.key('keydown', 'g');
    expect(m.instance.serialize()).toMatchObject({ gear: true, self: false });
    // The help "Steady", chosen in flight, takes it over.
    for (let i = 0; i < 3 && m.instance.serialize().assist !== 'steady'; i++) m.key('keydown', 'h');
    m.frames(100);
    expect(m.instance.serialize()).toMatchObject({ assist: 'steady', self: true, wheels: 0 });
    m.key('keydown', 'p');
    m.key('keydown', 'g');
    expect(m.instance.serialize().gear).toBe(false);
    // Aircraft with fixed wheels have neither.
    const n = mount();
    n.instance.newGame({ seed: 4 });
    n.instance.restore(aloft({ p: [0, 0, 40] }));
    n.q('continue-flight')!.click();
    n.frames(200);
    expect([n.q('gear')!.hidden, n.q('hud-gear')!.hidden]).toEqual([true, true]);
  });
  it('shows the tank of the firefighting plane and drops its water', () => {
    const m = mount();
    const s = { ...aloft({ p: [0, 0, 30] }), plane: 'scooper' as const, load: 0.6 };
    m.instance.newGame({ seed: 4 });
    m.instance.restore(s);
    m.q('continue-flight')!.click();
    m.frames(200);
    expect(m.q('hud-tank')!.textContent).toBe('Tank 60\u00a0%');
    m.q('device')!.click();
    m.frames(90);
    expect(m.q('hud-tank')!.textContent).toBe('Tank 0\u00a0%');
    expect(m.q('device')!.hidden).toBe(true);
  });
  it('leaves the passenger aircraft out between the high-rise houses, and says so', () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    m.q('menu-planes')!.click();
    expect(m.q('not-here')).toBeNull();
    m.q('choose-plane')!.querySelector<HTMLInputElement>('input[value="jumbo"]')!.click();
    m.q('menu-back')!.click();
    m.q('choose-place')!.querySelector<HTMLInputElement>('input[value="canyon"]')!.click();
    expect(m.instance.serialize()).toMatchObject({ place: 'canyon', plane: 'trainer' });
    expect(m.q('menu-planes')!.textContent).toContain('Trainer');
    m.q('menu-planes')!.click();
    expect(m.q('choose-plane')!.querySelector('input[value="jumbo"]')).toBeNull();
    expect(m.q('not-here')!.textContent).toContain('high-rise');
    m.q('menu-back')!.click();
    m.q('choose-place')!.querySelector<HTMLInputElement>('input[value="halls"]')!.click();
    expect(m.instance.serialize()).toMatchObject({ place: 'halls', plane: 'jumbo' });
  });
  it('shows help and elevator before the throw and in the pause, where both can be changed', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('coarse') }));
    const m = mount();
    m.instance.newGame({ seed: 4 });
    m.q('start')!.click();
    expect(m.q('overlay-assist')!.textContent).toBe('Help: Steady');
    expect(m.q('overlay-pitch')!.textContent).toBe('Stick down: climbs');
    m.q('overlay-pitch')!.click();
    expect(m.q('overlay-pitch')!.textContent).toBe('Stick down: dives');
    expect(document.activeElement).toBe(m.q('overlay-pitch'));
    expect(m.ctx.preferences.get('invert')).toBe(false);
    m.q('overlay-assist')!.click();
    expect(m.q('overlay-assist')!.textContent).toBe('Help: Helped');
    expect(m.instance.serialize().assist).toBe('helped');
    m.q('throw')!.click();
    m.frames(COUNTDOWN + 30);
    m.q('pause')!.click();
    expect(m.q('overlay-assist')!.textContent).toBe('Help: Helped');
    expect(m.q('pad')!.textContent).toBe('Throttle');
    vi.unstubAllGlobals();
  });
});

describe('helicopters and drones', () => {
  const choose = (m: ReturnType<typeof mount>, plane: string) => {
    m.q('menu-planes')!.click();
    m.q('choose-plane')!.querySelector<HTMLInputElement>(`input[value="${plane}"]`)!.click();
    m.q('menu-back')!.click();
  };
  it('stand in a list of their own, as one choice with the aeroplanes', () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    m.q('menu-planes')!.click();
    const [wings, rotors] = [m.q('choose-wings')!, m.q('choose-rotors')!];
    expect([wings, rotors].map((x) => x.querySelector('legend')!.textContent)).toEqual(['Aeroplanes', 'Helicopters and drones']);
    expect([wings, rotors].map((x) => x.querySelectorAll('input').length)).toEqual([17, 9]);
    expect(m.q('apart')!.textContent).toContain('never compete');
    rotors.querySelector<HTMLInputElement>('input[value="crane"]')!.click();
    expect(m.q('choose-plane')!.querySelectorAll('input:checked')).toHaveLength(1);
    expect(m.q('about-plane')!.textContent).toContain('winch');
    expect(m.instance.serialize().plane).toBe('crane');
    wings.querySelector<HTMLInputElement>('input[value="gyro"]')!.click();
    expect(m.q('about-plane')!.textContent).toContain('turns freely');
  });
  it('tell what help means for them, and have no choice of the elevator', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('coarse') }));
    const m = mount();
    m.instance.newGame({ seed: 4 });
    m.q('menu-options')!.click();
    expect(m.q('choose-pitch')).not.toBeNull();
    m.q('menu-back')!.click();
    choose(m, 'heli');
    expect(m.q('assist-about')!.textContent).toContain('stands still in the air');
    m.q('menu-options')!.click();
    expect(m.q('choose-pitch')).toBeNull();
    m.q('menu-back')!.click();
    m.q('start')!.click();
    expect(m.q('throw')!.textContent).toBe('Take off');
    expect(m.q('overlay-pitch')).toBeNull();
    expect(m.q('help')!.textContent).toContain('flies ahead');
    vi.unstubAllGlobals();
  });
  it('fly ahead with the arrow up whatever the elevator does, stop when it is let go, and say what the lever does', () => {
    for (const invert of [true, false]) {
      const m = mount();
      m.instance.newGame({ seed: 4 });
      m.q('menu-options')!.click();
      m.q('choose-pitch')!.querySelector<HTMLInputElement>(`input[value="${invert ? 'inverted' : 'normal'}"]`)!.click();
      m.q('menu-back')!.click();
      choose(m, 'heli');
      m.q('start')!.click();
      m.frames(COUNTDOWN + 2);
      const from = m.instance.serialize().body;
      expect(m.q('hud-throttle')!.textContent).toBe('holds its height');
      m.key('keydown', 'ArrowUp');
      m.frames(90);
      const { p, v } = m.instance.serialize().body;
      // Ahead is where its nose points.
      const h = headingOf(axesOf(from.q));
      expect((p[0] - from.p[0]) * Math.cos(h) + (p[1] - from.p[1]) * Math.sin(h)).toBeGreaterThan(4);
      expect(length(v)).toBeGreaterThan(5);
      m.key('keyup', 'ArrowUp');
      m.frames(200);
      expect(length(m.instance.serialize().body.v)).toBeLessThan(0.5);
      m.key('keydown', 'w');
      m.frames(40);
      expect(m.q('hud-throttle')!.textContent).toBe('climbs');
      m.key('keyup', 'w');
      m.key('keydown', 's');
      m.frames(70);
      expect(m.q('hud-throttle')!.textContent).toBe('sinks');
      // Without help the lever is the lift itself.
      m.key('keyup', 's');
      m.key('keydown', 'h');
      m.key('keydown', 'h');
      m.frames(1);
      expect(m.instance.serialize().assist).toBe('manual');
      expect(m.q('hud-throttle')!.textContent).toMatch(/^Throttle \d+|Motor off/);
    }
  });
  const airborne = (plane: string, presses = 0) => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    choose(m, plane);
    m.q('start')!.click();
    m.frames(COUNTDOWN + 2);
    for (let i = 0; i < presses; i++) m.key('keydown', 'h');
    return m;
  };
  /** Climbs for a moment in each way there is, lets go, and tells lever and climb a while later. */
  const WAYS: Readonly<Record<string, (m: ReturnType<typeof mount>) => void>> = {
    keys: (m) => {
      m.key('keydown', 'w');
      m.frames(45);
      m.key('keyup', 'w');
    },
    ...Object.fromEntries(['pointerup', 'pointercancel', 'lostpointercapture'].map((end) => [end, (m: ReturnType<typeof mount>) => {
      m.pointer('pointerdown', 2, -50, 200);
      m.pointer('pointermove', 2, -50, 110);
      m.frames(45);
      expect(m.instance.serialize().throttle).toBeGreaterThan(0.97);
      m.pointer(end, 2, -50, 110);
    }])),
    gamepad: (m) => {
      const pad = { connected: true, axes: [0, -1, 0, 0], buttons: [] };
      vi.stubGlobal('navigator', { getGamepads: () => [pad] });
      m.frames(45);
      pad.axes = [0, 0, 0, 0];
    }
  };
  it.each(Object.entries(WAYS))('hold their height when the lever is let go, in "Steady" and "Helped": %s', (_, climb) => {
    for (const presses of [0, 1]) {
      const m = airborne('camdrone', presses);
      const from = m.instance.serialize();
      expect(from.assist).toBe(['steady', 'helped'][presses]);
      climb(m);
      expect(m.instance.serialize().body.v[2]).toBeGreaterThan(2);
      m.frames(1);
      // The lever shows it at once.
      expect(m.instance.serialize().throttle).toBe(0.45);
      expect(m.ctx.context.root.querySelector<HTMLElement>('.wp-rcf__lever-fill')!.style.blockSize).toBe('45%');
      expect(m.q('hud-throttle')!.textContent).toBe('holds its height');
      m.frames(90);
      const z = m.instance.serialize().body.p[2];
      m.frames(300);
      expect(Math.abs(m.instance.serialize().body.p[2] - z)).toBeLessThan(0.3);
      vi.unstubAllGlobals();
    }
  });
  it.each(Object.entries(WAYS))('in "Manual", and aeroplanes always, keep the lever where it was left: %s', (_, climb) => {
    for (const [plane, presses] of [['camdrone', 2], ['trainer', 0], ['tiltrotor', 0]] as const) {
      const m = airborne(plane, presses);
      climb(m);
      m.frames(30);
      expect(m.instance.serialize().throttle, plane).toBeGreaterThan(0.8);
      vi.unstubAllGlobals();
    }
  });
  it('begin in the middle when help comes back in flight, also below a thumb that stays down', () => {
    const m = airborne('camdrone', 2);
    m.pointer('pointerdown', 2, -50, 200);
    m.pointer('pointermove', 2, -50, 150);
    m.frames(5);
    expect(m.instance.serialize()).toMatchObject({ assist: 'manual' });
    expect(m.instance.serialize().throttle).toBeGreaterThan(0.7);
    m.q('help-icon')!.click();
    m.frames(1);
    expect(m.instance.serialize()).toMatchObject({ assist: 'steady', throttle: 0.45 });
    // From there the thumb goes on, with a shorter way than a lever that stays.
    m.pointer('pointermove', 2, -50, 100);
    m.frames(1);
    expect(m.instance.serialize().throttle).toBeCloseTo(0.85, 6);
    // Less help, but still help: nothing jumps below the thumb.
    m.q('help-icon')!.click();
    m.frames(1);
    expect(m.instance.serialize()).toMatchObject({ assist: 'helped' });
    expect(m.instance.serialize().throttle).toBeCloseTo(0.85, 6);
  });
  it('climb at once: the lever that springs back is at its end within a third of a second', () => {
    for (const [presses, top] of [[0, 1], [2, 0.7]] as const) {
      const m = airborne('heli', presses);
      m.key('keydown', 'w');
      m.frames(20);
      const { throttle } = m.instance.serialize();
      if (top === 1) expect(throttle).toBe(1);
      else expect(throttle).toBeLessThan(top);
    }
  });
  it('have a best stunt flight of their own', () => {
    const m = mount();
    m.ctx.preferences.set('best', {});
    m.instance.newGame({ seed: 4 });
    m.q('choose-mode')!.querySelector<HTMLInputElement>('input[value="stunt"]')!.click();
    expect(m.q('menu-best')!.textContent).toBe('Aeroplanes: No stunt flight here yet.');
    choose(m, 'racedrone');
    expect(m.q('menu-best')!.textContent).toBe('Helicopters and drones: No stunt flight here yet.');
    m.q('menu-figures')!.click();
    expect(m.q('how-rotors')!.textContent).toContain('"Manual"');
  });
});

describe('controls', () => {
  it('fly with keys', () => {
    const m = flying();
    m.key('keydown', 'ArrowRight');
    m.key('keydown', 'w');
    m.frames(30);
    m.key('keyup', 'ArrowRight');
    m.key('keyup', 'w');
    const s = m.instance.serialize();
    expect(s.body.w[0]).not.toBe(0);
    expect(s.throttle).toBeCloseTo(0.45 + 0.35, 1);
    m.frames(20);
    expect(m.instance.serialize().throttle).toBeCloseTo(s.throttle, 2);
  });
  it('leave the arrow keys to the page while nothing flies', () => {
    const m = flying();
    const taken = () => {
      const e = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
      m.q('stage')!.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(taken()).toBe(true);
    m.key('keydown', 'p');
    expect(taken()).toBe(false);
    m.q('end-flight')!.click();
    expect(taken()).toBe(false);
  });
  it('fly with two thumbs at once; the lever stays where it was left', () => {
    const m = flying();
    // jsdom has no layout: everything right of 0 is the right half, left of it the left one.
    m.pointer('pointerdown', 1, 50, 100);
    m.pointer('pointerdown', 2, -50, 100);
    m.pointer('pointermove', 1, 112, 100);
    m.pointer('pointermove', 2, -50, 49);
    m.frames(20);
    expect(m.instance.serialize().throttle).toBeCloseTo(0.75, 2);
    m.pointer('pointerup', 2, -50, 49);
    m.pointer('pointerup', 1, 112, 100);
    m.frames(5);
    expect(m.instance.serialize().throttle).toBeCloseTo(0.75, 2);
  });
  it('changes the help in the middle of a flight and remembers it', () => {
    const m = flying();
    expect(m.q('assist')!.textContent).toBe('Help: Steady');
    m.key('keydown', 'h');
    expect(m.instance.serialize()).toMatchObject({ phase: 'flying', assist: 'helped' });
    m.q('assist')!.click();
    expect(m.instance.serialize().assist).toBe('manual');
    expect(m.ctx.preferences.get('setup')).toMatchObject({ assists: { trainer: 'manual' }, stunt: 'helped' });
    m.key('keydown', 'h');
    expect(m.instance.serialize().assist).toBe('steady');
  });
  it('has a button for it over the picture, which shows how much help there is, and writes it out for a moment', () => {
    const m = flying();
    const icon = m.q('help-icon')!;
    const dots = () => [...icon.querySelectorAll('circle')].slice(1).filter((c) => c.getAttribute('fill')).length;
    expect([icon.hidden, icon.getAttribute('aria-label'), dots(), m.q('hud-help')!.hidden]).toEqual([false, 'Help: Steady', 2, true]);
    icon.click();
    expect(m.instance.serialize()).toMatchObject({ phase: 'flying', assist: 'helped' });
    m.frames(2);
    expect([icon.getAttribute('aria-label'), dots(), m.q('hud-help')!.hidden, m.q('hud-help')!.textContent]).toEqual(['Help: Helped', 1, false, 'Help: Helped']);
    m.frames(HELP_SECONDS * 60 + 30);
    expect(m.q('hud-help')!.hidden).toBe(true);
    icon.click();
    m.frames(2);
    expect([dots(), m.q('hud-help')!.textContent]).toEqual([0, 'Help: Manual']);
    // In the pause the panel offers it.
    m.key('keydown', 'p');
    expect(icon.hidden).toBe(true);
  });
  it('changes and remembers the view', () => {
    const m = flying();
    m.key('keydown', 'c');
    expect(m.calls.cameras).toEqual(['board']);
    expect(m.ctx.preferences.get('camera')).toBe('board');
    expect(m.q('camera')!.textContent).toContain('on board');
  });
});

describe('pause, save and resume', () => {
  it('stops everything and goes on after a short count', () => {
    const m = flying();
    m.key('keydown', 'p');
    const s = m.instance.serialize();
    m.frames(30);
    expect(m.instance.serialize()).toEqual(s);
    expect(m.pending()).toBe(0);
    m.q('continue-flight')!.click();
    m.frames(60);
    expect(m.instance.serialize()).toEqual(s);
    m.frames(RESUME_SECONDS * 60);
    expect(m.instance.serialize().tick).toBeGreaterThan(s.tick);
  });
  it('restores a flight paused, exactly', () => {
    const m = mount();
    const s = aloft({ bank: 0.3 });
    m.instance.restore(s);
    expect(m.instance.serialize()).toEqual(s);
    expect(m.q('continue-flight')).not.toBeNull();
    m.instance.resume();
    m.frames(30);
    expect(m.instance.serialize()).toEqual(s);
  });
  it('saves regularly in flight', () => {
    const m = flying();
    const n = m.ctx.saveRequests();
    m.frames(SAVE_EVERY + 5);
    expect(m.ctx.saveRequests()).toBeGreaterThan(n);
  });
  it('ends once, with what happened', () => {
    const m = flying();
    m.key('keydown', 'p');
    m.q('end-flight')!.click();
    expect(m.ctx.results).toHaveLength(1);
    expect(m.ctx.results[0]).toMatchObject({ outcome: 'completed', stats: { landings: 0, mishaps: 0 } });
    m.instance.restore(m.instance.serialize());
    expect(m.ctx.results).toHaveLength(1);
    m.q('again')!.click();
    expect(m.instance.serialize()).toMatchObject({ phase: 'held', seed: 5 });
  });
  it('says what happened after a crash and cuts the picture', async () => {
    const m = mount();
    m.instance.restore(aloft({ p: [-40, -52, 12], pitch: -1.2, assist: 'manual' }));
    m.q('continue-flight')!.click();
    m.frames(RESUME_SECONDS * 60 + 60);
    await said();
    expect(m.q('live')!.textContent).toBe('Hard landing');
    const cuts = m.calls.cuts;
    m.frames(90);
    expect(m.calls.cuts).toBe(cuts + 1);
  });
});

describe('timed flight', () => {
  /** A timed flight right before its last gate. */
  const almost = (): FlightState => {
    const { course } = placeOf('bridges');
    const g = course[course.length - 1]!;
    const s = aloft({ p: [g.p[0] - Math.cos(g.h) * 6, g.p[1] - Math.sin(g.h) * 6, g.p[2]], h: g.h });
    return { ...s, mode: 'timed', plane: 'glider', clock: 3000, gates: course.slice(1).map((_, i) => (i + 1) * 100) };
  };
  const go = (m: ReturnType<typeof mount>) => {
    m.instance.restore(almost());
    m.q('continue-flight')!.click();
    m.frames(RESUME_SECONDS * 60 + 60);
  };
  it('is chosen in the menu and shows gate, distance and time', () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    expect(m.q('menu-best')).toBeNull();
    m.q('menu')!.querySelector<HTMLInputElement>('input[value="timed"]')!.click();
    expect(m.q('menu-best')!.textContent).toContain('No time');
    m.q('start')!.click();
    m.frames(COUNTDOWN + 70);
    expect(m.instance.serialize().mode).toBe('timed');
    expect(m.q('hud-gate')!.textContent).toMatch(/^Gate 1\/13 · \d+\u00a0m$/);
    expect(m.q('hud-clock')!.textContent).toBe('Time 0:01');
  });
  it('points to a gate out of view', () => {
    const m = mount();
    m.instance.restore(almost());
    expect(m.q('pointer')!.hidden).toBe(true);
    m.calls.at = { x: 2, y: 0, ahead: true };
    m.q('camera')!.click();
    expect(m.q('pointer')!.hidden).toBe(false);
    expect(m.q('pointer')!.style.left).toBe('93%');
    m.calls.at = { x: -0.2, y: 0, ahead: false };
    m.q('camera')!.click();
    expect(m.q('pointer')!.style.left).toBe('7%');
  });
  it('ends at the last gate: news first, results later, saved flight unchanged', async () => {
    const m = mount();
    go(m);
    const s = m.instance.serialize();
    expect(s).toMatchObject({ phase: 'finished', mode: 'timed' });
    expect(m.ctx.results).toHaveLength(1);
    expect(m.ctx.results[0]!.stats!.timeMs).toBe(Math.round((s.gates[12]! * 1000) / 60));
    expect(m.q('banner')!.textContent).toBe(formatClock(s.gates[12]!));
    await said();
    expect(m.q('live')!.textContent).toContain('All gates flown');
    const drawn = m.calls.renders;
    m.frames(BANNER_SECONDS * 60 + 5);
    expect(m.q('result')!.textContent).toContain('Your first time here');
    expect(document.activeElement).toBe(m.q('again'));
    expect(m.calls.renders).toBeGreaterThan(drawn + 60);
    expect(m.instance.serialize()).toEqual(s);
    expect(m.ctx.preferences.get('best')).toEqual({ 'bridges@3/glider': s.gates[12] });
  });
  it('compares with the best time and keeps the better one', () => {
    const m = mount();
    go(m);
    const first = m.instance.serialize().gates[12]!;
    m.instance.restore({ ...almost(), clock: 4000 });
    m.q('continue-flight')!.click();
    m.frames(RESUME_SECONDS * 60 + 200);
    expect(m.q('result')!.textContent).toContain(`Your best time here: ${formatClock(first)}`);
    expect(m.ctx.preferences.get('best')).toEqual({ 'bridges@3/glider': first });
  });
});

describe('race and stunt flying', () => {
  const pick = (m: ReturnType<typeof mount>, value: string) => m.q('menu')!.querySelector<HTMLInputElement>(`input[value="${value}"]`)!.click();
  it('a race is set up in the menu, tells the host its skill, and shows the place', () => {
    const m = mount();
    m.instance.newGame({ seed: 4, difficulty: 'easy' });
    expect(m.q('choose-rivals')).toBeNull();
    // Without computer pilots there is no strength to tell.
    pick(m, 'story');
    pick(m, 'free');
    expect(m.ctx.difficulties.length).toBeGreaterThan(0);
    expect(m.ctx.difficulties.every((d) => d === undefined)).toBe(true);
    expect(game.settingsOf!(m.instance.serialize())).toEqual({});
    pick(m, 'race');
    pick(m, '2');
    pick(m, 'hard');
    expect(m.ctx.difficulties.at(-1)).toBe('hard');
    m.q('start')!.click();
    m.frames(COUNTDOWN + 30);
    expect(m.instance.serialize()).toMatchObject({ mode: 'race', skill: 'hard' });
    expect(game.settingsOf!(m.instance.serialize())).toEqual({ difficulty: 'hard' });
    expect(m.instance.serialize().rivals).toHaveLength(2);
    expect(m.q('hud-place')!.textContent).toMatch(/^Place [123]\/3$/);
  });
  it('a strength told for a race is taken back by a flight without computer pilots, and told again by a saved race', () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    pick(m, 'race');
    expect(m.ctx.difficulties.at(-1)).toBe('medium');
    pick(m, 'stunt');
    expect(m.ctx.difficulties.at(-1)).toBeUndefined();
    m.instance.restore({ ...newFlight({ seed: 2, mode: 'race', skill: 'hard', rivals: 1 }), phase: 'flying', since: 900, clock: 900 });
    expect(m.ctx.difficulties.at(-1)).toBe('hard');
    m.instance.restore({ ...newFlight({ seed: 2 }), phase: 'flying', since: 900, clock: 900 });
    expect(m.ctx.difficulties.at(-1)).toBeUndefined();
  });
  it('a finished race shows everybody and lets the others come home', () => {
    const m = mount();
    const { course } = placeOf('bridges');
    const g = course[course.length - 1]!;
    const r = newFlight({ seed: 2, mode: 'race', rivals: 1 });
    const body = aloft({ p: [g.p[0] - Math.cos(g.h) * 6, g.p[1] - Math.sin(g.h) * 6, g.p[2]], h: g.h }).body;
    const back = aloft({ p: [g.p[0], g.p[1] + 40, g.p[2] + 3], h: g.h }).body;
    const gates = course.slice(1).map((_, i) => (i + 1) * 100);
    m.instance.restore({ ...r, phase: 'flying', since: 900, clock: 3000, gates, body, rivals: [{ ...r.rivals[0]!, phase: 'flying', since: 900, gates, body: back }] });
    m.q('continue-flight')!.click();
    m.frames(RESUME_SECONDS * 60 + 60 + BANNER_SECONDS * 60);
    expect(m.q('result-place')!.textContent).toBe('Place 1 of 2');
    expect(m.q('table')!.textContent).toContain('still flying, gate 13');
    expect(m.ctx.results[0]!.stats).toMatchObject({ place: 1, pilots: 2 });
    m.q('to-menu')!.focus();
    m.frames(400);
    expect(m.q('table')!.textContent).not.toContain('still flying');
    // The table was drawn anew; the focus stays on the button chosen.
    expect(document.activeElement).toBe(m.q('to-menu'));
  });
  it('explains every figure on a page of its own', () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    expect(m.q('menu-figures')).toBeNull();
    pick(m, 'stunt');
    m.q('menu-figures')!.click();
    expect(document.activeElement).toBe(m.q('menu-back'));
    expect(m.q('figure-list')!.children).toHaveLength(FIGURES.length);
    expect(m.q('figure-list')!.textContent).toContain('Loop: 10 points');
    m.q('menu-back')!.click();
    expect(document.activeElement).toBe(m.q('menu-figures'));
  });
  it('flies stunts without the limits of "Steady" and explains what was recognised', async () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    pick(m, 'stunt');
    expect(m.instance.serialize()).toMatchObject({ mode: 'stunt', assist: 'helped' });
    const { passages } = placeOf('bridges');
    const p = passages[1]!.p;
    m.instance.restore({ ...m.instance.serialize(), ...aloft({ p: [p[0] - 5, p[1], 6], assist: 'helped' }), mode: 'stunt' });
    m.q('continue-flight')!.click();
    m.frames(RESUME_SECONDS * 60 + 60);
    expect(m.q('figure')!.textContent).toBe('Fly-through: 8 points (figure 8)');
    expect(m.q('hud-points')!.textContent).toBe('8 points');
    await said();
    expect(m.q('live')!.textContent).toBe('Fly-through, 8 points');
    m.key('keydown', 'p');
    m.q('end-flight')!.click();
    expect(m.q('figures')!.children).toHaveLength(1);
    expect(m.ctx.results[0]!.stats).toMatchObject({ points: 8 });
    expect(m.ctx.preferences.get('best')).toEqual({ 'bridges/stunt': 8 });
  });
});

describe('sound', () => {
  it('is made by a press only, silenced by a pause, closed with the game', async () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    m.instance.restore(aloft());
    expect(m.sound.made).toBe(0);
    m.q('continue-flight')!.click();
    expect(m.sound).toMatchObject({ made: 1, resumed: 1, suspended: 0 });
    m.frames(RESUME_SECONDS * 60 + 30);
    m.key('keydown', 'p');
    await new Promise((r) => setTimeout(r, 300));
    expect(m.sound.suspended).toBe(1);
    m.q('continue-flight')!.click();
    expect(m.sound).toMatchObject({ made: 1, resumed: 2 });
    m.instance.dispose();
    expect(m.sound.closed).toBe(1);
  });
  it('the menu shows the text of the chosen card once, and each card brings its own for screen readers', () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    expect(m.q('about-place')!.textContent).toContain('Three bridges');
    m.q('choose-place')!.querySelector<HTMLInputElement>('input[value="cliff"]')!.click();
    expect(m.q('about-place')!.textContent).toContain('gulls');
    expect(m.q('about-place')!.getAttribute('aria-hidden')).toBe('true');
    m.q('choose-mode')!.querySelector<HTMLInputElement>('input[value="race"]')!.click();
    expect(m.q('about-mode')!.textContent).toContain('computer pilots');
    for (const label of m.q('choose-place')!.querySelectorAll('label')) expect(label.querySelector('small')!.textContent!.length).toBeGreaterThan(20);
    m.q('menu-planes')!.click();
    expect(m.q('about-plane')!.textContent).toContain('High wing');
    m.q('choose-plane')!.querySelector<HTMLInputElement>('input[value="glider"]')!.click();
    expect(m.q('about-plane')!.textContent).not.toContain('High wing');
    // Text, way back and start stay together in the bar at the lower edge.
    expect(m.q('about-plane')!.parentElement).toBe(m.q('start')!.closest('.wp-rcf__bar'));
  });
  it('is never made while it is off; M brings back the level before', () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    m.q('menu-options')!.click();
    m.q('choose-sound')!.querySelector<HTMLInputElement>('input[value="off"]')!.click();
    expect(m.ctx.preferences.get('sound')).toBe('off');
    m.q('menu-back')!.click();
    m.q('start')!.click();
    m.frames(COUNTDOWN + 30);
    expect(m.sound.made).toBe(0);
    m.key('keydown', 'm');
    expect(m.ctx.preferences.get('sound')).toBe('normal');
    expect(m.sound.made).toBe(1);
    expect(m.q('sound')!.textContent).toBe('Sound: normal');
    m.key('keydown', 'm');
    expect(m.ctx.preferences.get('sound')).toBe('off');
  });
  it('is not needed: without Web Audio everything goes on', () => {
    const m = mount();
    const bare = createRcFlight(m.ctx.context, { audio: class { constructor() { throw new Error('none'); } } as never });
    bare.newGame({ seed: 1 });
    m.ctx.context.root.querySelectorAll<HTMLButtonElement>('[data-testid="start"]').forEach((b) => b.click());
    expect(bare.serialize().phase).toBe('held');
    bare.dispose();
  });
});

describe('graphics', () => {
  it('steps down when frames come too slowly', () => {
    expect(flying(true).calls.levels).toContain(0.75);
    expect(flying().calls.levels).not.toContain(0.75);
  });
  it('cleans up', () => {
    const m = flying();
    m.instance.dispose();
    expect(m.calls.disposed).toBe(1);
  });
});

it('formats time', () => {
  expect(formatTime(0)).toBe('0:00');
  expect(formatTime(60 * 75)).toBe('1:15');
  expect(formatClock(60 * 75 + 30)).toBe('1:15.50');
  expect(formatClock(1)).toBe('0:00.02');
});

describe('full screen', () => {
  const byTouch = () => vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('coarse') }));
  afterEach(() => vi.unstubAllGlobals());
  const full = (m: ReturnType<typeof mount>) => m.q('stage')!.classList.contains('is-full');
  const start = (m: ReturnType<typeof mount>) => m.q('start')!.click();
  it('stays off elsewhere, until it is asked for by the button or in the menu', () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    start(m);
    expect(full(m)).toBe(false);
    m.q('fullscreen')!.click();
    expect(full(m)).toBe(true);
    const other = mount();
    other.ctx.preferences.set('fill-screen', 'on');
    other.instance.newGame({ seed: 4 });
    start(other);
    expect(full(other)).toBe(true);
  });
  it('begins with the flight by touch, and not before', () => {
    byTouch();
    const m = mount();
    m.instance.newGame({ seed: 4 });
    expect(full(m)).toBe(false);
    start(m);
    expect(full(m)).toBe(true);
  });
  it('left by its button it stays left for this flight, the next one fills the screen again', () => {
    byTouch();
    const m = mount();
    m.instance.newGame({ seed: 4 });
    start(m);
    m.q('fullscreen')!.click();
    expect(full(m)).toBe(false);
    m.q('throw')!.click();
    m.frames(Math.ceil(COUNTDOWN * 60) + 60);
    m.key('keydown', 'p');
    m.q('continue-flight')!.click();
    expect(full(m)).toBe(false);
    m.key('keydown', 'p');
    m.q('end-flight')!.click();
    m.q('to-menu')!.click();
    start(m);
    expect(full(m)).toBe(true);
  });
  it('can be switched off for good in the menu; an old wish from the button does not count', () => {
    byTouch();
    const m = mount();
    m.ctx.preferences.set('fullscreen', 'off');
    m.instance.newGame({ seed: 4 });
    start(m);
    expect(full(m)).toBe(true);
    const other = mount();
    other.ctx.preferences.set('fill-screen', 'off');
    other.instance.newGame({ seed: 4 });
    start(other);
    expect(full(other)).toBe(false);
  });
});

describe('loads and weather in the view', () => {
  const radio = (m: ReturnType<typeof mount>, box: string, value: string) => m.q(`choose-${box}`)!.querySelector<HTMLInputElement>(`input[value="${value}"]`)!;
  it('offers time of day and weather in free flight only, and flies in them', () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    radio(m, 'time', 'dusk').click();
    radio(m, 'weather', 'gusts').click();
    expect(m.instance.serialize()).toMatchObject({ mode: 'free', time: 'dusk', weather: 'gusts' });
    radio(m, 'mode', 'timed').click();
    expect([m.q('choose-time'), m.q('choose-weather'), m.q('yard-about')]).toEqual([null, null, null]);
    expect(m.instance.serialize()).toMatchObject({ mode: 'timed', time: 'day', weather: 'clear', items: [] });
    radio(m, 'mode', 'free').click();
    expect(radio(m, 'weather', 'gusts').checked).toBe(true);
  });
  it('lets a winch down by button, takes a load by key where one is in reach, and says so', async () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    m.q('menu-planes')!.click();
    radio(m, 'plane', 'heli').click();
    m.q('start')!.click();
    m.frames(COUNTDOWN + 2);
    expect(m.q('load')!.hidden).toBe(true);
    expect(m.q('rope')!.textContent).toBe('Rope down');
    m.q('rope')!.click();
    m.frames(2);
    expect(m.instance.serialize().hoist.down).toBe(true);
    expect(m.q('rope')!.textContent).toBe('Rope up');
    m.key('keydown', 't');
    expect(m.instance.serialize().hoist.down).toBe(false);
    // Stored right above a parcel.
    const s = m.instance.serialize();
    const i = s.items.findIndex((x) => x.kind === 'parcel');
    const { p } = s.items[i]!;
    const at = [p[0], p[1], p[2] + 0.9] as const;
    m.instance.restore({ ...s, body: { ...s.body, p: at, v: [0, 0, 0] }, hoist: { ...s.hoist, hook: [at[0], at[1], at[2] - 0.5], swing: [0, 0, 0] } });
    m.q('continue-flight')!.click();
    m.frames(Math.ceil(RESUME_SECONDS * 60) + 3);
    expect(m.q('load')!.textContent).toBe('Take it');
    m.key('keydown', 'r');
    expect(m.instance.serialize().hoist.held).toBe(i);
    expect(m.q('load')!.textContent).toBe('Let go');
    await said();
    expect(m.q('live')!.textContent).toBe('Taken');
    m.q('load')!.click();
    expect(m.instance.serialize().hoist.held).toBe(-1);
  });
});
