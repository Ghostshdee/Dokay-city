/* Хотын зураг ба гэрүүд */
import type { Page } from '@playwright/test';
import { agents, departments, expect, ger, open, overflow, test } from './city.js';

const button = (page: Page, building: string) => page.getByRole('button', { name: new RegExp(`^${building}\\.`) });
const inside = (id: string) => agents.filter((a) => a.department === id);

test('гэр бүр юу хийдэг, хийдэггүй, дотор нь хэн байгаагаа хэлнэ', async ({ page }) => {
  await open(page);
  await expect(page.locator('.district-iso')).toHaveCount(departments.length);
  for (const d of departments) {
    await button(page, d.building).focus();
    await page.keyboard.press('Enter');
    await expect(ger(page).locator('h2')).toHaveText(d.building);
    await expect(ger(page).locator('.ger-duty')).toHaveText(d.duty!);
    await expect(ger(page).locator('.ger-sub')).toContainText(`${inside(d.id).length} агент`);
    await expect(ger(page).locator('.does').first().locator('li')).toHaveText(d.does!);
    await expect(ger(page).locator('.does.not li')).toHaveCount(d.doesNot!.length);
    await expect(ger(page).locator('.agent-name')).toHaveText(inside(d.id).map((a) => a.mnName!));
  }
});

test('«Хийдэггүй» ажлын хажууд аль гэрт очихыг заасан холбоос бий', async ({ page }) => {
  const from = departments.find((d) => d.doesNot?.some((x) => x.to))!;
  const to = departments.find((d) => d.id === from.doesNot!.find((x) => x.to)!.to)!;
  await open(page);
  await button(page, from.building).click();
  await ger(page).getByRole('button', { name: `→ ${to.building}` }).first().click();
  await expect(ger(page).locator('h2')).toHaveText(to.building);
  await expect(button(page, to.building)).toHaveAttribute('aria-pressed', 'true');
});

test('Харуулын гэр өөрчлөлтийн зам, хотын дүрмийг харуулна', async ({ page }) => {
  await open(page);
  await button(page, 'Харуулын гэр').click();
  await expect(ger(page).locator('.steps li b')).toHaveText(['Төлөвлөгөө', 'Эрхийн шалгалт', 'Манаач', 'Таны зөвшөөрөл', 'Тулгалт']);
  await expect(ger(page).locator('.laws > li')).toHaveCount(5);
});

test('гэрийн дотор агент бүр ширээтэй, Esc хот руу буцаана', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const d of departments) {
    await open(page, `#home/${d.id}`);
    await expect(page.locator('.ger-front .gf-agent')).toHaveCount(inside(d.id).length);
    await expect(page.locator('.ger-front image').first()).toHaveAttribute('href', d.scene!.image);
  }
  await page.locator('.ger-view').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.district-iso').first()).toBeVisible();
  await expect(page).toHaveURL(/#home$/);
});

test('агентын «Зарлиг өгөх» тэр агентыг сонгож, бичих талбарт аваачна', async ({ page }) => {
  await open(page);
  await button(page, 'Харуулын гэр').click();
  await ger(page).getByRole('button', { name: 'Зэлмэ: зарлиг өгөх' }).click();
  await expect(page.getByRole('combobox', { name: 'Хэн хийх вэ' })).toHaveValue('security-repository-auditor');
  await expect(page.getByRole('textbox', { name: 'Зарлиг', exact: true })).toBeFocused();
});

/** Нэр, төлөвийн бичиг бүр хоорондоо болон (`drawings` бол) гэр, дүрүүдтэй давхцаагүй, зургаас халиагүй */
const collisions = (page: Page, drawings = true) => page.evaluate((drawings) => {
  const map = document.querySelector('.city-iso')!.getBoundingClientRect();
  const labels = [...document.querySelectorAll('.labels .label')].flatMap((g) =>
    [...g.querySelectorAll('text, rect')].map((el) => ({ g, name: g.textContent, box: el.getBoundingClientRect() })));
  const zoom = document.querySelector('.city-iso > .zoom')!;
  const items = [...labels, { g: zoom, name: 'ойртуулах товч', box: zoom.getBoundingClientRect() }];
  const things = [...document.querySelectorAll(drawings ? '.folk > g, .district-iso .ger, .outskirts .ger' : '.folk > g')]
    .map((g) => ({ name: g.querySelector('title')?.textContent ?? 'гэр', box: g.getBoundingClientRect() }));
  const hit = (a: DOMRect, b: DOMRect, gap: number) =>
    a.left + gap < b.right && b.left + gap < a.right && a.top + gap < b.bottom && b.top + gap < a.bottom;
  return items.flatMap((a, i) => [
    ...items.slice(i + 1).filter((b) => b.g !== a.g && hit(a.box, b.box, 1)).map((b) => `${a.name} × ${b.name}`),
    ...things.filter((t) => hit(a.box, t.box, 3)).map((t) => `${a.name} × ${t.name}`),
    ...(a.box.left < map.left - 1 || a.box.right > map.right + 1 || a.box.top < map.top - 1 || a.box.bottom > map.bottom + 1 ? [`${a.name} халив`] : []),
  ]);
}, drawings);

for (const [width, height] of [[1920, 1080], [1440, 900], [1366, 768], [1280, 800], [1180, 820], [820, 1180], [390, 844], [320, 640]] as const) {
  test(`${width} өргөнд нэрс давхцахгүй, хажуу тийш гүйлгэхгүй`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await expect(page.locator('.labels .label').first()).toBeVisible();
    expect(await collisions(page)).toEqual([]);
    expect(await overflow(page)).toBe(0);

    await page.locator('.district-iso').first().focus();
    await page.keyboard.press('Enter');
    await expect(ger(page)).toBeInViewport();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.mouse.move(1, 1);
    expect(await collisions(page)).toEqual([]);
    expect(await overflow(page)).toBe(0);
  });
}

test('хотыг чирж, ойртуулж, буцааж болно; чирсний дараа гэр нээгдэхгүй', async ({ page }) => {
  await open(page);
  const map = page.locator('.city-iso svg[role="group"]');
  const view = async () => (await map.getAttribute('viewBox'))!.split(' ').map(Number);
  const start = await view();
  await page.getByRole('button', { name: 'Ойртуулах' }).click();
  const zoomed = await view();
  expect(zoomed[2]).toBeLessThan(start[2]!);

  const box = (await map.boundingBox())!;
  const at = { x: box.x + box.width / 2, y: box.y + box.height * 0.35 };
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 90, at.y + 40, { steps: 6 });
  await page.mouse.up();
  const moved = await view();
  expect(moved[0]).toBeLessThan(zoomed[0]!);
  expect(moved[1]).toBeLessThan(zoomed[1]!);
  await expect(ger(page)).toHaveCount(0);

  await page.getByRole('button', { name: /Анхны байдалд буцаах/ }).click();
  expect(await view()).toEqual(start);
  await page.locator('.district-iso').first().click();
  await expect(ger(page)).toBeVisible();
});

/** Жагсаалтын хариунд зохиомол даалгавар өгч, хотын зургийн төлөвийг шалгана */
async function pretend(page: Page, ...list: { agent: string; status: string }[]) {
  const at = new Date().toISOString();
  const title = 'Төлөв шалгах ажил';
  const tasks = list.map(({ agent, status }, i) => ({
    id: 9000 + i, title, department: agents.find((a) => a.id === agent)!.department, agent_id: agent, status,
    created_at: at, started_at: at, finished_at: status === 'FAILED' ? at : null, output: null, error: null,
    routing_reason: 'тест', attempt: 1, cost_usd: null, archived: 0, plan: null, applied: null,
    parent_id: null, relay_from: null, relay_dept: null,
  }));
  const live = tasks.filter((t) => t.status === 'IN_PROGRESS').map((t) => (
    { id: t.id, title, agentId: t.agent_id, tool: 'Read', detail: 'projects/sample-site/zaavar-tanilcuulga.md', at, steps: 3, startedAt: at }));
  await page.route(/\/api\/tasks(\?.*)?$/, (route) => route.fulfill({ json: { tasks, running: [], runningAgents: [] } }));
  await page.route('**/api/live', (route) => route.fulfill({ json: { live } }));
}

for (const status of ['IN_PROGRESS', 'APPROVAL']) {
  test(`бүх гэр зэрэг ${status === 'APPROVAL' ? 'зөвшөөрөл хүлээж' : 'ажиллаж'} байхад ч нэрс давхцахгүй`, async ({ page }) => {
    await pretend(page, ...departments.map((d) => ({ agent: inside(d.id)[0]!.id, status })));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const [width, height] of [[1920, 1080], [1366, 768], [1280, 800], [820, 1180], [390, 844]]) {
      await page.setViewportSize({ width: width!, height: height! });
      await open(page, '#home');
      await expect(page.locator(width! > 400 ? '.labels rect' : '.state-marker, .ger.lit')).not.toHaveCount(0);
      await page.mouse.move(1, 1);
      expect(await collisions(page, false), `${width}`).toEqual([]);
    }
  });
}

for (const [name, statuses, words] of [
  ['ажил', ['IN_PROGRESS'], ['ажиллаж байна']],
  ['хүлээлт', ['APPROVAL'], ['зөвшөөрөл хүлээж байна']],
  ['алдаа', ['FAILED'], ['алдаа гарсан']],
  ['гурвуулаа', ['IN_PROGRESS', 'APPROVAL', 'FAILED'], ['ажиллаж байна', 'зөвшөөрөл хүлээж байна', 'алдаа гарсан']],
] as const) {
  test(`гэрийн төлөв тэмдэг ба үгээр мэдэгдэнэ: ${name}`, async ({ page }) => {
    await pretend(page, ...statuses.map((status) => ({ agent: 'security-repository-auditor', status })));
    await open(page);
    const guard = button(page, 'Харуулын гэр');
    await expect(guard.locator('.ger.lit')).toHaveCount(Number(statuses.some((s) => s === 'IN_PROGRESS')));
    await expect(guard.locator('.state-marker-waiting')).toHaveCount(Number(statuses.some((s) => s === 'APPROVAL')));
    await expect(guard.locator('.state-marker-broken')).toHaveCount(Number(statuses.some((s) => s === 'FAILED')));
    for (const word of words) await expect(guard).toHaveAccessibleName(new RegExp(word));
  });
}
