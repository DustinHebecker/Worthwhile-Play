import type { Adventure, Cond, Hotspot, TimeBlock, TimeNeeds, TimeRoom } from '../src';

/**
 * Twin-fan fixture for the checker's powers and capacity checks (design § 9.8, *Powers and capacity*, P15/P16): a
 * hall and a duct behind two marked fans. Fan A turns p0 → p1 → p2 → p3 (gap at p2), fan B q0 → q1 → q2 (gap at q1),
 * one step per beat each. Crawling in and on through takes two actions, both gaps open at each; a fan that turns
 * meanwhile pushes you back out (a room rule). So both gaps must stay open for two beats: hold both fans (capacity 2,
 * one power), or — when fan B cannot be held (`blockB`) — hold A and slow B (two powers; slowed, B stays at its gap
 * for two beats). Fan A can only be held.
 *
 * Built by a function (not at import), so a compile mutant fails tests instead of the import.
 */
export interface TwinOptions {
  /** The device's powers, granted from the start (default: hold only). */
  readonly powers?: readonly ('hold' | 'slow')[];
  /** The capacity flag's value at the start (default 2) and its max (default 3). */
  readonly capacity?: number;
  readonly max?: number;
  /** Fan B refuses hold (a `blocked` entry): hold A, slow B. */
  readonly blockB?: boolean;
  /**
   * A lever in the hall props fan A open (flag `propped`): entered propped, only fan B must be kept at its gap —
   * a second entry context that needs one power less and one unit of capacity less.
   */
  readonly prop?: boolean;
  readonly needs?: TimeNeeds;
}

const box = { x: 100, y: 100, w: 200, h: 200 };
const spot = (id: string, on: Hotspot['on'] = {}): Hotspot => ({ id, shape: box, on });
/** A control whose (placeholder) description is right in every state (checker rule P17). */
const control = (id: string, on: Hotspot['on']): Hotspot => ({ ...spot(id, on), timeless: true });
/** Both gaps open (fan A's also while propped). */
const gapsOf = (o: TwinOptions): Cond => {
  const a: Cond = { obj: 'fan-a', is: 'p2' };
  return { all: [o.prop === true ? { any: [a, { flag: 'propped' }] } : a, { obj: 'fan-b', is: 'q1' }] };
};
const FLAGS = { hold: 'p-hold', slow: 'p-slow' } as const;

export function twinRoom(o: TwinOptions = {}): TimeRoom {
  const gaps = gapsOf(o);
  const blocked: TimeBlock[] = o.blockB === true ? [{ power: 'hold' }] : [];
  return {
    id: 'twin',
    scene: 'duct',
    objects: [
      { id: 'fan-a', hs: 'fan-a', states: ['p0', 'p1', 'p2', 'p3'], next: { p0: 'p1', p1: 'p2', p2: 'p3', p3: 'p0' }, holdable: true },
      { id: 'fan-b', hs: 'fan-b', states: ['q0', 'q1', 'q2'], next: { q0: 'q1', q1: 'q2', q2: 'q0' }, holdable: true, scalable: true, ...(blocked.length > 0 ? { blocked } : {}) },
      { id: 'passage', hs: 'crawl', states: ['out', 'inside', 'through'], next: { out: 'out', inside: 'inside', through: 'through' } }
    ],
    rules: [{ when: { all: [{ obj: 'passage', is: 'inside' }, { not: gaps }] }, then: [{ obj: 'passage', to: 'out' }] }],
    stages: [{ goal: { obj: 'passage', is: 'through' }, solved: [{ go: 'hall' }] }],
    ...(o.needs ? { needs: o.needs } : {})
  };
}

export function twin(o: TwinOptions = {}): Adventure {
  const gaps = gapsOf(o);
  const granted = o.powers ?? ['hold'];
  const flags: Record<string, number> = { capacity: o.capacity ?? 2 };
  for (const p of granted) flags[FLAGS[p]] = 1;
  // Only granted powers exist (a power flag nothing sets would be an error).
  const powers = Object.fromEntries(granted.map((p) => [p, FLAGS[p]]));
  return {
    id: 'twin',
    contentVersion: 1,
    start: { scene: 'hall', flags },
    flags: { ...Object.fromEntries(granted.map((p) => [FLAGS[p], { max: 1 }])), capacity: { max: o.max ?? 3 }, ...(o.prop === true ? { propped: { max: 1 } } : {}) },
    items: [],
    clues: [],
    scenes: [
      {
        id: 'hall',
        region: 'station', timeless: true,
        hotspots: [
          spot('door', { use: [{ when: { not: { room: 'twin' } }, then: [{ go: 'duct' }] }] }),
          ...(o.prop === true ? [control('lever', { use: [{ when: { not: { flag: 'propped' } }, then: [{ set: 'propped', to: 1 }] }] })] : [])
        ]
      },
      {
        id: 'duct',
        region: 'station', timeless: true,
        hotspots: [
          spot('fan-a'),
          spot('fan-b'),
          control('crawl', {
            use: [
              { when: { all: [gaps, { obj: 'passage', is: 'inside' }] }, then: [{ obj: 'passage', to: 'through' }] },
              { when: { all: [gaps, { obj: 'passage', is: 'out' }] }, then: [{ obj: 'passage', to: 'inside' }] },
              {}
            ]
          }),
          spot('back', { use: [{ then: [{ go: 'hall' }] }] })
        ]
      }
    ],
    combinations: [],
    deductions: [],
    dialogues: [],
    goals: [{ id: 'twin', active: { not: { room: 'twin' } }, done: { room: 'twin' } }],
    chapters: [],
    endings: [{ id: 'through', when: { room: 'twin' } }],
    time: { capacity: 'capacity', powers, rooms: [twinRoom(o)] }
  };
}
