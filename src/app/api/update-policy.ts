/*
 * When does a new version of the app take over?
 *
 * The app works offline through Angular's service worker: it keeps the version you have and
 * only fetches a newer one in the background. On an iPhone the app on the home screen is
 * hardly ever started anew, it is woken up from the background, so it never looked for an
 * update and kept showing the old version until it was put on the home screen again.
 *
 * So the app now looks for a new version when it starts, every time it comes back to the
 * screen, and every 15 minutes while it is open. A version that is ready takes over at a
 * moment that interrupts nothing:
 *   - right away when it is found just after the app started or came back (you see the
 *     new version the moment you open it);
 *   - otherwise at the next tap on a link inside the app (that page opens in the new
 *     version), or when the app comes back to the screen, whichever comes first.
 * Never while you are reading, typing or scrolling.
 *
 * No Angular in this file: the clock comes in, a decision goes out.
 */

/** Found this soon after opening (ms): the new version takes over at once. */
export const FRESH_MS = 15_000;
/** Look again while the app stays open (ms). */
export const CHECK_EVERY_MS = 15 * 60_000;
/** Never look more often than this (ms): waking the app twice in a row asks once. */
export const MIN_GAP_MS = 30_000;

export class UpdatePolicy {
  /** When the app last started or came back to the screen. */
  private openedAt: number;
  /** When the app last looked for a new version (-Infinity: never). */
  private checkedAt = -Infinity;
  /** A new version is ready and waits for a good moment. */
  pending = false;

  constructor(now: number) {
    this.openedAt = now;
  }

  /** The app came back to the screen. True: look for a new version now. */
  resumed(now: number): boolean {
    this.openedAt = now;
    return this.mayCheck(now);
  }

  /** The timer ticked while the app is open. True: look for a new version now. */
  tick(now: number, visible: boolean): boolean {
    return visible && now - this.checkedAt >= CHECK_EVERY_MS && this.mayCheck(now);
  }

  /** The app starts: look right away. */
  started(now: number): boolean {
    return this.mayCheck(now);
  }

  /** A new version is ready. True: take it over now (reload); false: wait (see `pending`). */
  ready(now: number, visible: boolean): boolean {
    if (!visible || now - this.openedAt <= FRESH_MS) return true;
    this.pending = true;
    return false;
  }

  /** A good moment (a link tapped, the app back on screen): take the waiting version now? */
  takeOver(): boolean {
    return this.pending;
  }

  private mayCheck(now: number): boolean {
    if (now - this.checkedAt < MIN_GAP_MS) return false;
    this.checkedAt = now;
    return true;
  }
}

/*
 * The service worker's own update can be slow on an iPhone (the app is put to sleep before it
 * is done). So the app also compares versions itself: the server's ngsw.json names the main
 * bundle of the newest version (main-<hash>.js), the page knows which one it runs. Different
 * means a newer version is online; a reload then fetches it, because the page itself always
 * comes from the network first (navigationRequestStrategy "freshness" in ngsw-config.json).
 */

/** The main bundle in the server's ngsw.json ("main-ABC123.js"), or null. */
export function serverMain(manifest: unknown): string | null {
  const table = (manifest as { hashTable?: Record<string, string> } | null)?.hashTable;
  if (!table) return null;
  const path = Object.keys(table).find((key) => /^\/main-[\w-]+\.js$/.test(key));
  return path ? path.slice(1) : null;
}

/** The main bundle this page runs ("main-ABC123.js"), or null. */
export function runningMain(scripts: ArrayLike<{ src: string }>): string | null {
  for (const script of Array.from(scripts)) {
    const name = script.src.split('/').pop()?.split('?')[0] ?? '';
    if (/^main-[\w-]+\.js$/.test(name)) return name;
  }
  return null;
}

/**
 * Is the server's version newer than the running one? Never twice for the same server
 * version: if a reload for it did not bring it (the server was still busy publishing), the
 * app waits for the next version instead of reloading again and again.
 */
export function newerOnServer(
  server: string | null,
  running: string | null,
  triedBefore: string | null,
): boolean {
  return !!server && !!running && server !== running && server !== triedBefore;
}
