/** The line between two posts: a bird sits on it, a flag hangs from it. Places run in the reading direction. */
import type { Translator } from '@wp/game-core';
import { h } from '@wp/ui';

export type Ends = readonly [string, string];

const AT_END = 4;
const NEAR = 25;
const LEAN = 43;
/** A place without a number: "near “hot”". */
export function placeInWords(t: Translator, ends: Ends, place: number): string {
  const d = Math.min(place, 100 - place);
  if (d > LEAN) return t('place.middle');
  return t(d <= AT_END ? 'place.at' : d <= NEAR ? 'place.near' : 'place.lean', { end: ends[place < 50 ? 0 : 1] });
}

const NS = 'http://www.w3.org/2000/svg';
type Shape = readonly [string, Readonly<Record<string, string>>];
function picture(viewBox: string, shapes: readonly Shape[], attrs: Readonly<Record<string, string>> = {}): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  for (const [k, v] of Object.entries({ viewBox, 'aria-hidden': 'true', focusable: 'false', ...attrs })) svg.setAttribute(k, v);
  for (const [tag, a] of shapes) {
    const s = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(a)) s.setAttribute(k, v);
    svg.append(s);
  }
  return svg;
}
/** Hangs through in the middle: the curve is `4·x·(1−x)` of the slack, so a place on it is found without measuring. */
const rope = () => picture('0 0 100 100', [['path', { d: 'M0 0Q50 200 100 0', class: 'sw-rope__path', 'vector-effect': 'non-scaling-stroke' }]], { preserveAspectRatio: 'none', class: 'sw-rope' });
const bird = () => picture('0 0 64 60', [
  ['path', { d: 'M27 47v12M37 47v12', class: 'sw-legs' }],
  ['path', { d: 'M13 34 1 23l4 17z', class: 'sw-body' }],
  ['path', { d: 'M8 34c0-12 10-17 20-17 2-9 8-14 15-14 8 0 13 6 13 13 0 20-10 33-26 33C17 49 8 43 8 34z', class: 'sw-body' }],
  ['path', { d: 'M55 12l8 4-8 4z', class: 'sw-beak' }],
  ['path', { d: 'M17 32c6 8 17 8 22-2', class: 'sw-wing' }],
  ['circle', { cx: '46', cy: '13', r: '2.6', class: 'sw-eye' }]
]);
const flag = () => picture('0 0 64 76', [
  ['path', { d: 'M5 8h54v52q-7 9-13.5 0t-13.5 0t-13.5 0t-13.5 0z', class: 'sw-cloth' }],
  ['path', { d: 'M13 0h6v17h-6zM45 0h6v17h-6z', class: 'sw-peg' }],
  ['path', { d: 'M24 29l-9 9 9 9M40 29l9 9-9 9', class: 'sw-grip' }]
]);

export interface Line {
  readonly el: HTMLElement;
  bird(place: number): void;
  /** With `use` the flag can be moved: by finger, mouse, keys and assistive technology. */
  flag(place: number, use?: { readonly label: string; readonly say: (place: number) => string; readonly move: (place: number) => void }): void;
}
export function createLine(ends: Ends): Line {
  const stage = h('div', { class: 'sw-stage' }, h('span', { class: 'sw-post' }), h('span', { class: 'sw-post sw-post--end' }), rope());
  const put = (el: HTMLElement, place: number) => {
    el.style.setProperty('--at', String(place / 100));
    el.style.setProperty('--slack', String(Math.round(place * (100 - place) * 4) / 10000));
  };
  const el = h('div', { class: 'sw-line' }, stage, h('div', { class: 'sw-ends' }, h('span', { 'data-testid': 'end-a' }, ends[0]), h('span', { 'data-testid': 'end-b' }, ends[1])));
  return {
    el,
    bird(place) {
      const spot = h('span', { class: 'sw-on sw-bird', 'data-testid': 'bird' }, bird());
      put(spot, place);
      stage.append(spot);
    },
    flag(place, use) {
      const spot = h('span', { class: 'sw-on sw-flag', 'data-testid': 'flag' }, flag());
      put(spot, place);
      if (use) {
        // A real slider under the drawn flag: keys, reading direction and screen readers come with it.
        const range = h('input', { type: 'range', class: 'sw-range', min: 0, max: 100, step: 1, value: place, 'aria-label': use.label, 'aria-valuetext': use.say(place), 'data-testid': 'flag-range' });
        range.addEventListener('input', () => {
          const to = Number(range.value);
          put(spot, to);
          range.setAttribute('aria-valuetext', use.say(to));
          use.move(to);
        });
        stage.append(range);
      }
      stage.append(spot);
    }
  };
}
