/** The retractable landing gear (pure): legs that take a moment to go up or down, by hand or by themselves. Forgetting them is no mishap. */
import { clamp } from './math';
import { DT } from './physics';
import type { PlaneSpec } from './planes';

export interface Legs {
  /** The gear is meant to be down. */
  readonly gear: boolean;
  /** It goes up and down by itself: with the help `steady`, until the player uses the button. */
  readonly self: boolean;
  /** How far down the wheels are, 0 … 1. */
  readonly wheels: number;
}
export const LEGS_DOWN = { gear: true, wheels: 1 } as const;
/** Seconds from up to down. */
export const TRAVEL = 1.2;
/** Below this height it puts its wheels down to land, m; it takes them up a little after the start. */
export const LOW = 8;
/** A lever as low as this means that somebody wants to land. */
const LANDING = 0.04;
/** Seconds in the air before it takes the wheels up by itself. */
const AIRBORNE = 1.5;

/** Its legs a tick later. `high`: height above the floor, m; `air`: ticks in the air; `hovers`: it comes down on the spot; `wet`: below it is water it can float on. */
export function gearAfter(l: Legs, s: PlaneSpec, now: { readonly high: number; readonly air: number; readonly throttle: number; readonly hovers: boolean; readonly ground: boolean; readonly wet: boolean; readonly speed: number; readonly returning: boolean }): Legs {
  if (!s.gear) return l;
  let { gear } = l;
  // Wheels only hold it back in the water: there it leaves them up.
  if (now.wet) gear &&= !l.self;
  // On its belly it comes to rest and then stands up on its wheels, whoever works them.
  else if (now.ground) gear ||= l.self || now.speed < 0.5;
  else if (l.self) gear = now.high < LOW && !now.returning ? now.throttle <= LANDING || now.hovers || (gear && now.air * DT < AIRBORNE) : gear && now.air * DT < AIRBORNE;
  return { gear, self: l.self, wheels: clamp(l.wheels + ((gear ? 1 : -1) * DT) / TRAVEL, 0, 1) };
}
/** Too far up to roll on: it slides on its belly. Whoever leaves the gear to itself never does. */
export const onBelly = (l: Legs, s: PlaneSpec): boolean => s.gear === true && !l.self && l.wheels < 0.5;
