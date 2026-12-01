import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../brand/icon';
import { FavoritesStore } from '../favorites/favorites.store';
import { RatingsStore } from '../ratings/ratings.store';
import { StarRating } from '../ratings/star-rating';
import { MovieCard } from '../search/movie-card';

type Tab = 'favorites' | 'ratings';
type RatingSort = 'stars' | 'recent';

/**
 * "Favorieten" (the saved titles) or "Scores" (your own stars): two routes, one component.
 * The route data picks the list through the `tab` input.
 */
@Component({
  selector: 'app-my-list-page',
  imports: [RouterLink, MovieCard, StarRating, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './my-list-page.html',
  styleUrl: './my-list-page.css',
})
export class MyListPage {
  protected readonly favorites = inject(FavoritesStore);
  protected readonly ratings = inject(RatingsStore);

  /** Which list to show; set from the route data (`favorieten` or `scores`). */
  readonly tab = input<Tab>('favorites');
  protected readonly ratingSort = signal<RatingSort>('stars');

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
}
