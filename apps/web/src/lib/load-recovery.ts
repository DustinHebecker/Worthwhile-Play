/**
 * One automatic recovery when a game's code cannot be loaded (2026-12-23): after a deploy a browser could hold a
 * wrong answer for a build file (the app's HTML instead of the script) in its offline cache. The page then clears the
 * offline caches, unregisters the service worker and reloads — once a minute at most, so a real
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
export const RECOVERY_PAUSE_MS = 60 * 1000;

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
  await freshStart(env);
  return true;
}

const START_KEY = 'wp-start-tries';
const FORGET_MS = 3 * 60 * 1000;
const START_TRIES = 5;
/**
 * The texts of the app itself did not load. While a new release goes live a build file can be missing for some seconds
 * (2026-12-30: the page then came in English, or stayed empty): reloads after 1, 2, 4, 8 and 16 s, as `public/boot.js`
 * does for the start file and with the same count. False offline and after the last try: go on with what there is.
 */
export async function recoverStart(env: RecoveryEnv, wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))): Promise<boolean> {
  try {
    if (!env.storage) return false;
    const [tries = 0, last = 0] = (env.storage.getItem(START_KEY) ?? '0 0').split(' ').map(Number);
    const count = Math.abs(env.now() - last) < FORGET_MS && Number.isInteger(tries) ? tries : 0;
    if (count >= START_TRIES || !(await env.online())) return false;
    await wait(1000 * 2 ** count);
    env.storage.setItem(START_KEY, `${count + 1} ${env.now()}`);
  } catch {
    return false;
  }
  await freshStart(env);
  return true;
}

/** Offline caches and service worker away, then the page again. */
async function freshStart(env: RecoveryEnv): Promise<void> {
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
