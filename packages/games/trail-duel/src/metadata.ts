import type { GameMetadata } from '@wp/game-core';
import { messages } from './messages';

export const metadata: GameMetadata = {
  id: 'trail-duel',
  stateVersion: 1,
  skills: ['spatial', 'attention', 'planning'],
  typicalMinutes: [3, 10],
  inputMethods: ['pointer', 'touch', 'keyboard'],
  capabilities: { offline: true, audio: 'optional', aiOptional: false, webgpu: 'none', network: 'none', pauseable: true },
  messages,
  players: { min: 1, max: 4, device: 'shared' },
  setupInGame: true,
  status: 'preview'
};
