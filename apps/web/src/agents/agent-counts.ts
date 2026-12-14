/** Хотын агентуудыг төлөвөөр нь тоолно. `jobs` — ажилтай агентууд (city/live.ts → activeJobs) */
export function agentCounts(agents: readonly { id: string; status: string }[], jobs: ReadonlyMap<string, { wait: boolean }>) {
  const counts = { ready: 0, working: 0, waiting: 0, reserve: 0 };
  for (const a of agents) {
    const job = jobs.get(a.id);
    if (job) counts[job.wait ? 'waiting' : 'working']++;
    else counts[a.status === 'active' ? 'ready' : 'reserve']++;
  }
  return counts;
}
