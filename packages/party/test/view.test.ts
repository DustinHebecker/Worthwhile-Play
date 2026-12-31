// @vitest-environment jsdom
import { COMMON_MESSAGES, createTranslator, SUPPORTED_LOCALES } from '@wp/localization';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createHandover, createPeek, createPeopleEditor, createSecretTurn, PARTY_MESSAGES, withPartyMessages } from '../src';

const t = createTranslator({ locale: 'en', sources: [PARTY_MESSAGES, COMMON_MESSAGES] });
const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`)!;
const press = (el: HTMLElement, type: string) => el.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0 }));
beforeEach(() => document.body.replaceChildren());

describe('texts', () => {
  it('are there in all 16 languages, with the same placeholders', () => {
    expect(Object.keys(PARTY_MESSAGES).sort()).toEqual([...SUPPORTED_LOCALES].sort());
    const en = PARTY_MESSAGES.en!;
    for (const table of Object.values(PARTY_MESSAGES)) for (const [k, v] of Object.entries(en)) expect((table[k]!.match(/\{\w+\}/g) ?? []).sort(), k).toEqual((v.match(/\{\w+\}/g) ?? []).sort());
  });
  it('join a game, whose own texts win', () => {
    const m = withPartyMessages({ en: { title: 'X', 'party.done': 'Ready' } });
    expect(m.en).toMatchObject({ title: 'X', 'party.done': 'Ready', 'party.hold': 'Press and hold to look' });
    expect(Object.keys(m)).toEqual(['en']);
  });
});

describe('the list of players', () => {
  const make = (names: unknown) => {
    const change = vi.fn();
    const e = createPeopleEditor({ t, min: 2, max: 4, names, change });
    document.body.append(e.el);
    return { e, change };
  };
  it('starts with the known names and at least enough seats', () => {
    expect(make(['Anna']).e.names()).toEqual(['Anna', 'Player 2']);
    expect(make('junk').e.names()).toEqual(['Player 1', 'Player 2']);
  });
  it('adds, renames, moves and removes, and tells every change', () => {
    const { e, change } = make(['Anna', 'Ben']);
    q('add-player').click();
    expect(document.activeElement).toBe(q('player-3'));
    q<HTMLInputElement>('player-3').value = 'Cleo';
    q('player-3').dispatchEvent(new Event('input'));
    expect(change).toHaveBeenLastCalledWith(['Anna', 'Ben', 'Cleo']);
    q('up-3').click();
    expect(e.names()).toEqual(['Anna', 'Cleo', 'Ben']);
    q('down-1').click();
    expect(e.names()).toEqual(['Cleo', 'Anna', 'Ben']);
    q('remove-2').click();
    expect(change).toHaveBeenLastCalledWith(['Cleo', 'Ben']);
    expect(q<HTMLButtonElement>('remove-1').disabled).toBe(true);
    expect(q('remove-1').getAttribute('aria-label')).toBe('Remove Cleo');
  });
  it('offers no more seats than there are', () => {
    make(['a', 'b', 'c', 'd']);
    expect(q('add-player').hidden).toBe(true);
    q('remove-4').click();
    expect(q('add-player').hidden).toBe(false);
  });
});

describe('a secret', () => {
  const make = () => {
    const secret = vi.fn(() => document.createTextNode('Cleopatra'));
    const seen = vi.fn();
    const p = createPeek({ t, secret, onSeen: seen });
    document.body.append(p.el);
    return { p, seen, there: () => document.body.innerHTML.includes('Cleopatra') };
  };
  it('is on the page only while it is held', () => {
    const { p, seen, there } = make();
    const b = q('peek');
    expect(there()).toBe(false);
    press(b, 'pointerdown');
    expect(there()).toBe(true);
    press(b, 'pointerup');
    b.click();
    expect(there()).toBe(false);
    b.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    b.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', repeat: true }));
    expect(there()).toBe(true);
    b.dispatchEvent(new KeyboardEvent('keyup', { key: ' ' }));
    expect(there()).toBe(false);
    expect(p.seen()).toBe(true);
    expect(seen).toHaveBeenCalledOnce();
  });
  it('goes when the press ends in any way, and when it is covered', () => {
    const { p, there } = make();
    for (const end of ['pointercancel', 'lostpointercapture', 'blur']) {
      press(q('peek'), 'pointerdown');
      q('peek').dispatchEvent(new Event(end));
      expect(there(), end).toBe(false);
    }
    press(q('peek'), 'pointerdown');
    p.cover();
    expect(there()).toBe(false);
  });
  it('opens and closes by a click alone, as assistive technology sends it', () => {
    const { there } = make();
    q('peek').click();
    expect(there()).toBe(true);
    expect(q('peek').getAttribute('aria-pressed')).toBe('true');
    q('peek').click();
    expect(there()).toBe(false);
  });
});

describe('one person’s look', () => {
  it('asks for the device, shows nothing before, and is done only after a look', () => {
    const done = vi.fn();
    const turn = createSecretTurn({ t, name: 'Anna', secret: () => document.createTextNode('Cleopatra'), done });
    document.body.append(turn.el);
    expect(q('handover').textContent).toContain('Give the device to Anna');
    expect(q('peek')).toBeNull();
    q('i-am').click();
    q('looked').click();
    expect(done).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('Look once first.');
    q('peek').click();
    turn.cover();
    expect(document.body.innerHTML).not.toContain('Cleopatra');
    q('i-am').click();
    q('peek').click();
    q('looked').click();
    expect(done).toHaveBeenCalledOnce();
  });
});

describe('the handover', () => {
  it('has its own words when it is not to one person', () => {
    const open = vi.fn();
    document.body.append(createHandover({ t, name: 'Anna', open, head: 'Everybody looks, except Anna', note: 'Anna looks away.', button: 'Anna is looking away' }));
    expect(q('handover').textContent).toBe('Everybody looks, except AnnaAnna looks away.Anna is looking away');
    q('i-am').click();
    expect(open).toHaveBeenCalledOnce();
  });
});

describe('names nobody typed', () => {
  it('are shown as empty seats, wherever they stood', () => {
    const people = createPeopleEditor({ t, min: 2, max: 4, names: ['Player 2', 'Anna', 'Player 1'], change: () => undefined });
    expect([...people.el.querySelectorAll('input')].map((i) => i.value)).toEqual(['', 'Anna', '']);
    expect(people.names()).toEqual(['Player 1', 'Anna', 'Player 3']);
  });
});
