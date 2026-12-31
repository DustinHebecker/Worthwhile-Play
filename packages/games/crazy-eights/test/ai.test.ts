import { shuffleCards, type Card } from '@wp/cards';
import { createRng } from '@wp/game-core';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { bestWish, decide, seenBy } from '../src/ai';
import { act, DEFAULTS, isLegal, SIGN_IDS, type MauState } from '../src/rules';
import { rngOf, runComputers } from '../src/table';
import { begin, lay } from './help';

const move = (s: MauState) => decide(seenBy(s, s.turn), rngOf(s));

describe('computer players', () => {
  it('see no card a person on their chair would not see', () => {
    fc.assert(fc.property(fc.nat(), fc.integer({ min: 2, max: 6 }), fc.constantFrom(...SIGN_IDS), fc.nat(30), fc.nat(), (seed, n, signs, steps, other) => {
      let s = begin(seed, n, { signs });
      for (let i = 0; i < steps && s.phase === 'play'; i++) s = act(s, move(s));
      if (s.phase !== 'play') return;
      // The same table with everything hidden dealt otherwise: other hands and the pack.
      const hidden = shuffleCards([...s.stock, ...s.hands.flatMap((h, i) => (i === s.turn ? [] : h))], createRng(other));
      let at = 0;
      const hands = s.hands.map((h, i) => (i === s.turn ? h : hidden.slice(at, (at += h.length))));
      const twin = { ...s, hands, stock: hidden.slice(at) };
      expect(seenBy(twin, s.turn)).toEqual(seenBy(s, s.turn));
      expect(move(twin)).toEqual(move(s));
    }), { numRuns: 60 });
  });
  it('only do what is allowed', () => {
    for (const level of ['easy', 'normal'] as const) for (let seed = 0; seed < 30; seed++) {
      let s = begin(seed, 2 + (seed % 5), { level, mau: true, signs: SIGN_IDS[seed % SIGN_IDS.length]! });
      while (s.phase === 'play') {
        const a = move(s);
        expect(isLegal(s, a)).toBe(true);
        s = act(s, a);
      }
      expect(s.log.some((e) => e.kind === 'forgot')).toBe(false);
    }
  });
  it('wait for their turn', () => {
    const s = begin(1, 3);
    expect(seenBy(s, 1).playable).toEqual([]);
    expect(seenBy(s, 2).next).toBe(5);
    expect(seenBy(s, 9).hand).toEqual([]);
  });
  it('play until a person is asked, and not on after the round', () => {
    const s = runComputers({ ...begin(4, 4, {}, 3), turn: 1 });
    expect(s.phase === 'over' || s.turn === 0).toBe(true);
    const persons = begin(4, 4);
    expect(runComputers(persons)).toBe(persons);
  });
});

describe('the normal one', () => {
  const card = (s: MauState) => (move(s) as { card?: Card }).card;
  it('keeps the card that always fits', () => {
    expect(card(lay(['JH 9H 8C', 'QC KC AC'], 'KH'))).toBe('9H');
    expect(card(lay(['JC 9D', 'QC KC AC'], 'KH'))).toBe('JC');
  });
  it('lays what it can follow itself', () => {
    expect(card(lay(['KC 9H QC TC', 'AD KD AC'], 'KH'))).toBe('KC');
  });
  it('stops a player who is almost out', () => {
    expect(card(lay(['9H 8H TH AH', 'QC KC', 'AD KD TD'], 'KH'))).toBe('8H');
    expect(card(lay(['9H TH 7H AH', 'QC KC', 'AD KD TD'], 'KH'))).toBe('7H');
    expect(card(lay(['9H 9C TH 7H', 'QC KC AC', 'AD KD TD'], 'KH'))).toBe('9H');
    expect(card(lay(['9H TH 7H AH', 'QC KC', 'AD KD TD'], 'KH', { draw: 'off' }))).toBe('9H');
    expect(card(lay(['9H TH 8H AH', 'QC KC', 'AD KD TD'], 'KH', { skip: false }))).toBe('9H');
  });
  it('plays twice when there are two', () => {
    expect(card(lay(['9H 9C 8H', 'QC KC AC'], 'KH'))).toBe('8H');
  });
  it('wishes for what it has most of', () => {
    expect(bestWish(DEFAULTS, ['9D', 'TD', '9S', 'JS', 'JS'] as Card[])).toBe('D');
    expect(move(lay(['JC 9D TD 9S', 'QC KC AC'], 'KH'))).toEqual({ kind: 'play', card: 'JC', mau: true, wish: 'D' });
    expect(move(lay(['JC', 'QC KC AC'], 'KH'))).toEqual({ kind: 'play', card: 'JC', mau: true });
  });
  it('draws when nothing fits and goes on', () => {
    const s = lay(['9C', 'QC KC AC'], 'KH', {}, 'AS');
    expect(move(s)).toEqual({ kind: 'draw' });
    expect(move(act(s, { kind: 'draw' }))).toEqual({ kind: 'keep' });
  });
});

describe('the easy one', () => {
  it('lays anything that fits, and wishes for a suit it has', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      const a = decide(seenBy(lay(['JH 9H 8C AH', 'QC KC AC'], 'KH', { level: 'easy' }), 0), createRng(seed));
      if (a.kind === 'play') seen.add(a.card);
      if (a.kind === 'play' && a.card === 'JH') expect(['H', 'C']).toContain(a.wish);
    }
    expect([...seen].sort()).toEqual(['9H', 'AH', 'JH']);
  });
});
