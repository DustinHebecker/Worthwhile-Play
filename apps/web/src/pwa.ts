import { h } from '@wp/ui';
import type { UiTranslator } from './app';
import { setUpdateHandler } from './lib/update';
import { createUpdateGate, type UpdateGate } from './lib/update-gate';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
}

let deferredInstall: BeforeInstallPromptEvent | undefined;
let updateSW: ((reload?: boolean) => Promise<void>) | undefined;
let needRefresh = false;
let offlineReady = false;
let registered = false;
let rerender: (() => void) | undefined;
let registration: ServiceWorkerRegistration | undefined;
/** A game page holds a save from a newer release: apply the next update at once, game page or not. */
let updateWanted = false;
let gate: UpdateGate | undefined;

/**
 * Service-worker registration (`registerType: 'prompt'`).
 * Update policy: a new version is applied automatically (page reload) whenever no game is
 * open, so visitors always see the latest release. On a game page it is also applied while the
 * page is idle (`lib/update-gate.ts`): before the first touch or key press after loading, and on
 * coming back after a long time in the background (an update check runs then). During active
 * play the update waits and is offered via a footer button, so a running game is never
 * interrupted; it is applied automatically on the next navigation away from the game.
 */
const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

/**
 * Activates the waiting release, but never while a newer one is still downloading (2026-12-23): both use the same
 * precache, and the older one's activation deletes the files the newer one has just stored, which later left deep
 * links failing (ERR_FAILED) or games unable to load after two deploys in a row. Waiting until the download ends makes
 * the newest release the one that waits and is activated.
 */
async function applyUpdate(): Promise<void> {
  const installing = registration?.installing;
  if (installing && installing.state === 'installing') {
    await new Promise<void>((resolve) => {
      const done = (): void => {
        if (installing.state === 'installing') return;
        installing.removeEventListener('statechange', done);
        resolve();
      };
      // No time limit: activating before the download ends is exactly the failure this avoids. A failed download
      // ends as "redundant", which also ends the wait.
      installing.addEventListener('statechange', done);
    });
  }
  await updateSW?.(true);
}
const isGamePage = (path = location.pathname) => path.startsWith('/games/');

/** Called by the router after every navigation: apply a waiting update once the user leaves a game. */
export function applyPendingUpdateIfIdle(): void {
  if (needRefresh && updateSW && !isGamePage()) void applyUpdate();
}

/**
 * A save was written by a newer release than this (cached) app: look for the update now and apply it as
 * soon as it is there, even on a game page (the save is kept until then). Without a service worker, or
 * with `reload`, the page is reloaded from the network instead.
 */
function requestUpdate(reload: boolean): void {
  updateWanted = true;
  if (needRefresh && updateSW) void applyUpdate();
  else if (registration)
    void registration
      .update()
      .catch(() => undefined)
      .then(() => {
        // Asked for explicitly and no update came: reload from the network.
        if (reload && !needRefresh) location.reload();
      });
  else if (reload) location.reload();
}

setUpdateHandler(requestUpdate);

export function setupPwa(slot: HTMLElement, t: UiTranslator): void {
  const render = () => {
    slot.replaceChildren();
    if (needRefresh && updateSW) {
      const button = h('button', { type: 'button', 'data-testid': 'pwa-update' }, t('pwa.update'));
      button.addEventListener('click', () => void applyUpdate());
      slot.append(h('span', {}, t('pwa.updateReady'), ' '), button);
    } else if (deferredInstall) {
      const button = h('button', { type: 'button' }, t('pwa.install'));
      button.addEventListener('click', async () => {
        const event = deferredInstall;
        deferredInstall = undefined;
        render();
        await event?.prompt();
      });
      slot.append(button);
    } else if (offlineReady) {
      slot.append(h('span', { class: 'wp-muted' }, t('pwa.offlineReady')));
    }
  };
  rerender = render;
  render();

  if (registered) return;
  registered = true;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstall = event as BeforeInstallPromptEvent;
    rerender?.();
  });
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  gate = createUpdateGate({
    doc: document,
    win: window,
    // Back after a long time in the background: apply a waiting update, or look for one now (the hourly
    // check is throttled in background tabs and installed apps).
    onResume: () => {
      if (needRefresh && updateSW) void applyUpdate();
      else void registration?.update().catch(() => undefined);
    }
  });
  void import('virtual:pwa-register').then(({ registerSW }) => {
    updateSW = registerSW({
      onNeedRefresh: () => {
        needRefresh = true;
        if (updateWanted || (gate?.canApplyNow(isGamePage()) ?? !isGamePage())) void applyUpdate();
        else rerender?.();
      },
      onRegisteredSW: (_url, reg) => {
        registration = reg;
        // Long-lived tabs and installed apps also pick up new releases.
        if (reg) setInterval(() => void reg.update(), UPDATE_CHECK_INTERVAL_MS);
        if (reg && updateWanted) void reg.update().catch(() => undefined);
      },
      onOfflineReady: () => {
        offlineReady = true;
        rerender?.();
      }
    });
  });
}
