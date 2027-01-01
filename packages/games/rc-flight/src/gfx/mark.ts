/** Where a mission wants the aircraft: a ring on the ground, a pillar of light above it and an arrow that points down. Seen through rain and fog, too. */
import { BoxGeometry, BufferAttribute, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, TorusGeometry, type Object3D, type Quaternion, type Vector3 } from 'three';
import { spike } from '@wp/scene3d/batch';
import type { Vec3 } from '../math';

/** Middle on the ground and radius, m. Without a radius it is something to be filmed: the corners of a viewfinder stand around it. */
export interface Mark {
  readonly p: Vec3;
  readonly r: number;
}
/** Height of the pillar, m. */
const TALL = 60;
export interface MarkView {
  show(mark: Mark | null | undefined, from: Vector3, view: Quaternion, seconds: number, still: boolean): void;
}
export function createMark(scene: Object3D): MarkView {
  const plain = { fog: false, toneMapped: false } as const;
  const light = new MeshBasicMaterial({ ...plain, color: 0xffb02e });
  const dark = new MeshBasicMaterial({ ...plain, color: 0x1d2730 });
  // Bright at its foot, gone at its top.
  const tube = new CylinderGeometry(1, 1, TALL, 32, 1, true).translate(0, TALL / 2, 0);
  const at = tube.getAttribute('position');
  tube.setAttribute('color', new BufferAttribute(Float32Array.from({ length: at.count * 4 }, (_, i) => (i % 4 < 3 ? 1 : at.getY(i >> 2) > 1 ? 0 : 0.42)), 4));
  const pillar = new Mesh(tube, new MeshBasicMaterial({ ...plain, color: 0xffc65c, vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide }));
  const ring = new Mesh(new TorusGeometry(1, 0.022, 6, 48).rotateX(Math.PI / 2), light);
  // A dark line beside the bright one: to be seen on snow as well as in the dark.
  const edge = new Mesh(new TorusGeometry(1.05, 0.022, 6, 48).rotateX(Math.PI / 2), dark);
  const arrow = new Group();
  arrow.add(new Mesh(spike(0.5, 1, 4).rotateX(Math.PI), light), new Mesh(spike(0.64, 0.9, 4).rotateX(Math.PI).translate(0, 0.16, 0), dark));
  // Seen through walls: what is filmed is often inside something.
  const finder = new Group();
  for (const [thick, colour, order] of [[0.2, 0x1d2730, 8], [0.1, 0xffe08a, 9]] as const) {
    const paint = new MeshBasicMaterial({ ...plain, color: colour, depthTest: false, depthWrite: false, transparent: true });
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const [w, tall] of [[0.6, thick], [thick, 0.6]] as const) {
      const m = new Mesh(new BoxGeometry(w, tall, 0.001), paint);
      m.position.set(x * (1 - (w > thick ? 0.25 : 0)), y * (1 - (tall > thick ? 0.25 : 0)), 0);
      m.renderOrder = order;
      finder.add(m);
    }
  }
  const all = new Group();
  all.add(pillar, ring, edge, arrow, finder);
  all.traverse((o) => (o.frustumCulled = false));
  all.visible = false;
  scene.add(all);
  return {
    show(mark, from, view, seconds, still) {
      all.visible = Boolean(mark);
      if (!mark) return;
      const { p, r } = mark;
      all.position.set(p[0], p[2] + 0.12, -p[1]);
      pillar.visible = ring.visible = edge.visible = arrow.visible = r > 0;
      finder.visible = r <= 0;
      const far = from.distanceTo(all.position);
      finder.scale.setScalar(Math.max(1.5, far * 0.13));
      finder.quaternion.copy(view);
      if (r > 0) {
        pillar.scale.set(r, 1, r);
        // Thin rings stay readable from afar.
        ring.scale.set(r, Math.max(1, r), r);
        edge.scale.copy(ring.scale);
      }
      const away = Math.max(0.7, Math.min(5, far / 14));
      arrow.scale.setScalar(away);
      arrow.position.y = Math.min(3.2, 1 + r * 0.4) + away + (still ? 0 : 0.25 * away * Math.sin(seconds * 2.6));
      arrow.rotation.y = still ? 0 : seconds * 0.9;
    }
  };
}
