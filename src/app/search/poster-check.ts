/*
 * Which posters really exist?
 *
 * OMDb gives every title a poster address, but many of those addresses are dead: for some
 * searches half of them. A card whose poster does not load hides itself, so without this
 * check the results would shrink while you look at them and "Pagina 1 van 3" would become
 * "van 2" a page later.
 *
 * So the posters of a search are asked for once, up front, with a HEAD request: only the
 * answer "it is there" or "it is not", no picture is downloaded. Titles without a poster that
 * loads are left out before anything is shown.
 *
 * No Angular in this file.
 */

/** A poster check that takes longer than this (ms) is left undecided: the title stays. */
const TIMEOUT_MS = 4000;

interface WithPoster {
  imdbId: string;
  poster: string | null;
}

type Verdict = 'there' | 'gone' | 'unknown';

/** Remembers what was found for an address, so no poster is asked for twice in one visit. */
export class PosterCheck {
  private readonly known = new Map<string, Verdict>();
  /** True once a poster was reached: from then on "no answer" really means "gone". */
  private reached = false;

  constructor(private readonly fetchFn: typeof fetch = (...args) => fetch(...args)) {}

  /**
   * The ids of the titles whose poster cannot be loaded. Rejects only when `signal` aborts.
   *
   * As long as not a single poster could be reached, the check itself is what fails (no
   * network, a blocker): then nothing is called missing, because nothing is known.
   */
  async missing(titles: readonly WithPoster[], signal?: AbortSignal): Promise<Set<string>> {
    const verdicts = await Promise.all(titles.map((title) => this.verdict(title.poster, signal)));
    if (signal?.aborted) throw signal.reason;
    this.reached ||= verdicts.some((verdict) => verdict === 'there');
    const gone = new Set<string>();
    if (!this.reached) return gone;
    titles.forEach((title, i) => {
      if (verdicts[i] === 'gone') gone.add(title.imdbId);
    });
    return gone;
  }

  private async verdict(url: string | null, signal?: AbortSignal): Promise<Verdict> {
    if (!url) return 'gone';
    const before = this.known.get(url);
    if (before) return before;
    const verdict = await this.ask(url, signal);
    // "unknown" is not remembered: the next search may ask again.
    if (verdict !== 'unknown' && !signal?.aborted) this.known.set(url, verdict);
    return verdict;
  }

  private async ask(url: string, signal?: AbortSignal): Promise<Verdict> {
    // One controller for both reasons to stop: too slow, or the search was called off.
    const stop = new AbortController();
    const callOff = () => stop.abort();
    const timer = setTimeout(callOff, TIMEOUT_MS);
    signal?.addEventListener('abort', callOff, { once: true });
    if (signal?.aborted) callOff();
    try {
      const res = await this.fetchFn(url, { method: 'HEAD', signal: stop.signal });
      return res.ok ? 'there' : 'gone';
    } catch {
      // Too slow or called off: undecided. Anything else is how a dead address answers a
      // page on another site (the browser hides its "not found"), so the poster is gone.
      return stop.signal.aborted ? 'unknown' : 'gone';
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', callOff);
    }
  }
}
