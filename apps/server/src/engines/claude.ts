import path from 'node:path';
import { hidden, isHidden, isInside, type Access } from '../core/permissions.js';
import { APP_ROOT, slash } from '../core/paths.js';
import { buildSystemPrompt, commandPrefix, commands, webAllowed } from './prompt.js';
import type { RunOptions } from './options.js';

export const BASH_DENY = [
  'cat', 'type', 'head', 'tail', 'less', 'more', 'awk', 'sed', 'grep', 'findstr', 'strings', 'xxd', 'od',
  'python', 'python3', 'py', 'powershell', 'pwsh', 'cmd', 'wscript', 'cscript', 'bash', 'sh',
  'curl', 'wget', 'git', 'rm', 'del', 'rmdir', 'mv', 'cp', 'copy', 'move', 'schtasks', 'taskkill',
  'node -e', 'node --eval', 'node -p',
].map((c) => `Bash(${c}:*)`);


export function secretDenies(cwd: string, access?: Access) {
  const patterns = hidden.map(s => '**/' + s);
  for (const p of access?.blocked ?? []) {
    if (isInside(cwd,p)) patterns.push('./' + slash(path.relative(cwd,p)));
  }
  return [...new Set(patterns)].flatMap(p => ['Read','Grep','Glob','Edit','Write'].flatMap(t =>
    [t + '(' + p + ')', t + '(' + p + '/**)']));
}

export function buildArgs(o: RunOptions) {
  const { agent, city, write } = o;
  const canWeb = webAllowed(agent, city, write);
  const run = write ? [] : commands(agent, city);
  const allowed: string[] = [];
  const tools = agent.permissions.read ? ['Read','Grep','Glob'] : [];
  if (write && city?.policy.write !== false && agent.permissions.write) tools.push('Write','Edit');
  if (tools.includes('Edit')) allowed.push('Edit(./**)');
  if (canWeb) {
    tools.push('WebSearch','WebFetch');
    allowed.push('WebSearch','WebFetch');
  }
  if (run.length) tools.push('Bash');
  for (const n of run) allowed.push('Bash(' + commandPrefix + ' ' + n + ')');
  // plan горим агентын загварыг үл тоодог тул зөвшөөрөх хэрэгслийг шууд заана.
  const args = ['-p', '--output-format','stream-json','--verbose','--permission-mode','dontAsk',
    '--tools', tools.join(','), ...(allowed.length ? ['--allowed-tools', ...allowed] : []), '--max-turns', String(o.maxTurns ?? 20), '--model',agent.model,
    '--strict-mcp-config','--disable-slash-commands','--no-session-persistence','--setting-sources',''];
  if (agent.effort) args.push('--effort', agent.effort);
  args.push('--disallowed-tools', ...(run.length ? [] : ['Bash']), ...(canWeb ? [] : ['WebFetch','WebSearch']),
    'Agent','NotebookEdit','PowerShell', ...(!tools.includes('Write') ? ['Write','Edit'] : []),
    ...(!agent.permissions.read ? ['Read','Grep','Glob'] : []),
    ...secretDenies(write?.dir ?? o.access?.root ?? process.cwd(), o.access), ...(run.length ? BASH_DENY : []));
  const prompt = buildSystemPrompt(agent,write,o.skills,o.skillFiles,city,o.departments);
  args.push('--append-system-prompt',prompt);
  if (!write) for (const file of o.skillFiles ?? []) {
    if (!isHidden(file,APP_ROOT)) args.push('--add-dir',path.dirname(file));
  }
  return args;
}
