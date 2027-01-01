/** Builds every place with everything in it: seconds, so a slow suite (ADR 0021). */
import { Box3, DoubleSide, MeshBasicMaterial, Raycaster, Vector3, type Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { Batch } from '@wp/scene3d/batch';
import { ENVIRONMENTS } from '../src/environments';
import { addMakeshift } from '../src/gfx/makeshift';
import { addBackdrop, addProps, addScatter } from '../src/gfx/props';
import { grounded } from '../src/land';
import { fromLoop } from '../src/loops';
import { trackById } from '../src/rules';
import { levelAt, type CompiledTrack } from '../src/track';

const paint = new MeshBasicMaterial();
const meshes = (b: Batch): Mesh[] => b.meshes(() => paint).children as Mesh[];

describe('places', () => {
  // A wide place on the land is drawn in squares, and only those in view: of all that stands there at most a part counts.
  it('stay within their budget of shapes and draw calls', () => {
    for (const env of ENVIRONMENTS) {
      const b = new Batch();
      const track = trackById(env.tracks[0]!.id);
      addProps(b, grounded(track.ground, env.props));
      addScatter(b, env, track, 1);
      addBackdrop(b, env, 1);
      const all = meshes(b);
      expect(all.length, env.id).toBeLessThan(20);
      expect(all.reduce((n, m) => n + m.geometry.getAttribute('position').count / 3, 0), env.id).toBeLessThan(track.ground ? 420_000 : 250_000);
      for (const m of all) expect(m.geometry.getAttribute('position').array.every(Number.isFinite), env.id).toBe(true);
    }
  }, 60_000);

  // Owner, 2026-12-25: "Beim Verlassen der Badewanne muss man gegen eine Wand fahren": the underside of the tub lay across it like a lid.
  const walked = ENVIRONMENTS.filter((env) => env.makeshift);
  it('are nearly all of them lined with things of their own', () => expect(walked.length).toBeGreaterThanOrEqual(8));

  // One test per place: together they are minutes of work.
  it.each(walked.map((env) => [env.id, env] as const))('%s has nothing in the way of car and camera that the car does not run into, on the road and on every other way', (_, env) => {
    const solid = new MeshBasicMaterial({ side: DoubleSide });
    const makeshift = env.makeshift!;
    const track = trackById(env.tracks[0]!.id);
    const batches = [new Batch()];
    addProps(batches[0]!, grounded(track.ground, env.props));
    addMakeshift(batches[0]!, { ...env, makeshift }, track, false, () => {
      batches.push(new Batch());
      return batches[batches.length - 1]!;
    }, new Batch());
    const things = batches.flatMap((b) => b.meshes(() => solid).children as Mesh[]).map((mesh) => ({ mesh, box: new Box3().setFromObject(mesh) }));
    const ray = new Raycaster();
    const roads: [CompiledTrack, number, number][] = [[track, 0, track.centre.length], ...track.ways.map((w): [CompiledTrack, number, number] => [w.track, w.from, w.to])];
    for (const [t, from, to] of roads)
      for (let i = from; i + 8 < to; i += 8)
        for (const up of [0.2, 0.6]) {
          // Along the driving line, as high as the roof of a car and as the camera; not where the road breaks off.
          // At the foot of a loop the road is the loop.
          if (t.loops.some((_, k) => Math.abs(fromLoop(t, k, i + 4)) < 16)) continue;
          if (t.pit[i] || t.pit[i + 8] || Math.abs(t.height[i]! - t.height[i + 8]!) > 0.3) continue;
          const at = (k: number) => {
            const [p, c, g] = [t.path[k]!, t.centre[k]!, t.tangent[k]!];
            return new Vector3(p[0], levelAt(t, k, -(p[0] - c[0]) * g[1] + (p[1] - c[1]) * g[0]) + up, -p[1]);
          };
          const [a, b] = [at(i), at(i + 8)];
          const long = a.distanceTo(b);
          ray.set(a, b.sub(a).normalize());
          ray.far = long;
          const hit = things.filter((o) => ray.ray.intersectsBox(o.box)).flatMap((o) => ray.intersectObject(o.mesh))[0];
          expect(hit?.point, `${t.id} sample ${i}, ${up} m up`).toBeUndefined();
        }
  }, 120_000);
});
