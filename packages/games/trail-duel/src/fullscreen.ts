/**
 * The table fills the screen: the browser's full screen where there is one, elsewhere (iPhone) it covers the page. A phone that
 * lies flat does not know which way is up, so the picture is held as it is. `@wp/scene3d/fullscreen` holds it across instead.
 */
export interface FullScreen {
  readonly active: boolean;
  /** Needs a press for the browser's full screen. */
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
  const onNative = () => {
    // Escape or the back gesture ended it.
    if (!native || document.fullscreenElement === stage) return;
    native = false;
    set(false, true);
  };
  document.addEventListener('fullscreenchange', onNative);
  const full: FullScreen = {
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
          if (!active) return document.exitFullscreen();
          native = true;
          const held = screen.orientation as Lockable | undefined;
          return held?.lock?.(held.type);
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
      full.leave();
    }
  };
  return full;
}
