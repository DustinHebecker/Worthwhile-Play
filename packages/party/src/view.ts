/** Handing one device round: who plays, whose turn it is, and secrets only the right person sees. */
import type { Translator } from '@wp/game-core';
import { clear, h } from '@wp/ui';
import { NAME_LENGTH, seatNames } from './people';
import './party.css';

export interface PeopleOptions {
  readonly t: Translator;
  readonly min: number;
  readonly max: number;
  /** What is known so far (untrusted), e.g. `context.people?.get()`. */
  readonly names: unknown;
  /** Told at every change, with a name for every seat. */
  readonly change: (names: string[]) => void;
}
export interface PeopleEditor {
  readonly el: HTMLElement;
  /** A name for every seat, in the order round the table. */
  names(): string[];
}
/** The list of players: names, seats in order, add and remove. */
export function createPeopleEditor(o: PeopleOptions): PeopleEditor {
  const { t } = o;
  const seat = (n: number) => t('party.player', { n });
  const known = Array.isArray(o.names) ? o.names.filter((n): n is string => typeof n === 'string').slice(0, o.max) : [];
  // "Player 2" is no name anybody typed: the seat is empty, and stays right in another language or at another place.
  const given = known.map((n) => (Array.from({ length: o.max }, (_, i) => seat(i + 1)).includes(n) ? '' : n));
  let typed = given.length >= o.min ? given : [...given, ...Array.from({ length: o.min - given.length }, () => '')];
  const names = () => seatNames(typed, o.min, o.max, seat);
  const list = h('ol', { class: 'wp-party__people' });
  const add = h('button', { type: 'button', 'data-testid': 'add-player' }, `+ ${t('party.add')}`);
  const el = h('fieldset', { class: 'wp-party__set' }, h('legend', {}, t('party.people')), list, add, h('p', { class: 'wp-muted' }, t('party.privacy')));
  const tell = () => o.change(names());
  const show = (focus?: { seat: number; part: string }) => {
    clear(list);
    typed.forEach((name, i) => {
      const input = h('input', { type: 'text', value: name, placeholder: seat(i + 1), 'aria-label': t('party.name', { n: i + 1 }), autocomplete: 'off', enterkeyhint: 'next', 'data-testid': `player-${i + 1}` });
      // Signs of some scripts count double or more; the exact limit is kept by `cleanName`.
      input.maxLength = NAME_LENGTH * 4;
      input.addEventListener('input', () => {
        typed[i] = input.value;
        tell();
      });
      input.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || e.isComposing) return;
        e.preventDefault();
        (list.querySelectorAll('input')[i + 1] ?? add).focus();
      });
      const who = () => names()[i] as string;
      const tool = (part: string, sign: string, key: string, off: boolean, act: () => number) => {
        const b = h('button', { type: 'button', class: 'wp-party__tool', 'aria-label': t(key, { name: who() }), disabled: off, 'data-testid': `${part}-${i + 1}` }, h('span', { 'aria-hidden': 'true' }, sign));
        b.addEventListener('click', () => {
          const next = act();
          tell();
          show({ seat: next, part });
        });
        return b;
      };
      const swap = (k: number) => {
        [typed[i], typed[k]] = [typed[k] as string, typed[i] as string];
        return k;
      };
      list.append(h('li', {}, input, tool('up', '↑', 'party.up', i === 0, () => swap(i - 1)), tool('down', '↓', 'party.down', i === typed.length - 1, () => swap(i + 1)), tool('remove', '×', 'party.remove', typed.length <= o.min, () => {
        typed = typed.filter((_, k) => k !== i);
        return Math.min(i, typed.length - 1);
      })));
    });
    add.hidden = typed.length >= o.max;
    if (focus) {
      const row = list.children[focus.seat];
      (row?.querySelector<HTMLElement>(`[data-testid^="${focus.part}-"]:not(:disabled)`) ?? row?.querySelector('input'))?.focus();
    }
  };
  add.addEventListener('click', () => {
    typed = [...typed, ''];
    tell();
    show({ seat: typed.length - 1, part: 'none' });
  });
  show();
  return { el, names };
}

export interface HandoverOptions {
  readonly t: Translator;
  /** Who takes the device. */
  readonly name: string;
  readonly open: () => void;
  /** Stands below the heading instead of "nobody else looks". */
  readonly note?: string;
  /** Heading and button for a handover that is not to one person, e.g. "Everybody looks, except Anna". */
  readonly head?: string;
  readonly button?: string;
}
/** "Give the device to …": nothing of the next player's is on the page until that person says so. */
export function createHandover(o: HandoverOptions): HTMLElement {
  const { t, name } = o;
  const button = h('button', { type: 'button', class: 'primary wp-party__big', 'data-testid': 'i-am' }, o.button ?? t('party.open', { name }));
  button.addEventListener('click', o.open);
  return h('section', { class: 'wp-party__pass', 'data-testid': 'handover' }, h('h2', { tabindex: '-1' }, o.head ?? t('party.give', { name })), h('p', {}, o.note ?? t('party.alone')), button);
}

export interface Peek {
  readonly el: HTMLElement;
  /** Has it been looked at? */
  readonly seen: () => boolean;
  /** Hides it now, e.g. when the page goes to the background. */
  cover(): void;
}
/**
 * A secret that is on the page only while it is held: finger, mouse, space or Enter. For assistive technology, which sends
 * a click without a press, it opens and closes. `secret` is made anew every time and taken off the page when let go.
 */
export function createPeek(o: { readonly t: Translator; readonly secret: () => Node; readonly onSeen?: () => void }): Peek {
  const { t } = o;
  const face = h('div', { class: 'wp-party__face', 'aria-live': 'polite', 'data-testid': 'secret' });
  const button = h('button', { type: 'button', class: 'wp-party__hold', 'aria-pressed': 'false', 'data-testid': 'peek' }, t('party.hold'));
  const el = h('div', { class: 'wp-party__peek' }, face, button, h('p', { class: 'wp-muted' }, t('party.holdKeys')));
  let open = false;
  let looked = false;
  /** A press has already opened it: the click that follows is the same press. */
  let pressed = false;
  const show = (next: boolean) => {
    if (next === open && face.firstChild) return;
    open = next;
    clear(face);
    face.append(open ? o.secret() : h('span', { class: 'wp-party__cover' }, t('party.hide')));
    el.classList.toggle('is-open', open);
    button.setAttribute('aria-pressed', String(open));
    if (open && !looked) {
      looked = true;
      o.onSeen?.();
    }
  };
  button.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    pressed = true;
    // The finger may slide off the button without losing it.
    button.setPointerCapture?.(e.pointerId);
    show(true);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) button.addEventListener(type, () => show(false));
  button.addEventListener('keydown', (e) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    pressed = true;
    show(true);
  });
  button.addEventListener('keyup', (e) => {
    if (e.key === ' ' || e.key === 'Enter') show(false);
  });
  button.addEventListener('blur', () => show(false));
  button.addEventListener('click', () => {
    if (!pressed) show(!open);
    pressed = false;
  });
  button.addEventListener('contextmenu', (e) => e.preventDefault());
  show(false);
  return { el, seen: () => looked, cover: () => show(false) };
}

/** Handover, then the secret, then "Done": one person's whole look. `note` stands under the name while nobody has opened it. */
export function createSecretTurn(o: { readonly t: Translator; readonly name: string; readonly secret: () => Node; readonly done: () => void; readonly note?: string }): { readonly el: HTMLElement; cover(): void } {
  const { t, name } = o;
  const el = h('div', { class: 'wp-party' });
  let peek: Peek | null = null;
  const cover = () => {
    peek = null;
    clear(el);
    el.append(createHandover({ t, name, open: look, ...(o.note === undefined ? {} : { note: o.note }) }));
  };
  function look(): void {
    clear(el);
    const hint = h('p', { class: 'wp-party__hint', role: 'status' });
    const done = h('button', { type: 'button', class: 'wp-party__big', 'data-testid': 'looked' }, t('party.done'));
    peek = createPeek({ t, secret: o.secret, onSeen: () => {
      done.classList.add('primary');
      hint.textContent = '';
    } });
    done.addEventListener('click', () => {
      if (peek?.seen()) o.done();
      else hint.textContent = t('party.lookFirst');
    });
    el.append(h('section', { class: 'wp-party__pass' }, h('h2', { tabindex: '-1' }, name), peek.el, hint, done));
    el.querySelector<HTMLElement>('[data-testid="peek"]')?.focus();
  }
  cover();
  return { el, cover };
}
