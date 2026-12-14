/* Хотыг анх удаа нээсэн хүний замаар, эхнээс нь дуустал. Дарааллаараа ажиллана. */
import fs from 'node:fs';
import path from 'node:path';
import { WORKSPACE, expect, open, order, orderInput, state, task, test } from './city.js';

const outputs = path.join(WORKSPACE, 'outputs', 'full-stack-engineer');
const files = () => (fs.existsSync(outputs) ? fs.readdirSync(outputs) : []);

test.describe.configure({ mode: 'serial' });

test('анх нээхэд түүхгүй, юунаас эхлэхийг санал болгоно', async ({ page }) => {
  await open(page);
  await expect(page.locator('.sample')).toHaveCount(4);
  await expect(page.locator('.recent')).toContainText('Хөх дэвтэр хоосон байна');
  await expect(page.locator('.sidebar .engine')).toHaveText('Жишээ горим');
  await expect(page.locator('.home-status')).toContainText('29 агент бэлэн');
  const text = await page.locator('body').innerText();
  for (const raw of ['NaN', 'undefined', 'null', '$0.00']) expect(text).not.toContain(raw);
});

test('жишээ горимын тайлбарыг хаавал дахин гарахгүй', async ({ page }) => {
  await open(page);
  const note = page.locator('.demo-note');
  await expect(note).toContainText('Хариуг AI биш, скрипт бичиж байна');
  await note.getByRole('button').click();
  await page.reload();
  await expect(page.locator('.sample').first()).toBeVisible();
  await expect(note).toHaveCount(0);
});

test('санал дарахад талбарт бичигдэнэ, илгээснээр Шихихутаг номын зүйлтэй хариулна', async ({ page }) => {
  await open(page);
  const sample = page.locator('.sample').first();
  const text = (await sample.innerText()).replace(await sample.locator('b').innerText(), '').trim();
  await sample.click();
  await expect(orderInput(page)).toHaveValue(text);
  await expect(orderInput(page)).toBeFocused();
  await expect(task(page)).toHaveCount(0);                      /* өөрөө илгээхгүй */

  await page.keyboard.press('Enter');
  const answer = task(page).locator('.answer');
  await expect(answer).toContainText(/§\d+/);
  await expect(answer).toContainText('ЖИШЭЭ ГОРИМ');
  await expect(state(page)).toContainText('дууссан');
  await expect(page.locator('.sample')).toHaveCount(0);         /* эхний зарлигаас хойш санал алга болно */

  const ref = answer.locator('a[data-ref]').first();
  const section = await ref.innerText();
  await ref.click();
  await expect(page).toHaveURL(/#tovchoo\/%C2%A7\d+$/);
  await expect(page.locator('.md-h.hit')).toContainText(section.replace(/[–-].*/, '').replace('§', ''));
});

test('татгалзвал нэг ч файл үүсэхгүй', async ({ page }) => {
  await open(page);
  const before = files();
  await order(page, 'Жишээ сайтын цэсэнд «Хуушуур» (3,000 ₮) нэм');
  const approval = task(page).locator('.approval');
  await expect(approval).toContainText('Таны зөвшөөрөл хэрэгтэй');
  await expect(approval.locator('.changes li')).toHaveCount(1);
  await approval.getByRole('button', { name: 'Татгалзах' }).click();
  await expect(state(page)).toContainText('татгалзсан');
  await expect(approval).toHaveCount(0);
  expect(files()).toEqual(before);
});

test('зөвшөөрвөл яг төлөвлөсөн нэг файл үүснэ, түүхэнд бүх алхам үлдэнэ', async ({ page }) => {
  await open(page);
  const before = files();
  await order(page, 'Жишээ сайтын цэсэнд «Аарц» (2,500 ₮) нэм');
  const approval = task(page).locator('.approval');
  const planned = await approval.locator('.changes code').innerText();
  await expect(approval).toContainText('Манаач: зөвшөөрсөн');
  expect(files()).toEqual(before);                              /* зөвшөөрөхөөс өмнө юу ч бичигдээгүй */

  await approval.getByRole('button', { name: 'Зөвшөөрөх' }).click();
  const done = task(page).locator('.approval.done');
  await expect(done.locator('code')).toHaveText(planned);
  await expect(state(page)).toContainText('дууссан');
  expect(files()).toEqual([...before, path.basename(planned)].sort());
  expect(fs.readFileSync(path.join(WORKSPACE, planned), 'utf8')).toContain('Жишээ горимд үүсгэсэн файл');

  await task(page).locator('.history summary').click();
  for (const line of ['Зарлигийг хүлээн авсан: Дархан', 'Манаач төлөвлөгөөг зөвшөөрсөн', 'Төлөвлөгөөг зөвшөөрсөн', 'Дархан төлөвлөгөөгөө хэрэгжүүлж эхэлсэн']) {
    await expect(task(page).locator('.history')).toContainText(line);
  }
});

test('бэлэн хариуг өртөөгөөр дараагийн агентад дамжуулна', async ({ page }) => {
  await open(page);
  const from = await order(page, 'Хэвтүүл гэж хэн байсан бэ?');
  await expect(task(page).locator('.answer')).toBeVisible();
  const relay = task(page).locator('.relay-form');
  await relay.locator('summary').click();
  await relay.getByRole('combobox', { name: 'Хүлээн авах агент' }).selectOption('content-strategist');
  await relay.getByRole('textbox', { name: 'Дараагийн зарлиг' }).fill('Үүнийг пост болгож бич');
  await relay.getByRole('button', { name: 'Илгээх' }).click();

  await expect(task(page).locator('.task-title')).toHaveText('Үүнийг пост болгож бич');
  const chain = task(page).getByRole('navigation', { name: 'Өртөөний гинж' });
  await expect(chain.locator('button')).toHaveText([`#${from} Шихихутаг`, `#${from + 1} Туульч`]);
  await expect(task(page).locator('.answer')).toBeVisible();
  await chain.locator('button').first().click();
  await expect(task(page).locator('.task-title')).toHaveText('Хэвтүүл гэж хэн байсан бэ?');
});

test('аравт: нэг гэрийн агентууд зэрэг хариулж, хариу нь нэгтгэгдэнэ', async ({ page }) => {
  await open(page);
  const team = page.getByRole('combobox', { name: 'Аравтаар хийлгэх' });
  await team.selectOption({ label: 'Дархны гэр: 4 агент зэрэг' });
  await expect(page.locator('.order')).toContainText('4 агент ажиллана, зардал 4 дахин.');
  const id = await order(page, 'Жишээ сайтыг юугаар сайжруулах вэ?');

  await expect(task(page).getByRole('region', { name: 'Аравтын гишүүд' }).locator('.task-row')).toHaveCount(4);
  await expect(task(page).locator('.answer')).toContainText('4 агент ажиллав · 4 амжилттай');
  await task(page).getByRole('region', { name: 'Аравтын гишүүд' }).locator('.task-row').first().click();
  await expect(task(page).getByRole('button', { name: `← Аравтын даалгавар #${id}` })).toBeVisible();
});

test('«Зогсоох» дармагц ажил зогсоно', async ({ page }) => {
  await open(page);
  await order(page, 'Жишээ сайтын README-г шинэчил');
  await task(page).getByRole('button', { name: 'Зогсоох' }).click();
  await expect(state(page)).toContainText('цуцалсан');
  await expect(task(page).locator('.approval')).toHaveCount(0);
  await expect(task(page).getByRole('button', { name: 'Дахин ажиллуулах' })).toBeVisible();
});
