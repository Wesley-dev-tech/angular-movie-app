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
import { Icon } from '../brand/icon';
import { MovieCard } from '../search/movie-card';

/** Loads one title by id with its own resource, so a row fills in tile by tile. */
@Component({
  selector: 'app-showcase-tile',
  imports: [MovieCard, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (detail(); as d) {
      <app-movie-card [movie]="d" [rating]="d.imdbRating" [index]="index()" />
    } @else if (movie.error()) {
      <!-- Same shape as a card, so a row never collapses when a title cannot be loaded. -->
      <div class="skeleton unavailable" role="note">
        <app-icon name="ph-film-strip" size="2rem" />
        <span>Even niet beschikbaar</span>
      </div>
    } @else {
      <div class="skeleton shimmer" aria-hidden="true"></div>
    }
  `,
  styles: `
    /*
     * Every tile has the same width in a row and a card is exactly its 2:3 poster, so all
     * tiles are equally tall by themselves: no stretching to the row height needed.
     */
    :host {
      display: block;
      min-width: 0;
      scroll-snap-align: start;
    }
    /*
     * Same shape as a loaded card, so the row doesn't jump when posters arrive. The card is
     * a 2:3 poster inside a 1px border; content-box puts the 2:3 inside the border here too.
     */
    .skeleton {
      box-sizing: content-box;
      aspect-ratio: 2 / 3;
      border: 1px solid var(--border);
      border-radius: var(--radius);
    }
    .unavailable {
      --icon-tone: var(--text-dim);
      display: grid;
      place-content: center;
      justify-items: center;
      gap: 0.6rem;
      padding: 1rem;
      background: var(--bg-raised);
      color: var(--text-dim);
      font-size: 0.85rem;
      text-align: center;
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
