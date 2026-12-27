// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { planePicture, placePicture } from '../src/preview';
import { PLANE_IDS, planeOf } from '../src/planes';
import { PLACE_IDS, placeOf } from '../src/rules';

const fine = (svg: SVGSVGElement): void => {
  expect(svg.outerHTML).not.toMatch(/NaN|Infinity|undefined|href/);
  expect(svg.getAttribute('aria-hidden')).toBe('true');
  expect(svg.childElementCount).toBeGreaterThan(3);
  expect(svg.childElementCount).toBeLessThan(2000);
};
it.each(PLACE_IDS)('draws %s from finite numbers, without files', (id) => fine(placePicture(placeOf(id))));
it('draws every aircraft from finite numbers, without files', () => PLANE_IDS.forEach((id) => fine(planePicture(planeOf(id)))));
