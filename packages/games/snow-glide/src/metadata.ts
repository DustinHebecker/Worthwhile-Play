import type { GameMetadata } from '@wp/game-core';
import { messages } from './messages';

export const metadata: GameMetadata = {
  id: 'snow-glide',
  stateVersion: 3,
  skills: ['spatial', 'attention', 'planning'],
  typicalMinutes: [2, 10],
  inputMethods: ['pointer', 'touch', 'keyboard'],
  capabilities: { offline: true, audio: 'optional', aiOptional: false, webgpu: 'none', network: 'none', pauseable: true },
  messages,
  setupInGame: true,
  status: 'preview',
  locales: ['en', 'de']
};
