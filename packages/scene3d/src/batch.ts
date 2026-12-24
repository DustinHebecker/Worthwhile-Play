/**
 * Collects shapes by material and turns them into one mesh per material: a whole room is a handful of draw calls. Shapes keep
 * their own colour per vertex; textures lie on them in world size.
 */
import { BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, LatheGeometry, Matrix4, Mesh, Quaternion, SphereGeometry, Vector2, Vector3, type Material } from 'three';
import { FINISH, FLAT, hash, UNTEXTURED, type Look } from './textures';

/** Undoes the darkening of an unchanged texture pixel (`FLAT`), in linear light. */
const LIFT = 1 / Math.pow((FLAT / 255 + 0.055) / 1.055, 2.4);

interface Bucket {
  readonly pos: number[];
  readonly nor: number[];
  readonly uv: number[];
  readonly col: number[];
}
export interface Put {
  readonly at?: readonly [number, number, number];
  /** Euler angles x, y, z (applied z, then x, then y). */
  readonly turn?: readonly [number, number, number];
  readonly scale?: number | readonly [number, number, number];
}
const m4 = new Matrix4();
const q = new Quaternion();
const qa = new Quaternion();
const AX = new Vector3(1, 0, 0);
const AY = new Vector3(0, 1, 0);
const AZ = new Vector3(0, 0, 1);

export function matrixOf(p: Put): Matrix4 {
  const [x, y, z] = p.at ?? [0, 0, 0];
  const [rx, ry, rz] = p.turn ?? [0, 0, 0];
  q.setFromAxisAngle(AY, ry).multiply(qa.setFromAxisAngle(AX, rx)).multiply(qa.setFromAxisAngle(AZ, rz));
  const s = p.scale ?? 1;
  return new Matrix4().compose(new Vector3(x, y, z), q, typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s));
}

export class Batch {
  private readonly buckets = new Map<Look, Bucket>();
  private readonly base: Matrix4[] = [];

  /** `coarse` enlarges the textures: real bridges have larger stones than toy walls. */
  constructor(private readonly coarse = 1) {}

  /** Everything added inside `fill` is placed by `p` as one object. */
  within(p: Put, fill: () => void): void {
    const top = this.base[this.base.length - 1];
    const m = matrixOf(p);
    this.base.push(top ? new Matrix4().multiplyMatrices(top, m) : m);
    fill();
    this.base.pop();
  }

  /** Adds a shape. `shade` varies the brightness per vertex (from its world position). The geometry is consumed. */
  add(geometry: BufferGeometry, look: Look, colour: number, p: Put = {}, shade?: (x: number, y: number, z: number) => number): void {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    m4.copy(matrixOf(p));
    const top = this.base[this.base.length - 1];
    if (top) m4.premultiply(top);
    g.applyMatrix4(m4);
    let b = this.buckets.get(look);
    if (!b) this.buckets.set(look, (b = { pos: [], nor: [], uv: [], col: [] }));
    const c = new Color(colour);
    const lift = UNTEXTURED.has(look) ? 1 : LIFT;
    const size = FINISH[look].size * this.coarse;
    const pos = g.getAttribute('position');
    const nor = g.getAttribute('normal');
    for (let i = 0; i < pos.count; i += 3) {
      // One projection per triangle, along the axis it faces most.
      let nx = 0;
      let ny = 0;
      let nz = 0;
      for (let k = 0; k < 3; k++) {
        nx += nor.getX(i + k);
        ny += nor.getY(i + k);
        nz += nor.getZ(i + k);
      }
      const ax = Math.abs(nx);
      const ay = Math.abs(ny);
      const az = Math.abs(nz);
      for (let k = 0; k < 3; k++) {
        const x = pos.getX(i + k);
        const y = pos.getY(i + k);
        const z = pos.getZ(i + k);
        b.pos.push(x, y, z);
        b.nor.push(nor.getX(i + k), nor.getY(i + k), nor.getZ(i + k));
        if (ay >= ax && ay >= az) b.uv.push(x / size, -z / size);
        else if (ax >= az) b.uv.push(-z / size, y / size);
        else b.uv.push(x / size, y / size);
        const s = lift * (shade ? shade(x, y, z) : 1);
        b.col.push(c.r * s, c.g * s, c.b * s);
      }
    }
    g.dispose();
    if (g !== geometry) geometry.dispose();
  }

  /** Raw triangles (x, y, z per corner), normals from the faces. */
  tris(pos: readonly number[], look: Look, colour: number, shade?: (x: number, y: number, z: number) => number): void {
    if (!pos.length) return;
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    this.add(g, look, colour, {}, shade);
  }

  meshes(material: (look: Look) => Material): Group {
    const group = new Group();
    for (const [look, b] of this.buckets) {
      const g = new BufferGeometry();
      g.setAttribute('position', new Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new Float32BufferAttribute(b.nor, 3));
      g.setAttribute('uv', new Float32BufferAttribute(b.uv, 2));
      g.setAttribute('color', new Float32BufferAttribute(b.col, 3));
      const mesh = new Mesh(g, material(look));
      mesh.castShadow = look !== 'glow' && look !== 'glass';
      mesh.receiveShadow = look !== 'glow';
      group.add(mesh);
    }
    return group;
  }
}

/* ---------- Shapes ---------- */

/** A box with rounded edges, centred. */
export function softBox(w: number, h: number, d: number, r = Math.min(w, h, d) * 0.14, steps = 1): BufferGeometry {
  const n = steps * 2 + 1;
  const g = new BoxGeometry(1, 1, 1, n, n, n).toNonIndexed();
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  const half = 0.5 / n;
  const v = new Vector3();
  const e = new Vector3();
  const box = [w / 2 - r, h / 2 - r, d / 2 - r] as const;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    e.set(v.x - Math.sign(v.x) * half, v.y - Math.sign(v.y) * half, v.z - Math.sign(v.z) * half).normalize();
    pos.setXYZ(i, box[0] * Math.sign(v.x) + e.x * r, box[1] * Math.sign(v.y) + e.y * r, box[2] * Math.sign(v.z) + e.z * r);
    nor.setXYZ(i, e.x, e.y, e.z);
  }
  return g;
}

/** A standing cylinder with bevelled rims, centred. */
export function drum(r: number, h: number, sides = 24, bevel = Math.min(r, h) * 0.12): BufferGeometry {
  const y = h / 2;
  return creased(new LatheGeometry([new Vector2(0, -y), new Vector2(r - bevel, -y), new Vector2(r, -y + bevel), new Vector2(r, y - bevel), new Vector2(r - bevel, y), new Vector2(0, y)], sides));
}
/** Splits shared corners so that flat faces look flat but round sides stay smooth. */
function creased(g: BufferGeometry, limit = 0.75): BufferGeometry {
  const s = g.toNonIndexed();
  const pos = s.getAttribute('position');
  const nor = s.getAttribute('normal');
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  const n = new Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
    n.crossVectors(b.sub(a), c.sub(a)).normalize();
    for (let k = 0; k < 3; k++) {
      a.fromBufferAttribute(nor, i + k);
      if (a.dot(n) < limit || a.lengthSq() < 0.5) nor.setXYZ(i + k, n.x, n.y, n.z);
    }
  }
  g.dispose();
  return s;
}
export const ball = (r: number, w = 20, h = 14): BufferGeometry => new SphereGeometry(r, w, h);
export const spike = (r: number, h: number, sides = 20): BufferGeometry => creased(new ConeGeometry(r, h, sides));
/** A turned shape: radius and height pairs from bottom to top. */
export const turned = (profile: readonly (readonly [number, number])[], sides = 24): BufferGeometry => creased(new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), sides), 0.6);

/** A round bar from a to b. */
export function bar(a: readonly [number, number, number], b: readonly [number, number, number], r: number, sides = 8): BufferGeometry {
  const from = new Vector3(...a);
  const to = new Vector3(...b);
  const d = to.clone().sub(from);
  const g = new CylinderGeometry(r, r, d.length(), sides);
  g.applyQuaternion(new Quaternion().setFromUnitVectors(AY, d.clone().normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return g;
}

/** A lumpy round clump (tree crowns, bushes, heaps): a ball whose surface moves in and out. */
export function clump(r: number, seed: number, detail = 2, rough = 0.22): BufferGeometry {
  const g = new IcosahedronGeometry(r, detail);
  const pos = g.getAttribute('position');
  const key = (v: number) => Math.round((v / r) * 50);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const f = 1 + (hash(key(x) * 131 + key(y), key(z), seed) - 0.5) * 2 * rough;
    pos.setXYZ(i, x * f, y * f, z * f);
  }
  g.computeVertexNormals();
  // Round light on lumpy shapes: mostly the ball's own direction, a little of each face.
  const nor = g.getAttribute('normal');
  const v = new Vector3();
  const f = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize().multiplyScalar(1.6).add(f.fromBufferAttribute(nor, i)).normalize();
    nor.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/** One cross-section of a body along x: bottom, top and half width; `p` 2 = ellipse, higher = boxier. */
export interface Section {
  readonly x: number;
  readonly lo: number;
  readonly hi: number;
  readonly half: number;
  readonly p?: number;
}
/** A closed smooth body through cross-sections (car bodies, bonnets, canopies), front along +x. */
export function hull(sections: readonly Section[], around = 20): BufferGeometry {
  const pos: number[] = [];
  const index: number[] = [];
  for (const s of sections)
    for (let k = 0; k < around; k++) {
      const a = (k / around) * Math.PI * 2;
      const e = 2 / (s.p ?? 3);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      pos.push(s.x, (s.lo + s.hi) / 2 + (Math.sign(sa) * Math.abs(sa) ** e * (s.hi - s.lo)) / 2, Math.sign(ca) * Math.abs(ca) ** e * s.half);
    }
  for (let i = 0; i + 1 < sections.length; i++)
    for (let k = 0; k < around; k++) {
      const a = i * around + k;
      const b = i * around + ((k + 1) % around);
      index.push(a, a + around, b, b, a + around, b + around);
    }
  for (const end of [0, sections.length - 1]) {
    const s = sections[end] as Section;
    const mid = pos.length / 3;
    pos.push(s.x, (s.lo + s.hi) / 2, 0);
    for (let k = 0; k < around; k++) {
      const a = end * around + k;
      const b = end * around + ((k + 1) % around);
      if (end === 0) index.push(mid, a, b);
      else index.push(mid, b, a);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
