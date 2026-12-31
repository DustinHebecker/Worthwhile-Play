/** One figure in the picture: its doll between two ticks, the spot below it, and, for the others in a race, its name above it. */
import { CanvasTexture, Group, Matrix4, Mesh, MeshBasicMaterial, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, Vector3, type Material } from 'three';
import type { Look } from '@wp/scene3d/textures';
import { FIGURES, type FigureId } from '../figures';
import type { GearId } from '../gear';
import { clamp, G, mix, wrap, type Vec3 } from '../math';
import type { Mountain } from '../mountain';
import { loadAt, type Body } from '../physics';
import { buildDoll } from './figure';

export interface RiderLook {
  readonly figure: FigureId;
  readonly gear: GearId;
  /** Written above the figure; nothing for the player's own. */
  readonly name?: string;
}
export interface Pose {
  readonly pace: number;
  /** Rolling as a snowball. */
  readonly tumbling: boolean;
  readonly seconds: number;
  readonly calm: boolean;
  /** Seconds since the last picture. */
  readonly dt: number;
}
export interface DrawnRider {
  readonly group: Group;
  /** Where it is drawn (three's axes) and its right-hand side. */
  readonly at: Vector3;
  readonly right: Vector3;
  /** Place, heading and edge between the two ticks. */
  pose(from: Body, cur: Body, alpha: number, o: Pose): { readonly p: Vec3; readonly h: number; readonly lean: number };
  /** What depends on the eye: the size of the name, and nobody hides the player's own figure, which stands at `own`. */
  see(eye: Vector3, own: Vector3): void;
  /** Next time it stands at once as it should, without swinging there. */
  cut(): void;
}
type Keep = <T extends { dispose(): void }>(x: T) => T;

/** Dark letters on a light pill, readable on snow, sand and by night. */
function nameTag(name: string, keep: Keep): Sprite {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [256, 80];
  const c = canvas.getContext('2d');
  if (c) {
    c.font = '600 46px system-ui, sans-serif';
    const wide = Math.min(250, c.measureText(name).width + 44);
    c.fillStyle = 'rgba(255, 255, 255, 0.92)';
    c.strokeStyle = '#1c2438';
    c.lineWidth = 4;
    c.beginPath();
    c.roundRect(128 - wide / 2, 4, wide, 58, 29);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(116, 62);
    c.lineTo(140, 62);
    c.lineTo(128, 77);
    c.closePath();
    c.fillStyle = '#1c2438';
    c.fill();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(name, 128, 34, wide - 24);
  }
  const map = keep(new CanvasTexture(canvas));
  map.colorSpace = SRGBColorSpace;
  const tag = new Sprite(keep(new SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })));
  tag.center.set(0.5, 0);
  tag.renderOrder = 5;
  return tag;
}

export function createRider(m: Mountain, look: RiderLook, rolled: number, material: (look: Look) => Material, keep: Keep): DrawnRider {
  const doll = buildDoll(FIGURES[look.figure], look.gear, rolled, material);
  // Straight below: how high it flies and over what.
  const spot = new Mesh(keep(new SphereGeometry(1, 16, 8)), keep(new MeshBasicMaterial({ color: 0x2c4478, transparent: true, opacity: 0.5, depthWrite: false })));
  spot.renderOrder = 2;
  const group = new Group();
  group.add(doll.root, spot);
  const tag = look.name ? nameTag(look.name, keep) : null;
  if (tag) group.add(tag);

  let fresh = true;
  let open = 0;
  let squash = 0;
  let roll = 0;
  let tall = 0;
  const at = new Vector3();
  const upward = new Vector3();
  const ahead = new Vector3();
  const right = new Vector3();
  const axes = new Matrix4();
  const view = new Vector3();
  const side = new Vector3();
  let hidden = false;
  return {
    group,
    at,
    right,
    pose(from, cur, alpha, { pace, tumbling, seconds, calm, dt }) {
      const p: Vec3 = [mix(from.p[0], cur.p[0], alpha), mix(from.p[1], cur.p[1], alpha), mix(from.p[2], cur.p[2], alpha)];
      const h = from.h + wrap(cur.h - from.h) * alpha;
      const lean = mix(from.lean, cur.lean, alpha);
      const speed = Math.hypot(...cur.v);
      const soft = (rate: number) => (fresh ? 1 : 1 - Math.exp(-rate * dt));
      at.set(p[0], p[2], -p[1]);
      // Stands on the snow, hangs under the glider.
      const n = cur.ground ? m.normal(p[0], p[1]) : ([0, 0, 1] as const);
      upward.lerp(new Vector3(n[0], n[2], -n[1]), soft(12)).normalize();
      ahead.set(Math.cos(h), 0, -Math.sin(h));
      if (!cur.ground && !cur.wing) ahead.y = clamp(cur.v[2] / Math.max(8, speed), -0.35, 0.3);
      right.crossVectors(ahead, upward).normalize();
      ahead.crossVectors(upward, right);
      doll.root.position.copy(at);
      doll.root.quaternion.setFromRotationMatrix(axes.makeBasis(ahead, upward, right));
      doll.tilt.rotation.set(-lean * (cur.wing ? 0.6 : cur.ground ? 0.55 : 0.2), 0, 0);
      open = cur.wing ? Math.min(1, open + (dt || 1) * 2.4) : Math.max(0, open - (dt || 1) * 5);
      doll.wing.visible = open > 0.02;
      const swell = open * (2 - open);
      doll.wing.scale.set(0.3 + 0.7 * swell, 0.2 + 0.8 * swell, 0.12 + 0.88 * swell);
      doll.wing.rotation.z = (1 - swell) * 1.1 + (cur.wing ? -0.1 * pace : 0);
      // Heavy in a hollow, light on a crest: where the legs can win speed shows on the figure itself.
      const heavy = cur.ground ? clamp((loadAt(m, p, cur.v) / G - 1) * 0.14, -0.12, 0.2) : 0;
      const press = cur.ground ? (pace > 0 ? 0.22 * pace : 0) + heavy + (cur.since < 14 ? 0.28 * (1 - cur.since / 14) : 0) : -0.05;
      squash += (press - squash) * soft(14);
      doll.body.scale.set(1 + squash * 0.45, 1 - squash, 1 + squash * 0.45);
      doll.body.rotation.z = cur.ground ? -0.12 - 0.22 * Math.max(0, pace) + 0.2 * Math.max(0, -pace) : 0.05;
      const flutter = calm ? 0 : Math.sin(seconds * 17) * 0.13 + Math.sin(seconds * 11) * 0.1;
      doll.tails.rotation.set(flutter, 0.12 + flutter * 0.6, -0.5 + Math.min(0.55, speed * 0.03));
      const raise = cur.wing ? 2.5 : cur.ground ? 0.35 - Math.max(0, pace) * 0.3 : 1.35;
      doll.arms[0].rotation.x += (raise + lean * 0.4 - doll.arms[0].rotation.x) * soft(10);
      doll.arms[1].rotation.x += (-raise + lean * 0.4 - doll.arms[1].rotation.x) * soft(10);
      doll.snowball.visible = tumbling;
      if (tumbling && !calm) roll += dt * 9;
      if (!tumbling) roll = 0;
      doll.tilt.rotation.z = -roll;
      doll.tilt.position.set(Math.sin(roll) * -0.6, 0.6 - 0.6 * Math.cos(roll), 0);

      const ground = m.height(p[0], p[1]);
      const high = p[2] - ground;
      spot.position.set(p[0], ground + 0.08, -p[1]);
      spot.visible = high > 0.4;
      spot.scale.set(0.8 + high * 0.03, 0.02, 0.8 + high * 0.03);
      tall += ((cur.wing ? 7.1 : 1.75) - tall) * soft(5);
      fresh = false;
      return { p, h, lean };
    },
    see(eye, own) {
      const d = eye.distanceTo(at);
      view.subVectors(own, eye);
      const whole = view.length();
      view.normalize();
      // How far along the line from the eye to the player's figure, and how far beside it.
      const along = side.subVectors(at, eye).dot(view);
      const beside = side.addScaledVector(view, -along).length();
      // Who is hidden comes back a little later than it went, so that nobody flickers.
      hidden = along < whole * (hidden ? 1.02 : 0.96) && (d < whole * 0.55 || beside < (tall > 3 ? 3.6 : 1.3) + (hidden ? 0.5 : 0));
      if (hidden) group.visible = false;
      if (!tag) return;
      // Far away the name keeps a size one can read; behind the player it would only be in the way.
      const size = Math.max(1.5, d * 0.16);
      tag.visible = along > whole + 0.5 && d < 330;
      tag.scale.set(size, size * (80 / 256), 1);
      tag.position.set(at.x, at.y + tall, at.z);
    },
    cut() {
      fresh = true;
    }
  };
}
