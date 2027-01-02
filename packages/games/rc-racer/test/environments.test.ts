import { describe, expect, it, vi } from 'vitest';
import { curvatureAt } from '../src/ai';
import { PAD_RADIUS, padPositions } from '../src/boosters';
import { ENVIRONMENTS, type Prop } from '../src/environments';
import { HOLE } from '../src/gfx/props';
import { grounded, groundZ } from '../src/land';
import { BORE } from '../src/environments/wild';
import { compileTrack, levelAt, surfaceAt, SURFACES } from '../src/track';
import { assisted, environmentOf, newRace, TRACK_IDS, trackById } from '../src/rules';

// Compiles every track there is: seconds here, far more under mutation instrumentation (ADR 0021).
vi.setConfig({ testTimeout: 120_000 });

/** Heights between which a prop fills the air over a point, or null beside it. Round things count as round, leaning ones lean. */
function under(p: Prop, x: number, y: number): { readonly low: number; readonly high: number } | null {
  const [c, s] = [Math.cos(p.rot ?? 0), Math.sin(p.rot ?? 0)];
  const pitch = p.pitch ?? 0;
  const [u, v] = [(x - p.x) * c + (y - p.y) * s, -(x - p.x) * s + (y - p.y) * c];
  const z = p.z ?? 0;
  if (p.shape === 'bucket') {
    // Open towards +x; its shell stands round the road and leans outwards.
    const r = Math.hypot(u, v);
    return u < 0 && r > p.d / 2 && r < p.d / 2 + 0.24 ? { low: 0, high: p.h } : null;
  }
  // A hollow trunk has its way through along x.
  if (p.shape === 'hollow' && Math.abs(v) < (HOLE * p.w) / 2 - 0.02) return { low: z + HOLE * p.w * 0.93, high: z + p.h };
  if (p.shape === 'burrow' && Math.abs(v) < BORE.half * p.d - 0.1) return { low: z + BORE.high * p.h * Math.sqrt(1 - (v / (BORE.half * p.d)) ** 2) * 0.9, high: z + p.h };
  const w = p.w * Math.cos(pitch);
  if (Math.abs(u) > w / 2 || Math.abs(v) > p.d / 2) return null;
  if (!p.axis && ['cylinder', 'sphere', 'cone', 'tree', 'fir', 'fern', 'bush', 'rock', 'corn', 'heap', 'barrel', 'maize', 'flower', 'pot', 'basin', 'trunk', 'hollow', 'mushroom'].includes(p.shape) && (u / (p.w / 2)) ** 2 + (v / (p.d / 2)) ** 2 > 1) return null;
  // Of a tree only the trunk stands in anybody's way.
  if (p.shape === 'tree' && Math.hypot(u, v) > p.w * 0.12) return null;
  if (p.shape === 'palm' && Math.hypot(u, v) > p.h * 0.05 + 0.05) return null;
  const lift = pitch ? u * Math.tan(pitch) : 0;
  return { low: z + lift, high: z + lift + p.h / Math.cos(pitch) };
}

describe('environments', () => {
  it('have unique ids and unique track ids', () => {
    expect(new Set(ENVIRONMENTS.map((e) => e.id)).size).toBe(ENVIRONMENTS.length);
    expect(new Set(TRACK_IDS).size).toBe(TRACK_IDS.length);
    for (const id of TRACK_IDS) expect(environmentOf(id).tracks.some((t) => t.id === id)).toBe(true);
  });

  it('keep every track (walls included) inside the area', () => {
    for (const env of ENVIRONMENTS) {
      for (const def of env.tracks) {
        // On the land the whole area counts, and the road stays well inside it.
        const t = trackById(def.id);
        const all = [t, ...t.ways.map((w) => w.track)].flatMap((o) => [...o.left, ...o.right]);
        const [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])];
        const b = t.ground ? { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) } : t.bounds;
        expect(b.minX).toBeGreaterThan(0.1);
        expect(b.minY).toBeGreaterThan(0.1);
        expect(b.maxX).toBeLessThan(env.area.w - 0.1);
        expect(b.maxY).toBeLessThan(env.area.d - 0.1);
      }
    }
  });

  it('keep every prop off the road, its barrier and every other way round', () => {
    const inTheWay = new Set<string>();
    for (const env of ENVIRONMENTS) {
      for (const def of env.tracks) {
        const main = trackById(def.id);
        for (const { t, from, to } of [{ t: main, from: 0, to: main.centre.length }, ...main.ways.map((w) => ({ t: w.track, from: w.from, to: w.to }))]) {
          for (const p of [...grounded(main.ground, env.props), ...(def.legacy ? [] : (env.makeshift?.high ?? []))]) {
            const reach = Math.hypot(p.w, p.d) / 2;
            for (let i = from; i < to; i++) {
              const [c, g, half] = [t.centre[i]!, t.tangent[i]!, t.half[i]!];
              // Nobody drives through a gap, and a film of water or a painted key is no obstacle.
              // A hose lies across the road where it makes the cars hop.
              if (p.axis && p.h < 0.13 && t.ramps.some((r) => r.kick && Math.abs(r.sample - i) < 8)) continue;
              if (t.pit[i] || (p.z ?? 0) + p.h < 0.034 || (p.look === 'water' && p.h < 0.01) || Math.hypot(c[0] - p.x, c[1] - p.y) > reach + half + 0.1) continue;
              for (let k = -6; k <= 6; k++) {
                const off = (k / 6) * (half + 0.03);
                const at = under(p, c[0] - g[1] * off, c[1] + g[0] * off);
                if (!at) continue;
                // Below a raised road (a table and what stands under it) or well above the road is not in the way.
                const [level, side] = [levelAt(t, i, 0), levelAt(t, i, off)];
                if (!((side > 0 && at.high <= side + (def.legacy ? 0.25 : 0.03)) || at.low >= level + 0.8)) inTheWay.add(`${t.id} ${p.shape} at ${p.x}, ${p.y}`);
              }
            }
          }
        }
      }
    }
    expect([...inTheWay]).toEqual([]);
  });

  // A car that left the blanket for the mattress beside it fell through the bed.
  it('have an edge where the ground seems to go on beside a raised road of the newer places', () => {
    const through = new Set<string>();
    for (const env of ENVIRONMENTS) {
      const main = trackById(env.tracks[0]!.id);
      if (!main.slides) continue;
      const props = [...grounded(main.ground, env.props), ...(env.makeshift?.covers ?? []).flatMap((c) => c.props)];
      for (const { t, from, to } of [{ t: main, from: 0, to: main.centre.length }, ...main.ways.map((w) => ({ t: w.track, from: w.from, to: w.to }))])
        for (let i = from; i < to; i += 4)
          for (const s of [1, -1]) {
            if (t.height[i]! < 1 || t.pit[i] || !(s > 0 ? t.openLeft : t.openRight)[i]) continue;
            const [c, g, off] = [t.centre[i]!, t.tangent[i]!, s * (t.half[i]! + 0.5)];
            const [x, y] = [c[0] - g[1] * off, c[1] + g[0] * off];
            // The land itself carries a car; things do not.
            if (main.ground && groundZ(main.ground, x, y) > t.height[i]! - 0.3) continue;
            for (const p of props) {
              if (Math.hypot(p.x - x, p.y - y) > Math.hypot(p.w, p.d)) continue;
              const at = under(p, x, y);
              if (at && Math.abs(at.high - t.height[i]!) < 0.15) through.add(`${t.id} m ${(i / 10).toFixed(0)}: ${p.shape} at ${p.x}, ${p.y}`);
            }
          }
    }
    // The hay loft was published without one; its layout stays as it is.
    expect([...through].filter((w) => !w.startsWith('field-6~1 '))).toEqual([]);
  });

  it('keep every prop inside the area', () => {
    for (const env of ENVIRONMENTS) {
      for (const p of env.props) {
        // Turned and leaning things by their real outline; a street or a ditch may lead on out of an open place.
        const [c, s] = [Math.abs(Math.cos(p.rot ?? 0)), Math.abs(Math.sin(p.rot ?? 0))];
        const long = p.w * Math.cos(p.pitch ?? 0);
        const [w, d] = [long * c + p.d * s, long * s + p.d * c];
        // Round a place on the land the woods go on.
        const spare = env.area.h > 0 ? 1e-6 : trackById(env.tracks[0]!.id).ground ? 24 : 5;
        const where = `${env.id} ${p.shape} ${p.x}, ${p.y}`;
        expect(p.x - w / 2, where).toBeGreaterThanOrEqual(-spare);
        expect(p.y - d / 2, where).toBeGreaterThanOrEqual(-spare);
        expect(p.x + w / 2, where).toBeLessThanOrEqual(env.area.w + spare);
        expect(p.y + d / 2, where).toBeLessThanOrEqual(env.area.d + spare);
      }
    }
  });

  it('give every surface a colour; under the bed lies dust', () => {
    for (const env of ENVIRONMENTS) for (const def of env.tracks) for (const s of [...(def.surfaces ?? []), ...(def.legacy ? [] : (def.floors ?? []))]) if (s.surface !== 'floor' || env.colours.surfaces.floor !== undefined) expect(env.colours.surfaces[s.surface], `${def.id} ${s.surface}`).toBeDefined();
    const t = trackById(ENVIRONMENTS[0]!.tracks[0]!.id);
    expect(new Set(t.ways.flatMap((w) => w.track.floors.map((f) => f.surface)))).toContain('dust');
    expect(surfaceAt(t, t.centre[40]![0], t.centre[40]![1])).toBe('floor');
  });
});

describe('surfaces', () => {
  it('drive as described: puddles slipperiest, gravel slides more than grass, tiles are fast but slippery, grass is slow', () => {
    const grips = Object.entries(SURFACES).sort((a, b) => a[1].grip - b[1].grip).map(([k]) => k);
    expect(grips[0]).toBe('water');
    expect(SURFACES.gravel.grip).toBeLessThan(SURFACES.grass.grip);
    expect(SURFACES.tiles.grip).toBeLessThan(SURFACES.floor.grip);
    expect(SURFACES.tiles.speed).toBe(SURFACES.floor.speed);
    expect(SURFACES.grass.speed).toBeLessThan(SURFACES.gravel.speed);
    // Sand is the slowest ground a road is made of; between the maize, where no road runs, it is slower still.
    expect(Object.entries(SURFACES).filter(([, x]) => x.speed < SURFACES.sand.speed).map(([k]) => k)).toEqual(['maize']);
    for (const t of ENVIRONMENTS.flatMap((e) => e.tracks)) for (const d of [t, ...(t.ways ?? [])]) expect(d.floors?.some((f) => f.surface === 'maize'), t.id).not.toBe(true);
    expect(SURFACES.mud.grip).toBeLessThan(SURFACES.earth.grip);
    expect(SURFACES.leaves.grip).toBeLessThan(SURFACES.dust.grip);
    for (const sfc of Object.values(SURFACES)) {
      expect(sfc.grip).toBeGreaterThan(0);
      expect(sfc.speed).toBeGreaterThanOrEqual(0.5);
      expect(sfc.speed).toBeLessThanOrEqual(1);
    }
  });

  it('every environment has its own twist: a surface other than the plain floor or a conveyor belt, and booster pads on the road', () => {
    for (const env of ENVIRONMENTS) {
      for (const def of env.tracks.filter((t) => !t.legacy)) {
        const kinds = new Set([def.base ?? 'floor', ...(def.surfaces ?? []).map((p) => p.surface), ...(def.floors ?? []).map((p) => p.surface)]);
        kinds.delete('floor');
        expect(kinds.size + (def.belts ?? []).length + (def.movers ?? []).length, def.id).toBeGreaterThan(0);
        const t = trackById(def.id);
        expect(t.pads.length, def.id).toBeGreaterThanOrEqual(6);
        padPositions(t, t.pads).forEach((_, k) => expect(Math.abs(t.pads[k]!.offset) + PAD_RADIUS).toBeLessThanOrEqual(t.half[t.pads[k]!.sample]!));
        // The start/finish line has a straight run-up for the grid: no bend within 1 m behind it.
        for (let i = 1; i <= 10; i++) expect(curvatureAt(t, t.centre.length - i), def.id).toBeLessThan(0.2);
      }
    }
  });

  it('carpet is slower than floor and grips a little more', () => {
    expect(SURFACES.carpet.speed).toBeLessThan(SURFACES.floor.speed);
    expect(SURFACES.carpet.drag).toBeGreaterThan(SURFACES.floor.drag);
    expect(SURFACES.carpet.grip).toBeGreaterThan(SURFACES.floor.grip);
  });

  it('surfaceAt picks the last patch containing the point, else the base', () => {
    const t = compileTrack({ id: 'x', width: 1, gates: 2, points: [[0, 0], [4, 0], [4, 4], [0, 4]], surfaces: [{ surface: 'carpet', rect: [0, 0, 2, 2] }, { surface: 'floor', rect: [1, 1, 2, 2] }] });
    expect(surfaceAt(t, 0.5, 0.5)).toBe('carpet');
    expect(surfaceAt(t, 1.5, 1.5)).toBe('floor');
    expect(surfaceAt(t, 2, 0)).toBe('carpet');
    expect(surfaceAt(t, 3, 3)).toBe('floor');
    expect(compileTrack({ id: 'y', width: 1, gates: 2, points: [[0, 0], [4, 0], [4, 4]], base: 'carpet' }).base).toBe('carpet');
  });
});

describe('assists', () => {
  it('auto-throttle accelerates unless the player brakes; off leaves the input alone', () => {
    const on = newRace({ seed: 1, autoThrottle: true });
    const off = newRace({ seed: 1 });
    expect(assisted(on, { steer: 0.5, throttle: 0, brake: 0 })).toEqual({ steer: 0.5, throttle: 1, brake: 0 });
    expect(assisted(on, { steer: 0, throttle: 0, brake: 1 })).toEqual({ steer: 0, throttle: 0, brake: 1 });
    expect(assisted(off, { steer: 0, throttle: 0, brake: 0 })).toEqual({ steer: 0, throttle: 0, brake: 0 });
    expect(off.autoThrottle).toBe(false);
  });
});
