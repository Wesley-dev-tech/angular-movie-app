import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { MovieApi } from '../api/movie-api';
import { PosterImage } from '../brand/poster-image';
import { MediaType } from '../api/movie.models';
import { ALL_THEMES, COLLECTIONS, MORE_COLLECTIONS, pickSpotlight } from '../showcase/collections';
import { Spotlight } from '../showcase/spotlight';
import { FavoritesStore } from '../favorites/favorites.store';
import { ScrollRow } from '../showcase/scroll-row';
import { ShowcaseRow } from '../showcase/showcase-row';
import { Icon } from '../brand/icon';
import { Logo } from '../brand/logo';
import { Busy } from '../brand/busy';
import { MovieCard } from './movie-card';
import { TypeMenu } from './type-menu';
import { YearMenu } from './year-menu';
import { SearchStore } from './search.store';
import { columnsOf } from './full-pages';

/** Oldest year in the year filter. */
const FIRST_YEAR = 1920;

/**
 * A finger that stays on the resting search field this long (ms) is on its way to a long
 * press: shorter than the phone's own long press (about 500 ms), longer than a tap.
 */
const HOLD_MS = 350;
/** The field is set aside this long (ms) at most: by then the phone's long press has passed. */
const HOLD_RELEASE_MS = 1200;
/** A finger that moves further than this (px) is not holding still any more. */
const HOLD_SLOP = 10;

interface TypeOption {
  value: MediaType;
  label: string;
}

@Component({
  selector: 'app-search-page',
  imports: [
    MovieCard,
    ShowcaseRow,
    ScrollRow,
    Spotlight,
    Icon,
    Logo,
    TypeMenu,
    YearMenu,
    PosterImage,
    Busy,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './search-page.html',
  styleUrl: './search-page.css',
  host: {
    '(document:keydown)': 'onGlobalKey($event)',
  },
})
export class SearchPage {
  protected readonly store = inject(SearchStore);
  protected readonly favorites = inject(FavoritesStore);

  private readonly searchInput = viewChild.required<ElementRef<HTMLInputElement>>('searchInput');

  protected readonly collections = COLLECTIONS;
  protected readonly moreCollections = MORE_COLLECTIONS;
  /** A fresh pick from all themes on every visit (see pickSpotlight). */
  protected readonly spotlightIds = pickSpotlight();
  protected readonly themes = ALL_THEMES;
  private readonly api = inject(MovieApi);

  /**
   * The poster on each theme tile: the theme's first title. These titles are kept in the
   * server's cache, so the tiles cost no OMDb requests. A failed one simply has no poster.
   */
  private readonly themeCovers = resource({
    loader: () =>
      Promise.all(
        ALL_THEMES.map((t) =>
          this.api.details(t.ids[0]).then(
            (d) => [t.id, d.poster] as const,
            () => [t.id, null] as const,
          ),
        ),
      ).then((pairs) => new Map<string, string | null>(pairs)),
  });
  protected readonly coverOf = (themeId: string): string | null =>
    this.themeCovers.hasValue() ? (this.themeCovers.value().get(themeId) ?? null) : null;

  protected readonly typeOptions: TypeOption[] = [
    { value: '', label: 'Alle types' },
    { value: 'movie', label: 'Films' },
    { value: 'series', label: 'Series' },
    { value: 'episode', label: 'Afleveringen' },
  ];

  /**
   * The type dropdown holds both the media types and the themes, so one value encodes
   * either: "type:movie" or "theme:horror".
   */
  protected readonly typeValue = computed(() =>
    this.store.theme() ? `theme:${this.store.theme()}` : `type:${this.store.type()}`,
  );

  /** Oldest year in the year menu. */
  protected readonly firstYear = FIRST_YEAR;

  /** Skeleton cards only on the very first load, when there is nothing to show yet. */
  protected readonly showSkeletons = computed(() => this.store.loading() && !this.store.visible());
  /** As many as a page holds, so the skeleton fills its rows too. */
  protected readonly skeletons = computed(() =>
    Array.from({ length: this.store.pageSize() }, (_, i) => i),
  );

  /**
   * An invisible copy of the results grid, always on the page: it tells how many posters fit
   * on one row on this screen. The store makes every page of results whole rows of that.
   */
  private readonly ruler = viewChild.required<ElementRef<HTMLElement>>('ruler');
  protected readonly rulerCells = Array.from({ length: 12 }, (_, i) => i);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const ruler = this.ruler().nativeElement;
      const measure = () => this.store.setColumns(columnsOf(ruler));
      // Again whenever the grid gets another width: a resized window, a turned phone.
      const observer = new ResizeObserver(measure);
      observer.observe(ruler);
      measure();
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  /** No title and no filters: show the curated movie and series rows instead. */
  protected readonly isHome = computed(() => this.store.mode() === 'home');

  /** The active filters in words, e.g. "Series · 2008". */
  protected readonly filterLabel = computed(() => {
    const type = this.typeOptions.find((o) => o.value && o.value === this.store.type());
    const theme = this.store.themeCollection()?.title;
    return [theme ?? type?.label, this.store.validYear()].filter(Boolean).join(' · ');
  });

  /**
   * Phones put the search field and two icon buttons on one line, which leaves the field
   * narrow: there the placeholder is short, so it is never cut off.
   */
  private readonly fieldWidth = widthSignal([
    ['(max-width: 349.98px)', 'tiny'],
    ['(max-width: 420px)', 'narrow'],
  ]);

  protected readonly placeholder = computed(() => {
    const size = this.fieldWidth();
    if (size === 'tiny') return 'Zoeken';
    if (size === 'narrow') return 'Zoek een titel';
    const nouns: Record<MediaType, string> = {
      '': 'een film of serie',
      movie: 'films',
      series: 'series',
      episode: 'afleveringen op serietitel',
    };
    const year = this.store.validYear();
    const theme = this.store.themeCollection();
    if (theme) return `Zoek in ${theme.short}${year ? ` uit ${year}` : ''}`;
    return `Zoek ${nouns[this.store.type()]}${year ? ` uit ${year}` : ''}`;
  });

  /** "Niets in Horror voor “zzz” uit 2018. …": built here so the punctuation sits right. */
  protected readonly themeEmptyText = computed(() => {
    const query = this.store.query().trim();
    const year = this.store.validYear();
    return (
      `Niets in ${this.store.themeCollection()?.title ?? 'dit thema'}` +
      (query ? ` voor “${query}”` : '') +
      (year ? ` uit ${year}` : '') +
      '. Maak je zoekopdracht of het jaar ruimer.'
    );
  });

  protected setQuery(value: string): void {
    this.store.query.set(value);
  }

  /** "type:…" sets the media type, "theme:…" picks a theme; only known values are accepted. */
  protected setType(value: string): void {
    const [kind, id = ''] = value.split(':');
    const theme = kind === 'theme' ? this.themes.find((t) => t.id === id) : undefined;
    this.store.theme.set(theme?.id ?? '');
    this.store.type.set(
      kind === 'type' ? (this.typeOptions.find((o) => o.value === id)?.value ?? '') : '',
    );
  }

  protected setYear(value: string): void {
    this.store.year.set(/^\d{4}$/.test(value) ? value : '');
  }

  protected clear(): void {
    this.store.query.set('');
    this.searchInput().nativeElement.focus();
  }

  /**
   * Touch screens: true while a finger stays on the resting search field. The field is then
   * set aside (see .hold in the CSS), so the phone's long press finds nothing to act on: no
   * magnifier, no paste menu. A tap is shorter than HOLD_MS and is left alone, and so is
   * everything while you type (the field has the focus then).
   */
  protected readonly held = signal(false);
  private holdTimer: ReturnType<typeof setTimeout> | undefined;
  private holdFrom: { x: number; y: number } | null = null;

  protected holdStart(event: TouchEvent): void {
    this.holdEnd();
    const touch = event.touches[0];
    if (!touch || document.activeElement === this.searchInput().nativeElement) return;
    this.holdFrom = { x: touch.clientX, y: touch.clientY };
    this.holdTimer = setTimeout(() => {
      this.held.set(true);
      // Never leave the field set aside, also when the end of the touch does not reach us.
      this.holdTimer = setTimeout(() => this.holdEnd(), HOLD_RELEASE_MS);
    }, HOLD_MS);
  }

  /** A finger always trembles a little: only a real move ends the hold. */
  protected holdMove(event: TouchEvent): void {
    const touch = event.touches[0];
    const from = this.holdFrom;
    if (!touch || !from) return;
    if (Math.hypot(touch.clientX - from.x, touch.clientY - from.y) > HOLD_SLOP) this.holdEnd();
  }

  protected holdEnd(): void {
    clearTimeout(this.holdTimer);
    this.holdFrom = null;
    this.held.set(false);
  }

  /** A theme tile: scroll smoothly to that row (deferred rows load when they come into view). */
  protected goToTheme(id: string): void {
    document.getElementById(`thema-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /** Up to five page numbers around the current page (a sliding window, no "…"). */
  protected readonly pagerPages = computed(() => {
    const p = this.store.visible();
    if (!p || p.totalPages <= 1) return [];
    const size = Math.min(5, p.totalPages);
    const start = Math.max(1, Math.min(p.page - 2, p.totalPages - size + 1));
    return Array.from({ length: size }, (_, i) => start + i);
  });

  protected goToPage(page: number): void {
    this.store.goToPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /** Press "/" anywhere to jump to the search box. */
  protected onGlobalKey(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    const typing = target?.closest('input, textarea, select, [contenteditable="true"]');
    if (event.key === '/' && !typing) {
      event.preventDefault();
      this.searchInput().nativeElement.focus();
    }
  }
}

/**
 * A signal with the first matching label from a list of media queries ('' when none
 * matches), kept up to date when the window is resized.
 */
function widthSignal(queries: [string, string][]) {
  const lists = queries.map(([q, label]) => [matchMedia(q), label] as const);
  const current = () => lists.find(([m]) => m.matches)?.[1] ?? '';
  const value = signal(current());
  for (const [m] of lists) m.addEventListener('change', () => value.set(current()));
  return value.asReadonly();
}
