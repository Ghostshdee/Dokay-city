import type { RunOptions } from './options.js';

export function demoInput(o: RunOptions) {
  const { id, name, mnName, role, duty, result, department, permissions, skills } = o.agent;
  const home = o.departments?.find(d => d.id === department);
  return JSON.stringify({
    agent: { id, name, mnName, role, duty, result, skills },
    files: o.skillFiles, chunks: o.chunks, examples: o.departments?.find(d => d.isHeart)?.examples,
    sources: [...(permissions.writePaths ?? []), ...(home?.projects ?? []), o.city!.notes.folder],
    stage: o.stage, prompt: o.prompt, workspace: o.access!.root, writeDir: o.writeDir,
    outputs: o.city!.folders.outputs, auditPaths: o.auditPaths ?? [], blocked: o.access!.blocked,
    read: o.agent.permissions.read, taskId: o.taskId,
  });
}
