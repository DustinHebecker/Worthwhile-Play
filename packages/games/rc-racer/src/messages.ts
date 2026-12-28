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
 * UI translations, one file per locale in ./locales (each typed against the English keys).
 * Translator notes: time values arrive pre-formatted (`{time}` = m:ss.cc). `{lap}`, `{place}` and `{count}` are plain
 * numbers; counts that need plural forms have a key each (`laps.3`, `opponents.2`). "Buggy", "Racer" and "Truck" are the
 * model names (transcribed where the script differs). The keys P, C and WASD work on every keyboard layout (`steeringKey` in
 * @wp/ui) and are not translated.
 */
export const messages: GameMessages = { en, de, nl, es, fr, ru, 'zh-Hans': zhHans, ko, ja, ar, pt, it, pl, tr, uk, hi };
