import { h } from '@wp/ui';
import type { AppContext, Page } from '../app';
import { lookForUpdate } from '../lib/update';

/**
 * Nothing here under this address, also for unknown games and collections. A cached older release does not know newer
 * games (owner 2026-12-30: "Ich sehe das Spiel unter dem Link nicht"): so it looks for a newer one first and says so.
 */
export function showMissing(main: HTMLElement, { t }: Pick<AppContext, 't'>): void {
  const title = h('h1', {}, t('game.notFound'));
  main.append(h('section', { class: 'prose', 'data-testid': 'missing' }, h('div', { role: 'status' }, title), h('p', {}, h('a', { href: '/' }, t('game.back')))));
  const none = lookForUpdate();
  if (!none) return;
  const looking = t('game.lookingForNewer');
  title.textContent = looking;
  void none.then(() => {
    title.textContent = t('game.notFound');
    if (title.isConnected) document.title = document.title.replace(looking, title.textContent);
  });
}
export const renderNotFound: Page = (main, app) => showMissing(main, app);
