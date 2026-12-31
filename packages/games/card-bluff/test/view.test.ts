// @vitest-environment jsdom
import { cardLabel, rankOf, type Card } from '@wp/cards';
import { createRng, type GameModule } from '@wp/game-core';
import { createTestContext } from '@wp/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import game, { type BluffState } from '../src/index';
import { cleanOptions, dealRound, setUp, type Options } from '../src/rules';

const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`);
const press = (id: string) => {
  const el = q(id);
  if (!el) throw new Error(`no ${id}`);
  el.click();
};
const cards = () => [...document.querySelectorAll<HTMLElement>('.wp-hand-card')];
const pressed = () => cards().filter((c) => c.getAttribute('aria-pressed') === 'true').length;

function open(names = ['Anna', 'Ben', 'Cleo']) {
  let people: unknown = names;
  const ctx = createTestContext(game as GameModule<unknown>, 'en', undefined, { people: { get: () => people, set: (n) => void (people = n) } });
  const instance = game.create(ctx.context);
  instance.newGame({ seed: 11 });
  return { ctx, instance, state: () => instance.serialize(), people: () => people };
}
/** Anna begins; seed 11, dealt anew with these options. */
function given(options: Partial<Options> = {}, change: (s: BluffState) => void = () => undefined) {
  const g = open();
  const s = dealRound(setUp(11, ['Anna', 'Ben', 'Cleo'], cleanOptions(options)));
  change(s);
  g.instance.restore(s);
  return g;
}
const { t } = createTestContext(game as GameModule<unknown>).context;
/** On the page are only: the cards of `reader`, and those a doubt has turned over. */
function expectPrivate(s: BluffState, reader: number | null): void {
  const page = document.documentElement.outerHTML;
  const allowed = new Set<Card>([...(reader === null ? [] : (s.hands[reader] as Card[])), ...(s.shown?.cards ?? [])]);
  for (const c of [...s.pile, ...s.hands.flat()]) if (!allowed.has(c)) expect(page).not.toContain(`"${cardLabel(c, t)}"`);
}
beforeEach(() => document.body.replaceChildren());

describe('the start', () => {
  it('knows the people and the house rules of the last time', () => {
    const g = open();
    press('add-player');
    expect(g.people()).toEqual(['Anna', 'Ben', 'Cleo', 'Player 4']);
    const s = q<HTMLSelectElement>('claims')!;
    expect(s.value).toBe('up');
    s.value = 'same';
    s.dispatchEvent(new Event('change'));
    g.instance.newGame({ seed: 3, begin: true });
    expect(g.state().options.claims).toBe('same');
    press('deal');
    expect(g.state().names).toHaveLength(4);
    expect(q('handover')!.textContent).toContain('Anna');
  });
});

describe('a turn', () => {
  it('that is honest takes one press after “I am …”: the right cards are chosen already', () => {
    const g = given({ claims: 'up' }, (s) => {
      // Anna has at least one seven.
      const at = s.hands.findIndex((h) => h.some((c) => rankOf(c) === '7'));
      [s.hands[0], s.hands[at]] = [s.hands[at] as Card[], s.hands[0] as Card[]];
    });
    const sevens = g.state().hands[0]!.filter((c) => rankOf(c) === '7').length;
    press('i-am');
    expect(pressed()).toBe(sevens);
    expect(document.activeElement).toBe(q('lay'));
    press('lay');
    expect(g.state().said).toEqual([{ seat: 0, rank: '7', n: sevens }]);
    expect(cards()).toEqual([]);
    expect(q('claim')!.textContent).toBe(`Anna: ${sevens} × 7`);
    expect(g.ctx.saveRequests()).toBeGreaterThan(0);
  });
  it('that begins names any rank; no card or five cards are not taken', () => {
    const g = given();
    press('i-am');
    expect(pressed()).toBe(0);
    press('as-K');
    expect(g.state().said).toEqual([]);
    expect(q('mine')!.textContent).toContain('Choose one to 4 cards.');
    for (let i = 0; i < 5; i++) cards()[i]!.click();
    expect(pressed()).toBe(4);
    cards()[0]!.click();
    expect(pressed()).toBe(3);
    press('as-K');
    expect(g.state().said).toEqual([{ seat: 0, rank: 'K', n: 3 }]);
    expect(q('handover')!.textContent).toContain('Ben');
  });
  it('ignores the second tap of a double tap', () => {
    const g = given();
    press('i-am');
    cards()[0]!.click();
    const double = (id: string) => q(id)!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }));
    double('as-K');
    expect(g.state().said).toEqual([]);
    press('as-K');
    double('i-am');
    expect(cards()).toEqual([]);
  });
});

/** Anna lays her first card as a king. */
function claimed(options: Partial<Options> = {}, change?: (s: BluffState) => void) {
  const g = given(options, change);
  press('i-am');
  cards()[0]!.click();
  press('as-K');
  return g;
}

describe('doubting', () => {
  it('needs no handover: anybody presses, and the table says who called', () => {
    const g = claimed();
    press('doubt');
    expect(q('doubter-1')).toBeNull();
    press('back');
    expect(g.state().shown).toBeNull();
    press('doubt');
    press('doubter-3');
    const { shown } = g.state();
    expect(shown?.doubter).toBe(2);
    expect(q('shown')!.querySelector(`[aria-label="${cardLabel(shown!.cards[0]!, t)}"]`)).not.toBeNull();
    expect(q('shown')!.textContent).toContain(shown!.honest ? 'true' : 'bluff');
    expectPrivate(g.state(), null);
  });
  it('is still possible while the next hand is open; the hand goes first', () => {
    const g = claimed();
    press('i-am');
    expect(cards().length).toBeGreaterThan(0);
    press('stop-doubt');
    expect(cards()).toEqual([]);
    expectPrivate(g.state(), null);
    press('doubter-2');
    expect(g.state().doubts).toBe(1);
  });
  it('can be thought over with a look at the own cards', () => {
    const g = claimed();
    press('look');
    press('looker-3');
    expect(q('handover')!.textContent).toContain('Cleo');
    expectPrivate(g.state(), null);
    press('i-am');
    expect(cards()).toHaveLength(g.state().hands[2]!.length);
    expectPrivate(g.state(), 2);
    press('hide');
    expectPrivate(g.state(), null);
    expect(q('doubt')).not.toBeNull();
    expect(g.state().turn).toBe(1);
  });
  it('is asked for before the last cards win', () => {
    const last = (s: BluffState) => {
      const rest = s.hands[0]!.splice(1);
      s.hands[1]!.push(...rest);
    };
    const g = claimed({}, last);
    expect(q('i-am')).toBeNull();
    expect(q('last-word')!.textContent).toContain('Anna');
    press('believe');
    expect(q('over')!.textContent).toContain('Anna');
    expectPrivate(g.state(), null);
    press('next-round');
    expect(g.state()).toMatchObject({ phase: 'play', round: 2, turn: 1 });
  });
});

describe('nobody sees a card of others', () => {
  it.each([3, 6])('in a whole round of %i', (n) => {
    const g = open(['Anna', 'Ben', 'Cleo', 'Dora', 'Emil', 'Fee'].slice(0, n));
    press('deal');
    const rng = createRng(n);
    for (let step = 0; step < 3000 && g.state().phase === 'play'; step++) {
      expectPrivate(g.state(), null);
      expect(cards()).toEqual([]);
      if (q('doubt') && rng.int(0, 4) === 0) {
        press('doubt');
        expectPrivate(g.state(), null);
        rng.pick([...document.querySelectorAll<HTMLElement>('[data-testid^="doubter-"]')]).click();
      } else if (q('believe')) press('believe');
      else {
        press('i-am');
        const { turn } = g.state();
        expectPrivate(g.state(), turn);
        if (!pressed()) rng.pick(cards()).click();
        expectPrivate(g.state(), turn);
        press('lay');
      }
    }
    expect(g.state().phase).toBe('over');
    expectPrivate(g.state(), null);
  });
  it('after a pause or a reload, wherever the device was', () => {
    const g = claimed();
    press('i-am');
    g.instance.pause();
    expect(cards()).toEqual([]);
    expect(q('handover')!.textContent).toContain('Ben');
    press('look');
    press('looker-1');
    press('i-am');
    g.instance.pause();
    expect(cards()).toEqual([]);
    press('i-am');
    const saved = JSON.parse(JSON.stringify(g.state())) as BluffState;
    g.instance.restore(saved);
    expect(cards()).toEqual([]);
    expect(g.state()).toEqual(saved);
  });
});

describe('the end', () => {
  it('names all with the fewest cards, and the evening ends only when asked', () => {
    const g = given({}, (s) => {
      s.phase = 'over';
      s.winners = [1, 2];
    });
    expect(q('over')!.textContent).toContain('Ben and Cleo');
    press('stop');
    expect(g.ctx.results).toEqual([{ outcome: 'completed', stats: { rounds: 1 } }]);
    expect(q('next-round')).toBeNull();
  });
});
