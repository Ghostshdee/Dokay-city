import { afterEach, expect, it, vi } from 'vitest';
import { get, post, postStream, readStream } from '../apps/web/src/api/client.js';

const reply = (body: string, status = 200) => vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(body, { status }));
afterEach(() => { vi.restoreAllMocks(); });

it('кирилл үсэг, мөрийн төгсгөл дундуураа тасарсан ч сэргээнэ', async () => {
  const values: string[] = [];
  const text = ': ping\n\ndata: Монгол\r\ndata: хэл\r\n\r\ndata: төгсгөл';
  const stream = new ReadableStream<Uint8Array>({ start(c) {
    for (const byte of new TextEncoder().encode(text)) c.enqueue(Uint8Array.of(byte));
    c.close();
  } });
  await readStream(stream, (data) => values.push(data));
  expect(values).toEqual(['Монгол\nхэл', 'төгсгөл']);
});

it('ажил эхлүүлэх хүсэлт хотын толгойтой явна, явц бүрийг дамжуулна', async () => {
  const fetch = reply('data: {"kind":"text"}\n\ndata: {"kind":"done"}\n\n');
  const receive = vi.fn();
  await postStream('tasks/1/run', receive);
  expect(fetch).toHaveBeenCalledWith('/api/tasks/1/run', { method: 'POST', headers: { 'X-Dokay-City': '1' } });
  expect(receive.mock.calls).toEqual([[{ kind: 'text' }], [{ kind: 'done' }]]);
});

it('тасарсан урсгал, татгалзсан хүсэлтийг ойлгомжтой хэлнэ', async () => {
  reply('data: {"kind":"text"}\n\n');
  await expect(postStream('tasks/1/run', vi.fn())).rejects.toThrow('Сервертэй холбоо тасарлаа.');
  reply('', 403);
  await expect(postStream('tasks/1/run', vi.fn())).rejects.toThrow('Ажлыг эхлүүлж чадсангүй.');
  reply('{"error":"Өөр ажил хийж байна"}', 409);
  await expect(postStream('tasks/1/run', vi.fn())).rejects.toThrow('Өөр ажил хийж байна');
});

it('серверийн алдааны үгийг хэвээр, унтарсан серверийг зөвлөгөөтэй харуулна', async () => {
  reply('{"error":"Ийм даалгавар алга"}', 404);
  await expect(get('tasks/9')).rejects.toThrow('Ийм даалгавар алга');
  reply('', 502);
  await expect(post('tasks')).rejects.toThrow('Хот асаалттай эсэхийг шалгана уу');
  vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('fetch failed'));
  await expect(get('tasks')).rejects.toThrow('Хот асаалттай эсэхийг шалгана уу');
});
