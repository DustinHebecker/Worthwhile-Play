import { createLocaleContent } from '@wp/game-core';
// Type only (erased at build time): makes the loader table below exhaustive for the 16 UI locales.
import type { SupportedLocale } from '@wp/localization';
import type { Scale } from '../rules';

/** Scales in every language; the first `EASY` of them are the simple ones. */
export const SCALES = 80;
export const EASY = 40;

/**
 * One language's scales, a line for each: `cold / hot`. The number of the line is the id (kept on the device as "dealt
 * lately") and means the same in every language, so new ones go to the end. Throws on a mistake.
 */
export function parseScales(text: string): Scale[] {
  const lines = text.trim().split('\n').map((line) => line.split(' / '));
  if (lines.length !== SCALES || lines.some((l) => l.length !== 2 || !l[0] || !l[1])) throw new Error(`same-wave content: ${lines.length} lines`);
  return lines.map(([low, high], i) => ({ id: `s${i + 1}`, low: low as string, high: high as string, easy: i < EASY }));
}

/** One chunk per language (ADR 0011): only the UI locale and the English fallback are loaded. */
export const CONTENT_LOADERS: Readonly<Record<SupportedLocale, () => Promise<readonly Scale[]>>> = {
  de: () => import('./de').then((m) => parseScales(m.scales)),
  en: () => import('./en').then((m) => parseScales(m.scales)),
  nl: () => import('./nl').then((m) => parseScales(m.scales)),
  es: () => import('./es').then((m) => parseScales(m.scales)),
  fr: () => import('./fr').then((m) => parseScales(m.scales)),
  ru: () => import('./ru').then((m) => parseScales(m.scales)),
  'zh-Hans': () => import('./zh-Hans').then((m) => parseScales(m.scales)),
  ko: () => import('./ko').then((m) => parseScales(m.scales)),
  ja: () => import('./ja').then((m) => parseScales(m.scales)),
  ar: () => import('./ar').then((m) => parseScales(m.scales)),
  pt: () => import('./pt').then((m) => parseScales(m.scales)),
  it: () => import('./it').then((m) => parseScales(m.scales)),
  pl: () => import('./pl').then((m) => parseScales(m.scales)),
  tr: () => import('./tr').then((m) => parseScales(m.scales)),
  uk: () => import('./uk').then((m) => parseScales(m.scales)),
  hi: () => import('./hi').then((m) => parseScales(m.scales))
};

const store = createLocaleContent<readonly Scale[]>(CONTENT_LOADERS);
export const preloadContent = (locale: string): Promise<void> => store.preload(locale);
export const scalesFor = (locale: string): readonly Scale[] => store.get(locale);
