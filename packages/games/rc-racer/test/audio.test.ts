// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameInstance } from '@wp/game-core';
import { createTestContext } from '@wp/testing';
import { audioConstructor, createRaceAudio, FADE_MS, SAMPLE_MS, SOUNDS } from '../src/audio';
import game from '../src/index';
import type { RaceState } from '../src/rules';
import type { SoundFrame } from '../src/sound';
import { createRcRacer } from '../src/view';

/** Records what is built and set; enough of Web Audio for the race. */
class Param {
  value = 0;
  targets: number[] = [];
  setValueAtTime = (v: number) => void (this.value = v);
  linearRampToValueAtTime = () => undefined;
  exponentialRampToValueAtTime = () => undefined;
  cancelScheduledValues = () => undefined;
  setTargetAtTime = (v: number) => {
    this.targets.push(v);
    this.value = v;
  };
}
class Node {
  to: Node[] = [];
  gain = new Param();
  frequency = new Param();
  detune = new Param();
  Q = new Param();
  pan = new Param();
  delayTime = new Param();
  playbackRate = new Param();
  threshold = new Param();
  knee = new Param();
  ratio = new Param();
  attack = new Param();
  release = new Param();
  onended: (() => void) | null = null;
  gone = false;
  constructor(readonly kind: string) {}
  connect(n: Node) {
    this.to.push(n);
    return n;
  }
  disconnect() {
    this.gone = true;
  }
  setPeriodicWave = () => undefined;
  start = () => undefined;
  stop = () => undefined;
}
class FakeContext {
  static made: FakeContext[] = [];
  static fails = false;
  static blocked = false;
  state = 'suspended';
  currentTime = 1;
  sampleRate = 100;
  destination = new Node('out');
  nodes: Node[] = [];
  calls: string[] = [];
  constructor() {
    if (FakeContext.fails) throw new Error('no device');
    FakeContext.made.push(this);
  }
  private add(kind: string) {
    const n = new Node(kind);
    this.nodes.push(n);
    return n;
  }
  createGain = () => this.add('gain');
  createOscillator = () => this.add('osc');
  createBufferSource = () => this.add('noise');
  createBiquadFilter = () => this.add('filter');
  createStereoPanner = () => this.add('pan');
  createDelay = () => this.add('delay');
  createDynamicsCompressor = () => this.add('limiter');
  createPeriodicWave = () => ({});
  createBuffer = (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n) });
  private to(state: string, call: string) {
    this.calls.push(call);
    if (!(FakeContext.blocked && call === 'resume')) this.state = state;
    return Promise.resolve();
  }
  resume = () => this.to('running', 'resume');
  suspend = () => this.to('suspended', 'suspend');
  close = () => this.to('closed', 'close');
}
const Ctor = FakeContext as unknown as NonNullable<ReturnType<typeof audioConstructor>>;
beforeEach(() => {
  FakeContext.made = [];
  FakeContext.fails = FakeContext.blocked = false;
});

const frame: SoundFrame = { motors: [{ rev: 0.5, load: 1, level: 1, pan: 0 }, { rev: 0.5, load: 0, level: 0.3, pan: -0.4 }], roll: { level: 0.4, hz: 800 }, skid: 0.5 };
const bump = { id: 'bump' as const, level: 0.5, pan: 0 };

describe('race audio', () => {
  it('makes nothing before a press, nothing while off and nothing without Web Audio', () => {
    const a = createRaceAudio(Ctor, 'normal');
    a.play([bump]);
    a.update(frame);
    a.setPlace('garden');
    a.rest();
    expect(FakeContext.made).toHaveLength(0);
    const off = createRaceAudio(Ctor, 'off');
    off.wake();
    expect(FakeContext.made).toHaveLength(0);
    const none = createRaceAudio(undefined, 'normal');
    none.wake();
    none.play([bump]);
    none.dispose();
    expect(audioConstructor({})).toBeUndefined();
    expect(audioConstructor({ webkitAudioContext: Ctor })).toBe(Ctor);
  });

  it('goes on in silence when the device gives no sound', () => {
    FakeContext.fails = true;
    const a = createRaceAudio(Ctor, 'normal');
    a.wake();
    a.play([bump]);
    a.update(frame);
    a.dispose();
    expect(FakeContext.made).toHaveLength(0);
  });

  it('plays every sound with all its layers, not twice at once, and clears up afterwards', () => {
    const a = createRaceAudio(Ctor, 'normal');
    a.wake();
    const ctx = FakeContext.made[0]!;
    for (const id of Object.keys(SOUNDS) as (keyof typeof SOUNDS)[]) {
      const n = ctx.nodes.length;
      a.play([{ id, level: 1, pan: 0.3 }, { id, level: 1, pan: 0 }]);
      const made = ctx.nodes.slice(n);
      const sources = made.filter((x) => x.kind === 'osc' || x.kind === 'noise');
      expect(sources, id).toHaveLength(SOUNDS[id].length);
      expect(made.filter((x) => x.kind === 'pan')).toHaveLength(1);
      for (const s of sources) s.onended!();
      expect(made.filter((x) => x.kind === 'pan').every((x) => x.gone)).toBe(true);
    }
    const n = ctx.nodes.length;
    ctx.currentTime += 0.05;
    a.play([{ id: 'tip', level: 1, pan: 0 }]);
    expect(ctx.nodes).toHaveLength(n);
    ctx.currentTime += 0.05;
    a.play([{ id: 'tip', level: 1, pan: 0 }]);
    expect(ctx.nodes.length).toBeGreaterThan(n);
  });

  it('volume: louder levels are louder; off silences and stops at once; rest silences until the next press', () => {
    const a = createRaceAudio(Ctor, 'quiet');
    a.wake();
    const ctx = FakeContext.made[0]!;
    // Built in this order: input, volume of the sounds, of the music, the switch behind both.
    const [, volume, , main] = ctx.nodes.map((n) => n.gain) as [Param, Param, Param, Param];
    const heard = (['quiet', 'normal', 'loud'] as const).map((l) => {
      a.setLevel(l);
      return volume.value;
    });
    expect(heard).toEqual([...heard].sort((x, y) => x - y));
    expect(new Set(heard).size).toBe(3);
    a.setLevel('off');
    expect([main.value, ctx.state]).toEqual([0, 'suspended']);
    a.wake();
    expect(ctx.state).toBe('suspended');
    a.setLevel('normal');
    a.wake();
    expect([main.value, volume.value > 0, ctx.state]).toEqual([1, true, 'running']);
    a.rest();
    const n = ctx.nodes.length;
    a.play([bump]);
    expect([main.value, ctx.state, ctx.nodes.length]).toEqual([0, 'suspended', n]);
    a.dispose();
    expect(ctx.state).toBe('closed');
    a.wake();
    expect(FakeContext.made).toHaveLength(1);
  });

  it('while the browser still refuses, only a few sounds wait', () => {
    FakeContext.blocked = true;
    const a = createRaceAudio(Ctor, 'normal');
    a.wake();
    const ctx = FakeContext.made[0]!;
    const n = ctx.nodes.length;
    const sizes = [];
    for (let i = 0; i < 6; i++) {
      ctx.currentTime += 1;
      a.play([bump]);
      sizes.push(ctx.nodes.length);
    }
    expect(sizes[0]).toBeGreaterThan(n);
    expect(new Set(sizes).size).toBe(2);
  });

  it('music: only when chosen, written ahead bar by bar, at once over with the place, and audible without the sounds', () => {
    vi.useFakeTimers();
    const none = createRaceAudio(Ctor, 'normal');
    none.setPlace('garden', 3);
    none.wake();
    const without = FakeContext.made[0]!;
    const before = without.nodes.length;
    none.update(null);
    expect(without.nodes).toHaveLength(before);
    none.dispose();
    const a = createRaceAudio(Ctor, 'off', 'normal');
    a.setPlace('garden', 3);
    a.wake();
    const ctx = FakeContext.made[1]!;
    const still: SoundFrame = { motors: [], roll: { level: 0, hz: 500 }, skid: 0 };
    a.play([bump]);
    const idle = ctx.nodes.length;
    a.update(still);
    const one = ctx.nodes.length;
    expect(one).toBeGreaterThan(idle + 20);
    a.update(still);
    expect(ctx.nodes).toHaveLength(one);
    // A bar of the garden lasts 4 × 60 / 112 s.
    ctx.currentTime += 2.2;
    a.update(still);
    expect(ctx.nodes.length).toBeGreaterThan(one + 20);
    const out = ctx.nodes.filter((x) => x.kind === 'gain' && x.to.includes(ctx.nodes[2]!));
    expect(out).toHaveLength(1);
    a.setPlace('attic', 3);
    vi.advanceTimersByTime(1000);
    expect(out[0]!.gone).toBe(true);
    // Everything off.
    a.setMusic('off');
    expect(ctx.state).toBe('suspended');
    // A sample to judge it by, for a while.
    a.setMusic('loud');
    a.wake();
    const n = ctx.nodes.length;
    a.sample();
    a.rest(true, SAMPLE_MS);
    expect(ctx.nodes.length).toBeGreaterThan(n + 60);
    vi.advanceTimersByTime(SAMPLE_MS - 10);
    expect(ctx.state).toBe('running');
    vi.advanceTimersByTime(FADE_MS + 20);
    expect(ctx.state).toBe('suspended');
    a.sample();
    a.dispose();
    vi.useRealTimers();
  });

  it('motors, ground and tyres follow the race and fade away without it; the place is heard now and then', () => {
    vi.useFakeTimers();
    const a = createRaceAudio(Ctor, 'normal');
    a.setPlace('factory');
    a.wake();
    const ctx = FakeContext.made[0]!;
    a.update(frame);
    const moved = () => ctx.nodes.filter((x) => x.kind === 'gain' && x.gain.targets.at(-1)! > 0).length;
    // The switch, echo, two motors with four gains each, ground, tyres, bed, hum.
    expect(moved()).toBe(14);
    // The howl rises with the load, and nothing is heard of a car that stands.
    const pitch = (load: number, rev = 0.5) => {
      a.update({ ...frame, motors: [{ rev, load, level: 1, pan: 0 }] });
      return Math.max(...ctx.nodes.filter((x) => x.kind === 'osc').map((x) => x.frequency.targets.at(-1) ?? 0));
    };
    expect(pitch(1)).toBeGreaterThan(pitch(0) * 1.1);
    expect(pitch(0.4, 1)).toBeGreaterThan(pitch(0.4, 0.5) * 1.5);
    pitch(0, 0);
    // Of what goes straight into the mix only ground, tyres, bed and hum are left.
    expect(ctx.nodes.filter((x) => x.kind === 'gain' && x.to.some((t) => t === ctx.nodes[0]) && x.gain.value > 0).length).toBe(4);
    a.update(frame);
    const n = ctx.nodes.length;
    ctx.currentTime += 7;
    a.update(frame);
    expect(ctx.nodes.length).toBeGreaterThan(n);
    a.rest(true);
    expect(ctx.state).toBe('running');
    vi.advanceTimersByTime(FADE_MS + 1);
    expect(ctx.state).toBe('suspended');
    // A new press in between keeps it going.
    a.wake();
    a.rest(true);
    a.wake();
    vi.advanceTimersByTime(FADE_MS + 1);
    expect(ctx.state).toBe('running');
    a.dispose();
    vi.useRealTimers();
  });
});

describe('sound in the game', () => {
  const mounted: GameInstance<RaceState>[] = [];
  afterEach(() => {
    for (const m of mounted.splice(0)) m.dispose();
  });
  const open = (preferences: Record<string, unknown> = {}) => {
    const ctx = createTestContext(game as never);
    for (const [k, v] of Object.entries(preferences)) ctx.preferences.set(k, v);
    let queue: ((now: number) => void)[] = [];
    let now = 1000;
    const canvas = { canvas: document.createElement('canvas'), render: () => undefined, resize: () => undefined, setQuality: () => undefined, setCamera: () => undefined, dispose: () => undefined };
    const instance = createRcRacer(ctx.context, { createRenderer: () => canvas, schedule: (fn) => queue.push(fn), cancel: () => void (queue = []), audio: Ctor });
    mounted.push(instance);
    const q = <T extends HTMLElement = HTMLElement>(id: string) => ctx.context.root.querySelector<T>(`[data-testid="${id}"]`);
    const key = (k: string) => q('stage')!.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    const frames = (n: number) => {
      for (let i = 0; i < n; i++) {
        const due = queue;
        queue = [];
        now += 1000 / 60;
        for (const fn of due) fn(now);
      }
    };
    return { ctx, instance, q, key, frames };
  };
  const only = () => FakeContext.made[0]!;

  it('starts with the press on Start, rests in a pause and goes on with Continue', () => {
    const { instance, q, key, frames } = open();
    instance.newGame({ seed: 1 });
    expect(FakeContext.made).toHaveLength(0);
    q('start')!.click();
    expect(only().state).toBe('running');
    const n = only().nodes.length;
    frames(3);
    // The first number of the countdown.
    expect(only().nodes.length).toBeGreaterThan(n);
    frames(200);
    key('p');
    expect(only().state).toBe('suspended');
    q('continue-race')!.click();
    expect(only().state).toBe('running');
    instance.pause();
    expect(only().state).toBe('suspended');
    instance.dispose();
    mounted.pop();
    expect(only().state).toBe('closed');
  });

  it('is switched with M and the button, chosen in the settings, and remembered on the device', () => {
    const { instance, q, key, ctx } = open();
    instance.newGame({ seed: 1, begin: true, settings: {} });
    expect(q('sound')!.textContent).toBe('Sound: Normal');
    q('sound')!.click();
    expect([q('sound')!.textContent, ctx.preferences.get('sound')]).toEqual(['Sound: Loud', 'loud']);
    key('m');
    expect([q('sound')!.textContent, ctx.preferences.get('sound'), only().state]).toEqual(['Sound: Off', 'off', 'suspended']);
    key('m');
    expect([q('sound')!.textContent, only().state]).toEqual(['Sound: Loud', 'running']);
    // Music has a button of its own; M silences and brings back both.
    q('music')!.click();
    expect([q('music')!.textContent, ctx.preferences.get('music')]).toEqual(['Music: Quiet', 'quiet']);
    key('m');
    expect([q('sound')!.textContent, q('music')!.textContent, only().state]).toEqual(['Sound: Off', 'Music: Off', 'suspended']);
    key('m');
    expect([q('sound')!.textContent, q('music')!.textContent, only().state]).toEqual(['Sound: Loud', 'Music: Quiet', 'running']);
    const next = open({ sound: 'off' });
    next.instance.newGame({ seed: 1 });
    next.q('start')!.click();
    next.frames(200);
    expect(FakeContext.made).toHaveLength(1);
    const third = open({ sound: 'off' });
    third.instance.newGame({ seed: 1 });
    third.q('menu-options')!.click();
    third.q('choose-sound')!.querySelector<HTMLInputElement>('input[value="quiet"]')!.click();
    expect([third.ctx.preferences.get('sound'), FakeContext.made.length]).toEqual(['quiet', 2]);
    const n = FakeContext.made[1]!.nodes.length;
    third.q('choose-music')!.querySelector<HTMLInputElement>('input[value="normal"]')!.click();
    expect(third.ctx.preferences.get('music')).toBe('normal');
    expect(FakeContext.made[1]!.nodes.length).toBeGreaterThan(n + 60);
  });
});
