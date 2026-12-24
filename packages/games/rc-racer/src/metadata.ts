import type { GameMetadata } from '@wp/game-core';
import { messages } from './messages';

export const metadata: GameMetadata = {
  id: 'rc-racer',
  stateVersion: 4,
  skills: ['spatial', 'attention', 'planning'],
  typicalMinutes: [2, 10],
  inputMethods: ['pointer', 'touch', 'keyboard'],
  capabilities: {
    offline: true,
    audio: 'optional',
    aiOptional: false,
    webgpu: 'none',
    network: 'none',
    pauseable: true
  },
  messages,
  // Computer drivers' skill in races (easy → hard): pace, corner speed and line only, never extra grip or speed.
  difficulties: ['easy', 'medium', 'hard'],
  setupInGame: true,
  status: 'preview'
};
