import { createLocaleContent } from '@wp/game-core';
// Type only (erased at build time): makes the loader table below exhaustive for the 16 UI locales.
import type { SupportedLocale } from '@wp/localization';
import { TOPICS, type Pair, type Topic } from '../rules';

/** Ten pairs for each topic: 200 words in every language. */
export const PAIRS_PER_TOPIC = 10;

/**
 * One language's words: a line for each topic, `food: apple/pear, bread/cake, …`. The place in the line is the id (kept on
 * the device as "dealt lately"), so new pairs go to the end. Throws on a mistake (content tests load every language).
 */
export function parsePairs(text: string): Pair[] {
  const lines = new Map(text.trim().split('\n').map((line) => {
    const at = line.indexOf(':');
    return [line.slice(0, at) as Topic, line.slice(at + 1)] as const;
  }));
  return TOPICS.flatMap((topic) => {
    const pairs = (lines.get(topic) ?? '').split(',').map((p) => p.split('/').map((w) => w.trim()));
    if (pairs.length !== PAIRS_PER_TOPIC || pairs.some((p) => p.length !== 2 || !p[0] || !p[1])) throw new Error(`impostor content: ${topic}`);
    return pairs.map((words, i): Pair => ({ topic, ids: [`${topic}-${i + 1}a`, `${topic}-${i + 1}b`], words: words as [string, string] }));
  });
}

/** One chunk per language (ADR 0011): only the UI locale and the English fallback are loaded. */
export const CONTENT_LOADERS: Readonly<Record<SupportedLocale, () => Promise<readonly Pair[]>>> = {
  de: () => import('./de').then((m) => parsePairs(m.words)),
  en: () => import('./en').then((m) => parsePairs(m.words)),
  nl: () => import('./nl').then((m) => parsePairs(m.words)),
  es: () => import('./es').then((m) => parsePairs(m.words)),
  fr: () => import('./fr').then((m) => parsePairs(m.words)),
  ru: () => import('./ru').then((m) => parsePairs(m.words)),
  'zh-Hans': () => import('./zh-Hans').then((m) => parsePairs(m.words)),
  ko: () => import('./ko').then((m) => parsePairs(m.words)),
  ja: () => import('./ja').then((m) => parsePairs(m.words)),
  ar: () => import('./ar').then((m) => parsePairs(m.words)),
  pt: () => import('./pt').then((m) => parsePairs(m.words)),
  it: () => import('./it').then((m) => parsePairs(m.words)),
  pl: () => import('./pl').then((m) => parsePairs(m.words)),
  tr: () => import('./tr').then((m) => parsePairs(m.words)),
  uk: () => import('./uk').then((m) => parsePairs(m.words)),
  hi: () => import('./hi').then((m) => parsePairs(m.words))
};

const store = createLocaleContent<readonly Pair[]>(CONTENT_LOADERS);
export const preloadContent = (locale: string): Promise<void> => store.preload(locale);
export const pairsFor = (locale: string): readonly Pair[] => store.get(locale);
