import { createHash } from 'node:crypto';

/** Where answers are kept: one item per key. JsonCollection is one, SharedStore another. */
export interface Store<T> {
  get(key: string): Promise<T | undefined>;
  set(item: T): Promise<T>;
}

/** The part of Vercel's Runtime Cache that is used here. */
interface RuntimeCache {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown, options?: { ttl?: number; name?: string }): Promise<void>;
}

/**
 * Vercel's Runtime Cache, or undefined anywhere else (a test, `npm run api`).
 *
 * Vercel hands it to a running function through the request context, the same way its own
 * package finds it (getCache in @vercel/functions). Read here directly: that package brings
 * 24 others along for these few lines.
 * Docs: https://vercel.com/docs/runtime-cache
 */
function runtimeCache(): RuntimeCache | undefined {
  type Context = { get?: () => { cache?: RuntimeCache } | undefined };
  const context = (globalThis as Record<symbol, unknown>)[
    Symbol.for('@vercel/request-context')
  ] as Context | undefined;
  return context?.get?.()?.cache;
}

/** Is Vercel's Runtime Cache there for this request? */
export function hasRuntimeCache(): boolean {
  return runtimeCache() !== undefined;
}

/** Most items kept in memory when there is no Runtime Cache. */
const MEMORY_LIMIT = 2000;

/**
 * A store in Vercel's Runtime Cache: shared by every instance of the function and kept when
 * a new version is deployed. So an answer of OMDb or DeepL is fetched once, not once per
 * instance and again after every deploy.
 *
 * The cache may drop an item at any time and can fail; both simply count as "not there", and
 * the caller fetches the answer again. Without a Runtime Cache the items live in memory.
 */
export class SharedStore<T> implements Store<T> {
  private readonly keyOf: (item: T) => string;
  private readonly namespace: string;
  private readonly ttlSeconds: number;
  private readonly memory = new Map<string, T>();
  private warned = false;

  /**
   * @param namespace keeps the items of one store apart from those of another
   * @param ttlSeconds how long the cache keeps an item at most
   */
  constructor(keyOf: (item: T) => string, namespace: string, ttlSeconds: number) {
    this.keyOf = keyOf;
    this.namespace = namespace;
    this.ttlSeconds = ttlSeconds;
  }

  async get(key: string): Promise<T | undefined> {
    const cache = runtimeCache();
    if (!cache) return this.memory.get(key);
    try {
      return ((await cache.get(this.id(key))) as T | null) ?? undefined;
    } catch (err) {
      this.warn(err);
      return undefined;
    }
  }

  async set(item: T): Promise<T> {
    const key = this.keyOf(item);
    const cache = runtimeCache();
    if (!cache) {
      if (this.memory.size >= MEMORY_LIMIT && !this.memory.has(key)) {
        const oldest = this.memory.keys().next().value;
        if (oldest !== undefined) this.memory.delete(oldest);
      }
      this.memory.set(key, item);
      return item;
    }
    try {
      await cache.set(this.id(key), item, { ttl: this.ttlSeconds, name: this.namespace });
    } catch (err) {
      this.warn(err);
    }
    return item;
  }

  /** A fixed-length name without odd characters: keys here are query strings and hashes. */
  private id(key: string): string {
    return `${this.namespace}:${createHash('sha256').update(key).digest('hex')}`;
  }

  /** Once per instance: a cache that keeps failing should not fill the log. */
  private warn(err: unknown): void {
    if (this.warned) return;
    this.warned = true;
    console.warn(`Runtime Cache failed (${this.namespace}): ${(err as Error).message}`);
  }
}
