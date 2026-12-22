import type { GameMetadata } from '@wp/game-core';
import { messages } from './messages';
import { ADVENTURE_A } from './structure';

export const metadata: GameMetadata = {
  id: 'adventure-a',
  // Equals the content version (defineAdventureGame checks it): a save-breaking content change bumps both.
  stateVersion: ADVENTURE_A.contentVersion,
  skills: ['deduction', 'spatial', 'planning'],
  typicalMinutes: [15, 300],
  inputMethods: ['pointer', 'touch', 'keyboard'],
  capabilities: { offline: true, audio: 'optional', aiOptional: false, webgpu: 'none', network: 'none', pauseable: true },
  messages,
  // The first season is complete (prologue, chapters 1–13); the second has chapters 14–17 so far (increment A7).
  status: 'preview'
};
