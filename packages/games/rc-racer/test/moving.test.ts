import { Box3, MeshBasicMaterial, Vector3, type Group, type Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { ENVIRONMENTS } from '../src/environments';
import { between, createMovers } from '../src/gfx/moving';
import { moverAt } from '../src/movers';
import { trackById } from '../src/rules';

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
        const parts = track.movers.flatMap((d) => moverAt(d, tick));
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
});
