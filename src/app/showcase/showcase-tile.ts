import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  resource,
} from '@angular/core';
import { MovieApi } from '../api/movie-api';
import { MovieDetail } from '../api/movie.models';
import { MovieCard } from '../search/movie-card';

/** Loads one title by id with its own resource, so a row fills in tile by tile. */
@Component({
  selector: 'app-showcase-tile',
  imports: [MovieCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (detail(); as d) {
      <app-movie-card [movie]="d" [rating]="d.imdbRating" [index]="index()" />
    } @else if (!movie.error()) {
      <div class="skeleton shimmer" aria-hidden="true"></div>
    }
  `,
  styles: `
    :host {
      display: block;
      scroll-snap-align: start;
    }
    .skeleton {
      aspect-ratio: 2 / 3;
      border-radius: var(--radius);
      border: 1px solid var(--border);
    }
  `,
})
export class ShowcaseTile {
  private readonly api = inject(MovieApi);

  readonly imdbId = input.required<string>();
  readonly index = input(0);

  protected readonly movie = resource({
    params: () => this.imdbId(),
    loader: ({ params }) => this.api.details(params),
  });

  protected readonly detail = computed<MovieDetail | undefined>(() =>
    this.movie.hasValue() ? this.movie.value() : undefined,
  );
}
