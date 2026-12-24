import type { GameMetadata } from '@wp/game-core';
import { messages } from './messages';

export const metadata: GameMetadata = {
  id: 'rc-flight',
  stateVersion: 1,
  skills: ['spatial', 'attention', 'planning'],
  typicalMinutes: [3, 15],
  inputMethods: ['pointer', 'touch', 'keyboard'],
  capabilities: { offline: true, audio: 'none', aiOptional: false, webgpu: 'none', network: 'none', pauseable: true },
  messages,
  setupInGame: true,
  status: 'preview',
  locales: ['en', 'de']
};
