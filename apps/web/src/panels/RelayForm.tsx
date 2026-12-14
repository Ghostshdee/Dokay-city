/* Өртөө: бэлэн хариуг дараагийн агентад дамжуулна. Хүлээн авагч үүнийг мэдээ гэж үзнэ, тушаал биш. */
import { useState, type FormEvent } from 'react';
import { AgentSelect } from '../agents/AgentSelect.js';
import type { Task } from '../api/types.js';
import { useRun } from '../state/useRun.js';

export function RelayForm({ task }: { task: Task }) {
  const { relay } = useRun();
  const [agentId, setAgentId] = useState('');
  const [title, setTitle] = useState('');
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (title.trim()) await relay(task.id, title.trim(), agentId);
  };
  return (
    <details className="relay-form">
      <summary>Өртөөгөөр дамжуулах</summary>
      <p>Энэ хариуг өөр агентад мэдээ болгон өгч, үргэлжлүүлж хийлгэнэ.</p>
      <form onSubmit={send}>
        <AgentSelect value={agentId} onChange={setAgentId} label="Хүлээн авах агент" except={task.agent_id} />
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Жишээ: Үүнийг заавар болгож бич" aria-label="Дараагийн зарлиг" maxLength={8000} />
        <button className="btn" disabled={!title.trim()}>Илгээх</button>
      </form>
    </details>
  );
}
