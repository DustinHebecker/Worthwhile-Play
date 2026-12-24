// @vitest-environment jsdom
import { runGameContract } from '@wp/testing';
import game from '../src/index';

runGameContract(game, {
  stateVersionField: 'v',
  // Without WebGL (jsdom) nothing moves, but throwing the aircraft is a logical change that must survive a reload.
  interact: (root) => root.querySelector<HTMLButtonElement>('[data-testid="start"]')?.click()
});
