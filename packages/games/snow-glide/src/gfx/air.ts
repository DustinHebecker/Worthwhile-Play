/** Sky, far peaks, falling snow, spray, tracks and the signs of rising air: drawn only, never hit. */
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CircleGeometry, Color, ConeGeometry, DataTexture, DoubleSide, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, LineBasicMaterial, LineSegments, MeshBasicMaterial, Points, PointsMaterial, RGBAFormat, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, Vector3, type Texture } from 'three';
import { hash } from '@wp/scene3d/textures';
import { clamp, type Vec3 } from '../math';
import type { Mountain } from '../mountain';
import type { Theme } from '../themes';

/** A soft round dot. */
export function dotTexture(soft = 1.6, n = 48): DataTexture {
  const c = (n - 1) / 2;
  const px = Uint8Array.from({ length: n * n * 4 }, (_, i) => (i % 4 < 3 ? 255 : 255 * clamp(1 - Math.hypot(((i >> 2) % n) - c, Math.floor((i >> 2) / n) - c) / c, 0, 1) ** soft));
  const t = new DataTexture(px, n, n, RGBAFormat);
  t.needsUpdate = true;
  return t;
}

export interface Sky {
  readonly mesh: Mesh;
  set(horizon: Color, zenith: Color, sun: Color, from: Vector3, haze: Color): void;
}
export function makeSky(stars: boolean): Sky {
  const uniforms = { horizon: { value: new Color() }, zenith: { value: new Color() }, sun: { value: new Color() }, from: { value: new Vector3(0, 1, 0) }, haze: { value: new Color() }, night: { value: stars ? 1 : 0 } };
  const material = new ShaderMaterial({
    uniforms,
    side: BackSide,
    depthWrite: false,
    vertexShader: 'varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 horizon; uniform vec3 zenith; uniform vec3 sun; uniform vec3 from; uniform vec3 haze; uniform float night; varying vec3 way;
      float cell(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
      float soft(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(cell(i), cell(i + vec2(1, 0)), f.x), mix(cell(i + vec2(0, 1)), cell(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec3 d = normalize(way);
        float up = clamp(d.y, 0.0, 1.0);
        vec3 c = mix(horizon, zenith, pow(up, 0.55));
        float near = max(0.0, dot(d, from));
        c += sun * (0.22 * pow(near, 6.0) + 0.5 * pow(near, 90.0));
        vec2 p = d.xz / (up + 0.16);
        float veil = soft(p * vec2(0.9, 2.6)) * 0.6 + soft(p * vec2(2.1, 6.0) + 4.0) * 0.4;
        c = mix(c, mix(vec3(1.0), sun, 0.45), smoothstep(0.52, 0.9, veil) * 0.55 * smoothstep(0.02, 0.2, up));
        if (night > 0.0) {
          // Stars stand still; a band of polar light hangs over the mountains.
          vec3 g = d * 150.0;
          vec3 i = floor(g);
          float h = fract(sin(dot(i, vec3(12.99, 78.23, 37.72))) * 43758.5);
          c += step(0.985, h) * smoothstep(0.42, 0.05, length(fract(g) - 0.5)) * smoothstep(0.08, 0.3, up) * (0.5 + 0.5 * fract(h * 91.0));
          float fold = soft(vec2(atan(d.z, d.x) * 5.0, 1.0)) * 0.1 + 0.1;
          float curtain = smoothstep(0.0, 0.03, up - fold) * exp(-(up - fold) * 7.0) * (0.55 + 0.45 * soft(vec2(atan(d.z, d.x) * 34.0, up * 2.0)));
          c += mix(vec3(0.12, 0.85, 0.55), vec3(0.45, 0.3, 0.8), clamp((up - fold) * 3.0, 0.0, 1.0)) * curtain * 0.42;
          c += vec3(0.95, 0.96, 0.85) * smoothstep(0.99925, 0.99945, dot(d, from));
        }
        // Mist lies in the valley: the same colour as the haze over the snow.
        c = mix(haze, c, smoothstep(0.0, 0.09, d.y));
        gl_FragColor = vec4(min(c, vec3(1.0)), 1.0);
        #include <colorspace_fragment>
      }`
  });
  const mesh = new Mesh(new SphereGeometry(900, 32, 20), material);
  mesh.renderOrder = -3;
  mesh.frustumCulled = false;
  return {
    mesh,
    set(horizon, zenith, sun, from, haze) {
      uniforms.haze.value.copy(haze);
      uniforms.horizon.value.copy(horizon);
      uniforms.zenith.value.copy(zenith);
      uniforms.sun.value.copy(sun);
      uniforms.from.value.copy(from);
    }
  };
}

/** Ranges all around, far away: ridges and gullies in light and shade, snow above and rock where it is steep. */
export function makePeaks(rich: boolean, tones: Theme['peaks']): { readonly group: Group; tint(colour: Color, haze: Color, power: number): void } {
  const group = new Group();
  const haze = { value: new Color() };
  const light = new Vector3(0.3, 0.45, -0.85).normalize();
  for (const [r0, wide, high, seed, order] of [[720, 170, 175, 3, -2], [560, 120, 82, 9, -1]] as const) {
    const n = rich ? 220 : 130;
    const deep = 7;
    const at = (i: number, j: number): Vector3 => {
      const k = i % n;
      const a = (k / n) * Math.PI * 2;
      const t = j / deep;
      const wave = (f: number, s: number) => {
        const u = (k / n) * f;
        const q = u - Math.floor(u);
        const w = q * q * (3 - 2 * q);
        return hash(Math.floor(u) % f, s, seed) * (1 - w) + hash((Math.floor(u) + 1) % f, s, seed) * w;
      };
      const crest = 0.25 + 0.75 * wave(17, 1) ** 1.3 + 0.32 * (wave(53, 2) - 0.5) + 0.12 * (wave(110, 4) - 0.5);
      const gully = (wave(61, 10 + j) - 0.5) * 0.34 * Math.sin(t * Math.PI);
      const y = j === 0 ? -260 : high * Math.max(0.03, crest) * (t ** 1.25 + gully);
      const r = r0 + t * wide + (hash(k, j, seed + 1) - 0.5) * 16;
      return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    };
    const pos: number[] = [];
    const col: number[] = [];
    const [e1, e2, c] = [new Vector3(), new Vector3(), new Color()];
    for (let i = 0; i < n; i++)
      for (let j = 0; j < deep; j++) {
        const [a, b, d, e] = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
        for (const [p, q, w] of [[a, d, e], [a, e, b]] as const) {
          const normal = e1.subVectors(q, p).cross(e2.subVectors(w, p)).normalize();
          if (normal.y < 0) normal.negate();
          const sun = Math.max(0, normal.dot(light));
          const steep = clamp((0.72 - normal.y) * 4 + (hash(i, j, 31) - 0.5) * 0.7, 0, 1) * 0.55;
          c.set(tones[1]).lerp(new Color(tones[0]), clamp(sun * 1.35, 0, 1)).lerp(new Color(tones[2]), steep);
          for (const v of [p, q, w]) {
            pos.push(v.x, v.y, v.z);
            col.push(c.r, c.g, c.b);
          }
        }
      }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
    const material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, fog: false, depthWrite: false });
    // Their feet stand in the mist, and so does whatever lies near the horizon seen from high up: hazy walls in front would cut them off sharply.
    material.onBeforeCompile = (s) => {
      s.uniforms.haze = haze;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHigh;\nvarying vec3 vWay;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHigh = position.y;\nvWay = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 haze;\nvarying float vHigh;\nvarying vec3 vWay;').replace('#include <opaque_fragment>', `outgoingLight = mix(haze, outgoingLight, smoothstep(4.0, ${(high * 0.62).toFixed(1)}, vHigh) * smoothstep(-0.01, 0.06, normalize(vWay).y) * 0.92);\n#include <opaque_fragment>`);
    };
    const m = new Mesh(g, material);
    m.renderOrder = order;
    m.frustumCulled = false;
    group.add(m);
  }
  return {
    group,
    tint(colour, mist, power) {
      haze.value.copy(mist);
      group.children.forEach((o, i) => ((o as Mesh).material as MeshBasicMaterial).color.copy(colour).lerp(new Color(0xffffff), 0.35 + 0.25 * i).multiplyScalar(0.72 + 0.09 * power));
    }
  };
}

/** Flakes in a box that goes along with the camera and repeats in every direction. */
export function makeFlakes(count: number, map: Texture, colour: number): { readonly points: Points; update(eye: Vector3, seconds: number): void } {
  const wide = [60, 34, 60] as const;
  const at = new BufferAttribute(new Float32Array(count * 3), 3);
  const g = new BufferGeometry();
  g.setAttribute('position', at);
  const points = new Points(g, new PointsMaterial({ color: colour, map, size: 0.17, transparent: true, opacity: 0.85, depthWrite: false }));
  points.frustumCulled = false;
  return {
    points,
    update(eye, seconds) {
      const c = [eye.x, eye.y, eye.z] as const;
      const drift = [1.1 * seconds, -1.5 * seconds, 0.7 * seconds] as const;
      const put = (i: number, k: 0 | 1 | 2): number => {
        const w = wide[k];
        const raw = hash(i, k, 77) * w + drift[k] * (0.7 + 0.6 * hash(i, 9, 77)) - c[k];
        return c[k] + ((((raw % w) + w) % w) - w / 2);
      };
      for (let i = 0; i < count; i++) at.setXYZ(i, put(i, 0), put(i, 1), put(i, 2));
      at.needsUpdate = true;
    }
  };
}

/** Snow thrown up by edges and landings. */
export function makeSpray(count: number, map: Texture, colour: number): { readonly points: Points; throwUp(at: Vector3, v: Vector3, n: number, wild: number): void; update(dt: number, floor: (x: number, z: number) => number): void } {
  const at = new Float32Array(count * 3).fill(-9999);
  const speed = new Float32Array(count * 3);
  const age = new Float32Array(count).fill(9);
  const g = new BufferGeometry();
  const attr = new BufferAttribute(at, 3).setUsage(DynamicDrawUsage);
  g.setAttribute('position', attr);
  const points = new Points(g, new PointsMaterial({ color: colour, map, size: 0.42, transparent: true, opacity: 0.7, depthWrite: false }));
  points.frustumCulled = false;
  let next = 0;
  let n = 0;
  const jitter = () => hash(n++, 3, 5) - 0.5;
  return {
    points,
    throwUp(p, v, many, wild) {
      for (let k = 0; k < many; k++) {
        const i = (next = (next + 1) % count) * 3;
        at.set([p.x + jitter() * 0.5, p.y + 0.1, p.z + jitter() * 0.5], i);
        speed.set([v.x + jitter() * wild, v.y + (jitter() + 0.6) * wild, v.z + jitter() * wild], i);
        age[next] = 0;
      }
    },
    update(dt, floor) {
      for (let i = 0; i < count; i++) {
        if (age[i]! > 1.3) continue;
        age[i]! += dt;
        const k = i * 3;
        speed[k + 1]! -= 7 * dt;
        for (const c of [0, 1, 2]) {
          speed[k + c]! *= 1 - 1.1 * dt;
          at[k + c]! += speed[k + c]! * dt;
        }
        if (age[i]! > 1.3 || at[k + 1]! < floor(at[k]!, at[k + 2]!) - 0.1) {
          age[i] = 9;
          at[k + 1] = -9999;
        }
      }
      attr.needsUpdate = true;
    }
  };
}

/** The track a figure leaves: bands of shade pressed into the snow, `lanes` beside each other. */
export function makeTrack(m: Mountain, lanes: readonly (readonly [offset: number, half: number])[], colour: number, length = 260): { readonly mesh: Mesh; add(p: Vec3, h: number, down: boolean): void; clear(): void } {
  const per = lanes.length * 2;
  const pos = new Float32Array(length * per * 3);
  const index: number[] = [];
  for (let i = 0; i < length - 1; i++) for (let l = 0; l < lanes.length; l++) {
    const [a, b] = [i * per + l * 2, (i + 1) * per + l * 2];
    index.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const g = new BufferGeometry();
  const attr = new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage);
  g.setAttribute('position', attr);
  g.setIndex(index);
  const mesh = new Mesh(g, new MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.36, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
  mesh.frustumCulled = false;
  let count = 0;
  let last: Vec3 | null = null;
  const clear = () => {
    count = 0;
    last = null;
    g.setDrawRange(0, 0);
  };
  clear();
  return {
    mesh,
    clear,
    add(p, h, down) {
      if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 0.7) return;
      last = p;
      if (count === length) pos.copyWithin(0, per * 3);
      else count++;
      const row = (count - 1) * per * 3;
      const [c, s] = [Math.cos(h), Math.sin(h)];
      lanes.forEach(([off, half], l) =>
        [off - half, off + half].forEach((w, k) => {
          const [x, y] = [p[0] - s * w, p[1] + c * w];
          // Off the snow the band goes on below ground, unseen.
          pos.set([x, down ? m.height(x, y) + 0.06 : m.height(x, y) - 30, -y], row + (l * 2 + k) * 3);
        })
      );
      attr.needsUpdate = true;
      g.setDrawRange(0, Math.max(0, count - 1) * lanes.length * 6);
    }
  };
}

/**
 * Lines of wind that pass the figure: more, longer and clearer the faster it is. Standing up, the near ones flutter round it;
 * crouched they lie close and straight. So one sees what the crouch is good for.
 */
export function makeWind(count: number, colour: number): { readonly lines: LineSegments; update(at: Vector3, way: Vector3, o: { readonly speed: number; readonly crouch: number; readonly calm: number; readonly glow: number; readonly dt: number; readonly seconds: number }): void } {
  const LONG = 30;
  const near = Math.round(count * 0.3);
  const pos = new BufferAttribute(new Float32Array(count * 6), 3);
  const g = new BufferGeometry();
  g.setAttribute('position', pos);
  const material = new LineBasicMaterial({ color: colour, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const lines = new LineSegments(g, material);
  lines.frustumCulled = false;
  lines.renderOrder = 3;
  let gone = 0;
  const side = new Vector3();
  const up = new Vector3();
  return {
    lines,
    update(at, way, { speed, crouch, calm, glow, dt, seconds }) {
      const much = Math.min(1, Math.max(0, (speed - 8) / 16));
      material.opacity = Math.min(0.85, 0.6 * much * (1 - 0.7 * calm) + 0.35 * glow);
      lines.visible = material.opacity > 0.02;
      if (!lines.visible) return;
      gone += speed * dt;
      side.set(-way.z, 0, way.x).normalize();
      up.crossVectors(side, way).normalize();
      const long = 0.35 + speed * 0.06;
      for (let i = 0; i < count; i++) {
        const close = i < near;
        const s = ((((hash(i, 1, 33) * LONG - gone * (0.9 + 0.2 * hash(i, 5, 33))) % LONG) + LONG) % LONG) - LONG * 0.4;
        // Only as many as the speed is worth; the others hide below the ground.
        const shown = hash(i, 2, 33) < 0.35 + 0.65 * much;
        const turn = Math.PI * (0.04 + 0.92 * hash(i, 3, 33));
        const loose = 1 - crouch;
        const r = close ? 0.95 + 0.5 * loose + 0.35 * hash(i, 4, 33) : 2.4 + 5.5 * hash(i, 4, 33);
        for (const end of [0, 1]) {
          const a = s + end * long;
          // Torn behind a body that stands in the wind.
          const wild = close && a < 0.4 ? loose * 0.3 * Math.sin(seconds * 23 + i * 2.1 + a * 2.6) : 0;
          const [c, h] = [Math.cos(turn) * (r + wild), 0.25 + Math.sin(turn) * (r + wild) * (close ? 1 : 0.75)];
          pos.setXYZ(i * 2 + end, at.x + way.x * a + side.x * c + up.x * h, shown ? at.y + way.y * a + side.y * c + up.y * h : -999, at.z + way.z * a + side.z * c + up.z * h);
        }
      }
      pos.needsUpdate = true;
    }
  };
}

/** Rising air carries small arrow-heads up, sinking air takes them down: direction and shape tell, not colour. */
export function makeAirs(m: Mountain, map: Texture, steam: boolean): { readonly group: Group; update(seconds: number): void } {
  const group = new Group();
  const each = 26;
  const put = new Matrix4();
  const list = m.def.airs.map((a) => {
    const mesh = new InstancedMesh(new ConeGeometry(0.62, 1.7, 4), new MeshBasicMaterial({ color: a.up > 0 ? 0xffd884 : 0x3d5688, transparent: true, opacity: 0.85, fog: true }), each);
    mesh.frustumCulled = false;
    group.add(mesh);
    // Hot springs: a glowing pool, and steam that shows how wide the rising air is.
    let clouds: BufferAttribute | null = null;
    if (steam && a.up > 0) {
      clouds = new BufferAttribute(new Float32Array(each * 3), 3);
      const g = new BufferGeometry();
      g.setAttribute('position', clouds);
      const puffs = new Points(g, new PointsMaterial({ color: 0xd4e4ff, map, size: 15, transparent: true, opacity: 0.55, depthWrite: false, fog: true }));
      puffs.frustumCulled = false;
      const pool = new Mesh(new CircleGeometry(a.r * 0.55, 24), new MeshBasicMaterial({ color: 0x4fd6c8, transparent: true, opacity: 0.8, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -30 }));
      pool.rotation.x = -Math.PI / 2;
      const [px, py] = [a.x, m.centre(a.x) + a.u];
      let top = -1e9;
      for (let i = 0; i < 8; i++) top = Math.max(top, m.height(px + Math.cos(i) * a.r * 0.5, py + Math.sin(i) * a.r * 0.5));
      pool.position.set(px, top + 0.06, -py);
      group.add(puffs, pool);
    }
    return { a, clouds, mesh, foot: m.height(a.x, m.centre(a.x) + a.u), y: m.centre(a.x) + a.u };
  });
  return {
    group,
    update(seconds) {
      for (const { a, clouds, mesh, foot, y } of list) {
        for (let i = 0; i < each; i++) {
          const speed = a.up * (0.7 + 0.5 * hash(i, 1, 21));
          const way = (((hash(i, 2, 21) * a.top + speed * seconds) % a.top) + a.top) % a.top;
          const turn = hash(i, 3, 21) * 6.28 + seconds * 0.35 * Math.sign(a.up);
          const r = a.r * (0.25 + 0.7 * hash(i, 4, 21));
          const size = Math.min(1, way / 6, (a.top - way) / 6);
          put.makeRotationX(a.up > 0 ? 0 : Math.PI).scale(new Vector3(size, size, size)).setPosition(a.x + Math.cos(turn) * r, foot + way, -(y + Math.sin(turn) * r));
          mesh.setMatrixAt(i, put);
          clouds?.setXYZ(i, a.x + Math.cos(turn) * r * 0.8, foot + way * 0.9 + 1, -(y + Math.sin(turn) * r * 0.8));
        }
        mesh.instanceMatrix.needsUpdate = true;
        if (clouds) clouds.needsUpdate = true;
      }
    }
  };
}

export function makeHalo(map: Texture, size: number): Sprite {
  const s = new Sprite(new SpriteMaterial({ map, color: 0xffb350, transparent: true, opacity: 0.65, blending: AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(size);
  return s;
}
