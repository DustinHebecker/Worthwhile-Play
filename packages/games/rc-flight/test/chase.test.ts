import { describe, expect, it } from 'vitest';
import { ITEMS, ROPE_IN, ROPE_OUT } from '../src/cargo';
import { chaseOf, heightIn } from '../src/chase';
import { PLANE_IDS, planeOf } from '../src/planes';

/** Buttons at the lower edge: 48 px high, 12 px above it (styles.css, `.wp-rcf__devices`). */
const BUTTONS = 62;
const SCREENS = [[740, 360], [360, 640], [640, 320]] as const;
const LIFTERS = PLANE_IDS.filter((id) => planeOf(id).rotor);

describe('the view from behind with the rope let out', () => {
  it.each(SCREENS)('shows load and aircraft clear of buttons and upper edge at %i × %i', (w, h) => {
    const upright = w / h < 0.9;
    for (const calm of [false, true])
      for (const id of LIFTERS) {
        const s = planeOf(id);
        const size = Math.min(1, Math.max(0.62, Math.max(s.span, s.long) / 0.95));
        const c = chaseOf(size, ROPE_OUT - 0.6, calm, upright);
        const px = (below: number) => ((1 - heightIn(c, below, upright)) / 2) * h;
        // The lower edge of the largest load at the end of the rope, and a metre below it where the ring is.
        const lowest = 0.12 + ROPE_OUT + 2 * Math.max(...Object.values(ITEMS).map((i) => i.half[2]));
        expect(px(lowest), `${id} load`).toBeLessThan(h - BUTTONS - 12);
        expect(px(lowest + 1), `${id} ring`).toBeLessThan(h - BUTTONS);
        expect(px(lowest), `${id} load`).toBeGreaterThan(h * 0.5);
        expect(px(0), `${id} aircraft`).toBeGreaterThan(h * 0.15);
        expect(px(0), `${id} aircraft`).toBeLessThan(h * 0.42);
      }
  });
  it('is as it was while the rope is in, and goes over to the other one evenly', () => {
    expect(chaseOf(1, 0, false, false)).toEqual({ back: 3.5, up: 1.05, ahead: 3, high: 0.35 });
    let last = chaseOf(1, ROPE_IN - ROPE_IN, false, false);
    for (let rope = 0.1; rope <= 4.4; rope += 0.1) {
      const c = chaseOf(1, rope, false, false);
      expect(c.back - last.back).toBeCloseTo(0.136, 6);
      expect(last.high - c.high).toBeCloseTo(0.1, 6);
      last = c;
    }
    expect(chaseOf(1, 2, false, true).back).toBeCloseTo(1.25 * chaseOf(1, 2, false, false).back, 9);
  });
});
