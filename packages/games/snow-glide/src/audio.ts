/**
 * Makes a run audible with Web Audio: everything is computed, there are no recordings. The context is made only inside a press of
 * the player and never while the sound is off. Pause, menu and a hidden page silence it.
 *
 * Wind, ground, edges and cloth are noise through moving filters; only events have notes. Every lantern rings one note higher
 * than the one before, so that the chain of lights becomes a tune one makes by riding.
 */
import { createRng } from '@wp/game-core';
import type { Sound, SoundFrame, SoundId } from './sound';
import type { ThemeId } from './themes';

export const SOUND_LEVELS = ['off', 'quiet', 'normal', 'loud'] as const;
export type SoundLevel = (typeof SOUND_LEVELS)[number];
export const VOLUME: Readonly<Record<SoundLevel, number>> = { off: 0, quiet: 0.28, normal: 0.6, loud: 1 };

/** One layer of a short sound: a tone, or noise through a band filter, gliding from `from` to `to` Hz. */
export interface Layer {
  readonly wave: 'sine' | 'triangle' | 'noise';
  readonly from: number;
  readonly to: number;
  readonly at?: number;
  readonly time: number;
  readonly gain: number;
  readonly q?: number;
  readonly attack?: number;
}
const bell = (hz: number, gain: number, at = 0): Layer[] => [
  { wave: 'sine', from: hz, to: hz, at, time: 1.3, gain },
  { wave: 'sine', from: hz * 2.76, to: hz * 2.76, at, time: 0.5, gain: gain * 0.35 },
  { wave: 'triangle', from: hz * 2, to: hz * 2, at, time: 0.7, gain: gain * 0.25 }
];
export const SOUNDS: Readonly<Record<SoundId, readonly Layer[]>> = {
  count: [{ wave: 'triangle', from: 494, to: 494, time: 0.15, gain: 0.28 }],
  go: [{ wave: 'triangle', from: 740, to: 740, time: 0.35, gain: 0.28 }, { wave: 'noise', from: 500, to: 1800, time: 0.4, gain: 0.35, q: 0.8, attack: 0.1 }],
  jump: [{ wave: 'noise', from: 500, to: 1900, time: 0.2, gain: 0.5, q: 0.8, attack: 0.03 }],
  // Cloth fills with a thud, lines go tight.
  open: [
    { wave: 'noise', from: 1800, to: 500, time: 0.32, gain: 0.8, q: 0.7, attack: 0.12 },
    { wave: 'triangle', from: 150, to: 62, at: 0.26, time: 0.26, gain: 0.7 },
    { wave: 'noise', from: 420, to: 260, at: 0.26, time: 0.3, gain: 0.8, q: 0.7 }
  ],
  pack: [{ wave: 'noise', from: 900, to: 2600, time: 0.3, gain: 1.1, q: 0.8, attack: 0.05 }],
  land: [{ wave: 'noise', from: 900, to: 260, time: 0.26, gain: 1, q: 0.6 }, { wave: 'triangle', from: 120, to: 55, time: 0.18, gain: 0.6 }],
  // Something soft bumps into something large, and rolls.
  bump: [
    { wave: 'triangle', from: 190, to: 60, time: 0.24, gain: 0.9 },
    { wave: 'noise', from: 800, to: 240, time: 0.34, gain: 1.4, q: 0.6 },
    { wave: 'noise', from: 600, to: 300, at: 0.34, time: 0.2, gain: 0.55, q: 0.8 },
    { wave: 'noise', from: 520, to: 260, at: 0.66, time: 0.2, gain: 0.4, q: 0.8 }
  ],
  lantern: bell(392, 0.2),
  swing: [{ wave: 'noise', from: 380, to: 1500, time: 0.42, gain: 1.1, q: 1.1, attack: 0.1 }, { wave: 'sine', from: 294, to: 440, time: 0.35, gain: 0.26, attack: 0.05 }],
  edge: [{ wave: 'triangle', from: 587, to: 587, time: 0.16, gain: 0.42 }, { wave: 'triangle', from: 587, to: 587, at: 0.22, time: 0.16, gain: 0.42 }],
  finish: [...bell(392, 0.16), ...bell(494, 0.16, 0.16), ...bell(587, 0.16, 0.32), ...bell(784, 0.2, 0.5)]
};
/** Steps of the lanterns' tune: five notes, over and over, higher each time. */
const TUNE = [0, 2, 4, 7, 9] as const;
/** Factor on the pitch of a lantern, by its place in the row. */
export const noteOf = (step: number): number => 2 ** ((TUNE[step % TUNE.length]! + 12 * (Math.floor(step / TUNE.length) % 3)) / 12);

/** The place itself: a soft bed of noise, and something now and then. */
interface Ambience {
  readonly hz: number;
  readonly gain: number;
  readonly now: readonly (readonly Layer[])[];
  /** Seconds between those, at least and at most. */
  readonly every: readonly [number, number];
}
const calls = (a: number, b: number, n: number, gap: number, gain: number): Layer[] => Array.from({ length: n }, (_, i) => ({ wave: 'sine', from: a, to: b, at: i * gap, time: 0.1, gain, attack: 0.02 }));
export const AMBIENCE: Readonly<Record<ThemeId, Ambience>> = {
  // Wind in firs, a small bird, a bell in the valley.
  snow: { hz: 420, gain: 0.05, now: [calls(3100, 3500, 2, 0.18, 0.02), calls(1046, 1040, 3, 0.8, 0.016), calls(2700, 2300, 3, 0.13, 0.018)], every: [6, 16] },
  // Ice that cracks deep down, drops.
  glacier: { hz: 240, gain: 0.055, now: [calls(420, 130, 1, 0.2, 0.05), calls(1900, 1400, 2, 0.5, 0.02), calls(300, 90, 2, 0.12, 0.045)], every: [5, 13] },
  // Air between rock walls, a jackdaw and its echo.
  gorge: { hz: 330, gain: 0.06, now: [calls(1500, 1050, 2, 0.24, 0.026), calls(1500, 1050, 2, 0.24, 0.012), calls(980, 760, 3, 0.3, 0.02)], every: [5, 14] },
  // An owl, and water that boils softly.
  night: { hz: 300, gain: 0.05, now: [calls(430, 410, 3, 0.34, 0.03), calls(520, 390, 1, 0.3, 0.026), calls(700, 1100, 4, 0.09, 0.016)], every: [6, 15] },
  // Crickets and birds.
  mats: { hz: 620, gain: 0.035, now: [calls(4300, 4300, 7, 0.07, 0.012), calls(2900, 3700, 3, 0.14, 0.026), calls(2400, 2800, 2, 0.25, 0.026)], every: [2.5, 8] },
  // Sand that sings under the wind.
  dunes: { hz: 260, gain: 0.06, now: [calls(180, 172, 2, 0.5, 0.035), calls(1250, 1000, 2, 0.4, 0.014)], every: [7, 17] }
};

type Ctor = new (options?: AudioContextOptions) => AudioContext;
export const audioConstructor = (win: unknown = globalThis): Ctor | undefined => {
  const w = win as { AudioContext?: Ctor; webkitAudioContext?: Ctor };
  return w.AudioContext ?? w.webkitAudioContext;
};
export interface SnowAudio {
  /** Call inside a press of the player: only then browsers allow sound. */
  wake(): void;
  setLevel(level: SoundLevel): void;
  setScene(theme: ThemeId): void;
  play(sounds: readonly Sound[]): void;
  update(frame: SoundFrame): void;
  /** Silence until the next `wake`. */
  rest(): void;
  dispose(): void;
}

/** Time constant of gliding values, s. */
const GLIDE = 0.07;
/** Shortest time between two sounds of a kind, s. */
const GAP = 0.12;

interface Band {
  readonly filter: BiquadFilterNode;
  readonly gain: GainNode;
}
interface Graph {
  readonly ctx: AudioContext;
  readonly noise: AudioBuffer;
  readonly input: GainNode;
  readonly volume: GainNode;
  readonly main: GainNode;
  readonly wind: Band;
  readonly run: Band;
  readonly edge: Band;
  readonly cloth: Band;
  readonly bed: Band;
}

export function createSnowAudio(ctor: Ctor | undefined, first: SoundLevel): SnowAudio {
  let level = first;
  let graph: Graph | null = null;
  let broken = false;
  let awake = false;
  let place: Ambience = AMBIENCE.snow;
  let next = 0;
  let nextBeep = 0;
  const last = new Map<SoundId, number>();
  const rng = createRng(20261228);

  const build = (ctx: AudioContext): Graph => {
    const gain = (v: number): GainNode => {
      const g = ctx.createGain();
      g.gain.value = v;
      return g;
    };
    const input = gain(1);
    const volume = gain(VOLUME[level]);
    const main = gain(0);
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.knee.value = 8;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.2;
    input.connect(volume);
    volume.connect(main);
    main.connect(limiter);
    limiter.connect(ctx.destination);
    const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2), ctx.sampleRate);
    const data = noise.getChannelData(0);
    const r = createRng(11);
    for (let i = 0; i < data.length; i++) data[i] = r.next() * 2 - 1;
    const layer = (rate: number, type: BiquadFilterType, hz: number, q: number, to: AudioNode | AudioParam = input): Band => {
      const source = ctx.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      source.playbackRate.value = rate;
      source.start();
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = hz;
      filter.Q.value = q;
      const g = gain(0);
      source.connect(filter);
      filter.connect(g);
      // Nodes and parameters both take a connection; the types list them apart.
      g.connect(to as AudioNode);
      return { filter, gain: g };
    };
    // Cloth beats unevenly: noise that swells and fades with a slow, restless one.
    const beat = gain(0.55);
    beat.connect(input);
    const restless = layer(0.02, 'lowpass', 14, 0.6, beat.gain);
    restless.gain.gain.value = 1.6;
    return { ctx, noise, input, volume, main, wind: layer(1, 'bandpass', 500, 0.5), run: layer(0.83, 'bandpass', 500, 0.6), edge: layer(1.13, 'bandpass', 2400, 0.8), cloth: layer(0.71, 'bandpass', 340, 0.7, beat), bed: layer(0.61, 'lowpass', 400, 0.4) };
  };

  const glide = (p: AudioParam, v: number, time = GLIDE) => {
    if (graph) p.setTargetAtTime(v, graph.ctx.currentTime, time);
  };
  const strike = (g: Graph, layers: readonly Layer[], loud: number, pitch = 1) => {
    const { ctx } = g;
    for (const l of layers) {
      const t = ctx.currentTime + 0.005 + (l.at ?? 0);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(l.gain * loud, t + Math.min(l.attack ?? 0.006, l.time / 2));
      env.gain.exponentialRampToValueAtTime(0.0008, t + l.time);
      env.connect(g.input);
      const slide = (p: AudioParam) => {
        p.setValueAtTime(l.from * pitch, t);
        p.exponentialRampToValueAtTime(l.to * pitch, t + l.time);
      };
      let source: AudioScheduledSourceNode;
      if (l.wave === 'noise') {
        const s = ctx.createBufferSource();
        s.buffer = g.noise;
        s.loop = true;
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.Q.value = l.q ?? 1;
        slide(f.frequency);
        s.connect(f);
        f.connect(env);
        s.start(t, rng.next() * 1.5);
        source = s;
      } else {
        const o = ctx.createOscillator();
        o.type = l.wave;
        slide(o.frequency);
        o.connect(env);
        o.start(t);
        source = o;
      }
      source.stop(t + l.time + 0.02);
      source.onended = () => env.disconnect();
    }
  };
  const scene = () => {
    if (!graph) return;
    graph.bed.filter.frequency.value = place.hz;
    glide(graph.bed.gain.gain, place.gain, 0.4);
  };

  return {
    wake() {
      if (level === 'off' || broken) return;
      if (!graph) {
        try {
          if (!ctor) throw new Error('no Web Audio');
          graph = build(new ctor());
        } catch {
          // No sound on this device: the game goes on without.
          broken = true;
          return;
        }
        next = graph.ctx.currentTime + 2;
      }
      awake = true;
      scene();
      void graph.ctx.resume?.().catch(() => undefined);
      glide(graph.main.gain, 1, 0.08);
    },
    setLevel(l) {
      level = l;
      if (graph) glide(graph.volume.gain, VOLUME[l]);
      if (l === 'off') this.rest();
    },
    setScene(theme) {
      place = AMBIENCE[theme];
      scene();
    },
    play(sounds) {
      if (!graph || !awake) return;
      const now = graph.ctx.currentTime;
      for (const s of sounds) {
        if (now - (last.get(s.id) ?? -9) < GAP) continue;
        last.set(s.id, now);
        strike(graph, SOUNDS[s.id], s.level, s.step === undefined ? 1 : noteOf(s.step));
      }
    },
    update(f) {
      if (!graph || !awake) return;
      const g = graph;
      glide(g.wind.gain.gain, 0.32 * f.wind.level);
      glide(g.wind.filter.frequency, 260 + 1000 * f.wind.bright);
      // Loose ground is a dull hush, firm ground a hiss, ice nearly silent and high.
      glide(g.run.gain.gain, f.run.level * (0.16 + 0.12 * f.run.loose - 0.1 * f.run.slick));
      glide(g.run.filter.frequency, (900 - 520 * f.run.loose + 1500 * f.run.slick) * (0.7 + 0.5 * f.run.level));
      glide(g.edge.gain.gain, 0.34 * f.edge * (1 - 0.35 * f.run.loose));
      glide(g.edge.filter.frequency, 1500 + 1700 * f.edge * (1 - 0.6 * f.run.loose) + 900 * f.run.slick);
      glide(g.cloth.gain.gain, 0.42 * f.cloth);
      glide(g.cloth.filter.frequency, 260 + 260 * f.cloth);
      const now = g.ctx.currentTime;
      // As the instrument pilots carry: beeps while climbing, quicker and higher the faster.
      if (f.climb > 0.4 && now >= nextBeep) {
        const c = Math.min(1, f.climb / 6);
        strike(g, [{ wave: 'sine', from: 620 + 420 * c, to: 640 + 440 * c, time: 0.11, gain: 0.07 }], 1);
        nextBeep = now + 0.62 - 0.36 * c;
      }
      if (now >= next) {
        strike(g, rng.pick(place.now), 1);
        next = now + place.every[0] + rng.next() * (place.every[1] - place.every[0]);
      }
    },
    rest() {
      if (!graph || !awake) return;
      awake = false;
      glide(graph.main.gain, 0, 0.04);
      const { ctx } = graph;
      // Let the fade be heard, then save the battery.
      setTimeout(() => {
        if (!awake && ctx.state === 'running') void ctx.suspend().catch(() => undefined);
      }, 250);
    },
    dispose() {
      awake = false;
      if (graph) void graph.ctx.close().catch(() => undefined);
      graph = null;
      broken = true;
    }
  };
}
