/** Fireworks over batteries that have been lit (only drawn): one burst after the other above each, each of them one cloud of points. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, PointsMaterial, type Object3D } from 'three';
import type { Vec3 } from '../math';

export interface FireworksView {
  /** `lit`: where batteries burn; `seconds`: the flight's clock; `calm`: one slow burst instead of many. */
  show(lit: readonly Vec3[] | undefined, seconds: number, calm: boolean): void;
}
const SPARKS = 90;
/** Seconds from one burst to the next, how many there are, and how long one is seen. */
export const EACH = 1.1;
export const BURSTS = 7;
const LAST = 1.7;
const COLOURS = [0xffb347, 0x7fd4ff, 0xff7a9a, 0xa8f08a, 0xffe27a, 0xd9a0ff] as const;
const odd = (k: number): number => Math.abs(Math.sin(k * 12.9898 + 9.7) * 43758.5453) % 1;
/** Which burst is seen after so many seconds, and how far it is, 0 … 1; null between and after them. */
export function burstAt(t: number, calm: boolean): { readonly n: number; readonly k: number } | null {
  if (t < 0.6) return null;
  const [each, last] = calm ? [4, 3.4] : [EACH, LAST];
  const n = Math.min(calm ? 0 : BURSTS - 1, Math.floor((t - 0.6) / each));
  const k = (t - 0.6 - n * each) / last;
  return k >= 1 ? null : { n, k };
}

export function createFireworks(scene: Object3D): FireworksView {
  const sites: { readonly cloud: Points<BufferGeometry, PointsMaterial>; readonly since: number }[] = [];
  return {
    show(lit, seconds, calm) {
      const want = lit ?? [];
      // A new flight: all dark again.
      while (sites.length > want.length) scene.remove(sites.pop()!.cloud);
      want.forEach((p, i) => {
        let s = sites[i];
        if (!s) {
          const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(SPARKS * 3), 3));
          const cloud = new Points(geometry, new PointsMaterial({ size: 0.55, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false, toneMapped: false }));
          cloud.frustumCulled = false;
          scene.add(cloud);
          s = sites[i] = { cloud, since: seconds };
        }
        const now = burstAt(seconds - s.since, calm);
        s.cloud.visible = now !== null;
        if (!now) return;
        const { n, k } = now;
        const high = 17 + 9 * odd(n + i * 7);
        const [u, v] = [(odd(n * 3 + i) - 0.5) * 9, (odd(n * 5 + i) - 0.5) * 9];
        const wide = (calm ? 5 : 6.5) * (1 - Math.exp(-3.2 * k));
        const at = s.cloud.geometry.getAttribute('position');
        for (let j = 0; j < SPARKS; j++) {
          // Evenly over a ball, a little untidy.
          const z = 1 - (2 * (j + 0.5)) / SPARKS;
          const a = j * 2.39996 + n;
          const r = Math.sqrt(1 - z * z);
          const far = wide * (0.85 + 0.3 * odd(j + n));
          at.setXYZ(j, p[0] + u + Math.cos(a) * r * far, p[2] + high + z * far - 2.6 * k * k, -(p[1] + v) + Math.sin(a) * r * far);
        }
        at.needsUpdate = true;
        s.cloud.material.color.set(COLOURS[(n + i) % COLOURS.length]!);
        s.cloud.material.opacity = (1 - k) ** 0.8;
      });
    }
  };
}
