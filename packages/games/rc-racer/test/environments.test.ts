import { describe, expect, it } from 'vitest';
import { curvatureAt } from '../src/ai';
import { PAD_RADIUS, padPositions } from '../src/boosters';
import { ENVIRONMENTS } from '../src/environments';
import { compileTrack, levelAt, surfaceAt, SURFACES } from '../src/track';
import { assisted, environmentOf, newRace, TRACK_IDS } from '../src/rules';

/** Distance from point (px, py) to an axis-aligned rectangle centred at (x, y) with size w × d (0 inside). */
const rectDistance = (px: number, py: number, x: number, y: number, w: number, d: number): number =>
  Math.hypot(Math.max(0, Math.abs(px - x) - w / 2), Math.max(0, Math.abs(py - y) - d / 2));

describe('environments', () => {
  it('have unique ids and unique track ids', () => {
    expect(new Set(ENVIRONMENTS.map((e) => e.id)).size).toBe(ENVIRONMENTS.length);
    expect(new Set(TRACK_IDS).size).toBe(TRACK_IDS.length);
    for (const id of TRACK_IDS) expect(environmentOf(id).tracks.some((t) => t.id === id)).toBe(true);
  });

  it('keep every track (walls included) inside the area', () => {
    for (const env of ENVIRONMENTS) {
      for (const def of env.tracks) {
        const b = compileTrack(def).bounds;
        expect(b.minX).toBeGreaterThan(0.1);
        expect(b.minY).toBeGreaterThan(0.1);
        expect(b.maxX).toBeLessThan(env.area.w - 0.1);
        expect(b.maxY).toBeLessThan(env.area.d - 0.1);
      }
    }
  });

  it('keep every prop off the road and its barrier (footprint, rotation ignored with a margin)', () => {
    const inTheWay = new Set<string>();
    for (const env of ENVIRONMENTS) {
      for (const def of env.tracks) {
        const t = compileTrack(def);
        for (const p of env.props) {
          const margin = (p.rot ? Math.max(p.w, p.d) * 0.25 : 0) + 0.04;
          t.centre.forEach((c, i) => {
            // Nobody drives through a gap, and a film of water or a painted key is no obstacle.
            if (t.pit[i] || (p.z ?? 0) + p.h < 0.025 || rectDistance(c[0], c[1], p.x, p.y, p.w, p.d) > def.width) return;
            const g = t.tangent[i]!;
            for (let k = -6; k <= 6; k++) {
              const off = (k / 6) * (def.width / 2 + 0.06);
              const [x, y] = [c[0] - g[1] * off, c[1] + g[0] * off];
              if (rectDistance(x, y, p.x, p.y, p.w + margin, p.d + margin) > 0) continue;
              // Below a raised road (a table and what stands under it) or well above the road is not in the way.
              const level = levelAt(t, i, 0);
              const [low, high] = [p.z ?? 0, (p.z ?? 0) + p.h];
              if (!((level > 0 && high <= level + 0.025) || low >= level + 0.85)) inTheWay.add(`${def.id} ${p.shape} at ${p.x}, ${p.y}`);
            }
          });
        }
      }
    }
    expect([...inTheWay]).toEqual([]);
  });

  it('keep every prop inside the area', () => {
    for (const env of ENVIRONMENTS) {
      for (const p of env.props) {
        expect(p.x - p.w / 2).toBeGreaterThanOrEqual(0);
        expect(p.y - p.d / 2).toBeGreaterThanOrEqual(0);
        expect(p.x + p.w / 2).toBeLessThanOrEqual(env.area.w);
        expect(p.y + p.d / 2).toBeLessThanOrEqual(env.area.d);
      }
    }
  });

  it('give every surface a colour and put carpet on part of the kids-room track', () => {
    for (const env of ENVIRONMENTS) for (const def of env.tracks) for (const s of def.surfaces ?? []) if (s.surface !== 'floor' || env.colours.surfaces.floor !== undefined) expect(env.colours.surfaces[s.surface]).toBeDefined();
    const t = compileTrack(ENVIRONMENTS[0]!.tracks[0]!);
    const kinds = new Set(t.centre.map((c) => surfaceAt(t, c[0], c[1])));
    expect(kinds).toEqual(new Set(['floor', 'carpet']));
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
    expect(Object.values(SURFACES).every((x) => x.speed >= SURFACES.sand.speed)).toBe(true);
    expect(SURFACES.mud.grip).toBeLessThan(SURFACES.earth.grip);
    expect(SURFACES.leaves.grip).toBeLessThan(SURFACES.dust.grip);
    for (const sfc of Object.values(SURFACES)) {
      expect(sfc.grip).toBeGreaterThan(0);
      expect(sfc.speed).toBeGreaterThan(0.5);
      expect(sfc.speed).toBeLessThanOrEqual(1);
    }
  });

  it('every environment has its own twist: a surface other than the plain floor or a conveyor belt, and booster pads on the road', () => {
    for (const env of ENVIRONMENTS) {
      for (const def of env.tracks.filter((t) => !t.legacy)) {
        const kinds = new Set([def.base ?? 'floor', ...(def.surfaces ?? []).map((p) => p.surface), ...(def.floors ?? []).map((p) => p.surface)]);
        kinds.delete('floor');
        expect(kinds.size + (def.belts ?? []).length, def.id).toBeGreaterThan(0);
        const t = compileTrack(def);
        expect(t.pads.length, def.id).toBeGreaterThanOrEqual(6);
        padPositions(t, t.pads).forEach((_, k) => expect(Math.abs(t.pads[k]!.offset) + PAD_RADIUS).toBeLessThanOrEqual(def.width / 2));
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
