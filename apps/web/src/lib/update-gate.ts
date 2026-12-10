/**
 * When a waiting app update may be applied (a page reload) without interrupting play.
 *
 * Outside a game an update is always applied at once. On a game page it is applied only while the page is
 * idle: nobody has touched it (pointer or key) since it was loaded, or since it came back after a long time
 * in the background. Games save after every logical change and flush on `visibilitychange`/`pagehide`, and
 * resume is contract-tested, so reloading an idle game page loses nothing. During active play the update
 * waits (footer button) until the player leaves the game or the page has been in the background for a while.
 *
 * Without this, an installed app opened straight into a game, or a tab left on a game page for days, kept
 * running an old cached release indefinitely (the waiting service worker only takes over once every page it
 * controls is closed).
 */
export const RESUME_AFTER_MS = 5 * 60 * 1000;

export interface UpdateGate {
  /** May a waiting update be applied now (`gamePage`: the current page is a game)? */
  canApplyNow(gamePage: boolean): boolean;
  dispose(): void;
}

export interface UpdateGateOptions {
  readonly doc: Document;
  readonly win: Window;
  readonly now?: () => number;
  /** The page is visible again after at least RESUME_AFTER_MS in the background (and is idle again). */
  readonly onResume?: () => void;
}

export function createUpdateGate(options: UpdateGateOptions): UpdateGate {
  const { doc, win } = options;
  const now = options.now ?? Date.now;
  let idle = true;
  let hiddenAt: number | undefined = doc.visibilityState === 'hidden' ? now() : undefined;
  const onInput = () => {
    idle = false;
  };
  const onVisibility = () => {
    if (doc.visibilityState === 'hidden') {
      hiddenAt ??= now();
      return;
    }
    const away = hiddenAt === undefined ? 0 : now() - hiddenAt;
    hiddenAt = undefined;
    if (away >= RESUME_AFTER_MS) {
      idle = true;
      options.onResume?.();
    }
  };
  win.addEventListener('pointerdown', onInput, true);
  win.addEventListener('keydown', onInput, true);
  doc.addEventListener('visibilitychange', onVisibility);
  return {
    canApplyNow: (gamePage) => !gamePage || idle,
    dispose() {
      win.removeEventListener('pointerdown', onInput, true);
      win.removeEventListener('keydown', onInput, true);
      doc.removeEventListener('visibilitychange', onVisibility);
    }
  };
}
