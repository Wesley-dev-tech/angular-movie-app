import { Signal, computed, effect, resource, signal, untracked } from '@angular/core';

export interface SyncQueueOptions<M, R> {
  /** Sends one change to the server. */
  send: (mutation: M) => Promise<R>;
  /** The server accepted `mutation`. `rest` are the changes still waiting. */
  onDone: (mutation: M, result: R, rest: readonly M[]) => void;
  /** The server refused `mutation` (or could not be reached). */
  onError: (mutation: M, error: unknown) => void;
}

export interface SyncQueue<M> {
  push(mutation: M): void;
  /** True while changes are waiting or being sent. */
  readonly pending: Signal<boolean>;
}

/**
 * Sends changes to the server one by one, in order, using only signals:
 *
 * - `queue` (signal) holds the changes that still have to go out
 * - `sync` (resource) always works on the head of the queue; its params are
 *   `queue()[0]`, so adding to the tail does not disturb the request in flight
 * - an effect handles each result, then drops the head so the next one starts
 *
 * Must be called in an injection context (a field initializer of a service).
 */
export function syncQueue<M, R>(options: SyncQueueOptions<M, R>): SyncQueue<M> {
  const queue = signal<readonly M[]>([]);

  const sync = resource({
    params: () => queue()[0],
    // No abort signal on purpose: once a change is sent it must finish.
    loader: ({ params }) => options.send(params),
  });

  effect(() => {
    const status = sync.status();
    if (status !== 'resolved' && status !== 'error') return;

    untracked(() => {
      const [done, ...rest] = queue();
      if (done === undefined) return;
      if (status === 'resolved') options.onDone(done, sync.value() as R, rest);
      else options.onError(done, sync.error());
      queue.set(rest);
    });
  });

  return {
    push: (mutation) => queue.update((q) => [...q, mutation]),
    pending: computed(() => queue().length > 0),
  };
}
