import type { GameMessages } from '@wp/game-core';
import { ar } from './locales/ar';
import { de } from './locales/de';
import { en } from './locales/en';
import { es } from './locales/es';
import { fr } from './locales/fr';
import { hi } from './locales/hi';
import { it } from './locales/it';
import { ja } from './locales/ja';
import { ko } from './locales/ko';
import { nl } from './locales/nl';
import { pl } from './locales/pl';
import { pt } from './locales/pt';
import { ru } from './locales/ru';
import { tr } from './locales/tr';
import { uk } from './locales/uk';
import { zhHans } from './locales/zh-Hans';

/**
 * Translations for Many Lives, one file per locale in ./locales, each typed against the English keys. Event texts:
 * `event.<id>.title|text`, choices `choice.<id>.<choice>`, outcomes `outcome.<flag>`. All but English and German are
 * machine made and not checked by native speakers.
 * Translator notes: terms follow docs/design/many-lives-glossary.md. `{amount}` and `{real}` arrive formatted by locale.
 * `{months}`, `{n}` and `{age}` have no plural forms, so languages with several forms name the thing first ("Children: 2").
 * The person may be a woman or a man and the texts do not know which: no gendered forms for them, except in the events
 * only one of them meets (`work.after-marriage`, `rel.provider`). Schemes and schools of the two countries are described,
 * not named after a scheme of the reader's country. Choices stay equal: no wording may suggest a right one.
 */
export const messages: GameMessages = { en, de, nl, es, fr, ru, 'zh-Hans': zhHans, ko, ja, ar, pt, it, pl, tr, uk, hi };
