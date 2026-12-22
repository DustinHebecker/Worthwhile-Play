import type { GameMetadata } from '@wp/game-core';
import { messages } from './messages';
import { ADVENTURE_B } from './structure';

export const metadata: GameMetadata = {
  id: 'adventure-b',
  // Equals the content version (defineAdventureGame checks it): a save-breaking content change bumps both.
  stateVersion: ADVENTURE_B.contentVersion,
  skills: ['deduction', 'planning', 'spatial'],
  typicalMinutes: [15, 210],
  inputMethods: ['pointer', 'touch', 'keyboard'],
  capabilities: { offline: true, audio: 'optional', aiOptional: false, webgpu: 'none', network: 'none', pauseable: true },
  messages,
  // Complete: chapters 1–13 (increments B1–B13), a preview until the owner's review, like Adventure A.
  status: 'preview'
};
