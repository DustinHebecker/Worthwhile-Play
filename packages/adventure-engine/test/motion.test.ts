// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { SVG_NS } from '../src/view/art';
import { align, createMotion, difference } from '../src/view/motion';

/** A picture from markup (one root group). */
function pic(inner: string): SVGElement {
  const host = document.createElementNS(SVG_NS, 'g');
  host.innerHTML = `<g>${inner}</g>`;
  return host.firstElementChild as SVGElement;
}
const at = (root: Element, sel: string, attr: string): string | null => root.querySelector(sel)?.getAttribute(attr) ?? null;

describe('difference: the way from one attribute to another', () => {
  it('blends numbers in the same frame of words, and colours by their parts', () => {
    expect(difference('d', 'M0 0 L10 -4.5', 'M5 1 L10 5.5')).toEqual([5, 1, 0, 10]);
    expect(difference('fill', '#000', '#ff0010')).toEqual([255, 0, 16]);
    expect(difference('x', '3', '3')).toEqual([0]);
  });
  it('refuses another structure, words without numbers and the switches of an arc', () => {
    expect(difference('d', 'M0 0 L1 1', 'M0 0 Q1 1 2 2')).toBeNull();
    expect(difference('fill', 'none', 'red')).toBeNull();
    expect(difference('fill', '#fff', 'url(#a)')).toBeNull();
    expect(difference('d', 'M0 0 A5 5 0 0 1 9 9', 'M0 0 A5 5 0 1 1 9 9')).toBeNull();
    expect(difference('d', 'M0 0 A5 5 0 0 1 9 9', 'M0 0 A5 5 0 0 1 3 9')).toEqual([0, 0, 0, 0, 0, 0, 0, -6, 0]);
  });
  it('turns the short way round, and forwards for half a turn', () => {
    expect(difference('transform', 'rotate(270 5 5)', 'rotate(0 5 5)')).toEqual([90, 0, 0]);
    expect(difference('transform', 'rotate(10 5 5)', 'rotate(350 5 5)')).toEqual([-20, 0, 0]);
    expect(difference('transform', 'rotate(0 5 5)', 'rotate(180 5 5)')).toEqual([180, 0, 0]);
    expect(difference('transform', 'translate(0 0)', 'translate(300 0)')).toEqual([300, 0]);
  });
});

describe('align: the same part in two pictures', () => {
  it('pairs like for like, and keeps the others together when something comes or goes', () => {
    const a = pic('<rect class="a"/><circle class="b"/>');
    const b = pic('<rect class="a"/><path class="new" d="M0 0"/><circle class="b"/>');
    const there = align(a, b);
    expect(there.pairs.slice(1).map(([x, y]) => [x.getAttribute('class'), y.getAttribute('class')])).toEqual([['a', 'a'], ['b', 'b']]);
    expect(there.added.map((x) => [x.el.getAttribute('class'), x.parent === a, x.before?.getAttribute('class')])).toEqual([['new', true, 'b']]);
    expect(there.removed).toEqual([]);
    expect(align(b, a).removed.map((x) => x.getAttribute('class'))).toEqual(['new']);
  });
});

describe('createMotion: a picture on its way', () => {
  it('stands between two pictures as far as the weight says', () => {
    const m = createMotion();
    let w = 0;
    m.show(pic('<rect x="0" fill="#000000"/>'), [{ picture: pic('<rect x="10" fill="#640000"/>'), weight: () => w }], 0);
    m.frame(0.016);
    expect(at(m.root, 'rect', 'x')).toBe('0');
    w = 0.5;
    m.frame(0.016);
    expect([at(m.root, 'rect', 'x'), at(m.root, 'rect', 'fill')]).toEqual(['5', 'rgb(50,0,0)']);
  });

  it('lets what only the other picture has fade in, and what it lacks fade out', () => {
    const m = createMotion();
    let w = 0;
    m.show(pic('<circle class="old" r="3"/>'), [{ picture: pic('<path class="new" d="M0 0 L3 3" opacity="0.8"/><path class="too" d="M1 1"/>'), weight: () => w }], 0);
    expect(at(m.root, '.new', 'opacity')).toBe('0');
    w = 0.5;
    m.frame(0.016);
    expect([at(m.root, '.old', 'opacity'), at(m.root, '.new', 'opacity'), at(m.root, '.too', 'opacity')]).toEqual(['0.5', '0.4', '0.5']);
  });

  it('glides from where the last picture is on the screen, never jumps, and comes to rest', () => {
    const m = createMotion();
    m.show(pic('<rect x="0"/>'), [], 0);
    m.show(pic('<rect x="100"/>'), [], 0.3);
    expect(at(m.root, 'rect', 'x')).toBe('0');
    let before = 0;
    let frames = 0;
    while (m.frame(1 / 60) && frames++ < 600) {
      const x = Number(at(m.root, 'rect', 'x'));
      expect(x).toBeGreaterThanOrEqual(before);
      expect(x - before).toBeLessThan(25);
      before = x;
    }
    expect(frames).toBeLessThan(600);
    expect(at(m.root, 'rect', 'x')).toBe('100');
    expect(m.frame(1 / 60)).toBe(false);
  });

  it('keeps names, links and test ids of the current picture', () => {
    const m = createMotion();
    m.show(pic('<use href="#a1" id="p1" data-state="s1"/>'), [{ picture: pic('<use href="#a2" id="p2" data-state="s2"/>'), weight: () => 1 }], 0);
    m.frame(0.016);
    expect([at(m.root, 'use', 'href'), at(m.root, 'use', 'id'), at(m.root, 'use', 'data-state')]).toEqual(['#a1', 'p1', 's1']);
  });
});
