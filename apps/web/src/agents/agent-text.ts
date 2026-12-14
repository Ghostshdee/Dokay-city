import type { Agent, Policy } from '../api/types.js';

/** Агент юу хийж болохыг энгийн үгээр. Хотын ерөнхий зөвшөөрөл хаалттай бол агентын эрх үйлчлэхгүй. */
export function permissionText(agent: Pick<Agent, 'permissions'>, policy: Pick<Policy, 'write' | 'web'>): string {
  const { write, writePaths = [], web, runCommands = [] } = agent.permissions;
  const canWrite = policy.write && write && writePaths.length > 0;
  return [
    canWrite ? `Бичиж болно: ${writePaths.join(', ')}` : 'Зөвхөн уншина',
    policy.web && web && 'Интернэтээс хайна',
    canWrite && runCommands.length > 0 && `Тушаал ажиллуулна: ${runCommands.join(', ')}`,
  ].filter(Boolean).join('. ');
}

const ORIGIN_MN = { person: 'Номд хэн бэ', office: 'Номд ямар алба вэ', word: 'Номын хүн биш, үг нь номд бий' };

export const originTitle = (kind: 'person' | 'office' | 'word') => ORIGIN_MN[kind];
