import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  resource,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { MovieApi } from '../api/movie-api';
import { ApiError, MovieDetail } from '../api/movie.models';

@Component({
  selector: 'app-movie-detail-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './movie-detail-page.html',
  styleUrl: './movie-detail-page.css',
})
export class MovieDetailPage {
  private readonly api = inject(MovieApi);
  private readonly title = inject(Title);

  /** Bound from the `:imdbId` route param via withComponentInputBinding(). */
  readonly imdbId = input.required<string>();

  protected readonly movie = resource({
    params: () => this.imdbId(),
    loader: ({ params, abortSignal }) => this.api.details(params, abortSignal),
  });

  /** Safe accessor: `value()` throws while the resource is in an error state. */
  protected readonly detail = computed<MovieDetail | undefined>(() =>
    this.movie.hasValue() ? this.movie.value() : undefined,
  );

  protected readonly errorMessage = computed(() => {
    const err = this.movie.error();
    if (!err) return '';
    if (err instanceof ApiError && (err.status === 404 || err.status === 400)) {
      return 'We could not find this title.';
    }
    return err instanceof ApiError ? err.message : 'Something went wrong.';
  });

  protected readonly posterFailed = linkedSignal({
    source: () => this.detail()?.poster,
    computation: () => false,
  });

  protected readonly poster = computed(() => (this.posterFailed() ? null : this.detail()?.poster));

  protected readonly subtitle = computed(() => {
    const d = this.detail();
    return d ? [d.year, d.rated, d.runtime, d.type].filter((v): v is string => !!v) : [];
  });

  protected readonly ratings = computed(() => {
    const labels: Record<string, string> = { 'Internet Movie Database': 'IMDb' };
    return (this.detail()?.ratings ?? []).map((r) => ({
      source: labels[r.source] ?? r.source,
      value: r.value,
    }));
  });

  protected readonly credits = computed(() => {
    const d = this.detail();
    if (!d) return [];
    return rows([
      [d.directors.length > 1 ? 'Directors' : 'Director', d.directors.join(', ')],
      [d.writers.length > 1 ? 'Writers' : 'Writer', d.writers.join(', ')],
      ['Cast', d.actors.join(', ')],
    ]);
  });

  protected readonly facts = computed(() => {
    const d = this.detail();
    if (!d) return [];
    return rows([
      ['Released', d.released],
      ['Seasons', d.totalSeasons?.toString()],
      ['Language', d.languages.join(', ')],
      ['Country', d.countries.join(', ')],
      ['Box office', d.boxOffice],
      ['Awards', d.awards],
    ]);
  });

  constructor() {
    effect(() => {
      const d = this.detail();
      if (d) this.title.setTitle(`${d.title} (${d.year}) · Reelfinder`);
    });
  }
}

function rows(pairs: [string, string | null | undefined][]): { label: string; value: string }[] {
  return pairs
    .filter((pair): pair is [string, string] => !!pair[1])
    .map(([label, value]) => ({ label, value }));
}
