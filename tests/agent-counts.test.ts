import { describe, expect, it } from 'vitest';
import { agentCounts } from '../apps/web/src/agents/agent-counts.js';

const agents = [{ id: 'a', status: 'active' }, { id: 'b', status: 'active' }, { id: 'c', status: 'planned' }];
const jobs = (...list: [id: string, wait: boolean][]) => new Map(list.map(([id, wait]) => [id, { wait }]));

describe('агентын тоолуур', () => {
  it('ажилгүй үед идэвхтэй агент бүр бэлэн, бусад нь нөөцөд', () => {
    expect(agentCounts(agents, jobs())).toEqual({ ready: 2, working: 0, waiting: 0, reserve: 1 });
  });

  it('зөвшөөрөл хүлээж байгаа агент ажиллаж байгаад орохгүй', () => {
    expect(agentCounts(agents, jobs(['a', true], ['b', false]))).toEqual({ ready: 0, working: 1, waiting: 1, reserve: 1 });
  });

  it('нөөцийн агент ажилтай бол нөөцөд давхар орохгүй, хотод байхгүй нэр тоологдохгүй', () => {
    expect(agentCounts(agents, jobs(['c', false], ['өөр хотын агент', false])))
      .toEqual({ ready: 2, working: 1, waiting: 0, reserve: 0 });
  });
});
