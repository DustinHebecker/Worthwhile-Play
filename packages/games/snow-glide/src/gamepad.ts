/** Gamepad (pure reading): the left stick rides like the thumb, triggers are an alternative for fast and brake. */
import { clamp } from './math';
import { deflect } from './touch';

export interface PadInput {
  /** −1 right … 1 left. */
  readonly steer: number;
  readonly pace: number;
  /** The lower button (A or cross) is down: jump, open, pack. */
  readonly act: boolean;
  /** The menu button is down: pause. */
  readonly pause: boolean;
}
type PadLike = Pick<Gamepad, 'axes' | 'connected'> & { readonly buttons: readonly Pick<GamepadButton, 'pressed' | 'value'>[] };

/** The first connected gamepad with a stick, or null. Axes point right and down. */
export function readPad(pads: readonly (PadLike | null)[]): PadInput | null {
  const p = pads.find((x) => x?.connected && x.axes.length >= 2);
  if (!p) return null;
  const axis = (i: number) => deflect(Number.isFinite(p.axes[i]) ? p.axes[i]! : 0, 1);
  const trigger = (i: number) => p.buttons[i]?.value ?? 0;
  return { steer: -axis(0) + 0, pace: clamp(-axis(1) + trigger(7) - trigger(6), -1, 1) + 0, act: p.buttons[0]?.pressed === true, pause: p.buttons[9]?.pressed === true };
}
export const padsOf = (): readonly (Gamepad | null)[] => (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : []);
