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
 * One file per locale in ./locales, each typed against the English keys. Machine made, not read by native speakers.
 * Translator notes: times arrive formatted (`{time}` = m:ss.cc). `{count}`, `{lit}` and `{place}` are plain numbers without plural
 * forms, so the thing is named first ("Tumbles: 5"). "Edge" is where the mountain breaks off, "glider" the paraglider in one short
 * word, "pack" folds it in the air. "Loose" and "smooth" ground, "crouch" and "let go" are the same word wherever they come up.
 * Letter keys work on every keyboard layout (`steeringKey`) and are not translated.
 */
export const messages: GameMessages = { en, de, nl, es, fr, ru, 'zh-Hans': zhHans, ko, ja, ar, pt, it, pl, tr, uk, hi };
