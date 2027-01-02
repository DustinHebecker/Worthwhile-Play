import { describe, expect, it } from 'vitest';
import { ITEMS, ROPE_IN, ROPE_OUT, isPod, worksAs } from '../src/cargo';
import { chaseOf, eyeOf, heightIn, LIFTS, raised, sightOf, VIEW } from '../src/chase';
import { add, length, sub, type Vec3 } from '../src/math';
import { crewOf, MISSION_IDS, missionOf } from '../src/missions';
import type { PlaceDef } from '../src/place';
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

/** An empty place with one wall across the x axis. */
const walled = (x: number, high: number): PlaceDef => ({ id: 'x', half: [99, 99], ceiling: 99, ground: () => 0, things: [{ look: 'brick', colour: 0, solid: { kind: 'box', at: [x, 0, high / 2], half: [0.3, 20, high / 2] } }], course: [], start: { p: [0, 0, 2], h: 0 }, pilot: [0, 9], wind: [0, 0, 0], gust: 0 } as unknown as PlaceDef);

describe('the eye where something stands behind the aircraft', () => {
  const c = chaseOf(1, 4, false, false);
  const at: Vec3 = [0, 0, 6];
  const far = Math.hypot(c.back, c.up);
  it('sees as far as the next solid thing', () => {
    expect(sightOf(walled(-50, 9), at, [-9, 0, 6], 0)).toBe(9);
    expect(sightOf(walled(-4, 9), at, [-9, 0, 6], 0)).toBeCloseTo(3.6, 0);
    expect(sightOf(walled(-0.5, 9), at, [-9, 0, 6], 0)).toBe(0.9);
  });
  it('stands where it always does while nothing is in the way', () => {
    for (const lift of [false, true]) expect(eyeOf(walled(-50, 9), at, [1, 0], c, 0, lift)).toEqual({ p: [-c.back, 0, 6 + c.up], by: 0 });
  });
  it('goes nearer before a wall, and with a load on its rope up over it', () => {
    const near = eyeOf(walled(-4, 9), at, [1, 0], c, 0, false).p;
    expect(length(sub(near, at))).toBeLessThan(4);
    const { p: above, by } = eyeOf(walled(-4, 9), at, [1, 0], c, 0, true);
    expect(by).toBeGreaterThan(0);
    expect(length(sub(above, at))).toBeCloseTo(far, 6);
    expect(above[2]).toBeGreaterThan(6 + c.up + 1);
    // A wall up to the sky: as near as it has to be, never through it.
    const high = eyeOf(walled(-4, 90), at, [1, 0], c, 0, true).p;
    expect(high[0]).toBeGreaterThan(-4);
  });
  it('sees the load above the buttons from every height it goes to', () => {
    for (const [w, h] of SCREENS)
      for (const size of [0.62, 1]) {
        const upright = w / h < 0.9;
        const view = chaseOf(size, ROPE_OUT - 0.6, false, upright);
        for (const by of LIFTS) {
          const px = (below: number) => ((1 - heightIn(raised(view, by), below, upright)) / 2) * h;
          expect(px(0.12 + ROPE_OUT + 1.5), `${by} ${w}`).toBeLessThan(h - BUTTONS);
          expect(px(0), `${by} ${w}`).toBeGreaterThan(h * 0.15);
          expect(px(0), `${by} ${w}`).toBeLessThan(px(ROPE_OUT) - h * 0.05);
        }
      }
  });
  const winches = MISSION_IDS.flatMap((id) => {
    const m = missionOf(id);
    return m.steps.flatMap((s, k) => {
      // A module is not hung on the rope.
      const loads = (s.do === 'take' ? [s.item] : s.do === 'bring' ? s.items : []).filter((i) => !isPod(m.items[i]!.kind));
      const goals = !loads.length ? [] : s.do === 'bring' ? [s.zone.p] : loads.map((i) => m.items[i]!.p);
      const crew = crewOf(m, k);
      const winch = m.items.some((i) => i.kind === 'winch') ? 'winch' : null;
      return (crew ? [crew.plane] : m.planes).filter((p) => worksAs(planeOf(p), winch) === 'winch').flatMap((plane) => goals.map((p) => [id, k + 1, plane, p, m.place] as const));
    });
  });
  it.each(winches)('mission %s, task %i: %s sees its load over the goal from every side', (_, __, plane, p, place) => {
    const s = planeOf(plane);
    const size = Math.min(1, Math.max(0.62, Math.max(s.span, s.long) / 0.95));
    for (const upright of [false, true]) {
      const view = chaseOf(size, ROPE_OUT - 0.6, false, upright);
      for (let k = 0; k < 16; k++) {
        const ahead = [Math.cos((k * Math.PI) / 8), Math.sin((k * Math.PI) / 8)] as const;
        const from = add(p, [0, 0, ROPE_OUT + 0.9]);
        const eye = eyeOf(place, from, ahead, view, 0, true).p;
        const share = length(sub(eye, from)) / Math.hypot(view.back, view.up);
        expect(share, `${upright} ${k * 22.5}°`).toBeGreaterThan(0.8);
      }
    }
  });
  it('is asked about many missions', () => {
    expect(winches.length).toBeGreaterThan(15);
    expect(VIEW.upright).toBeGreaterThan(VIEW.wide);
  });
});
