import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { anchorAt, available, boxesOverlap, opensAsSheet, sheetSide, wayPosition, type ScreenBox, type Shape, COACH_STEPS, edgeAnchor, effective, fitInto, initialState, nearestEdge, optionalTextKeys, stageMinWidth, step, waysOf, wayKey, type Action, type AdventureState, type Hotspot } from '../src';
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
  it('effective: an action counts when it changes something at this moment', () => {
    const duct = played([{ a: 'use', hs: 'duct-door' }]);
    expect(effective(SC, duct, { a: 'use', hs: 'crawl' })).toBe(false);
    expect(effective(SC, duct, { a: 'use', hs: 'back' })).toBe(true);
    expect(effective(SC, duct, { a: 'use', hs: 'nowhere' })).toBe(false);
    // At the gap: crawling in works now (held or not); once the gap has turned away, it does not.
    const gap = played([{ a: 'use', hs: 'duct-door' }, { a: 'wait', beats: 2 }]);
    expect(effective(SC, gap, { a: 'use', hs: 'crawl' })).toBe(true);
    expect(effective(SC, step(SC, gap, { a: 'wait', beats: 1 }).state, { a: 'use', hs: 'crawl' })).toBe(false);
    // Busy hands do not matter: what would work once they are free counts as the room is now.
    const inside = step(SC, gap, { a: 'use', hs: 'crawl' }).state;
    expect(effective(SC, inside, { a: 'use', hs: 'crawl' })).toBe(true);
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

  it('the tips come in the order time, device, way', () => {
    expect(COACH_STEPS).toEqual(['flow', 'power', 'way']);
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

/** A scene box (1600 × 900 units) on a picture `width` CSS px wide, as a box relative to the picture. */
const onPicture = (width: number, x: number, y: number, w: number, h: number): ScreenBox => {
  const k = width / 1600;
  return { left: x * k, top: y * k, width: w * k, height: h * k };
};
/** Adventure B's time rooms (scene units): the marked objects and the places with a way on, as drawn. */
const ROOMS: Record<string, { marked: [number, number, number, number][]; ways: { x: number; y: number; w: number; h: number }[] }> = {
  duct: { marked: [[420, 160, 280, 520], [920, 180, 260, 480]], ways: [{ x: 1310, y: 190, w: 270, h: 460 }] },
  lab: { marked: [[1170, 90, 360, 340]], ways: [{ x: 160, y: 680, w: 340, h: 170 }, { x: 640, y: 360, w: 280, h: 300 }, { x: 1170, y: 450, w: 360, h: 400 }] },
  shear: { marked: [[420, 40, 260, 560], [880, 40, 600, 240], [1000, 320, 220, 220]], ways: [{ x: 720, y: 300, w: 220, h: 240 }] },
  'night-rig': { marked: [[100, 80, 280, 240], [500, 100, 520, 560], [1100, 180, 320, 300]], ways: [] }
};

describe('phone layout of time rooms (§ 9.8 T3, phone review): pure parts', () => {
  const pixel7 = 378;
  const pic = (width: number) => ({ width, height: (width * 9) / 16 });

  it('wayPosition: the duct\'s "Crawl through" never sits on the far fan; too wide a label fits nowhere there', () => {
    const k = pixel7 / 1600;
    const fans = ROOMS['duct']!.marked.map(([x, y, w, h]) => onPicture(pixel7, x, y, w, h));
    const crawl = ROOMS['duct']!.ways[0]!;
    // "Hindurchkriechen" on one line (≈ 125 px) does not fit between the far fan and the picture's edge.
    expect(wayPosition(crawl, k, { width: 125, height: 44 }, fans, pic(pixel7))).toBeNull();
    // Wrapped to 86 px it does: right of the far fan, clear of it by at least the gap, inside the picture.
    const at = wayPosition(crawl, k, { width: 86, height: 44 }, fans, pic(pixel7));
    expect(at).not.toBeNull();
    const button = { ...at!, width: 86, height: 44 };
    expect(fans.some((f) => boxesOverlap(button, f, 4))).toBe(false);
    expect(button.left + 86).toBeLessThanOrEqual(pixel7 - 4);
    // On a wide picture with nothing near, it stays centred on its place.
    const wide = 958;
    const free = wayPosition(crawl, wide / 1600, { width: 120, height: 44 }, [], pic(wide));
    expect(free!.left + 60).toBeCloseTo(((1310 + 135) * wide) / 1600, -1);
    expect(free!.top + 22).toBeCloseTo(((190 + 230) * wide) / 1600, -1);
  });

  it('wayPosition: prefers the part of its place furthest from marked objects, then the one nearest its middle', () => {
    const whole: Shape = { x: 0, y: 0, w: 1600, h: 900 };
    const left = { left: 0, top: 0, width: 200, height: 400 };
    const at = wayPosition(whole, 0.5, { width: 80, height: 44 }, [left], { width: 800, height: 450 });
    // The middle (400, 225) is clear of the obstacle by far more than the 24 px that count: it stays there.
    expect(at).toEqual({ left: 360, top: 203 });
    // An obstacle over the middle pushes it aside, at least 24 px clear where possible.
    const mid = { left: 300, top: 150, width: 200, height: 150 };
    const moved = wayPosition(whole, 0.5, { width: 80, height: 44 }, [mid], { width: 800, height: 450 })!;
    expect(boxesOverlap({ ...moved, width: 80, height: 44 }, mid, 24)).toBe(false);
    // A polygon place: only points inside it are tried (a triangle in the top-left corner).
    const tri: Shape = { points: [[0, 0], [800, 0], [0, 450]] };
    const t = wayPosition(tri, 0.5, { width: 40, height: 44 }, [], { width: 800, height: 450 })!;
    expect(t.left + t.top).toBeLessThan(400);
    // Larger than the picture, or nothing laid out: no position.
    expect(wayPosition(whole, 0.5, { width: 900, height: 44 }, [], { width: 800, height: 450 })).toBeNull();
    expect(wayPosition(whole, 0, { width: 80, height: 44 }, [], { width: 800, height: 450 })).toBeNull();
  });

  it('wayPosition: in every time room at phone widths, a placed way never touches a marked object and sits on its place', () => {
    for (const width of [326, 360, pixel7, 412]) {
      for (const [room, { marked, ways }] of Object.entries(ROOMS)) {
        const obstacles = marked.map(([x, y, w, h]) => onPicture(width, x, y, w, h));
        for (const shape of ways)
          for (const size of [{ width: 44, height: 44 }, { width: 86, height: 44 }, { width: 130, height: 44 }, { width: 70, height: 75 }]) {
            const at = wayPosition(shape, width / 1600, size, obstacles, pic(width));
            if (!at) continue;
            const b = { ...at, ...size };
            expect(obstacles.some((o) => boxesOverlap(b, o)), `${room} ${width}`).toBe(false);
            expect(boxesOverlap(b, onPicture(width, shape.x, shape.y, shape.w, shape.h))).toBe(true);
          }
      }
    }
  });

  it('wayPosition (property): a result is inside the picture, on its place and clear of every obstacle', () => {
    const rect = fc.record({ x: fc.integer({ min: 0, max: 1500 }), y: fc.integer({ min: 0, max: 800 }), w: fc.integer({ min: 20, max: 600 }), h: fc.integer({ min: 20, max: 600 }) });
    fc.assert(
      fc.property(rect, fc.array(rect, { maxLength: 4 }), fc.integer({ min: 300, max: 1000 }), fc.integer({ min: 44, max: 200 }), fc.integer({ min: 44, max: 90 }), (place, obs, width, w, h) => {
        const obstacles = obs.map((o) => onPicture(width, o.x, o.y, o.w, o.h));
        const at = wayPosition(place, width / 1600, { width: w, height: h }, obstacles, pic(width));
        if (!at) return;
        const b = { ...at, width: w, height: h };
        expect(b.left).toBeGreaterThanOrEqual(3.5);
        expect(b.top).toBeGreaterThanOrEqual(3.5);
        expect(b.left + w).toBeLessThanOrEqual(width - 3.5);
        expect(b.top + h).toBeLessThanOrEqual(pic(width).height - 3.5);
        expect(obstacles.some((o) => boxesOverlap(b, o, 3))).toBe(false);
        expect(boxesOverlap(b, onPicture(width, place.x, place.y, place.w, place.h))).toBe(true);
      })
    );
  });

  it('opensAsSheet: pictures under 560 px open a place\'s actions as a sheet; unmeasured ones keep the popover', () => {
    expect(opensAsSheet(0)).toBe(false);
    expect(opensAsSheet(326)).toBe(true);
    expect(opensAsSheet(pixel7)).toBe(true);
    expect(opensAsSheet(559)).toBe(true);
    expect(opensAsSheet(560)).toBe(false);
    expect(opensAsSheet(958)).toBe(false);
  });

  it('sheetSide: below unless the target and the sheet fit the viewport better with the sheet above', () => {
    const picture = { top: 300, bottom: 513 };
    expect(sheetSide({ top: 340, bottom: 460 }, picture, 180, 839)).toBe('below');
    // A short viewport (a phone held sideways): a place at the top of the picture stays in view with the sheet above.
    expect(sheetSide({ top: 300, bottom: 340 }, picture, 200, 300)).toBe('above');
    // A place low in the picture: below is the better of two that do not fit.
    expect(sheetSide({ top: 440, bottom: 500 }, picture, 200, 200)).toBe('below');
  });

  it('boxesOverlap: touching edges do not overlap; a gap widens the test', () => {
    const a = { left: 0, top: 0, width: 10, height: 10 };
    expect(boxesOverlap(a, { left: 10, top: 0, width: 10, height: 10 })).toBe(false);
    expect(boxesOverlap(a, { left: 9, top: 9, width: 10, height: 10 })).toBe(true);
    expect(boxesOverlap(a, { left: 13, top: 0, width: 10, height: 10 }, 4)).toBe(true);
    expect(boxesOverlap(a, { left: 15, top: 0, width: 10, height: 10 }, 4)).toBe(false);
  });
});
