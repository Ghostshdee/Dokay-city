import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseBattery } from '../apps/server/src/integrations/battery.js';
import { listNotes, readNote, safeNotePath } from '../apps/server/src/notes/browse.js';

describe('батерей', () => {
  it('батерейгаар ажиллаж байна — хувь, үлдсэн минут', () => {
    const p = parseBattery('{"EstimatedChargeRemaining":17,"BatteryStatus":1,"EstimatedRunTime":64}');
    expect(p).toMatchObject({ present: true, percent: 17, plugged: false, charging: false, minutesLeft: 64 });
  });

  it('цахилгаанд залгаатай, цэнэглэж байна — Windows-ийн утгагүй минутыг хаяна', () => {
    const p = parseBattery('{"EstimatedChargeRemaining":55,"BatteryStatus":2,"EstimatedRunTime":71582788}');
    expect(p).toMatchObject({ plugged: true, charging: true, minutesLeft: null, percent: 55 });
    expect(parseBattery('{"EstimatedChargeRemaining":100,"BatteryStatus":2}').charging).toBe(false);
  });

  it('массив, хоосон, эвдэрсэн гаралт', () => {
    expect(parseBattery('[{"EstimatedChargeRemaining":80,"BatteryStatus":6}]').charging).toBe(true);
    expect(parseBattery('').present).toBe(false);
    expect(parseBattery('не json').present).toBe(false);
  });
});

describe('Notes хөтөч', () => {
  let root = '';
  beforeAll(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'notes-'));
    fs.mkdirSync(path.join(root, 'Ажлууд', 'Төсөл'), { recursive: true });
    fs.mkdirSync(path.join(root, '.obsidian', 'plugins', 'mcp'), { recursive: true });
    fs.writeFileSync(path.join(root, 'CURRENT.md'), '# Одоо\nтест');
    fs.writeFileSync(path.join(root, 'Ажлууд', 'Төсөл', 'Жишээ.md'), 'жишээ');
    fs.writeFileSync(path.join(root, 'Ажлууд', 'зураг.png'), 'png');
    fs.writeFileSync(path.join(root, '.obsidian', 'plugins', 'mcp', 'data.json'), '{"token":"нууц"}');
    fs.writeFileSync(path.join(root, '.obsidian', 'нууц.md'), 'нууц');
  });
  afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

  it('зөвхөн .md, цэгтэй хавтас (.obsidian) огт орохгүй', () => {
    const list = listNotes(root);
    expect(list.map((n) => n.path)).toEqual(['CURRENT.md', 'Ажлууд/Төсөл/Жишээ.md']);
    expect(list[1]).toMatchObject({ name: 'Жишээ', dir: 'Ажлууд/Төсөл' });
  });

  it('тэмдэглэл уншина', () => {
    expect(readNote(root, 'Ажлууд/Төсөл/Жишээ.md')?.content).toBe('жишээ');
    expect(readNote(root, 'Ажлууд\\Төсөл\\Жишээ.md')?.path).toBe('Ажлууд/Төсөл/Жишээ.md');
  });

  it('Notes-аас гарах, нууц хавтас, .md биш зам — татгалзана', () => {
    for (const bad of ['../x.md', 'Ажлууд/../../x.md', '.obsidian/нууц.md', 'C:/Windows/win.md', '/etc/passwd.md',
      'Ажлууд/зураг.png', '', 'a\0.md']) {
      expect(safeNotePath(root, bad), bad).toBeNull();
      expect(readNote(root, bad), bad).toBeNull();
    }
    expect(readNote(root, 'байхгүй.md')).toBeNull();
  });
});
