import { Points, Scene } from 'three';
import { describe, expect, it } from 'vitest';
import { burstAt, BURSTS, createFireworks, EACH } from '../src/gfx/fireworks';

describe('fireworks', () => {
  it('a rocket needs a moment, then burst follows burst, and it ends', () => {
    expect(burstAt(0.5, false)).toBeNull();
    expect(burstAt(0.6, false)).toEqual({ n: 0, k: 0 });
    expect(burstAt(0.6 + 2.5 * EACH, false)!.n).toBe(2);
    expect(burstAt(0.6 + BURSTS * EACH, false)!.n).toBe(BURSTS - 1);
    expect(burstAt(0.6 + BURSTS * EACH + 2, false)).toBeNull();
  });
  it('with less motion there is one, and slowly', () => {
    for (let t = 0.7; t < 3.9; t += 0.2) expect(burstAt(t, true)!.n).toBe(0);
    expect(burstAt(4.1, true)).toBeNull();
  });
  it('one cloud of points for each battery that burns, and none in a new flight', () => {
    const scene = new Scene();
    const view = createFireworks(scene);
    const clouds = () => scene.children.filter((c) => c instanceof Points);
    view.show(undefined, 0, false);
    expect(clouds()).toHaveLength(0);
    view.show([[0, 0, 0]], 10, false);
    expect(clouds()[0]!.visible).toBe(false);
    view.show([[0, 0, 0], [9, 0, 0]], 11, false);
    expect(clouds().map((c) => c.visible)).toEqual([true, false]);
    // They burst high above the ground.
    const at = (clouds()[0] as Points).geometry.getAttribute('position');
    for (let j = 0; j < at.count; j++) expect(at.getY(j)).toBeGreaterThan(8);
    view.show([], 0, false);
    expect(clouds()).toHaveLength(0);
  });
});
