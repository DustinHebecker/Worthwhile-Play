/** Soft plucked sounds with Web Audio, all computed. The context is made only inside a press and never while the sound is off. */
export type SoundId = 'ready' | 'count' | 'go' | 'out' | 'round';
interface Note {
  readonly from: number;
  readonly to: number;
  readonly at: number;
  readonly time: number;
  readonly gain: number;
}
const pluck = (hz: number, at = 0, gain = 0.22, time = 0.5): Note => ({ from: hz, to: hz, at, time, gain });
export const SOUNDS: Readonly<Record<SoundId, readonly Note[]>> = {
  ready: [pluck(392, 0, 0.14, 0.3)],
  count: [pluck(440, 0, 0.16, 0.2)],
  go: [pluck(587, 0, 0.2), pluck(880, 0.06, 0.12)],
  // A thread that snaps, not a crash.
  out: [{ from: 330, to: 150, at: 0, time: 0.35, gain: 0.26 }, pluck(1320, 0, 0.05, 0.08)],
  round: [pluck(392, 0.15), pluck(494, 0.27), pluck(587, 0.39, 0.22, 0.9)]
};
type Ctor = new () => AudioContext;
export const audioConstructor = (): Ctor | undefined => (typeof AudioContext === 'function' ? AudioContext : undefined);

export interface Audio {
  /** Call inside a press. */
  wake(): void;
  /** `step`: whole tones higher, by seat. */
  play(id: SoundId, step?: number): void;
  mute(off: boolean): void;
  rest(): void;
  dispose(): void;
}
export function createAudio(ctor: Ctor | undefined, muted: boolean): Audio {
  let ctx: AudioContext | null = null;
  let quiet = muted;
  let broken = ctor === undefined;
  return {
    wake() {
      if (quiet || broken || !ctor) return;
      try {
        ctx ??= new ctor();
      } catch {
        // No sound on this device: the game goes on without.
        broken = true;
        return;
      }
      void ctx.resume?.().catch(() => undefined);
    },
    play(id, step = 0) {
      if (!ctx || quiet) return;
      for (const n of SOUNDS[id]) {
        const t = ctx.currentTime + 0.005 + n.at;
        const env = ctx.createGain();
        env.gain.setValueAtTime(0, t);
        env.gain.linearRampToValueAtTime(n.gain, t + 0.008);
        env.gain.exponentialRampToValueAtTime(0.0008, t + n.time);
        env.connect(ctx.destination);
        const o = ctx.createOscillator();
        o.type = 'triangle';
        const pitch = 2 ** (step / 6);
        o.frequency.setValueAtTime(n.from * pitch, t);
        o.frequency.exponentialRampToValueAtTime(n.to * pitch, t + n.time);
        o.connect(env);
        o.start(t);
        o.stop(t + n.time + 0.02);
        o.onended = () => env.disconnect();
      }
    },
    mute(off) {
      quiet = off;
      if (off) this.rest();
    },
    rest() {
      if (ctx?.state === 'running') void ctx.suspend().catch(() => undefined);
    },
    dispose() {
      if (ctx) void ctx.close().catch(() => undefined);
      ctx = null;
      broken = true;
    }
  };
}
