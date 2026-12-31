// @vitest-environment jsdom
import { createTestContext } from '@wp/testing';
import type { GameModule } from '@wp/game-core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import game from '../src/index';
import type { PretendState } from '../src/rules';

beforeAll(() => game.preload!('en'));
beforeEach(() => document.body.replaceChildren());
afterEach(() => vi.restoreAllMocks());

const PEOPLE = ['Anna', 'Ben', 'Cleo', 'Dan'];
const EIGHT = [...PEOPLE, 'Eva', 'Finn', 'Gina', 'Hugo'];
function open(o: { names?: string[]; seed?: number; choices?: Record<string, unknown>; state?: PretendState } = {}) {
  document.body.replaceChildren();
  let known: unknown = o.names ?? PEOPLE;
  const ctx = createTestContext(game as GameModule<unknown>, 'en', undefined, { people: { get: () => known, set: (n) => (known = [...n]) } });
  if (o.choices) ctx.context.preferences!.set('choices', o.choices);
  const instance = game.create(ctx.context);
  if (o.state) instance.restore(o.state);
  else instance.newGame({ seed: o.seed ?? 5 });
  const root = ctx.context.root;
  const q = <T extends HTMLElement = HTMLButtonElement>(id: string) => root.querySelector<T>(`[data-testid="${id}"]`)!;
  const state = () => JSON.parse(JSON.stringify(instance.serialize())) as PretendState;
  const press = (type: string) => q('peek').dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0 }));
  return { ctx, instance, root, q, state, press };
}
type Table = ReturnType<typeof open>;
/** Everything that could tell somebody's secret: a word in quotes of tags, "no word", the topic. */
const leaks = (g: Table) => {
  const s = g.state();
  const text = `${g.root.innerHTML} ${document.title}`;
  return [`>${s.word}<`, `>${s.other}<`, 'You have no word', 'Topic:'].filter((x) => x !== '><' && text.includes(x));
};
/** One person's look; returns the three lines, and the page around them, open and closed. */
function takeLook(g: Table) {
  expect(g.q('peek')).toBeNull();
  expect(leaks(g)).toEqual([]);
  g.q('i-am').click();
  expect(leaks(g)).toEqual([]);
  const closed = g.root.innerHTML;
  g.press('pointerdown');
  const lines = [...g.q('lines').children].map((c) => c.textContent);
  const shape = g.root.innerHTML.replace(g.q('lines').innerHTML, [...g.q('lines').children].map((c) => c.tagName).join());
  g.press('pointerup');
  expect(leaks(g)).toEqual([]);
  g.q('looked').click();
  expect(leaks(g)).toEqual([]);
  return { lines, shape, closed };
}
function table(o: Parameters<typeof open>[0] = {}) {
  const g = open(o);
  g.q('start').click();
  for (const _ of g.state().names) takeLook(g);
  expect(g.state().phase).toBe('play');
  return g;
}

describe('the setup', () => {
  it('offers only what counts for this table, and keeps it for the next time', () => {
    const g = open();
    expect(g.q('two').closest('label')!.hidden).toBe(true);
    expect(g.q('topic-hint').closest('label')!.hidden).toBe(false);
    g.q('way-pair').click();
    expect(g.q('topic-hint').closest('label')!.hidden).toBe(true);
    for (let i = 0; i < 3; i++) g.q('add-player').click();
    expect(g.q('two').closest('label')!.hidden).toBe(false);
    g.q('two').click();
    expect(g.ctx.preferences.get('choices')).toEqual({ way: 'pair', topicHint: true, two: true });
    g.q('start').click();
    expect(g.state()).toMatchObject({ phase: 'deal', way: 'pair', two: true });
    expect(g.state().odd).toHaveLength(2);
    expect(g.ctx.preferences.get('used')).toHaveLength(2);
  });
  it('starts with one press', () => {
    const g = open();
    expect(g.q('start').hasAttribute('data-autofocus')).toBe(true);
    g.q('start').click();
    expect(g.q('handover').textContent).toContain('Give the device to Anna');
  });
});

describe('the look', () => {
  it('tells the word to all but one, who learns the topic only', () => {
    for (let seed = 0; seed < 12; seed++) {
      const g = open({ seed });
      g.q('start').click();
      const { word, odd } = g.state();
      PEOPLE.forEach((_, i) => {
        const { lines } = takeLook(g);
        expect(lines[2]).toMatch(/^Topic: \w/);
        expect(lines.slice(0, 2)).toEqual(odd.includes(i) ? ['You have no word', 'Just pretend!'] : ['The secret word', word]);
      });
    }
  });
  it('hides the topic from the one who pretends when that is wanted', () => {
    const g = open({ choices: { topicHint: false } });
    g.q('start').click();
    const { odd } = g.state();
    PEOPLE.forEach((_, i) => expect(takeLook(g).lines[2] === 'Topic: ?').toBe(odd.includes(i)));
  });
  it('tells nobody that the own word is the odd one', () => {
    const g = open({ choices: { way: 'pair' } });
    g.q('start').click();
    const { word, other, odd } = g.state();
    PEOPLE.forEach((_, i) => expect(takeLook(g).lines).toEqual(['Your word', odd.includes(i) ? other : word, 'Somebody’s word is different']));
  });
  it('has the same steps and the same screen for everybody', () => {
    for (const way of ['word', 'pair']) {
      const g = open({ names: EIGHT, choices: { way, two: true } });
      g.q('start').click();
      const looks = EIGHT.map((name) => {
        const { shape, closed } = takeLook(g);
        const plain = (html: string) => html.replaceAll(name, 'X').replace(/\d of 8/, 'N');
        return `${plain(closed)}\n${plain(shape)}`;
      });
      expect(new Set(looks).size).toBe(1);
    }
  });
  it('is covered in the background, and starts at the handover after a restore', () => {
    const g = open();
    g.q('start').click();
    takeLook(g);
    g.q('i-am').click();
    g.press('pointerdown');
    g.instance.pause();
    expect(leaks(g)).toEqual([]);
    expect(g.q('handover')).not.toBeNull();
    g.q('i-am').click();
    g.press('pointerdown');
    const state = g.state();
    const again = open({ state });
    expect(again.q('handover').textContent).toContain('Give the device to Ben');
    expect(leaks(again)).toEqual([]);
    expect(again.state()).toEqual(state);
  });
  it('writes nothing to the console', () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m));
    table();
    for (const s of spies) expect(s).not.toHaveBeenCalled();
  });
});

describe('the table', () => {
  it('says who begins and how many pretend, and nothing secret', () => {
    const g = table();
    expect(g.q('first').textContent).toBe(`${PEOPLE[g.state().first]} begins.`);
    expect(g.q('count').textContent).toBe('One of you is only pretending.');
    expect(leaks(g)).toEqual([]);
    expect(table({ names: EIGHT, choices: { way: 'pair', two: true } }).q('count').textContent).toBe('Two of you have a different word.');
  });
  it('lets anybody look again, by the same way', () => {
    const g = table();
    const { odd } = g.state();
    PEOPLE.forEach((_, i) => {
      g.q('again').click();
      g.q(`again-${i + 1}`).click();
      expect(g.q('handover').textContent).toContain(PEOPLE[i]);
      expect(takeLook(g).lines[0]).toBe(odd.includes(i) ? 'You have no word' : 'The secret word');
      expect(g.q('table')).not.toBeNull();
    });
    g.q('again').click();
    g.q('again-1').click();
    g.q('i-am').click();
    g.press('pointerdown');
    g.instance.pause();
    expect(leaks(g)).toEqual([]);
    expect(g.q('table')).not.toBeNull();
  });
  it('uncovers after pointing: first who, then the word, and finishes once', () => {
    const g = table();
    const { word, odd } = g.state();
    g.q('hand').click();
    g.q('back').click();
    expect(g.state().phase).toBe('play');
    g.q('hand').click();
    g.q('uncover').click();
    expect(g.q('unmask').textContent).toContain(`Only pretending: ${PEOPLE[odd[0]!]}`);
    expect(leaks(g)).toEqual([]);
    expect(g.q('votes')).toBeNull();
    expect(g.ctx.results).toEqual([]);
    g.q('uncover-word').click();
    expect(g.q('revealed').textContent).toContain(word);
    expect(g.ctx.results).toEqual([{ outcome: 'completed' }]);
    const later = open({ state: g.state() });
    expect(later.q('revealed')).not.toBeNull();
    expect(later.ctx.results).toEqual([]);
  });
  it('uncovers both words at once in the way with two words', () => {
    const g = table({ choices: { way: 'pair' } });
    const { word, other, odd } = g.state();
    g.q('hand').click();
    g.q('uncover').click();
    for (const text of [word, other, PEOPLE[odd[0]!]!]) expect(g.q('revealed').textContent).toContain(text);
    expect(g.ctx.results).toHaveLength(1);
  });
});

describe('the secret vote', () => {
  it('goes from hand to hand; no vote is in the page of the next person', () => {
    const g = table();
    g.q('device').click();
    PEOPLE.forEach((name, i) => {
      expect(g.q('handover').textContent).toContain(name);
      expect(g.root.querySelector('input')).toBeNull();
      g.q('i-am').click();
      expect(g.q(`suspect-${i + 1}`)).toBeNull();
      expect(g.root.querySelectorAll('input')).toHaveLength(3);
      expect(g.root.querySelectorAll('input:checked')).toHaveLength(0);
      g.q('voted').click();
      expect(g.root.textContent).toContain('Choose somebody first.');
      g.q(`suspect-${i === 1 ? 1 : 2}`).click();
      g.q('voted').click();
    });
    expect(g.state()).toMatchObject({ phase: 'unmask', votes: [1, 0, 1, 1] });
    expect([...g.q('votes').children].map((c) => c.textContent)).toEqual(['BenVotes: 3', 'AnnaVotes: 1']);
  });
  it('forgets a choice that was not sent when the page goes to the background', () => {
    const g = table();
    g.q('device').click();
    g.q('i-am').click();
    g.q('suspect-2').click();
    g.instance.pause();
    expect(g.q('handover')).not.toBeNull();
    expect(g.state()).toMatchObject({ phase: 'vote', votes: [], seat: 0 });
  });
});
