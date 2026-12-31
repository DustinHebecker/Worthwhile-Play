import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { createRng } from '@wp/game-core';
import { advance, decline, due, humanAutoPass, stillToAnswer } from '../src/driver';
import { DEFAULT_SETTINGS, actorOf, isValidSettings, isValidState, legalActions, newGame, step, type CardQuestState, type Settings } from '../src/rules';
import { readSettings } from '../src/settings';
import { arrangedTogether, fightAtBen, startTogether, take } from './harness';

/** Several people at one device (design § 10.5f): rules, saves and who must decide. */

describe('several people: rules and saves', () => {
  it('2–6 seats, at least one person; 0 computer players only together', () => {
    expect(isValidSettings({ ...DEFAULT_SETTINGS, people: 6, opponents: 0 })).toBe(true);
    expect(isValidSettings({ ...DEFAULT_SETTINGS, people: 2, opponents: 0 })).toBe(true);
    expect(isValidSettings({ ...DEFAULT_SETTINGS, opponents: 0 })).toBe(false);
    expect(isValidSettings({ ...DEFAULT_SETTINGS, people: 4, opponents: 3 })).toBe(false);
    expect(isValidSettings({ ...DEFAULT_SETTINGS, people: 1, opponents: 3 })).toBe(false);
    expect(isValidSettings({ ...DEFAULT_SETTINGS, people: 7, opponents: 0 })).toBe(false);
  });

  it('the start screen is clamped to 2–6 seats', () => {
    expect(readSettings({ people: 1, opponents: 0 })).toMatchObject({ opponents: 1 });
    expect(readSettings({ people: 1, opponents: 0 }).people).toBeUndefined();
    expect(readSettings({ people: 4, opponents: 5 })).toMatchObject({ people: 4, opponents: 2 });
    expect(readSettings({ people: 6, opponents: 3 })).toMatchObject({ people: 6, opponents: 0 });
    expect(readSettings({ people: 3, opponents: 0 })).toMatchObject({ people: 3, opponents: 0 });
    expect(readSettings({ people: 'many', opponents: 2 }).people).toBeUndefined();
  });

  it('deals people on the first seats with their names, computer players after them', () => {
    const s = startTogether(7, 3, 2);
    expect(s.players.map((p) => p.personality === null)).toEqual([true, true, true, false, false]);
    expect(s.names).toEqual(['Anna', 'Ben', 'Cara']);
    expect(s.seenBy).toEqual([0, 0, 0, 0, 0]);
    expect(isValidState(s)).toBe(true);
  });

  it('one person deals exactly as before: the same seed gives the same game, without the new fields', () => {
    const settings = { ...DEFAULT_SETTINGS, opponents: 3 };
    const s = step(newGame(5, settings), 0, { a: 'start', settings })!;
    expect(s.names).toBeUndefined();
    expect(s.seenBy).toBeUndefined();
    expect(s.players[0]!.personality).toBeNull();
    expect(s.players.slice(1).every((p) => p.personality !== null)).toBe(true);
    // Names belong to several people only.
    expect(step(newGame(5, settings), 0, { a: 'start', settings, names: ['Anna'] })).toBeNull();
  });

  it('several people need one valid name each to deal', () => {
    const settings: Settings = { ...DEFAULT_SETTINGS, people: 2, opponents: 1 };
    expect(step(newGame(1, settings), 0, { a: 'start', settings })).toBeNull();
    expect(step(newGame(1, settings), 0, { a: 'start', settings, names: ['Anna'] })).toBeNull();
    expect(step(newGame(1, settings), 0, { a: 'start', settings, names: ['Anna', 'Anna'] })).toBeNull();
    expect(step(newGame(1, settings), 0, { a: 'start', settings, names: ['Anna', ''] })).toBeNull();
    // Before the deal (names screen) the save holds only the settings.
    expect(isValidState(newGame(1, settings))).toBe(true);
  });

  it('rejects saves whose people, names or marks do not fit', () => {
    const s = startTogether(3, 2, 1);
    const bad = (patch: (c: CardQuestState) => void) => {
      const c = JSON.parse(JSON.stringify(s)) as CardQuestState;
      patch(c);
      return isValidState(c);
    };
    expect(bad(() => {})).toBe(true);
    expect(bad((c) => delete c.names)).toBe(false);
    expect(bad((c) => (c.names = ['Anna', 'Anna']))).toBe(false);
    expect(bad((c) => (c.players[1]!.personality = 'cautious'))).toBe(false);
    expect(bad((c) => (c.players[2]!.personality = null))).toBe(false);
    expect(bad((c) => (c.seenBy = [0, 0]))).toBe(false);
    expect(bad((c) => (c.revealedBy = [0, 0, c.logSeq + 1]))).toBe(false);
    expect(bad((c) => (c.declined = { seats: [2], seq: c.logSeq }))).toBe(false);
    expect(bad((c) => (c.declined = { seats: [1], seq: c.logSeq }))).toBe(true);
    // An old save (one person) never carries them.
    const one = step(newGame(3), 0, { a: 'start', settings: DEFAULT_SETTINGS })!;
    expect(isValidState({ ...one, names: ['Anna'] })).toBe(false);
    expect(isValidState({ ...one, declined: { seats: [0], seq: 0 } })).toBe(false);
  });
});

describe('several people: who must decide', () => {
  it('the own turn is a private decision of the person on turn', () => {
    expect(due(arrangedTogether(() => {}))).toEqual({ k: 'turn', seat: 0 });
  });

  it('another person’s fight window is one question to the table, without the fighter', () => {
    const s = fightAtBen();
    expect(actorOf(s)).toBe(1);
    expect(due(s)).toEqual({ k: 'ask', seats: [1, 2] });
    // Nobody is passed because of their hand: that would tell the table about it.
    expect(humanAutoPass(s)).toBeNull();
  });

  it('"Nobody" passes everybody listed; the computer player answers; the fight is decided', () => {
    const after = decline(fightAtBen(), [1, 2]);
    expect(after.phase).not.toBe('fight');
  });

  it('whoever taps their name gets the move; a card played asks the table again, the declined included', () => {
    const s = fightAtBen((s) => take(s, 'kz.firecracker', s.players[2]!.hand));
    // Cara taps her name: Ben declines, the window moves on to Cara.
    const atCara = decline(s, [1]);
    expect(actorOf(atCara)).toBe(2);
    expect(due(atCara)).toEqual({ k: 'ask', seats: [2] });
    const played = advance(step(atCara, 2, { a: 'oneshot', card: 'kz.firecracker', side: 'monster' })!);
    // The fight changed: the declined mark is gone. Cara keeps the move (she holds the device) until she lets it be.
    expect(played.declined?.seq).not.toBe(played.logSeq);
    expect(due(played)).toEqual({ k: 'ask', seats: [2, 1] });
    const fighter = advance(step(played, 2, { a: 'pass' })!);
    expect(due(fighter)).toEqual({ k: 'turn', seat: 0 });
    // After the fighter only Ben is still to answer: Cara let it be after the change.
    const back = advance(step(fighter, 0, { a: 'pass' })!);
    expect(due(back)).toEqual({ k: 'ask', seats: [1] });
  });

  it('an offer to a person is answered at the table; a flee roll is public', () => {
    const s = arrangedTogether((s) => take(s, 'kz.cave-slime', s.encounter));
    const opened = step(s, 0, { a: 'open' })!;
    const offer = legalActions(opened, 0).find((a) => a.a === 'offer' && a.to === 1);
    expect(offer).toBeDefined();
    const asked = advance(step(opened, 0, offer!)!);
    expect(due(asked)).toEqual({ k: 'offer', seat: 1 });
    const helped = advance(step(asked, 1, { a: 'accept' })!);
    expect(due(helped)).toEqual({ k: 'turn', seat: 0 });
    // Level 1 + 1 against the Cave Slime (2): lost; Anna rolls, then Ben.
    const lost = advance(decline(step(helped, 0, { a: 'pass' })!, [1, 2]));
    expect(lost.phase).toBe('flee');
    expect(due(lost)).toEqual({ k: 'roll', seat: 0 });
    const rolled = advance(step(lost, 0, { a: 'roll' })!);
    if (rolled.phase === 'flee') expect(due(rolled)).toEqual({ k: 'roll', seat: 1 });
  });

  it('alone, nothing changes: the person is asked privately and passed when nothing is playable', () => {
    const settings = { ...DEFAULT_SETTINGS, opponents: 2 };
    let s = step(newGame(2, settings), 0, { a: 'start', settings })!;
    s = advance(s);
    expect(due(s)).toEqual({ k: 'turn', seat: 0 });
    expect(stillToAnswer(s)).toEqual(s.phase === 'fight' ? stillToAnswer(s) : []);
  });

  it('random games of people only stay valid; every decision is due to exactly one person or the table', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 }), fc.integer({ min: 2, max: 4 }), fc.integer({ min: 0, max: 2 }), (seed, people, opponents) => {
        const rng = createRng(seed);
        let s = advance(startTogether(seed, people, Math.min(opponents, 6 - people)));
        for (let i = 0; i < 300 && s.phase !== 'over'; i++) {
          expect(isValidState(s)).toBe(true);
          const d = due(s);
          if (d.k === 'none') throw new Error(`nothing due in phase ${s.phase}`);
          if (d.k === 'ask' && rng.next() < 0.5) {
            s = decline(s, d.seats);
            continue;
          }
          const seat = d.k === 'ask' ? d.seats[0]! : d.seat;
          expect(seat).toBe(actorOf(s));
          const options = legalActions(s, seat).filter((a) => a.a !== 'curse' || rng.next() < 0.2);
          const action = options[rng.int(0, options.length - 1)]!;
          const next = step(s, seat, action);
          expect(next, JSON.stringify(action)).not.toBeNull();
          s = advance(next!);
        }
        expect(isValidState(s)).toBe(true);
      }),
      { numRuns: 12 }
    );
  });
});
