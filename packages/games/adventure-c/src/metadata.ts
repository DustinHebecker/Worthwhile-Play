import type { GameMetadata } from '@wp/game-core';
import { messages } from './messages';
import { ADVENTURE_C } from './structure';

export const metadata: GameMetadata = {
  id: 'adventure-c',
  // Equals the content version (defineAdventureGame checks it): a save-breaking content change bumps both.
  stateVersion: ADVENTURE_C.contentVersion,
  skills: ['deduction', 'planning'],
  typicalMinutes: [15, 180],
  inputMethods: ['pointer', 'touch', 'keyboard'],
  capabilities: { offline: true, audio: 'optional', aiOptional: false, webgpu: 'none', network: 'none', pauseable: true },
  messages,
  // Increments C1–C3: prologue and chapters 1–10 of 13; the ending is provisional.
  status: 'preview'
};
