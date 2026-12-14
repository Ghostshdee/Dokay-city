import type { Agent, Routing } from '../core/config.js';
import { classify, type ClassifyOptions } from '../engines/classify.js';

export type RouteResult = {
  department: string;
  agent: Agent;
  project?: string;
  reason: string;

  fallback?: boolean;
};

function norm(s: string) {
  return s.toLowerCase().replace(/\s+/g, ' ').trim();
}

export function route(text: string, agents: Agent[], routing: Routing): RouteResult | null {
  const t = norm(text);
  const active = agents.filter((a) => a.status === 'active');
  const byId = (id: string) => active.find((a) => a.id === id);

  for (const rule of routing.rules) {
    const hit = rule.match.find((m) => t.includes(norm(m)));
    if (!hit) continue;
    const agent = byId(rule.agent);
    if (agent) return { department: rule.department, agent, project: rule.project, reason: `дүрэм: «${hit}»` };
  }

  let best: { agent: Agent; score: number; hit: string } | null = null;
  for (const agent of active) {
    for (const kw of agent.routingKeywords) {
      if (!t.includes(norm(kw))) continue;
      const score = kw.length;
      if (!best || score > best.score) best = { agent, score, hit: kw };
    }
  }
  if (best) return { department: best.agent.department, agent: best.agent, reason: `түлхүүр үг: «${best.hit}»` };

  const fallback = active.find((a) => a.department === routing.defaultDepartment);
  return fallback
    ? { department: fallback.department, agent: fallback, reason: 'анхдагч хэлтэс', fallback: true }
    : null;
}

export async function routeSmart(
  text: string,
  agents: Agent[],
  routing: Routing,
  o: ClassifyOptions = {}
): Promise<RouteResult | null> {
  const base = route(text, agents, routing);
  if (!base?.fallback) return base;

  const active = agents.filter((a) => a.status === 'active');
  let id: string | null = null;
  try {
    id = await classify(text, active, o);
  } catch {
    return base;
  }
  if (!id) return base;

  const picked = active.find((a) => a.id === id);
  if (!picked) return base;

  return {
    department: picked.department,
    agent: picked,
    reason: `ангилагч: ${picked.id}`,
  };
}
