import type { GameMetadata } from '@wp/game-core';
import { messages } from './messages';
import { ADVENTURE_B } from './structure';

export const metadata: GameMetadata = {
  id: 'adventure-b',
  // Equals the content version (defineAdventureGame checks it): a save-breaking content change bumps both.
  stateVersion: ADVENTURE_B.contentVersion,
  skills: ['deduction', 'planning', 'spatial'],
  typicalMinutes: [15, 180],
  inputMethods: ['pointer', 'touch', 'keyboard'],
  capabilities: { offline: true, audio: 'optional', aiOptional: false, webgpu: 'none', network: 'none', pauseable: true },
  messages,
  // Chapters 1–10 (increments B1–B10); the adventure follows chapter by chapter.
  status: 'preview'
};
