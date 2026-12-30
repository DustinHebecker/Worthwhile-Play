// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { lookForUpdate, newerRelease, requestUpdate, setUpdateHandler } from '../src/lib/update';
import { showMissing } from '../src/pages/not-found';
import { loadLocale, UI_MESSAGES } from '../src/i18n';

afterEach(() => {
  setUpdateHandler(undefined);
  document.body.replaceChildren();
});
const worker = (state: string) => Object.assign(new EventTarget(), { state });
const registration = (found: { installing?: unknown; waiting?: unknown }, update = () => Promise.resolve()) => ({ installing: null, waiting: null, update, ...found }) as never;

describe('newerRelease', () => {
  it('says no when the server has nothing newer, also offline', async () => {
    expect(await newerRelease(registration({}))).toBe(false);
    expect(await newerRelease(registration({}, () => Promise.reject(new Error('offline'))))).toBe(false);
  });
  it('says yes at once when one is waiting already', async () => {
    expect(await newerRelease(registration({ waiting: worker('installed') }))).toBe(true);
  });
  it.each([['installed', true], ['redundant', false]])('waits for the download, which ends as %s', async (end, found) => {
    const w = worker('installing');
    let answer: boolean | undefined;
    const asked = newerRelease(registration({ installing: w })).then((x) => (answer = x));
    await new Promise((r) => setTimeout(r, 5));
    expect(answer).toBeUndefined();
    w.dispatchEvent(new Event('statechange'));
    await new Promise((r) => setTimeout(r, 5));
    expect(answer).toBeUndefined();
    w.state = end;
    w.dispatchEvent(new Event('statechange'));
    await asked;
    expect(answer).toBe(found);
  });
});

describe('a page for something this release does not know', () => {
  let en: Readonly<Record<string, string>>;
  beforeAll(async () => {
    await loadLocale('en');
    en = UI_MESSAGES.en!;
  });
  const show = () => {
    const main = document.createElement('main');
    document.body.append(main);
    showMissing(main, { t: ((key: string) => en[key]) as never });
    return () => main.querySelector('h1')!.textContent;
  };
  it('says at once that it does not exist when the app came from the network', () => {
    expect(show()()).toBe(en['game.notFound']);
    setUpdateHandler({ request: vi.fn(), look: () => undefined });
    expect(show()()).toBe(en['game.notFound']);
  });
  it('looks for a newer release first, and says so only when there is none', async () => {
    let none = () => {};
    setUpdateHandler({ request: vi.fn(), look: () => new Promise((resolve) => (none = resolve)) });
    const title = show();
    document.title = `${title()} · Worthwhile Play`;
    expect(title()).toBe(en['game.lookingForNewer']);
    expect(document.querySelector('[data-testid=missing] a')!.getAttribute('href')).toBe('/');
    none();
    await new Promise((r) => setTimeout(r));
    expect(title()).toBe(en['game.notFound']);
    expect(document.title).toBe(`${en['game.notFound']} · Worthwhile Play`);
  });
  it('leaves the title of another page alone when the answer comes late', async () => {
    let none = () => {};
    setUpdateHandler({ request: vi.fn(), look: () => new Promise((resolve) => (none = resolve)) });
    show();
    document.body.replaceChildren();
    document.title = 'Chess';
    none();
    await new Promise((r) => setTimeout(r));
    expect(document.title).toBe('Chess');
  });
});

describe('requests', () => {
  it('go to the handler, if there is one', () => {
    const request = vi.fn();
    setUpdateHandler({ request, look: () => undefined });
    requestUpdate();
    requestUpdate(true);
    expect(request.mock.calls).toEqual([[false], [true]]);
    setUpdateHandler(undefined);
    expect(() => requestUpdate()).not.toThrow();
    expect(lookForUpdate()).toBeUndefined();
  });
});
