// @vitest-environment jsdom
import { runGameContract } from '@wp/testing';
import game from '../src/index';

const click = (root: HTMLElement, id: string) => root.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`)!.click();

runGameContract(game, {
  interact: (root) => {
    click(root, 'start');
    click(root, 'i-am');
    click(root, 'peek');
    click(root, 'ready');
    const flag = root.querySelector<HTMLInputElement>('[data-testid="flag-range"]')!;
    flag.value = '71';
    flag.dispatchEvent(new Event('input'));
  }
});
