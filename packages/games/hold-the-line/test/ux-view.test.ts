// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestContext } from '@wp/testing';
import game from '../src/index';
import { CROSSING, ownPad } from '../src/maps';
import { applyPlan, newGame, type HoldState } from '../src/rules';

/**
 * What the map shows around the build (UX review 2026-12-22): the player's free pads framed, the
 * reach of an aimed tower (either side's) or option as a circle, by pointer and keyboard focus alike.
 * The canvas records its calls; the board is 448 px wide (64 px cells on the 7-wide maps).
 */
const calls: string[] = [];
const recorder = new Proxy({} as Record<string, unknown>, {
  get: (_t, key: string) => (...args: unknown[]) => {
    calls.push(`${key}(${args.map((a) => (typeof a === 'number' ? Math.round(a * 10) / 10 : String(a))).join(',')})`);
    return key.startsWith('create') ? { addColorStop: () => undefined } : key === 'getImageData' ? { data: new Uint8ClampedArray(4) } : undefined;
  },
  set: (_t, key: string, value: unknown) => {
    calls.push(`${key}=${String(value)}`);
    return true;
  }
});
beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => recorder as never);
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get(this: HTMLElement) {
      return this.classList.contains('td-board') ? 448 : 0;
    }
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
});

const TAU = Math.round(Math.PI * 20) / 10;
const circle = (x: number, y: number, r: number) => `arc(${(x + 0.5) * 64},${(y + 0.5) * 64},${r * 64},0,${TAU})`;
/** The calls of the next drawing caused by `act`. */
function drawn(act: () => void): string[] {
  calls.length = 0;
  act();
  return [...calls];
}
function mount(state: HoldState) {
  const ctx = createTestContext(game as never);
  const instance = game.create(ctx.context);
  const root = ctx.context.root;
  const el = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
  const frames = drawn(() => instance.restore(state));
  return { instance, root, el, frames };
}
const has = (s: HoldState, x: number, y: number) => s.world.entities.some((e) => e.x === x && e.y === y);
const padsOf = (s: HoldState, side: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let y = 0; y < CROSSING.h; y++) for (let x = 0; x < CROSSING.w; x++) if (ownPad(CROSSING, side, x, y) && !has(s, x, y)) out.push([x, y]);
  return out;
};

describe('Hold the Line map: pads and reach (UX review 2026-12-22)', () => {
  it('frames the player’s free pads only, one fewer once something stands on one', () => {
    const s = newGame(1, 'normal', CROSSING.id);
    const free = padsOf(s, 0);
    expect(padsOf(s, 1).length).toBeGreaterThan(0);
    const { frames, instance } = mount(s);
    expect(frames.filter((c) => c.startsWith('strokeRect(')).length).toBe(free.length);
    const [x, y] = free[0]!;
    const built = applyPlan(s, 0, { t: 'place', kind: 'gun', x, y });
    expect(drawn(() => instance.restore(built)).filter((c) => c.startsWith('strokeRect(')).length).toBe(free.length - 1);
    instance.dispose();
  });

  it('shows the reach of the option focused or pointed at, and of a tower under the focus or pointer, the other side’s too', () => {
    const s0 = newGame(1, 'normal', CROSSING.id);
    const [[x, y], [tx, ty]] = padsOf(s0, 0) as [[number, number], [number, number]];
    const [fx, fy] = padsOf(s0, 1)[0]!;
    const s = applyPlan(applyPlan(s0, 0, { t: 'place', kind: 'gun', x: tx, y: ty }), 1, { t: 'place', kind: 'artillery', x: fx, y: fy });
    const { el, instance } = mount(s);
    const cell = (cx: number, cy: number) => el(`cell-${cx}-${cy}`);
    cell(x, y).click();
    const focused = drawn(() => el('build-artillery').dispatchEvent(new FocusEvent('focus')));
    expect(focused).toContain(circle(x, y, 5));
    expect(focused).toContain(circle(x, y, 2));
    expect(drawn(() => el('build-artillery').dispatchEvent(new FocusEvent('blur')))).not.toContain(circle(x, y, 5));
    expect(drawn(() => el('build-gun').dispatchEvent(new Event('pointerenter')))).toContain(circle(x, y, 3));
    el('build-gun').dispatchEvent(new Event('pointerleave'));
    // Production buildings reach nothing: no circle.
    expect(drawn(() => el('build-extractor').dispatchEvent(new Event('pointerenter'))).some((c) => c.startsWith(`arc(${(x + 0.5) * 64},${(y + 0.5) * 64},`))).toBe(false);
    expect(drawn(() => cell(tx, ty).dispatchEvent(new FocusEvent('focus')))).toContain(circle(tx, ty, 3));
    expect(drawn(() => cell(fx, fy).dispatchEvent(new Event('pointerenter')))).toContain(circle(fx, fy, 5));
    expect(drawn(() => cell(fx, fy).dispatchEvent(new Event('pointerleave')))).not.toContain(circle(fx, fy, 5));
    instance.dispose();
  });
});
