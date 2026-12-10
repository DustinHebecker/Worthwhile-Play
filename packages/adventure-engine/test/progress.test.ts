import { describe, expect, it } from 'vitest';
import type { Translator } from '@wp/game-core';
import { compile, initialState } from '../src';
import { progressLabel } from '../src/define';
import { ADVENTURE_UI_MESSAGES } from '../src/view/messages';
import type { AdventureState } from '../src/types';
import { WATCHTOWER } from './fixture';

/** A translator over the shared interface texts of one locale (as the host builds it from the game's messages). */
const translator = (locale: string): Translator => {
  const own = (ADVENTURE_UI_MESSAGES[locale] ?? {}) as Record<string, string>;
  const t = ((key: string, params?: Readonly<Record<string, string | number>>) =>
    (own[key] ?? key).replace(/\{(\w+)\}/g, (_, k: string) => String(params?.[k] ?? `{${k}}`))) as Translator;
  return Object.assign(t, { locale, direction: 'ltr' as const });
};

describe('progressLabel: where a save stands, for a campaign chooser', () => {
  const c = compile(WATCHTOWER);
  const at = (chapter: number, ended: string | null = null): AdventureState => ({ ...initialState(c, 1), chapter, ended });
  const chapters = WATCHTOWER.chapters.length;

  it('numbers chapters from 1 without a prologue', () => {
    expect(chapters).toBeGreaterThan(1);
    expect(progressLabel(c, at(0), translator('en'))).toBe('Chapter 1');
    expect(progressLabel(c, at(1), translator('en'))).toBe('Chapter 2');
    expect(progressLabel(c, at(1), translator('de'))).toBe('Kapitel 2');
  });

  it('calls the first chapter the prologue when the adventure has one, and counts the chapters after it', () => {
    const p = compile({ ...WATCHTOWER, prologue: true });
    expect(progressLabel(p, at(0), translator('en'))).toBe('Prologue');
    expect(progressLabel(p, at(1), translator('en'))).toBe('Chapter 1');
    expect(progressLabel(p, at(0), translator('de'))).toBe('Prolog');
  });

  it('says finished once a complete adventure reaches an ending, whatever the chapter', () => {
    const done = compile({ ...WATCHTOWER, complete: true });
    expect(progressLabel(done, at(0, 'any-end'), translator('en'))).toBe('Finished');
    expect(progressLabel(done, at(chapters, 'any-end'), translator('de'))).toBe('Abgeschlossen');
  });

  it('at the provisional ending of an unfinished adventure, names the last chapter played as done and more to come', () => {
    expect(progressLabel(c, at(chapters, 'any-end'), translator('en'))).toBe(`Chapter ${chapters} ✓ · more to come`);
    expect(progressLabel(c, at(chapters, 'any-end'), translator('de'))).toBe(`Kapitel ${chapters} ✓ · Fortsetzung folgt`);
    const p = compile({ ...WATCHTOWER, prologue: true });
    expect(progressLabel(p, at(1, 'any-end'), translator('en'))).toBe('Prologue ✓ · more to come');
    expect(progressLabel(c, at(0, 'any-end'), translator('en'))).toBe('Chapter 1 ✓ · more to come');
  });

  it('stays within the chapters for a save past the last chapter or with a negative chapter', () => {
    expect(progressLabel(c, at(chapters + 3), translator('en'))).toBe(`Chapter ${chapters}`);
    expect(progressLabel(c, at(-2), translator('en'))).toBe('Chapter 1');
  });

  it('has nothing to say for an adventure without chapters', () => {
    const none = compile({ ...WATCHTOWER, chapters: [] });
    expect(progressLabel(none, at(0), translator('en'))).toBeUndefined();
  });

  it('every locale has the three texts, and the chapter text places the number', () => {
    for (const [locale, own] of Object.entries(ADVENTURE_UI_MESSAGES)) {
      const m = own as Record<string, string>;
      for (const k of ['adv.progress.chapter', 'adv.progress.prologue', 'adv.progress.finished', 'adv.progress.chapterDone']) expect(m[k], `${locale} ${k}`).toBeTruthy();
      expect(m['adv.progress.chapter'], locale).toContain('{n}');
      expect(m['adv.progress.chapterDone'], locale).toContain('{chapter}');
    }
    expect(Object.keys(ADVENTURE_UI_MESSAGES)).toHaveLength(16);
  });
});
