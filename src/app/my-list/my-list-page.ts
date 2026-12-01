import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Favorite } from '../api/movie.models';
import { FavoritesStore } from '../favorites/favorites.store';
import { RatingsStore } from '../ratings/ratings.store';
import { StarRating } from '../ratings/star-rating';
import { MovieCard } from '../search/movie-card';

type Tab = 'favorites' | 'ratings';
type WatchFilter = 'all' | 'todo' | 'seen';
type RatingSort = 'stars' | 'recent';

/**
 * "Favorieten" (with watched + note) or "Scores" (your own stars): two routes, one component.
 * The route data picks the list through the `tab` input.
 */
@Component({
  selector: 'app-my-list-page',
  imports: [RouterLink, MovieCard, StarRating],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './my-list-page.html',
  styleUrl: './my-list-page.css',
})
export class MyListPage {
  protected readonly favorites = inject(FavoritesStore);
  protected readonly ratings = inject(RatingsStore);

  /** Which list to show; set from the route data (`favorieten` or `scores`). */
  readonly tab = input<Tab>('favorites');
  protected readonly watchFilter = signal<WatchFilter>('all');
  protected readonly ratingSort = signal<RatingSort>('stars');

  protected readonly watchFilters: { value: WatchFilter; label: string }[] = [
    { value: 'all', label: 'Alles' },
    { value: 'todo', label: 'Nog te zien' },
    { value: 'seen', label: 'Gezien' },
  ];

  protected readonly seenCount = computed(
    () => this.favorites.items().filter((f) => f.watched).length,
  );

  protected readonly shownFavorites = computed(() => {
    const filter = this.watchFilter();
    const items = this.favorites.items();
    if (filter === 'todo') return items.filter((f) => !f.watched);
    if (filter === 'seen') return items.filter((f) => f.watched);
    return items;
  });

  protected readonly shownRatings = computed(() => {
    const items = [...this.ratings.items()];
    return this.ratingSort() === 'stars'
      ? items.sort((a, b) => b.stars - a.stars || a.title.localeCompare(b.title))
      : items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  });

  protected readonly averageStars = computed(() => {
    const items = this.ratings.items();
    if (items.length === 0) return null;
    const avg = items.reduce((sum, r) => sum + r.stars, 0) / items.length;
    return avg.toLocaleString('nl-BE', { maximumFractionDigits: 1 });
  });

  protected toggleWatched(fav: Favorite): void {
    this.favorites.update(fav.imdbId, { watched: !fav.watched });
  }

  /** Saves the note when the field loses focus, only if it changed. */
  protected saveNote(fav: Favorite, value: string): void {
    const note = value.trim();
    if (note !== fav.note) this.favorites.update(fav.imdbId, { note });
  }
}
