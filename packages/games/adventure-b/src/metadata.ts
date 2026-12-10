import type { GameMetadata } from '@wp/game-core';
import { messages } from './messages';
import { ADVENTURE_B } from './structure';

export const metadata: GameMetadata = {
  id: 'adventure-b',
  // Equals the content version (defineAdventureGame checks it): a save-breaking content change bumps both.
  stateVersion: ADVENTURE_B.contentVersion,
  skills: ['deduction', 'planning', 'spatial'],
  typicalMinutes: [15, 145],
  inputMethods: ['pointer', 'touch', 'keyboard'],
  capabilities: { offline: true, audio: 'optional', aiOptional: false, webgpu: 'none', network: 'none', pauseable: true },
  messages,
  // Chapters 1–8 (increments B1–B8); the adventure follows chapter by chapter.
  status: 'preview'
};
