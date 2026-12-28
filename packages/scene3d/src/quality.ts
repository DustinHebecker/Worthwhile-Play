/** Automatic graphics (pure): the frame times of the first seconds decide whether a device gets lighter pictures. */

/** Seconds of drawing that are judged at once. */
export const AUTO_SPAN = 1.5;
/** Mean time of a frame above which it counts as slow, s. */
export const SLOW_FRAME = 1 / 45;

export interface AutoQuality {
  /** Starts over. `level`: steps already taken, −1 for none; `on`: false when the player has chosen. */
  reset(on: boolean, level: number): void;
  /** One frame took `dt` seconds. */
  frame(dt: number): void;
}
/** `steps` get lighter one by one, as long as frames stay slow; fast enough once, it is settled until `reset`. */
export function createAutoQuality<Q>(steps: readonly Q[], use: (step: Q) => void): AutoQuality {
  let on = false;
  let level = -1;
  let count = 0;
  let time = 0;
  return {
    reset(next, from) {
      [on, level, count, time] = [next, from, 0, 0];
    },
    frame(dt) {
      if (!on || dt <= 0) return;
      count++;
      time += dt;
      if (time < AUTO_SPAN) return;
      const slow = time / count > SLOW_FRAME;
      [count, time] = [0, 0];
      const step = steps[++level];
      if (slow && step !== undefined) use(step);
      else on = false;
    }
  };
}
