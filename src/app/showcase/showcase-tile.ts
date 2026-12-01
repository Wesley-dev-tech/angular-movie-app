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
      display: flex;
      flex-direction: column;
      min-width: 0;
      scroll-snap-align: start;
    }
    app-movie-card {
      flex: 1;
    }
    /* Same shape as a loaded card (poster + info strip), so the row doesn't jump. */
    .skeleton {
      display: flex;
      flex: 1;
      flex-direction: column;
      overflow: hidden;
      border: 1px solid var(--border);
      border-radius: var(--radius);
    }
    .skeleton::before {
      content: '';
      aspect-ratio: 1 / 1; /* same as the poster in MovieCard */
    }
    .skeleton::after {
      content: '';
      flex: 1;
      min-height: 4.75rem; /* same as the card info area */
      border-top: 1px solid var(--border);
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
