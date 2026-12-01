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
import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { MovieApi } from '../api/movie-api';
import { Icon } from '../brand/icon';
import { PosterImage } from '../brand/poster-image';
import { FavoriteButton } from '../favorites/favorite-button';
import { StarRating } from '../ratings/star-rating';
import {
  countryLabel,
  formatDate,
  genreLabel,
  languageLabel,
  typeLabel,
  yearLabel,
} from '../api/labels';
import { ApiError, MovieDetail, MovieSummary } from '../api/movie.models';
import { SearchStore } from '../search/search.store';

@Component({
  selector: 'app-movie-detail-page',
  imports: [Icon, PosterImage, FavoriteButton, StarRating],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './movie-detail-page.html',
  styleUrl: './movie-detail-page.css',
})
export class MovieDetailPage {
  private readonly api = inject(MovieApi);
  private readonly title = inject(Title);
  private readonly search = inject(SearchStore);
  private readonly router = inject(Router);
  private readonly location = inject(Location);

  /** Bound from the `:imdbId` route param via withComponentInputBinding(). */
  readonly imdbId = input.required<string>();

  protected readonly movie = resource({
    params: () => this.imdbId(),
    loader: ({ params }) => this.api.details(params),
  });

  /** Safe accessor: `value()` throws while the resource is in an error state. */
  protected readonly detail = computed<MovieDetail | undefined>(() =>
    this.movie.hasValue() ? this.movie.value() : undefined,
  );

  /**
   * What we can show right now: the full details, or else the summary we already
   * have from the search results, so poster and title appear without waiting.
   */
  protected readonly head = computed<MovieSummary | undefined>(() => {
    const d = this.detail();
    if (d) return d;
    const id = this.imdbId();
    return this.search.visible()?.items.find((m) => m.imdbId === id);
  });

  protected readonly genreLabel = genreLabel;

  /** Long plots are clamped to a few lines; "Lees meer" opens them. Resets per title. */
  protected readonly plotExpanded = linkedSignal({ source: this.imdbId, computation: () => false });
  protected readonly plotIsLong = computed(() => (this.detail()?.plot?.length ?? 0) > 280);
  protected readonly errorMessage = computed(() => {
    const err = this.movie.error();
    if (!err) return '';
    if (err instanceof ApiError && (err.status === 404 || err.status === 400)) {
      return 'We vonden deze titel niet terug.';
    }
    return err instanceof ApiError ? err.message : 'Er ging iets mis.';
  });

  protected readonly posterFailed = linkedSignal({
    source: () => this.head()?.poster,
    computation: () => false,
  });

  protected readonly poster = computed(() => (this.posterFailed() ? null : this.head()?.poster));

  protected readonly subtitle = computed(() => {
    const d = this.detail();
    if (d) return [yearLabel(d.year), d.runtime, typeLabel(d.type)].filter((v): v is string => !!v);
    const h = this.head();
    return h ? [yearLabel(h.year), typeLabel(h.type)] : [];
  });

  /** IMDb score as 0..1, drives the SVG ring. */
  protected readonly imdbScore = computed(() => {
    const r = this.detail()?.imdbRating;
    return r == null ? null : { value: r, fraction: r / 10 };
  });

  /** Metacritic-style colour band. */
  protected readonly metaTone = computed(() => {
    const m = this.detail()?.metascore;
    if (m == null) return null;
    return m >= 61 ? 'good' : m >= 40 ? 'mixed' : 'bad';
  });

  /** Other sources (Rotten Tomatoes…); IMDb and Metacritic get their own visuals. */
  protected readonly otherRatings = computed(() =>
    (this.detail()?.ratings ?? []).filter(
      (r) => r.source !== 'Internet Movie Database' && r.source !== 'Metacritic',
    ),
  );

  /** Circumference of the score ring (r = 26). */
  protected readonly ringLength = 2 * Math.PI * 26;

  /** Makers, cast, languages, countries and awards: values of any length, as label | value rows. */
  protected readonly people = computed(() => {
    const d = this.detail();
    if (!d) return [];
    return rows([
      [d.directors.length > 1 ? 'Regisseurs' : 'Regie', d.directors.join(', ')],
      [d.writers.length > 1 ? 'Scenaristen' : 'Scenario', d.writers.join(', ')],
      ['Cast', d.actors.join(', ')],
      [d.languages.length > 1 ? 'Talen' : 'Taal', translateList(d.languages, languageLabel)],
      [d.countries.length > 1 ? 'Landen' : 'Land', translateList(d.countries, countryLabel)],
      ['Prijzen', d.awards],
    ]);
  });

  /** Short single values (date, duration, seasons): equal tiles in one row. */
  protected readonly facts = computed(() => {
    const d = this.detail();
    if (!d) return [];
    return rows([
      ['Release', formatDate(d.released)],
      ['Speelduur', formatRuntime(d.runtime)],
      ['Seizoenen', d.totalSeasons?.toString()],
    ]);
  });

  /**
   * "Terug" goes back in history when you came from inside the app, so the router restores
   * the scroll position of the page you left (the theme row or results you were in).
   * Opened directly (shared link, new tab)? Then it simply goes to the home page.
   */
  protected goBack(event: Event): void {
    event.preventDefault();
    if (this.router.lastSuccessfulNavigation()?.previousNavigation) {
      this.location.back();
    } else {
      void this.router.navigateByUrl('/');
    }
  }

  constructor() {
    effect(() => {
      const d = this.detail();
      if (d) this.title.setTitle(`${d.title} (${d.year}) · Filmkompas`);
    });
  }
}

function rows(pairs: [string, string | null | undefined][]): { label: string; value: string }[] {
  return pairs
    .filter((pair): pair is [string, string] => !!pair[1])
    .map(([label, value]) => ({ label, value }));
}

/** "148 min" → "2 u 28 min"; anything else is shown as it comes. */
function formatRuntime(runtime: string | null): string | null {
  const minutes = Number(/^(\d+)\s*min$/i.exec(runtime ?? '')?.[1]);
  if (!minutes || minutes < 60) return runtime;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} u${rest ? ` ${rest} min` : ''}`;
}

/** Translates each name and drops the ones to hide ("None") and any duplicates. */
function translateList(names: string[], label: (name: string) => string | null): string {
  const out = names.map(label).filter((v): v is string => !!v);
  return [...new Set(out)].join(', ');
}
