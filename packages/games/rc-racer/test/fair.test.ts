/** Found by the orchestrator, 2026-12-28: a lap of 11 s by driving backwards into the end of a short cut, and a car set down beside the road for ever. */
import { describe, expect, it, vi } from 'vitest';
import { SKILLS } from '../src/ai';
import { NO_INPUT, type DriveInput } from '../src/physics';
import { whereIs } from '../src/mishap';
import { isValidState, RACE_TRACK_IDS, step, trackById, type RaceState } from '../src/rules';
import { nearestSample, trackOn, windowOf, type CompiledTrack } from '../src/track';
import { reference, started } from './drive';

// Compiles every track there is: seconds here, far more under mutation instrumentation (ADR 0021).
vi.setConfig({ testTimeout: 120_000 });

const pose = (t: CompiledTrack, i: number, off = 0, turn = 0) => {
  const [c, g] = [t.centre[i]!, t.tangent[i]!];
  const h = Math.atan2(g[1], g[0]) + turn;
  return { x: c[0] - g[1] * off, y: c[1] + g[0] * off, h: Math.atan2(Math.sin(h), Math.cos(h)) };
};

describe('laps', () => {
  it.each(RACE_TRACK_IDS)('%s: coming onto another way counts at most the two gates at its mouth, and none anywhere else on it', (id) => {
    const t = trackById(id);
    const r = started(id, { lap: 1 });
    const cars = (patch: object): RaceState => ({ ...r, cars: [{ ...r.cars[0]!, vx: 0, vy: 0, ...patch }] });
    let entered = 0;
    let counted = 0;
    t.ways.forEach((w, k) => {
      for (let s = w.from; s < w.to; s += 6)
        for (let g = 0; g < t.gates.length; g++) {
          const c = step(cars({ ...pose(w.track, s), nextGate: g }), NO_INPUT).cars[0]!;
          if (c.way !== k + 1) continue;
          entered++;
          const jump = c.nextGate - g;
          if (jump) counted++;
          expect(jump, `way ${k + 1} sample ${s} gate ${g}`).toBeGreaterThanOrEqual(0);
          expect(jump, `way ${k + 1} sample ${s} gate ${g}`).toBeLessThanOrEqual(s < w.mouth + 12 ? 2 : 1);
          // In the back half of it there is nothing to give away: only a gate that is really crossed.
          if (s > (w.from + w.to) / 2 && w.track.gateSample[g]! > s + 12) expect(jump).toBe(0);
        }
    });
    expect(entered).toBeGreaterThan(0);
    expect(counted).toBeLessThan(entered / 2);
  });

  it.each(RACE_TRACK_IDS)('%s: driving backwards from the line, on the road or into the end of another way, never brings the next gate nearer', (id) => {
    const t = trackById(id);
    for (let way = 0; way <= t.ways.length; way++) {
      const own = trackOn(t, way || undefined);
      const n = own.centre.length;
      let r = started(id, { ...pose(t, 4, 0, Math.PI), lap: 2, lapEnds: [1], nextGate: 1, falls: undefined } as never);
      r = { ...r, tick: 5 };
      let at = 4;
      for (let k = 0; k < 900; k++) {
        const c = r.cars[0]!;
        // Along the way's own line, against the direction.
        at = nearestSample(own, c.x, c.y, [at - 30, 40]);
        const p = own.centre[(((at - 9) % n) + n) % n]!;
        const err = Math.atan2(p[1] - c.y, p[0] - c.x) - c.h;
        const input: DriveInput = { steer: Math.max(-1, Math.min(1, -2.2 * Math.atan2(Math.sin(err), Math.cos(err)))), throttle: 0.6, brake: 0 };
        r = step(r, input);
        // Set back it may come to its gate honestly: the few metres from the line.
        expect([1, 2, 3], `way ${way} tick ${k}`).toContain(r.cars[0]!.nextGate);
        expect(r.cars[0]!.lapEnds.length).toBe(1);
      }
    }
  });
});

describe('a car that is set down', () => {
  it.each(RACE_TRACK_IDS)('%s: stands on the road and stays there, wherever it was lost and whatever gate comes next', (id) => {
    const t = trackById(id);
    const r = started(id, { lap: 1 });
    let checked = 0;
    [t, ...t.ways.map((w) => w.track)].forEach((own, way) => {
      const n = own.centre.length;
      own.gateSample.forEach((gate, g) => {
        // Around its gate, on and beyond both edges; the line from both sides.
        for (const d of [-70, -9, 6, 28, 48])
          for (const [k, off] of [0, 1.9, -1.9].entries()) {
            const s = (((gate + d) % n) + n) % n;
            const w = t.ways[way - 1];
            if (w && (s < w.from || s >= w.to)) continue;
            const falls = (Math.abs(d) + k + g) % 5;
            const lap = g === 0 && k === 1 ? 0 : 1;
            let q: RaceState = { ...r, cars: [{ ...r.cars[0]!, ...pose(own, s, off), vx: 0, vy: 0, nextGate: g, lap, out: 2, ...(falls ? { falls } : {}), ...(way ? { way } : {}) }] };
            q = step(q, NO_INPUT);
            const name = `way ${way} gate ${g} ${d}/${off} falls ${falls} lap ${lap}`;
            expect(q.cars[0]!.out, name).toBeLessThan(0);
            checked++;
            for (let i = 0; i < 12; i++) {
              q = step(q, NO_INPUT);
              const c = q.cars[0]!;
              expect(c.out ?? -1, `${name} at ${c.x.toFixed(2)},${c.y.toFixed(2)} tick ${i}`).toBeLessThan(0);
              const on = trackOn(t, c.way);
              if (!c.loop && c.boost.z === 0) expect(whereIs(on, c.x, c.y, windowOf(on, c.nextGate)).place, name).toBe('road');
            }
            expect(isValidState(q), name).toBe(true);
          }
      });
    });
    expect(checked).toBeGreaterThan(200);
  });
});

describe('a driver that stands crosswise before something', () => {
  it('goes past it where a car fits through, not into the corner beside it', () => {
    const id = 'kids-room-4';
    const t = trackById(id);
    const w = t.ways[0]!;
    for (const [s, turn] of [[530, 1.5], [534, 1.5], [566, -1.5], [560, 3.1]] as const) {
      const next = w.track.gateSample.findIndex((q) => q > s);
      let r = started(id, { ...pose(w.track, s, 0, turn), lap: 1, nextGate: next, way: 1 });
      for (let i = 0; i < 900 && r.cars[0]!.nextGate < next + 3; i++) r = step(r, reference(r, SKILLS.medium));
      expect(r.cars[0]!.nextGate, `${s}`).toBeGreaterThanOrEqual(next + 3);
    }
  });
});
