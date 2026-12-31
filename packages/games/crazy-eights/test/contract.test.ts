// @vitest-environment jsdom
import { runGameContract } from '@wp/testing';
import game from '../src/index';

runGameContract(game, {
  interact: (root) => {
    const press = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`)?.click();
    press('add-player');
    press('deal');
    press('i-am');
    press('draw');
    press('keep');
  }
});
