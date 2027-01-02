/** The words of the story, one chunk per language: loaded when somebody chooses the story, so menu and free flight stay light. */
import { createLocaleContent } from '@wp/game-core';
import type { StoryTexts } from './story-texts/en';

export type { StoryTexts } from './story-texts/en';
export type StoryKey = keyof StoryTexts['say'];
export const storyTexts = createLocaleContent<StoryTexts>({
  en: () => import('./story-texts/en').then((m) => m.en),
  de: () => import('./story-texts/de').then((m) => m.de),
  nl: () => import('./story-texts/nl').then((m) => m.nl),
  es: () => import('./story-texts/es').then((m) => m.es),
  fr: () => import('./story-texts/fr').then((m) => m.fr),
  ru: () => import('./story-texts/ru').then((m) => m.ru),
  'zh-Hans': () => import('./story-texts/zh-Hans').then((m) => m.zhHans),
  ko: () => import('./story-texts/ko').then((m) => m.ko),
  ja: () => import('./story-texts/ja').then((m) => m.ja),
  ar: () => import('./story-texts/ar').then((m) => m.ar),
  pt: () => import('./story-texts/pt').then((m) => m.pt),
  it: () => import('./story-texts/it').then((m) => m.it),
  pl: () => import('./story-texts/pl').then((m) => m.pl),
  tr: () => import('./story-texts/tr').then((m) => m.tr),
  uk: () => import('./story-texts/uk').then((m) => m.uk),
  hi: () => import('./story-texts/hi').then((m) => m.hi)
});
/** Puts values into a text. */
export const filled = (text: string, values: Readonly<Record<string, string | number>> = {}): string => text.replace(/\{(\w+)\}/g, (hole, name: string) => (name in values ? String(values[name]) : hole));
