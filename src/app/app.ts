import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Logo } from './brand/logo';
import { FavoritesStore } from './favorites/favorites.store';
import { RatingsStore } from './ratings/ratings.store';
import { SearchStore } from './search/search.store';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Logo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private readonly search = inject(SearchStore);
  protected readonly favorites = inject(FavoritesStore);
  protected readonly ratings = inject(RatingsStore);

  /**
   * "Ontdekken" and the logo: the search state lives in a root store, so linking to "/"
   * alone changed nothing when you were already there. Reset it and go to the top.
   */
  protected goHome(): void {
    this.search.reset();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
