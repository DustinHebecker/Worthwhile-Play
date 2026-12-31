import { defineGame } from '@wp/game-core';
import { metadata } from './metadata';
import { isValidState, type MauState } from './rules';
import { createMau } from './view';

export type { MauState } from './rules';

export default defineGame<MauState>({ metadata, settings: [], create: createMau, isValidState });
