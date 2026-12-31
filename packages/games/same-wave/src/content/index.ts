import { createLocaleContent, type SupportedLocale } from '@wp/game-core';
import type { LocaleContent } from '../scales';

/** The ends of the scales, one chunk per locale (ADR 0011); nothing imports a locale file statically. */
export const CONTENT_LOADERS: Readonly<Record<SupportedLocale, () => Promise<LocaleContent>>> = {
  de: () => import('./de').then((m) => m.content),
  en: () => import('./en').then((m) => m.content),
  nl: () => import('./nl').then((m) => m.content),
  es: () => import('./es').then((m) => m.content),
  fr: () => import('./fr').then((m) => m.content),
  ru: () => import('./ru').then((m) => m.content),
  'zh-Hans': () => import('./zh-Hans').then((m) => m.content),
  ko: () => import('./ko').then((m) => m.content),
  ja: () => import('./ja').then((m) => m.content),
  ar: () => import('./ar').then((m) => m.content),
  pt: () => import('./pt').then((m) => m.content),
  it: () => import('./it').then((m) => m.content),
  pl: () => import('./pl').then((m) => m.content),
  tr: () => import('./tr').then((m) => m.content),
  uk: () => import('./uk').then((m) => m.content),
  hi: () => import('./hi').then((m) => m.content)
};

const store = createLocaleContent<LocaleContent>(CONTENT_LOADERS);
/** Loads a UI locale and the English fallback (`GameModule.preload`). */
export const preloadContent = (locale: string): Promise<void> => store.preload(locale);
/** The scales of a preloaded locale, else English. */
export const contentFor = (locale: string): LocaleContent => store.get(locale);
