import { describe, expect, it } from 'vitest';
import { AUTO_SPAN, createAutoQuality, SLOW_FRAME } from '../src/quality';

function run(on: boolean, level: number) {
  const used: string[] = [];
  const auto = createAutoQuality(['light', 'least'], (q) => used.push(q));
  auto.reset(on, level);
  const draw = (dt: number, seconds: number) => {
    for (let i = 0; i < Math.round(seconds / dt); i++) auto.frame(dt);
  };
  return { auto, used, draw };
}
const [FAST, SLOW] = [1 / 60, 1 / 20];

describe('automatic graphics', () => {
  it('takes one step after each span of slow frames, and none beyond the last', () => {
    const { used, draw } = run(true, -1);
    draw(SLOW, AUTO_SPAN - 0.1);
    expect(used).toEqual([]);
    draw(SLOW, 0.15);
    expect(used).toEqual(['light']);
    draw(SLOW, AUTO_SPAN + 0.1);
    expect(used).toEqual(['light', 'least']);
    draw(SLOW, 10);
    expect(used).toEqual(['light', 'least']);
  });
  it('is settled for good by one span that is fast enough, until it starts over', () => {
    const { auto, used, draw } = run(true, -1);
    draw(FAST, AUTO_SPAN + 0.1);
    draw(SLOW, 10);
    expect(used).toEqual([]);
    auto.reset(true, -1);
    draw(SLOW, AUTO_SPAN + 0.1);
    expect(used).toEqual(['light']);
  });
  it('goes on from the step a device already has', () => {
    const { used, draw } = run(true, 0);
    draw(SLOW, 10);
    expect(used).toEqual(['least']);
  });
  it('never changes what a player has chosen, nor before it was started', () => {
    const { used, draw } = run(false, -1);
    draw(SLOW, 10);
    expect(used).toEqual([]);
    createAutoQuality(['light'], (q) => used.push(q)).frame(10);
    expect(used).toEqual([]);
  });
  it('judges the mean of a span, ignores frames without time and forgets half a span when it starts over', () => {
    const { auto, used, draw } = run(true, -1);
    for (let i = 0; i < 1000; i++) auto.frame(0);
    draw(SLOW, 1);
    auto.reset(true, -1);
    draw(FAST, 1);
    draw(SLOW, 0.4);
    expect(used).toEqual([]);
    draw(FAST, 0.2);
    // 60 + 8 + 6 frames in 1.5 s are quicker than 45 a second: settled.
    draw(SLOW, 10);
    expect(used).toEqual([]);
    expect(SLOW_FRAME).toBeCloseTo(0.0222, 4);
  });
});
