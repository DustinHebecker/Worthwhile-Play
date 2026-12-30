/*
 * Runs before the app and under a name that never changes. While a new release goes live, the page can already be the
 * new one and a build file still missing (the server then answers with the app's HTML): the start file or the styles
 * fail, and the page would stay empty. So, once the site answers: offline caches away, service worker away, reload; after
 * 1, 2, 4, 8 and 16 seconds, then every minute. src/lib/load-recovery.ts counts under the same mark for the texts and
 * looks after everything loaded later.
 */
(() => {
  const KEY = 'wp-start-tries';
  /** Older attempts do not count, ms. */
  const FORGET = 180000;
  let busy = false;

  const recover = async () => {
    if (busy) return;
    busy = true;
    try {
      const [tries, last] = (sessionStorage.getItem(KEY) ?? '0 0').split(' ').map(Number);
      const count = Math.abs(Date.now() - last) < FORGET ? tries : 0;
      await new Promise((resolve) => setTimeout(resolve, count < 5 ? 1000 * 2 ** count : 60000));
      const answer = await fetch(`/?wp-online=${Date.now()}`, { cache: 'no-store' });
      if (!answer.ok) throw new Error('no answer');
      sessionStorage.setItem(KEY, `${count + 1} ${Date.now()}`);
    } catch {
      // Offline, or no storage to remember the attempt: again when the connection is back.
      busy = false;
      addEventListener('online', recover, { once: true });
      return;
    }
    try {
      for (const name of await caches.keys()) await caches.delete(name);
      const registration = await navigator.serviceWorker.getRegistration();
      await Promise.race([registration?.unregister(), new Promise((resolve) => setTimeout(resolve, 3000))]);
    } catch {
      // Neither is needed for a fresh start.
    }
    location.reload();
  };

  addEventListener('wp-start-failed', () => void recover());
  addEventListener(
    'error',
    (event) => {
      const file = event.target;
      const needed = file instanceof HTMLScriptElement || (file instanceof HTMLLinkElement && file.rel === 'stylesheet');
      if (needed && !document.getElementById('app')?.firstChild) void recover();
    },
    true
  );
})();
