/* Сервертэй ярих ганц газар. Төлөв өөрчлөх хүсэлт бүрд тусгай толгой явна —
   үүнгүй бол сервер татгалзана (өөр вэб хуудас хотод тушаал өгөхөөс хамгаална). */

const HEADER = { 'X-Dokay-City': '1' };
const OFFLINE = 'Серверт холбогдож чадсангүй. Хот асаалттай эсэхийг шалгана уу.';

async function json<T>(request: Promise<Response>): Promise<T> {
  const res = await request.catch((e: unknown) => {
    if (e instanceof Error && e.name === 'AbortError') throw e;
    throw new Error(OFFLINE);
  });
  const body = await res.json().catch(() => null) as (T & { error?: string }) | null;
  if (!res.ok || body === null) {
    /* Сервер унтарсан үед завсрын прокси 5xx, хоосон хариу өгдөг */
    throw new Error(body?.error ?? (res.status >= 500 ? OFFLINE : `Алдаа гарлаа (${res.status}).`));
  }
  return body;
}

export const get = <T>(path: string, signal?: AbortSignal) => json<T>(fetch(`/api/${path}`, { signal }));

export const post = <T>(path: string, body: object = {}) => json<T>(fetch(`/api/${path}`, {
  method: 'POST',
  headers: { ...HEADER, 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
}));

/** `data: …` мөрүүдтэй урсгалыг (SSE) хэсэг хэсгээр нь уншина */
export async function readStream(stream: ReadableStream<Uint8Array>, receive: (data: string) => void) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const events = buffer.split(/\r?\n\r?\n/);
      buffer = done ? '' : events.pop()!;
      for (const event of events) {
        const lines = event.split(/\r?\n/).filter((l) => l.startsWith('data:'));
        if (lines.length) receive(lines.map((l) => l.replace(/^data: ?/, '')).join('\n'));
      }
      if (done) break;
    }
  } finally { reader.releaseLock(); }
}

/** Ажил эхлүүлж, явцыг нь мөр мөрөөр авна. `done` ирэлгүй тасарвал алдаа. */
export async function postStream<T extends { kind: string }>(path: string, receive: (event: T) => void) {
  const res = await fetch(`/api/${path}`, { method: 'POST', headers: HEADER });
  if (!res.ok || !res.body) {
    const body = await res.json().catch(() => null) as { error?: string } | null;
    throw new Error(body?.error ?? 'Ажлыг эхлүүлж чадсангүй.');
  }
  let ended = false;
  await readStream(res.body, (data) => {
    const event = JSON.parse(data) as T;
    receive(event);
    if (event.kind === 'done') ended = true;
  });
  if (!ended) throw new Error('Сервертэй холбоо тасарлаа.');
}
