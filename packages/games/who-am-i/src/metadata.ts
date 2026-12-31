import type { GameMetadata } from '@wp/game-core';
import { messages } from './messages';
import { MAX_PEOPLE, MIN_PEOPLE } from './rules';

export const metadata: GameMetadata = {
  id: 'who-am-i',
  stateVersion: 1,
  skills: ['deduction', 'communication'],
  typicalMinutes: [10, 30],
  inputMethods: ['pointer', 'touch', 'keyboard'],
  capabilities: { offline: true, audio: 'none', aiOptional: false, webgpu: 'none', network: 'none', pauseable: true },
  messages,
  status: 'preview',
  setupInGame: true,
  players: { min: MIN_PEOPLE, max: MAX_PEOPLE, device: 'start' }
};
