import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import {
  CHECK_EVERY_MS,
  UpdatePolicy,
  newerOnServer,
  runningMain,
  serverMain,
} from './update-policy';

/** Remembers, for one tab, which server version a reload was already done for. */
const TRIED_KEY = 'filmkompas-update-tried';

/**
 * Keeps the installed app (home screen, offline) on the newest version: looks for updates
 * and lets a newer version take over at a moment that interrupts nothing. The rules are in
 * update-policy.ts. Two signals, whichever comes first: the app's own compare with the
 * server's ngsw.json, and the service worker's "a new version is ready". Does nothing where
 * the service worker is off (ng serve, unit tests, old browsers).
 */
@Injectable({ providedIn: 'root' })
export class AppUpdates {
  /** Optional: absent where no service worker is provided (unit tests). */
  private readonly sw = inject(SwUpdate, { optional: true });
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private policy = new UpdatePolicy(Date.now());
  /** The server's newest main bundle, as last read from its ngsw.json. */
  private server: string | null = null;

  start(): void {
    const sw = this.sw;
    if (!sw?.isEnabled) return;
    const policy = (this.policy = new UpdatePolicy(Date.now()));
    const visible = () => this.doc.visibilityState === 'visible';
    const check = () => {
      // Both ask for ngsw.json only (no OMDb request); a failure (offline) is tried later.
      sw.checkForUpdate().catch(() => undefined);
      void this.compareWithServer();
    };

    const updates = sw.versionUpdates.subscribe((event) => {
      if (event.type === 'VERSION_READY') this.found();
    });
    // The cached app can no longer run (its files are gone on the server): start afresh.
    const broken = sw.unrecoverable.subscribe(() => this.reload());

    // A waiting version takes over at the next link tapped inside the app: that page opens
    // as a whole in the new version instead of in the old one. (Back and forward have moved
    // the history already: that entry is replaced, not added again.)
    const links = this.router.events.subscribe((event) => {
      if (!(event instanceof NavigationStart) || !policy.takeOver()) return;
      this.reload(event.url, event.navigationTrigger === 'popstate');
    });

    // Back on screen (an iPhone wakes the home-screen app instead of starting it).
    const onVisible = () => {
      if (!visible()) return;
      if (policy.takeOver()) return this.reload();
      if (policy.resumed(Date.now())) check();
    };
    this.doc.addEventListener('visibilitychange', onVisible);
    // A page restored from the browser's back-forward cache is "woken" in the same way.
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) onVisible();
    };
    this.doc.defaultView?.addEventListener('pageshow', onShow);

    const timer = setInterval(() => {
      if (policy.tick(Date.now(), visible())) check();
    }, CHECK_EVERY_MS / 15);

    if (policy.started(Date.now())) check();

    this.destroyRef.onDestroy(() => {
      updates.unsubscribe();
      broken.unsubscribe();
      links.unsubscribe();
      this.doc.removeEventListener('visibilitychange', onVisible);
      this.doc.defaultView?.removeEventListener('pageshow', onShow);
      clearInterval(timer);
    });
  }

  /** Reads the server's ngsw.json and compares its main bundle with the running one. */
  private async compareWithServer(): Promise<void> {
    try {
      const res = await fetch('/ngsw.json', { cache: 'no-store' });
      if (!res.ok) return;
      this.server = serverMain(await res.json());
      if (newerOnServer(this.server, runningMain(this.doc.scripts), this.tried())) this.found();
    } catch {
      // Offline or the request was cut: the next check tries again.
    }
  }

  /** A newer version exists: take it over now, or as soon as it interrupts nothing. */
  private found(): void {
    const visible = this.doc.visibilityState === 'visible';
    if (!this.policy.ready(Date.now(), visible)) return;
    if (this.server) this.remember(this.server);
    this.reload();
  }

  private tried(): string | null {
    try {
      return sessionStorage.getItem(TRIED_KEY);
    } catch {
      return null;
    }
  }

  private remember(server: string): void {
    try {
      sessionStorage.setItem(TRIED_KEY, server);
    } catch {
      // No storage (private mode): the guard against reloading twice is simply off.
    }
  }

  /**
   * A full page load. The page itself comes from the network first (ngsw-config.json,
   * "freshness"), so it is always the newest version when online.
   */
  private reload(url?: string, replace = false): void {
    const location = this.doc.location;
    if (!url) location.reload();
    else if (replace) location.replace(url);
    else location.assign(url);
  }
}
