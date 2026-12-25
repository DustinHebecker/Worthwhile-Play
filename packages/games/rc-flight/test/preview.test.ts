// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { planePicture, placePicture } from '../src/preview';
import { PLANE_IDS, planeOf } from '../src/planes';
import { PLACE_IDS, placeOf } from '../src/rules';

it('draws every place and aircraft from finite numbers, without files', () => {
  for (const svg of [...PLACE_IDS.map((p) => placePicture(placeOf(p))), ...PLANE_IDS.map((p) => planePicture(planeOf(p)))]) {
    expect(svg.outerHTML).not.toMatch(/NaN|Infinity|undefined|href/);
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.childElementCount).toBeGreaterThan(3);
    expect(svg.childElementCount).toBeLessThan(1200);
  }
});
