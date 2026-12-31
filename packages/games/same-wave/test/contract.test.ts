// @vitest-environment jsdom
import { runGameContract } from '@wp/testing';
import game from '../src/index';

const click = (root: HTMLElement, id: string) => root.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`)!.click();

runGameContract(game, {
  stateVersionField: 'v',
  interact: (root) => {
    click(root, 'start');
    click(root, 'i-am');
    click(root, 'peek');
    click(root, 'looked');
    click(root, 'to-high');
  }
});
