import { MeshBasicMaterial, Vector3, type BufferGeometry, type Mesh } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { CARS } from '../src/cars';
import { PARTS, STANDARD_MODS } from '../src/garage';
import { Batch } from '@wp/scene3d/batch';
import { buildCar } from '../src/gfx/car';
import { Grains, TyreMarks } from '../src/gfx/effects';
import { addProps } from '../src/gfx/props';
import { PROP_SHAPES } from '../src/environments/types';
import { addLaidRoad } from '../src/gfx/terrain';
import { trackById } from '../src/rules';
import { besideAt } from '../src/track';
import { Color } from 'three';

// Compiles every track there is: seconds here, far more under mutation instrumentation (ADR 0021).
vi.setConfig({ testTimeout: 120_000 });

const paint = new MeshBasicMaterial();

const meshes = (b: Batch): Mesh[] => b.meshes(() => paint).children as Mesh[];

describe('models', () => {
  it('every car with every tyre and weight stands on its wheels, inside its size, and stays light enough to draw four of', () => {
    for (const spec of CARS)
      for (const tyres of PARTS.tyres)
        for (const weight of PARTS.weight) {
          const car = buildCar(spec, 0xff0000, { ...STANDARD_MODS, tyres, weight }, 1, () => paint);
          car.root.updateMatrixWorld(true);
          let low = Infinity;
          let far = 0;
          let triangles = 0;
          const v = new Vector3();
          car.root.traverse((o) => {
            const g = (o as Mesh).geometry as BufferGeometry | undefined;
            if (!g) return;
            const p = g.getAttribute('position');
            triangles += p.count / 3;
            for (let i = 0; i < p.count; i++) {
              v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
              low = Math.min(low, v.y);
              far = Math.max(far, Math.abs(v.x));
            }
          });
          expect(car.wheels.filter((w) => w.front)).toHaveLength(2);
          expect(low).toBeGreaterThan(-0.015);
          expect(low).toBeLessThan(0.01);
          expect(far).toBeLessThan(spec.length * 0.62);
          expect(triangles).toBeLessThan(16_000);
        }
  });

  it('every kind of prop is drawn at its place', () => {
    for (const shape of PROP_SHAPES) {
      const b = new Batch();
      addProps(b, [{ shape, x: 5, y: 3, w: 0.6, d: 0.6, h: 0.8, colour: 0x808080 }]);
      const all = meshes(b);
      expect(all.length, shape).toBeGreaterThan(0);
      for (const m of all) {
        m.geometry.computeBoundingBox();
        const { min, max } = m.geometry.boundingBox!;
        // Heaps and bushes are clumps whose lower part is below the ground.
        expect(min.y, shape).toBeGreaterThan(shape === 'heap' ? -0.9 : shape === 'bush' || shape === 'rock' ? -0.3 : shape === 'crawler' || shape === 'bucket' ? -0.13 : -0.05);
        // The plates and the lip of a bucket stick out over and in front of it.
        if (shape === 'bucket') continue;
        expect(max.y, shape).toBeLessThan(1.4);
        expect(Math.abs((min.x + max.x) / 2 - 5), shape).toBeLessThan(0.4);
        expect(Math.abs((min.z + max.z) / 2 + 3), shape).toBeLessThan(0.4);
      }
    }
  });
});

describe('traces', () => {
  it('tyre marks grow only while pressed, never bridge a jump, and can be wiped', () => {
    const t = new TyreMarks();
    const c = new Color(0);
    const drawn = () => Array.from({ length: 700 }, (_, i) => t.mesh.geometry.getAttribute('color').getW(i * 6)).filter((a) => a > 0).length;
    t.draw(0, 0, 0, 0.01, 0, 0.5, c);
    expect(drawn()).toBe(0);
    t.draw(0, 0, 0.05, 0.01, 0, 0.5, c);
    expect(drawn()).toBe(1);
    t.draw(0, 0, 0.055, 0.01, 0, 0.5, c);
    expect(drawn()).toBe(1);
    t.draw(0, 5, 5, 0.01, 0, 0.5, c);
    expect(drawn()).toBe(1);
    t.draw(0, 5, 5.05, 0.01, 0, 0, c);
    t.draw(0, 5, 5.1, 0.01, 0, 0.5, c);
    expect(drawn()).toBe(1);
    t.clear();
    expect(drawn()).toBe(0);
  });

  it('grains fade out and never fall through the ground', () => {
    const g = new Grains();
    for (let i = 0; i < 400; i++) g.emit(1, 0.02, 1, 0, 0, 0, { colour: new Color(1, 1, 1), size: 0.1, life: 0.5, fall: 5 });
    for (let i = 0; i < 20; i++) g.update(1 / 60);
    const p = g.mesh.geometry.getAttribute('position');
    const look = g.mesh.geometry.getAttribute('look');
    for (let i = 0; i < p.count; i++) expect(p.getY(i)).toBeGreaterThanOrEqual(0.0059);
    expect(look.getW(0)).toBeGreaterThan(0);
    for (let i = 0; i < 60; i++) g.update(1 / 60);
    for (let i = 0; i < p.count; i++) expect(look.getW(i)).toBe(0);
    g.dispose();
  });
});

describe('the road on the land', () => {
  it('ends in a straight line where it is laid, and frays where it is loose', () => {
    const track = trackById('street-5');
    /** How far the outermost points lie beyond the edge of the road, m. */
    const beyond = (frays: boolean) => {
      const b = new Batch();
      addLaidRoad(() => b, track, () => ({ look: 'asphalt', colour: 0x5c6066, loose: true, frays }), 100, 200);
      const out: number[] = [];
      for (const mesh of b.meshes(() => new MeshBasicMaterial()).children as Mesh[]) {
        const p = mesh.geometry.getAttribute('position');
        for (let i = 0; i < p.count; i++) {
          const { i: k, off } = besideAt(track, p.getX(i), -p.getZ(i), [90, 120]);
          const over = Math.abs(off) - track.half[k]!;
          if (over > -0.2) out.push(over);
        }
      }
      expect(out.length).toBeGreaterThan(50);
      return out;
    };
    const even = beyond(false).map(Math.abs);
    expect(Math.max(...even)).toBeLessThan(0.02);
    const torn = beyond(true);
    expect(Math.max(...torn) - Math.min(...torn)).toBeGreaterThan(0.15);
  });
});
