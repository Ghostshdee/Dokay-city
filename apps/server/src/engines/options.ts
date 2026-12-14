import type { Agent, City, Department } from '../core/config.js';
import type { Access } from '../core/permissions.js';
import type { Bin } from './cli.js';

export type RunOptions = {
  agent: Agent;
  city?: City;
  access?: Access;
  cwd?: string;
  selected?: { engine: 'demo' | 'claude' | 'codex'; bin: Bin | null };
  stage?: 'read' | 'plan' | 'audit' | 'apply';
  chunks?: import('../notes/tovchoo.js').Chunk[];
  departments?: Department[];
  auditPaths?: string[];
  writeDir?: string;
  taskId?: number;
  prompt: string;

  write?: { dir: string };

  signal?: AbortSignal;

  extraDirs?: string[];

  skills?: string[];

  skillFiles?: string[];

  command?: string;

  commandArgs?: string[];
  maxTurns?: number;
};
