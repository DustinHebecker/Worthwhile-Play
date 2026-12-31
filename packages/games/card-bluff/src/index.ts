import { defineGame } from '@wp/game-core';
import { metadata } from './metadata';
import { isValidState, type BluffState } from './rules';
import { createBluff } from './view';

export type { BluffState } from './rules';

export default defineGame<BluffState>({ metadata, settings: [], create: createBluff, isValidState });
