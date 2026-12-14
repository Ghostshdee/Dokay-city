const B = 'http://127.0.0.1:' + (process.env.DOKAY_PORT ?? 4319);
const id = process.argv[2];
const res = await fetch(`${B}/api/tasks/${id}/audit`, { method: 'POST', headers: { 'X-Dokay-City': '1' } });
if (!res.ok) { console.error('АЛДАА:', (await res.json()).error ?? res.status); process.exit(1); }
const dec = new TextDecoder();
let buf = '';
for await (const chunk of res.body) {
  buf += dec.decode(chunk, { stream: true });
  const parts = buf.split('\n\n');
  buf = parts.pop();
  for (const p of parts) {
    if (!p.startsWith('data: ')) continue;
    const e = JSON.parse(p.slice(6));
    if (e.kind === 'audit') console.log(`    МАНААЧ #${e.auditTask} (${e.stage}): ${e.verdict}${e.reason ? ' — ' + e.reason : ''}`);
    if (e.kind === 'tool') console.log('   ', e.tool, (e.detail ?? '').slice(0, 70));
    if (e.kind === 'text' && e.text.startsWith('Манаач:')) console.log(e.text);
    if (e.kind === 'error') console.log('    АЛДАА:', e.message.slice(0, 200));
  }
}
const d = await (await fetch(`${B}/api/tasks/${id}`)).json();
console.log(`\n#${id}: ${d.task.status} · $${(d.task.cost_usd ?? 0).toFixed(4)}`);
