/** The table before the first round: who plays, how many computers, pace, length and steering. */
import { isInt, isOneOf, isRecord, type Translator } from '@wp/game-core';
import { createPeopleEditor } from '@wp/party';
import { clear, h } from '@wp/ui';
import { DEFAULT_CHOICE, fitChoice, GOALS, SEATS, SKILLS, SPEEDS, STEERINGS, type Choice } from './rules';

/** What was chosen the last time (untrusted), without the names. */
export function readChoice(raw: unknown, people: readonly string[]): Choice {
  const v = isRecord(raw) ? raw : {};
  const pick = <T extends string>(x: unknown, all: readonly T[], other: T): T => (isOneOf(x, all) ? x : other);
  return fitChoice({
    people,
    // Several people play among themselves unless they ask for more.
    computers: isInt(v.computers, 0, SEATS) ? v.computers : people.length > 1 ? 0 : DEFAULT_CHOICE.computers,
    skill: pick(v.skill, SKILLS, DEFAULT_CHOICE.skill),
    speed: pick(v.speed, SPEEDS, DEFAULT_CHOICE.speed),
    goal: pick(v.goal, GOALS, DEFAULT_CHOICE.goal),
    steering: pick(v.steering, STEERINGS, DEFAULT_CHOICE.steering)
  });
}

export interface MenuOptions {
  readonly t: Translator;
  readonly choice: () => Choice;
  readonly change: (next: Choice) => void;
  readonly start: () => void;
  /** Fingers the screen can tell apart; 0 without touch. */
  readonly fingers: number;
}
export function createMenu(o: MenuOptions): { readonly el: HTMLElement; show(): void } {
  const { t } = o;
  const el = h('div', { class: 'wp-td__menu', 'data-testid': 'menu' });
  let serial = 0;
  const choice = (id: string, values: readonly { readonly value: string; readonly label: string; readonly about?: string }[], now: string, set: (v: string) => void) => {
    const name = `wp-td-${id}-${++serial}`;
    const row = h('div', { class: 'wp-td__row' });
    for (const v of values) {
      const input = h('input', { type: 'radio', name, value: v.value, checked: v.value === now });
      input.addEventListener('change', () => input.checked && set(v.value));
      row.append(h('label', { class: 'wp-td__choice' }, input, h('span', {}, v.label, v.about ? h('small', {}, v.about) : null)));
    }
    return h('fieldset', { class: 'wp-td__choices', 'data-testid': `choose-${id}` }, h('legend', {}, t(`menu.${id}`)), row);
  };
  const show = () => {
    clear(el);
    const rest = h('div', { class: 'wp-td__rest' });
    const set = (part: Partial<Choice>) => o.change(fitChoice({ ...o.choice(), ...part }));
    const fill = () => {
      clear(rest);
      const c = o.choice();
      const least = Math.max(0, 2 - c.people.length);
      const counts = Array.from({ length: SEATS - c.people.length - least + 1 }, (_, i) => String(least + i));
      const skill = choice('skill', SKILLS.map((value) => ({ value, label: t(`skill.${value}`) })), c.skill, (v) => set({ skill: v as Choice['skill'] }));
      skill.hidden = c.computers === 0;
      if (counts.length > 1)
        rest.append(
          choice('computers', counts.map((value) => ({ value, label: value })), String(c.computers), (v) => {
            set({ computers: Number(v) });
            skill.hidden = v === '0';
          })
        );
      rest.append(
        skill,
        choice('speed', SPEEDS.map((value) => ({ value, label: t(`speed.${value}`) })), c.speed, (v) => set({ speed: v as Choice['speed'] })),
        choice('goal', GOALS.map((value) => ({ value, label: t(`goal.${value}`) })), c.goal, (v) => set({ goal: v as Choice['goal'] }))
      );
      if (o.fingers > 0) {
        rest.append(choice('steering', STEERINGS.map((value) => ({ value, label: t(`steering.${value}`), about: t(`steering.${value}.about`) })), c.steering, (v) => set({ steering: v as Choice['steering'] })));
        if (o.fingers < c.people.length) rest.append(h('p', { class: 'wp-td__note', 'data-testid': 'few-fingers' }, t('menu.fingers', { n: o.fingers })));
      }
    };
    const people = createPeopleEditor({
      t,
      min: 1,
      max: SEATS,
      names: o.choice().people,
      change: (names) => {
        const before = o.choice().people.length;
        // One more person takes the place of a computer.
        set({ people: names, computers: names.length > before ? Math.max(0, o.choice().computers - 1) : o.choice().computers });
        if (names.length !== before) fill();
      }
    });
    fill();
    const start = h('button', { type: 'button', class: 'primary wp-td__start', 'data-testid': 'start' }, t('menu.start'));
    start.addEventListener('click', o.start);
    el.append(people.el, rest, start);
  };
  return { el, show };
}
