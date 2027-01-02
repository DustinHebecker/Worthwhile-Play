// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GameInstance, GameLibrary } from '@wp/game-core';
import { createTestContext, createTestLibrary } from '@wp/testing';
import game from '../src/index';
import { crewOf, MISSION_IDS, missionOf, type MissionId } from '../src/missions';
import type { FlightRenderer, Scenery } from '../src/render3d';
import { newFlight, type FlightState } from '../src/rules';
import { storyTexts } from '../src/story-texts';
import { createRcFlight, RESUME_SECONDS } from '../src/view';

const mounted: GameInstance<FlightState>[] = [];
afterEach(() => mounted.splice(0).forEach((m) => m.dispose()));

/** The game in a page, with a library that may be shared: closing it and mounting anew is a reload. */
function mount(library: GameLibrary | undefined = createTestLibrary('rc-flight').library) {
  let queue: ((now: number) => void)[] = [];
  let now = 1000;
  const seen: Scenery[] = [];
  const made: string[] = [];
  const renderer: FlightRenderer = { canvas: document.createElement('canvas'), render: (_p, _c, _a, s) => void seen.push(s), resize: () => undefined, setQuality: () => undefined, setCamera: () => undefined, cut: () => undefined, where: () => ({ x: 3, y: 0, ahead: true }), dispose: () => undefined };
  const ctx = createTestContext(game as never, 'en', document.createElement('div'), { library });
  const instance = createRcFlight(ctx.context, { createRenderer: (_place, spec) => (made.push(spec.id), renderer), schedule: (fn) => queue.push(fn), cancel: () => void (queue = []) });
  mounted.push(instance);
  const q = <T extends HTMLElement = HTMLElement>(id: string) => ctx.context.root.querySelector<T>(`[data-testid="${id}"]`);
  const radio = (box: string, value: string) => q(`choose-${box}`)!.querySelector<HTMLInputElement>(`input[value="${value}"]`)!;
  const frames = (n: number) => {
    for (let i = 0; i < n; i++) {
      const all = queue;
      queue = [];
      now += 1000 / 60 + 0.001;
      for (const fn of all) fn(now);
    }
  };
  return { ctx, instance, q, radio, frames, seen, made, library };
}
type Mounted = ReturnType<typeof mount>;
const missionPage = async (m: Mounted) => {
  m.radio('mode', 'story').click();
  await vi.waitFor(() => expect(m.q('mission-about')).not.toBeNull());
};
/** A mission one tick before its end, then flown on. */
const endOf = (m: Mounted, id: MissionId, how: 'won' | 'late') => {
  const s = newFlight({ seed: 1, mode: 'story', mission: id });
  const last = missionOf(id).steps.length - 1;
  const brought = missionOf(id).steps.flatMap((x) => (x.do === 'bring' ? x.items.map((i) => ({ i, p: x.zone.p })) : []));
  const zone = missionOf(id).steps[last]!;
  if (zone.do !== 'bring') throw new Error('brings something last');
  const items = s.items.map((i, k) => {
    const to = brought.find((b) => b.i === k);
    return how === 'won' && to ? { ...i, at: 'rest' as const, p: to.p } : i;
  });
  const crew = how === 'won' ? crewOf(missionOf(id), last) : undefined;
  m.instance.restore({ ...s, plane: crew?.plane ?? s.plane, phase: 'flying', items, hoist: how === 'won' ? { ...s.hoist, held: -1 } : s.hoist, body: { ...s.body, p: [0, 0, 60], v: [11, 0, 0] }, clock: how === 'late' ? missionOf(id).limit! * 60 * (s.story!.ease ? 1.6 : 1) : 900, tick: 900, story: { ...s.story!, step: how === 'won' ? last : 0 } });
  m.q('continue-flight')!.click();
  m.frames(Math.ceil(RESUME_SECONDS * 60) + 120);
};
const doneIn = (library: GameLibrary | undefined, ids: readonly MissionId[]) => library!.put({ id: 'story', name: 'Story', data: { done: ids, late: {} } });

describe('the page of the story', () => {
  it('shows all missions, and only the first one is open', async () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    m.radio('mode', 'story').click();
    expect(m.q('story-loading')).not.toBeNull();
    expect(m.q<HTMLButtonElement>('start')!.disabled).toBe(true);
    await missionPage(m);
    expect(m.q<HTMLButtonElement>('start')!.disabled).toBe(false);
    const all = [...m.q('choose-mission')!.querySelectorAll<HTMLInputElement>('input')];
    expect(all.map((i) => i.value)).toEqual([...MISSION_IDS]);
    expect(all.filter((i) => !i.disabled).map((i) => i.value)).toEqual(['parcel']);
    expect(all.find((i) => i.checked)!.value).toBe('parcel');
    // Not by colour alone.
    expect(m.q('choose-mission')!.textContent).toMatch(/1\. The first parcel.*open.*2\. Pizza for two terraces.*locked/);
    expect(m.q('mission-about')!.textContent).toContain('Mission 1: The first parcel');
    expect(m.q('story-progress')!.textContent).toMatch(new RegExp(`^0 of ${MISSION_IDS.length} missions done`));
    // The focus stays on the chosen mode, though the page was drawn anew.
    m.radio('mode', 'story').focus();
    expect([m.q('choose-place'), m.q('choose-time'), m.q('menu-planes'), m.q('menu-best')]).toEqual([null, null, null, null]);
    expect(m.ctx.missingKeys).toEqual([]);
  });
  it('offers the aircraft of a mission without changing the choice for the other modes', async () => {
    const { library } = createTestLibrary('rc-flight');
    await doneIn(library, ['parcel', 'pizza', 'fetch', 'photo']);
    const m = mount(library);
    m.instance.newGame({ seed: 4 });
    await missionPage(m);
    // Goes on with the next one.
    expect(m.radio('mission', 'medicine').checked).toBe(true);
    // One that is done can be flown again.
    m.radio('mission', 'pizza').click();
    expect(m.instance.serialize()).toMatchObject({ plane: 'camdrone', story: { id: 'pizza' } });
    m.radio('mission', 'medicine').click();
    expect(m.q('mission-limit')!.textContent).toBe('Time limit: 3:00');
    m.radio('flyer', 'gyro').click();
    expect(document.activeElement).toBe(m.radio('flyer', 'gyro'));
    expect(m.instance.serialize()).toMatchObject({ mode: 'story', plane: 'gyro', place: 'cliff', story: { id: 'medicine' } });
    m.radio('mode', 'free').click();
    expect(m.instance.serialize()).toMatchObject({ mode: 'free', plane: 'trainer', place: 'bridges' });
    expect('story' in m.instance.serialize()).toBe(false);
  });
  it('starts the mission it shows when the remembered one is done already', async () => {
    const { library } = createTestLibrary('rc-flight');
    await library.put({ id: 'story', name: 'Story', data: { done: ['parcel', 'pizza', 'fetch', 'photo'], late: { medicine: 2 } } });
    const m = mount(library);
    m.ctx.preferences.set('setup', { mode: 'story', mission: 'parcel' });
    const again = createRcFlight(m.ctx.context, { schedule: () => 1, cancel: () => undefined });
    mounted.push(again);
    again.newGame({ seed: 4 });
    await vi.waitFor(() => expect(m.ctx.context.root.querySelectorAll('[data-testid="mission-about"]')).toHaveLength(1));
    // With the time that two missed limits have earned.
    expect(again.serialize()).toMatchObject({ phase: 'ready', place: 'cliff', story: { id: 'medicine', ease: true } });
  });
  it('never starts a locked mission that was chosen on another device', async () => {
    const m = mount();
    m.ctx.preferences.set('setup', { mode: 'story', mission: 'baskets' });
    await doneIn(m.library, ['parcel']);
    const other = createRcFlight(m.ctx.context, { schedule: () => 1, cancel: () => undefined });
    mounted.push(other);
    other.newGame({ seed: 4 });
    await vi.waitFor(() => expect(other.serialize().story?.id).toBe('pizza'));
  });
});

describe('words that do not come', () => {
  afterEach(() => vi.restoreAllMocks());
  it('leave a button to try again, and nothing that could be started', async () => {
    const load = vi.spyOn(storyTexts, 'preload').mockRejectedValueOnce(new Error('offline'));
    vi.spyOn(storyTexts, 'isLoaded').mockReturnValue(false);
    const m = mount();
    m.instance.newGame({ seed: 4 });
    m.radio('mode', 'story').click();
    await vi.waitFor(() => expect(m.q('story-failed')).not.toBeNull());
    expect(load).toHaveBeenCalledTimes(1);
    expect(m.q<HTMLButtonElement>('start')!.disabled).toBe(true);
    // The other modes go on.
    m.radio('mode', 'free').click();
    expect(m.q<HTMLButtonElement>('start')!.disabled).toBe(false);
    m.radio('mode', 'story').click();
    m.q('story-retry')!.click();
    await vi.waitFor(() => expect(m.q('mission-about')).not.toBeNull());
  });
  it('are English where only the own language is missing, without asking again and again', async () => {
    await storyTexts.preload('en');
    const load = vi.spyOn(storyTexts, 'preload').mockResolvedValue(undefined);
    vi.spyOn(storyTexts, 'isLoaded').mockReturnValue(false);
    const m = mount();
    m.instance.newGame({ seed: 4 });
    await missionPage(m);
    expect(m.q('mission-about')!.textContent).toContain('The first parcel');
    expect(load).toHaveBeenCalledTimes(1);
  });
});

describe('a mission in flight', () => {
  const begin = async () => {
    const m = mount();
    m.instance.newGame({ seed: 4 });
    await missionPage(m);
    m.q('start')!.click();
    m.frames(200);
    return m;
  };
  it('tells the task, its number and distance, and marks the goal in the picture and at its edge', async () => {
    const m = await begin();
    expect(m.q('task')!.textContent).toBe('Fly into the pillar of light.');
    expect(m.q('hud-gate')!.textContent).toMatch(/^Task 1\/3 · \d+\u00a0m$/);
    expect(m.q('hud-clock')!.hidden).toBe(true);
    const zone = missionOf('parcel').steps[0]!;
    expect(m.seen.at(-1)!.mark).toEqual('zone' in zone ? zone.zone : null);
    expect(m.q('pointer')!.hidden).toBe(false);
  });
  it('is the same after a reload in its middle, paused, with its task', async () => {
    const m = await begin();
    const s = m.instance.serialize();
    const mid: FlightState = { ...s, story: { ...s.story!, step: 2 } };
    const again = mount();
    again.instance.restore(JSON.parse(JSON.stringify(mid)) as FlightState);
    expect(again.instance.serialize()).toEqual(mid);
    await vi.waitFor(() => expect(again.q('order')!.textContent).toContain('The first parcel'));
    expect(again.q('order')!.textContent).toContain('"Let go" shortly before the ring');
    again.frames(100);
    expect(again.instance.serialize()).toEqual(mid);
  });
  it('shows the time that is left where there is a limit', async () => {
    const m = mount();
    const s = newFlight({ seed: 1, mode: 'story', mission: 'medicine' });
    m.instance.restore({ ...s, phase: 'flying', clock: 60 * 60 });
    await vi.waitFor(() => expect(m.q('hud-clock')!.textContent).toBe('2:00 left'));
  });
});

describe('a change of aircraft', () => {
  it('puts the next one into the air after a countdown, with the parcel aboard and its own picture', async () => {
    const m = mount();
    const s = newFlight({ seed: 1, mode: 'story', mission: 'relay' });
    const bay = missionOf('relay').steps[0]!;
    if (bay.do !== 'land') throw new Error('land');
    m.instance.restore({ ...s, phase: 'flying', clock: 3000, tick: 3000, air: 0, ground: true, mishaps: 1, body: { ...s.body, p: [bay.zone.p[0], bay.zone.p[1], 0.2] } });
    await vi.waitFor(() => expect(m.q('order')!.textContent).toContain('Two aircraft'));
    const drawn = m.made.length;
    m.q('continue-flight')!.click();
    m.frames(Math.ceil(RESUME_SECONDS * 60) + 4);
    const now = m.instance.serialize();
    expect(now).toMatchObject({ plane: 'seacopter', phase: 'held', mishaps: 1, story: { step: 1 }, hoist: { held: 0 } });
    expect(now.clock).toBeGreaterThan(3000);
    expect(m.made.length).toBe(drawn + 1);
    expect(m.q('countdown')!.textContent).toBe('3');
    m.frames(190);
    expect(m.instance.serialize()).toMatchObject({ phase: 'flying', plane: 'seacopter' });
    expect(m.q('task')!.textContent).toContain('Hover above the ring');
    // And it is the same after a reload.
    const again = mount();
    const mid = m.instance.serialize();
    again.instance.restore(mid);
    expect(again.instance.serialize()).toEqual(mid);
  });
});

describe('the end of a mission', () => {
  it('opens the next one, which outlives a free flight and a reload', async () => {
    const m = mount();
    endOf(m, 'parcel', 'won');
    await vi.waitFor(() => expect(m.q('mission-end')!.textContent).toContain('The parcel has arrived'));
    expect(m.ctx.results.at(-1)!.outcome).toBe('won');
    expect(m.q('overlay')!.textContent).toContain('Mission accomplished');
    await vi.waitFor(async () => expect((await m.library!.get('story'))?.data).toMatchObject({ done: ['parcel'] }));
    // A free flight in between …
    m.instance.newGame({ seed: 5 });
    m.radio('mode', 'free').click();
    m.q('start')!.click();
    m.frames(300);
    const saved = m.instance.serialize();
    expect(saved).toMatchObject({ mode: 'free', phase: 'flying' });
    m.instance.dispose();
    // … and a reload: a new page with the same library.
    const next = mount(m.library);
    next.instance.restore(saved);
    next.q('end-flight')!.click();
    next.q('to-menu')!.click();
    await missionPage(next);
    expect(next.radio('mission', 'pizza').disabled).toBe(false);
    expect(next.radio('mission', 'fetch').disabled).toBe(true);
    expect(next.q('story-progress')!.textContent).toMatch(new RegExp(`^1 of ${MISSION_IDS.length} `));
  });
  it('leads to the page of the next mission, and starts nothing by itself', async () => {
    const m = mount();
    endOf(m, 'parcel', 'won');
    await vi.waitFor(() => expect(m.q('next-mission')!.textContent).toBe('Next mission: Pizza for two terraces'));
    m.q('next-mission')!.click();
    await vi.waitFor(() => expect(m.q('mission-about')!.textContent).toContain('Mission 2'));
    expect(m.q('menu')!.hidden).toBe(false);
    expect(m.instance.serialize()).toMatchObject({ phase: 'ready', plane: 'camdrone', story: { id: 'pizza', step: 0 } });
  });
  it('loses nothing when the time is up, and gives more time after the second try', async () => {
    const m = mount();
    endOf(m, 'medicine', 'late');
    await vi.waitFor(() => expect(m.q('overlay')!.textContent).toContain('Time is up'));
    expect(m.q('mission-end')!.textContent).toContain('Nothing is lost. Try again');
    expect(m.q('next-mission')).toBeNull();
    expect(m.ctx.results.at(-1)!.outcome).toBe('completed');
    m.q('again')!.click();
    expect(m.instance.serialize().story).toMatchObject({ id: 'medicine', ease: false, out: false, step: 0 });
    endOf(m, 'medicine', 'late');
    await vi.waitFor(() => expect(m.q('mission-end')!.textContent).toContain('Next time you have more time'));
    m.q('again')!.click();
    expect(m.instance.serialize().story).toMatchObject({ ease: true });
  });
  it('says so if the progress could not be kept', async () => {
    const no = () => Promise.reject(new Error('no'));
    const m = mount({ list: no, get: no, put: no, delete: no });
    endOf(m, 'parcel', 'won');
    await vi.waitFor(() => expect(m.q('overlay')!.textContent).toContain('could not be saved'));
  });
  it('the page says that the story is complete once every mission is done', async () => {
    for (const [ids, told] of [[MISSION_IDS.slice(0, -1), 'Each mission opens'], [MISSION_IDS, 'Those were all the missions']] as const) {
      const { library } = createTestLibrary('rc-flight');
      await doneIn(library, ids);
      const m = mount(library);
      m.instance.newGame({ seed: 4 });
      await missionPage(m);
      await vi.waitFor(() => expect(m.q('story-progress')!.textContent).toContain(`${ids.length} of ${MISSION_IDS.length}`));
      expect(m.q('story-progress')!.textContent).toContain(told);
    }
  });
  it('after the last mission there is no button to a next one', async () => {
    const { library } = createTestLibrary('rc-flight');
    await doneIn(library, MISSION_IDS.slice(0, -1));
    const m = mount(library);
    endOf(m, MISSION_IDS[MISSION_IDS.length - 1]!, 'won');
    await vi.waitFor(() => expect(m.q('overlay')!.textContent).toContain('Those were all the missions'));
    expect(m.q('next-mission')).toBeNull();
  });
});
