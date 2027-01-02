/**
 * Makes a flight audible with Web Audio: everything is computed, there are no recordings. The context is made only inside a press
 * of the player and never while the sound is off. Pause, menu and a hidden page silence it.
 *
 * A propeller is air chopped into pieces, not a tone: noise that swells with every blade, with a soft hum under it. That, and a
 * single motor per aircraft, is what keeps it from sounding like a drone (several steady whines beating against each other).
 */
import { createRng } from '@wp/game-core';
import type { PlaneId } from './planes';
import type { PlaceId } from './rules';
import type { Sound, SoundFrame, SoundId } from './sound';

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
export const SOUNDS: Readonly<Record<SoundId, readonly Layer[]>> = {
  count: [{ wave: 'triangle', from: 494, to: 494, time: 0.15, gain: 0.28 }],
  // An arm swings, the air takes over.
  throw: [{ wave: 'noise', from: 300, to: 1500, time: 0.5, gain: 0.8, q: 0.9, attack: 0.16 }],
  gate: [
    { wave: 'triangle', from: 659, to: 659, time: 0.14, gain: 0.22 },
    { wave: 'triangle', from: 988, to: 988, at: 0.09, time: 0.26, gain: 0.2 }
  ],
  finish: [
    { wave: 'triangle', from: 440, to: 440, time: 0.4, gain: 0.2 },
    { wave: 'triangle', from: 554, to: 554, at: 0.14, time: 0.45, gain: 0.2 },
    { wave: 'triangle', from: 659, to: 659, at: 0.28, time: 0.5, gain: 0.2 },
    { wave: 'triangle', from: 880, to: 880, at: 0.42, time: 1, gain: 0.22 }
  ],
  // Foam and balsa: hollow and light, nothing bursts.
  thing: [
    { wave: 'noise', from: 1000, to: 300, time: 0.16, gain: 1.1, q: 0.8 },
    { wave: 'triangle', from: 230, to: 95, time: 0.18, gain: 0.5 },
    { wave: 'noise', from: 1700, to: 900, at: 0.16, time: 0.1, gain: 0.5, q: 1.4 },
    { wave: 'noise', from: 1300, to: 700, at: 0.34, time: 0.1, gain: 0.35, q: 1.4 }
  ],
  ground: [
    { wave: 'triangle', from: 170, to: 65, time: 0.2, gain: 0.6 },
    { wave: 'noise', from: 700, to: 220, time: 0.28, gain: 0.9, q: 0.7 },
    { wave: 'noise', from: 900, to: 350, at: 0.24, time: 0.2, gain: 0.5, q: 0.9 }
  ],
  water: [
    { wave: 'noise', from: 600, to: 2600, time: 0.6, gain: 0.95, q: 0.7, attack: 0.03 },
    { wave: 'sine', from: 260, to: 90, time: 0.25, gain: 0.4 },
    { wave: 'sine', from: 520, to: 980, at: 0.35, time: 0.09, gain: 0.14 },
    { wave: 'sine', from: 430, to: 800, at: 0.5, time: 0.1, gain: 0.12 }
  ],
  // A small motor turns the legs, a latch clicks.
  gear: [
    { wave: 'triangle', from: 190, to: 260, time: 1.05, gain: 0.12, attack: 0.1 },
    { wave: 'noise', from: 900, to: 1200, time: 1.05, gain: 0.12, q: 2.5, attack: 0.1 },
    { wave: 'triangle', from: 320, to: 180, at: 1.05, time: 0.07, gain: 0.2 }
  ],
  landed: [
    { wave: 'noise', from: 1500, to: 700, time: 0.1, gain: 0.5, q: 1.6 },
    { wave: 'triangle', from: 392, to: 392, at: 0.12, time: 0.2, gain: 0.16 },
    { wave: 'triangle', from: 523, to: 523, at: 0.24, time: 0.35, gain: 0.16 }
  ],
  figure: [
    { wave: 'triangle', from: 523, to: 523, time: 0.16, gain: 0.2 },
    { wave: 'triangle', from: 659, to: 659, at: 0.08, time: 0.18, gain: 0.2 },
    { wave: 'triangle', from: 784, to: 784, at: 0.16, time: 0.4, gain: 0.2 }
  ],
  // Far off and deep: a thump, then rubble.
  blast: [
    { wave: 'sine', from: 95, to: 32, time: 0.9, gain: 1.1 },
    { wave: 'noise', from: 420, to: 90, time: 1.3, gain: 1.2, q: 0.6 },
    { wave: 'noise', from: 900, to: 300, at: 0.5, time: 1.4, gain: 0.35, q: 0.8, attack: 0.2 }
  ],
  // It goes up with a hiss and bursts softly, three times.
  rocket: [0, 1.1, 2.2].flatMap((at): Layer[] => [
    { wave: 'noise', from: 900, to: 2800, at, time: 0.55, gain: 0.28, q: 3, attack: 0.08 },
    { wave: 'sine', from: 180, to: 60, at: at + 0.6, time: 0.3, gain: 0.5 },
    { wave: 'noise', from: 2600, to: 1500, at: at + 0.7, time: 0.6, gain: 0.25, q: 1.2 }
  ]),
  // A small steam whistle, two notes at once.
  whistle: [
    { wave: 'triangle', from: 740, to: 720, time: 0.9, gain: 0.11, attack: 0.06 },
    { wave: 'triangle', from: 932, to: 905, time: 0.9, gain: 0.09, attack: 0.06 },
    { wave: 'noise', from: 2600, to: 2300, time: 0.8, gain: 0.12, q: 2, attack: 0.05 }
  ],
  edge: [{ wave: 'sine', from: 440, to: 330, time: 0.4, gain: 0.2 }]
};

/** How each aircraft sounds. */
export interface Voice {
  /** Blades passing per second at rest and at full speed. */
  readonly low: number;
  readonly high: number;
  /** Shares: chopped air, hum under it, rough motor. */
  readonly chop: number;
  readonly hum: number;
  readonly rough: number;
  /** Middle of the chopped noise, Hz. */
  readonly hz: number;
  /** Rushing air: loudness, and a whistle at slits and tips. */
  readonly air: number;
  readonly whistle: number;
}
export const VOICES: Readonly<Record<PlaneId, Voice>> = {
  // A large slow propeller: soft flutter.
  trainer: { low: 38, high: 92, chop: 0.62, hum: 0.12, rough: 0.05, hz: 620, air: 0.5, whistle: 0.02 },
  // A small strong motor that growls when it pulls.
  aerobat: { low: 52, high: 128, chop: 0.55, hum: 0.12, rough: 0.2, hz: 900, air: 0.55, whistle: 0.03 },
  // Mostly wind; the folding propeller whispers.
  glider: { low: 44, high: 84, chop: 0.26, hum: 0.05, rough: 0.02, hz: 1100, air: 0.72, whistle: 0.09 },
  // A broad propeller and wires that hum in the wind.
  biplane: { low: 34, high: 88, chop: 0.62, hum: 0.16, rough: 0.12, hz: 540, air: 0.58, whistle: 0.05 },
  // A small propeller behind the wing, high and thin.
  wing: { low: 62, high: 150, chop: 0.5, hum: 0.1, rough: 0.1, hz: 1150, air: 0.66, whistle: 0.05 },
  seaplane: { low: 36, high: 90, chop: 0.62, hum: 0.14, rough: 0.06, hz: 580, air: 0.52, whistle: 0.02 },
  // Jets: a broad rush that swells, hardly any beat.
  stealth: { low: 150, high: 330, chop: 0.34, hum: 0.02, rough: 0.34, hz: 1500, air: 0.85, whistle: 0.07 },
  twinjet: { low: 120, high: 240, chop: 0.24, hum: 0.02, rough: 0.12, hz: 1700, air: 0.72, whistle: 0.08 },
  jumbo: { low: 100, high: 210, chop: 0.28, hum: 0.03, rough: 0.14, hz: 1300, air: 0.76, whistle: 0.07 },
  // Four large propellers with many blades: a deep, even drone.
  hauler: { low: 46, high: 88, chop: 0.56, hum: 0.2, rough: 0.12, hz: 420, air: 0.6, whistle: 0.02 },
  // Four broad jets that whine while they gather speed.
  freighter: { low: 90, high: 190, chop: 0.3, hum: 0.04, rough: 0.18, hz: 1100, air: 0.8, whistle: 0.09 },
  scooper: { low: 40, high: 96, chop: 0.62, hum: 0.15, rough: 0.1, hz: 520, air: 0.55, whistle: 0.02 },
  // Twelve propellers that never beat quite alike.
  flyingboat: { low: 30, high: 70, chop: 0.62, hum: 0.2, rough: 0.16, hz: 430, air: 0.55, whistle: 0.02 },
  liftjet: { low: 140, high: 310, chop: 0.36, hum: 0.03, rough: 0.32, hz: 1300, air: 0.8, whistle: 0.06 },
  // Two broad rotors: slow, heavy beats.
  tiltrotor: { low: 18, high: 34, chop: 0.72, hum: 0.16, rough: 0.1, hz: 380, air: 0.5, whistle: 0.02 },
  tailsitter: { low: 48, high: 116, chop: 0.58, hum: 0.14, rough: 0.22, hz: 760, air: 0.55, whistle: 0.03 },
  gyro: { low: 36, high: 88, chop: 0.6, hum: 0.14, rough: 0.16, hz: 560, air: 0.55, whistle: 0.03 },
  // Helicopters: few blades beat slowly, many run together to a hum; large ones are deeper.
  heli: { low: 17, high: 27, chop: 0.72, hum: 0.14, rough: 0.14, hz: 420, air: 0.46, whistle: 0.02 },
  coax: { low: 26, high: 40, chop: 0.68, hum: 0.18, rough: 0.12, hz: 440, air: 0.46, whistle: 0.02 },
  tandem: { low: 15, high: 23, chop: 0.8, hum: 0.16, rough: 0.14, hz: 300, air: 0.48, whistle: 0.01 },
  synchro: { low: 20, high: 30, chop: 0.58, hum: 0.16, rough: 0.08, hz: 480, air: 0.44, whistle: 0.02 },
  seacopter: { low: 22, high: 33, chop: 0.72, hum: 0.2, rough: 0.16, hz: 340, air: 0.48, whistle: 0.01 },
  firecopter: { low: 21, high: 32, chop: 0.72, hum: 0.17, rough: 0.14, hz: 380, air: 0.47, whistle: 0.01 },
  crane: { low: 20, high: 29, chop: 0.76, hum: 0.22, rough: 0.18, hz: 280, air: 0.48, whistle: 0.01 },
  // Small fast rotors: a whirr, and a whine where they turn hard.
  camdrone: { low: 110, high: 170, chop: 0.4, hum: 0.14, rough: 0.05, hz: 1300, air: 0.4, whistle: 0.02 },
  racedrone: { low: 150, high: 320, chop: 0.42, hum: 0.1, rough: 0.2, hz: 1900, air: 0.6, whistle: 0.05 }
};

/** The place itself: a soft bed of noise, and something now and then. */
interface Ambience {
  readonly hz: number;
  readonly gain: number;
  readonly now: readonly (readonly Layer[])[];
  /** Seconds between those, at least and at most. */
  readonly every: readonly [number, number];
}
const chirp = (a: number, b: number, n: number, gap: number, gain: number): Layer[] => Array.from({ length: n }, (_, i) => ({ wave: 'sine', from: a, to: b, at: i * gap, time: 0.09, gain, attack: 0.02 }));
export const AMBIENCE: Readonly<Record<PlaceId, Ambience>> = {
  // The river, and birds in the trees.
  bridges: { hz: 520, gain: 0.035, now: [chirp(3000, 3800, 3, 0.14, 0.035), chirp(4200, 3500, 4, 0.1, 0.028), chirp(2500, 2850, 2, 0.26, 0.035)], every: [3, 9] },
  // Waves along the hull, and gulls.
  carrier: { hz: 260, gain: 0.06, now: [chirp(1500, 1050, 3, 0.24, 0.03), chirp(1750, 1200, 2, 0.32, 0.026), chirp(1300, 1550, 4, 0.16, 0.022)], every: [5, 14] },
  // Fans and transformers; now and then a hammer on steel far away.
  halls: { hz: 190, gain: 0.05, now: [chirp(760, 700, 3, 0.42, 0.03), chirp(980, 930, 2, 0.6, 0.026), chirp(540, 500, 4, 0.36, 0.03)], every: [6, 16] },
  // Traffic far below, a bell now and then.
  canyon: { hz: 230, gain: 0.055, now: [chirp(1320, 1310, 2, 0.35, 0.026), chirp(880, 875, 1, 0.3, 0.03), chirp(2600, 3100, 3, 0.15, 0.02)], every: [6, 15] },
  // Surf at the foot of the cliff, and gulls.
  cliff: { hz: 330, gain: 0.07, now: [chirp(1600, 1100, 4, 0.22, 0.032), chirp(1850, 1250, 2, 0.3, 0.028), chirp(1350, 1650, 3, 0.18, 0.024)], every: [4, 11] },
  // Engines and water at the quay; a crane's warning tone, steel on steel.
  port: { hz: 210, gain: 0.06, now: [chirp(1180, 1180, 4, 0.5, 0.02), chirp(620, 560, 2, 0.4, 0.034), chirp(1600, 1100, 3, 0.24, 0.024)], every: [6, 15] },
  // Wind over the snow, the rope of the cable car on its rollers, a bell in the village.
  winter: { hz: 420, gain: 0.05, now: [chirp(240, 235, 4, 0.16, 0.034), chirp(1046, 1040, 3, 0.7, 0.018), chirp(2900, 3300, 2, 0.2, 0.018)], every: [7, 18] },
  // The fountain, and birds under the glass.
  palmhouse: { hz: 640, gain: 0.045, now: [chirp(2200, 3000, 4, 0.12, 0.03), chirp(1450, 1250, 2, 0.34, 0.028), chirp(3400, 2700, 5, 0.09, 0.022)], every: [3, 9] },
  // Motors that run empty, a bell, a bar of an organ being tried.
  fairground: { hz: 240, gain: 0.05, now: [chirp(1568, 1560, 2, 0.4, 0.024), chirp(784, 988, 4, 0.22, 0.022), chirp(523, 659, 3, 0.26, 0.026)], every: [6, 15] },
  // Drops that fall into water, far away and near.
  cave: { hz: 160, gain: 0.045, now: [chirp(1900, 1350, 1, 0.3, 0.036), chirp(1500, 1050, 2, 0.9, 0.028), chirp(2300, 1700, 3, 0.55, 0.02)], every: [2, 6] },
  // Wind in old walls, ravens, a bell far away.
  castle: { hz: 360, gain: 0.055, now: [chirp(620, 480, 3, 0.26, 0.03), chirp(700, 520, 2, 0.3, 0.028), chirp(988, 984, 3, 0.8, 0.018)], every: [5, 14] },
  // Gravel that trickles down, a lorry far off, a buzzard above the pit.
  quarry: { hz: 280, gain: 0.05, now: [chirp(1500, 900, 5, 0.07, 0.02), chirp(2400, 1700, 2, 0.5, 0.03), chirp(360, 330, 3, 0.3, 0.03)], every: [6, 16] },
  // Sparrows on the roofs, the clock of the town hall, a bar of music being tried.
  town: { hz: 250, gain: 0.045, now: [chirp(3200, 3700, 4, 0.11, 0.026), chirp(660, 655, 2, 0.9, 0.024), chirp(523, 784, 4, 0.2, 0.02)], every: [5, 14] }
};

type Ctor = new (options?: AudioContextOptions) => AudioContext;
export const audioConstructor = (win: unknown = globalThis): Ctor | undefined => {
  const w = win as { AudioContext?: Ctor; webkitAudioContext?: Ctor };
  return w.AudioContext ?? w.webkitAudioContext;
};
export interface FlightAudio {
  /** Call inside a press of the player: only then browsers allow sound. */
  wake(): void;
  setLevel(level: SoundLevel): void;
  setScene(place: PlaceId, plane: PlaneId): void;
  play(sounds: readonly Sound[]): void;
  update(frame: SoundFrame): void;
  /** Silence until the next `wake`. */
  rest(): void;
  dispose(): void;
}

/** Time constant of gliding values, s. */
const GLIDE = 0.06;
/** Shortest time between two sounds of a kind, s. */
const GAP = 0.12;
const PROPELLERS = 4;
/** No two aircraft turn alike, so that they never beat against each other. */
const TUNING = [1, 0.86, 1.13, 0.75] as const;

interface Propeller {
  readonly blades: OscillatorNode;
  readonly hum: OscillatorNode;
  readonly motor: OscillatorNode;
  readonly chopped: GainNode;
  readonly humGain: GainNode;
  readonly motorGain: GainNode;
  readonly band: BiquadFilterNode;
  readonly gain: GainNode;
  readonly pan: StereoPannerNode | null;
}
interface Graph {
  readonly ctx: AudioContext;
  readonly noise: AudioBuffer;
  readonly input: GainNode;
  readonly volume: GainNode;
  readonly main: GainNode;
  readonly propellers: readonly Propeller[];
  readonly air: { readonly filter: BiquadFilterNode; readonly gain: GainNode };
  readonly whistle: { readonly filter: BiquadFilterNode; readonly gain: GainNode };
  readonly shake: GainNode;
  readonly rails: GainNode;
  readonly bed: { readonly filter: BiquadFilterNode; readonly gain: GainNode };
}

export function createFlightAudio(ctor: Ctor | undefined, first: SoundLevel): FlightAudio {
  let level = first;
  let graph: Graph | null = null;
  let broken = false;
  let awake = false;
  let voice = VOICES.trainer;
  let place: Ambience = AMBIENCE.bridges;
  let next = 0;
  const last = new Map<SoundId, number>();
  const rng = createRng(20261225);

  const build = (ctx: AudioContext): Graph => {
    const gain = (v: number): GainNode => {
      const g = ctx.createGain();
      g.gain.value = v;
      return g;
    };
    const band = (type: BiquadFilterType, hz: number, q: number): BiquadFilterNode => {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = hz;
      f.Q.value = q;
      return f;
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
    const r = createRng(7);
    for (let i = 0; i < data.length; i++) data[i] = r.next() * 2 - 1;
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
    const layer = (rate: number, type: BiquadFilterType, hz: number, q: number) => {
      const filter = band(type, hz, q);
      const g = gain(0);
      loop(rate).connect(filter);
      filter.connect(g);
      g.connect(input);
      return { filter, gain: g };
    };
    const propellers = Array.from({ length: PROPELLERS }, (_, i): Propeller => {
      const out = gain(0);
      const pan = i > 0 && typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      if (pan) {
        out.connect(pan);
        pan.connect(input);
      } else out.connect(input);
      const blades = osc('sine', 60);
      const hum = osc('triangle', 60);
      const motor = osc('sawtooth', 30);
      // Never quite even: the turning speed wavers slowly and irregularly.
      const slow = band('lowpass', 5, 0.5);
      const cents = gain(220);
      loop(0.012 + 0.003 * i).connect(slow);
      slow.connect(cents);
      for (const o of [blades, hum, motor]) cents.connect(o.detune);
      // Noise that swells with every blade.
      const filter = band('bandpass', 600, 0.8);
      const swell = gain(0.5);
      const depth = gain(0.5);
      blades.connect(depth);
      depth.connect(swell.gain);
      loop(0.8 + 0.09 * i).connect(filter);
      filter.connect(swell);
      const chopped = gain(0);
      swell.connect(chopped);
      chopped.connect(out);
      const humGain = gain(0);
      hum.connect(humGain);
      humGain.connect(out);
      const soft = band('lowpass', 900, 0.6);
      const motorGain = gain(0);
      motor.connect(soft);
      soft.connect(motorGain);
      motorGain.connect(out);
      return { blades, hum, motor, chopped, humGain, motorGain, band: filter, gain: out, pan };
    });
    const air = layer(1, 'bandpass', 500, 0.5);
    const whistle = layer(0.9, 'bandpass', 2300, 9);
    const bed = layer(0.61, 'lowpass', 400, 0.4);
    // A stall: low noise, broken up about eleven times a second.
    const shudder = layer(0.5, 'lowpass', 260, 0.7);
    shudder.gain.disconnect();
    const beat = gain(0.5);
    const beats = gain(0.5);
    osc('triangle', 11).connect(beats);
    beats.connect(beat.gain);
    shudder.gain.connect(beat);
    beat.connect(input);
    // Wheels over the joints of the rails: dull noise in a steady rhythm.
    const rolling = layer(0.7, 'bandpass', 330, 0.7);
    rolling.gain.disconnect();
    const joints = gain(0.55);
    const jolt = gain(0.45);
    osc('sawtooth', 3.4).connect(jolt);
    jolt.connect(joints.gain);
    rolling.gain.connect(joints);
    joints.connect(input);
    return { ctx, noise, input, volume, main, propellers, air, whistle, shake: shudder.gain, rails: rolling.gain, bed };
  };

  const glide = (p: AudioParam, v: number, time = GLIDE) => {
    if (graph) p.setTargetAtTime(v, graph.ctx.currentTime, time);
  };
  const strike = (g: Graph, layers: readonly Layer[], loud: number) => {
    const { ctx } = g;
    for (const l of layers) {
      const t = ctx.currentTime + 0.005 + (l.at ?? 0);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(l.gain * loud, t + Math.min(l.attack ?? 0.006, l.time / 2));
      env.gain.exponentialRampToValueAtTime(0.0008, t + l.time);
      env.connect(g.input);
      const slide = (p: AudioParam) => {
        p.setValueAtTime(l.from, t);
        p.exponentialRampToValueAtTime(l.to, t + l.time);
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
    setScene(p, plane) {
      place = AMBIENCE[p];
      voice = VOICES[plane];
      scene();
    },
    play(sounds) {
      if (!graph || !awake) return;
      const now = graph.ctx.currentTime;
      for (const s of sounds) {
        if (now - (last.get(s.id) ?? -9) < GAP) continue;
        last.set(s.id, now);
        strike(graph, SOUNDS[s.id], s.level);
      }
    },
    update(f) {
      if (!graph || !awake) return;
      const g = graph;
      g.propellers.forEach((p, i) => {
        const s = f.propellers[i];
        glide(p.gain.gain, s ? s.level * (i === 0 ? 1 : 0.8) : 0);
        if (!s || s.level === 0) return;
        const hz = (voice.low + (voice.high - voice.low) * s.rev) * TUNING[i]! * s.shift;
        glide(p.blades.frequency, hz);
        glide(p.hum.frequency, hz);
        glide(p.motor.frequency, hz / 2);
        glide(p.band.frequency, voice.hz * (0.7 + 0.6 * s.rev) * s.shift);
        glide(p.chopped.gain, voice.chop * (0.45 + 0.55 * s.load));
        glide(p.humGain.gain, voice.hum * (0.5 + 0.5 * s.load));
        glide(p.motorGain.gain, voice.rough * s.load);
        if (p.pan) glide(p.pan.pan, s.pan);
      });
      glide(g.air.gain.gain, voice.air * f.air.level);
      glide(g.air.filter.frequency, 260 + 1100 * f.air.bright);
      glide(g.whistle.gain.gain, voice.whistle * f.air.level * 4);
      glide(g.whistle.filter.frequency, 1300 + 1500 * f.air.bright);
      glide(g.shake.gain, 0.9 * f.shake);
      glide(g.rails.gain, 0.9 * f.rails);
      const now = g.ctx.currentTime;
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
