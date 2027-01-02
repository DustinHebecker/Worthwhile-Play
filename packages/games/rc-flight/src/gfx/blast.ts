/** A rock that is to be blasted, and the blast: dust that swells and drifts away, and pieces that fly and fall. Only drawn; the rules know the button and the distance. */
import { Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, SphereGeometry, type Object3D } from 'three';
import type { Vec3 } from '../math';

export interface BlastShown {
  readonly p: Vec3;
  /** Radius of the rock, m; 0 if there is none. */
  readonly rock: number;
  /** The button has been pressed. */
  readonly on: boolean;
}
export interface BlastView {
  /** `seconds`: the flight's clock, so a pause holds the dust as well; `calm`: no flash and less that flies about. */
  show(b: BlastShown | null | undefined, seconds: number, calm: boolean): void;
}
const PUFFS = 14;
const PIECES = 26;
/** Numbers that look random and are always the same. */
const odd = (k: number): number => Math.abs(Math.sin(k * 12.9898 + 4.1) * 43758.5453) % 1;
/** How thick the dust is after so many seconds, 0 … 1. */
export const dustAt = (t: number): number => Math.min(1, t * 6) * Math.max(0, 1 - t / 7) ** 1.5;

export function createBlast(scene: Object3D): BlastView {
  const all = new Group();
  all.visible = false;
  scene.add(all);
  const stone = new MeshLambertMaterial({ color: 0xb3a383, flatShading: true });
  const rock = new Mesh(new IcosahedronGeometry(1, 1), stone);
  rock.castShadow = true;
  // A red X on it, to be told from other rocks by more than its place.
  const paint = new MeshBasicMaterial({ color: 0xd23a2a });
  const puffs = Array.from({ length: PUFFS }, () => new Mesh(new SphereGeometry(1, 10, 8), new MeshBasicMaterial({ color: 0xa39679, transparent: true, depthWrite: false })));
  const pieces = Array.from({ length: PIECES }, () => new Mesh(new IcosahedronGeometry(1, 0), stone));
  const flash = new Mesh(new SphereGeometry(1, 14, 10), new MeshBasicMaterial({ color: 0xffe6a0, transparent: true, depthWrite: false, toneMapped: false }));
  // On the side one comes from and on the far one.
  const marks = [0, 1, 2, 3].map((n) => {
    const k = n % 2;
    const m = new Mesh(new IcosahedronGeometry(1, 1), paint);
    m.scale.set(k ? 0.16 : 0.98, k ? 0.98 : 0.16, 0.5);
    m.position.z = n < 2 ? 0.56 : -0.56;
    m.rotation.z = Math.PI / 4;
    return m;
  });
  const body = new Group();
  body.add(rock, ...marks);
  all.add(body, flash, ...puffs, ...pieces);
  /** When the button was pressed, on the flight's clock. */
  let since: number | null = null;
  return {
    show(b, seconds, calm) {
      all.visible = Boolean(b);
      if (!b?.on) since = null;
      else since ??= seconds;
      if (!b) return;
      const t = since === null ? 0 : Math.max(0.01, seconds - since);
      all.position.set(b.p[0], b.p[2], -b.p[1]);
      body.visible = b.rock > 0 && t < 0.08;
      body.scale.setScalar(Math.max(0.01, b.rock));
      body.position.y = b.rock * 0.55;
      const size = Math.max(1.6, b.rock);
      const going = t > 0 && t < 7;
      flash.visible = going && !calm && t < 0.22;
      flash.scale.setScalar(size * (0.6 + t * 9));
      (flash.material as MeshBasicMaterial).opacity = Math.max(0, 0.75 - t * 3.4);
      puffs.forEach((m, k) => {
        m.visible = going;
        const a = (k / PUFFS) * 2 * Math.PI * 3;
        const out = size * (0.3 + 1.7 * (1 - Math.exp(-t * 2.4)) * (0.4 + 0.9 * odd(k)));
        m.position.set(Math.cos(a) * out + t * 0.5, size * 0.4 + (1 - Math.exp(-t * 1.5)) * size * (0.5 + 2.2 * odd(k + 40)), Math.sin(a) * out);
        m.scale.setScalar(size * (0.35 + 0.95 * (1 - Math.exp(-t * 1.7))) * (0.7 + 0.6 * odd(k + 20)));
        (m.material as MeshBasicMaterial).opacity = 0.75 * dustAt(t);
      });
      pieces.forEach((m, k) => {
        m.visible = going && b.rock > 0 && (!calm || k % 3 === 0);
        const a = odd(k + 7) * 2 * Math.PI;
        const [fast, up] = [2 + 5 * odd(k + 60), 5 + 7 * odd(k + 90)];
        const lies = (2 * up) / 9.81;
        const s = Math.min(t, lies);
        m.position.set(Math.cos(a) * fast * s, Math.max(0.1, up * s - 4.905 * s * s + 0.2), Math.sin(a) * fast * s);
        m.rotation.set(s * 5 * odd(k), s * 4, 0);
        m.scale.setScalar(b.rock * (0.1 + 0.16 * odd(k + 30)));
      });
    }
  };
}
