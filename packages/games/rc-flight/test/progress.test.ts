import { describe, expect, it } from 'vitest';
import { createTestLibrary } from '@wp/testing';
import { createProgress } from '../src/progress';
import { beginStory, NO_PROGRESS } from '../src/story';

const done = (id: 'parcel' | 'pizza') => ({ ...beginStory(id), step: 9 });
const late = { ...beginStory('medicine'), out: true };
const memory = () => {
  const kept = new Map<string, unknown>();
  return { kept, get: (k: string) => kept.get(k), set: (k: string, v: unknown) => void kept.set(k, v) };
};
describe('progress of the story', () => {
  it('is kept in the library and read by the next one', async () => {
    const { library } = createTestLibrary('rc-flight');
    const first = createProgress({ library }, 'Story');
    await first.ready;
    expect(first.now()).toEqual(NO_PROGRESS);
    expect(await first.note(done('parcel'))).toBe(true);
    expect((await library.list()).map((i) => i.name)).toEqual(['Story']);
    const second = createProgress({ library }, 'Story');
    await second.ready;
    expect(second.now().done).toEqual(['parcel']);
  });
  it('counts a mission finished before the library has answered, and one from another tab', async () => {
    const { library } = createTestLibrary('rc-flight');
    const [a, b] = [createProgress({ library }, 'Story'), createProgress({ library }, 'Story')];
    await Promise.all([a.note(done('parcel')), b.ready]);
    await b.note(done('pizza'));
    expect(b.now().done).toEqual(['parcel', 'pizza']);
    expect((await library.get('story'))!.data).toEqual({ done: ['parcel', 'pizza'], late: {} });
  });
  it('forgets missed limits once the mission is done', async () => {
    const { library } = createTestLibrary('rc-flight');
    const p = createProgress({ library }, 'Story');
    await p.note(late);
    await p.note(late);
    expect(p.now().late).toEqual({ medicine: 2 });
    await p.note({ ...late, out: false, step: 2 });
    const next = createProgress({ library }, 'Story');
    await next.ready;
    expect(next.now()).toEqual({ done: ['medicine'], late: {} });
  });
  it('uses the preferences where there is no library', async () => {
    const preferences = memory();
    await createProgress({ preferences }, 'Story').note(done('parcel'));
    const next = createProgress({ preferences }, 'Story');
    await next.ready;
    expect(next.now().done).toEqual(['parcel']);
    // Without either it lasts as long as the page.
    const alone = createProgress({}, 'Story');
    await alone.note(done('parcel'));
    expect(alone.now().done).toEqual(['parcel']);
  });
  it('goes on with what it knows if the library fails, and says so', async () => {
    const no = () => Promise.reject(new Error('no'));
    const p = createProgress({ library: { list: no, get: no, put: no, delete: no } }, 'Story');
    await p.ready;
    expect(await p.note(done('parcel'))).toBe(false);
    expect(p.now().done).toEqual(['parcel']);
  });
});
