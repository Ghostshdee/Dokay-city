export type AgentState =
  | 'IDLE' | 'THINKING' | 'WORKING' | 'ANALYZING'
  | 'SUCCESS' | 'ERROR' | 'WAITING' | 'APPROVAL';

export type LimitWindow = { utilization: number; resetsAt: number };
export type LimitInfo = {
  status?: string;
  rateLimitType?: string;
  unifiedWindows?: { five_hour?: LimitWindow; seven_day?: LimitWindow };
};

export type RunEvent =
  | { kind: 'state'; state: AgentState }
  | { kind: 'text'; text: string }
  | { kind: 'tool'; tool: string; detail?: string }
  | { kind: 'result'; ok: boolean; text: string; costUsd?: number; turns?: number; usage?: Record<string, number> }
  | { kind: 'error'; message: string }
  | { kind: 'limit'; info: LimitInfo }
  | { kind: 'cancelled' };

export function parseStreamLine(line: string): RunEvent[] {
  const trimmed = line.trim();
  if (!trimmed) return [];
  let msg: Record<string, unknown>;
  try {
    msg = JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    return [];
  }

  if (!msg || typeof msg !== 'object') return [];
  const type = msg['type'];

  if (type === 'system' && msg['subtype'] === 'init') {
    return [{ kind: 'state', state: 'THINKING' }];
  }

  if (type === 'assistant') {
    const message = msg['message'] as { content?: unknown[] } | undefined;
    const out: RunEvent[] = [];
    if (!Array.isArray(message?.content)) return [];
    for (const block of message.content) {
      if (!block || typeof block !== 'object') continue;
      const b = block as { type?: string; text?: string; name?: string; input?: Record<string, unknown> };
      if (b.type === 'text' && typeof b.text === 'string' && b.text.trim()) {
        out.push({ kind: 'text', text: b.text.trim() });
      }
      if (b.type === 'tool_use') {
        const detail = typeof b.input?.['file_path'] === 'string' ? (b.input['file_path'] as string)
          : typeof b.input?.['pattern'] === 'string' ? (b.input['pattern'] as string)
          : typeof b.input?.['command'] === 'string' ? (b.input['command'] as string) : undefined;
        out.push({ kind: 'tool', tool: b.name ?? 'tool', detail });
        out.push({ kind: 'state', state: b.name === 'Grep' || b.name === 'Glob' ? 'ANALYZING' : 'WORKING' });
      }
    }
    return out;
  }

  if (type === 'rate_limit_event') {
    const info = msg['rate_limit_info'] as LimitInfo | undefined;
    return info?.unifiedWindows ? [{ kind: 'limit', info }] : [];
  }

  if (type === 'result') {
    const isError = msg['is_error'] === true || msg['subtype'] !== 'success';
    return [
      {
        kind: 'result',
        ok: !isError,
        text: typeof msg['result'] === 'string' ? (msg['result'] as string) : '',
        costUsd: typeof msg['total_cost_usd'] === 'number' ? (msg['total_cost_usd'] as number) : undefined,
        turns: typeof msg['num_turns'] === 'number' ? (msg['num_turns'] as number) : undefined,
      },
      { kind: 'state', state: isError ? 'ERROR' : 'SUCCESS' },
    ];
  }

  return [];
}
