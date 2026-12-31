import { execSync } from 'node:child_process';
import { test } from '@playwright/test';
test.describe.configure({ timeout: 60_000 });
const within = <T,>(p: Promise<T>, ms = 4000) => Promise.race([p.then((v) => `ok ${JSON.stringify(v)}`, (e) => `error ${String(e).slice(0, 80)}`), new Promise<string>((r) => setTimeout(() => r('NO ANSWER'), ms))]);
test('carrier', async ({ page }, info) => {
  await page.addInitScript(() => localStorage.setItem('wp:pref:rc-flight:quality', JSON.stringify('low')));
  await page.goto('/games/rc-flight');
  try {
    await page.getByTestId('choose-place').locator('input[value="carrier"]').check({ timeout: 15_000 });
  } catch (e) {
    console.log(`HANG repeat ${info.repeatEachIndex}`);
    console.log('  script', await within(page.evaluate(() => [document.querySelector<HTMLInputElement>('input[name="rcf-place"]:checked')?.value, document.visibilityState, document.querySelectorAll('.wp-rcf__frame img').length])));
    console.log('  frame ', await within(page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r('drawn'))))));
    console.log('  other page', await within(page.context().newPage().then((p) => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => r('drawn')))))));
    console.log(execSync('top -b -n 2 -d 1 -c -w 200 | tail -n 14 | cut -c1-190').toString());
    throw e;
  }
});
