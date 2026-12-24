/** Traces of driving: tyre marks that stay for a while, and small particles (dust, spray, sparks of straw, flames). */
import type { Color} from 'three';
import { BufferGeometry, DataTexture, DynamicDrawUsage, Float32BufferAttribute, LinearFilter, Mesh, MeshBasicMaterial, Points, RGBAFormat, ShaderMaterial, type Object3D } from 'three';
import { hash } from '@wp/scene3d/textures';

const QUADS = 700;

/** Dark marks where tyres slide: a ring buffer of flat strips, the oldest are overwritten. */
export class TyreMarks {
  readonly mesh: Mesh;
  private readonly pos = new Float32Array(QUADS * 18);
  private readonly col = new Float32Array(QUADS * 24);
  private readonly last = new Map<number, readonly [number, number, number, number, number]>();
  private next = 0;

  constructor() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3).setUsage(DynamicDrawUsage));
    g.setAttribute('color', new Float32BufferAttribute(this.col, 4).setUsage(DynamicDrawUsage));
    (g.getAttribute('position') as Float32BufferAttribute).array = this.pos;
    (g.getAttribute('color') as Float32BufferAttribute).array = this.col;
    this.mesh = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }
  /** One wheel's contact at (x, z) with strip half-width vector (sx, sz); `strength` 0 lifts the pen. */
  draw(wheel: number, x: number, z: number, sx: number, sz: number, strength: number, colour: Color, level = 0): void {
    const was = this.last.get(wheel);
    if (strength <= 0) {
      this.last.delete(wheel);
      return;
    }
    const now = [x - sx, z - sz, x + sx, z + sz, level + 0.0055] as const;
    const jump = was ? Math.hypot(was[0] - now[0], was[1] - now[1]) : 9;
    // Too short to be worth a strip yet: keep the old start.
    if (was && jump < 0.015) return;
    this.last.set(wheel, now);
    if (!was || jump > 0.6) return;
    const p = this.next * 18;
    const [y0, y] = [was[4], now[4]];
    this.pos.set([was[0], y0, was[1], was[2], y0, was[3], now[0], y, now[1], now[0], y, now[1], was[2], y0, was[3], now[2], y, now[3]], p);
    for (let i = 0; i < 6; i++) this.col.set([colour.r, colour.g, colour.b, strength], this.next * 24 + i * 4);
    this.next = (this.next + 1) % QUADS;
    this.mesh.geometry.getAttribute('position').needsUpdate = true;
    this.mesh.geometry.getAttribute('color').needsUpdate = true;
  }
  clear(): void {
    this.col.fill(0);
    this.last.clear();
    this.mesh.geometry.getAttribute('color').needsUpdate = true;
  }
}

const GRAINS = 260;

/** Soft round grains that fly, fall and fade. */
export class Grains {
  readonly mesh: Points;
  private readonly pos = new Float32Array(GRAINS * 3);
  private readonly look = new Float32Array(GRAINS * 4);
  private readonly size = new Float32Array(GRAINS);
  private readonly v = new Float32Array(GRAINS * 3);
  private readonly life = new Float32Array(GRAINS);
  private readonly span = new Float32Array(GRAINS).fill(1);
  private readonly fall = new Float32Array(GRAINS);
  private readonly grow = new Float32Array(GRAINS);
  private readonly floor = new Float32Array(GRAINS);
  private readonly alpha = new Float32Array(GRAINS);
  private next = 0;
  private n = 0;
  private readonly dot: DataTexture;

  constructor() {
    const s = 32;
    const px = new Uint8Array(s * s * 4).fill(255);
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) px[(j * s + i) * 4 + 3] = Math.round(255 * Math.max(0, 1 - Math.hypot(i - s / 2 + 0.5, j - s / 2 + 0.5) / (s / 2)) ** 1.4);
    this.dot = new DataTexture(px, s, s, RGBAFormat);
    this.dot.magFilter = this.dot.minFilter = LinearFilter;
    this.dot.needsUpdate = true;
    const g = new BufferGeometry();
    const attribute = (name: string, array: Float32Array, k: number) => {
      const a = new Float32BufferAttribute(array, k).setUsage(DynamicDrawUsage);
      a.array = array;
      g.setAttribute(name, a);
    };
    attribute('position', this.pos, 3);
    attribute('look', this.look, 4);
    attribute('size', this.size, 1);
    this.mesh = new Points(
      g,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { dot: { value: this.dot }, zoom: { value: 400 } },
        vertexShader: 'attribute vec4 look; attribute float size; uniform float zoom; varying vec4 v; void main() { v = look; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * zoom / max(0.05, -p.z); gl_Position = projectionMatrix * p; }',
        fragmentShader: 'uniform sampler2D dot; varying vec4 v; void main() { float a = texture2D(dot, gl_PointCoord).a * v.a; if (a < 0.01) discard; gl_FragColor = vec4(v.rgb, a); }'
      })
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
  }
  set zoom(pixels: number) {
    ((this.mesh.material as ShaderMaterial).uniforms.zoom as { value: number }).value = pixels;
  }
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, o: { readonly colour: Color; readonly size: number; readonly life: number; readonly fall?: number; readonly grow?: number; readonly alpha?: number; readonly spread?: number; readonly floor?: number }): void {
    const i = this.next;
    this.next = (this.next + 1) % GRAINS;
    const r = (k: number) => hash(this.n, k, 77) - 0.5;
    this.n++;
    const s = o.spread ?? 0.3;
    this.pos.set([x + r(1) * 0.03, y + Math.abs(r(2)) * 0.02, z + r(3) * 0.03], i * 3);
    this.v.set([vx + r(4) * s, vy + r(5) * s, vz + r(6) * s], i * 3);
    this.size[i] = o.size * (0.7 + (r(7) + 0.5) * 0.6);
    this.life[i] = this.span[i] = o.life * (0.7 + (r(8) + 0.5) * 0.6);
    this.fall[i] = o.fall ?? 0;
    this.grow[i] = o.grow ?? 0;
    this.alpha[i] = o.alpha ?? 0.5;
    this.floor[i] = (o.floor ?? 0) + 0.006;
    this.look.set([o.colour.r, o.colour.g, o.colour.b, 0], i * 4);
  }
  update(dt: number): void {
    for (let i = 0; i < GRAINS; i++) {
      const left = (this.life[i] as number) - dt;
      if ((this.life[i] as number) <= 0) continue;
      this.life[i] = left;
      const k = i * 3;
      this.v[k + 1] = (this.v[k + 1] as number) - (this.fall[i] as number) * dt;
      const drag = 1 - Math.min(1, 1.8 * dt);
      for (let c = 0; c < 3; c++) {
        this.v[k + c] = (this.v[k + c] as number) * drag;
        this.pos[k + c] = (this.pos[k + c] as number) + (this.v[k + c] as number) * dt;
      }
      this.pos[k + 1] = Math.max(this.pos[k + 1] as number, this.floor[i] as number);
      this.size[i] = (this.size[i] as number) + (this.grow[i] as number) * dt;
      this.look[i * 4 + 3] = left <= 0 ? 0 : (this.alpha[i] as number) * Math.min(1, (left / (this.span[i] as number)) * 1.6);
    }
    for (const a of ['position', 'look', 'size']) this.mesh.geometry.getAttribute(a).needsUpdate = true;
  }
  clear(): void {
    this.life.fill(0);
    this.look.fill(0);
    this.update(0);
  }
  dispose(): void {
    this.dot.dispose();
  }
}

/** Frees everything below `root` once. */
export function free(root: Object3D): void {
  const seen = new Set<unknown>();
  root.traverse((o) => {
    const m = o as Mesh;
    for (const part of [m.geometry, ...(Array.isArray(m.material) ? m.material : [m.material])]) {
      if (!part || seen.has(part)) continue;
      seen.add(part);
      part.dispose();
    }
  });
}
