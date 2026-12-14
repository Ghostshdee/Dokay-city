/* Хөтчийн тестийн нийтлэг алхмууд. Тест бүрийн төгсгөлд хөтчийн алдаа гараагүйг өөрөө шалгана. */
import fs from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test as base, type Page } from '@playwright/test';
import type { Agent, Department } from '../apps/web/src/api/types.js';

export { expect };

/** Туршилтын хотын ажлын хавтас: агентын бичсэн файлыг эндээс шалгана */
export const WORKSPACE = path.join(process.env.DOKAY_E2E_DIR!, 'data', 'workspace');
const read = (name: string) => JSON.parse(fs.readFileSync(path.join('config', name), 'utf8'));
export const departments: Department[] = read('departments.json').departments;
export const agents: Agent[] = read('agents.json').agents;

type Fixtures = {
  /** Хөтчийн консолын алдаа. Санаатай алдаа гаргасан тест төгсгөлдөө цэвэрлэнэ: `errors.length = 0` */
  errors: string[];
};
export const test = base.extend<Fixtures>({
  errors: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await use(errors);
    expect(errors, 'хөтчийн алдаа').toEqual([]);
  }, { auto: true }],
});

export async function open(page: Page, hash = '') {
  await page.goto(`/${hash}`);
  await expect(page.locator('.sidebar .brand')).toBeVisible();
}

export const orderInput = (page: Page) => page.getByRole('textbox', { name: 'Зарлиг', exact: true });
export const task = (page: Page) => page.locator('.task-panel');
export const ger = (page: Page) => page.locator('.ger-panel');
export const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true });

/** Зарлиг буулгаж, самбар нь нээгдэхийг хүлээнэ. Даалгаврын дугаарыг буцаана. */
export async function order(page: Page, text: string): Promise<number> {
  await orderInput(page).fill(text);
  await page.keyboard.press('Enter');
  await expect(task(page).locator('.task-title')).toHaveText(text);
  return Number(/#(\d+)/.exec(await task(page).locator('h2').innerText())![1]);
}

export const state = (page: Page) => task(page).locator('> p .state');

/** Хуудас хажуу тийш хэдэн пиксел халив */
export const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Хүртээмжийн зөрчлүүд (WCAG 2.1 AA) */
export async function violations(page: Page) {
  const { violations: list } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  return list.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}
