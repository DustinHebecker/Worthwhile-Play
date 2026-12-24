import type { GameMessages } from '@wp/game-core';
import { de } from './locales/de';
import { en } from './locales/en';

/** Preview: English and German; the other 14 locales follow before the game leaves the preview (ADR 0003 amendment). */
export const messages: GameMessages = { en, de };
