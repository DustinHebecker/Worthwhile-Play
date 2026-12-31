import type { GameMetadata } from '@wp/game-core';
import { messages } from './messages';

export const metadata: GameMetadata = {
  id: 'crazy-eights',
  stateVersion: 1,
  skills: ['strategy', 'planning', 'attention'],
  typicalMinutes: [5, 30],
  inputMethods: ['pointer', 'touch', 'keyboard'],
  capabilities: { offline: true, audio: 'none', aiOptional: false, webgpu: 'none', network: 'none', pauseable: true },
  messages,
  status: 'preview',
  // Names, computer players and house rules belong to the table and are chosen there (ADR 0015, 0025).
  setupInGame: true,
  players: { min: 1, max: 6, device: 'pass' }
};
