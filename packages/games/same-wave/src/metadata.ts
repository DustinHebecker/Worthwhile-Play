import type { GameMetadata } from '@wp/game-core';
import { messages } from './messages';
import { MAX_PEOPLE, MIN_PEOPLE } from './rules';

export const metadata: GameMetadata = {
  id: 'same-wave',
  stateVersion: 1,
  skills: ['communication'],
  typicalMinutes: [5, 20],
  inputMethods: ['pointer', 'touch', 'keyboard'],
  capabilities: {
    offline: true,
    audio: 'none',
    aiOptional: false,
    webgpu: 'none',
    network: 'none',
    pauseable: true
  },
  messages,
  status: 'preview',
  // The names, how often and which scales are chosen in the game itself (ADR 0015, 0025).
  setupInGame: true,
  players: { min: MIN_PEOPLE, max: MAX_PEOPLE, device: 'pass' }
};
