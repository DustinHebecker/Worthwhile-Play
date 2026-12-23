/**
 * One automatic recovery when a game's code cannot be loaded (2026-12-23): after a deploy a browser could hold a
 * wrong answer for a build file (the app's HTML instead of the script) in its offline cache. The page then clears the
 * offline caches, unregisters the service worker and reloads — once per ten minutes, so a real
 * outage still ends in the plain "could not be loaded" message instead of a reload loop. Only when the site answers
 * (offline, clearing would throw away every game kept for offline play), and the service worker is unregistered
 * before the reload: an old worker with an emptied cache would otherwise answer navigations with nothing (ERR_FAILED).
 */
export interface RecoveryEnv {
  readonly storage: Pick<Storage, 'getItem' | 'setItem'> | undefined;
  readonly caches: Pick<CacheStorage, 'keys' | 'delete'> | undefined;
  readonly serviceWorker: Pick<ServiceWorkerContainer, 'getRegistration'> | undefined;
  /** Whether the site answers right now (a fresh request past every cache and the service worker's precache). */
  readonly online: () => Promise<boolean>;
  readonly reload: () => void;
  readonly now: () => number;
}

const KEY = 'wp-load-recovery';
export const RECOVERY_PAUSE_MS = 10 * 60 * 1000;

/** True when a recovery reload was started (the caller shows "loading" meanwhile), false when it is too soon again. */
export async function recoverFromLoadFailure(env: RecoveryEnv): Promise<boolean> {
  const now = env.now();
  let last = Number.NaN;
  try {
    last = Number(env.storage?.getItem(KEY));
  } catch {
    // Storage blocked: without a guard there is no safe retry.
    return false;
  }
  if (!env.storage || (Number.isFinite(last) && now - last >= 0 && now - last < RECOVERY_PAUSE_MS)) return false;
  let reachable = false;
  try {
    reachable = await env.online();
  } catch {
    reachable = false;
  }
  if (!reachable) return false;
  try {
    env.storage.setItem(KEY, String(now));
  } catch {
    return false;
  }
  try {
    const names = (await env.caches?.keys()) ?? [];
    await Promise.all(names.map((name) => env.caches?.delete(name)));
  } catch {
    // Best effort: the reload below still fetches what the caches no longer hold.
  }
  try {
    // The page registers the current release again after the reload.
    const registration = await env.serviceWorker?.getRegistration();
    await Promise.race([registration?.unregister(), new Promise((resolve) => setTimeout(resolve, 3000))]);
  } catch {
    // No service worker: reload anyway.
  }
  env.reload();
  return true;
}

/** The browser's own services (each optional: private modes and old browsers may lack them). */
export function browserRecoveryEnv(): RecoveryEnv {
  let storage: Storage | undefined;
  try {
    storage = window.sessionStorage;
  } catch {
    storage = undefined;
  }
  return {
    storage,
    caches: typeof caches === 'undefined' ? undefined : caches,
    serviceWorker: typeof navigator !== 'undefined' && 'serviceWorker' in navigator ? navigator.serviceWorker : undefined,
    online: async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        // A query the precache does not know, so the service worker passes it to the network.
        const response = await fetch(`/?wp-online=${Date.now()}`, { cache: 'no-store', signal: controller.signal });
        return response.ok;
      } finally {
        clearTimeout(timer);
      }
    },
    reload: () => window.location.reload(),
    now: () => Date.now()
  };
}
