import { PosterCheck } from './poster-check';

const title = (n: number, poster: string | null = `https://img.test/${n}.jpg`) => ({
  imdbId: `t${n}`,
  poster,
});

/** A fake network: addresses with "dead" in them answer like a dead poster does. */
function network(calls: string[] = []) {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push(`${init?.method} ${url}`);
    if (url.includes('dead-404')) return { ok: false, status: 404 } as Response;
    if (url.includes('dead')) throw new TypeError('Failed to fetch');
    return { ok: true, status: 200 } as Response;
  }) as typeof fetch;
}

describe('PosterCheck', () => {
  it('finds the titles whose poster is gone, with HEAD requests only', async () => {
    const calls: string[] = [];
    const check = new PosterCheck(network(calls));
    const gone = await check.missing([
      title(1),
      title(2, 'https://img.test/dead.jpg'),
      title(3, 'https://img.test/dead-404.jpg'),
      title(4, null),
      title(5),
    ]);
    expect([...gone].sort()).toEqual(['t2', 't3', 't4']);
    expect(calls.every((call) => call.startsWith('HEAD '))).toBe(true);
  });

  it('asks for a poster only once', async () => {
    const calls: string[] = [];
    const check = new PosterCheck(network(calls));
    await check.missing([title(1), title(2, 'https://img.test/dead.jpg')]);
    await check.missing([title(1), title(2, 'https://img.test/dead.jpg'), title(3)]);
    expect(calls.length).toBe(3);
  });

  it('calls nothing missing as long as no poster at all could be reached', async () => {
    const offline = (async () => {
      throw new TypeError('Failed to fetch');
    }) as typeof fetch;
    const gone = await new PosterCheck(offline).missing([title(1), title(2), title(3)]);
    expect(gone.size).toBe(0);
  });

  it('trusts a batch of only dead posters once the check is known to work', async () => {
    const check = new PosterCheck(network());
    await check.missing([title(1)]);
    const dead = [title(2, 'https://img.test/dead-a.jpg'), title(3, 'https://img.test/dead-b.jpg')];
    expect((await check.missing(dead)).size).toBe(2);
  });

  it('stops when the search is called off', async () => {
    const stop = new AbortController();
    const hanging = ((_: RequestInfo | URL, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('', 'AbortError')));
      })) as typeof fetch;
    const pending = new PosterCheck(hanging).missing([title(1), title(2)], stop.signal);
    stop.abort();
    let rejected = false;
    await pending.catch(() => (rejected = true));
    expect(rejected).toBe(true);
  });
});
