import { DEFAULTS, type Options, type Signs } from './rules';

/** Which cards do what where the language is spoken, as far as we know it; the table can choose any other. */
const SIGNS_OF: Readonly<Record<string, Signs>> = {
  en: 'eights', es: 'eights', 'zh-Hans': 'eights', ar: 'eights', hi: 'eights',
  fr: 'huit', ja: 'huit', nl: 'pesten', pl: 'makao', ko: 'one', pt: 'ace'
};
export function defaultsFor(locale: string): Options {
  const signs = SIGNS_OF[locale] ?? 'mau';
  // The small pack is at home where Mau-Mau is; the others are played with 52 cards (also in Brazil).
  return { ...DEFAULTS, signs, deck: signs === 'mau' ? 32 : 52 };
}
