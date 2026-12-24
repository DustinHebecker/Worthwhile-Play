import { MeshBasicMaterial, Vector3, type BufferGeometry, type Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { CARS } from '../src/cars';
import { PARTS, STANDARD_MODS } from '../src/garage';
import { ball, bar, Batch, clump, drum, hull, softBox, spike } from '../src/gfx/batch';
import { buildCar } from '../src/gfx/car';
import { Grains, TyreMarks } from '../src/gfx/effects';
import { addBackdrop, addProps, addScatter } from '../src/gfx/props';
import { drawSky } from '../src/gfx/sky';
import { drawLook, drawNormals, FINISH, LOOKS, UNTEXTURED } from '../src/gfx/textures';
import { ENVIRONMENTS } from '../src/environments';
import { PROP_SHAPES } from '../src/environments/types';
import { compileTrack } from '../src/track';
import { Color } from 'three';

const paint = new MeshBasicMaterial();

/** Volume enclosed by a closed surface: positive only if its triangles face outwards. */
function volume(geometry: BufferGeometry): number {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const p = g.getAttribute('position');
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  let v = 0;
  for (let i = 0; i < p.count; i += 3) v += a.fromBufferAttribute(p, i).dot(b.fromBufferAttribute(p, i + 1).cross(c.fromBufferAttribute(p, i + 2))) / 6;
  return v;
}
const meshes = (b: Batch): Mesh[] => b.meshes(() => paint).children as Mesh[];

describe('materials drawn by code', () => {
  it('every look has a finish; textured ones give a full, reproducible picture that keeps the colour about as bright', () => {
    for (const look of LOOKS) {
      expect(FINISH[look].size).toBeGreaterThan(0);
      const px = drawLook(look, 32);
      if (UNTEXTURED.has(look)) {
        expect(px, look).toBeNull();
        continue;
      }
      expect(px!.colour).toHaveLength(32 * 32 * 4);
      expect(px!.colour).toEqual(drawLook(look, 32)!.colour);
      const mean = px!.colour.reduce((s, v, i) => (i % 4 === 3 ? s : s + v), 0) / (32 * 32 * 3);
      expect(mean, look).toBeGreaterThan(90);
      expect(mean, look).toBeLessThan(235);
      expect([...px!.height].every((h) => h >= 0 && h <= 1), look).toBe(true);
      // Something to see: not one flat colour.
      expect(new Set(px!.colour).size, look).toBeGreaterThan(2);
    }
  });

  it('textures repeat without a seam: across the border pixels differ no more than inside', () => {
    // Laid patterns have a joint at the border on purpose; the weave of fabric is finer than this test's pixels.
    const n = 64;
    for (const look of LOOKS.filter((l) => !UNTEXTURED.has(l) && !['parquet', 'boards', 'plywood', 'tiles', 'paving', 'concrete', 'brick', 'dust', 'wallpaper', 'fabric'].includes(l))) {
      const { colour } = drawLook(look, n)!;
      const step = (i: number, j: number, k: number, l: number) => Math.abs((colour[(j * n + i) * 4] as number) - (colour[(l * n + k) * 4] as number));
      let border = 0;
      let inside = 0;
      for (let t = 0; t < n; t++) {
        border += step(n - 1, t, 0, t) + step(t, n - 1, t, 0);
        inside += step(20, t, 21, t) + step(t, 20, t, 21) + step(41, t, 42, t) + step(t, 41, t, 42);
      }
      expect(border, look).toBeLessThan(inside / 2 + n * 14);
    }
  });

  it('bumps are unit normals, straight up where the ground is level', () => {
    const flat = drawNormals({ size: 4, colour: new Uint8Array(64), height: new Float32Array(16).fill(0.5) }, 1);
    expect([...flat.slice(0, 4)]).toEqual([128, 128, 255, 255]);
    const n = drawNormals(drawLook('gravel', 32)!, 2);
    for (let i = 0; i < n.length; i += 4) expect(Math.hypot(...[0, 1, 2].map((k) => ((n[i + k] as number) / 255) * 2 - 1))).toBeCloseTo(1, 1);
  });

  it('the sky is bright above and takes the ground below; a room has bright windows', () => {
    const w = 64;
    for (const open of [true, false]) {
      const px = drawSky(open, 0xcfe3ef, 0x405030, w);
      const row = (j: number) => px.slice(j * w * 4, (j + 1) * w * 4).reduce((a, b) => a + b, 0);
      expect(px).toHaveLength((w * w * 4) / 2);
      expect(row(w / 2 - 6)).toBeGreaterThan(row(4));
    }
  });
});

describe('shapes', () => {
  it('face outwards and have about the volume they should', () => {
    expect(volume(softBox(2, 1, 1))).toBeGreaterThan(1.8);
    expect(volume(softBox(2, 1, 1))).toBeLessThan(2);
    expect(volume(drum(1, 2))).toBeCloseTo(Math.PI * 2, 0);
    expect(volume(ball(1))).toBeCloseTo(4.19, 0);
    expect(volume(spike(1, 3, 40))).toBeCloseTo(Math.PI, 0);
    expect(volume(clump(1, 3))).toBeGreaterThan(2.5);
    expect(volume(bar([0, 0, 0], [0, 0, 2], 0.5, 40))).toBeCloseTo(Math.PI / 2, 1);
    const body = hull([{ x: 0, lo: 0, hi: 1, half: 0.5, p: 8 }, { x: 2, lo: 0, hi: 1, half: 0.5, p: 8 }], 40);
    expect(volume(body)).toBeGreaterThan(1.7);
    expect(volume(body)).toBeLessThan(2.01);
  });

  it('a batch makes one mesh per material, places nested shapes and keeps their colours', () => {
    const b = new Batch();
    b.within({ at: [1, 0, 0] }, () => b.within({ at: [0, 2, 0], turn: [0, Math.PI / 2, 0] }, () => b.add(softBox(0.2, 0.2, 0.2), 'gloss', 0xff0000, { at: [1, 0, 0] })));
    b.add(softBox(0.2, 0.2, 0.2), 'gloss', 0x0000ff);
    b.add(softBox(0.2, 0.2, 0.2), 'wood', 0x00ff00);
    const all = meshes(b);
    expect(all).toHaveLength(2);
    const p = all[0]!.geometry.getAttribute('position');
    const c = all[0]!.geometry.getAttribute('color');
    const first = Array.from({ length: p.count / 2 }, (_, i) => new Vector3().fromBufferAttribute(p, i)).reduce((a, v) => a.add(v), new Vector3()).divideScalar(p.count / 2);
    // 1 along x, 2 up, then 1 along the turned x axis (towards −z).
    expect(first.x).toBeCloseTo(1, 5);
    expect(first.y).toBeCloseTo(2, 5);
    expect(first.z).toBeCloseTo(-1, 5);
    expect([c.getX(0), c.getZ(0), c.getX(p.count - 1), c.getZ(p.count - 1)]).toEqual([1, 0, 0, 1]);
  });
});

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

  it('every kind of prop is drawn at its place, and every environment stays within its budget', () => {
    for (const shape of PROP_SHAPES) {
      const b = new Batch();
      addProps(b, [{ shape, x: 5, y: 3, w: 0.6, d: 0.6, h: 0.8, colour: 0x808080 }]);
      const all = meshes(b);
      expect(all.length, shape).toBeGreaterThan(0);
      for (const m of all) {
        m.geometry.computeBoundingBox();
        const { min, max } = m.geometry.boundingBox!;
        // Heaps and bushes are clumps whose lower part is below the ground.
        expect(min.y, shape).toBeGreaterThan(shape === 'heap' ? -0.9 : shape === 'bush' ? -0.3 : -0.05);
        expect(max.y, shape).toBeLessThan(1.4);
        expect(Math.abs((min.x + max.x) / 2 - 5), shape).toBeLessThan(0.4);
        expect(Math.abs((min.z + max.z) / 2 + 3), shape).toBeLessThan(0.4);
      }
    }
    for (const env of ENVIRONMENTS) {
      const b = new Batch();
      const track = compileTrack(env.tracks[0]!);
      addProps(b, env.props);
      addScatter(b, env, track, 1);
      addBackdrop(b, env, 1);
      const all = meshes(b);
      expect(all.length, env.id).toBeLessThan(20);
      expect(all.reduce((n, m) => n + m.geometry.getAttribute('position').count / 3, 0), env.id).toBeLessThan(180_000);
      for (const m of all) expect(m.geometry.getAttribute('position').array.every(Number.isFinite), env.id).toBe(true);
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
