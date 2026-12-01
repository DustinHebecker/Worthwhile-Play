import type { GameMetadata } from '@wp/game-core';
import { messages } from './messages';
import { ADVENTURE_A } from './structure';

export const metadata: GameMetadata = {
  id: 'adventure-a',
  // Equals the content version (defineAdventureGame checks it): a save-breaking content change bumps both.
  stateVersion: ADVENTURE_A.contentVersion,
  skills: ['deduction', 'spatial', 'planning'],
  typicalMinutes: [10, 45],
  inputMethods: ['pointer', 'touch', 'keyboard'],
  capabilities: { offline: true, audio: 'optional', aiOptional: false, webgpu: 'none', network: 'none', pauseable: true },
  messages,
  // Prologue and chapters 1–2 exist so far (increments A1–A3); the full adventure follows chapter by chapter.
  status: 'preview'
};
