/** Small vector and quaternion helpers (pure). World: x east, y north, z up. Body: f forward, l left, u up. */
export type Vec3 = readonly [number, number, number];
/** x, y, z, w; turns body axes into world axes. */
export type Quat = readonly [number, number, number, number];

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const length = (a: Vec3): number => Math.sqrt(dot(a, a));

/** An angle as −π … π. */
export const wrapAngle = (a: number): number => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

export function multiply(a: Quat, b: Quat): Quat {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz];
}
export function normalize(q: Quat): Quat {
  const n = Math.sqrt(q[0] ** 2 + q[1] ** 2 + q[2] ** 2 + q[3] ** 2);
  return n > 1e-9 ? [q[0] / n, q[1] / n, q[2] / n, q[3] / n] : [0, 0, 0, 1];
}

export interface Axes {
  readonly f: Vec3;
  readonly l: Vec3;
  readonly u: Vec3;
}
/** The body's axes in the world. */
export function axesOf([x, y, z, w]: Quat): Axes {
  return {
    f: [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)],
    l: [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)],
    u: [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)]
  };
}

/** Attitude from heading (counter-clockwise from east), pitch (nose up) and bank (right wing down), radians. */
export function attitude(heading: number, pitch = 0, bank = 0): Quat {
  const yaw: Quat = [0, 0, Math.sin(heading / 2), Math.cos(heading / 2)];
  const nose: Quat = [0, -Math.sin(pitch / 2), 0, Math.cos(pitch / 2)];
  const roll: Quat = [Math.sin(bank / 2), 0, 0, Math.cos(bank / 2)];
  return multiply(multiply(yaw, nose), roll);
}
export const headingOf = ({ f }: Axes): number => Math.atan2(f[1], f[0]);
export const pitchOf = ({ f }: Axes): number => Math.asin(clamp(f[2], -1, 1));
/** Right wing down is positive; ±π is upside down. */
export const bankOf = ({ l, u }: Axes): number => Math.atan2(l[2], u[2]);

/** Turns `q` by body rates: roll right, nose up, nose right (rad/s) for `dt` seconds. */
export function turn(q: Quat, roll: number, up: number, right: number, dt: number): Quat {
  const [x, y, z, w] = multiply(q, [roll, -up, -right, 0]);
  const k = dt / 2;
  return normalize([q[0] + x * k, q[1] + y * k, q[2] + z * k, q[3] + w * k]);
}
