import { describe, expect, it, vi } from 'vitest';
import { recoverFromLoadFailure, RECOVERY_PAUSE_MS, type RecoveryEnv } from '../src/lib/load-recovery';

function env(over: Partial<RecoveryEnv> = {}) {
  const store = new Map<string, string>();
  const deleted: string[] = [];
  const unregister = vi.fn(async () => true);
  const reload = vi.fn();
  const e: RecoveryEnv = {
    storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v) },
    caches: { keys: async () => ['workbox-precache-v2', 'other'], delete: async (n) => (deleted.push(n), true) },
    serviceWorker: { getRegistration: async () => ({ unregister }) as unknown as ServiceWorkerRegistration },
    online: async () => true,
    reload,
    now: () => 1_000_000,
    ...over
  };
  return { e, store, deleted, unregister, reload };
}

describe('recoverFromLoadFailure', () => {
  it('clears every offline cache, unregisters the service worker (an old worker with an empty cache would answer nothing) and reloads', async () => {
    const { e, deleted, unregister, reload } = env();
    expect(await recoverFromLoadFailure(e)).toBe(true);
    expect(deleted).toEqual(['workbox-precache-v2', 'other']);
    expect(unregister).toHaveBeenCalledOnce();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('tries only once per ten minutes, so a real outage ends in the message instead of a reload loop', async () => {
    let t = 1_000_000;
    const { e, reload } = env({ now: () => t });
    expect(await recoverFromLoadFailure(e)).toBe(true);
    t += RECOVERY_PAUSE_MS - 1;
    expect(await recoverFromLoadFailure(e)).toBe(false);
    t += 1;
    expect(await recoverFromLoadFailure(e)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('never reloads without a place to remember the attempt (storage missing or blocked)', async () => {
    expect(await recoverFromLoadFailure(env({ storage: undefined }).e)).toBe(false);
    const blocked = env({ storage: { getItem: () => { throw new Error('blocked'); }, setItem: () => undefined } });
    expect(await recoverFromLoadFailure(blocked.e)).toBe(false);
    expect(blocked.reload).not.toHaveBeenCalled();
  });

  it('does nothing while the site does not answer: offline, the caches hold the games kept for offline play', async () => {
    for (const online of [async () => false, async () => { throw new Error('network'); }]) {
      const { e, deleted, unregister, reload, store } = env({ online });
      expect(await recoverFromLoadFailure(e)).toBe(false);
      expect(deleted).toEqual([]);
      expect(unregister).not.toHaveBeenCalled();
      expect(reload).not.toHaveBeenCalled();
      expect(store.size).toBe(0);
    }
  });

  it('still reloads when caches or the service worker are missing or fail', async () => {
    const { e, reload } = env({ caches: undefined, serviceWorker: { getRegistration: async () => { throw new Error('offline'); } } });
    expect(await recoverFromLoadFailure(e)).toBe(true);
    expect(reload).toHaveBeenCalledOnce();
  });
});
