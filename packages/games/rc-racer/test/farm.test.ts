/**
 * Garden and field after the owner had driven them (2027-01-01): a greenhouse with walls at both ends, a maize field with a barn of two floors.
 */
import { describe, expect, it } from 'vitest';
import { BARN, LOFT, PASSAGE, RAMP } from '../src/environments/barn';
import { FIELD, MAIZE } from '../src/environments/field';
import { GARDEN } from '../src/environments/garden';
import { hall } from '../src/environments/halls';
import { BORE, fromRoad, lining, puddles, solidOf } from '../src/environments/wild';
import { groundZ, patchAt, waterDepth } from '../src/land';
import { OUT_SHORT, whereIs, wildGround } from '../src/mishap';
import { SKILLS, wrapAngle } from '../src/ai';
import { NO_INPUT } from '../src/physics';
import { step, trackById, type RaceState } from '../src/rules';
import { nearestSample, SURFACES, windowOf } from '../src/track';
import { reference, standStill, started } from './drive';

const me = (r: RaceState) => r.cars[0]!;
const near = (id: string, x: number, y: number): number => {
  const { centre } = trackById(id);
  return centre.reduce((best, c, i) => (Math.hypot(c[0] - x, c[1] - y) < Math.hypot(centre[best]![0] - x, centre[best]![1] - y) ? i : best), 0);
};

// Owner: "So funktioniert kein Treibhaus. … setze wände auf beide Seiten, eine mit offener tür und eine mit einer kaputten Scheibe in der Ecke."
describe('the greenhouse', () => {
  it('has walls at both ends, one with a door, one with a hole in its corner', () => {
    const plain = { at: [0, 0], long: 8, wide: 6, along: 'y', high: 2, rise: 1, floor: 0, wall: { colour: 1 }, roof: { colour: 2 }, base: { colour: 3 }, frame: 4, panes: true } as const;
    const open = hall(plain);
    const shut = hall({ ...plain, ends: [{ at: -1.9, wide: 2.2, high: 1.5, kind: 'broken' }, { at: 0.5, wide: 2, high: 1.7, kind: 'door' }] });
    /** Places across the hall where something stands on the ground in the wall at this end. */
    const closed = (walls: typeof open.walls, y: number) => Array.from({ length: 59 }, (_, i) => (i - 29) / 10).filter((x) => walls.some((p) => (p.z ?? 0) >= 0 && (p.z ?? 0) < 0.3 && p.h > 0.3 && Math.abs(p.x - x) < p.w / 2 && Math.abs(p.y - y) < p.d / 2 + 0.01));
    for (const y of [-4, 4]) expect(closed(open.walls, y)).toEqual([]);
    const [far, close] = [closed(shut.walls, -4), closed(shut.walls, 4)];
    // The hole reaches from the corner to the middle; the door is free between its posts.
    expect(Math.min(...far)).toBeGreaterThan(-0.9);
    expect(Math.max(...far)).toBeGreaterThan(2.8);
    expect(close.filter((x) => x > -0.4 && x < 1.4)).toEqual([]);
    expect(Math.min(...close)).toBeLessThan(-2.8);
    expect(Math.max(...close)).toBeGreaterThan(2.8);
    // Glass above, and what is left of the pane.
    expect(shut.panes.length).toBeGreaterThan(open.panes.length + 4);
    expect(shut.walls.filter((p) => p.look === 'gloss' && (p.z ?? 0) > 1 && p.w < 0.2 && Math.abs(p.y + 4) < 0.1).length).toBeGreaterThan(8);
  });

  it('is narrow where one drives in and out, and wider inside', () => {
    const t = trackById('garden-6');
    const half = (x: number, y: number) => t.half[near('garden-6', x, y)]!;
    expect(half(12.9, 23.5)).toBeLessThan(1);
    expect(half(10.3, 15.1)).toBeLessThan(1);
    expect(half(11.6, 19.3)).toBeGreaterThan(1.3);
    expect(half(14, 31)).toBeGreaterThan(1.3);
  });

  it('lets cars through its door and not through its glass', () => {
    const drive = (x: number) => {
      const s = near('garden-6', 12.9, 25.2);
      const gate = trackById('garden-6').gateSample.findIndex((k) => k > s);
      let r = started('garden-6', { x, y: 25.2, h: -Math.PI / 2, vx: 0, vy: -4, lap: 1, nextGate: gate });
      for (let i = 0; i < 40; i++) r = step(r, { ...NO_INPUT, throttle: 1 });
      return me(r).y;
    };
    expect(drive(12.9)).toBeLessThan(22.6);
    expect(drive(10)).toBeGreaterThan(23.4);
  });
});

// Owner: "das Maisfeld sollte 50% oder mehr der Karte ausmachen".
describe('the maize field', () => {
  const t = trackById('field-6');
  const def = FIELD.tracks[0]!;
  const crop = FIELD.makeshift!.crop!;

  it('is maize for half of it and more, close to the road and never on it or in the brook', () => {
    expect(MAIZE).toBeGreaterThanOrEqual(0.5);
    const off = fromRoad(def);
    for (const [x, y] of crop.at) for (const [a, b] of [[0, 0], [crop.size, 0], [0, crop.size], [crop.size, crop.size]] as const) {
      expect(off(x + a, y + b), `${x} ${y}`).toBeGreaterThan(1);
      expect(waterDepth(t.ground!, x + a, y + b), `${x} ${y}`).toBe(0);
    }
    const rows = FIELD.props.filter((p) => p.shape === 'corn');
    expect(rows.length).toBeGreaterThan(500);
    for (const p of rows) expect(off(p.x, p.y)).toBeGreaterThan(0.25);
  });

  it('has no terrace and no house to start from, unlike the garden', () => {
    expect(GARDEN.props.some((p) => p.look === 'paving' && p.w > 10)).toBe(true);
    expect(FIELD.props.some((p) => p.look === 'paving' || p.look === 'plaster' && p.shape === 'box')).toBe(false);
  });

  it('has what was asked for: hens, bales, a ladder, a harvester that drives, the earth of a fox with its fox, one old tree', () => {
    const count = (shape: string) => FIELD.props.filter((p) => p.shape === shape).length;
    expect(count('hen')).toBeGreaterThan(6);
    expect(count('bale')).toBeGreaterThan(25);
    expect(count('stubble')).toBeGreaterThan(100);
    expect(FIELD.makeshift!.high!.filter((p) => p.shape === 'tree')).toHaveLength(1);
    expect(t.movers).toHaveLength(2);
    expect(FIELD.makeshift!.movers!.flatMap((m) => m.parts.flat()).some((p) => p.shape === 'fox')).toBe(true);
  });

  // Owner, 2027-01-01: "ich dachte eher an so etwas wie einen Fuchsbau. Also etwas kleines dunkles enges wo man durch kann oder muss."
  it('the road leads through the earth of the fox: long, low and narrow, but with room for a car', () => {
    const mounds = FIELD.makeshift!.covers!.flatMap((c) => c.props).filter((p) => p.shape === 'burrow');
    expect(mounds).toHaveLength(1);
    const mound = mounds[0]!;
    const inside = t.centre.map((c, i) => [c, t.half[i]!] as const).filter(([c]) => Math.abs(c[0] - mound.x) < mound.w / 2 && Math.abs(c[1] - mound.y) < 3);
    expect(inside.length).toBeGreaterThan(100);
    const [wide, high] = [BORE.half * mound.d, BORE.high * mound.h];
    expect(wide * 2).toBeLessThan(1.8);
    expect(high).toBeGreaterThan(0.9);
    expect(high).toBeLessThan(1.4);
    for (const [c, half] of inside) {
      expect(Math.abs(c[1] - mound.y)).toBeLessThan(0.15);
      expect(half).toBeLessThan(wide);
      expect(half).toBeGreaterThan(0.7);
    }
  });

  it('the ramp leads up to the loft, over the wall that stops everybody below, and out of its door', () => {
    const way = t.ways[0]!;
    const foot = way.track.raised!.findIndex((up, i) => up && i >= way.from);
    const [c, g] = [way.track.centre[foot]!, way.track.tangent[foot]!];
    let r = started('field-6', { x: c[0], y: c[1], h: Math.atan2(g[1], g[0]), vx: g[0] * 5, vy: g[1] * 5, way: 1, lap: 1, nextGate: way.track.gateSample.findIndex((k) => k > foot) });
    let [top, flown] = [0, 0];
    for (let i = 0; i < 260 && me(r).way; i++) {
      r = step(r, reference(r));
      const { x, y, boost, nextGate } = me(r);
      if (x < BARN.x1 && boost.z === 0) top = Math.max(top, whereIs(way.track, x, y, windowOf(way.track, nextGate)).level);
      if (x > BARN.x1) flown = Math.max(flown, boost.z);
      expect(me(r).out ?? 0).toBeLessThanOrEqual(0);
    }
    expect(top).toBeGreaterThan(LOFT.z - 0.05);
    expect(flown).toBeGreaterThan(1.5);
    expect(me(r).x).toBeGreaterThan(BARN.x1 + 6);
    // Down on the floor the same wall is one: the road knows it, the way above it does not.
    const meets = (track: typeof t, s: number) => track.windows![track.gateSample.findIndex((k) => k > s)]!.walls.some((w) => !w.round && Math.abs(w.ax - BARN.x1) < 0.1 && Math.abs(w.bx - BARN.x1) < 0.1 && Math.min(w.ay, w.by) < RAMP && Math.max(w.ay, w.by) > RAMP);
    expect(meets(t, near('field-6', 44, PASSAGE))).toBe(true);
    expect(meets(way.track, foot + 100)).toBe(false);
  });
});

describe('a car that has come to a stand against something', () => {
  it('with its foot down and its wheel straight it gets away by itself: in the nook of the barn\'s gate, at a bale beside the road', () => {
    for (const [x, y, h] of [[45.77, 12.07, 0.75], [51.6, 9.01, 0.5]] as const) {
      const t = trackById('field-6');
      let r = started('field-6', { x, y, h, lap: 1, nextGate: t.gateSample.findIndex((k) => k > near('field-6', x, 10.2) + 5) });
      let [far, still] = [0, 0];
      for (let i = 0; i < 360; i++) {
        r = step(r, { ...NO_INPUT, throttle: 1 });
        far = Math.max(far, Math.hypot(me(r).x - x, me(r).y - y));
        still = Math.hypot(me(r).vx, me(r).vy) < 0.4 && !me(r).out ? still + 1 : 0;
        expect(still, `${x} ${y}`).toBeLessThan(240);
      }
      expect(far, `${x} ${y}`).toBeGreaterThan(2);
    }
  });

  /** One moment of a car that stands there with its foot down, on the way to this gate. */
  const once = (id: string, x: number, y: number, h: number, nextGate: number, more: Partial<RaceState['cars'][number]> = {}) => me(step(started(id, { x, y, h, vx: 0, vy: 0, lap: 1, nextGate, ...more }), { ...NO_INPUT, throttle: 1 }));

  it('it slides only with its wheels on the ground, and not while it is being put back or lies on its roof', () => {
    const [x, y, h] = [51.6, 9.01, 0.5];
    const gate = trackById('field-6').gateSample.findIndex((k) => k > near('field-6', x, 10.2) + 5);
    const slid = (more: Partial<RaceState['cars'][number]> = {}) => {
      const c = once('field-6', x, y, h, gate, more);
      return Math.hypot(c.x - x, c.y - y);
    };
    const { boost } = me(started('field-6', {}));
    expect(slid()).toBeGreaterThan(0.008);
    // Free in front of it, with the bale at its side, nothing happens to it.
    expect(once('field-6', x, y, Math.PI / 2, gate).out ?? 0).toBe(0);
    expect(slid({ out: -20 })).toBeLessThan(0.004);
    expect(slid({ tip: 20 })).toBeLessThan(0.004);
    expect(slid({ boost: { ...boost, z: 0.4 } })).toBeLessThan(0.004);
  });

  it('sliding never pushes it into what stands beside it, and in a corner it is taken back', () => {
    const t = trackById('garden-6');
    for (const [x, y, h, gate] of [[32.742, 10.332, 2.58, 3], [35.209, 45.798, 3.65, 28], [15.125, 47.859, 1.49, 33], [21.811, 57.817, 2.36, 31]] as const) {
      const c = once('garden-6', x, y, h, gate);
      expect(c.out ?? 0).toBe(0);
      const gap = Math.min(...t.windows![gate]!.walls.map((w) => {
        const [ex, ey] = [w.bx - w.ax, w.by - w.ay];
        const f = Math.max(0, Math.min(1, ((c.x - w.ax) * ex + (c.y - w.ay) * ey) / (ex * ex + ey * ey || 1)));
        return Math.hypot(w.ax + ex * f - c.x, w.ay + ey * f - c.y);
      }));
      expect(gap, `${x} ${y}`).toBeGreaterThan(0.1595);
    }
    for (const [x, y, h, gate] of [[27.301, 31.776, 0.72, 56], [30.615, 25.372, 2.7, 57], [45.138, 12.877, 0.29, 6]] as const) expect(once('field-6', x, y, h, gate).out, `${x} ${y}`).toBe(OUT_SHORT - 1);
  });
});

// Owner: "Die Abkürzung sind teilweise extrem, sodass man zu erhebliche Vorsprünge erhält."
describe('the maize holds a car up', () => {
  const t = trackById('field-6');

  it('it is slower going than any other ground; the mound and the mill stand on grass', () => {
    const grounds = Object.entries(SURFACES);
    for (const [id, s] of grounds) if (id !== 'maize') expect(s.speed, id).toBeGreaterThan(SURFACES.maize.speed + 0.1);
    expect(wildGround(t, 63, 38).speed).toBeCloseTo(SURFACES.maize.speed * 0.8);
    expect(wildGround(t, 51.4, 60).speed).toBeCloseTo(SURFACES.grass.speed * 0.8);
    expect(wildGround(t, 79.5, 50).speed).toBeCloseTo(SURFACES.grass.speed * 0.8);
  });

  it('straight through it, from bend to bend, saves no more than a way does', () => {
    standStill('field-6');
    const [goal, to] = [1540, 1580];
    const sample = (r: RaceState) => nearestSample(t, me(r).x, me(r).y, windowOf(t, me(r).nextGate));
    const aim = t.path[goal]!;
    const ticks = (from: RaceState, cut: boolean): number => {
      let q = from;
      let there = !cut;
      for (let n = 0; n < 900; n++) {
        const c = me(q);
        there ||= Math.hypot(aim[0] - c.x, aim[1] - c.y) < 1.2;
        if (there && !c.way && sample(q) >= to) return n;
        const err = wrapAngle(Math.atan2(aim[1] - c.y, aim[0] - c.x) - c.h - c.w * 0.12);
        q = step(q, there ? reference(q, SKILLS.hard, 0) : { ...NO_INPUT, steer: Math.max(-1, Math.min(1, -err * 2.2)), throttle: 1 });
      }
      return Infinity;
    };
    const gains: number[] = [];
    let r = started('field-6', {});
    for (const from of [1120, 1140, 1160, 1180, 1200]) {
      while (sample(r) < from || sample(r) >= goal) r = step(r, reference(r, SKILLS.hard, 0));
      gains.push(ticks(r, false) - ticks(r, true));
    }
    // Some get through, some are set back; none gains more than a fortieth of a lap of 53 seconds.
    expect(gains.filter(Number.isFinite).length, `${gains}`).toBeGreaterThan(0);
    expect(Math.max(...gains), `${gains}`).toBeLessThan(80);
  });
});

describe('helpers for the land', () => {
  const track = trackById('field-6');
  const plan = FIELD.tracks[0]!;
  const off = fromRoad(plan);

  it('ground that differs lies in round or in square patches, the first one counts', () => {
    const land = { patches: [{ at: [10, 10], rx: 4, ry: 2, surface: 'mud' }, { at: [10, 10], rx: 6, ry: 5, surface: 'sand', square: true }] } as const;
    expect(patchAt(land, 10, 10)).toBe('mud');
    expect(patchAt(land, 13.9, 10)).toBe('mud');
    expect(patchAt(land, 13.5, 11.5)).toBe('sand');
    expect(patchAt(land, 15.9, 14.9)).toBe('sand');
    expect(patchAt(land, 4.1, 5.1)).toBe('sand');
    expect(patchAt(land, 16.1, 10)).toBeUndefined();
    expect(patchAt(land, 10, 15.1)).toBeUndefined();
    expect(patchAt({}, 10, 10)).toBeUndefined();
  });

  it('things line the road at their distance from its edge, turned to it, on the side they are put', () => {
    for (const side of [1, -1] as const) {
      const turns: number[] = [];
      const row = lining(plan, off, { from: 92, to: 102, side, gap: 0.8, every: 1, make: (i, turn) => (turns.push(turn), { shape: 'rock', w: 0.1 + i, d: 1, h: 1, colour: 1 }) });
      expect(row).toHaveLength(11);
      row.forEach((p, i) => {
        expect(p.w).toBeCloseTo(0.1 + i, 9);
        expect(off(p.x, p.y)).toBeCloseTo(0.8, 1);
        const s = near('field-6', p.x, p.y);
        const [c, g] = [track.centre[s]!, track.tangent[s]!];
        expect(Math.sign(-(p.x - c[0]) * g[1] + (p.y - c[1]) * g[0])).toBe(side);
        expect(Math.cos(turns[i]! - Math.atan2(c[1] - p.y, c[0] - p.x))).toBeGreaterThan(0.99);
      });
    }
  });

  it('rain stands in the potholes, and only there', () => {
    const wet = puddles(plan);
    const holes = plan.dents!.filter((d) => d.high < -0.1);
    expect(wet).toHaveLength(holes.length);
    wet.forEach((p, i) => {
      const [c, g] = [track.centre[holes[i]!.sample]!, track.tangent[holes[i]!.sample]!];
      expect(Math.hypot(c[0] - g[1] * holes[i]!.offset - p.x, c[1] + g[0] * holes[i]!.offset - p.y)).toBeLessThan(0.25);
      // Lower than the road around it, on whatever slope it lies.
      const around = [[0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]].reduce((sum, [a, b]) => sum + groundZ(track.ground!, p.x + a!, p.y + b!) / 4, 0);
      expect(groundZ(track.ground!, p.x, p.y)).toBeLessThan(around - 0.02);
    });
  });

  it('a wall counts as high as it is, if one asks for it', () => {
    const near = () => 1;
    const props = [{ shape: 'box', x: 1, y: 1, w: 2, d: 0.2, h: 1.9, colour: 1 }, { shape: 'tree', x: 5, y: 5, w: 3, d: 3, h: 4, colour: 1 }, { shape: 'box', x: 1, y: 4, z: 0.1, w: 2, d: 0.2, h: 3, colour: 1 }, { shape: 'box', x: 9, y: 9, z: 2, w: 1, d: 1, h: 1, colour: 1 }] as const;
    expect(solidOf(props, near).tops).toBeUndefined();
    const all = solidOf(props, near, 7, true);
    expect(all.blocks).toHaveLength(2);
    expect(all.tops).toEqual([1.9, 3.1]);
    // A mound with a way through it stops on both sides of the way.
    const mound = solidOf([{ shape: 'burrow', x: 10, y: 10, w: 8, d: 10, h: 3, colour: 1 }], near, 7, true);
    expect(mound.blocks).toHaveLength(2);
    expect(mound.tops).toEqual([3, 3]);
    for (const [, y0, , y1] of mound.blocks!) expect(Math.min(Math.abs(y0 - 10), Math.abs(y1 - 10))).toBeCloseTo(BORE.half * 10, 9);
  });
});
