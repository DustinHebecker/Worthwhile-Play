import { describe, expect, it } from 'vitest';
import { ahead, choose, computerTurns, PLANS, walk, WITS } from '../src/ai';
import { begin, bendPerStep, FINE, HZ, newState, PACE, run, SKILLS, step, trailsOf } from '../src/rules';
import { CHOICE, setUp, speeds } from './table';

const STRAIGHT = PLANS[0]!;
const far = { x: 90, y: 130, h: 90, alive: false } as const;

describe('looking ahead', () => {
  it('ahead is where step will take the thread', () => {
    for (const speed of speeds)
      for (const turn of [0, 100, -100, 40]) {
        const { s, trails } = setUp([{ x: 40, y: 60, h: 30 }, far], { speed });
        const to = ahead(s, s.lines[0]!, turn, 25);
        for (let i = 0; i < 25; i++) step(s, trails, [turn]);
        expect(Math.hypot(to.x - s.lines[0]!.x, to.y - s.lines[0]!.y)).toBeLessThan(0.15 * FINE);
        expect(Math.abs(to.h - s.lines[0]!.h - (s.lines[0]!.h > 30000 ? -36000 : 0))).toBeLessThan(20);
      }
  });
  it('walk measures the free way to a trail, to the edge and as far as it sees', () => {
    const { s, trails } = setUp([{ x: 20, y: 70 }, { ...far, old: [[[60, 40], [60, 100]]] }]);
    const from = s.lines[0]!;
    const free = walk(s, trails, 0, from, STRAIGHT, 0, 80, 0.4).way;
    // 40 less two radii and the care, in strides.
    expect(free).toBeGreaterThan(40 - 1.7 - 0.4 - 1.3);
    expect(free).toBeLessThanOrEqual(40 - 1.7 - 0.4);
    expect(walk(s, trails, 0, from, STRAIGHT, 0, 24, 0.4).way).toBeCloseTo(24, 5);
    const back = walk(s, trails, 0, { ...from, h: 18000 }, STRAIGHT, 0, 80, 0.4);
    expect(back.way).toBeGreaterThan(20 - 0.85 - 0.4 - 1.3);
    expect(back.way).toBeLessThanOrEqual(20 - 0.85 - 0.4);
    expect(back.end.x).toBeCloseTo((20 - back.way) * FINE, 0);
  });
  it('walk bends as far as planned, then goes straight', () => {
    const { s, trails } = setUp([{ x: 40, y: 60 }, far]);
    const right = walk(s, trails, 0, s.lines[0]!, { turn: 100, angle: 90 }, 0, 30, 0.4);
    expect(right.end.h).toBe(9000);
    // A quarter of a circle with radius 7 is 11 long: the other 19 go down.
    expect(Math.abs(right.end.x / FINE - 47)).toBeLessThan(1);
    expect(right.end.y / FINE).toBeGreaterThan(84);
    expect(walk(s, trails, 0, s.lines[0]!, { turn: -100, angle: 90 }, 0, 30, 0.4).end.h).toBe(-9000);
  });
  it('sees its own old trail, but not what it has only just laid', () => {
    const { s, trails } = setUp([{ x: 20, y: 70, old: [[[60, 40], [60, 100]]] }, far]);
    const way = walk(s, trails, 0, s.lines[0]!, STRAIGHT, 0, 80, 0.4).way;
    expect(way).toBeGreaterThan(40 - 1.7 - 0.4 - 1.3);
    expect(way).toBeLessThanOrEqual(40 - 1.7 - 0.4);
    for (let i = 0; i < 30; i++) step(s, trails, [0]);
    expect(walk(s, trails, 0, s.lines[0]!, STRAIGHT, 0, 20, 0.4).way).toBeGreaterThan(18);
    // A whole circle ends at the own trail that was laid at its beginning.
    const round = walk(s, trails, 0, s.lines[0]!, { turn: 100, angle: 360 }, 0, 60, 0.4).way;
    expect(round).toBeGreaterThan(30);
    expect(round).toBeLessThan(44);
  });
  it('sees all four edges', () => {
    const { s, trails } = setUp([{ x: 50, y: 70 }, { ...far, x: 5, y: 5 }]);
    for (const [h, room] of [[0, 50], [9000, 70], [18000, 50], [27000, 70]] as const) {
      const { way } = walk(s, trails, 0, { ...s.lines[0]!, h }, STRAIGHT, 0, 90, 0.4);
      expect(way, `towards ${h}`).toBeLessThanOrEqual(room - 0.85 - 0.4);
      expect(way, `towards ${h}`).toBeGreaterThan(room - 0.85 - 0.4 - 1.3);
    }
  });
  it('takes others to go straight on', () => {
    // The other crosses the way ahead just when we get there.
    const { s, trails } = setUp([{ x: 20, y: 70 }, { x: 50, y: 40, h: 90 }]);
    const way = walk(s, trails, 0, s.lines[0]!, STRAIGHT, 0, 60, 0.4).way;
    expect(way).toBeGreaterThan(25);
    expect(way).toBeLessThan(30);
    s.lines[1]!.alive = false;
    expect(walk(s, trails, 0, s.lines[0]!, STRAIGHT, 0, 60, 0.4).way).toBeGreaterThan(58);
  });
});

describe('deciding', () => {
  const decide = (puts: Parameters<typeof setUp>[0]) => {
    const { s, trails } = setUp(puts);
    return choose(s, trails, 0, s.lines[0]!, 0, WITS.keen, () => 0);
  };
  it('goes straight on while the cloth is free', () => {
    expect(decide([{ x: 50, y: 20, h: 90 }, far])).toEqual(STRAIGHT);
  });
  it('turns away from a trail to the side that is open', () => {
    const wall = (from: number, to: number) => ({ ...far, old: [[[from, 80], [to, 80]]] }) as const;
    expect(decide([{ x: 50, y: 68, h: 90 }, wall(48, 98)]).turn).toBeGreaterThan(0);
    expect(decide([{ x: 50, y: 68, h: 90 }, wall(2, 52)]).turn).toBeLessThan(0);
  });
  it('finds the gap in a closed corner', () => {
    // A bag that is open only straight ahead.
    const bag = { ...far, old: [[[40, 50], [60, 50]], [[40, 50], [40, 80], [47, 80]], [[53, 80], [60, 80], [60, 50]]] } as const;
    const { s, trails } = setUp([{ x: 50, y: 60, h: 90 }, bag]);
    for (let i = 0; i < 200; i++) {
      const plan = choose(s, trails, 0, s.lines[0]!, 0, WITS.keen, () => 0);
      step(s, trails, [plan.turn]);
    }
    expect(s.hits).toEqual([]);
    expect(s.lines[0]!.y).toBeGreaterThan(82 * FINE);
  });
  it('is honest: no decision takes effect sooner than a person could react', () => {
    for (const skill of SKILLS) {
      expect(WITS[skill].delay / HZ).toBeGreaterThanOrEqual(0.2);
      const s = newState(8, { ...CHOICE, people: ['a'], computers: 3, skill });
      begin(s);
      run(s);
      const trails = trailsOf(s);
      let changes = 0;
      for (let i = 0; i < 500 && s.phase === 'running'; i++) {
        const before = s.minds.map((m) => ({ ...m }));
        const turns = computerTurns(s, trails);
        expect(turns[0]).toBe(0);
        s.minds.forEach((m, k) => {
          if (m.turn !== before[k]!.turn) {
            changes++;
            expect(s.t).toBe(before[k]!.at);
            expect(m.turn).toBe(before[k]!.next);
          }
          if (m.at !== before[k]!.at) expect(m.at).toBe(s.t + WITS[skill].delay);
          if (s.lines[k + 1]!.alive) expect([0, m.turn]).toContain(turns[k + 1]);
          expect(Math.abs(m.turn)).toBeLessThanOrEqual(100);
        });
        step(s, trails, turns);
        s.lines[0]!.alive = true;
        s.phase = 'running';
      }
      expect(changes).toBeGreaterThan(3);
    }
  });
  it('gentle ones doubt, keen ones do not: only those use up random numbers', () => {
    const after = (skill: 'gentle' | 'keen') => {
      const s = newState(8, { ...CHOICE, people: ['a'], computers: 1, skill });
      s.phase = 'running';
      s.t = WITS[skill].every * 3 - 2;
      s.minds[0]!.at = 0;
      const before = s.rng;
      computerTurns(s, trailsOf(s));
      return s.rng !== before;
    };
    expect(after('gentle')).toBe(true);
    expect(after('keen')).toBe(false);
  });
  it('ends a bend when it is as long as planned', () => {
    const { s, trails } = setUp([{ x: 20, y: 20 }, { x: 50, y: 60 }], { computers: 1 });
    s.minds[0] = { turn: 0, left: 0, next: 100, span: 5, at: s.t + 2 };
    const bends: number[] = [];
    for (let i = 0; i < 12; i++) {
      s.minds[0].at = Math.max(s.minds[0].at, i < 3 ? 0 : s.t + 9);
      bends.push(computerTurns(s, trails)[1]!);
      step(s, trails, []);
    }
    expect(bends).toEqual([0, 0, 100, 100, 100, 100, 100, 0, 0, 0, 0, 0]);
  });
  it('a computer that is out does nothing', () => {
    const { s, trails } = setUp([{ x: 20, y: 70 }, { x: 50, y: 40, alive: false }], { computers: 1 });
    s.minds[0] = { turn: 100, left: 9, next: 100, span: 9, at: 0 };
    expect(computerTurns(s, trails)).toEqual([0, 0]);
  });
  it('plans long enough bends', () => {
    expect(PLANS.length).toBe(17);
    expect(new Set(PLANS.map((p) => p.turn))).toEqual(new Set([0, 100, -100, 40, -40]));
    expect(bendPerStep('calm') / 100).toBeCloseTo((PACE.calm / HZ / 7) * (180 / Math.PI), 1);
  });
});
