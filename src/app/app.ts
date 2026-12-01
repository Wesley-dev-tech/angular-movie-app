import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Icon } from './brand/icon';
import { BackToTop } from './brand/back-to-top';
import { Logo } from './brand/logo';
import { FavoritesStore } from './favorites/favorites.store';
import { SearchStore } from './search/search.store';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Logo, Icon, BackToTop],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private readonly search = inject(SearchStore);
  protected readonly favorites = inject(FavoritesStore);
  /** For the copyright line in the footer. */
  protected readonly year = new Date().getFullYear();

  /**
   * "Home" and the logo: the search state lives in a root store, so linking to "/"
   * alone changed nothing when you were already there. Reset it and go to the top.
   */
  protected goHome(): void {
    this.search.reset();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
