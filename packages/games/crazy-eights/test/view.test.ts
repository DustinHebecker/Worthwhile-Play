// @vitest-environment jsdom
import { cardLabel, type Card } from '@wp/cards';
import type { GameModule } from '@wp/game-core';
import { createTestContext, type TestContextExtras } from '@wp/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import game, { type MauState } from '../src/index';
import { lay } from './help';

const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`);
const press = (id: string) => {
  const el = q(id);
  if (!el) throw new Error(`no ${id}`);
  el.click();
};
const cards = () => [...document.querySelectorAll<HTMLElement>('.wp-hand-card')];
const free = () => cards().filter((c) => c.getAttribute('aria-disabled') !== 'true');
const lie = (label: string) => cards().find((c) => c.getAttribute('aria-label') === label)?.click();

function open(names: string[], extras: TestContextExtras = {}) {
  let people: unknown = names;
  const ctx = createTestContext(game as GameModule<unknown>, 'en', undefined, { people: { get: () => people, set: (n) => void (people = n) }, ...extras });
  const instance = game.create(ctx.context);
  instance.newGame({ seed: 11 });
  return { ctx, instance, state: () => instance.serialize(), people: () => people };
}
/** Puts a given table before the people, as after a reload. */
function given(state: MauState, names: string[], computers: number[] = []) {
  const g = open(names);
  g.instance.restore({ ...state, seats: names.map((name, i) => ({ name, computer: computers.includes(i) })) });
  return g;
}
/** Cards nobody may read on the page now: other hands, the pack, and, before “I am …”, every hand. */
function secrets(s: MauState, opened: boolean): Card[] {
  const shownOnce = new Set(s.log.flatMap((e) => (e.kind === 'play' ? [e.card] : [])));
  const hidden = [...s.stock, ...s.hands.flatMap((h, i) => (opened && i === s.turn ? [] : h))];
  return hidden.filter((c) => !shownOnce.has(c));
}
const { t } = createTestContext(game as GameModule<unknown>).context;
function expectPrivate(s: MauState): void {
  const page = document.documentElement.outerHTML;
  for (const c of secrets(s, q('mine') !== null || q('wish') !== null)) expect(page).not.toContain(cardLabel(c, t));
}
beforeEach(() => document.body.replaceChildren());

describe('the start', () => {
  it('knows the people of the last time: two presses to the first hand', () => {
    const g = open(['Anna', 'Ben', 'Cleo']);
    press('deal');
    expect(g.state().seats.map((s) => s.name)).toEqual(['Anna', 'Ben', 'Cleo']);
    expect(q('handover')?.textContent).toContain('Anna');
    press('i-am');
    expect(cards().length).toBeGreaterThanOrEqual(5);
  });
  it('gives a single person computers to play with, and no handover', () => {
    const g = open(['Anna']);
    expect(g.state().seats.map((s) => s.computer)).toEqual([false, true, true]);
    press('deal');
    expect(q('handover')).toBeNull();
    expect(q('mine')).not.toBeNull();
  });
  it('remembers names, computers and house rules', () => {
    const g = open(['Anna', 'Ben']);
    press('add-player');
    expect(g.state().seats).toHaveLength(3);
    expect(g.people()).toEqual(['Anna', 'Ben', 'Player 3']);
    const set = (id: string, value: string) => {
      const s = q<HTMLSelectElement>(id)!;
      s.value = value;
      s.dispatchEvent(new Event('change'));
    };
    set('computers', '2');
    set('start-cards', '7');
    set('signs', 'mau');
    q<HTMLInputElement>('mau')!.click();
    q<HTMLInputElement>('skip')!.click();
    expect(g.state().seats.filter((s) => s.computer)).toHaveLength(2);
    expect(g.state().options).toMatchObject({ start: 7, signs: 'mau', mau: true, skip: false });
    expect(document.activeElement).toBe(q('skip'));
    g.instance.newGame({ seed: 5, begin: true });
    expect(g.state().options).toMatchObject({ start: 7, signs: 'mau', mau: true, skip: false });
    expect(g.state().seats).toHaveLength(5);
  });
  it('offers the small pack only when it is enough', () => {
    open(['Anna', 'Ben']);
    const small = () => q('deck')!.querySelector<HTMLOptionElement>('option[value="32"]')!.disabled;
    expect(small()).toBe(true);
    const s = q<HTMLSelectElement>('signs')!;
    s.value = 'mau';
    s.dispatchEvent(new Event('change'));
    expect(small()).toBe(false);
  });
});

describe('nobody sees a card of others', () => {
  it.each([[['Anna', 'Ben'], 0], [['Anna', 'Ben', 'Cleo'], 0], [['Anna', 'Ben'], 2]] as const)('in whole rounds of %j with %i computers', (names, computers) => {
    const g = open([...names]);
    if (computers) {
      const s = q<HTMLSelectElement>('computers')!;
      s.value = String(computers);
      s.dispatchEvent(new Event('change'));
    }
    press('deal');
    for (let step = 0; step < 400 && g.state().phase === 'play'; step++) {
      expectPrivate(g.state());
      const turn = g.state().turn;
      if (q('i-am')) {
        expect(q('handover')!.textContent).toContain(g.state().seats[turn]!.name);
        expect(cards()).toEqual([]);
        press('i-am');
      } else if (q('wish')) press(`wish-${'CSHD'[step % 4]}`);
      else if (free().length) free()[step % free().length]!.click();
      else press('keep');
      expectPrivate(g.state());
      // Another person is next: the hand has gone already.
      if (g.state().phase === 'play' && g.state().turn !== turn) expect(q('handover')).not.toBeNull();
    }
    expect(g.state().phase).toBe('over');
    expect(cards()).toEqual([]);
  });
  it('after a pause, a reload, or on coming back to a wish', () => {
    const g = given(lay(['JC 9D 8D', '7C KC'], 'KH'), ['Anna', 'Ben']);
    press('i-am');
    lie('Jack of Clubs');
    expect(q('wish')).not.toBeNull();
    g.instance.pause();
    expect(q('handover')).not.toBeNull();
    expectPrivate(g.state());
    press('i-am');
    expect(cards()).toHaveLength(3);
    const saved = JSON.parse(JSON.stringify(g.state())) as MauState;
    g.instance.restore(saved);
    expect(q('handover')).not.toBeNull();
    expect(g.state()).toEqual(saved);
  });
});

describe('a turn', () => {
  it('takes two presses', () => {
    const g = given(lay(['9H 8D AS', '7C KC'], 'KH'), ['Anna', 'Ben']);
    press('i-am');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('9 of Hearts');
    lie('8 of Diamonds');
    expect(g.state().turn).toBe(0);
    lie('9 of Hearts');
    expect(g.state().turn).toBe(1);
    expect(q('since')!.textContent).toBe('Anna: 9 of Hearts');
    expect(g.ctx.saveRequests()).toBeGreaterThan(0);
  });
  it('in which nothing fits takes two presses as well', () => {
    const g = given(lay(['9C 8D', '7C KC'], 'KH', {}, 'AS'), ['Anna', 'Ben']);
    press('i-am');
    expect(q('fresh')!.querySelector('[aria-label="Ace of Spades"]')).not.toBeNull();
    expect(document.activeElement).toBe(q('keep'));
    press('keep');
    expect(g.state().turn).toBe(1);
    expect(q('handover')!.textContent).toContain('Ben');
  });
  it('lets a drawn card be kept although it fits', () => {
    const g = given(lay(['9H 8D', '7C KC'], 'KH', {}, 'AH'), ['Anna', 'Ben']);
    press('i-am');
    press('draw');
    expect(free().map((c) => c.getAttribute('aria-label'))).toEqual(['Ace of Hearts']);
    press('keep');
    expect(g.state().hands[0]).toHaveLength(3);
  });
  it('ignores the second tap of a double tap', () => {
    const g = given(lay(['9H 8D', '7C KC'], 'KH'), ['Anna', 'Ben']);
    press('i-am');
    free()[0]!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }));
    expect(g.state().turn).toBe(0);
    lie('9 of Hearts');
    q('i-am')!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }));
    expect(q('handover')).not.toBeNull();
  });
  it('asks for a suit after the card that wishes, but not when it is the last', () => {
    const g = given(lay(['JC 9D', '7C KC'], 'KH'), ['Anna', 'Ben']);
    press('i-am');
    lie('Jack of Clubs');
    press('wish-back');
    expect(cards()).toHaveLength(2);
    lie('Jack of Clubs');
    press('wish-S');
    expect(g.state().wish).toBe('S');
    expect(q('wished')!.textContent).toContain('Spades');
    document.body.replaceChildren();
    const last = given(lay(['JC', '7C KC'], 'KH'), ['Anna', 'Ben']);
    press('i-am');
    lie('Jack of Clubs');
    expect(last.state().phase).toBe('over');
  });
  it('goes on with the same hand when the other one misses a turn', () => {
    given(lay(['8H 9H 9D', '7C KC'], 'KH'), ['Anna', 'Ben']);
    press('i-am');
    lie('8 of Hearts');
    expect(q('mine')).not.toBeNull();
    expect(cards()).toHaveLength(2);
  });
  it('with cards due offers to pass them on or to take them', () => {
    const g = given(lay(['7D 9C 9D', '7C KC'], '7H', {}, '', { due: 2 }), ['Anna', 'Ben']);
    expect(q('due')!.textContent).toBe('Cards to take: 2');
    press('i-am');
    expect(q('draw')!.textContent).toBe('Take 2');
    press('draw');
    expect(q('say')!.textContent).toContain('2');
    expect(free()).toEqual([]);
    press('keep');
    expect(g.state().hands[0]).toHaveLength(5);
  });
  it('asks for “Last card!” only when the table wants it', () => {
    const g = given(lay(['9H 8D', '7C KC'], 'KH', { mau: true }), ['Anna', 'Ben']);
    press('i-am');
    press('say-mau');
    expect(q('say-mau')!.getAttribute('aria-pressed')).toBe('true');
    lie('9 of Hearts');
    expect(g.state().hands[0]).toEqual(['8D']);
    press('i-am');
    expect(q('say-mau')?.getAttribute('aria-pressed')).toBe('false');
  });
});

describe('alone against computers', () => {
  it('never hides the hand and tells what the others did', () => {
    const g = given(lay(['9H 8D AS', '7C KC 9C', 'QD QS TC'], 'KH'), ['Anna', 'Computer 1', 'Computer 2'], [1, 2]);
    expect(q('handover')).toBeNull();
    lie('9 of Hearts');
    expect(g.state().turn === 0 || g.state().phase === 'over').toBe(true);
    expect(q('since')!.children.length).toBeGreaterThan(1);
    g.instance.pause();
    expect(q('mine')).not.toBeNull();
    expectPrivate(g.state());
  });
  it('plays whole rounds', () => {
    const g = open(['Anna']);
    press('deal');
    for (let i = 0; i < 300 && g.state().phase === 'play'; i++) {
      expectPrivate(g.state());
      if (q('wish')) press('wish-H');
      else if (free().length) free()[0]!.click();
      else press('keep');
    }
    expect(g.state().phase).toBe('over');
  });
});

describe('the end of a round', () => {
  it('offers another round with the same people in one press, and ends only when asked', () => {
    const g = given(lay(['9H', '7C KC'], 'KH'), ['Anna', 'Ben']);
    press('i-am');
    lie('9 of Hearts');
    expect(q('over')!.textContent).toContain('Anna');
    expect(g.ctx.results).toEqual([]);
    press('next-round');
    expect(g.state()).toMatchObject({ phase: 'play', round: 2, starter: 1 });
    expect(q('handover')!.textContent).toContain('Ben');
    g.instance.restore({ ...g.state(), phase: 'over', winners: [0] });
    press('stop');
    expect(g.ctx.results).toEqual([{ outcome: 'completed', stats: { rounds: 2 } }]);
    expect(q('next-round')).toBeNull();
  });
  it('names all with the fewest cards when the pack is used up', () => {
    const s = lay(['9H AS', '7C KC', 'AD AC QS'], 'KH');
    given({ ...s, phase: 'over', winners: [0, 1] }, ['Anna', 'Ben', 'Cleo']);
    expect(q('over')!.textContent).toContain('Anna and Ben');
  });
});
