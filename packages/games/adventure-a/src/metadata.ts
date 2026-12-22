import type { GameMetadata } from '@wp/game-core';
import { messages } from './messages';
import { ADVENTURE_A } from './structure';

export const metadata: GameMetadata = {
  id: 'adventure-a',
  // Equals the content version (defineAdventureGame checks it): a save-breaking content change bumps both.
  stateVersion: ADVENTURE_A.contentVersion,
  skills: ['deduction', 'spatial', 'planning'],
  typicalMinutes: [15, 420],
  inputMethods: ['pointer', 'touch', 'keyboard'],
  capabilities: { offline: true, audio: 'optional', aiOptional: false, webgpu: 'none', network: 'none', pauseable: true },
  messages,
  // Written to its end: prologue and chapters 1–13 (first season), chapters 14–26 (second season, increments A7–A9).
  // Still a preview until the owner has played it and native speakers have read it.
  status: 'preview'
};
