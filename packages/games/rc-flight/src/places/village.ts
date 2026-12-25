/** Houses from a few numbers: walls, a pitched roof, a chimney, windows; a church gets a tower (pure data). */
import type { Vec3 } from '../math';
import type { Thing } from '../place';

export interface House {
  readonly x: number;
  readonly y: number;
  readonly yaw: number;
  /** Half length and half width, height of the walls, m. */
  readonly long: number;
  readonly wide: number;
  readonly high: number;
  readonly wall: number;
  readonly roof: number;
  readonly wood?: boolean;
  readonly tower?: boolean;
}

export function houses(ground: (x: number, y: number) => number, list: readonly House[]): Thing[] {
  return list.flatMap((o): Thing[] => {
    const [c, n] = [Math.cos(o.yaw), Math.sin(o.yaw)];
    const at = (u: number, v: number, z: number): Vec3 => [o.x + u * c - v * n, o.y + u * n + v * c, z];
    // Stands on the highest corner, its foot reaches down to the lowest.
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => ground(...(at(u! * o.long, v! * o.wide, 0).slice(0, 2) as [number, number])));
    const [low, base] = [Math.min(...corners) - 0.3, Math.max(...corners)];
    const top = base + o.high;
    const wall = { look: o.wood ? 'boards' : 'plaster', colour: o.wall } as const;
    const out: Thing[] = [
      { ...wall, solid: { kind: 'box', at: at(0, 0, (low + top) / 2), half: [o.long, o.wide, (top - low) / 2], yaw: o.yaw } },
      { look: 'tiles', colour: o.roof, solid: { kind: 'gable', at: at(0, 0, top - 0.02), half: [o.long + 0.35, o.wide + 0.4, o.wide * 0.95], yaw: o.yaw } }
    ];
    // Windows are only painted on: a thin band of dark panes on the long sides.
    for (let k = -1; k <= 1; k++) out.push({ look: 'gloss', colour: 0x3a4a56, soft: true, solid: { kind: 'box', at: at(k * o.long * 0.58, 0, base + o.high * 0.55), half: [0.42, o.wide + 0.03, 0.5], yaw: o.yaw } });
    if (o.tower) {
      const foot = at(o.long + 1.7, 0, 0);
      const z = Math.min(base, ground(foot[0], foot[1]));
      out.push(
        { ...wall, solid: { kind: 'box', at: [foot[0], foot[1], z + 5.4], half: [1.7, 1.7, 5.8], yaw: o.yaw } },
        { look: 'metal', colour: 0x59636b, solid: { kind: 'gable', at: [foot[0], foot[1], z + 11.2], half: [1.9, 1.9, 3.6], yaw: o.yaw } },
        { look: 'gloss', colour: 0xf4f1e6, soft: true, solid: { kind: 'box', at: [foot[0], foot[1], z + 9.4], half: [1.74, 0.6, 0.6], yaw: o.yaw } }
      );
    } else if (!o.wood) out.push({ look: 'brick', colour: 0x9a5a48, solid: { kind: 'box', at: at(o.long * 0.45, o.wide * 0.35, top + o.wide * 0.8), half: [0.35, 0.35, 0.9], yaw: o.yaw } });
    return out;
  });
}
