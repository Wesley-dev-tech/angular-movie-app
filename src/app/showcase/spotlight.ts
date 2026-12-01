import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  linkedSignal,
  resource,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { genreLabel, scoreLabel, typeLabel, yearLabel } from '../api/labels';
import { MovieApi } from '../api/movie-api';
import { MovieDetail } from '../api/movie.models';
import { Icon } from '../brand/icon';
import { PosterImage } from '../brand/poster-image';
import { FavoriteButton } from '../favorites/favorite-button';

const ROTATE_MS = 8000;

/**
 * "In de kijker": a large banner that takes turns showing a few titles.
 *
 * - `index` (signal) picks the title; `current` (resource) loads its details
 * - `upcoming` (resource) already loads the next one, so switching is instant
 * - it turns every 8 s, but not while you hover or focus it, while the tab is
 *   hidden, or when you asked your system for reduced motion
 */
@Component({
  selector: 'app-spotlight',
  imports: [RouterLink, Icon, FavoriteButton, PosterImage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(mouseenter)': 'paused.set(true)',
    '(mouseleave)': 'paused.set(false)',
    '(focusin)': 'paused.set(true)',
    '(focusout)': 'paused.set(false)',
    '(pointerdown)': 'swipeStart($event)',
    '(pointerup)': 'swipeEnd($event)',
    '(pointercancel)': 'swipeX = null',
  },
  template: `
    <section
      class="spotlight"
      aria-roledescription="carrousel"
      aria-label="In de kijker"
      (click)="openFromFrame($event)"
    >
      @if (detail(); as d) {
        <div class="inner" [class.no-poster]="!d.poster" aria-live="polite">
          @if (d.poster) {
            <a class="poster" [routerLink]="['/title', d.imdbId]" tabindex="-1" aria-hidden="true">
              <app-poster-image [src]="d.poster" loading="eager" />
            </a>
          }
          <div class="text">
            <div class="head">
              <p class="kicker"><span class="dot"></span> In de kijker</p>
              <h2>{{ d.title }}</h2>
              <p class="meta">
                <span>{{ yearLabel(d.year) }}</span>
                <span>{{ typeLabel(d.type) }}</span>
                @if (d.genres.length) {
                  <span>{{ genres() }}</span>
                }
              </p>
              <!-- The IMDb score always on its own line, under the details. -->
              @if (d.imdbRating) {
                <p class="rating">
                  <span class="source">IMDb</span><b aria-hidden="true">★</b>
                  {{ scoreLabel(d.imdbRating) }}
                </p>
              }
            </div>
            <!--
              Story plus a few details in one scroll area: a short story is followed by the
              details, so the fixed frame never looks empty; a long one scrolls on to them.
            -->
            <div class="plot">
              @if (d.plot) {
                <p class="plot-text">{{ d.plot }}</p>
              }
              @if (facts().length) {
                <dl class="facts">
                  @for (f of facts(); track f.label) {
                    <div class="fact">
                      <dt>{{ f.label }}</dt>
                      <dd>{{ f.value }}</dd>
                    </div>
                  }
                </dl>
              }
            </div>
            <div class="actions">
              <a class="btn btn-glass" [routerLink]="['/title', d.imdbId]">
                Meer info <app-icon name="arrow-right" />
              </a>
              <span class="fav"
                ><app-favorite-button [movie]="d" variant="full" [shortOnPhone]="true"
              /></span>
            </div>
          </div>
        </div>
      } @else {
        @if (current.error()) {
          <div class="inner unavailable" role="note">
            <app-icon name="ph-film-strip" size="2.5rem" />
            <span>In de kijker is even niet beschikbaar. Probeer het straks opnieuw.</span>
          </div>
        } @else {
          <div class="inner loading shimmer" aria-busy="true" aria-label="Laden"></div>
        }
      }

      <div class="controls">
        <button type="button" class="nav-btn" (click)="go(-1)" aria-label="Vorige titel">
          <app-icon name="chevron-left" size="1em" />
        </button>
        <div class="dots">
          @for (id of ids(); track id; let i = $index) {
            <button
              type="button"
              class="dot-btn"
              [class.active]="i === index()"
              [attr.aria-label]="'Titel ' + (i + 1) + ' van ' + ids().length"
              [attr.aria-current]="i === index()"
              (click)="index.set(i)"
            ></button>
          }
        </div>
        <button type="button" class="nav-btn" (click)="go(1)" aria-label="Volgende titel">
          <app-icon name="chevron-right" size="1em" />
        </button>
      </div>
    </section>
  `,
  styleUrl: './spotlight.css',
})
export class Spotlight {
  private readonly api = inject(MovieApi);
  private readonly router = inject(Router);

  readonly ids = input.required<readonly string[]>();

  protected readonly index = signal(0);
  protected readonly paused = signal(false);
  protected readonly typeLabel = typeLabel;
  protected readonly yearLabel = yearLabel;
  protected readonly scoreLabel = scoreLabel;

  private readonly currentId = computed(() => this.ids()[this.index()]);
  private readonly nextId = computed(() => this.ids()[(this.index() + 1) % this.ids().length]);

  protected readonly current = resource({
    params: () => this.currentId(),
    loader: ({ params }) => this.api.details(params),
  });

  /** Preloads the next title (MovieApi caches it), so the next turn is instant. */
  private readonly upcoming = resource({
    params: () => this.nextId(),
    loader: ({ params }) => this.api.details(params),
  });

  /** Keeps showing the previous title while the next one loads. */
  protected readonly detail = linkedSignal<MovieDetail | undefined, MovieDetail | undefined>({
    source: () => (this.current.hasValue() ? this.current.value() : undefined),
    computation: (loaded, previous) => loaded ?? previous?.value,
  });

  /** Director, the first three actors and the runtime (or seasons for a series). */
  protected readonly facts = computed(() => {
    const d = this.detail();
    if (!d) return [];
    const rows: [string, string | null | undefined][] = [
      ['Regie', d.directors.slice(0, 2).join(', ')],
      ['Cast', d.actors.slice(0, 3).join(', ')],
      d.totalSeasons ? ['Seizoenen', String(d.totalSeasons)] : ['Speelduur', d.runtime],
    ];
    return rows
      .filter((r): r is [string, string] => !!r[1])
      .map(([label, value]) => ({ label, value }));
  });

  protected readonly genres = computed(() =>
    (this.detail()?.genres ?? []).slice(0, 2).map(genreLabel).join(', '),
  );

  constructor() {
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reducedMotion) {
      const timer = setInterval(() => {
        if (!this.paused() && !document.hidden) this.go(1);
      }, ROTATE_MS);
      inject(DestroyRef).onDestroy(() => clearInterval(timer));
    }
  }

  /** Swipe left/right on a touch screen to change the title. */
  protected swipeX: number | null = null;

  protected swipeStart(event: PointerEvent): void {
    if (event.pointerType === 'touch') this.swipeX = event.clientX;
  }

  protected swipeEnd(event: PointerEvent): void {
    if (this.swipeX === null) return;
    const dx = event.clientX - this.swipeX;
    this.swipeX = null;
    this.swiped = Math.abs(dx) > 10;
    if (Math.abs(dx) > 50) this.go(dx < 0 ? 1 : -1);
  }

  /** A finger moved sideways: the click that follows is part of the swipe, not a tap. */
  private swiped = false;

  /**
   * A click anywhere on the frame opens the title. Buttons and links keep their own action
   * (Meer info, Bewaren, arrows, dots); a swipe or selecting text does not open anything.
   * Keyboard users have the Meer info link.
   */
  protected openFromFrame(event: MouseEvent): void {
    const swiped = this.swiped;
    this.swiped = false;
    const id = this.detail()?.imdbId;
    if (!id || swiped) return;
    if ((event.target as Element).closest('a, button')) return;
    if (window.getSelection()?.toString()) return;
    void this.router.navigate(['/title', id]);
  }

  protected go(step: 1 | -1): void {
    const n = this.ids().length;
    this.index.update((i) => (i + step + n) % n);
  }
}
