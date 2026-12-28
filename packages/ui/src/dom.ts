type Child = Node | string | number | false | null | undefined;
type Attrs = Record<string, string | number | boolean | EventListener | undefined | null>;

/**
 * Minimal, dependency-free element factory. Text children are always inserted as
 * text nodes (never parsed as HTML), so translated or user-provided strings cannot
 * inject markup.
 *
 *   h('button', { class: 'primary', onclick: start, 'aria-label': t('start') }, t('start'))
 */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (name.startsWith('on') && typeof value === 'function') el.addEventListener(name.slice(2), value);
    else if (value === true) el.setAttribute(name, '');
    else el.setAttribute(name, String(value));
  }
  append(el, ...children);
  return el;
}

export function append(parent: Node, ...children: Child[]): void {
  for (const child of children) {
    if (child === undefined || child === null || child === false) continue;
    parent.appendChild(typeof child === 'string' || typeof child === 'number' ? document.createTextNode(String(child)) : child);
  }
}

export function clear(el: Element): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

/** Polite live-region announcement for screen readers. */
export function announce(region: HTMLElement, message: string): void {
  region.textContent = '';
  // A separate task ensures repeated identical messages are announced again.
  setTimeout(() => {
    region.textContent = message;
  }, 30);
}

/**
 * Roving-tabindex keyboard navigation for a rectangular grid of focusable cells
 * (arrow keys move focus, Home/End jump to row ends). Returns a disposer.
 */
export function gridKeyboard(container: HTMLElement, columns: number, selector = '[data-cell]'): () => void {
  const onKey = (event: KeyboardEvent) => {
    const cells = [...container.querySelectorAll<HTMLElement>(selector)];
    const index = cells.indexOf(document.activeElement as HTMLElement);
    if (index < 0) return;
    const rtl = getComputedStyle(container).direction === 'rtl';
    const deltas: Record<string, number> = {
      ArrowUp: -columns,
      ArrowDown: columns,
      ArrowLeft: rtl ? 1 : -1,
      ArrowRight: rtl ? -1 : 1,
      Home: -(index % columns),
      End: columns - 1 - (index % columns)
    };
    const delta = deltas[event.key];
    if (delta === undefined) return;
    const target = cells[index + delta];
    if (!target) return;
    event.preventDefault();
    for (const cell of cells) cell.tabIndex = -1;
    target.tabIndex = 0;
    target.focus();
  };
  container.addEventListener('keydown', onKey);
  return () => container.removeEventListener('keydown', onKey);
}

/**
 * The letter a keyboard shortcut means, in lower case, on any keyboard layout: the typed letter when it is a Latin one
 * (so AZERTY or QWERTZ users press the key that shows the letter), else the letter of the physical key (`KeyW` → `w`)
 * on Cyrillic, Arabic, Korean, Hindi or Greek layouts, where `key` is not Latin. Anything else is returned unchanged.
 * Only for shortcuts, never for text entry.
 */
export function shortcutKey(event: Pick<KeyboardEvent, 'key' | 'code'>): string {
  if (/^[a-z]$/i.test(event.key)) return event.key.toLowerCase();
  if (event.key.length === 1) {
    const physical = /^Key([A-Z])$/.exec(event.code);
    if (physical) return (physical[1] as string).toLowerCase();
  }
  return event.key;
}
/**
 * `shortcutKey` for games steered with letters: also while an input method (Japanese, Chinese, Korean) takes the key and
 * the browser reports "Process". Steering is no text entry, so the physical key counts there.
 */
export function steeringKey(event: Pick<KeyboardEvent, 'key' | 'code'>): string {
  const physical = event.key === 'Process' ? /^Key([A-Z])$/.exec(event.code) : null;
  return physical ? (physical[1] as string).toLowerCase() : shortcutKey(event);
}
