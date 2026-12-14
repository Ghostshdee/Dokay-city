const B = 'http://127.0.0.1:' + (process.env.DOKAY_PORT ?? 4319);
const id = process.argv[2];
const stream = await fetch(`${B}/api/tasks/${id}/apply`, { method: 'POST', headers: { 'X-Dokay-City': '1' } });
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
    if (e.kind === 'tool') console.log('   ', e.tool, (e.detail ?? '').slice(0, 70));
    if (e.kind === 'error') console.log('    АЛДАА:', e.message.slice(0, 200));
  }
}
const d = await (await fetch(`${B}/api/tasks/${id}`)).json();
console.log(`\n${d.task.status} · $${(d.task.cost_usd ?? 0).toFixed(4)}`);
console.log('─'.repeat(60));
console.log((d.task.output ?? '(хариу алга)').slice(0, 1200));
