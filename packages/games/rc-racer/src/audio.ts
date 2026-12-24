/**
 * Makes a race audible with Web Audio: every sound is computed, there are no recordings. The context is created only inside a
 * press of the player and never while the sound is off. Volume, pause and hiding the page silence it at once.
 *
 * Graph: motors, ground and short sounds → (a little echo indoors) → volume → limiter → speakers.
 */
import { createRng } from '@wp/game-core';
import type { Sound, SoundFrame, SoundId } from './sound';

export const SOUND_LEVELS = ['off', 'quiet', 'normal', 'loud'] as const;
export type SoundLevel = (typeof SOUND_LEVELS)[number];
const VOLUME: Readonly<Record<SoundLevel, number>> = { off: 0, quiet: 0.28, normal: 0.6, loud: 1 };

/** One layer of a short sound: a tone, or noise through a band filter, whose pitch glides from `from` to `to` Hz. */
export interface Layer {
  readonly wave: OscillatorType | 'noise';
  readonly from: number;
  readonly to: number;
  /** Seconds: when it starts, and how long it takes to die away. */
  readonly at?: number;
  readonly time: number;
  readonly gain: number;
  /** Narrowness of the noise band. */
  readonly q?: number;
  /** Seconds until it is loudest. */
  readonly attack?: number;
}

export const SOUNDS: Readonly<Record<SoundId, readonly Layer[]>> = {
  count: [{ wave: 'triangle', from: 440, to: 440, time: 0.16, gain: 0.32 }],
  go: [
    { wave: 'triangle', from: 880, to: 880, time: 0.38, gain: 0.32 },
    { wave: 'sine', from: 1320, to: 1320, time: 0.3, gain: 0.1 }
  ],
  lap: [
    { wave: 'triangle', from: 587, to: 587, time: 0.16, gain: 0.24 },
    { wave: 'triangle', from: 784, to: 784, at: 0.11, time: 0.28, gain: 0.24 }
  ],
  finish: [
    { wave: 'triangle', from: 523, to: 523, time: 0.4, gain: 0.22 },
    { wave: 'triangle', from: 659, to: 659, at: 0.14, time: 0.45, gain: 0.22 },
    { wave: 'triangle', from: 784, to: 784, at: 0.28, time: 0.9, gain: 0.24 },
    { wave: 'sine', from: 1047, to: 1047, at: 0.28, time: 0.9, gain: 0.1 }
  ],
  pickup: [
    { wave: 'sine', from: 620, to: 930, time: 0.09, gain: 0.3 },
    { wave: 'sine', from: 930, to: 1240, at: 0.07, time: 0.14, gain: 0.26 }
  ],
  'use-turbo': [
    { wave: 'noise', from: 500, to: 3200, time: 0.8, gain: 0.95, q: 1.2, attack: 0.09 },
    { wave: 'sawtooth', from: 130, to: 330, time: 0.6, gain: 0.12, attack: 0.05 }
  ],
  'use-spring': [
    { wave: 'sine', from: 190, to: 620, time: 0.28, gain: 0.42 },
    { wave: 'triangle', from: 380, to: 900, at: 0.05, time: 0.3, gain: 0.14 }
  ],
  'use-oil': [
    { wave: 'sine', from: 320, to: 90, time: 0.2, gain: 0.4 },
    { wave: 'sine', from: 260, to: 70, at: 0.11, time: 0.22, gain: 0.34 },
    { wave: 'noise', from: 500, to: 180, time: 0.3, gain: 0.24, q: 1 }
  ],
  'use-rocket': [
    { wave: 'noise', from: 2600, to: 500, time: 0.7, gain: 0.55, q: 0.8, attack: 0.02 },
    { wave: 'sawtooth', from: 420, to: 160, time: 0.4, gain: 0.1 }
  ],
  'use-spikes': [
    { wave: 'square', from: 1900, to: 1500, time: 0.06, gain: 0.16 },
    { wave: 'square', from: 2200, to: 1700, at: 0.07, time: 0.06, gain: 0.16 },
    { wave: 'square', from: 2500, to: 1900, at: 0.14, time: 0.09, gain: 0.16 },
    { wave: 'noise', from: 4200, to: 3600, time: 0.24, gain: 0.7, q: 4 }
  ],
  'use-bumper': [
    { wave: 'noise', from: 380, to: 1100, time: 0.42, gain: 0.42, q: 1.5, attack: 0.16 },
    { wave: 'sine', from: 150, to: 260, time: 0.36, gain: 0.24, attack: 0.12 }
  ],
  'use-fan': [{ wave: 'noise', from: 900, to: 320, time: 0.8, gain: 0.75, q: 0.7, attack: 0.07 }],
  'use-tape': [
    { wave: 'noise', from: 1700, to: 3600, time: 0.36, gain: 1.7, q: 3, attack: 0.03 },
    { wave: 'noise', from: 5200, to: 2600, at: 0.3, time: 0.08, gain: 0.9, q: 1 }
  ],
  hit: [
    { wave: 'noise', from: 900, to: 120, time: 0.45, gain: 0.75, q: 0.6 },
    { wave: 'sine', from: 170, to: 48, time: 0.4, gain: 0.6 },
    { wave: 'triangle', from: 760, to: 240, at: 0.08, time: 0.6, gain: 0.14 }
  ],
  slip: [{ wave: 'sine', from: 900, to: 380, time: 0.34, gain: 0.2 }],
  stick: [
    { wave: 'noise', from: 1200, to: 420, time: 0.26, gain: 0.45, q: 2 },
    { wave: 'sine', from: 240, to: 110, time: 0.2, gain: 0.3 }
  ],
  absorb: [
    { wave: 'sine', from: 210, to: 95, time: 0.24, gain: 0.5 },
    { wave: 'noise', from: 700, to: 300, time: 0.2, gain: 0.26, q: 1 }
  ],
  bump: [
    { wave: 'noise', from: 1300, to: 420, time: 0.13, gain: 1, q: 0.8 },
    { wave: 'triangle', from: 260, to: 110, time: 0.14, gain: 0.45 }
  ],
  clack: [
    { wave: 'noise', from: 1900, to: 1100, time: 0.07, gain: 0.55, q: 1.4 },
    { wave: 'triangle', from: 420, to: 260, time: 0.08, gain: 0.34 }
  ],
  land: [
    { wave: 'triangle', from: 210, to: 80, time: 0.17, gain: 0.5 },
    { wave: 'noise', from: 1000, to: 380, time: 0.12, gain: 0.8, q: 0.8 }
  ],
  fall: [
    { wave: 'sine', from: 760, to: 170, time: 0.55, gain: 0.24 },
    { wave: 'noise', from: 420, to: 120, at: 0.42, time: 0.25, gain: 0.45, q: 0.8 }
  ],
  back: [{ wave: 'sine', from: 392, to: 523, time: 0.2, gain: 0.24 }],
  tip: [
    { wave: 'noise', from: 1500, to: 800, time: 0.09, gain: 1.6, q: 1.2 },
    { wave: 'noise', from: 1100, to: 600, at: 0.13, time: 0.1, gain: 1.3, q: 1.2 },
    { wave: 'noise', from: 900, to: 420, at: 0.29, time: 0.12, gain: 1.1, q: 1.2 }
  ]
};

/** The place itself: a soft bed of noise, a sound now and then, and how much the walls throw back. */
export interface Ambience {
  readonly bed: { readonly hz: number; readonly gain: number; readonly q?: number };
  /** A tone under it (machines), Hz. */
  readonly hum?: number;
  readonly now: readonly (readonly Layer[])[];
  /** Seconds between those, at least and at most. */
  readonly every: readonly [number, number];
  readonly echo: number;
}

const chirp = (a: number, b: number, n: number, gap: number, gain = 0.05): Layer[] => Array.from({ length: n }, (_, i) => ({ wave: 'sine', from: a, to: b, at: i * gap, time: 0.09, gain, attack: 0.02 }));

export const AMBIENCE: Readonly<Record<string, Ambience>> = {
  // A clock on the wall.
  'kids-room': { bed: { hz: 240, gain: 0.012 }, now: [[{ wave: 'noise', from: 2600, to: 2400, time: 0.025, gain: 0.07, q: 6 }]], every: [1, 1], echo: 0.08 },
  garden: { bed: { hz: 900, gain: 0.014 }, now: [chirp(3100, 3900, 3, 0.13), chirp(4300, 3500, 5, 0.09, 0.04), chirp(2600, 2900, 2, 0.24)], every: [2.5, 7], echo: 0 },
  // Drops into the full tub.
  bathroom: { bed: { hz: 420, gain: 0.012 }, now: [[{ wave: 'sine', from: 900, to: 1500, time: 0.07, gain: 0.12 }], [{ wave: 'sine', from: 700, to: 1250, time: 0.09, gain: 0.1 }]], every: [1.6, 5], echo: 0.34 },
  // Somebody hammers far away.
  'building-site': { bed: { hz: 300, gain: 0.022 }, now: [[0, 0.42, 0.84].map((at): Layer => ({ wave: 'noise', from: 1300, to: 900, at, time: 0.08, gain: 0.07, q: 5 }))], every: [4, 11], echo: 0.04 },
  street: { bed: { hz: 190, gain: 0.05 }, now: [[{ wave: 'noise', from: 260, to: 420, time: 3.2, gain: 0.09, q: 0.8, attack: 1.4 }], chirp(3300, 3700, 2, 0.15, 0.035)], every: [5, 12], echo: 0.05 },
  // Old beams.
  attic: { bed: { hz: 340, gain: 0.02 }, now: [[{ wave: 'sawtooth', from: 170, to: 215, time: 0.5, gain: 0.02, attack: 0.2 }], [{ wave: 'sawtooth', from: 240, to: 190, time: 0.35, gain: 0.018, attack: 0.12 }]], every: [5, 13], echo: 0.12 },
  // Wind over the straw, crickets.
  field: { bed: { hz: 520, gain: 0.04 }, now: [chirp(4700, 4700, 6, 0.055, 0.022), chirp(4500, 4500, 8, 0.05, 0.02)], every: [1.5, 5], echo: 0 },
  factory: { bed: { hz: 260, gain: 0.03 }, hum: 100, now: [[{ wave: 'noise', from: 2200, to: 1500, time: 0.6, gain: 0.06, q: 0.7, attack: 0.05 }, { wave: 'sine', from: 95, to: 60, at: 0.5, time: 0.25, gain: 0.2 }]], every: [3, 6], echo: 0.26 }
};

/** Shortest time between two sounds of a kind, s: a car scraping along a barrier does not rattle. */
const GAP = 0.09;
/** A soft end takes this long. */
export const FADE_MS = 900;
/** Time constant of all gliding values, s. */
const GLIDE = 0.05;

type Ctor = new (options?: AudioContextOptions) => AudioContext;
export const audioConstructor = (win: unknown = globalThis): Ctor | undefined => {
  const w = win as { AudioContext?: Ctor; webkitAudioContext?: Ctor };
  return w.AudioContext ?? w.webkitAudioContext;
};

export interface RaceAudio {
  /** Call inside a press of the player: only then browsers allow sound. */
  wake(): void;
  setLevel(level: SoundLevel): void;
  setPlace(id: string): void;
  play(sounds: readonly Sound[]): void;
  /** How everything that lasts sounds now; `null` fades it out. */
  update(frame: SoundFrame | null): void;
  /** Silence until the next `wake` (pause, hidden page, menu); `soft` lets what sounds die away first. */
  rest(soft?: boolean): void;
  dispose(): void;
}

interface Motor {
  readonly tone: OscillatorNode;
  readonly gear: OscillatorNode;
  readonly gearGain: GainNode;
  readonly filter: BiquadFilterNode;
  readonly gain: GainNode;
  readonly pan: StereoPannerNode | null;
}
interface Graph {
  readonly ctx: BaseAudioContext;
  readonly noise: AudioBuffer;
  /** Everything goes in here. */
  readonly input: GainNode;
  readonly volume: GainNode;
  readonly wet: GainNode;
  readonly motors: Motor[];
  readonly roll: { readonly filter: BiquadFilterNode; readonly gain: GainNode };
  readonly skid: GainNode;
  readonly bed: { readonly filter: BiquadFilterNode; readonly gain: GainNode };
  readonly hum: { readonly tone: OscillatorNode; readonly gain: GainNode };
}

const MOTORS = 4;

export function createRaceAudio(ctor: Ctor | undefined, level: SoundLevel): RaceAudio {
  let graph: Graph | null = null;
  let broken = false;
  let place: Ambience | undefined;
  let nextNow = 0;
  const last = new Map<SoundId, number>();
  const rng = createRng(20261224);

  /** Two seconds of noise that every noisy sound reads from. */
  const makeNoise = (ctx: BaseAudioContext): AudioBuffer => {
    const n = Math.floor(ctx.sampleRate * 2);
    const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    const r = createRng(7);
    for (let i = 0; i < n; i++) data[i] = r.next() * 2 - 1;
    return buffer;
  };
  const gain = (ctx: BaseAudioContext, value: number): GainNode => {
    const g = ctx.createGain();
    g.gain.value = value;
    return g;
  };
  const band = (ctx: BaseAudioContext, type: BiquadFilterType, hz: number, q: number): BiquadFilterNode => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    return f;
  };
  const panner = (ctx: BaseAudioContext): StereoPannerNode | null => (typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null);

  const build = (ctx: BaseAudioContext): Graph => {
    const input = gain(ctx, 1);
    const volume = gain(ctx, 0);
    // Catches what would be too loud when many things happen at once.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.knee.value = 8;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.2;
    input.connect(volume);
    volume.connect(limiter);
    limiter.connect(ctx.destination);
    // Walls: the sound comes back a few times, duller each time.
    const wet = gain(ctx, 0);
    const delay = ctx.createDelay(0.5);
    delay.delayTime.value = 0.085;
    const again = gain(ctx, 0.42);
    const dull = band(ctx, 'lowpass', 2400, 0.5);
    input.connect(wet);
    wet.connect(delay);
    delay.connect(dull);
    dull.connect(volume);
    dull.connect(again);
    again.connect(delay);

    const noise = makeNoise(ctx);
    const loop = (rate: number): AudioBufferSourceNode => {
      const s = ctx.createBufferSource();
      s.buffer = noise;
      s.loop = true;
      s.playbackRate.value = rate;
      s.start();
      return s;
    };
    const osc = (type: OscillatorType, hz: number): OscillatorNode => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = hz;
      o.start();
      return o;
    };
    const motors = Array.from({ length: MOTORS }, (_, i): Motor => {
      const tone = osc('sawtooth', 60);
      const gear = osc('triangle', 200);
      const gearGain = gain(ctx, 0.3);
      const filter = band(ctx, 'lowpass', 600, 1.2);
      const g = gain(ctx, 0);
      const pan = i === 0 ? null : panner(ctx);
      tone.connect(filter);
      gear.connect(gearGain);
      gearGain.connect(filter);
      filter.connect(g);
      if (pan) {
        g.connect(pan);
        pan.connect(input);
      } else g.connect(input);
      return { tone, gear, gearGain, filter, gain: g, pan };
    });
    const layer = (rate: number, type: BiquadFilterType, hz: number, q: number) => {
      const filter = band(ctx, type, hz, q);
      const g = gain(ctx, 0);
      loop(rate).connect(filter);
      filter.connect(g);
      g.connect(input);
      return { filter, gain: g };
    };
    const roll = layer(1, 'bandpass', 700, 0.7);
    const skid = layer(0.93, 'bandpass', 1500, 7);
    const bed = layer(0.61, 'lowpass', 300, 0.4);
    const tone = osc('sine', 100);
    const humGain = gain(ctx, 0);
    tone.connect(humGain);
    humGain.connect(input);
    return { ctx, noise, input, volume, wet, motors, roll, skid: skid.gain, bed, hum: { tone, gain: humGain } };
  };

  const glide = (p: AudioParam, v: number, time = GLIDE) => {
    if (graph) p.setTargetAtTime(v, graph.ctx.currentTime, time);
  };
  const applyPlace = () => {
    if (!graph) return;
    glide(graph.wet.gain, place?.echo ?? 0);
    graph.bed.filter.frequency.value = place?.bed.hz ?? 300;
    if (place?.hum) graph.hum.tone.frequency.value = place.hum;
  };

  /** A short sound, straight into the graph; its nodes are gone when it has ended. */
  const strike = (g: Graph, layers: readonly Layer[], level01: number, where: number) => {
    const { ctx } = g;
    const out = gain(ctx, level01);
    const pan = where === 0 ? null : panner(ctx);
    if (pan) {
      pan.pan.value = where;
      out.connect(pan);
      pan.connect(g.input);
    } else out.connect(g.input);
    let left = layers.length;
    for (const l of layers) {
      const t = ctx.currentTime + 0.005 + (l.at ?? 0);
      const attack = Math.min(l.attack ?? 0.006, l.time / 2);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(l.gain, t + attack);
      env.gain.exponentialRampToValueAtTime(0.0008, t + l.time);
      env.connect(out);
      let source: AudioScheduledSourceNode;
      const slide = (p: AudioParam) => {
        p.setValueAtTime(l.from, t);
        p.exponentialRampToValueAtTime(l.to, t + l.time);
      };
      if (l.wave === 'noise') {
        const s = ctx.createBufferSource();
        s.buffer = g.noise;
        s.loop = true;
        const f = band(ctx, 'bandpass', l.from, l.q ?? 1);
        slide(f.frequency);
        s.connect(f);
        f.connect(env);
        // Not always the same bit of noise.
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
      source.onended = () => {
        env.disconnect();
        if (--left === 0) {
          out.disconnect();
          pan?.disconnect();
        }
      };
    }
  };

  /** Between `wake` and `rest`. */
  let awake = false;
  let early = 0;
  let resting: ReturnType<typeof setTimeout> | undefined;
  const running = (): Graph | null => (graph && awake && level !== 'off' && graph.ctx.state === 'running' ? graph : null);
  /** The context needs a moment to start: the first sounds are handed in already and wait there, but never more than a few. */
  const starting = (): Graph | null => (graph && awake && graph.ctx.state === 'suspended' && early++ < 2 ? graph : null);

  const audio: RaceAudio = {
    wake() {
      clearTimeout(resting);
      if (level === 'off' || broken || !ctor) return;
      try {
        if (!graph || graph.ctx.state === 'closed') {
          graph = build(new ctor({ latencyHint: 'interactive' }));
          applyPlace();
          nextNow = 0;
        }
        // Inside the press, always (iOS); if the browser still refuses, the next press asks again.
        void (graph.ctx as AudioContext).resume().catch(() => undefined);
        glide(graph.volume.gain, VOLUME[level], 0.08);
        awake = true;
        early = 0;
      } catch {
        // No audio device or none allowed: the race goes on in silence.
        broken = true;
        graph = null;
      }
    },
    setLevel(next) {
      level = next;
      if (level === 'off') audio.rest();
      else if (graph) glide(graph.volume.gain, VOLUME[level], 0.03);
    },
    setPlace(id) {
      place = AMBIENCE[id];
      nextNow = 0;
      applyPlace();
    },
    play(sounds) {
      if (!sounds.length) return;
      const g = running() ?? starting();
      if (!g) return;
      const now = g.ctx.currentTime;
      for (const s of sounds) {
        if (now - (last.get(s.id) ?? -1) < GAP) continue;
        last.set(s.id, now);
        strike(g, SOUNDS[s.id], Math.min(1, s.level), s.pan);
      }
    },
    update(frame) {
      const g = running();
      if (!g) return;
      g.motors.forEach((m, i) => {
        const s = frame?.motors[i];
        if (!s) return glide(m.gain.gain, 0);
        // A small electric motor: a buzz that climbs with the speed, and the whine of its gears above it.
        const hz = 52 + 215 * s.rev + 9 * i;
        glide(m.tone.frequency, hz);
        glide(m.gear.frequency, hz * 3.02);
        glide(m.gearGain.gain, 0.18 + 0.3 * s.rev);
        glide(m.filter.frequency, 260 + 900 * s.rev + 700 * s.load);
        glide(m.gain.gain, s.level * (i ? 0.13 : 0.1) * (0.35 + 0.35 * Math.min(1, s.rev) + 0.3 * s.load));
        if (m.pan) glide(m.pan.pan, s.pan);
      });
      glide(g.roll.gain.gain, frame ? 0.3 * frame.roll.level : 0);
      if (frame) glide(g.roll.filter.frequency, frame.roll.hz);
      glide(g.skid.gain, frame ? 0.5 * frame.skid : 0);
      glide(g.bed.gain.gain, frame && place ? place.bed.gain : 0, 0.4);
      glide(g.hum.gain.gain, frame && place?.hum ? 0.03 : 0, 0.4);
      const now = g.ctx.currentTime;
      if (frame && place && now >= nextNow) {
        const [a, b] = place.every;
        if (nextNow > 0) strike(g, place.now[rng.int(0, place.now.length - 1)] as readonly Layer[], 1, a === b ? 0.35 : rng.next() * 1.4 - 0.7);
        nextNow = now + a + rng.next() * (b - a);
      }
    },
    rest(soft = false) {
      clearTimeout(resting);
      if (soft && running()) {
        audio.update(null);
        resting = setTimeout(() => audio.rest(), FADE_MS);
        return;
      }
      awake = false;
      const g = graph;
      if (!g || g.ctx.state === 'closed') return;
      g.volume.gain.cancelScheduledValues(g.ctx.currentTime);
      g.volume.gain.value = 0;
      void (g.ctx as AudioContext).suspend().catch(() => undefined);
    },
    dispose() {
      clearTimeout(resting);
      awake = false;
      const g = graph;
      graph = null;
      broken = true;
      if (g && g.ctx.state !== 'closed') void (g.ctx as AudioContext).close().catch(() => undefined);
    }
  };
  return audio;
}
