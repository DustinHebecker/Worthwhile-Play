// @vitest-environment jsdom
import { runGameContract } from '@wp/testing';
import game from '../src/index';

const click = (root: HTMLElement, id: string) => root.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`)?.click();

runGameContract(game, {
  // Take the driver from the tool locker through the text view.
  interact: (root) => {
    click(root, 'hs-locker');
    click(root, 'act-use-locker');
  }
});
