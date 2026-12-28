/** The snow folk with skis, board and glider. Local axes: x forward, y up, z to the right. */
import { BufferAttribute, BufferGeometry, Color, Group, LineBasicMaterial, LineSegments, Mesh, SphereGeometry, TorusGeometry, ConeGeometry, BoxGeometry, type Material } from 'three';
import { ball, bar, Batch, softBox, spike, turned } from '@wp/scene3d/batch';
import type { Look } from '@wp/scene3d/textures';
import type { FigureSpec } from '../figures';
import type { GearId } from '../gear';

export interface Doll {
  readonly root: Group;
  /** Leans into the bend, with everything it stands on. */
  readonly tilt: Group;
  readonly body: Group;
  readonly tails: Group;
  readonly arms: readonly [Group, Group];
  readonly wing: Group;
  readonly snowball: Mesh;
}

const lighter = (c: number, k: number): number => [16, 8, 0].reduce((sum, s) => sum | (Math.min(255, Math.round(((c >> s) & 255) * k)) << s), 0);

function shape(f: FigureSpec): Batch {
  const b = new Batch(0.6);
  const [w, h] = [f.wide, f.high];
  // A dumpling: broad below, drawn in at the neck, a wide head.
  b.add(turned([[0, 0], [w * 0.72, 0.03], [w, h * 0.24], [w * 0.95, h * 0.44], [w * 0.8, h * 0.6], [w * 0.84, h * 0.74], [w * 0.68, h * 0.9], [w * 0.32, h * 0.985], [0, h]], 22), 'fabric', f.fur, { at: [0, 0.16, 0] }, (_x, y) => 0.78 + 0.3 * Math.min(1, y / h));
  b.add(ball(w * 0.7, 14, 10), 'fabric', lighter(f.fur, 1.35), { at: [w * 0.42, 0.16 + h * 0.3, 0], scale: [0.75, 0.85, 0.95] });
  for (const side of [-1, 1]) {
    b.add(ball(0.075, 10, 8), 'gloss', 0x1c1a22, { at: [w * 0.78, 0.16 + h * 0.74, side * w * 0.36], scale: [0.7, 1.15, 1] });
    b.add(ball(0.022, 6, 5), 'glow', 0xffffff, { at: [w * 0.88, 0.16 + h * 0.78, side * w * 0.36 - 0.02] });
    b.add(softBox(0.36, 0.18, 0.22, 0.07), 'rubber', 0x3a3340, { at: [0.05, 0.1, side * 0.19] });
  }
  b.add(ball(0.06, 8, 6), 'fabric', lighter(f.fur, 0.7), { at: [w * 0.88, 0.16 + h * 0.65, 0], scale: [0.8, 0.7, 1.2] });
  b.add(new TorusGeometry(w * 0.76, 0.11, 8, 20), 'fabric', f.scarf, { at: [0, 0.16 + h * 0.6, 0], turn: [Math.PI / 2, 0, 0], scale: [1, 1, 0.9] });
  // Pack with the folded glider, and the little lantern on it.
  b.add(softBox(0.3, 0.46, 0.56, 0.1), 'fabric', 0x4a5568, { at: [-w * 0.98, 0.16 + h * 0.42, 0] });
  b.add(softBox(0.24, 0.14, 0.6, 0.06), 'fabric', f.wing, { at: [-w * 0.98, 0.16 + h * 0.72, 0] });
  b.add(new BoxGeometry(0.17, 0.2, 0.17), 'glow', 0xffd27a, { at: [-w * 0.98 - 0.26, 0.16 + h * 0.4, 0] });
  b.add(spike(0.15, 0.11, 4), 'metal', 0x3a3340, { at: [-w * 0.98 - 0.26, 0.16 + h * 0.4 + 0.15, 0], turn: [0, Math.PI / 4, 0] });
  const top = 0.16 + h;
  if (f.top === 'bobble') {
    b.add(new SphereGeometry(w * 0.78, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), 'fabric', f.scarf, { at: [-0.02, top - h * 0.22, 0], scale: [1, 0.72, 1] });
    b.add(new TorusGeometry(w * 0.76, 0.075, 7, 20), 'fabric', 0xf3ead8, { at: [-0.02, top - h * 0.2, 0], turn: [Math.PI / 2, 0, 0] });
    b.add(ball(0.17, 10, 8), 'fabric', 0xf3ead8, { at: [-0.04, top + h * 0.24, 0] });
  } else if (f.top === 'tip') {
    // A night-cap that hangs over to one side, with a star at its end.
    b.add(new TorusGeometry(w * 0.74, 0.08, 7, 20), 'fabric', 0xf3ead8, { at: [0, top - h * 0.2, 0], turn: [Math.PI / 2, 0, 0] });
    b.add(new ConeGeometry(w * 0.78, 0.5, 18), 'fabric', f.scarf, { at: [-0.04, top + 0.02, 0.05], turn: [0.2, 0, 0.1] });
    b.add(new ConeGeometry(0.2, 0.62, 10), 'fabric', f.scarf, { at: [-0.12, top + 0.1, 0.34], turn: [1.95, 0, 0.1] });
    for (const a of [0, 1, 2]) b.add(new BoxGeometry(0.07, 0.24, 0.07), 'fabric', 0xf3ead8, { at: [-0.12, top - 0.04, 0.64], turn: [(a * Math.PI) / 3, 0, 0] });
  } else if (f.top === 'flaps') {
    for (const side of [-1, 1]) {
      b.add(ball(0.2, 12, 9), 'fabric', f.fur, { at: [-0.03, top - 0.1, side * (w * 0.62 + 0.18)], turn: [side * 0.55, 0, 0], scale: [0.55, 0.75, 1.85] });
      b.add(ball(0.13, 10, 8), 'fabric', lighter(f.fur, 1.4), { at: [0.04, top - 0.11, side * (w * 0.62 + 0.2)], turn: [side * 0.55, 0, 0], scale: [0.5, 0.7, 1.9] });
    }
    b.add(new TorusGeometry(w * 0.72, 0.05, 6, 18, Math.PI), 'rubber', 0x3a3340, { at: [0, top - h * 0.26, 0], turn: [0, Math.PI / 2, 0], scale: [1, 1, 1] });
  } else {
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4;
      const up = 0.3 + (i / 22) * 0.7;
      const r = w * (1.02 - up * 0.42);
      b.add(spike(0.13, 0.34, 5), 'fabric', lighter(f.fur, i % 2 ? 0.86 : 1.08), { at: [Math.cos(a) * r * 0.92, 0.16 + h * up, Math.sin(a) * r * 0.92], turn: [Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1] });
    }
  }
  return b;
}

/** Half span and height of the glider over the figure, m. */
export const SPAN = 3.9;
const ARC = 5.2;
function buildWing(f: FigureSpec, material: (look: Look) => Material): Group {
  const cells = 15;
  const pos: number[] = [];
  const g = new Group();
  const point = (t: number): readonly [number, number, number] => {
    const a = t * 1.02;
    return [0, ARC * Math.cos(a * 0.92) + 0.3, SPAN * Math.sin(a * 1.25) * 1.02];
  };
  const b = new Batch(1);
  const quad = (p: readonly (readonly number[])[], colour: number, shade: number) => b.tris([...p[0]!, ...p[1]!, ...p[2]!, ...p[0]!, ...p[2]!, ...p[3]!], 'plain', colour, () => shade);
  for (let i = 0; i < cells; i++) {
    const [t0, t1] = [(i / cells) * 2 - 1, ((i + 1) / cells) * 2 - 1];
    const [a, c] = [point(t0), point(t1)];
    const chord = (t: number) => 1.15 * Math.sqrt(1 - 0.72 * t * t);
    const profile = [[1, 0], [0.86, 0.24], [0.45, 0.36], [-0.2, 0.26], [-1, 0]] as const;
    const at = (p: readonly number[], t: number, k: number, puff = 0): readonly number[] => {
      const [x, y] = profile[k]!;
      const tilt = t * 0.95;
      return [x * chord(t) - 0.15, p[1]! + (y + puff) * Math.cos(tilt), p[2]! + (y + puff) * Math.sin(tilt)];
    };
    const mid = [0, 1, 2].map((k) => (a[k]! + c[k]!) / 2);
    const tm = (t0 + t1) / 2;
    const colour = i % 4 === 1 ? 0xf6ead2 : i === (cells - 1) / 2 ? f.scarf : f.wing;
    for (let k = 0; k < 4; k++)
      for (const [p, t, q, s] of [[a, t0, mid, tm], [mid, tm, c, t1]] as const) quad([at(p, t, k, p === mid ? 0.07 : 0), at(q, s, k, q === mid ? 0.07 : 0), at(q, s, k + 1, q === mid ? 0.07 : 0), at(p, t, k + 1, p === mid ? 0.07 : 0)], colour, 1.02 - k * 0.06);
    quad([at(a, t0, 0), at(c, t1, 0), at(c, t1, 4), at(a, t0, 4)], lighter(colour, 0.7), 0.9);
    if (i % 2 === 0) for (const k of [0, 3]) pos.push(...at(mid, tm, k), 0, 0.95, Math.sign(tm || 1) * 0.35);
  }
  const canopy = b.meshes(material);
  g.add(canopy);
  const lines = new BufferGeometry();
  lines.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.add(new LineSegments(lines, new LineBasicMaterial({ color: 0x2b2f3d, transparent: true, opacity: 0.75 })));
  return g;
}

/** `rolled` is the colour of what it rolls itself into: snow, straw or sand. */
export function buildDoll(f: FigureSpec, gear: GearId, rolled: number, material: (look: Look) => Material): Doll {
  const root = new Group();
  const tilt = new Group();
  const body = new Group();
  root.add(tilt);
  tilt.add(body);
  body.add(shape(f).meshes(material));
  const arm = (side: number): Group => {
    const g = new Group();
    const b = new Batch(0.6);
    b.add(ball(0.13, 10, 8), 'fabric', f.fur, { at: [0.05, -0.12, side * 0.1], scale: [1, 1.5, 1] });
    b.add(ball(0.13, 10, 8), 'fabric', f.scarf, { at: [0.1, -0.32, side * 0.14] });
    if (gear === 'ski') {
      b.add(bar([0.16, -0.3, side * 0.18], [-0.5, -0.72, side * 0.34], 0.018, 5), 'metal', 0x3a3340);
      b.add(new TorusGeometry(0.07, 0.015, 5, 10), 'rubber', 0x3a3340, { at: [-0.44, -0.68, side * 0.33], turn: [0.4, 0.5, 0] });
    }
    g.add(b.meshes(material));
    g.position.set(0, 0.16 + f.high * 0.56, side * f.wide * 0.86);
    body.add(g);
    return g;
  };
  const arms = [arm(-1), arm(1)] as const;
  const tails = new Group();
  const t = new Batch(0.6);
  t.add(softBox(0.62, 0.05, 0.17, 0.02), 'fabric', f.scarf, { at: [-0.3, 0, 0.08] });
  t.add(softBox(0.48, 0.05, 0.15, 0.02), 'fabric', lighter(f.scarf, 0.85), { at: [-0.23, -0.07, -0.1] });
  tails.add(t.meshes(material));
  tails.position.set(-f.wide * 0.6, 0.2 + f.high * 0.62, f.wide * 0.35);
  body.add(tails);
  const boards = new Batch(1);
  const plank = (z: number, long: number, wide: number, colour: number, both: boolean) => {
    boards.add(softBox(long, 0.045, wide, 0.02), 'gloss', colour, { at: [0, 0.04, z] });
    boards.add(softBox(0.3, 0.045, wide * 0.94, 0.02), 'gloss', colour, { at: [long / 2 + 0.11, 0.1, z], turn: [0, 0, 0.45] });
    if (both) boards.add(softBox(0.3, 0.045, wide * 0.94, 0.02), 'gloss', colour, { at: [-long / 2 - 0.11, 0.1, z], turn: [0, 0, -0.45] });
    boards.add(softBox(long * 0.3, 0.05, wide * 0.6, 0.02), 'plain', 0xf6ead2, { at: [long * 0.3, 0.048, z] });
  };
  if (gear === 'ski') for (const side of [-1, 1]) plank(side * 0.2, 1.65, 0.14, f.scarf, false);
  else plank(0, 1.45, 0.36, f.scarf, true);
  tilt.add(boards.meshes(material));
  // On a board one stands sideways and looks over the shoulder.
  if (gear === 'board') body.rotation.y = 0.95;
  const wing = buildWing(f, material);
  tilt.add(wing);
  const snowball = new Mesh(new SphereGeometry(0.72, 14, 10), material('plain'));
  const tone = new Color(rolled);
  const shell = Float32Array.from({ length: snowball.geometry.getAttribute('position').count * 3 }, (_, i) => [tone.r, tone.g, tone.b][i % 3]! * 0.94);
  snowball.geometry.setAttribute('color', new BufferAttribute(shell, 3));
  snowball.position.y = 0.6;
  root.add(snowball);
  root.traverse((o) => (o.castShadow = true));
  return { root, tilt, body, tails, arms, wing, snowball };
}
