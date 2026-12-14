import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createAccess, isInside, hidden, type Access } from '../core/permissions.js';
import type { City } from '../core/config.js';
import { slash } from '../core/paths.js';

function exclusions(dir: string, access: Access) {
  return ['--', '.', ...hidden.flatMap(n => [':(exclude,glob,icase)**/' + n, ':(exclude,glob,icase)**/' + n + '/**']),
    ...access.blocked.filter(p => isInside(dir,p)).map(p => ':(exclude,literal,icase)' + slash(path.relative(dir,p)))];
}

export type RepoState = {
  name: string;

  dir: string;
  branch: string;

  dirty: number;

  ahead: number | null;

  localOnly: boolean;
  lastCommit: string | null;
  lastDate: string | null;
};

function git(dir: string, args: string[]): string | null {
  try {
    return execFileSync('git', ['--no-optional-locks','-c','core.fsmonitor=false',...args], {
      cwd: dir, encoding: 'utf8', windowsHide: true, timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

export const isRepo = (dir: string) => fs.lstatSync(path.join(dir, '.git'), { throwIfNoEntry: false })?.isDirectory() === true;

export function projectDirs(paths: string[], access: Access) {
  const dirs = new Set<string>();
  for (const rel of paths) {
    const root = access.resolve(rel);
    if (!access.allowed(root) || !fs.statSync(root,{throwIfNoEntry:false})?.isDirectory()) continue;
    if (isRepo(root)) dirs.add(root);
    else for (const item of fs.readdirSync(root,{withFileTypes:true})) {
      const dir = path.join(root,item.name);
      if (item.isDirectory() && access.allowed(dir) && isRepo(dir)) dirs.add(dir);
    }
  }
  return [...dirs];
}

export function repoState(dir: string, access = createAccess(dir)): RepoState | null {
  if (!access.allowed(dir) || !isRepo(dir)) return null;

  const branch = git(dir, ['rev-parse', '--abbrev-ref', 'HEAD']) ?? '—';
  const status = git(dir, ['status', '--porcelain', '--untracked-files=all', ...exclusions(dir, access)]) ?? '';
  const dirty = status.split('\n').filter((l) => l.trim()).length;
  const hasRemote = (git(dir, ['remote']) ?? '') !== '';
  const aheadRaw = hasRemote ? git(dir, ['rev-list', '--count', '@{u}..HEAD']) : null;

  return {
    name: path.basename(dir),
    dir: path.relative(access.root, dir).replace(/\\/g, '/') || '.',
    branch,
    dirty,
    ahead: aheadRaw == null ? null : Number(aheadRaw),
    localOnly: !hasRemote,
    lastCommit: git(dir, ['log', '-1', '--format=%s']),
    lastDate: git(dir, ['log', '-1', '--format=%cI']),
  };
}

function gitAsync(dir: string, args: string[]): Promise<string | null> {
  return new Promise((resolve) => {
    execFile('git', ['--no-optional-locks','-c','core.fsmonitor=false',...args], { cwd: dir, encoding: 'utf8', windowsHide: true, timeout: 5000 }, (err, out) =>
      resolve(err ? null : String(out).trim()));
  });
}

async function hasRemote(dir: string): Promise<boolean> {
  return ((await gitAsync(dir, ['remote'])) ?? '') !== '';
}

export function parseStatusV2(out: string): { branch: string; ahead: number | null; dirty: number } {
  let branch = '—';
  let ahead: number | null = null;
  let dirty = 0;
  for (const line of out.split('\n')) {
    if (!line.trim()) continue;
    if (line.startsWith('# branch.head ')) {
      const h = line.slice(14).trim();
      branch = h === '(detached)' ? 'HEAD' : h;
    } else if (line.startsWith('# branch.ab ')) {
      ahead = Number(line.slice(12).split(' ')[0]!.replace('+', ''));
    } else if (!line.startsWith('#')) {
      dirty++;
    }
  }
  return { branch, ahead, dirty };
}

export async function repoStateAsync(dir: string, access = createAccess(dir)): Promise<RepoState | null> {
  if (!access.allowed(dir) || !isRepo(dir)) return null;
  const [status, log, remote] = await Promise.all([
    gitAsync(dir, ['status', '--porcelain=v2', '--branch', '--untracked-files=all', ...exclusions(dir, access)]),
    gitAsync(dir, ['log', '-1', '--format=%s%x1f%cI']),
    hasRemote(dir),
  ]);
  const st = parseStatusV2(status ?? '');
  const [lastCommit, lastDate] = log ? log.split('\x1f') : [null, null];
  return {
    name: path.basename(dir),
    dir: path.relative(access.root, dir).replace(/\\/g, '/') || '.',
    branch: st.branch,
    dirty: st.dirty,
    ahead: remote ? st.ahead : null,
    localOnly: !remote,
    lastCommit: lastCommit ?? null,
    lastDate: lastDate ?? null,
  };
}

const REPO_TTL_MS = 15_000;
const repoCache = new Map<string, { at: number; state: Promise<RepoState | null> }>();

export function repoStateCached(dir: string, ttlMs = REPO_TTL_MS, now = Date.now(), access = createAccess(dir)): Promise<RepoState | null> {
  if (!access.allowed(dir)) return Promise.resolve(null);
  const key = JSON.stringify([dir,access.root,access.blocked]);
  const hit = repoCache.get(key);
  if (hit && now - hit.at < ttlMs) return hit.state;
  const state = repoStateAsync(dir,access);
  repoCache.set(key, { at: now, state });
  return state;
}

export const clearRepoCache = () => repoCache.clear();

export type MirrorDiff = {
  source: string;
  mirror: string;

  stale: string[];

  extra: string[];
  ok: boolean;
};

const MIRROR_EXT = new Set(['.html', '.css', '.js', '.jpg', '.png', '.svg', '.webp', '.ico']);

export function mirrorDiff(
  source: string, mirror: string, access?: Access
): MirrorDiff | null {
  if (access && (!access.allowed(source) || !access.allowed(mirror))) return null;
  if (!fs.existsSync(source) || !fs.existsSync(mirror)) return null;

  const files = (dir: string) => {
    try {
      return fs.readdirSync(dir).filter((f) => (!access || access.allowed(path.join(dir,f))) && MIRROR_EXT.has(path.extname(f).toLowerCase()));
    } catch {
      return [] as string[];
    }
  };
  const same = (a: string, b: string) => {
    try {
      if (access && (!access.allowed(a) || !access.allowed(b))) return false;
      return fs.readFileSync(a).equals(fs.readFileSync(b));
    } catch {
      return false;
    }
  };

  const src = files(source);
  const mir = new Set(files(mirror));
  const stale = src.filter((f) => !same(path.join(source, f), path.join(mirror, f)));
  const extra = [...mir].filter((f) => !src.includes(f));

  return { source, mirror, stale, extra, ok: stale.length === 0 && extra.length === 0 };
}

export async function gitBoard(city: City, access: Access) {
  const projects = access.resolve(city.folders.projects);
  const dirs = new Set([projects, access.resolve(city.notes.folder), access.resolve(city.folders.finance)]);
  if (access.allowed(projects) && fs.statSync(projects,{ throwIfNoEntry: false })?.isDirectory()) {
    for (const entry of fs.readdirSync(projects, { withFileTypes: true })) {
      if (entry.isDirectory()) dirs.add(path.join(projects, entry.name));
    }
  }
  const all = await Promise.all([...dirs].map(d => repoStateCached(d, REPO_TTL_MS, Date.now(), access)));
  const repos = all.filter((r): r is RepoState => r !== null);
  repos.sort((a,b) => b.dirty - a.dirty || a.name.localeCompare(b.name));
  const mirrors = city.mirrors.flatMap(m => {
    const diff = mirrorDiff(access.resolve(m.source), access.resolve(m.mirror), access);
    return diff ? [{ ...diff, ...m }] : [];
  });
  return { repos, mirrors, mirror: mirrors[0] ?? null };
}
