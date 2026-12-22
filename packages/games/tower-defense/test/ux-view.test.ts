// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestContext } from '@wp/testing';
import game from '../src/index';
import { applyCommand, isPad, newGame, towerAt, type TdState } from '../src/rules';

/**
 * What the map shows around the build (UX review 2026-12-22): free pads framed, the reach of an
 * aimed tower or option as a circle (pointer and keyboard focus alike), the next wave's roads before
 * it starts. The canvas records its calls; the board is 448 px wide (64 px cells on the 7-wide maps).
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
function mount(state: TdState) {
  const ctx = createTestContext(game as never);
  const instance = game.create(ctx.context);
  const root = ctx.context.root;
  const el = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
  const frames = drawn(() => instance.restore(state));
  return { instance, root, el, frames };
}
const padsOf = (s: TdState): [number, number][] => {
  const out: [number, number][] = [];
  for (let y = 0; y < s.world.map.h; y++) for (let x = 0; x < s.world.map.w; x++) if (isPad(s, x, y) && !towerAt(s.world, x, y)) out.push([x, y]);
  return out;
};
// The road's dash (an array, recorded unrounded): 22 % and 12 % of the cell.
const ROUTE_DASH = `setLineDash(${64 * 0.22},${64 * 0.12})`;

describe('Tower Defense map: pads, reach, next roads (UX review 2026-12-22)', () => {
  it('frames every free pad, one fewer once a tower stands on one', () => {
    const s = newGame(5);
    const free = padsOf(s);
    const { frames, instance } = mount(s);
    expect(frames.filter((c) => c.startsWith('strokeRect(')).length).toBe(free.length);
    const [x, y] = free[0]!;
    const built = applyCommand(s, { t: 'place', kind: 'gun', x, y });
    expect(drawn(() => instance.restore(built)).filter((c) => c.startsWith('strokeRect(')).length).toBe(free.length - 1);
    instance.dispose();
  });

  it('shows the reach of the option pointed at or focused, of a tower under the pointer or focus; none once it is left', () => {
    const s0 = newGame(5);
    const [[x, y], [tx, ty]] = padsOf(s0) as [[number, number], [number, number]];
    const s = applyCommand(s0, { t: 'place', kind: 'gun', x: tx, y: ty });
    const { root, el, instance } = mount(s);
    const cell = (cx: number, cy: number) => el(`cell-${cx}-${cy}`);
    cell(x, y).click();
    // Artillery: range 5 with a dead zone of 2 (dashed).
    const focused = drawn(() => el('build-artillery').dispatchEvent(new FocusEvent('focus')));
    expect(focused).toContain(circle(x, y, 5));
    expect(focused).toContain(circle(x, y, 2));
    expect(drawn(() => el('build-artillery').dispatchEvent(new FocusEvent('blur')))).not.toContain(circle(x, y, 5));
    expect(drawn(() => el('build-laser').dispatchEvent(new Event('pointerenter')))).toContain(circle(x, y, 3));
    expect(drawn(() => el('build-laser').dispatchEvent(new Event('pointerleave'))).some((c) => c.startsWith(`arc(${(x + 0.5) * 64},${(y + 0.5) * 64},`))).toBe(false);
    // The tower: by keyboard focus and by pointer alike (Gun, range 3).
    expect(drawn(() => cell(tx, ty).dispatchEvent(new FocusEvent('focus')))).toContain(circle(tx, ty, 3));
    expect(drawn(() => cell(tx, ty).dispatchEvent(new FocusEvent('blur')))).not.toContain(circle(tx, ty, 3));
    expect(drawn(() => cell(tx, ty).dispatchEvent(new Event('pointerenter')))).toContain(circle(tx, ty, 3));
    // A selected tower keeps showing its reach after the pointer leaves.
    cell(tx, ty).click();
    expect(drawn(() => cell(tx, ty).dispatchEvent(new Event('pointerleave')))).toContain(circle(tx, ty, 3));
    expect(root.querySelector('[data-testid="build-gun"]')).toBeNull();
    instance.dispose();
  });

  it('draws the next wave’s roads before it starts, not while it runs', () => {
    const s = newGame(5);
    const { frames, el, instance } = mount(s);
    expect(frames).toContain(ROUTE_DASH);
    expect(drawn(() => el('start').click())).not.toContain(ROUTE_DASH);
    instance.dispose();
  });
});
