import { describe, expect, it } from 'vitest';
import { COLLECTIONS } from '../src/collections';
import { GAMES } from '../src/registry';
import type { SECTIONS } from '../src/sections';
import { cardOf, entriesOf, isSection, kindOf, LISTED, matches, RECOMMENDED } from '../src/sections';

const cards = [...new Set(GAMES.map((g) => cardOf(g.metadata.id)))].map((id) => ({ id, metadata: GAMES.find((g) => cardOf(g.metadata.id) === id)!.metadata }));
const ids = (section: (typeof SECTIONS)[number], favourites: string[] = []) => entriesOf(section, cards, favourites).map((c) => c.id);

describe('sections of the start page', () => {
  it('name only cards that exist, once each', () => {
    for (const id of LISTED) expect(cards.map((c) => c.id), id).toContain(id);
    expect(new Set(RECOMMENDED).size).toBe(RECOMMENDED.length);
    expect(cardOf('adventure-b')).toBe(COLLECTIONS[0]!.id);
    expect(cardOf('chess')).toBe('chess');
  });
  it('recommended begins with the large games and those the owner had put at the top', () => {
    expect(ids('recommended')).toEqual(RECOMMENDED);
    expect(ids('recommended').slice(0, 4)).toEqual(['relay-command', 'card-quest', 'nonogram', 'tower-defense']);
    for (const id of ids('big')) expect(ids('recommended'), id).toContain(id);
  });
  it('every card has exactly one kind, and none is lost', () => {
    const kinds = (['big', 'mini', 'learn', 'practice'] as const).map((k) => ids(k));
    expect(kinds.flat().sort()).toEqual(cards.map((c) => c.id).sort());
    for (const k of kinds) expect(k.length).toBeGreaterThan(7);
    expect(kindOf('a-new-game')).toBe('mini');
  });
  it('games for several people are found by what they say themselves', () => {
    expect(ids('together')).toEqual(expect.arrayContaining(['who-am-i', 'chess', 'connect-four', 'tic-tac-toe', 'stack-duel', 'relay-command']));
    expect(ids('together')).not.toContain('nonogram');
  });
  it('favourites stand in the player’s order, unknown ones are left out', () => {
    expect(ids('favourites', ['skat', 'gone', 'chess'])).toEqual(['skat', 'chess']);
    expect(ids('all')).toHaveLength(cards.length);
    expect([isSection('mini'), isSection('x'), isSection(null)]).toEqual([true, false, false]);
  });
});

describe('search', () => {
  it('finds words anywhere, without marks and capitals', () => {
    expect(matches('schatz', ['Schätzlabor'])).toBe(true);
    expect(matches('ÄTZ', ['Schatzlabor'])).toBe(true);
    expect(matches('zug wald', ['Waldzug', 'fährt'])).toBe(true);
    expect(matches('zug meer', ['Waldzug'])).toBe(false);
    expect(matches('  ', ['x'])).toBe(true);
    expect(matches('數', ['数独'])).toBe(false);
  });
});
