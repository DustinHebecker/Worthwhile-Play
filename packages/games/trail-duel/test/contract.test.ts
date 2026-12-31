// @vitest-environment jsdom
import { runGameContract } from '@wp/testing';
import game from '../src/index';

runGameContract(game, {
  stateVersionField: 'v',
  interact: (root) => root.querySelector<HTMLButtonElement>('[data-testid="start"]')?.click()
});
