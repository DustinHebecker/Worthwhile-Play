/**
 * Touch driving (pure parts). Owner 2026-12-23: left half of the screen steers left, right half steers right, the bottom
 * edge brakes, throttle is automatic. No buttons to hit: the whole picture is the control.
 */
export type Zone = 'left' | 'right' | 'brake';

/** The brake strip along the bottom: a fifth of the picture, never lower than a thumb. */
export const BRAKE_SHARE = 0.2;
export const BRAKE_MIN = 56;

/** Which zone a point of a picture of `width` × `height` CSS pixels lies in (physical left and right in every language). */
export function touchZone(x: number, y: number, width: number, height: number): Zone {
  if (height - y <= Math.min(height / 2, Math.max(BRAKE_MIN, height * BRAKE_SHARE))) return 'brake';
  return x < width / 2 ? 'left' : 'right';
}

/** Fingers on the picture. The finger that came last (or crossed over last) steers, so changing thumbs never cancels out. */
export class Fingers {
  private readonly down = new Map<number, Zone>();

  /** A finger touched or moved. Returns true if its zone changed. */
  put(id: number, zone: Zone): boolean {
    if (this.down.get(id) === zone) return false;
    this.down.delete(id);
    this.down.set(id, zone);
    return true;
  }
  has(id: number): boolean {
    return this.down.has(id);
  }
  lift(id: number): void {
    this.down.delete(id);
  }
  clear(): void {
    this.down.clear();
  }
  get any(): boolean {
    return this.down.size > 0;
  }
  get brake(): boolean {
    return [...this.down.values()].includes('brake');
  }
  /** −1 left, 1 right, 0 none. */
  get steer(): number {
    const last = [...this.down.values()].filter((z) => z !== 'brake').pop();
    return last === 'left' ? -1 : last === 'right' ? 1 : 0;
  }
}

/** Seconds from straight ahead to full lock, and back. Short taps are small corrections, holding is full lock. */
export const STEER_IN = 0.24;
export const STEER_OUT = 0.12;

/** What the wheels get for a wheel position (−1 … 1): gentle around the middle, all of it at full lock. */
export const steerCurve = (wheel: number): number => wheel * (0.7 + 0.3 * Math.abs(wheel));

/** The steering wheel moves towards what the finger or key asks for instead of jumping there. */
export function steerTowards(now: number, wanted: number, dt: number): number {
  const back = wanted === 0 || Math.sign(wanted) !== Math.sign(now);
  const reach = dt / (back && now !== 0 ? STEER_OUT : STEER_IN);
  const d = wanted - now;
  if (Math.abs(d) <= reach) return wanted;
  return now + Math.sign(d) * reach;
}
