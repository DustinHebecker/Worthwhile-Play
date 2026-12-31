import { afterEach, describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { computerTurns } from '../src/ai';
import { apart, AREA, ASPECTS, begin, bendPerStep, between, cloneState, EDGE, endGame, fieldFor, FINE, fitChoice, GAP, growing, HZ, isPerson, isValidState, leaders, nearest, newState, nextRound, ownSkip, PACE, piecesOf, RADIUS, run, RUN, seatsOf, SPEEDS, STARTS, step, stepsFor, STITCH, targetOf, trailsOf, turnOf, type TrailState } from '../src/rules';
import { CHOICE, setUp, speeds, table, type Put } from './table';

const go = (s: TrailState, trails: ReturnType<typeof trailsOf>, steps: number, turns: readonly number[] = []) => {
  for (let i = 0; i < steps && s.phase === 'running'; i++) step(s, trails, turns);
};
const far = { x: 90, y: 130, h: 90, alive: false } as const;

describe('geometry', () => {
  it('turns stay in the circle and take the short way', () => {
    expect(turnOf(-1)).toBe(35999);
    expect(turnOf(36000)).toBe(0);
    expect(between(35000, 1000)).toBe(2000);
    expect(between(1000, 35000)).toBe(-2000);
    expect(between(0, 18000)).toBe(-18000);
  });
  it('nearest: beside the middle, beyond the ends, and a piece without length', () => {
    expect(nearest(5, 3, 0, 0, 10, 0)).toEqual({ x: 5, y: 0, d: 3 });
    expect(nearest(-3, 4, 0, 0, 10, 0)).toEqual({ x: 0, y: 0, d: 5 });
    expect(nearest(13, 4, 0, 0, 10, 0)).toEqual({ x: 10, y: 0, d: 5 });
    expect(nearest(3, 4, 0, 0, 0, 0).d).toBe(5);
  });
  it('apart is the smallest distance between any two places of the pieces', () => {
    const c = fc.integer({ min: -50, max: 50 });
    fc.assert(
      fc.property(c, c, c, c, c, c, c, c, (ax, ay, bx, by, cx, cy, dx, dy) => {
        const d = apart(ax, ay, bx, by, cx, cy, dx, dy);
        let least = Infinity;
        for (let i = 0; i <= 200; i++) least = Math.min(least, nearest(ax + ((bx - ax) * i) / 200, ay + ((by - ay) * i) / 200, cx, cy, dx, dy).d);
        expect(d).toBeLessThanOrEqual(least + 1e-9);
        expect(d).toBeGreaterThanOrEqual(least - 0.36);
      })
    );
    expect(apart(0, 0, 10, 10, 0, 10, 10, 0)).toBe(0);
  });
});

describe('the field', () => {
  it('is as large on every screen, long side along h, within sensible shapes', () => {
    fc.assert(
      fc.property(fc.integer({ min: 100, max: 3000 }), fc.integer({ min: 100, max: 3000 }), (a, b) => {
        const f = fieldFor(a, b);
        expect(fieldFor(b, a)).toEqual(f);
        expect(Math.abs(f.w * f.h - AREA) / AREA).toBeLessThan(0.01);
        expect(f.h).toBeGreaterThanOrEqual(f.w - 1);
        expect(f.h / f.w).toBeLessThan(ASPECTS[1] + 0.03);
      })
    );
    expect(fieldFor(0, 0)).toEqual(fieldFor(1, 1));
    expect(fieldFor(360, 500).h / fieldFor(360, 500).w).toBeCloseTo(500 / 360, 1);
  });
  it('threads start well apart, inside, and roughly towards the middle', () => {
    for (const [people, computers] of [[1, 1], [2, 1], [1, 3]] as const)
      for (let seed = 0; seed < 20; seed++) {
        const s = newState(seed, { ...CHOICE, people: ['a', 'b'].slice(0, people), computers });
        expect(s.lines).toHaveLength(people + computers);
        s.lines.forEach((l, i) => {
          const [u, v] = STARTS[s.lines.length]![i]!;
          expect([l.x, l.y]).toEqual([Math.round(u * s.field.w * FINE), Math.round(v * s.field.h * FINE)]);
          const middle = (Math.atan2(s.field.h * FINE / 2 - l.y, s.field.w * FINE / 2 - l.x) / (2 * Math.PI)) * 36000;
          expect(Math.abs(between(turnOf(Math.round(middle)), l.h))).toBeLessThanOrEqual(3001);
          expect(l.strokes).toEqual([{ t: 0, p: [l.x, l.y] }]);
          expect(l.left).toBeGreaterThanOrEqual(stepsFor(RUN[0], s.speed));
          expect(l.left).toBeLessThanOrEqual(stepsFor(RUN[1], s.speed));
        });
      }
  });
});

describe('running', () => {
  it('goes straight at the pace, bends as tight as BEND, and clamps odd inputs', () => {
    for (const speed of speeds) {
      const { s, trails } = setUp([{ x: 20, y: 20 }, far], { speed });
      step(s, trails, [0]);
      expect(s.lines[0]!.x).toBe(Math.round(20 * FINE + (PACE[speed] / HZ) * FINE));
      expect(s.lines[0]!.y).toBe(20 * FINE);
      step(s, trails, [Number.NaN]);
      expect(s.lines[0]!.h).toBe(0);
      step(s, trails, [1e9]);
      expect(s.lines[0]!.h).toBe(bendPerStep(speed));
      step(s, trails, [-50]);
      expect(s.lines[0]!.h).toBe(Math.round(bendPerStep(speed) / 2));
      // A full circle of radius 7.
      expect(((36000 / bendPerStep(speed)) * PACE[speed]) / HZ / (2 * Math.PI)).toBeCloseTo(7, 1);
    }
  });
  it('stands still unless the round runs', () => {
    const { s, trails } = setUp([{ x: 20, y: 20 }, { x: 60, y: 60 }]);
    s.phase = 'ready';
    const before = cloneState(s);
    step(s, trails, [100, 100]);
    expect(s).toEqual(before);
  });
  it('lays a point every STITCH steps and keeps growing up to the head', () => {
    const { s, trails } = setUp([{ x: 20, y: 20 }, far]);
    go(s, trails, STITCH * 4 + 1);
    const p = s.lines[0]!.strokes.at(-1)!.p;
    expect(p).toHaveLength(2 * 5);
    expect(growing(s, 0)).toMatchObject({ seat: 0, ax: p.at(-2), ay: p.at(-1), bx: s.lines[0]!.x, by: s.lines[0]!.y });
    expect(growing(s, 1)).toBeNull();
    expect(piecesOf(0, { t: 100, p: [0, 0, 5, 5, 9, 9] })).toEqual([{ seat: 0, t: 103, ax: 0, ay: 0, bx: 5, by: 5 }, { seat: 0, t: 106, ax: 5, ay: 5, bx: 9, by: 9 }]);
  });
  it('the same inputs give the same round', () => {
    const play = (seed: number) => {
      const s = newState(seed, { ...CHOICE, computers: 2 });
      begin(s);
      run(s);
      const trails = trailsOf(s);
      for (let i = 0; i < 400; i++) {
        const turns = computerTurns(s, trails);
        turns[0] = ((i * 7) % 200) - 100;
        step(s, trails, turns);
      }
      return s;
    };
    expect(play(9)).toEqual(play(9));
    expect(play(9).lines).not.toEqual(play(10).lines);
    expect(isValidState(play(9))).toBe(true);
  });
  it('goes on after a save exactly as without one', () => {
    const s = newState(4, { ...CHOICE, computers: 2 });
    begin(s);
    run(s);
    const trails = trailsOf(s);
    for (let i = 0; i < 200; i++) step(s, trails, computerTurns(s, trails));
    const again = cloneState(s);
    const t2 = trailsOf(again);
    for (let i = 0; i < 300; i++) {
      step(s, trails, computerTurns(s, trails));
      step(again, t2, computerTurns(again, t2));
    }
    expect(again).toEqual(s);
  });
});

describe('touching', () => {
  const paces = { ...PACE };
  afterEach(() => void Object.assign(PACE, paces));
  /** A wall across the way at x = 50, from y = 10 to y = 130, with a gap of clear width `gap` around y = 70. */
  const wall = (gap: number | null): Put => {
    const half = gap === null ? 0 : gap / 2 + RADIUS;
    return { ...far, old: gap === null ? [[[50, 10], [50, 130]]] : [[[50, 10], [50, 70 - half]], [[50, 70 + half], [50, 130]]] };
  };
  it('nobody jumps over a trail, at any speed and angle, and stops where the discs touch', () => {
    fc.assert(
      fc.property(fc.double({ min: 1, max: 9000, noNaN: true }), fc.integer({ min: -60, max: 60 }), fc.double({ min: 30, max: 47, noNaN: true }), (pace, h, x) => {
        Object.assign(PACE, { calm: pace });
        const { s, trails } = setUp([{ x: Math.round(x), y: 70, h }, wall(null)]);
        const straight = Math.ceil(((50 / Math.cos((h * Math.PI) / 180)) * HZ) / pace) + 2;
        go(s, trails, straight);
        expect(s.hits).toHaveLength(1);
        expect(s.hits[0]).toMatchObject({ seat: 0, by: 1, x: 50 * FINE });
        const l = s.lines[0]!;
        expect(l.x).toBeLessThan(50 * FINE);
        // Touching, not overlapping: one part or a little rounding.
        const d = nearest(l.x, l.y, 50 * FINE, 0, 50 * FINE, 140 * FINE).d;
        expect(d).toBeGreaterThan((2 * RADIUS - 0.05) * FINE);
        expect(d).toBeLessThanOrEqual(2 * RADIUS * FINE);
      }),
      { numRuns: 300 }
    );
  });
  it('a gap lets through exactly what fits between its round ends', () => {
    fc.assert(
      fc.property(fc.constantFrom(...speeds), fc.integer({ min: 200, max: 900 }), fc.integer({ min: -400, max: 400 }), (speed, wide, off) => {
        const gap = wide / 100;
        const y = 70 + off / 100;
        const room = gap / 2 - Math.abs(y - 70) - RADIUS;
        fc.pre(Math.abs(room) > 0.02);
        const { s, trails } = setUp([{ x: 40, y }, wall(gap)], { speed });
        go(s, trails, stepsFor(20, speed));
        expect(s.hits.length === 0).toBe(room > 0);
      }),
      { numRuns: 300 }
    );
  });
  it('gaps are drawn as wide as promised, and trails as long', () => {
    for (const speed of SPEEDS) {
      const s = table([{ x: 3, y: 20 }, far], { speed });
      s.lines[0]!.left = stepsFor(30, speed);
      const trails = trailsOf(s);
      go(s, trails, stepsFor(94, speed));
      const [a, b, c] = s.lines[0]!.strokes;
      const clear = (b!.p[0]! - a!.p.at(-2)!) / FINE - 2 * RADIUS;
      expect(clear).toBeGreaterThan(GAP[0] - 0.5);
      expect(clear).toBeLessThan(GAP[1] + 0.5);
      if (c) expect((b!.p.at(-2)! - b!.p[0]!) / FINE).toBeGreaterThan(RUN[0] - 0.5);
      expect((a!.p.at(-2)! - a!.p[0]!) / FINE).toBeCloseTo(30, 0);
    }
  });
  it('a trail ends and begins exactly where the head is at that moment', () => {
    // Ends between two points of the trail, too.
    for (const left of [7, 8, 9]) {
      const { s, trails } = setUp([{ x: 20, y: 70 }, far]);
      const line = s.lines[0]!;
      line.left = left;
      go(s, trails, left);
      expect(line.drawing).toBe(false);
      expect(line.strokes.at(-1)!.p.slice(-2)).toEqual([line.x, line.y]);
      const steps = line.left;
      expect(steps).toBeGreaterThanOrEqual(stepsFor(GAP[0] + 2 * RADIUS, s.speed));
      expect(steps).toBeLessThanOrEqual(stepsFor(GAP[1] + 2 * RADIUS, s.speed));
      go(s, trails, steps);
      expect(line.drawing).toBe(true);
      expect(line.strokes.at(-1)).toEqual({ t: s.t, p: [line.x, line.y] });
    }
  });
  it('a thread in a gap still hits others and is hit, but leaves nothing', () => {
    const { s, trails } = setUp([{ x: 40, y: 70, drawing: false }, wall(null)]);
    expect(growing(s, 0)).toBeNull();
    go(s, trails, 60);
    expect(s.hits).toEqual([expect.objectContaining({ seat: 0, by: 1 })]);
    expect(s.lines[0]!.strokes.at(-1)!.p).toHaveLength(2);
    const two = setUp([{ x: 40, y: 70, drawing: false }, { x: 60, y: 70, h: 180, drawing: false }]);
    go(two.s, two.trails, 60);
    expect(two.s.hits.map((h) => [h.seat, h.by])).toEqual([[0, 1], [1, 0]]);
  });
  it('the edge counts as soon as the thread reaches it, on all four sides', () => {
    for (const [h, x, y] of [[0, 100, 70], [90, 50, 140], [180, 0, 70], [270, 50, 0]] as const) {
      const { s, trails } = setUp([{ x: 50, y: 70, h }, far]);
      go(s, trails, 600);
      expect(s.hits).toEqual([{ seat: 0, t: s.t, by: EDGE, x: x * FINE, y: y * FINE }]);
      const l = s.lines[0]!;
      const left = Math.min(l.x, l.y, 100 * FINE - l.x, 140 * FINE - l.y);
      expect(left).toBeGreaterThan(0.8 * FINE);
      expect(left).toBeLessThanOrEqual(RADIUS * FINE);
    }
  });
  it('the tightest bend never touches itself before the circle closes', () => {
    for (const speed of speeds) {
      const { s, trails } = setUp([{ x: 50, y: 70 }, far], { speed });
      go(s, trails, 2000, [100]);
      expect(s.hits).toEqual([expect.objectContaining({ seat: 0, by: 0 })]);
      const degrees = ((s.t - 6000) * bendPerStep(speed)) / 100;
      expect(degrees).toBeGreaterThan(330);
      expect(degrees).toBeLessThan(360);
      expect(ownSkip(speed)).toBe(Math.round((3.5 * HZ) / PACE[speed]) + STITCH);
    }
  });
  it('two that meet head on are both out in the same step; nobody gets a point for it', () => {
    const { s, trails } = setUp([{ x: 40, y: 70 }, { x: 60, y: 70, h: 180 }]);
    go(s, trails, 100);
    expect(s.hits.map((h) => h.t)).toEqual([s.t, s.t]);
    expect(s.points).toEqual([0, 0]);
    expect(s.phase).toBe('over');
  });
});

describe('points and rounds', () => {
  it('everybody still running gets a point for each one that is out; the last one ends the round', () => {
    const { s, trails } = setUp([{ x: 95, y: 20 }, { x: 80, y: 60 }, { x: 5, y: 100 }]);
    go(s, trails, 60);
    expect(s.points).toEqual([0, 1, 1]);
    expect(s.phase).toBe('running');
    go(s, trails, 200);
    expect(s.points).toEqual([0, 1, 2]);
    expect(s.gained).toEqual([0, 1, 2]);
    expect(s.phase).toBe('over');
    expect(leaders(s)).toEqual([2]);
    const seedless = s.rng;
    nextRound(s);
    expect(s).toMatchObject({ phase: 'ready', round: 2, t: 0, hits: [], gained: [0, 0, 0], points: [0, 1, 2] });
    expect(s.rng).not.toBe(seedless);
    nextRound(s);
    expect(s.round).toBe(2);
  });
  it('nobody has to watch computers play on', () => {
    const { s, trails } = setUp([{ x: 95, y: 20 }, { x: 10, y: 60 }, { x: 10, y: 100 }], { computers: 2 });
    expect([0, 1, 2].map((i) => isPerson(s, i))).toEqual([true, false, false]);
    go(s, trails, 60);
    expect(s.phase).toBe('over');
    expect(s.points).toEqual([0, 1, 1]);
  });
  it('ends at the goal, but only with one person in front', () => {
    const last = (points: number[], goal: 'short' | 'fun') => {
      const { s, trails } = setUp([{ x: 95, y: 20 }, { x: 10, y: 60 }], { goal });
      s.points = points;
      go(s, trails, 60);
      return s.phase;
    };
    expect(last([0, 3], 'short')).toBe('done');
    expect(last([0, 2], 'short')).toBe('over');
    expect(last([4, 3], 'short')).toBe('over');
    expect(last([0, 99], 'fun')).toBe('over');
    expect(targetOf({ ...CHOICE, goal: 'long', computers: 1 })).toBe(20);
    expect(targetOf({ ...CHOICE, goal: 'short', computers: 2 })).toBe(12);
    expect(targetOf(CHOICE)).toBe(Infinity);
  });
  it('goes from the table to the round and can be ended at any time', () => {
    const s = newState(1, CHOICE);
    endGame(s);
    run(s);
    expect(s.phase).toBe('setup');
    begin(s);
    expect(s.phase).toBe('ready');
    run(s);
    expect(s.phase).toBe('running');
    begin(s);
    expect(s.phase).toBe('running');
    endGame(s);
    expect(s.phase).toBe('done');
  });
  it('seats two to four', () => {
    expect(fitChoice({ ...CHOICE, people: ['a'], computers: 0 }).computers).toBe(1);
    expect(fitChoice({ ...CHOICE, people: ['a'], computers: 9 }).computers).toBe(3);
    expect(fitChoice({ ...CHOICE, computers: 0 }).computers).toBe(0);
    const many = fitChoice({ ...CHOICE, people: ['a', 'b', 'c', 'd', 'e'], computers: 2 });
    expect([many.people.length, many.computers, seatsOf(many)]).toEqual([4, 0, 4]);
  });
});

describe('saves', () => {
  const good = () => {
    const s = newState(3, { ...CHOICE, computers: 1 });
    begin(s);
    run(s);
    go(s, trailsOf(s), 900);
    return s;
  };
  it('accepts what the game writes', () => {
    const s = good();
    expect(s.hits.length).toBeGreaterThan(0);
    expect(isValidState(cloneState(s))).toBe(true);
    expect(isValidState(newState(1))).toBe(true);
  });
  it('accepts a round in which everybody was out at once', () => {
    const { s, trails } = setUp([{ x: 40, y: 70 }, { x: 60, y: 70, h: 180 }]);
    go(s, trails, 100);
    expect(s.hits).toHaveLength(2);
    expect(isValidState(cloneState(s))).toBe(true);
  });
  it('refuses broken parts, one by one', () => {
    const breaks: ((s: Record<string, any>) => void)[] = [ // eslint-disable-line @typescript-eslint/no-explicit-any
      (s) => (s.v = 2), (s) => (s.seed = -1), (s) => (s.rng = 0.5), (s) => (s.people = []), (s) => (s.people = ['a', '']), (s) => (s.people = ['a', 'b'.repeat(201)]), (s) => (s.people = ['1', '2', '3', '4', '5']),
      (s) => (s.computers = 0), (s) => (s.computers = 3), (s) => (s.computers = -1), (s) => (s.skill = 'x'), (s) => (s.speed = 'x'), (s) => (s.goal = 'x'), (s) => (s.steering = 'x'), (s) => (s.phase = 'x'),
      (s) => (s.field = null), (s) => (s.field.w = 49), (s) => (s.field.w = 201), (s) => (s.field.h = 301), (s) => (s.field.h = s.field.w - 1), (s) => (s.round = 0), (s) => (s.t = -1), (s) => (s.t = 1e9),
      (s) => s.lines.pop(), (s) => (s.lines[0].x = 1e9), (s) => (s.lines[0].y = -5000), (s) => (s.lines[0].x = 1.5), (s) => (s.lines[0].h = 36000), (s) => (s.lines[0].alive = 1), (s) => (s.lines[0].drawing = 0), (s) => (s.lines[0].left = 0),
      (s) => (s.lines[0].strokes = []), (s) => (s.lines[0].strokes = 'x'), (s) => (s.lines[0].strokes[0] = null), (s) => (s.lines[0].strokes[0].t = s.t + 1), (s) => (s.lines[0].strokes[0].p = [1]), (s) => (s.lines[0].strokes[0].p = []), (s) => (s.lines[0].strokes[0].p[2] = 1e9), (s) => (s.lines[0].strokes[0].p[3] = 'x'), (s) => (s.lines[0].strokes[0].p[3] = 1e9), (s) => (s.lines[0].strokes[0].p = {}),
      (s) => s.minds.pop(), (s) => (s.minds[0].turn = 101), (s) => (s.minds[0].next = -101), (s) => (s.minds[0].at = -1), (s) => (s.minds[0].left = -1), (s) => (s.minds[0].span = 0.5), (s) => (s.hits[0].seat = 3), (s) => (s.hits[0].by = -2), (s) => (s.hits[0].by = 3), (s) => (s.hits[0].t = s.t + 1), (s) => (s.hits[0].x = null), (s) => s.hits.push(...Array(4).fill(s.hits[0])),
      (s) => (s.points[0] = -1), (s) => s.points.push(0), (s) => (s.gained = [])
    ];
    breaks.forEach((hurt, i) => {
      const s = cloneState(good()) as unknown as Record<string, unknown>;
      hurt(s);
      expect(isValidState(s), `break ${i}`).toBe(false);
    });
  });
});
