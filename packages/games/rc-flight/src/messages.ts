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
 * UI translations, one file per locale in ./locales, each typed against the English keys. Machine made, not checked by native speakers.
 * Translator notes: times arrive formatted (`{time}` = m:ss or m:ss.cc). `{points}` and `{count}` are plain numbers without plural forms, so
 * languages with several forms name the thing first ("Points: 5"). "WPF 73" and the like are names and stay. The quoted words "climb", "dive"
 * and "Manual" in the explanations of figures are the words for the stick and the name of the help level. Letter keys work on every keyboard
 * layout (`keyOf` in view.ts) and are not translated.
 */
export const messages: GameMessages = { en, de, nl, es, fr, ru, 'zh-Hans': zhHans, ko, ja, ar, pt, it, pl, tr, uk, hi };
