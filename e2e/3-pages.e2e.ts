/* Хуудсууд, хайлтын цонх, санхүү, тохиргоо */
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { WORKSPACE, agents, expect, ger, heading, open, orderInput, overflow, test } from './city.js';

const PAGES = [
  ['#home', 'Докай хот'], ['#agents', 'Агентууд'], ['#finance', 'Санхүү'], ['#tasks', 'Даалгавар'], ['#aravt', 'Аравт'],
  ['#skill', 'Ур чадвар'], ['#git', 'Git'], ['#tovchoo', 'Нууц товчоо'], ['#notes', 'Мэдлэг'], ['#settings', 'Тохиргоо'],
] as const;

for (const width of [1440, 390]) {
  test(`${width} өргөнд хуудас бүр гарчигтай, хажуу тийш халихгүй`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await open(page);
    await expect(page.getByRole('navigation', { name: 'Үндсэн цэс' }).getByRole('link')).toHaveCount(PAGES.length);
    for (const [hash, name] of PAGES) {
      await page.goto(`/${hash}`);
      await expect(heading(page, name)).toBeVisible();
      expect(await overflow(page), name).toBe(0);
      const text = await page.locator('main').innerText();
      for (const raw of ['NaN', 'undefined', '[object']) expect(text, name).not.toContain(raw);
    }
  });
}

test('Ctrl+K: хайж, сумаар сонгож, Enter-ээр нээнэ; Esc өмнөх байранд буцаана', async ({ page }) => {
  await open(page);
  const box = page.getByRole('dialog', { name: 'Хайлтын цонх' });
  const options = box.getByRole('option');
  const opener = page.locator('.pal-open');
  await opener.click();
  await expect(box.getByRole('combobox')).toBeFocused();
  await expect(options.first()).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowUp');                         /* эхнээс дээш — сүүлийнх рүү */
  await expect(options.last()).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await expect(box).toBeHidden();
  await expect(opener).toBeFocused();

  await page.keyboard.press('Control+k');
  await box.getByRole('combobox').fill('харуулын');
  await expect(options.first()).toContainText('Харуулын гэр');
  await page.keyboard.press('Enter');
  await expect(box).toBeHidden();
  await expect(ger(page).locator('h2')).toHaveText('Харуулын гэр');

  await page.keyboard.press('Control+k');
  await box.getByRole('combobox').fill('zzzqqq');
  await expect(box).toContainText('Олдсонгүй');
});

test('агентыг нэр, ажлаар нь хайна', async ({ page }) => {
  await open(page, '#agents');
  await expect(page.locator('.agent')).toHaveCount(agents.length);
  await page.getByRole('searchbox', { name: 'Агент хайх' }).fill('зэлмэ');
  await expect(page.locator('.agent-name')).toHaveText(['Зэлмэ']);
  await page.getByRole('button', { name: 'Зэлмэ: зарлиг өгөх' }).click();
  await expect(heading(page, 'Докай хот')).toBeVisible();
  await expect(orderInput(page)).toBeFocused();
});

test('Нууц товчоог утгаар, дугаараар хайна', async ({ page }) => {
  await open(page, '#tovchoo');
  await expect(page.getByRole('navigation', { name: 'Номын хэсгүүд' }).getByRole('button')).toHaveCount(18);
  const search = page.getByRole('searchbox', { name: 'Нууц товчооноос хайх' });
  await search.fill('өртөө');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: 'Хайлтын дүн' }).getByRole('link').first()).toBeVisible();
  await search.fill('147');
  await page.keyboard.press('Enter');
  await expect(page.locator('.md-h.hit')).toContainText('147');
  await page.goBack();
  await expect(page).toHaveURL(/#tovchoo$/);
});

const ledger = path.join(WORKSPACE, 'finance', 'ledger.csv');
const digits = (page: Page, label: string) =>
  page.locator('.totals div', { hasText: label }).locator('dd').innerText().then((s) => s.replace(/[^\d−]/g, ''));

test('санхүү: хоосон үед заавар, бүртгэл бичмэгц дүн, буруу мөрийг нуухгүй', async ({ page }) => {
  const empty = fs.readFileSync(ledger, 'utf8');
  await open(page, '#finance');
  await expect(page.getByRole('heading', { name: 'Бүртгэл хоосон' })).toBeVisible();

  const now = new Date();
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  fs.writeFileSync(ledger, `date,type,category,amount,note\n${day},орлого,Борлуулалт,450000,\n${day},зарлага,Бараа,120000,"Цай, сүү"\nөчигдөр,зарлага,Бараа,5000,\n`);
  try {
    await page.reload();
    expect(await digits(page, 'орлого')).toBe('450000');
    expect(await digits(page, 'зарлага')).toBe('120000');
    expect(await digits(page, 'Үлдэгдэл')).toBe('330000');
    await expect(page.getByRole('alert')).toContainText('1 мөрийг уншиж чадсангүй');
    await expect(page.locator('.amounts').first()).toContainText('Цай, сүү');
  } finally { fs.writeFileSync(ledger, empty); }
});

test('тэмдэглэл доторх [[холбоос]] тэр тэмдэглэлийг нээнэ', async ({ page }) => {
  await open(page, '#notes');
  const link = page.locator('article .md-wiki').first();
  const name = await link.innerText();
  await link.click();
  await expect(page).toHaveURL(new RegExp(`#notes/.*${encodeURI(name).replace(/[()]/g, '.')}`));
});

test('бодит горим: анхааруулж асууна, хөдөлгүүр олдохгүй бол юу хийхийг хэлнэ', async ({ page, errors }) => {
  await open(page, '#settings');
  const engine = page.getByRole('region', { name: 'Хөдөлгүүр' });
  await engine.getByRole('button', { name: 'Бодит' }).click();
  await expect(engine).toContainText('сервер рүү очно, таны эрхээс зардал хасагдана');
  await engine.getByRole('button', { name: 'Болих' }).click();
  await expect(engine).not.toContainText('зардал хасагдана');

  await engine.getByRole('button', { name: 'Бодит' }).click();
  await engine.getByRole('button', { name: 'Ойлголоо, асаах' }).click();
  await expect(engine.getByRole('alert')).toContainText('олдсонгүй');
  await expect(page.locator('.sidebar .engine')).toHaveText('Жишээ горим');
  errors.length = 0;                                            /* 409 хариуг хөтөч өөрөө алдаа гэж бичдэг */
});

test('сервер унтарвал хэлнэ, асмагц өөрөө сэргэнэ', async ({ page, errors }) => {
  await open(page);
  await page.route('**/api/**', (route) => route.abort());
  await expect(page.locator('.offline')).toContainText('Дахин холбогдохыг оролдож байна');
  await page.unroute('**/api/**');
  await expect(page.locator('.offline')).toHaveCount(0);
  errors.length = 0;
});
