import { SVG_NS } from './art';

/**
 * Gliding pictures for time rooms (docs/design/adventures.md § 9.3, "Real time"). Art draws one picture per state;
 * while a room's time runs, this layer shows the way from one to the next: pictures of the same scene have the same
 * structure, so every number in them (positions, path points, angles, opacities, colours) can be blended. Parts that only
 * one picture has, or that are drawn in another way, fade over. Art needs no code for it, and the logic never reads anything from here.
 */

/** An attribute as text pieces around its numbers; colours become `rgb(r,g,b)`. */
interface Parsed {
  readonly text: readonly string[];
  readonly nums: readonly number[];
}
const NUMBER = /-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/gi;
const parse = (value: string): Parsed => {
  const hex = /^#(?:([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})|([0-9a-f])([0-9a-f])([0-9a-f]))$/i.exec(value);
  if (hex) {
    const n = hex[1] === undefined ? hex.slice(4, 7).map((x) => parseInt(x + x, 16)) : hex.slice(1, 4).map((x) => parseInt(x, 16));
    return { text: ['rgb(', ',', ',', ')'], nums: n };
  }
  return { text: value.split(NUMBER), nums: (value.match(NUMBER) ?? []).map(Number) };
};
const show = (text: readonly string[], nums: readonly number[]): string =>
  text.reduce((out, piece, i) => out + piece + (i < nums.length ? String(Math.round((nums[i] as number) * 100) / 100) : ''), '');

/** The way from `a` to `b` per number, or null when the two cannot be blended (another structure, arc flags). */
export function difference(attr: string, a: string, b: string): number[] | null {
  const x = parse(a);
  const y = parse(b);
  if (x.nums.length === 0 || x.text.length !== y.text.length || x.text.some((t, i) => t !== y.text[i])) return null;
  const d = x.nums.map((n, i) => (y.nums[i] as number) - n);
  // The two flags of an elliptical arc are switches, not numbers.
  if (attr === 'd' && /[aA]/.test(a) && d.some((v, i) => v !== 0 && [x.nums[i], y.nums[i]].every((n) => n === 0 || n === 1))) return null;
  // Turning takes the short way round (from 270° to 0° is a quarter turn on; half a turn goes forwards).
  if (attr === 'transform') return d.map((v, i) => (/rotate\(\s*$/.test(x.text[i] as string) ? 180 - ((((180 - v) % 360) + 360) % 360) : v));
  return d;
}

const NOT_BLENDED = new Set(['id', 'class', 'data-testid', 'href', 'clip-path', 'mask', 'filter', 'viewBox', 'role']);
const elements = (el: Element): Element[] => [...el.children];
const signature = (el: Element): string => `${el.tagName}|${el.getAttribute('class') ?? ''}|${(el.getAttribute('d') ?? '').replace(NUMBER, '')}|${el.children.length}`;

const GHOST = 'data-ghost';

export interface Alignment {
  /** The same part in both pictures: `[in a, in b]`. */
  readonly pairs: [Element, Element][];
  /** Parts only `b` has: with their parent in `a` and the part of `a` they come before (null: last). */
  readonly added: { readonly el: Element; readonly parent: Element; readonly before: Element | null }[];
  /** Parts only `a` has. */
  readonly removed: Element[];
}

/** Matches the parts of two pictures of the same scene. */
export function align(a: Element, b: Element): Alignment {
  const pairs: [Element, Element][] = [[a, b]];
  const added: Alignment['added'] = [];
  const removed: Element[] = [];
  for (let k = 0; k < pairs.length; k++) {
    const [x, y] = pairs[k] as [Element, Element];
    const xs = elements(x);
    const ys = elements(y);
    if (xs.length === ys.length && xs.every((e, i) => e.tagName === ys[i]?.tagName && !e.hasAttribute(GHOST))) {
      xs.forEach((e, i) => pairs.push([e, ys[i] as Element]));
      continue;
    }
    // Something was put in or taken out: the longest common run of like parts keeps the others together.
    const sx = xs.map(signature);
    const sy = ys.map(signature);
    const len = Array.from({ length: xs.length + 1 }, () => new Array<number>(ys.length + 1).fill(0));
    const at = (i: number, j: number): number => len[i]?.[j] ?? 0;
    for (let i = xs.length - 1; i >= 0; i--) for (let j = ys.length - 1; j >= 0; j--) (len[i] as number[])[j] = sx[i] === sy[j] ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1));
    let i = 0;
    let j = 0;
    while (i < xs.length || j < ys.length) {
      if (i < xs.length && j < ys.length && sx[i] === sy[j]) pairs.push([xs[i++] as Element, ys[j++] as Element]);
      else if (i < xs.length && (j >= ys.length || at(i + 1, j) >= at(i, j + 1))) removed.push(xs[i++] as Element);
      else added.push({ el: ys[j++] as Element, parent: x, before: xs[i] ?? null });
    }
  }
  return { pairs, added, removed };
}

const drawn = (el: Element): boolean => el.closest('defs') === null && !(el.tagName === 'g' && el.childElementCount === 0);
const opacityOf = (el: Element): number => Number(el.getAttribute('opacity') ?? '1');

/** A number-bearing attribute that is on the move. */
interface Channel {
  readonly el: Element;
  readonly attr: string;
  readonly text: readonly string[];
  readonly base: readonly number[];
  readonly ways: { readonly from: number; readonly by: readonly number[] }[];
  now: number[];
}

/** Another picture near the current one, and how far towards it the picture is (0 … 1). */
export interface Near {
  readonly picture: Element;
  readonly weight: () => number;
}

export interface Motion {
  /** The element to put into the page. */
  readonly root: SVGGElement;
  /** Shows a new picture. `glide`: seconds the change takes (0: at once); `near`: the pictures it moves between. */
  show(picture: SVGElement, near: readonly Near[], glide: number): void;
  /** Draws the next frame, `dt` seconds after the last. Returns whether anything still moves by itself. */
  frame(dt: number): boolean;
}

export function createMotion(): Motion {
  const root = document.createElementNS(SVG_NS, 'g');
  let live: SVGElement | null = null;
  let near: readonly Near[] = [];
  let channels: Channel[] = [];
  let pace = 0;

  return {
    root,
    show(picture, nearby, glide) {
      const found = new Map<Element, Map<string, Channel>>();
      const channel = (el: Element, attr: string, value: string): Channel => {
        const of = found.get(el) ?? new Map<string, Channel>();
        found.set(el, of);
        const known = of.get(attr);
        if (known) return known;
        const p = parse(value);
        const made: Channel = { el, attr, text: p.text, base: p.nums, ways: [], now: [...p.nums] };
        of.set(attr, made);
        return made;
      };
      const fade = (el: Element, from: number, by: number): void => {
        if (drawn(el)) channel(el, 'opacity', String(opacityOf(el))).ways.push({ from, by: [by] });
      };
      /** A part of another picture, laid over this one and unseen until the picture moves towards it. */
      const ghost = (el: Element, parent: Element, before: Element | null, from: number): void => {
        if (!drawn(el)) return;
        const copy = el.cloneNode(true) as Element;
        const full = opacityOf(el);
        copy.setAttribute('opacity', '0');
        copy.setAttribute(GHOST, '');
        parent.insertBefore(copy, before);
        channel(copy, 'opacity', '0').ways.push({ from, by: [full] });
      };
      near = nearby;
      // All pictures are matched with the plain one first: the ghosts come in afterwards.
      const matches = near.map((n) => align(picture, n.picture));
      matches.forEach(({ pairs, added, removed }, from) => {
        for (const [a, b] of pairs) {
          let another = false;
          for (const { name, value } of [...a.attributes]) {
            const other = b.getAttribute(name);
            if (other === null || other === value || NOT_BLENDED.has(name) || name.startsWith('data-')) continue;
            const by = difference(name, value, other);
            if (by) channel(a, name, value).ways.push({ from, by });
            else another = true;
          }
          if (another && a.childElementCount === 0 && a.parentElement) {
            ghost(b, a.parentElement, a.nextElementSibling, from);
            fade(a, from, -opacityOf(a));
          }
        }
        for (const x of added) ghost(x.el, x.parent, x.before, from);
        for (const el of removed) fade(el, from, -opacityOf(el));
      });
      if (live && glide > 0) {
        // Start where the last picture is on the screen now.
        const { pairs, added } = align(live, picture);
        const starts: [Channel, number[]][] = [];
        for (const [a, b] of pairs)
          for (const { name, value } of [...b.attributes]) {
            const shown = a.getAttribute(name);
            if (shown === null || shown === value || NOT_BLENDED.has(name) || name.startsWith('data-')) continue;
            const by = difference(name, value, shown);
            if (by) starts.push([channel(b, name, value), by]);
          }
        for (const [ch, by] of starts) ch.now = ch.base.map((n, i) => n + (by[i] as number));
        for (const { el } of added) if (drawn(el) && !el.hasAttribute(GHOST)) channel(el, 'opacity', String(opacityOf(el))).now = [0];
      }
      channels = [...found.values()].flatMap((m) => [...m.values()]);
      for (const ch of channels) ch.el.setAttribute(ch.attr, show(ch.text, ch.now));
      pace = glide;
      live = picture;
      root.replaceChildren(picture);
    },
    frame(dt) {
      const weights = near.map((n) => n.weight());
      const share = pace > 0 ? 1 - Math.exp((-3 * dt) / pace) : 1;
      let moving = false;
      for (const ch of channels) {
        let changed = false;
        for (let i = 0; i < ch.now.length; i++) {
          let to = ch.base[i] as number;
          for (const w of ch.ways) to += (weights[w.from] as number) * (w.by[i] as number);
          const left = to - (ch.now[i] as number);
          if (left === 0) continue;
          const close = Math.abs(left) < 0.02;
          ch.now[i] = close ? to : (ch.now[i] as number) + left * share;
          changed = true;
          moving ||= !close;
        }
        if (changed) ch.el.setAttribute(ch.attr, show(ch.text, ch.now));
      }
      return moving;
    }
  };
}
