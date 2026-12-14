import type { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import type { Agent, City } from '../core/config.js';
import { APP_ROOT } from '../core/paths.js';

export type Bin = { command: string; args: string[] };
export function findCli(name: string, search = process.env.PATH ?? ''): Bin | null {
  const dirs = /[\\/]/.test(name) ? [APP_ROOT] : search.split(path.delimiter).filter(p => p && path.isAbsolute(p));
  const win = process.platform === 'win32';
  for (const dir of dirs) {
    const base = path.resolve(dir, name);
    for (const file of win && !path.extname(base) ? [base + '.exe', base + '.cmd'] : [base]) {
      try {
        if (/[\\/]\.(?:claude|codex)[\\/]/i.test(file)) continue;
        if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile()) continue;
        if (/\.cmd$/i.test(file)) {
          // npm-ийн бүрхүүлийг ажиллуулахгүйгээр заасан эхлэлийн файлыг олно.
          const shim = fs.readFileSync(file, 'utf8');
          const match = [...shim.matchAll(/(?:%dp0%|%~dp0)[\\/]?([^"\r\n]+?\.(?:[cm]?js|exe))"/gi)]
            .filter(m => !/^node\.exe$/i.test(m[1]!)).at(-1);
          if (!match) continue;
          const target = path.resolve(path.dirname(file), match[1]!.replaceAll('\\', '/'));
          if (!fs.statSync(target, { throwIfNoEntry: false })?.isFile()) continue;
          return /\.exe$/i.test(target) ? { command: target, args: [] } : { command: process.execPath, args: [target] };
        }
        if (/\.[cm]?js$/i.test(file)) return { command: process.execPath, args: [file] };
        if (!win) fs.accessSync(file, fs.constants.X_OK);
        return { command: file, args: [] };
      } catch { continue; }
    }
  }
  return null;
}

export function engines(city: City, db?: DatabaseSync) {
  const saved = db?.prepare("SELECT value FROM settings WHERE key='engine'").get()?.value;
  const mode = saved === 'demo' || saved === 'claude' || saved === 'codex' || saved === 'auto' ? saved : city.engine;
  const claude = findCli(city.engines.claude.command);
  const codex = findCli(city.engines.codex.command);
  const bins = { claude, codex, demo: { command: process.execPath, args: [path.join(APP_ROOT,'engines/demo.mjs')] } };
  const status = { mode: mode as City['engine'], configured: city.engine, claude: { found: !!claude }, codex: { found: !!codex } };
  function change(next: City['engine']) {
    db?.prepare("INSERT OR REPLACE INTO settings(key,value) VALUES('engine',?)").run(next);
    status.mode = next;
  }
  function select(agent: Agent, mode = status.mode) {
    const preferred = mode === 'auto' ? agent.engine ?? 'claude' : mode;
    const engine = mode === 'auto' && !bins[preferred] ? 'demo' : preferred;
    const model = engine === 'demo' ? 'Жишээ' : engine === 'claude' ? agent.model :
      agent.codexModel ?? city.engines.codex.model ?? 'Codex (анхдагч)';
    return { engine, model, bin: bins[engine] };
  }
  return { select, claude, codex, status, change };
}
