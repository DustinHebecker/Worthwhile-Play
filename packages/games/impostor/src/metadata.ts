import type { GameMetadata } from '@wp/game-core';
import { messages } from './messages';
import { MAX_PEOPLE, MIN_PEOPLE } from './rules';

export const metadata: GameMetadata = {
  id: 'impostor',
  stateVersion: 1,
  skills: ['communication', 'deduction'],
  typicalMinutes: [5, 20],
  inputMethods: ['pointer', 'touch', 'keyboard'],
  capabilities: { offline: true, audio: 'none', aiOptional: false, webgpu: 'none', network: 'none', pauseable: true },
  messages,
  status: 'preview',
  setupInGame: true,
  players: { min: MIN_PEOPLE, max: MAX_PEOPLE, device: 'start' }
};
