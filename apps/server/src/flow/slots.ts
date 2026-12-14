export const MAX_PARALLEL = 4;

export class Semaphore {
  private free: number;
  private queue: (() => void)[] = [];

  constructor(limit = MAX_PARALLEL) {
    this.free = limit;
  }

  async acquire(signal?: AbortSignal): Promise<void> {
    signal?.throwIfAborted();
    if (this.free > 0) {
      this.free -= 1;
      return;
    }
    await new Promise<void>((resolve, reject) => {
      const grant = () => {
        signal?.removeEventListener('abort', cancel);
        resolve();
      };
      const cancel = () => {
        this.queue = this.queue.filter(fn => fn !== grant);
        reject(signal?.reason);
      };
      this.queue.push(grant);
      signal?.addEventListener('abort', cancel, { once: true });
    });
  }

  release(): void {
    const next = this.queue.shift();
    if (next) next();
    else this.free += 1;
  }

  get waiting(): number {
    return this.queue.length;
  }
}

export class Slots extends Semaphore {
  running = new Map<number, AbortController>();

  async use<T>(action: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    await this.acquire(signal);
    try {
      signal?.throwIfAborted();
      return await action();
    } finally { this.release(); }
  }

  async track<T>(id: number, action: (signal: AbortSignal) => Promise<T>, parent?: AbortSignal) {
    if (this.running.has(id)) throw new Error('Давхар эхлүүлэх боломжгүй');
    const ctrl = new AbortController();
    this.running.set(id, ctrl);
    const abort = () => ctrl.abort();
    parent?.addEventListener('abort', abort, { once: true });
    if (parent?.aborted) abort();
    try { return await action(ctrl.signal); }
    finally {
      parent?.removeEventListener('abort', abort);
      this.running.delete(id);
    }
  }
}
