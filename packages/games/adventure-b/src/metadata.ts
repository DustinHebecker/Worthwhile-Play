import type { GameMetadata } from '@wp/game-core';
import { messages } from './messages';
import { ADVENTURE_B } from './structure';

export const metadata: GameMetadata = {
  id: 'adventure-b',
  // Equals the content version (defineAdventureGame checks it): a save-breaking content change bumps both.
  stateVersion: ADVENTURE_B.contentVersion,
  skills: ['deduction', 'planning', 'spatial'],
  typicalMinutes: [10, 20],
  inputMethods: ['pointer', 'touch', 'keyboard'],
  capabilities: { offline: true, audio: 'optional', aiOptional: false, webgpu: 'none', network: 'none', pauseable: true },
  messages,
  // Chapter 1 only (increment B1, the vertical slice); the adventure follows chapter by chapter.
  status: 'preview'
};
