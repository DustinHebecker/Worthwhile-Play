import type { GameMetadata } from '@wp/game-core';
import { messages } from './messages';

export const metadata: GameMetadata = {
  id: 'card-bluff',
  stateVersion: 1,
  skills: ['deduction', 'memory', 'communication'],
  typicalMinutes: [10, 40],
  inputMethods: ['pointer', 'touch', 'keyboard'],
  capabilities: { offline: true, audio: 'none', aiOptional: false, webgpu: 'none', network: 'none', pauseable: true },
  messages,
  status: 'preview',
  // The names and the way people play belong to the table and are chosen there (ADR 0015, 0025).
  setupInGame: true,
  players: { min: 3, max: 6, device: 'pass' }
};
