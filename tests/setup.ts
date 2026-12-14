import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = fs.mkdtempSync(path.join(os.tmpdir(),'city-test-'));
process.env.DOKAY_CONFIG_DIR = path.join(root,'config');
process.env.DOKAY_DATA_DIR = path.join(root,'data');
process.env.DOKAY_PORT = '4419';
process.env.DOKAY_WEB_PORT = '3100';
process.env.DOKAY_DEMO_SPEED = '0';
delete process.env.DOKAY_CHAT_JOB;
process.env.TZ = 'Asia/Ulaanbaatar';                    // цаг, сарын хилийг шалгадаг тестүүд хаана ч адил ажиллана
process.env.GIT_CONFIG_GLOBAL = path.join(root,'gitconfig');
process.env.GIT_CONFIG_NOSYSTEM = '1';
process.env.HOME = root;
process.env.USERPROFILE = root;
fs.mkdirSync(process.env.DOKAY_CONFIG_DIR);
for (const file of ['agents','city','departments','finance','routing']) {
  fs.copyFileSync(path.resolve('config',file + '.json'),path.join(process.env.DOKAY_CONFIG_DIR,file + '.json'));
}

const config = path.join(process.env.DOKAY_CONFIG_DIR,'city.json');
const city = JSON.parse(fs.readFileSync(config,'utf8'));
for (const cli of ['claude','codex']) city.engines[cli].command = path.join(root,'absent',cli);
fs.writeFileSync(config,JSON.stringify(city),'utf8');
