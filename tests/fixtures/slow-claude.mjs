/* Удаан «claude» — эхний мөрөө гаргаад амьд үлдэнэ. Цуцлалтыг турших зориулалттай. */
process.stdout.write(JSON.stringify({ type: 'system', subtype: 'init' }) + '\n');
setTimeout(() => {
  process.stdout.write(JSON.stringify({ type: 'result', subtype: 'success', result: 'хожуу' }) + '\n');
}, 30000);
