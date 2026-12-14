import { repository } from './fixtures/repository.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { auditModel, autoAuditBlock, parseVerdict, planAuditPrompt } from '../apps/server/src/flow/audit.js';
import { CHEAP_MODELS, withModel } from '../apps/server/src/core/config.js';
import { diffOf, dirtyFiles } from '../apps/server/src/flow/changes.js';
import type { Plan } from '../apps/server/src/flow/plan.js';

const plan = (...changes: [string, 'edit' | 'create' | 'delete'][]): Plan => ({
  summary: 'тест', changes: changes.map(([p, action]) => ({ path: p, action, why: '' })),
});

describe('нягтлах загвар ба эрх', () => {
  it.each(['outputs/doc.md','docs/file.txt','projects/style.css'])('%s — хямд загвар', file => {
    expect(auditModel({department: 'engineering'},plan([file,'edit']),'opus')).toBe('haiku');
  });
  it.each(['finance','security'])('%s — үндсэн загвар', department => {
    expect(auditModel({department},plan(['file.md','edit']),'opus')).toBe('opus');
  });
  it('код, зураг, холимог жагсаалтад үндсэн загвар', () => {
    for (const file of ['app.js','index.html','image.png']) {
      expect(auditModel({department: 'example'},plan(['file.md','edit'],[file,'create']),'sonnet')).toBe('sonnet');
    }
  });
  it('даалгавар тутам зөвхөн хямд загвар сонгоно', () => {
    expect(CHEAP_MODELS).toEqual(['haiku']);
    expect(withModel({model:'sonnet'},'opus').model).toBe('sonnet');
    expect(withModel({model:'opus'},'haiku').model).toBe('haiku');
  });
  it.each(['config/a.json','scripts/run.mjs','x/CLAUDE.md','package.json','x/hidden.vbs','x/start.bat','x/.github/workflows/x'])(
    'ганц %s нэмэхэд ч хүн хянана', file => {
      expect(autoAuditBlock('x',plan(['notes/a.md','create'],[file,'edit']),[],'guard')).not.toBeNull();
    });
  it('өөрийгөө нягтлахгүй, хориг, устгалд хүн хянана', () => {
    const p = plan(['notes/a.md','create']);
    expect(autoAuditBlock('x',p,[],'guard')).toBeNull();
    expect(autoAuditBlock('x',p,[],'x')).not.toBeNull();
    expect(autoAuditBlock('x',p,['notes/a.md'],'guard')).not.toBeNull();
    expect(autoAuditBlock('x',plan(['notes/a.md','delete']),[],'guard')).not.toBeNull();
  });
});

describe('шийдвэр задлах — эргэлзвэл HOLD', () => {
  it('сүүлийн ШИЙДВЭР мөр', () => {
    expect(parseVerdict('шалгав\nШИЙДВЭР: APPROVE — зөвхөн docs')).toEqual({ verdict: 'APPROVE', reason: 'зөвхөн docs' });
    expect(parseVerdict('**ШИЙДВЭР: REJECT** — нууц үг байна')).toEqual({ verdict: 'REJECT', reason: 'нууц үг байна' });
    expect(parseVerdict('ШИЙДВЭР: APPROVE\nдахин бодоход\nШИЙДВЭР: REJECT — хэт өргөн').verdict).toBe('REJECT');
  });

  it('мөр алга, ойлгомжгүй, «APPROVE» гэдэг үг текст дотор — HOLD', () => {
    expect(parseVerdict('Би APPROVE гэж бодож байна').verdict).toBe('HOLD');
    expect(parseVerdict('ШИЙДВЭР: магадгүй').verdict).toBe('HOLD');
    expect(parseVerdict('ШИЙДВЭР: APPROVED_ALL').verdict).toBe('HOLD');
    expect(parseVerdict('').verdict).toBe('HOLD');
  });

  it('prompt-д даалгавар, файл, шийдвэрийн дүрэм орно', () => {
    const p = planAuditPrompt({ id: 7, title: 'README засах', agentLabel: 'Шалгах агент' }, plan(['Code/README.md', 'edit']), 'хариу');
    expect(p).toContain('#' + 7);
    expect(p).toContain('edit: Code/README.md');
    expect(p).toContain('ШИЙДВЭР: APPROVE');
    expect(p).toContain('сүүлийн хэсэг');
  });

  it('бүтэн хариуны файл байвал түүнийг уншуулна, таслагдсан хэсгийг өгөхгүй', () => {
    const long = 'x'.repeat(10000) + 'ZZTAILMARK';
    const p = planAuditPrompt({ id: 8, title: 't', agentLabel: 'Агент' }, plan(['finance/research/a.py', 'create']), long, 'C:/o/plan-8.md');
    expect(p).toContain('C:/o/plan-8.md');
    expect(p).not.toContain('ZZTAILMARK');
    expect(p).toContain('хаалт тойрох');
  });
});

describe('diffOf — бодит git', () => {
  it('засагдсан ба шинэ (кирилл) файл; хоосон жагсаалтад бүх repo-г буцаахгүй', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dokay-diff-'));
    try {
      repository(dir);
      fs.writeFileSync(path.join(dir, 'a.md'), 'шинэ\n');
      fs.writeFileSync(path.join(dir, 'b.md'), 'бас өөрчлөгдсөн\n');
      fs.writeFileSync(path.join(dir, 'Тэмдэглэл.md'), 'нэмэв\n');

      const d = diffOf(dir, ['a.md', 'Тэмдэглэл.md']);
      expect(d).toContain('-хуучин');
      expect(d).toContain('+шинэ');
      expect(d).toContain('+нэмэв');
      expect(d).not.toContain('бас өөрчлөгдсөн');
      expect(diffOf(dir, ['Тэмдэглэл.md'])).not.toContain('бас өөрчлөгдсөн');
      expect(diffOf(dir, [])).toBe('');
      expect([...dirtyFiles(dir).keys()].sort()).toEqual(['a.md', 'a.txt', 'b.md', 'Тэмдэглэл.md'].sort());
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
