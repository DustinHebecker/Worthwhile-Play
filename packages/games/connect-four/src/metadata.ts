import type { GameMetadata } from '@wp/game-core';
import { messages } from './messages';

export const metadata: GameMetadata = {
  id: 'connect-four',
  // 2: variants (board size, goal, pull-out rule) in the state; v1 saves migrate to the standard variant.
  stateVersion: 2,
  skills: ['planning', 'strategy'],
  typicalMinutes: [3, 10],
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
  players: { min: 1, max: 2, device: 'shared' },
  // Search depth and care of the built-in (deterministic, alpha-beta) computer opponent; easy → hard.
  difficulties: ['easy', 'medium', 'hard']
};
