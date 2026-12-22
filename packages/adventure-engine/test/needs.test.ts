import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { compile, POWERS, type Adventure, type TimeNeeds, type TimeRoom } from '../src';
import { checkAdventure, explore, solvesAtCapacity, type Exploration } from '../src/check';
import { CRANE } from './crane';
import { ERAS } from './eras';
import { WATCHTOWER } from './fixture';
import { STATION } from './station';
import { twin } from './twin';

/** The adventure with room `id` changed by `f`. */
const withRoom = (adv: Adventure, id: string, f: (r: TimeRoom) => TimeRoom): Adventure => ({ ...adv, time: { ...adv.time!, rooms: adv.time!.rooms.map((r) => (r.id === id ? f(r) : r)) } });
const needing = (adv: Adventure, id: string, needs: TimeNeeds): Adventure => withRoom(adv, id, (r) => ({ ...r, needs }));
const p15 = (errors: readonly string[]): string[] => errors.filter((e) => e.includes('(P15)'));
const p16 = (errors: readonly string[]): string[] => errors.filter((e) => e.includes('P16'));
const ENTER_DUCT = 'entered by: {"a":"use","hs":"door"}';

describe('time rooms: distinct powers per stage (P15)', () => {
  it('measures the fewest distinct powers per room stage on the fixtures', () => {
    expect(checkAdventure(STATION).metrics.minPowers).toEqual({ 'duct/0': 1, 'lab/0': 1, 'garden/0': 2, 'garden/1': 1 });
    expect(checkAdventure(CRANE).metrics.minPowers).toEqual({ 'lift/0': 1 });
    expect(checkAdventure(ERAS).metrics.minPowers).toEqual({ 'planter/0': 1 });
  });

  it('a room that needs two powers and declares it is clean (garden: hasten and rewind)', () => {
    const r = checkAdventure(withRoom(STATION, 'garden', (g) => ({ ...g, needs: { powers: 2 }, stages: [g.stages[0]!, { ...g.stages[1]!, needs: { powers: 1 } }] })));
    expect(r.errors).toEqual([]);
    expect(r.metrics.minPowers?.['garden/0']).toBe(2);
  });

  it('a room declared to need two powers but solvable with one is an error, with the powers and the way in', () => {
    const r = checkAdventure(twin({ powers: ['hold', 'slow'], needs: { powers: 2 } }));
    expect(r.errors).toEqual([`time room "twin" stage 0 can be solved with 1 distinct power(s) (hold), fewer than its needs.powers 2 (P15); ${ENTER_DUCT}`]);
    expect(r.metrics.minPowers).toEqual({ 'twin/0': 1 });
  });

  it('a stage solvable without any power is reported as such', () => {
    // Without the push-back rule the gaps align on their own (every 12 beats): no power is needed.
    const adv = withRoom(twin(), 'twin', (r) => ({ ...r, rules: [], needs: { powers: 1 } }));
    const r = checkAdventure(adv);
    expect(p15(r.errors)).toEqual([`time room "twin" stage 0 can be solved with 0 distinct power(s) (none), fewer than its needs.powers 1 (P15); ${ENTER_DUCT}`]);
    expect(r.metrics.minPowers).toEqual({ 'twin/0': 0 });
  });

  it('a blocked power counts as not applied: fan B refuses hold, so hold A and slow B (two powers)', () => {
    const r = checkAdventure(twin({ powers: ['hold', 'slow'], blockB: true, needs: { powers: 2 } }));
    expect(r.errors).toEqual([]);
    expect(r.metrics.minPowers).toEqual({ 'twin/0': 2 });
    // Without the block, holding both fans is enough: one power.
    expect(p15(checkAdventure(twin({ powers: ['hold', 'slow'], needs: { powers: 2 } })).errors)).toHaveLength(1);
  });

  it('a stage overrides its room field by field: an introductory stage may need fewer powers', () => {
    const declared = needing(STATION, 'garden', { powers: 2 });
    expect(p15(checkAdventure(declared).errors)).toEqual([
      'time room "garden" stage 1 can be solved with 1 distinct power(s) (hasten), fewer than its needs.powers 2 (P15); entered by: {"a":"use","hs":"lab-door"} → {"a":"use","hs":"plate"} → {"a":"take","hs":"sample"} → {"a":"power","power":"slow","obj":"shutter"} → {"a":"use","hs":"gate"} → {"a":"use","hs":"back"} → {"a":"use","hs":"garden-door"} → {"a":"power","power":"hasten","obj":"cell"} → {"a":"wait","beats":1} → {"a":"power","power":"rewind","obj":"vine"} → {"a":"wait","beats":1} → {"a":"wait","beats":1}'
    ]);
    // The stage's own powers replace the room's; the room's capacity still applies to it.
    const stage1 = (n: TimeNeeds) => withRoom(STATION, 'garden', (g) => ({ ...g, needs: { powers: 2, capacity: 2 }, stages: [g.stages[0]!, { ...g.stages[1]!, needs: n }] }));
    const errors = checkAdventure(stage1({ powers: 1 })).errors;
    expect(p15(errors)).toEqual([]);
    expect(p16(errors).map((e) => e.slice(0, 32))).toEqual(['time room "garden" stage 0 can s', 'time room "garden" stage 1 can s']);
    expect(p16(checkAdventure(stage1({ powers: 1, capacity: 1 })).errors)).toHaveLength(1);
    // Its own budget: several room explorations, several times slower on a loaded CI runner with coverage.
  }, 60_000);

  it('takes the fewest over the entry contexts and reports the first context that reaches it', () => {
    // Entered unpropped (the shorter way in), fan B must be slowed and fan A held; propped, slowing B is enough.
    const adv = twin({ powers: ['hold', 'slow'], blockB: true, prop: true, needs: { powers: 2 } });
    const r = checkAdventure(adv);
    expect(r.errors).toEqual(['time room "twin" stage 0 can be solved with 1 distinct power(s) (slow), fewer than its needs.powers 2 (P15); entered by: {"a":"use","hs":"lever"} → {"a":"use","hs":"door"}']);
    expect(r.metrics.minPowers).toEqual({ 'twin/0': 1 });
    expect(r.metrics.minCapacity).toEqual({ 'twin/0': 1 });
    expect(checkAdventure(twin({ powers: ['hold', 'slow'], blockB: true, needs: { powers: 2 } })).errors).toEqual([]);
  });

  it('names every power of a set that suffices', () => {
    expect(p15(checkAdventure(needing(STATION, 'garden', { powers: 3 })).errors).map((e) => e.split(', fewer')[0])).toEqual([
      'time room "garden" stage 0 can be solved with 2 distinct power(s) (hasten, rewind)',
      'time room "garden" stage 1 can be solved with 1 distinct power(s) (hasten)'
    ]);
  });

  it('metrics: none for adventures without time rooms, empty when the exploration was cut short', () => {
    const plain = checkAdventure(WATCHTOWER).metrics;
    expect(plain.rooms).toEqual({});
    expect('minPowers' in plain || 'minCapacity' in plain).toBe(false);
    const cut = checkAdventure(STATION, { budget: 50 }).metrics;
    expect([cut.rooms, cut.minPowers, cut.minCapacity]).toEqual([{}, {}, {}]);
  });

  it('riding (crate lift): rewind alone lifts the crate and its load', () => {
    expect(checkAdventure(needing(CRANE, 'lift', { powers: 1 })).errors).toEqual([]);
  });

  it('a stage with a failure state (lab: the shutter shuts) needs slow', () => {
    const r = checkAdventure(needing(STATION, 'lab', { powers: 1, capacity: 1 }));
    expect(r.errors).toEqual([]);
  });

  it('agrees with an independent search over (state, powers used) on every fixture stage', () => {
    for (const adv of [STATION, CRANE, ERAS, twin(), twin({ powers: ['hold', 'slow'] }), twin({ powers: ['hold', 'slow'], blockB: true })]) {
      const x = explore(compile(adv), 200_000);
      const want: Record<string, number> = {};
      for (const j of entries(x)) {
        const s = x.states[j]!;
        const id = s.room!.id;
        const stage = s.stages[id] ?? 0;
        const n = fewestByProduct(x, j, id, stage);
        if (n >= 0) want[`${id}/${stage}`] = Math.min(want[`${id}/${stage}`] ?? 9, n);
      }
      expect(checkAdventure(adv).metrics.minPowers, adv.id).toEqual(want);
    }
    // Its own budget: several room explorations, several times slower on a loaded CI runner with coverage.
  }, 60_000);
});

describe('time rooms: capacity per stage (P16)', () => {
  it('measures the smallest capacity per room stage on the fixtures', () => {
    expect(checkAdventure(STATION).metrics.minCapacity).toEqual({ 'duct/0': 1, 'lab/0': 1, 'garden/0': 1, 'garden/1': 1 });
    expect(checkAdventure(CRANE).metrics.minCapacity).toEqual({ 'lift/0': 0 });
    expect(checkAdventure(twin()).metrics.minCapacity).toEqual({ 'twin/0': 2 });
    expect(checkAdventure(twin({ powers: ['hold', 'slow'], blockB: true })).metrics.minCapacity).toEqual({ 'twin/0': 2 });
  });

  it('a room that needs capacity 2 and declares it is clean', () => {
    const r = checkAdventure(twin({ needs: { capacity: 2 } }));
    expect(r.errors).toEqual([]);
  });

  it('a room declared to need capacity 2 but solvable with 1 is an error', () => {
    const r = checkAdventure(needing(STATION, 'garden', { capacity: 2 }));
    expect(p16(r.errors)[0]).toBe(
      'time room "garden" stage 0 can still be solved with capacity 1, below its needs.capacity 2 (P16); entered by: {"a":"use","hs":"lab-door"} → {"a":"use","hs":"plate"} → {"a":"take","hs":"sample"} → {"a":"power","power":"slow","obj":"shutter"} → {"a":"use","hs":"gate"} → {"a":"use","hs":"back"} → {"a":"use","hs":"garden-door"}'
    );
    expect(p16(checkAdventure(twin({ needs: { capacity: 3 } })).errors)).toEqual([`time room "twin" stage 0 can still be solved with capacity 2, below its needs.capacity 3 (P16); ${ENTER_DUCT}`]);
  });

  it('re-explores with less capacity than the room is entered with, and with more', () => {
    // Entered with capacity 3, declared 2: explored again at 1 (unsolvable), so clean.
    expect(checkAdventure(twin({ capacity: 3, needs: { capacity: 2 } })).errors).toEqual([]);
    // Entered with capacity 1 (the stage is then unsolvable, a separate error); nothing to hold against.
    expect(p16(checkAdventure(twin({ capacity: 1, needs: { capacity: 2 } })).errors)).toEqual([]);
  });

  it('riding (crate lift): rewind needs no capacity, so declaring 1 is an error', () => {
    expect(checkAdventure(needing(CRANE, 'lift', { capacity: 1 })).errors).toEqual([
      'time room "lift" stage 0 can still be solved with capacity 0, below its needs.capacity 1 (P16); entered by: {"a":"take","hs":"cargo"} → {"a":"use","hs":"quay-gate"}'
    ]);
  });

  it('a stage with a failure state (lab): slow needs capacity 1', () => {
    expect(checkAdventure(needing(STATION, 'lab', { capacity: 1 })).errors).toEqual([]);
    expect(p16(checkAdventure(needing(STATION, 'lab', { capacity: 2 })).errors)).toHaveLength(1);
  });

  it('exploring again agrees with leaving out moves: solvable at capacity k exactly from the smallest capacity on', () => {
    for (const adv of [STATION, CRANE, ERAS, twin({ max: 3, capacity: 3 }), twin({ powers: ['hold', 'slow'], blockB: true, capacity: 3 })]) {
      const c = compile(adv);
      const x = explore(c, 200_000);
      const min = checkAdventure(adv).metrics.minCapacity!;
      const byStage = new Map<string, number[]>();
      for (const j of entries(x)) {
        const s = x.states[j]!;
        const key = `${s.room!.id}/${s.stages[s.room!.id] ?? 0}`;
        if (min[key] !== undefined) byStage.set(key, [...(byStage.get(key) ?? []), j]);
      }
      expect([...byStage.keys()].sort(), adv.id).toEqual(Object.keys(min).sort());
      for (const [key, list] of byStage) {
        const [id, stage] = key.split('/') as [string, string];
        for (let k = 0; k <= 3; k++) expect(solvesAtCapacity(c, x, list, id, Number(stage), k, 200_000) !== -1, `${adv.id} ${key} at ${k}`).toBe(k >= min[key]!);
      }
    }
    // Its own budget: several room explorations, several times slower on a loaded CI runner with coverage.
  }, 60_000);

  it('reports a capacity check that exceeds its room budget instead of passing it', () => {
    expect(checkAdventure(twin({ needs: { capacity: 2 } }), { roomBudget: 5 }).errors).toEqual(['time room "twin" stage 0: the capacity check (P16) stopped at the state budget of 5 — needs.capacity 2 is not proven']);
    expect(checkAdventure(twin({ needs: { capacity: 2 } }), { roomBudget: 200_000 }).errors).toEqual([]);
  });

  it('the capacity search counts its states against the budget exactly', () => {
    const c = compile(twin());
    const x = explore(c, 200_000);
    const list = entries(x);
    // The room at capacity 1 has as many states as the exploration's room states reachable with one effect at most.
    const seen = new Set(list);
    const queue = [...list];
    while (queue.length > 0) {
      const i = queue.pop()!;
      for (const [a, j] of x.edges[i]!) {
        const lasting = a.a === 'power' && a.power !== 'rewind';
        if (x.states[j]!.room?.id !== 'twin' || seen.has(j) || (lasting && Object.keys(x.states[i]!.room!.effects).length >= 1)) continue;
        seen.add(j);
        queue.push(j);
      }
    }
    expect(seen.size).toBeGreaterThan(10);
    expect(solvesAtCapacity(c, x, list, 'twin', 0, 1, seen.size)).toBe(-1);
    expect(solvesAtCapacity(c, x, list, 'twin', 0, 1, seen.size - 1)).toBe('budget');
    expect(solvesAtCapacity(c, x, list, 'twin', 0, 2, 200_000)).toBe(list[0]);
  });

  it('leaves the capacity metric out where content reads the capacity flag, and still re-explores', () => {
    // The crawl's visibility reads the capacity flag (always true here, but a read): the metric is left out.
    const adv = twin({ capacity: 3, needs: { capacity: 3 } });
    const reading: Adventure = { ...adv, scenes: adv.scenes.map((s) => (s.id === 'duct' ? { ...s, hotspots: s.hotspots.map((h) => (h.id === 'crawl' ? { ...h, visible: { flag: 'capacity', gte: 0 } } : h)) } : s)) };
    const r = checkAdventure(reading);
    expect(r.metrics.minCapacity).toEqual({});
    expect(r.metrics.minPowers).toEqual({ 'twin/0': 1 });
    expect(p16(r.errors)).toHaveLength(1);
  });
});

describe('time rooms: needs declarations (compile)', () => {
  const bad = (needs: TimeNeeds, stage = false): string => {
    const adv = withRoom(STATION, 'garden', (g) => (stage ? { ...g, stages: [g.stages[0]!, { ...g.stages[1]!, needs }] } : { ...g, needs }));
    try {
      compile(adv);
      return '';
    } catch (e) {
      return (e as Error).message;
    }
  };

  it.each([
    [{ powers: 0 }, 'time room "garden": needs.powers must be an integer 1…4 (the powers the device has)'],
    [{ powers: 5 }, 'needs.powers must be an integer 1…4'],
    [{ powers: 1.5 }, 'needs.powers must be an integer 1…4'],
    [{ capacity: 0 }, 'time room "garden": needs.capacity must be an integer 1…3 (the capacity flag\'s max)'],
    [{ capacity: 4 }, 'needs.capacity must be an integer 1…3'],
    [{ capacity: 2.5 }, 'needs.capacity must be an integer 1…3']
  ])('rejects %j', (needs, message) => {
    expect(bad(needs)).toContain(message);
  });

  it('checks a stage’s needs too, and accepts the bounds', () => {
    expect(bad({ capacity: 9 }, true)).toContain('time room "garden" stage 1: needs.capacity must be');
    expect(bad({ powers: 1, capacity: 1 })).toBe('');
    expect(bad({ powers: 4, capacity: 3 }, true)).toBe('');
    // The bound is the powers the device has, not all four.
    expect(() => compile(twin({ needs: { powers: 2 } }))).toThrow('needs.powers must be an integer 1…1');
    expect(() => compile(twin({ powers: ['hold', 'slow'], needs: { powers: 3 } }))).toThrow('needs.powers must be an integer 1…2');
    expect(() => compile(twin({ powers: ['hold', 'slow'], needs: { powers: 2 } }))).not.toThrow();
  });

  it('needs never change the game: compile output for engine use is the same', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: POWERS.length }), fc.integer({ min: 1, max: 3 }), (powers, capacity) => {
        const c = compile(needing(STATION, 'garden', { powers, capacity }));
        expect(JSON.stringify([...c.objects.keys(), [...c.rooms.keys()], [...c.flags]])).toBe(JSON.stringify([...compile(STATION).objects.keys(), [...compile(STATION).rooms.keys()], [...compile(STATION).flags]]));
      }),
      { numRuns: 12 }
    );
  });
});

/** Targets of Reset room (the entry states the checker uses), in breadth-first order. */
function entries(x: Exploration): number[] {
  const out = new Set<number>();
  x.edges.forEach((es) => es.forEach(([a, j]) => a.a === 'resetRoom' && x.states[j]?.room && out.add(j)));
  return [...out].sort((a, b) => a - b);
}

/**
 * Oracle for P15, written apart from the checker: breadth-first over (state, set of powers used so far) inside the
 * room, every set of powers kept; the fewest powers among the sets with which the stage gets solved (-1: never).
 */
function fewestByProduct(x: Exploration, from: number, id: string, stage: number): number {
  const seen = new Set<string>([`${from}:`]);
  const queue: [number, string[]][] = [[from, []]];
  let best = -1;
  while (queue.length > 0) {
    const [i, used] = queue.shift()!;
    for (const [a, j] of x.edges[i]!) {
      const now = a.a === 'power' && !used.includes(a.power) ? [...used, a.power].sort() : used;
      const t = x.states[j]!;
      if ((t.stages[id] ?? 0) > stage) {
        if (best < 0 || now.length < best) best = now.length;
        continue;
      }
      if (t.room?.id !== id || seen.has(`${j}:${now.join(',')}`)) continue;
      seen.add(`${j}:${now.join(',')}`);
      queue.push([j, now]);
    }
  }
  return best;
}
