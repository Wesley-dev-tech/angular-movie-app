import { TestBed } from '@angular/core/testing';
import { SyncQueue, syncQueue } from './sync-queue';

/** Lets effects and resource loaders run until the queue is empty. */
async function drain(queue: SyncQueue<unknown>): Promise<void> {
  for (let i = 0; i < 50 && queue.pending(); i++) {
    TestBed.tick();
    await new Promise((resolve) => setTimeout(resolve));
  }
  TestBed.tick();
}

describe('syncQueue', () => {
  it('sends changes one by one, in order', async () => {
    const sent: number[] = [];
    const done: number[] = [];
    let inFlight = 0;
    let maxInFlight = 0;

    const queue = TestBed.runInInjectionContext(() =>
      syncQueue<number, number>({
        send: async (m) => {
          inFlight++;
          maxInFlight = Math.max(maxInFlight, inFlight);
          sent.push(m);
          await new Promise((resolve) => setTimeout(resolve));
          inFlight--;
          return m * 10;
        },
        onDone: (_m, result) => done.push(result),
        onError: () => {},
      }),
    );

    queue.push(1);
    queue.push(2);
    queue.push(3);
    expect(queue.pending()).toBe(true);

    await drain(queue);

    expect(sent).toEqual([1, 2, 3]);
    expect(done).toEqual([10, 20, 30]);
    expect(maxInFlight).toBe(1);
    expect(queue.pending()).toBe(false);
  });

  it('reports a failed change and carries on with the next one', async () => {
    const errors: number[] = [];
    const done: number[] = [];

    const queue = TestBed.runInInjectionContext(() =>
      syncQueue<number, number>({
        send: async (m) => {
          if (m === 2) throw new Error('nope');
          return m;
        },
        onDone: (m) => done.push(m),
        onError: (m) => errors.push(m),
      }),
    );

    queue.push(1);
    queue.push(2);
    queue.push(3);
    await drain(queue);

    expect(done).toEqual([1, 3]);
    expect(errors).toEqual([2]);
  });
});
