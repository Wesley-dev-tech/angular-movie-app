import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  viewChild,
} from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Icon } from './brand/icon';
import { BackToTop } from './brand/back-to-top';
import { Logo } from './brand/logo';
import { attachNavGlass } from './brand/nav-glass';
import { installTouchHighlight } from './brand/touch-highlight';
import { SearchStore } from './search/search.store';
import { AppUpdates } from './api/app-updates';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Logo, Icon, BackToTop],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private readonly search = inject(SearchStore);
  private readonly nav = viewChild.required<ElementRef<HTMLElement>>('nav');
  /** For the copyright line in the footer. */
  protected readonly year = new Date().getFullYear();

  constructor() {
    const destroyRef = inject(DestroyRef);
    // The installed app (home screen) picks up new versions by itself (api/app-updates.ts).
    inject(AppUpdates).start();
    // Touch screens: a finger gets the same highlights as a mouse (brand/touch-highlight.ts)...
    destroyRef.onDestroy(installTouchHighlight(document));
    // ...and slides the liquid glass of the header menu from button to button.
    afterNextRender(() => {
      destroyRef.onDestroy(attachNavGlass(this.nav().nativeElement));
    });
  }

  /**
   * "Home" and the logo: the search state lives in a root store, so linking to "/"
   * alone changed nothing when you were already there. Reset it and go to the top.
   */
  protected goHome(): void {
    this.search.reset();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
