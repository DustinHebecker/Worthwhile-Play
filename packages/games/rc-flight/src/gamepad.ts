/** Gamepad as a transmitter (pure reading): right stick flies, left stick throttle and rudder. */
import { deflect } from './sticks';

export interface PadSticks {
  readonly roll: number;
  readonly pitch: number;
  readonly yaw: number;
  /** Direction in which the lever is pushed, −1 … 1: the stick springs back, the lever stays. */
  readonly lever: number;
  /** The button that changes the view (Y or triangle). */
  readonly view: boolean;
  /** The lower button (A or cross): the aircraft's own device. */
  readonly device: boolean;
  /** The left button (X or square): the landing gear. */
  readonly gear: boolean;
  /** The upper shoulder buttons: right takes and lets go of a load, left works the rope. */
  readonly grab: boolean;
  readonly rope: boolean;
}
type PadLike = Pick<Gamepad, 'axes' | 'connected'> & { readonly buttons: readonly Pick<GamepadButton, 'pressed'>[] };

/** The first connected gamepad with two sticks, or null. Axes point right and down. */
export function readPad(pads: readonly (PadLike | null)[], inverted: boolean): PadSticks | null {
  const p = pads.find((x) => x?.connected && x.axes.length >= 4);
  if (!p) return null;
  const axis = (i: number) => deflect(Number.isFinite(p.axes[i]) ? p.axes[i]! : 0, 1);
  const up = -axis(3) + 0;
  return { roll: axis(2), pitch: inverted ? -up + 0 : up, yaw: axis(0), lever: -axis(1) + 0, view: p.buttons[3]?.pressed === true, device: p.buttons[0]?.pressed === true, gear: p.buttons[2]?.pressed === true, grab: p.buttons[5]?.pressed === true, rope: p.buttons[4]?.pressed === true };
}
export const padsOf = (): readonly (Gamepad | null)[] => (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : []);
