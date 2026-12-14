const B = 'http://127.0.0.1:' + (process.env.DOKAY_PORT ?? 4319);

const args = process.argv.slice(2);
const from = args[0] === '--from' ? Number(args[1]) : null;
const [agentId, title] = from ? args.slice(2) : args;

const res = await fetch(from ? `${B}/api/tasks/${from}/relay` : `${B}/api/tasks`, {
  method: 'POST',
  headers: { 'X-Dokay-City': '1', 'Content-Type': 'application/json' },
  body: JSON.stringify({ title, agentId }),
});
const body = await res.json();
if (!res.ok) { console.error('АЛДАА:', body.error ?? res.status); process.exit(1); }
const { task } = body;
if (from) console.log(`өртөө: #${from} →`);
console.log(`#${task.id} → ${task.agent_id} · ${task.department.toUpperCase()}`);

const stream = await fetch(`${B}/api/tasks/${task.id}/run`, { method: 'POST', headers: { 'X-Dokay-City': '1' } });
if (!stream.ok) { console.error((await stream.json()).error); process.exit(1); }
const dec = new TextDecoder();
let buf = '';
for await (const chunk of stream.body) {
  buf += dec.decode(chunk, { stream: true });
  const parts = buf.split('\n\n');
  buf = parts.pop();
  for (const p of parts) {
    if (!p.startsWith('data: ')) continue;
    const e = JSON.parse(p.slice(6));
    if (e.kind === 'tool') console.log('   ', e.tool, (e.detail ?? '').slice(0, 64));
    if (e.kind === 'error') console.log('    АЛДАА:', e.message.slice(0, 120));
    if (e.kind === 'approval') console.log('    ЗӨВШӨӨРӨЛ ХҮЛЭЭЖ БАЙНА —', e.plan.changes.length, 'файл');
    if (e.kind === 'audit') console.log(`    МАНААЧ #${e.auditTask} (${e.stage}): ${e.verdict}${e.reason ? ' — ' + e.reason : ''}`);
  }
}

const d = await (await fetch(`${B}/api/tasks/${task.id}`)).json();
const sec = d.summary.durationMs == null ? '—' : (d.summary.durationMs / 1000).toFixed(1);
console.log(`\n${d.task.status} · ${sec} сек · $${(d.task.cost_usd ?? 0).toFixed(4)} · ${JSON.stringify(d.summary.tools)}`);
console.log('─'.repeat(70));
console.log(d.task.output ?? '(хариу алга)');
