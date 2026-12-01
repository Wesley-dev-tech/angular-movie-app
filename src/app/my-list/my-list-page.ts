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
  /** 0 = all scores, 1..5 = only the titles you gave that many stars. */
  protected readonly starFilter = signal(0);
  protected readonly starOptions = [5, 4, 3, 2, 1] as const;

  /** How many titles have 1..5 stars (index = stars). */
  protected readonly starCounts = computed(() => {
    const counts = [0, 0, 0, 0, 0, 0];
    for (const r of this.ratings.items()) counts[r.stars]++;
    return counts;
  });

  /** The chosen filter, or "all" once no title has that score any more. */
  protected readonly activeStars = computed(() => {
    const n = this.starFilter();
    return n && this.starCounts()[n] ? n : 0;
  });

  protected readonly shownRatings = computed(() => {
    const stars = this.activeStars();
    const items = this.ratings.items().filter((r) => !stars || r.stars === stars);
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
