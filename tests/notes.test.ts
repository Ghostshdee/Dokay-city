import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { currentFocus } from '../apps/server/src/notes/status.js';
import { createAccess } from '../apps/server/src/core/permissions.js';
import { listNotes as browse } from '../apps/server/src/notes/browse.js';
const listNotes = (dir: string) => new Set(browse(dir,createAccess(dir,['private'])).map(n => n.name));
import { buildReport, keepRealLinks, safeFileName } from '../apps/server/src/notes/report.js';
import type { Task } from '../apps/server/src/core/db.js';

const task: Task = {
  id: 7, title: 'Жишээ — skeleton төлөв', department: 'engineering',
  agent_id: 'full-stack-engineer', status: 'DONE', project: null,
  routing_reason: 'түлхүүр үг', created_at: '2015-09-20T02:00:00.000Z',
  started_at: '2015-09-20T02:00:00.000Z', finished_at: '2015-09-20T02:00:12.000Z',
  output: 'Дууслаа. [[Жишээ.мн]] болон [[Байхгүй тэмдэглэл]] рүү заав.',
  error: null, attempt: 2, cost_usd: 0.1234, archived: 0, plan: null, applied: null, parent_id: null, relay_from: null,
};

const tmpNotes = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'notes-'));
  fs.writeFileSync(path.join(dir, 'Жишээ.мн.md'), '# Жишээ');
  fs.mkdirSync(path.join(dir, 'Тэмдэглэл'));
  fs.writeFileSync(path.join(dir, 'Тэмдэглэл', 'Сургамж.md'), '# Сургамж');
  fs.mkdirSync(path.join(dir, '.obsidian'));
  fs.writeFileSync(path.join(dir, '.obsidian', 'graph.md'), 'нуугдах ёстой');
  fs.mkdirSync(path.join(dir, 'private'));
  fs.writeFileSync(path.join(dir, 'private', 'Төсөв.md'), 'нууц');
  return dir;
};

describe('тэмдэглэл олох', () => {
  it('дэд хавтас хүртэл уншина', () => {
    const notes = listNotes(tmpNotes());
    expect(notes.has('Жишээ.мн')).toBe(true);
    expect(notes.has('Сургамж')).toBe(true);
  });

  it('.obsidian болон нууц хавтсыг огт хөндөхгүй', () => {
    const notes = listNotes(tmpNotes());
    expect(notes.has('graph')).toBe(false);
    expect(notes.has('Төсөв')).toBe(false);
  });
});

describe('холбоосны цэвэрлэгээ', () => {
  const notes = new Set(['Жишээ.мн', 'CURRENT']);

  it('байгаа тэмдэглэлийн холбоос хэвээр', () => {
    expect(keepRealLinks('[[Жишээ.мн]] сайн', notes)).toBe('[[Жишээ.мн]] сайн');
  });

  it('байхгүй тэмдэглэлийн холбоосыг энгийн текст болгоно', () => {
    expect(keepRealLinks('[[Хийсвэр зүйл]] гэж', notes)).toBe('Хийсвэр зүйл гэж');
  });

  it('нэр солих хэлбэрийг зөв боловсруулна', () => {
    expect(keepRealLinks('[[Жишээ.мн|жишээ]]', notes)).toBe('[[Жишээ.мн|жишээ]]');
    expect(keepRealLinks('[[Байхгүй|өөр нэр]]', notes)).toBe('өөр нэр');
  });
});

describe('файлын нэр', () => {
  it('замын тэмдэгтүүдийг цэвэрлэнэ', () => {
    expect(safeFileName('Жишээ/app.js: засах?')).toBe('Жишээ app.js засах');
  });

  it('хоосон нэрэнд ч файл үүснэ', () => {
    expect(safeFileName('///')).toBe('Нэргүй даалгавар');
  });

  it('хэт урт нэрийг таслана', () => {
    expect(safeFileName('а'.repeat(200)).length).toBe(60);
  });
});

describe('тайлангийн агуулга', () => {
  const md = buildReport(
    { task, tools: { Read: 3, Grep: 1 }, durationMs: 12000, changed: ['app.js'] },
    new Set(['Жишээ.мн'])
  );

  it('frontmatter нь notes-ын хэвшлийг дагана', () => {
    expect(md.startsWith('---\ntags: [тэмдэглэл, агентын-тайлан]\n')).toBe(true);
    expect(md).toContain('updated: 2015-09-20');
  });

  it('гол тоонуудыг агуулна', () => {
    expect(md).toContain('| Оролдлого | 2 |');
    expect(md).toContain('12.0 сек');
    expect(md).toContain('$0.1234');
    expect(md).toContain('Read ×3 · Grep ×1');
  });

  it('өөрчилсөн файлыг жагсаана', () => {
    expect(md).toContain('- `app.js`');
  });

  it('хиймэл холбоос үүсгэхгүй', () => {
    expect(md).toContain('[[Жишээ.мн]]');
    expect(md).not.toContain('[[Байхгүй тэмдэглэл]]');
    expect(md).toContain('Байхгүй тэмдэглэл');
  });
});

describe('CURRENT-ийн товчлол', () => {
  it('«одоо хийж байгаа» хэсгийн эхний мөрүүдийг авна', () => {
    const md = '# CURRENT\n\n## 🎯 Одоо хийж байгаа\n\nЭхний мөр.\n\nХоёр дахь.\n\n---\n\n## ✅ Дууссан\nБусад';
    const focus = currentFocus(md);
    expect(focus).toContain('Эхний мөр.');
    expect(focus).not.toContain('Бусад');
  });

  const real = [
    '---', 'tags: [төлөв]', 'updated: 2015-09-24', '---', '', '# CURRENT', '',
    '## 🎯 Одоо хийж байгаа', '',
    '> [!info] Өдрийн төлөв',
    '> - **Хот:** «Хамгаалалт» дүүрэг · **Төсөл эхэллээ**:',
    '>   Тест `1/1`.',
    '> - **Өртөө:** [[Жишээ.мн|Жишээ]] → [[Хийх зүйлс]], [README](https://x.y/z)',
    '> - **finance:** тооцоо',
    '> - Дуусаагүй жагсаалт → `city\\docs\\BACKLOG.md`.',
    '', '**(Хуучирсан)** finance — 09-21', '', '---', '', '## ✅ Дууссан', 'Бусад',
  ].join('\r\n');

  it('callout, тод бичиг, код, холбоосыг цэвэр текст болгоно', () => {
    const focus = currentFocus(real);
    for (const raw of ['[!', '**', '`', '[[', ']]', '](', '\r']) expect(focus).not.toContain(raw);
    expect(focus).not.toMatch(/^>/m);
    expect(focus.split('\n')[0]).toBe('Өдрийн төлөв');
    expect(focus).toContain('• Хот: «Хамгаалалт» дүүрэг · Төсөл эхэллээ:');
    expect(focus).toContain('• Өртөө: Жишээ → Хийх зүйлс, README');
  });

  it('олон мөрт зүйлийг нэг мөр болгож, зүйлээр нь тоолно', () => {
    const lines = currentFocus(real).split('\n');
    expect(lines).toHaveLength(4);
    expect(lines[1]).toBe('• Хот: «Хамгаалалт» дүүрэг · Төсөл эхэллээ: Тест 1/1.');
    expect(lines.join(' ')).not.toContain('Бусад');
  });

  it('урт зүйлийг үгийн заагаар тайрч «…» тавина', () => {
    const long = `## 🎯 Одоо\n\n- ${'урт үг '.repeat(60)}`;
    const line = currentFocus(long, 4, 60);
    expect(line.length).toBeLessThanOrEqual(61);
    expect(line.endsWith('…')).toBe(true);
    expect(line).not.toMatch(/ …$/);
  });

  it('«🎯» гарчиггүй бол frontmatter-ыг алгасна', () => {
    const md = '---\ntags: [x]\n---\n\n# CURRENT\n\nЭнгийн мөр **тод**.\n';
    expect(currentFocus(md)).toBe('Энгийн мөр тод.');
  });
});
