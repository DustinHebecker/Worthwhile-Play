import type { GameMetadata } from '@wp/game-core';
import { withPartyMessages } from '@wp/party/messages';
import { messages } from './messages';

export const metadata: GameMetadata = {
  id: 'card-quest',
  stateVersion: 2,
  skills: ['strategy', 'communication'],
  typicalMinutes: [15, 45],
  inputMethods: ['pointer', 'touch', 'keyboard'],
  capabilities: {
    offline: true,
    audio: 'none',
    aiOptional: false,
    webgpu: 'none',
    network: 'none',
    pauseable: true
  },
  // How cunning the computer players are (design § 5.7).
  difficulties: ['easy', 'normal', 'sharp'],
  // 1–6 people at one device, handed on from turn to turn (ADR 0025, design § 10.5f); seats beyond them are computer players.
  players: { min: 1, max: 6, device: 'pass' },
  // The texts of handing the device on (`party.*`) come with @wp/party.
  messages: withPartyMessages(messages)
};
