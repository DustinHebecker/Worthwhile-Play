/**
 * The stage of a game fills the screen: the browser's own full screen where it exists (Android, tablets, desktop), held in landscape
 * where that can be locked; elsewhere (iPhone) the stage covers the page. Leaving always works: button, Escape, back.
 */
export interface FullScreen {
  readonly active: boolean;
  /** Needs a user gesture for the browser's full screen; without one the stage still covers the page. */
  enter(): void;
  leave(): void;
  dispose(): void;
}

type Lockable = ScreenOrientation & { lock?: (orientation: string) => Promise<void> };

export function createFullScreen(stage: HTMLElement, onChange: (active: boolean, byBrowser: boolean) => void): FullScreen {
  let active = false;
  let native = false;
  const set = (on: boolean, byBrowser = false) => {
    if (active === on) return;
    active = on;
    stage.classList.toggle('is-full', on);
    onChange(on, byBrowser);
  };
  const orientation = (): Lockable | undefined => (typeof screen === 'undefined' ? undefined : (screen.orientation as Lockable | undefined));
  const onNative = () => {
    const mine = document.fullscreenElement === stage;
    // The browser ended it (Escape, back gesture): follow.
    if (native && !mine) {
      native = false;
      set(false, true);
    }
  };
  document.addEventListener('fullscreenchange', onNative);
  return {
    get active() {
      return active;
    },
    enter() {
      if (active) return;
      set(true);
      if (typeof stage.requestFullscreen !== 'function') return;
      stage
        .requestFullscreen({ navigationUI: 'hide' })
        .then(() => {
          // Left again before the browser was ready.
          if (!active) return document.exitFullscreen();
          native = true;
          return orientation()?.lock?.('landscape');
        })
        .catch(() => undefined);
    },
    leave() {
      const was = native;
      native = false;
      set(false);
      if (was && document.fullscreenElement === stage) void document.exitFullscreen().catch(() => undefined);
    },
    dispose() {
      document.removeEventListener('fullscreenchange', onNative);
      this.leave();
    }
  };
}
