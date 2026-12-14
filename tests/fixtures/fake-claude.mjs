/* Туршилтын хиймэл claude — жинхэнэ токен зарцуулахгүйгээр stream-json гаргана.

   Эхний аргумент нь «-»-ээр эхлээгүй бол түүнийг үр дүнгийн текст болгоно.
   Ингэснээр ангилагчийн хариуг («release-manager» гэх мэт) тестээс өгч болно.
   Нэмэлт аргументгүй бол өмнөх шигээ «бэлэн» гэж хариулна. */
const arg = process.argv[2];
const result = arg && !arg.startsWith('-') ? arg : 'бэлэн';

const lines = [
  { type: 'system', subtype: 'init' },
  { type: 'assistant', message: { content: [{ type: 'text', text: 'ok' }] } },
  { type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Grep', input: { pattern: 'test' } }] } },
  { type: 'result', subtype: 'success', result, num_turns: 1, total_cost_usd: 0 },
];
for (const l of lines) process.stdout.write(JSON.stringify(l) + '\n');
