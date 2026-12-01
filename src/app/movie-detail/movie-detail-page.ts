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
import { OmdbClient, hasPoster } from '../omdb/omdb.client';
import { MovieDetail, OmdbApiError } from '../omdb/omdb.models';

const NA = 'N/A';

@Component({
  selector: 'app-movie-detail-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './movie-detail-page.html',
  styleUrl: './movie-detail-page.css',
})
export class MovieDetailPage {
  private readonly client = inject(OmdbClient);
  private readonly title = inject(Title);

  /** Bound from the `:imdbId` route param via withComponentInputBinding(). */
  readonly imdbId = input.required<string>();

  protected readonly movie = resource({
    params: () => this.imdbId(),
    loader: ({ params, abortSignal }) => this.client.details(params, abortSignal),
  });

  /** Safe accessor: `value()` throws while the resource is in an error state. */
  protected readonly detail = computed<MovieDetail | undefined>(() =>
    this.movie.hasValue() ? this.movie.value() : undefined,
  );

  protected readonly errorMessage = computed(() => {
    const err = this.movie.error();
    if (!err) return '';
    if (err instanceof OmdbApiError) {
      return err.kind === 'not-found' || /incorrect imdb id/i.test(err.message)
        ? 'We could not find this title.'
        : err.message;
    }
    return 'Could not reach OMDb. Check your connection.';
  });

  protected readonly posterFailed = linkedSignal({
    source: () => this.detail()?.Poster,
    computation: () => false,
  });

  protected readonly poster = computed(() => {
    const p = this.detail()?.Poster;
    return hasPoster(p) && !this.posterFailed() ? p : undefined;
  });

  protected readonly genres = computed(() => list(this.detail()?.Genre));

  protected readonly subtitle = computed(() => {
    const d = this.detail();
    return d ? [d.Year, d.Rated, d.Runtime, d.Type].filter(known) : [];
  });

  protected readonly ratings = computed(() => {
    const labels: Record<string, string> = { 'Internet Movie Database': 'IMDb' };
    return (this.detail()?.Ratings ?? []).map((r) => ({
      source: labels[r.Source] ?? r.Source,
      value: r.Value,
    }));
  });

  protected readonly imdbVotes = computed(() => {
    const v = this.detail()?.imdbVotes;
    return known(v) ? v : '';
  });

  protected readonly credits = computed(() => {
    const d = this.detail();
    if (!d) return [];
    return rows([
      ['Director', d.Director],
      ['Writer', d.Writer],
      ['Cast', d.Actors],
    ]);
  });

  protected readonly facts = computed(() => {
    const d = this.detail();
    if (!d) return [];
    return rows([
      ['Released', d.Released],
      ['Seasons', d.totalSeasons],
      ['Language', d.Language],
      ['Country', d.Country],
      ['Box office', d.BoxOffice],
      ['Awards', d.Awards],
    ]);
  });

  constructor() {
    effect(() => {
      const d = this.detail();
      if (d) this.title.setTitle(`${d.Title} (${d.Year}) · Reelfinder`);
    });
  }
}

function known(value: string | undefined): value is string {
  return !!value && value !== NA;
}

function list(value: string | undefined): string[] {
  return known(value) ? value.split(',').map((s) => s.trim()) : [];
}

function rows(pairs: [string, string | undefined][]): { label: string; value: string }[] {
  return pairs.filter(([, v]) => known(v)).map(([label, value]) => ({ label, value: value! }));
}
