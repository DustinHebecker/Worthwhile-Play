import { Box3, MeshBasicMaterial, Vector3, type Group, type Mesh } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { ENVIRONMENTS } from '../src/environments';
import { between, createMovers } from '../src/gfx/moving';
import { moverAt, moverOn, steepness } from '../src/movers';
import { trackById } from '../src/rules';

// Compiles every track there is: seconds here, far more under mutation instrumentation (ADR 0021).
vi.setConfig({ testTimeout: 120_000 });

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

describe('what moves and the view', () => {
  it('knows whether a thing is between two points, or right in front of the first', () => {
    const box = new Box3(v(-1, 0, -1), v(1, 2, 1));
    expect(between(box, v(-3, 1, 0), v(3, 1, 0), 0.3)).toBe(true);
    expect(between(box, v(-3, 1, 0), v(-1.5, 1, 0), 0.3)).toBe(false);
    expect(between(box, v(3, 1, 0), v(5, 1, 0), 0.3)).toBe(false);
    expect(between(box, v(-3, 2.5, 0), v(3, 2.5, 0), 0.3)).toBe(false);
    expect(between(box, v(-3, 1, 1.2), v(3, 1, 1.2), 0.3)).toBe(false);
    // Aslant past a corner, and through it.
    expect(between(box, v(-3, 1, 0), v(0, 1, 3), 0.3)).toBe(false);
    expect(between(box, v(-2, 1, 0), v(0, 1, 2), 0.3)).toBe(true);
    // Behind the camera, but filling the picture.
    expect(between(box, v(1.2, 1, 0), v(5, 1, 0), 0.3)).toBe(true);
    expect(between(box, v(1.4, 1, 0), v(5, 1, 0), 0.3)).toBe(false);
  });

  it('turns every moving thing clear while it hides the car, and solid again', () => {
    const [full, thin] = [new MeshBasicMaterial(), new MeshBasicMaterial()];
    let checked = 0;
    for (const env of ENVIRONMENTS) {
      const track = trackById(env.tracks[0]!.id);
      if (!track.movers.length || !env.makeshift) continue;
      const movers = createMovers(track, env.makeshift.movers ?? [], () => full, () => thin);
      for (const tick of [0, 130, 777]) {
        movers.update(tick);
        const parts = track.movers.flatMap((d) => moverOn(track, d, tick));
        const look = (o: { x: number; y: number; z: number }) => v(o.x, o.z + 0.15, -o.y);
        const clearOnes = () => (movers.group.children as Group[]).filter((g) => (g.children[0] as Mesh | undefined)?.material === thin).length;
        // From 3 m on one side to 3 m on the other, right through the thing.
        const p = look(parts[0]!);
        const [a, b] = [p.clone().add(v(3, 0.2, 0.4)), p.clone().add(v(-3, -0.2, -0.4))];
        movers.clear(a, [b]);
        expect(clearOnes(), `${env.id} ${tick}`).toBeGreaterThan(0);
        // High above everything it hides nothing.
        movers.clear(v(p.x, 50, p.z), [v(p.x, 49, p.z)]);
        expect(clearOnes(), `${env.id} ${tick}`).toBe(0);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(12);
  });

  // Owner, 2026-12-28: "Das Skateboard im Skatepark sieht aus wie ein hoverboard und hat keinen Fahrer".
  it('leans the skater with the half-pipe: level at the bottom, wheels on the slope at both sides', () => {
    const env = ENVIRONMENTS.find((e) => e.id === 'skate-park')!;
    const track = trackById(env.tracks[0]!.id);
    const [def] = track.movers;
    const movers = createMovers(track, env.makeshift!.movers!, () => new MeshBasicMaterial());
    const rider = movers.group.children[0] as Group;
    const [side, bottom, other] = [0, def!.period / 4, def!.period / 2].map((tick) => {
      movers.update(tick);
      const p = moverAt(def!, tick)[0]!;
      expect(rider.rotation.z).toBeCloseTo(steepness(def!, p.x, p.y), 9);
      return rider.rotation.z;
    }) as [number, number, number];
    expect(side).toBeLessThan(-0.6);
    expect(bottom).toBeCloseTo(0, 6);
    expect(other).toBeCloseTo(-side, 6);
    // The same slope as from one moment to the next.
    for (const tick of [10, 30, 60, 75]) {
      const [a, b] = [moverAt(def!, tick)[0]!, moverAt(def!, tick + 0.01)[0]!];
      expect(Math.tan(steepness(def!, a.x, a.y))).toBeCloseTo((b.z - a.z) / ((b.x - a.x) * a.dir[0] + (b.y - a.y) * a.dir[1]), 2);
    }
    // A head as high as a child's, over a board.
    movers.update(def!.period / 4);
    const box = new Box3().setFromObject(rider);
    expect(box.max.y).toBeGreaterThan(1.15);
    // What does not swing stays level.
    const train = trackById('kids-room-4').movers[0]!;
    expect(steepness(train, 9, 4.75)).toBe(0);
  });
});
