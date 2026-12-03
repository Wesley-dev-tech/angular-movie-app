import { mapLimited } from './limit.ts';

/*
 * Which posters really exist?
 *
 * OMDb gives every title a poster address, but many of those addresses are dead: for some
 * searches more than half. A card whose poster does not load hides itself in the app, so
 * such titles must be left out before a search is cut into pages; otherwise pages have
 * empty places and "Pagina 1 van 3" becomes "van 2" a page later.
 *
 * So every poster is asked for with a HEAD request: only the answer "it is there" or "it is
 * not", no picture is downloaded. The server does this, once per search, instead of every
 * phone doing it again for every search (a few hundred requests each time).
 */

/** A poster check that takes longer than this (ms) is left undecided: the title stays. */
const TIMEOUT_MS = 4000;
/** Posters asked for side by side. */
const SIDE_BY_SIDE = 200;
/** Verdicts remembered per instance of the server. */
const REMEMBER = 20_000;

interface WithPoster {
  imdbId: string;
  poster: string | null;
}

type Verdict = 'there' | 'gone' | 'unknown';

export interface PosterCheckOptions {
  fetchFn?: typeof fetch;
  timeoutMs?: number;
  sideBySide?: number;
}

export class PosterCheck {
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;
  private readonly sideBySide: number;
  /** What was found for an address: true = there, false = gone. */
  private readonly known = new Map<string, boolean>();
  /** True once a poster was reached: only then is "gone" believed (see missing). */
  private reached = false;

  constructor(options: PosterCheckOptions = {}) {
    this.fetchFn = options.fetchFn ?? fetch;
    this.timeoutMs = options.timeoutMs ?? TIMEOUT_MS;
    this.sideBySide = options.sideBySide ?? SIDE_BY_SIDE;
  }

  /**
   * The ids of the titles that have no poster that loads. Rejects only when `signal` aborts.
   *
   * As long as not a single poster could be reached, it is the check itself that fails (the
   * image host refuses this server, say): then only titles without any address are called
   * missing, because about the rest nothing is known.
   */
  async missing(titles: readonly WithPoster[], signal?: AbortSignal): Promise<Set<string>> {
    const verdicts = await mapLimited(titles, this.sideBySide, (title) =>
      this.verdict(title.poster, signal),
    );
    signal?.throwIfAborted();
    this.reached ||= verdicts.some((verdict) => verdict === 'there');
    const gone = new Set<string>();
    titles.forEach((title, i) => {
      if (!title.poster || (this.reached && verdicts[i] === 'gone')) gone.add(title.imdbId);
    });
    return gone;
  }

  private async verdict(url: string | null, signal?: AbortSignal): Promise<Verdict> {
    if (!url) return 'gone';
    const before = this.known.get(url);
    if (before !== undefined) return before ? 'there' : 'gone';
    const verdict = await this.ask(url, signal);
    // "unknown" is not remembered: the next search asks again.
    if (verdict !== 'unknown') {
      if (this.known.size >= REMEMBER) this.known.clear();
      this.known.set(url, verdict === 'there');
    }
    return verdict;
  }

  private async ask(url: string, signal?: AbortSignal): Promise<Verdict> {
    const tooSlow = AbortSignal.timeout(this.timeoutMs);
    try {
      const res = await this.fetchFn(url, {
        method: 'HEAD',
        signal: signal ? AbortSignal.any([signal, tooSlow]) : tooSlow,
      });
      if (res.ok) return 'there';
      // Only "not there" counts as gone. Anything else (too busy, refused) says nothing
      // about the poster, so the title stays.
      return res.status === 404 || res.status === 410 ? 'gone' : 'unknown';
    } catch {
      return 'unknown';
    }
  }
}
