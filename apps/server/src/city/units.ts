import type { Agent, Department } from '../core/config.js';

export const ARAVT_SIZE = 10;

export const ZUUT_SIZE = 10;

export type Aravt = {
  id: string;

  name: string;

  index: number;
  department: string;

  leader: string | null;
  members: string[];

  ready: number;

  full: boolean;
};

export type Zuut = {
  id: string;
  name: string;
  department: string;
  aravts: string[];

  leader: string | null;

  complete: boolean;
};

export type Myangat = {
  name: string;
  aravts: number;

  zuuts: number;

  zuutsForming: number;
  agents: number;
  ready: number;

  complete: boolean;
};

export type State = {
  myangat: Myangat;
  zuuts: Zuut[];
  aravts: Aravt[];
};

const ORDINAL = (n: number) => `${n}-р`;

function chunk<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

export function formAravts(agents: Agent[], departments: Department[]): Aravt[] {
  const out: Aravt[] = [];

  for (const dept of departments) {
    const mine = agents
      .filter((a) => a.department === dept.id)
      .sort((a, b) => a.seat - b.seat);
    if (!mine.length) continue;

    chunk(mine, ARAVT_SIZE).forEach((group, i) => {
      const active = group.filter((a) => a.status === 'active');
      out.push({
        id: `${dept.id}-${i + 1}`,
        name: `${ORDINAL(i + 1)} аравт`,
        index: i + 1,
        department: dept.id,
        leader: (active[0] ?? group[0])?.id ?? null,
        members: group.map((a) => a.id),
        ready: active.length,
        full: group.length >= ARAVT_SIZE,
      });
    });
  }
  return out;
}

export function formZuuts(aravts: Aravt[], departments: Department[]): Zuut[] {
  const out: Zuut[] = [];
  for (const dept of departments) {
    const mine = aravts.filter((a) => a.department === dept.id);
    if (!mine.length) continue;

    chunk(mine, ZUUT_SIZE).forEach((group, i) => {
      out.push({
        id: `${dept.id}-z${i + 1}`,
        name: `${ORDINAL(i + 1)} зуут`,
        department: dept.id,
        aravts: group.map((a) => a.id),
        leader: group[0]?.leader ?? null,
        complete: group.length >= ZUUT_SIZE,
      });
    });
  }
  return out;
}

export function formState(agents: Agent[], departments: Department[]): State {
  const aravts = formAravts(agents, departments);
  const zuuts = formZuuts(aravts, departments);
  return {
    myangat: {
      name: 'Цахим Их Монгол',
      aravts: aravts.length,
      zuuts: zuuts.filter((z) => z.complete).length,
      zuutsForming: zuuts.filter((z) => !z.complete).length,
      agents: agents.length,
      ready: agents.filter((a) => a.status === 'active').length,
      complete: agents.length >= 1000,
    },
    zuuts,
    aravts,
  };
}

export function readyMembers(aravt: Aravt, agents: Agent[]): Agent[] {
  return aravt.members
    .map((id) => agents.find((a) => a.id === id))
    .filter((a): a is Agent => !!a && a.status === 'active');
}

export function leaderFirst(aravt: Aravt, members: Agent[]): Agent[] {
  return [...members].sort((a, b) =>
    (a.id === aravt.leader ? -1 : 0) - (b.id === aravt.leader ? -1 : 0) || a.seat - b.seat
  );
}
