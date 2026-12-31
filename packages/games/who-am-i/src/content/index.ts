import { createLocaleContent } from '@wp/game-core';
// Type only (erased at build time): makes the loader table below exhaustive for the 16 UI locales.
import type { SupportedLocale } from '@wp/localization';
import type { Figure } from '../rules';
import { parseFigures } from './parse';

/** One chunk per language (ADR 0011): only the UI locale and the English fallback are loaded. */
export const CONTENT_LOADERS: Readonly<Record<SupportedLocale, () => Promise<readonly Figure[]>>> = {
  de: () => import('./de').then((m) => parseFigures(m.figures)),
  en: () => import('./en').then((m) => parseFigures(m.figures)),
  nl: () => import('./nl').then((m) => parseFigures(m.figures)),
  es: () => import('./es').then((m) => parseFigures(m.figures)),
  fr: () => import('./fr').then((m) => parseFigures(m.figures)),
  ru: () => import('./ru').then((m) => parseFigures(m.figures)),
  'zh-Hans': () => import('./zh-Hans').then((m) => parseFigures(m.figures)),
  ko: () => import('./ko').then((m) => parseFigures(m.figures)),
  ja: () => import('./ja').then((m) => parseFigures(m.figures)),
  ar: () => import('./ar').then((m) => parseFigures(m.figures)),
  pt: () => import('./pt').then((m) => parseFigures(m.figures)),
  it: () => import('./it').then((m) => parseFigures(m.figures)),
  pl: () => import('./pl').then((m) => parseFigures(m.figures)),
  tr: () => import('./tr').then((m) => parseFigures(m.figures)),
  uk: () => import('./uk').then((m) => parseFigures(m.figures)),
  hi: () => import('./hi').then((m) => parseFigures(m.figures))
};

const store = createLocaleContent<readonly Figure[]>(CONTENT_LOADERS);
export const preloadContent = (locale: string): Promise<void> => store.preload(locale);
export const figuresFor = (locale: string): readonly Figure[] => store.get(locale);
