/** Where the following camera may be (pure): never inside the road it has just passed over. */
import { besideAt, levelAt, type CompiledTrack, type Window } from '../track';

/** The least the camera stays above the road under it, m. */
export const CLEARANCE = 0.35;

/**
 * Height of the road under the camera, m, or `floor` (the car's) if that is higher or there is no road. Behind a car that drops off
 * an edge the camera is still above the higher road: it must not sink into it with the car.
 */
export function roadUnder(track: CompiledTrack, x: number, y: number, part: Window | undefined, floor: number): number {
  if (!track.hilly) return floor;
  const { i, off } = besideAt(track, x, y, part);
  const [c, t] = [track.centre[i]!, track.tangent[i]!];
  // Beside the road or before its beginning there is nothing to sink into.
  if (track.pit[i] || Math.abs(off) > track.half[i]! + 0.3 || Math.abs((x - c[0]) * t[0] + (y - c[1]) * t[1]) > 0.2) return floor;
  return Math.max(floor, levelAt(track, i, off));
}
