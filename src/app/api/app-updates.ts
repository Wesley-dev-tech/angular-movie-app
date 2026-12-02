import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import { CHECK_EVERY_MS, UpdatePolicy } from './update-policy';

/**
 * Keeps the installed app (home screen, offline) on the newest version: looks for updates
 * and lets a ready version take over at a moment that interrupts nothing. The rules are in
 * update-policy.ts. Does nothing where the service worker is off (ng serve, old browsers).
 */
@Injectable({ providedIn: 'root' })
export class AppUpdates {
  /** Optional: absent where no service worker is provided (unit tests). */
  private readonly sw = inject(SwUpdate, { optional: true });
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  start(): void {
    const sw = this.sw;
    if (!sw?.isEnabled) return;
    const policy = new UpdatePolicy(Date.now());
    const visible = () => this.doc.visibilityState === 'visible';
    const check = () => {
      // Asks for ngsw.json only (no OMDb request); a failure (offline) is simply tried later.
      sw.checkForUpdate().catch(() => undefined);
    };

    const updates = sw.versionUpdates.subscribe((event) => {
      if (event.type === 'VERSION_READY' && policy.ready(Date.now(), visible())) this.reload();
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

  /** A full page load: the service worker hands out the newest version. */
  private reload(url?: string, replace = false): void {
    const location = this.doc.location;
    if (!url) location.reload();
    else if (replace) location.replace(url);
    else location.assign(url);
  }
}
