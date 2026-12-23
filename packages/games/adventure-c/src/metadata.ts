import type { GameMetadata } from '@wp/game-core';
import { messages } from './messages';
import { ADVENTURE_C } from './structure';

export const metadata: GameMetadata = {
  id: 'adventure-c',
  // Equals the content version (defineAdventureGame checks it): a save-breaking content change bumps both.
  stateVersion: ADVENTURE_C.contentVersion,
  skills: ['deduction', 'planning'],
  typicalMinutes: [15, 240],
  inputMethods: ['pointer', 'touch', 'keyboard'],
  capabilities: { offline: true, audio: 'optional', aiOptional: false, webgpu: 'none', network: 'none', pauseable: true },
  messages,
  // Written to its end (prologue, 13 chapters, two endings); preview until the owner has played it.
  status: 'preview'
};
