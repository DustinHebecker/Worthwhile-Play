/**
 * Asking for the app update from pages that must not load the service-worker code themselves (tests,
 * game pages). `pwa.ts` registers the real handler; without one, `reload` reloads from the network.
 */
export interface UpdateHandler {
  request(reload: boolean): void;
  /** See `lookForUpdate`. */
  look(): Promise<void> | undefined;
}
let handler: UpdateHandler | undefined;

export function setUpdateHandler(next: UpdateHandler | undefined): void {
  handler = next;
}

/** A save was written by a newer release than this (cached) app: fetch the update and apply it when it is there. */
export function requestUpdate(reload = false): void {
  if (handler) handler.request(reload);
  else if (reload) location.reload();
}

/**
 * This app does not know what was asked for; a newer release may. Undefined when the app cannot be an old cached one.
 * Else a newer release is fetched and applied (the page reloads); the promise resolves only when there is none.
 */
export const lookForUpdate = (): Promise<void> | undefined => handler?.look();

type Release = Pick<ServiceWorkerRegistration, 'update' | 'waiting' | 'installing'>;
/** Asks the server for a newer release and waits for its download: is one there now? */
export async function newerRelease(registration: Release): Promise<boolean> {
  // Offline or refused: only what is already here counts.
  await registration.update().catch(() => undefined);
  const worker = registration.installing;
  if (!worker) return Boolean(registration.waiting);
  // No time limit: on a slow line the download takes as long as it takes. A failed one ends as "redundant".
  if (worker.state === 'installing')
    await new Promise<void>((resolve) => {
      const done = (): void => {
        if (worker.state === 'installing') return;
        worker.removeEventListener('statechange', done);
        resolve();
      };
      worker.addEventListener('statechange', done);
    });
  return (worker.state as ServiceWorkerState) !== 'redundant';
}
