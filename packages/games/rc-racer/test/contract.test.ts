// @vitest-environment jsdom
import { runGameContract } from '@wp/testing';
import game from '../src/index';

runGameContract(game, {
  stateVersionField: 'v',
  interact: (root) => {
    // Without WebGL (jsdom) the race cannot be driven, but starting it is a logical change that must survive a reload.
    root.querySelector<HTMLButtonElement>('[data-testid="start"]')?.click();
  }
});
