/* Хотыг жинхэнэ хөтөч дээр шалгана. Өөрийн порт, түр хавтастай тусдаа хот асаадаг тул
   таны ажиллаж байгаа хот, тохиргоо, даалгаврууд хөндөгдөхгүй.

   Компьютерт суусан Chrome-оо ашиглах бол `PW_CHANNEL=chrome npm run e2e`,
   эсвэл нэг удаа `npx playwright install chromium`. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { defineConfig } from '@playwright/test';

const WEB = 3200;

/* Энэ файлыг тест ажиллуулагч процесс бүр дахин уншдаг тул хавтсыг нэг л удаа бэлдэнэ */
if (!process.env.DOKAY_E2E_DIR) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dokay-city-e2e-'));
  process.env.DOKAY_E2E_DIR = dir;
  fs.mkdirSync(path.join(dir, 'config'));
  for (const name of fs.readdirSync('config').filter((f) => f.endsWith('.json') && !f.endsWith('.local.json'))) {
    fs.copyFileSync(path.join('config', name), path.join(dir, 'config', name));
  }
  /* Бодит AI хэзээ ч дуудагдахгүй: суусан байсан ч «олдсонгүй» гэж үзнэ */
  const absent = (cli: string) => ({ command: path.join(dir, 'absent', cli) });
  fs.writeFileSync(path.join(dir, 'config', 'city.local.json'), JSON.stringify({ engines: { claude: absent('claude'), codex: absent('codex') } }));
}

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  forbidOnly: !!process.env.CI,
  /* GitHub дээр унасан тест лог нээлгүйгээр тэмдэглэгээ болж харагдана */
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${WEB}`,
    channel: process.env.PW_CHANNEL,
    viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'node scripts/dev.mjs',
    url: `http://127.0.0.1:${WEB}/api/health`,
    env: {
      DOKAY_PORT: '4519',
      DOKAY_WEB_PORT: String(WEB),
      DOKAY_CONFIG_DIR: path.join(process.env.DOKAY_E2E_DIR, 'config'),
      DOKAY_DATA_DIR: path.join(process.env.DOKAY_E2E_DIR, 'data'),
    },
    reuseExistingServer: false,
    timeout: 90_000,
    /* Linux, macOS дээр сервер, вэб тусдаа процессын бүлэгт ажилладаг. Playwright-ийн SIGKILL тэднийг
       алдаггүй тул тест дууссаны дараа ч гаралт нь нээлттэй үлдэж, Playwright мөнхөд хүлээдэг.
       SIGTERM илгээвэл dev.mjs өөрөө бүгдийг хаана. Windows дээр Playwright модыг бүхэлд нь хаадаг. */
    gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
  },
});
