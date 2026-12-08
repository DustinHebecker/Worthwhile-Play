import { describe, expect, it } from 'vitest';
import { anchorAt, available, COACH_STEPS, effective, initialState, stageMinWidth, step, waysOf, type Action, type AdventureState, type Hotspot } from '../src';
import { SC } from './station';

const played = (actions: readonly Action[]): AdventureState => actions.reduce((s, a) => step(SC, s, a).state, initialState(SC, 1));
const spots = (s: AdventureState): Hotspot[] => {
  const acts = available(SC, s);
  return (SC.scenes.get(s.scene)?.hotspots ?? []).filter((hs) => acts.some((a) => 'hs' in a && a.hs === hs.id));
};
const ways = (s: AdventureState) => waysOf(SC, s, spots(s), available(SC, s)).map((w) => [w.hs.id, w.action.a, w.open]);
const box = (x: number, y: number, w: number, h: number): Hotspot => ({ id: 'x', shape: { x, y, w, h } });

describe('time-room UX (§ 9.8 T3): pure parts', () => {
  it('effective: an action counts only when it leaves more behind than a beat of waiting would', () => {
    const duct = played([{ a: 'use', hs: 'duct-door' }]);
    expect(effective(SC, duct, { a: 'use', hs: 'crawl' })).toBe(false);
    expect(effective(SC, duct, { a: 'use', hs: 'back' })).toBe(true);
    expect(effective(SC, duct, { a: 'use', hs: 'nowhere' })).toBe(false);
    // At the gap but not held: crawling in is undone by the turning fan — the same as waiting.
    const gap = played([{ a: 'use', hs: 'duct-door' }, { a: 'wait', beats: 2 }]);
    expect(effective(SC, gap, { a: 'use', hs: 'crawl' })).toBe(false);
    const held = played([{ a: 'use', hs: 'duct-door' }, { a: 'wait', beats: 2 }, { a: 'power', power: 'hold', obj: 'fan' }]);
    expect(effective(SC, held, { a: 'use', hs: 'crawl' })).toBe(true);
    // Outside a room (waiting is refused) the action is compared with the state as it is.
    expect(effective(SC, initialState(SC, 1), { a: 'use', hs: 'duct-door' })).toBe(true);
  });

  it('waysOf: places with use or take, no device targets, the action that works now; nothing outside a room', () => {
    expect(ways(initialState(SC, 1))).toEqual([]);
    expect(ways(played([{ a: 'use', hs: 'duct-door' }]))).toEqual([
      ['crawl', 'use', false],
      ['back', 'use', true]
    ]);
    const lab = played([{ a: 'use', hs: 'lab-door' }]);
    expect(ways(lab)).toEqual([
      ['plate', 'use', true],
      ['sample', 'take', false],
      ['gate', 'use', false],
      ['back', 'use', true]
    ]);
    expect(ways(played([{ a: 'use', hs: 'lab-door' }, { a: 'use', hs: 'plate' }]))[1]).toEqual(['sample', 'take', true]);
  });

  it('anchorAt: centred on the place, or aligned with its outer edge near the picture sides', () => {
    expect(anchorAt({ x: 700, y: 100, w: 200, h: 400 }, 'top')).toEqual({ top: '11.11%', left: '50%', '--wp-adv-tx': '-50%' });
    expect(anchorAt({ x: 700, y: 100, w: 200, h: 400 }, 'middle')).toEqual({ top: '33.33%', left: '50%', '--wp-adv-tx': '-50%' });
    expect(anchorAt({ x: 20, y: 0, w: 190, h: 90 }, 'middle')).toEqual({ top: '5%', left: '1.25%', '--wp-adv-tx': '0%' });
    expect(anchorAt({ x: 1310, y: 0, w: 270, h: 90 }, 'top')).toEqual({ top: '0%', right: '1.25%', '--wp-adv-tx': '0%' });
    // The edges of the bands: 0.2 and 0.8 of the width are still centred.
    expect(anchorAt({ points: [[300, 0], [340, 0], [320, 90]] }, 'top')['--wp-adv-tx']).toBe('-50%');
    expect(anchorAt({ x: 1260, y: 0, w: 40, h: 90 }, 'top')['--wp-adv-tx']).toBe('-50%');
    expect(anchorAt({ x: 290, y: 0, w: 20, h: 90 }, 'top')['--wp-adv-tx']).toBe('0%');
    expect(anchorAt({ x: 1290, y: 0, w: 20, h: 90 }, 'top')['--wp-adv-tx']).toBe('0%');
  });

  it('stageMinWidth: the picture needs only the width that keeps its smallest place a 44 px target, at most 640', () => {
    expect(stageMinWidth([])).toBe(0);
    expect(stageMinWidth([box(0, 0, 400, 400)])).toBe(176);
    expect(stageMinWidth([box(0, 0, 400, 400), box(0, 0, 400, 170)])).toBe(415);
    expect(stageMinWidth([box(0, 0, 110, 400)])).toBe(640);
    expect(stageMinWidth([box(0, 0, 50, 50)])).toBe(640);
    expect(stageMinWidth([box(0, 0, 0, 50)])).toBe(640);
  });

  it('the tips come in the order device, beat, way', () => {
    expect(COACH_STEPS).toEqual(['power', 'beat', 'way']);
  });
});
