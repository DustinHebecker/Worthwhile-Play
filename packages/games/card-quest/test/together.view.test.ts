// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from 'vitest';
import { createTestContext } from '@wp/testing';
import type { GameModule } from '@wp/game-core';
import game, { type CardQuestState } from '../src/index';
import { advance, due } from '../src/driver';
import { DEFAULT_SETTINGS, newGame, step } from '../src/rules';
import { arrangedTogether, fightAtBen, take } from './harness';

/** Several people at one device in the page (design § 10.5f, ADR 0025): nobody's cards before "I am …". */

const q = (root: HTMLElement, id: string) => root.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);

function open(names: unknown = ['Anna', 'Ben', 'Cara']) {
  let kept: unknown = names;
  const ctx = createTestContext(game as GameModule<unknown>, 'en', undefined, { people: { get: () => kept, set: (n) => (kept = [...n]) } });
  const instance = game.create(ctx.context as never);
  return { ctx, instance, root: ctx.context.root, kept: () => kept };
}

/** No card of any person's hand is in the page: no hand, no tile, no detail of it. */
function noHandInPage(root: HTMLElement, state: CardQuestState): void {
  expect(q(root, 'hand')).toBeNull();
  expect(q(root, 'mine')).toBeNull();
  const shown = new Set([...root.querySelectorAll<HTMLElement>('[data-card]')].map((el) => el.dataset.card));
  const fight = new Set(state.fight?.monsters.map((m) => m.card) ?? []);
  for (const p of state.players) for (const c of p.hand) if (!fight.has(c)) expect(shown.has(c), c).toBe(false);
}

describe('several people at one device', () => {
  beforeAll(async () => {
    await game.preload?.('en');
  });

  it('names first (the last names of this device filled in), then "Deal", then the handover — no hand before "I am …"', () => {
    const { instance, root, kept } = open(['Anna', 'Ben', 'Cara', 'Dana']);
    instance.newGame({ seed: 3, settings: { people: 2, opponents: 1 } });
    expect(instance.serialize().phase).toBe('setup');
    expect(q(root, 'names')).not.toBeNull();
    expect(q(root, 'player-1')!.value).toBe('Anna');
    expect(q(root, 'player-2')!.value).toBe('Ben');
    expect(q(root, 'player-3')).toBeNull();
    expect(q(root, 'seats')!.textContent).toBe('At the table: people 2 · computer players 1');
    expect(q(root, 'clamped')).toBeNull();
    q(root, 'deal')!.click();
    const s = instance.serialize();
    expect(s.names).toEqual(['Anna', 'Ben']);
    // The other names of this device stay for games with more people.
    expect(kept()).toEqual(['Anna', 'Ben', 'Cara', 'Dana']);
    const d = due(s);
    expect(d.k).toBe('turn');
    const seat = (d as { seat: number }).seat;
    expect(root.querySelector('.cq')!.getAttribute('data-view')).toBe('table');
    expect(q(root, 'handover')!.textContent).toContain(s.names![seat]!);
    noHandInPage(root, s);
    q(root, 'i-am')!.click();
    expect(root.querySelector('.cq')!.getAttribute('data-view')).toBe('private');
    expect(q(root, 'hand')).not.toBeNull();
    expect(q(root, `player-${seat}`)!.textContent).toContain('You');
    instance.dispose();
  });

  it('a reload, and a pause, start at the handover again', () => {
    const { instance, root } = open();
    instance.restore(arrangedTogether((s) => take(s, 'kz.firecracker', s.players[0]!.hand)));
    noHandInPage(root, instance.serialize());
    q(root, 'i-am')!.click();
    expect(root.querySelector('[data-card="kz.firecracker"]')).not.toBeNull();
    instance.pause();
    noHandInPage(root, instance.serialize());
    q(root, 'i-am')!.click();
    const saved = instance.serialize();
    instance.dispose();
    const again = open();
    again.instance.restore(saved);
    expect(q(again.root, 'handover')).not.toBeNull();
    noHandInPage(again.root, saved);
    again.instance.dispose();
  });

  it('the names screen comes back after a reload before the deal', () => {
    const { instance, root } = open();
    instance.newGame({ seed: 5, settings: { people: 3, opponents: 0 } });
    const saved = instance.serialize();
    instance.dispose();
    const again = open();
    again.instance.restore(saved);
    expect(again.instance.serialize().phase).toBe('setup');
    expect(q(again.root, 'names')).not.toBeNull();
    expect(q(again.root, 'seats')!.textContent).toContain('computer players 0');
    q(again.root, 'deal')!.click();
    expect(again.instance.serialize().players).toHaveLength(3);
    again.instance.dispose();
    void root;
  });

  it('the fight question: names and "Nobody" on the table, nobody’s cards in the page', () => {
    const { instance, root } = open();
    instance.restore(fightAtBen((s) => take(s, 'kz.firecracker', s.players[2]!.hand)));
    const s = instance.serialize();
    expect(q(root, 'ask-1')!.textContent).toBe('Ben');
    expect(q(root, 'ask-2')!.textContent).toBe('Cara');
    expect(q(root, 'ask-0')).toBeNull();
    // Every person is a name, none greyed out; "Nobody" is the main button.
    expect(q(root, 'ask-1')!.disabled).toBe(false);
    expect(q(root, 'ask-nobody')!.classList.contains('primary')).toBe(true);
    expect(q(root, 'next')!.textContent).toContain('Anna is fighting');
    noHandInPage(root, s);
    q(root, 'ask-nobody')!.click();
    expect(instance.serialize().phase).not.toBe('fight');
  });

  it('whoever taps their name takes the device, then sees their cards and plays or lets it be', () => {
    const { instance, root } = open();
    instance.restore(fightAtBen((s) => take(s, 'kz.firecracker', s.players[2]!.hand)));
    q(root, 'ask-2')!.click();
    expect(q(root, 'handover')!.textContent).toContain('Cara');
    noHandInPage(root, instance.serialize());
    q(root, 'i-am')!.click();
    expect(root.querySelector('[data-card="kz.firecracker"]')).not.toBeNull();
    expect(q(root, 'pass')).not.toBeNull();
    q(root, 'pass')!.click();
    // Everybody let it be: Anna (level 1) lost against the Cave Slime (2) and rolls at the table; Cara's cards are gone.
    expect(instance.serialize().phase).toBe('flee');
    expect(q(root, 'roll')!.textContent).toContain('Anna');
    noHandInPage(root, instance.serialize());
    q(root, 'roll')!.click();
    expect(instance.serialize().fight === null || instance.serialize().phase === 'flee').toBe(true);
  });

  it('an offer is answered at the table, or after a look at the own cards', () => {
    const s = arrangedTogether((s) => take(s, 'kz.cave-slime', s.encounter));
    const opened = step(s, 0, { a: 'open' })!;
    const asked = advance(step(opened, 0, { a: 'offer', to: 1, terms: { t: 'loot', n: 1 } })!);
    const { instance, root } = open();
    instance.restore(asked);
    expect(q(root, 'offer-text')!.textContent).toContain('Anna asks Ben for help');
    noHandInPage(root, asked);
    q(root, 'offer-look')!.click();
    expect(q(root, 'handover')!.textContent).toContain('Ben');
    noHandInPage(root, asked);
    q(root, 'i-am')!.click();
    expect(q(root, 'hand')).not.toBeNull();
    q(root, 'accept')!.click();
    expect(instance.serialize().fight!.helper).toBe(1);
    // At the table, without looking:
    const again = open();
    again.instance.restore(asked);
    q(again.root, 'decline')!.click();
    expect(again.instance.serialize().fight!.helper).toBeNull();
  });

  it('a curse on Ben is shown to Ben when he takes the device, not to Anna', () => {
    const { instance, root } = open();
    instance.restore(arrangedTogether((s) => {
      take(s, 'kz.beard-in-hedge', s.players[0]!.hand);
      s.players[1]!.level = 3;
    }));
    q(root, 'i-am')!.click();
    q(root, 'card-kz.beard-in-hedge')!.click();
    q(root, 'act-curse-1')!.click();
    expect(instance.serialize().players[1]!.level).toBe(2);
    // Anna sees no reveal of her own curse; she goes on with her turn.
    expect(q(root, 'reveal')).toBeNull();
    // Anna ends her turn quickly: peek around the corner is not needed for the test, so jump to Ben's turn in the save.
    const saved = instance.serialize();
    const bens = { ...saved, active: 1, phase: 'prepare' as const };
    instance.restore(bens);
    q(root, 'i-am')!.click();
    expect(q(root, 'reveal')!.textContent).toContain('Anna');
    q(root, 'reveal-continue')!.click();
    expect(q(root, 'reveal')).toBeNull();
    expect(instance.serialize().revealedBy![1]).toBe(instance.serialize().logSeq);
    instance.dispose();
  });

  it('after the table had the device, the same person’s cards come back only after "I am …" again', () => {
    const { instance, root } = open();
    instance.restore(arrangedTogether((s) => {
      take(s, 'kz.cave-slime', s.encounter);
      take(s, 'kz.firecracker', s.players[0]!.hand);
      s.players[0]!.level = 5;
    }));
    q(root, 'i-am')!.click();
    q(root, 'open')!.click();
    expect(q(root, 'hand')).not.toBeNull();
    q(root, 'pass')!.click();
    // The table is asked: Anna's cards leave the page.
    noHandInPage(root, instance.serialize());
    q(root, 'ask-nobody')!.click();
    // Anna (level 5) beat the Cave Slime; her turn goes on, but only after the handover.
    expect(instance.serialize().phase).toBe('end');
    expect(q(root, 'handover')!.textContent).toContain('Anna');
    noHandInPage(root, instance.serialize());
    instance.dispose();
  });

  it('a clamped number of computer players is said, never changed silently', () => {
    const { instance, root } = open();
    instance.newGame({ seed: 6, settings: { people: 4, opponents: 5 } });
    expect(instance.serialize().settings).toMatchObject({ people: 4, opponents: 2 });
    expect(q(root, 'clamped')!.textContent).toContain('5 → 2');
    q(root, 'deal')!.click();
    expect(q(root, 'clamped')).toBeNull();
    expect(q(root, 'seats')!.textContent).toContain('people 4');
    // Alone with no computer player: one joins, and the page says so.
    instance.newGame({ seed: 6, settings: { people: 1, opponents: 0 } });
    expect(instance.serialize().settings.opponents).toBe(1);
    expect(q(root, 'clamped')!.textContent).toContain('0 → 1');
    instance.dispose();
  });

  it('alone everything is as before: no names, no handover', () => {
    const ctx = createTestContext(game as GameModule<unknown>, 'en');
    const instance = game.create(ctx.context as never);
    instance.newGame({ seed: 4, settings: { opponents: 2 } });
    const root = ctx.context.root;
    expect(q(root, 'names')).toBeNull();
    expect(q(root, 'handover')).toBeNull();
    expect(root.querySelector('.cq')!.getAttribute('data-view')).toBe('private');
    expect(q(root, 'hand')).not.toBeNull();
    // An old save plays on as before.
    const old = advance(step(newGame(8, { ...DEFAULT_SETTINGS, opponents: 2 }), 0, { a: 'start', settings: { ...DEFAULT_SETTINGS, opponents: 2 } })!);
    instance.restore(old);
    expect(q(root, 'handover')).toBeNull();
    expect(q(root, 'hand')).not.toBeNull();
    instance.dispose();
  });

  it('no missing texts in the table views (en)', () => {
    const { ctx, instance } = open();
    instance.restore(fightAtBen());
    instance.newGame({ seed: 2, settings: { people: 4, opponents: 2 } });
    expect(ctx.missingKeys).toEqual([]);
    instance.dispose();
  });
});
