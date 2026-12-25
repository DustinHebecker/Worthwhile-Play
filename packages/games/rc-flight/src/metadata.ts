import type { GameMetadata } from '@wp/game-core';
import { messages } from './messages';

export const metadata: GameMetadata = {
  id: 'rc-flight',
  stateVersion: 5,
  skills: ['spatial', 'attention', 'planning'],
  typicalMinutes: [3, 15],
  inputMethods: ['pointer', 'touch', 'keyboard'],
  capabilities: { offline: true, audio: 'optional', aiOptional: false, webgpu: 'none', network: 'none', pauseable: true },
  messages,
  // Computer pilots in races: the speed they hold, nothing else.
  difficulties: ['easy', 'medium', 'hard'],
  setupInGame: true,
  status: 'preview',
  locales: ['en', 'de']
};
