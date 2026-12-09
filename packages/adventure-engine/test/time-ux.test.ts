import { describe, expect, it } from 'vitest';
import { anchorAt, available, COACH_STEPS, edgeAnchor, effective, fitInto, initialState, nearestEdge, optionalTextKeys, stageMinWidth, step, waysOf, wayKey, type Action, type AdventureState, type Hotspot } from '../src';
import { STATION } from './station';
import { checkAdventure } from '../src/check';
import { fixtureTexts } from './game';
import { SC } from './station';

const played = (actions: readonly Action[]): AdventureState => actions.reduce((s, a) => step(SC, s, a).state, initialState(SC, 1));
const spots = (s: AdventureState): Hotspot[] => {
  const acts = available(SC, s);
  return (SC.scenes.get(s.scene)?.hotspots ?? []).filter((hs) => acts.some((a) => 'hs' in a && a.hs === hs.id));
};
const ways = (s: AdventureState) => waysOf(SC, s, spots(s), available(SC, s)).map((w) => [w.hs.id, w.action.a, w.open, w.exit]);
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
      ['crawl', 'use', false, false],
      ['back', 'use', true, true]
    ]);
    const lab = played([{ a: 'use', hs: 'lab-door' }]);
    expect(ways(lab)).toEqual([
      ['plate', 'use', true, false],
      ['sample', 'take', false, false],
      ['gate', 'use', false, false],
      ['back', 'use', true, true]
    ]);
    expect(ways(played([{ a: 'use', hs: 'lab-door' }, { a: 'use', hs: 'plate' }]))[1]).toEqual(['sample', 'take', true, false]);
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

  it('fitInto: moves a popover fully inside its picture on both axes, or says it is inside already', () => {
    const box = { left: 100, top: 50, width: 400, height: 300 };
    expect(fitInto({ left: 120, top: 60, width: 200, height: 100 }, box)).toBeNull();
    expect(fitInto({ left: 40, top: 60, width: 200, height: 100 }, box)).toEqual({ left: 0, top: 10 });
    expect(fitInto({ left: 380, top: 300, width: 200, height: 100 }, box)).toEqual({ left: 200, top: 200 });
    expect(fitInto({ left: 120, top: 20, width: 200, height: 100 }, box)).toEqual({ left: 20, top: 0 });
    // Wider or taller than the picture: its start edge at the picture's start.
    expect(fitInto({ left: 60, top: 60, width: 500, height: 100 }, box)).toEqual({ left: 0, top: 10 });
    // Within half a pixel counts as inside; nothing laid out: nothing to do.
    expect(fitInto({ left: 99.7, top: 50, width: 400, height: 300 }, box)).toBeNull();
    expect(fitInto({ left: 0, top: 0, width: 0, height: 0 }, box)).toBeNull();
    expect(fitInto({ left: 0, top: 0, width: 10, height: 10 }, { left: 0, top: 0, width: 0, height: 0 })).toBeNull();
  });

  it('nearestEdge and edgeAnchor: an exit sits at the picture edge nearest its place, at its height or across its width', () => {
    expect(nearestEdge({ x: 20, y: 250, w: 190, h: 340 })).toBe('left');
    expect(nearestEdge({ x: 1400, y: 300, w: 180, h: 300 })).toBe('right');
    expect(nearestEdge({ x: 700, y: 10, w: 200, h: 100 })).toBe('top');
    expect(nearestEdge({ x: 700, y: 780, w: 200, h: 100 })).toBe('bottom');
    expect(edgeAnchor({ x: 20, y: 250, w: 190, h: 340 }, 'left')).toEqual({ top: '46.67%', left: '0.375rem', '--wp-adv-tx': '0%' });
    expect(edgeAnchor({ x: 1400, y: 300, w: 180, h: 300 }, 'right')).toEqual({ top: '50%', right: '0.375rem', '--wp-adv-tx': '0%' });
    expect(edgeAnchor({ x: 700, y: 780, w: 200, h: 100 }, 'bottom')).toEqual({ left: '50%', bottom: '0.375rem', '--wp-adv-tx': '-50%' });
    expect(edgeAnchor({ x: 700, y: 10, w: 200, h: 100 }, 'top')).toEqual({ left: '50%', top: '0.375rem', '--wp-adv-tx': '-50%' });
  });

  it('way labels are optional keys per verb, only for places in time-room scenes', () => {
    expect(wayKey('duct', 'crawl', 'use')).toBe('hs.duct.crawl.way.use');
    const keys = optionalTextKeys(STATION);
    expect(keys).toContain('hs.duct.crawl.way.use');
    expect(keys).toContain('hs.lab.sample.way.take');
    expect(keys).not.toContain('hs.lab.sample.way.use');
    expect(keys.some((k) => k.startsWith('hs.hall.'))).toBe(false);
    expect(keys.some((k) => k.startsWith('hs.duct.fan.'))).toBe(false);
  });

  it('the tips come in the order device, beat, way', () => {
    expect(COACH_STEPS).toEqual(['power', 'beat', 'way']);
  });
});

describe('checker: optional way labels', () => {
  const textErrors = (texts: Record<string, Record<string, string>>) => checkAdventure(STATION, { texts }).errors.filter((e) => /^(en|de): /.test(e));
  const both = (): { en: Record<string, string>; de: Record<string, string> } => ({ en: { ...fixtureTexts('en', STATION) }, de: { ...fixtureTexts('de', STATION) } });

  it('are used texts; once the reference has one, every locale needs it (with the same placeholders)', () => {
    expect(textErrors(both())).toEqual([]);
    const missing = both();
    delete missing.de['hs.duct.crawl.way.use'];
    expect(textErrors(missing)).toEqual(['de: missing text "hs.duct.crawl.way.use"']);
    const empty = both();
    empty.de['hs.duct.crawl.way.use'] = ' ';
    expect(textErrors(empty)).toEqual(['de: missing text "hs.duct.crawl.way.use"']);
    const placeholder = both();
    placeholder.en['hs.duct.crawl.way.use'] = 'Crawl {n}';
    expect(textErrors(placeholder)).toEqual(['de: placeholders of "hs.duct.crawl.way.use" differ from the reference']);
  });

  it('a label the reference lacks is reported in every locale that has it; one for a place without the verb is unused', () => {
    const t = both();
    delete t.en['hs.duct.crawl.way.use'];
    expect(textErrors(t)).toEqual(['de: has a way label the reference lacks: "hs.duct.crawl.way.use"']);
    delete t.de['hs.duct.crawl.way.use'];
    expect(textErrors(t)).toEqual([]);
    t.de['hs.duct.fan.way.use'] = 'Halten';
    expect(textErrors(t)).toEqual(['de: unused text "hs.duct.fan.way.use"']);
  });
});
