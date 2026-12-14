import { repository } from './fixtures/repository.js';
import { expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dirtyFiles, newlyChanged, unexpected } from '../apps/server/src/flow/changes.js';

it.each([true, false])('дахин зассан файлыг агуулгаар танина, гиттэй эсэх %s', git => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'changes-'));
  if (git) repository(dir);
  const file = path.join(dir,git ? 'a.md' : 'шинэ.md');
  fs.writeFileSync(file, 'aa');
  const before = dirtyFiles(dir);
  fs.writeFileSync(file, 'bb');
  expect(newlyChanged(before, dirtyFiles(dir))).toEqual([path.basename(file)]);
});

it('ижил төгсгөлтэй өөр замыг зөвшөөрөхгүй', () => {
  expect(unexpected(['one/a.txt'], ['a.txt', 'two/a.txt'])).toEqual(['a.txt', 'two/a.txt']);
});
