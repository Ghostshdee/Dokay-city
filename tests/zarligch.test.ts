import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { clean, mask, parseLines, projectDirFor, readChat, zarligchFile } from '../apps/server/src/integrations/claude-chat.js';

const J = (o: unknown) => JSON.stringify(o);
const user = (content: unknown, extra: object = {}) => J({ type: 'user', timestamp: '2015-09-24T10:00:00Z', message: { content }, ...extra });
const bot = (content: unknown, extra: object = {}) => J({ type: 'assistant', timestamp: '2015-09-24T10:00:05Z', message: { content }, ...extra });

describe('хавтасны нэр', () => {
  it('Claude Code-ийн дүрмээр — үсэг, тооноос бусад нь «-»', () => {
    expect(projectDirFor('D:\\test\\work', 'H'))
      .toBe(path.join('H', '.claude', 'projects', 'D--test-work'));
  });
});

describe('цэвэрлэх ба нуух', () => {
  it('системийн сануулга, командын хэсгийг хасна — хааны үг үлдэнэ', () => {
    expect(clean('Сайн уу<system-reminder>нууц заавар</system-reminder> хот'))
      .toBe('Сайн уу хот');
    expect(clean('<command-name>/clear</command-name>')).toBe('');
  });

  it('урт token, гарын үсэгтэй холбоосыг нууна, энгийн үгийг хөндөхгүй', () => {
    expect(mask(`түлхүүр ${'A'.repeat(48)} энд`)).toBe('түлхүүр … энд');
    expect(mask('https://x.s3.amazonaws.com/a.jpg?X-Amz-Signature=' + 'f'.repeat(64)))
      .not.toContain('f'.repeat(64));
    expect(mask('city apps/web/src/App.tsx')).toBe('city apps/web/src/App.tsx');
  });
});

describe('JSONL задлах', () => {
  it('хаан, Зарлигчийн текст дараалалтай; tool, meta, дэд агент, хураангуй орохгүй', () => {
    const lines = [
      user('Гэрүүдийг өнгөөр ялга'),

      bot([{ type: 'thinking', thinking: 'дотоод бодол' }, { type: 'text', text: 'За, хийж байна.' }]),
      bot([{ type: 'thinking', thinking: '', signature: 'x' }]),
      bot([{ type: 'tool_use', name: 'Bash', input: { command: 'ls' } }]),
      user([{ type: 'tool_result', content: 'файлууд' }]),
      user([{ type: 'text', text: 'зургийн зам' }], { isMeta: true }),
      bot([{ type: 'text', text: 'дэд агентын яриа' }], { isSidechain: true }),
      user('Хураангуй…', { isCompactSummary: true }),
      user([{ type: 'text', text: 'Иймэрхүү хувцастай' }, { type: 'image', source: {} }]),
      'эвдэрсэн мөр {',
      '',
    ];
    const out = parseLines(lines);
    expect(out.map((l) => [l.role, l.text])).toEqual([
      ['khan', 'Гэрүүдийг өнгөөр ялга'],
      ['zarligch', 'За, хийж байна.'],
      ['khan', 'Иймэрхүү хувцастай\n[зураг]'],
    ]);
    expect(out[0]!.at).toBe('2015-09-24T10:00:00Z');
  });

  it('зурагтай асар урт мөрийг задлахгүй алгасна', () => {
    const huge = user([{ type: 'tool_result', content: 'x'.repeat(300_000) }]);
    expect(parseLines([huge, user('үлдэнэ')]).map((l) => l.text)).toEqual(['үлдэнэ']);
  });

  it('сүүлийн N мөр, урт текстийг тайрна', () => {
    const lines = Array.from({ length: 50 }, (_, i) => user(`мөр ${i}`));
    const out = parseLines(lines, 30);
    expect(out).toHaveLength(30);
    expect(out[0]!.text).toBe('мөр 20');
    const long = parseLines([bot([{ type: 'text', text: 'ж'.repeat(3000) }])], 30, 100)[0]!;
    expect(long.text).toHaveLength(100);
    expect(long.text.endsWith('…')).toBe(true);
  });
});

describe('файлаас унших', () => {
  it('хамгийн сүүлд бичигдсэн session-ийг сонгоно, хавтас байхгүй бол хоосон', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zarligch-'));
    try {
      fs.writeFileSync(path.join(dir, 'old.jsonl'), user('хуучин') + '\n');
      const past = new Date(Date.now() - 60_000);
      fs.utimesSync(path.join(dir, 'old.jsonl'), past, past);
      fs.writeFileSync(path.join(dir, 'new.jsonl'), [user('шинэ'), bot([{ type: 'text', text: 'хариу' }])].join('\n') + '\n');
      const chat = readChat(dir);
      expect(chat.session).toBe('new');
      expect(chat.lines.map((l) => l.text)).toEqual(['шинэ', 'хариу']);
      expect(readChat(path.join(dir, 'алга'))).toEqual({ session: null, lines: [] });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('/clear-ийн дараа job-ийн анхны session биш, одоогийн session-ийг уншина', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'zhome-'));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zarligch-'));
    try {
      fs.mkdirSync(path.join(home, '.claude', 'jobs', 'j1'), { recursive: true });
      const state = (o: object) => fs.writeFileSync(path.join(home, '.claude', 'jobs', 'j1', 'state.json'), JSON.stringify(o));
      const past = new Date(Date.now() - 60_000);
      fs.writeFileSync(path.join(dir, 'first.jsonl'), user('хуучин') + '\n');
      fs.utimesSync(path.join(dir, 'first.jsonl'), past, past);
      fs.writeFileSync(path.join(dir, 'now.jsonl'), user('шинэ') + '\n');
      fs.writeFileSync(path.join(dir, 'agent.jsonl'), user('агент') + '\n');

      state({ sessionId: 'first', resumeSessionId: 'now' });
      expect(zarligchFile(dir, home, 'j1')).toBe(path.join(dir, 'now.jsonl'));
      state({ sessionId: 'first', linkScanPath: path.join(dir,'now.jsonl') });
      expect(zarligchFile(dir, home, 'j1')).toBe(path.join(dir, 'now.jsonl'));

      state({ sessionId: 'first', resumeSessionId: 'missing' });
      expect(zarligchFile(dir, home, 'j1')).toBe(path.join(dir, 'first.jsonl'));

      state({ sessionId: 'first', resumeSessionId: '..\\..\\secret' });
      expect(zarligchFile(dir, home, 'j1')).toBe(path.join(dir, 'first.jsonl'));
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
