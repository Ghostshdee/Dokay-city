import { repository } from './fixtures/repository.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  clearRepoCache, isRepo, mirrorDiff, parseStatusV2, repoState, repoStateAsync, repoStateCached,
} from '../apps/server/src/integrations/git.js';

function tempRepo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'repo-'));
  repository(dir);
  return dir;
}

describe('repo-гийн байдал', () => {
  it('git repo биш хавтсыг танина', () => {
    const plain = fs.mkdtempSync(path.join(os.tmpdir(), 'plain-'));
    expect(isRepo(plain)).toBe(false);
    expect(repoState(plain)).toBeNull();
  });

  it('салбар, сүүлийн commit-ыг уншина', () => {
    const r = repoState(tempRepo())!;
    expect(r.branch).toBe('main');
    expect(r.lastCommit).toBe('Эхний хувилбар');
    expect(r.dirty).toBe(0);
  });

  it('хадгалаагүй өөрчлөлтийг тоолно — шинэ файл ч орно', () => {
    const dir = tempRepo();
    fs.writeFileSync(path.join(dir, 'a.txt'), 'өөрчилсөн');
    fs.writeFileSync(path.join(dir, 'шинэ.txt'), 'нэмсэн');
    expect(repoState(dir)!.dirty).toBe(2);
  });

  it('remote байхгүй repo-г localOnly гэж тэмдэглэнэ', () => {
    const r = repoState(tempRepo())!;
    expect(r.localOnly).toBe(true);
    expect(r.ahead).toBeNull();
  });
});

describe('блоклохгүй repo-гийн байдал (Фаз 12)', () => {
  it('porcelain v2 задлагч — салбар, ahead, өөрчлөлт', () => {
    const out = [
      '# branch.oid 1234', '# branch.head main', '# branch.upstream origin/main', '# branch.ab +3 -0',
      '1 .M N... 100644 100644 100644 aaa bbb a.txt', '? шинэ.txt',
    ].join('\n');
    expect(parseStatusV2(out)).toEqual({ branch: 'main', ahead: 3, dirty: 2 });
    expect(parseStatusV2('# branch.head (detached)\n')).toEqual({ branch: 'HEAD', ahead: null, dirty: 0 });
  });

  it('асинхрон хувилбар синхронтой яг ижил үр дүн өгнө', async () => {
    const dir = tempRepo();
    fs.writeFileSync(path.join(dir, 'a.txt'), 'өөрчилсөн');
    fs.writeFileSync(path.join(dir, 'шинэ.txt'), 'нэмсэн');
    expect(await repoStateAsync(dir)).toEqual(repoState(dir));
    const plain = fs.mkdtempSync(path.join(os.tmpdir(), 'plain-'));
    expect(await repoStateAsync(plain)).toBeNull();
  });

  it('санах ой: хугацаа дотор git-ийг дахин ажиллуулахгүй, дараа нь шинэчилнэ', async () => {
    clearRepoCache();
    const dir = tempRepo();
    expect((await repoStateCached(dir, 15_000, 1_000))!.dirty).toBe(0);
    fs.writeFileSync(path.join(dir, 'шинэ.txt'), 'нэмсэн');
    expect((await repoStateCached(dir, 15_000, 10_000))!.dirty).toBe(0);
    expect((await repoStateCached(dir, 15_000, 16_001))!.dirty).toBe(1);
  });
});

describe('deploy толины зөрүү', () => {
  const pair = () => {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'mirror-'));
    const src = path.join(base, 'source');
    const mir = path.join(base, 'mirror');
    fs.mkdirSync(src);
    fs.mkdirSync(mir);
    return { src, mir };
  };

  it('байхгүй хавтасны хувьд null', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(),'missing-'));
    expect(mirrorDiff(path.join(dir,'эх'), path.join(dir,'толь'))).toBeNull();
  });

  it('ижил файлууд — зөрүүгүй', () => {
    const { src, mir } = pair();
    fs.writeFileSync(path.join(src, 'index.html'), '<p>сайн уу</p>');
    fs.writeFileSync(path.join(mir, 'index.html'), '<p>сайн уу</p>');
    expect(mirrorDiff(src, mir)!.ok).toBe(true);
  });

  it('агуулга өөр бол хуучирсан гэж үзнэ', () => {
    const { src, mir } = pair();
    fs.writeFileSync(path.join(src, 'app.js'), 'шинэ код');
    fs.writeFileSync(path.join(mir, 'app.js'), 'хуучин код');
    const d = mirrorDiff(src, mir)!;
    expect(d.stale).toEqual(['app.js']);
    expect(d.ok).toBe(false);
  });

  it('толинд хуулаагүй файлыг олно', () => {
    const { src, mir } = pair();
    fs.writeFileSync(path.join(src, 'map.html'), 'шинэ хуудас');
    expect(mirrorDiff(src, mir)!.stale).toEqual(['map.html']);
  });

  it('толинд илүү үлдсэн файлыг олно', () => {
    const { src, mir } = pair();
    fs.writeFileSync(path.join(mir, 'хуучин.html'), 'устгах ёстой');
    expect(mirrorDiff(src, mir)!.extra).toEqual(['хуучин.html']);
  });

  it('вэбийн бус файлыг тоохгүй', () => {
    const { src, mir } = pair();
    fs.writeFileSync(path.join(src, 'BUILD.md'), 'баримт бичиг');
    expect(mirrorDiff(src, mir)!.ok).toBe(true);
  });
});
