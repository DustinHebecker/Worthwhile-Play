import { MeshBasicMaterial, Vector3, type BufferGeometry, type Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { ball, bar, Batch, clump, drum, hull, softBox, spike } from '../src/batch';
import { drawSky } from '../src/sky';
import { drawLook, drawNormals, FINISH, LOOKS, UNTEXTURED } from '../src/textures';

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

  it('a coarser batch stretches the texture: the same shape shows fewer repeats', () => {
    const span = (b: Batch) => {
      b.add(softBox(2, 2, 2), 'brick', 0xffffff);
      const uv = b.meshes(() => paint).children.map((m) => (m as Mesh).geometry.getAttribute('uv'))[0]!;
      const u = Array.from({ length: uv.count }, (_, i) => uv.getX(i));
      return Math.max(...u) - Math.min(...u);
    };
    expect(span(new Batch(4))).toBeCloseTo(span(new Batch()) / 4, 5);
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
