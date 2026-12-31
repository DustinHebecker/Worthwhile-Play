import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { areNames, cleanName, NAME_LENGTH, seatNames } from '../src/people';

const seat = (n: number) => `Player ${n}`;

describe('cleanName', () => {
  it('trims, joins white space and drops control and direction signs', () => {
    expect(cleanName('  Anna \n Maria ')).toBe('Anna Maria');
    expect(cleanName('\u202eevil\u2066')).toBe('evil');
    for (const v of [undefined, null, 7, {}, []]) expect(cleanName(v)).toBe('');
  });
  it('counts signs as people do, and keeps joined ones whole', () => {
    expect(cleanName('👨‍👩‍👧'.repeat(20))).toBe('👨‍👩‍👧'.repeat(NAME_LENGTH));
    expect(cleanName('क्षितिज')).toBe('क्षितिज');
    expect(cleanName('x'.repeat(40))).toHaveLength(NAME_LENGTH);
  });
});

describe('seatNames', () => {
  it('fills empty seats and tells equal names apart', () => {
    expect(seatNames(['Anna', '', 'anna', ' '], 3, 6, seat)).toEqual(['Anna', 'Player 2', 'anna 2', 'Player 4']);
    expect(seatNames(['Player 2', ''], 2, 4, seat)).toEqual(['Player 2', 'Player 2 2']);
    expect(seatNames(undefined, 2, 4, seat)).toEqual(['Player 1', 'Player 2']);
    expect(seatNames(['a', 'b', 'c'], 1, 2, seat)).toEqual(['a', 'b']);
  });
  it('always gives valid, different names within the limits, whatever is stored', () => {
    fc.assert(fc.property(fc.oneof(fc.anything(), fc.array(fc.oneof(fc.string({ unit: 'binary' }), fc.constantFrom('A', 'a', 'A 2', 'Player 1')))), fc.integer({ min: 1, max: 6 }), fc.integer({ min: 0, max: 6 }), (raw, min, more) => {
      const names = seatNames(raw, min, min + more, seat);
      expect(names.length).toBeGreaterThanOrEqual(min);
      expect(names.length).toBeLessThanOrEqual(min + more);
      expect(areNames(names, min, min + more)).toBe(true);
    }));
  });
});

describe('areNames', () => {
  it('refuses anything else', () => {
    for (const v of [null, 'ab', ['a'], ['a', 'a'], ['a', ''], ['a', 1], ['a', 'b', 'c', 'd'], ['a', 'x'.repeat(201)]]) expect(areNames(v, 2, 3)).toBe(false);
    expect(areNames(['a', 'b'], 2, 3)).toBe(true);
  });
});
