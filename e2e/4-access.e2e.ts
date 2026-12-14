/* Хүртээмж: өнгөний ялгарал, нэр, үүрэг (WCAG 2.1 AA), гараар ажиллах, хөдөлгөөн багасгах */
import { expect, ger, open, order, task, test, violations } from './city.js';

for (const [width, height] of [[1440, 900], [390, 844]] as const) {
  test(`${width} өргөнд хуудас бүр хүртээмжийн зөрчилгүй`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const hash of ['#home', '#home/heart', '#agents', '#finance', '#tasks', '#aravt', '#skill', '#git', '#tovchoo/§147', '#notes', '#settings']) {
      await page.goto(`/${hash}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.waitForLoadState('networkidle').catch(() => {});
      expect(await violations(page), hash).toEqual([]);
    }
  });
}

test('гэрийн самбар, даалгаврын самбар, хайлтын цонх зөрчилгүй', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await page.getByRole('button', { name: /^Харуулын гэр\./ }).click();
  await expect(ger(page)).toBeVisible();
  expect(await violations(page)).toEqual([]);

  await order(page, 'Жишээ сайтын цэсэнд «Цуйван» (9,000 ₮) нэм');
  await expect(task(page).locator('.approval')).toBeVisible();
  expect(await violations(page)).toEqual([]);

  await page.keyboard.press('Control+k');
  await expect(page.getByRole('dialog', { name: 'Хайлтын цонх' })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test('гэрийг гараар нээж хаана, гар очиход танилцуулга гарна', async ({ page }) => {
  await open(page);
  const guard = page.getByRole('button', { name: /^Харуулын гэр\./ });
  await page.locator('.city-iso svg[role="group"]').focus();
  for (let i = 0; i < 10 && !(await guard.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab');
  await expect(guard).toBeFocused();
  await expect(page.locator('.ger-card b')).toHaveText('Харуулын гэр');
  await page.keyboard.press('Enter');
  await expect(ger(page).locator('h2')).toHaveText('Харуулын гэр');
  await expect(guard).toHaveAttribute('aria-pressed', 'true');
  await ger(page).getByRole('button', { name: 'Гэрийн самбарыг хаах' }).click();
  await expect(ger(page)).toHaveCount(0);
  await expect(guard).toHaveAttribute('aria-pressed', 'false');
});

test('«хөдөлгөөн багасгах» тохиргоотой үед юу ч өөрөө хөдлөхгүй', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await expect(page.locator('.district-iso').first()).toBeVisible();
  await expect(page.locator('animateMotion, animate')).toHaveCount(0);
  const moving = await page.evaluate(() => document.getAnimations()
    .filter((a) => a.playState === 'running' && (a.effect?.getTiming().iterations ?? 1) > 1).length);
  expect(moving).toBe(0);
});
