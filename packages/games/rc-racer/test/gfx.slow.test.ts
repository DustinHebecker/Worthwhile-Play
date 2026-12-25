/** Builds every place with everything in it: seconds, so a slow suite (ADR 0021). */
import { MeshBasicMaterial, type Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { Batch } from '@wp/scene3d/batch';
import { ENVIRONMENTS } from '../src/environments';
import { addBackdrop, addProps, addScatter } from '../src/gfx/props';
import { trackById } from '../src/rules';

const paint = new MeshBasicMaterial();
const meshes = (b: Batch): Mesh[] => b.meshes(() => paint).children as Mesh[];

describe('places', () => {
  it('stay within their budget of shapes and draw calls', () => {
    for (const env of ENVIRONMENTS) {
      const b = new Batch();
      const track = trackById(env.tracks[0]!.id);
      addProps(b, env.props);
      addScatter(b, env, track, 1);
      addBackdrop(b, env, 1);
      const all = meshes(b);
      expect(all.length, env.id).toBeLessThan(20);
      expect(all.reduce((n, m) => n + m.geometry.getAttribute('position').count / 3, 0), env.id).toBeLessThan(250_000);
      for (const m of all) expect(m.geometry.getAttribute('position').array.every(Number.isFinite), env.id).toBe(true);
    }
  }, 60_000);
});
