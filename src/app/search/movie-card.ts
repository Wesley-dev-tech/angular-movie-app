import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { scoreLabel, typeLabel, yearLabel } from '../api/labels';
import { MovieSummary } from '../api/movie.models';
import { PrefetchStore } from '../api/prefetch.store';
import { PosterImage } from '../brand/poster-image';
import { FavoriteButton } from '../favorites/favorite-button';
import { RatingsStore } from '../ratings/ratings.store';

/**
 * A title card that is just the poster, at its natural 2:3 ratio, with the info on it:
 *
 *   ┌──────────────┐
 *   │ FILM       ♡ │  type chip top-left, centred on the heart top-right
 *   │              │
 *   │   (whole     │
 *   │    poster)   │
 *   │▓▓▓▓▓▓▓▓▓▓▓▓▓▓│  dark band over the bottom of the poster:
 *   │ Inception    │  title on one line (full title in the tooltip and aria-label)
 *   │ 2010   ★ 8,8 │  year left; IMDb score and (if rated) "Jij ★ 4" as pills right
 *   └──────────────┘
 */
@Component({
  selector: 'app-movie-card',
  imports: [RouterLink, FavoriteButton, PosterImage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style.--i]': 'index()',
    // No poster (or it failed to load): the card is hidden, see styles.css.
    '[class.no-poster]': '!posterUrl()',
    '[class.bare]': '!info()',
    '(mouseenter)': 'prefetch.target.set(movie().imdbId)',
    '(focusin)': 'prefetch.target.set(movie().imdbId)',
    '(mouseleave)': 'prefetch.target.set(undefined)',
  },
  template: `
    @let m = movie();
    <article class="frame">
      <a
        class="card"
        [routerLink]="link() ? ['/title', m.imdbId] : null"
        [attr.aria-label]="label()"
      >
        <div class="poster">
          @if (posterUrl(); as src) {
            <app-poster-image [src]="src" (failed)="onPosterFailed()" />
          } @else {
            <div class="placeholder" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4" />
              </svg>
              <span>Geen poster</span>
            </div>
          }
          <span class="type" aria-hidden="true">{{ typeLabel() }}</span>

          <div class="info">
            <h3
              class="title"
              [title]="m.title"
              [class.long]="titleOverflow() > 0"
              [style.--shift.px]="-titleOverflow()"
              [style.--travel]="titleTravel()"
            >
              <span #titleText class="title-text">{{ m.title }}</span>
            </h3>
            <p class="meta">
              <span class="year">{{ yearLabel(m.year) }}</span>
              <span class="pills" aria-hidden="true">
                @if (rating(); as r) {
                  <span class="pill imdb"><span class="star">★</span>{{ scoreLabel(r) }}</span>
                }
                @if (myStars(); as mine) {
                  <span class="pill mine"><span class="who">Jij</span>★ {{ mine }}</span>
                }
              </span>
            </p>
          </div>
        </div>
      </a>
      <div class="actions">
        <app-favorite-button [movie]="m" />
      </div>
    </article>
  `,
  styles: `
    /*
     * One inset for everything on the card (type chip, heart, title, meta row), measured
     * from the inside of the 1px border, so all edges line up. The type chip (28px) is
     * centred on the heart (36px) by sitting 4px lower.
     * The host is a size container, so narrow cards (phone rows and grids) can tighten up.
     */
    :host {
      --inset: 12px;
      display: block;
      container: card / inline-size;
      animation: fade-up 0.5s cubic-bezier(0.2, 0.7, 0.2, 1) both;
      animation-delay: calc(min(var(--i, 0), 12) * 45ms);
    }

    /* The whole card lifts on hover; the heart moves with it. */
    .frame {
      position: relative;
      transition: transform 0.3s cubic-bezier(0.2, 0.7, 0.2, 1);
    }
    .frame:has(:focus-visible) {
      transform: translateY(-5px);
    }
    @media (hover: hover) {
      .frame:hover {
        transform: translateY(-6px);
      }
      .frame:hover .card {
        box-shadow: var(--lift-shadow);
      }
    }
    /* Touch: the same highlight under a finger (brand/touch-highlight.ts). */
    .frame[data-touch] {
      transform: translateY(-6px);
    }
    .frame[data-touch] .card {
      box-shadow: var(--lift-shadow);
    }

    /* The card is just the poster: no separate info area, so it is never taller than it. */
    .card {
      display: block;
      overflow: hidden;
      border-radius: var(--radius);
      background: var(--bg-solid);
      /* No shadow at rest (like the theme tiles); it appears with the lift on hover. */
      box-shadow: none;
      transition: box-shadow 0.3s cubic-bezier(0.2, 0.7, 0.2, 1);
      color: var(--text);
      text-decoration: none;
      outline-offset: 4px;
    }
    /* Keyboard focus: a plain outline. */
    .card:focus-visible {
      outline: 2px solid var(--orange);
      outline-offset: 3px;
    }
    /* Mouse: no frame, ring or glow; the highlight is the lift and the poster brightening. */

    /* ── poster: the whole 2:3 poster, nothing cropped ── */
    .poster {
      position: relative;
      aspect-ratio: 2 / 3;
      overflow: hidden;
    }
    app-poster-image {
      transition:
        transform 0.5s cubic-bezier(0.2, 0.7, 0.2, 1),
        filter 0.3s;
    }
    /* Only the image zooms; the info band is a sibling and stays put. */
    @media (hover: hover) {
      .frame:hover app-poster-image {
        transform: scale(1.06);
        filter: brightness(1.16);
      }
    }
    /* Touch: the same highlight under a finger (brand/touch-highlight.ts). */
    .frame[data-touch] app-poster-image {
      transform: scale(1.06);
      filter: brightness(1.16);
    }
    /* No poster: icon and label centred in the part between the chips and the info band. */
    .placeholder {
      display: grid;
      place-content: center;
      justify-items: center;
      gap: 0.5rem;
      height: 100%;
      padding: 3.25rem 0 6.25rem;
      background: var(--bg-raised);
    }
    .placeholder svg {
      width: 40px;
      fill: none;
      stroke: rgb(254 250 224 / 0.4);
      stroke-width: 1.4;
    }
    .placeholder span {
      color: var(--text-dim);
      font-size: 0.72rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }

    /* Type chip top-left, opposite the heart. Its longest text (AFLEVERING) fits next to
       the heart even on the narrowest card, so it is never cut off. */
    .type {
      position: absolute;
      top: calc(var(--inset) + 4px);
      left: var(--inset);
      height: 28px;
      padding: 0 0.55rem;
      border: 1px solid rgb(254 250 224 / 0.14);
      border-radius: 999px;
      background: rgb(40 54 24 / 0.78);
      color: var(--text);
      font-size: 0.68rem;
      font-weight: 800;
      line-height: 26px; /* 28px minus the border */
      letter-spacing: 0.04em;
      white-space: nowrap;
      text-transform: uppercase;
    }

    /*
     * Info band over the bottom of the poster: 2.5rem of fade above the text, then the
     * title and the meta row (each exactly one line), 0.4rem apart, with the inset at the
     * sides and the bottom. Every band has the same height.
     */
    .info {
      position: absolute;
      right: 0;
      bottom: 0;
      left: 0;
      display: grid;
      gap: 0.4rem;
      padding: 2.5rem var(--inset) var(--inset);
      background: linear-gradient(
        to top,
        rgb(40 54 24 / 0.97) 0%,
        rgb(40 54 24 / 0.9) 60%,
        rgb(40 54 24 / 0) 100%
      );
      color: #fefae0;
    }
    /*
     * One line, never "…" and never a second line. A title that is too long fades out at
     * the right edge and, on hover or keyboard focus, slides sideways so it can be read in
     * full (--shift = how far it sticks out, measured; --travel = duration in seconds).
     * Touch screens have no hover: there a long title slides by itself, slowly.
     */
    .title {
      margin: 0;
      overflow: hidden;
      font-size: 1rem;
      font-weight: 700;
      line-height: 1.25;
      letter-spacing: -0.01em;
      white-space: nowrap;
      text-shadow: 0 1px 2px rgb(14 19 8 / 0.5);
    }
    .title-text {
      display: inline-block;
    }
    .title.long {
      mask-image: linear-gradient(to right, #0e1308 calc(100% - 1.75rem), transparent);
    }
    .card:focus-visible .title.long {
      mask-image: none;
    }
    @media (hover: hover) {
      .frame:hover .title.long {
        mask-image: none;
      }
    }
    .card:focus-visible .title.long .title-text {
      animation: slide calc(var(--travel, 4) * 1s) ease-in-out 0.3s infinite;
    }
    @media (hover: hover) {
      .frame:hover .title.long .title-text {
        animation: slide calc(var(--travel, 4) * 1s) ease-in-out 0.3s infinite;
      }
    }
    @media (hover: none) and (prefers-reduced-motion: no-preference) {
      .title.long {
        mask-image: none;
      }
      .title.long .title-text {
        animation: slide calc(var(--travel, 4) * 1s + 4s) ease-in-out 1.5s infinite;
      }
    }
    /* Pause at the start, slide to the end, pause, slide back. */
    @keyframes slide {
      0%,
      15% {
        transform: translateX(0);
      }
      45%,
      65% {
        transform: translateX(var(--shift, 0px));
      }
      95%,
      100% {
        transform: translateX(0);
      }
    }
    .meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      height: 22px;
      margin: 0;
      color: rgb(254 250 224 / 0.75);
      font-size: 0.82rem;
      line-height: 1;
      font-variant-numeric: tabular-nums;
    }
    .year {
      white-space: nowrap;
    }
    .pills {
      display: flex;
      flex: none;
      gap: 0.3rem;
    }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 0.2rem;
      height: 22px;
      padding: 0 0.45rem;
      border-radius: 999px;
      font-weight: 800;
      white-space: nowrap;
    }
    .imdb {
      border: 1px solid rgb(221 161 94 / 0.28);
      background: rgb(40 54 24 / 0.6);
      color: var(--sun);
    }
    .mine {
      background: var(--orange);
      color: var(--accent-ink);
      font-size: 0.75rem;
    }
    .star {
      font-size: 0.85em;
    }

    /*
     * Poster only (:host(.bare), the big poster on a title's own page): no type chip, no band
     * with title, year and score, no heart. The whole picture shows, to the bottom edge.
     */
    :host(.bare) .type,
    :host(.bare) .info,
    :host(.bare) .actions {
      display: none;
    }

    /* Heart top-right, on the same inset as the rest (+1px for the card border). */
    .actions {
      position: absolute;
      top: calc(var(--inset) + 1px);
      right: calc(var(--inset) + 1px);
    }

    /* Narrow cards (phone rows and grids): "★ 4" instead of "Jij ★ 4", tighter pills. */
    @container card (width < 180px) {
      .who {
        display: none;
      }
      .meta {
        gap: 0.35rem;
      }
      .pills {
        gap: 0.25rem;
      }
      .pill {
        padding: 0 0.35rem;
      }
    }
  `,
})
export class MovieCard {
  protected readonly prefetch = inject(PrefetchStore);
  private readonly ratings = inject(RatingsStore);

  readonly movie = input.required<MovieSummary>();
  /** Optional IMDb rating (only known for full details, not for search hits). */
  readonly rating = input<number | null>(null);
  /** Position in a list, used to stagger the fade-in. */
  readonly index = input(0);
  /** False on the title's own page: the same card, but it does not link anywhere. */
  readonly link = input(true);
  /**
   * False on the title's own page, where all of it stands beside the poster: only the poster,
   * without the type chip, the band with title, year and score, and the heart. It keeps its
   * shape and its highlight.
   */
  readonly info = input(true);
  /**
   * The poster did not load, so this card hides itself. A list that fills whole rows (the
   * search results) puts the next title in its place.
   */
  readonly posterMissing = output<void>();

  /** The user's own score (0 = not rated). */
  protected readonly myStars = computed(
    () => this.ratings.starsById().get(this.movie().imdbId) ?? 0,
  );

  /** Resets to false whenever the card gets a different movie. */
  protected readonly posterFailed = linkedSignal({
    source: () => this.movie().poster,
    computation: () => false,
  });

  /** The poster URL, or null when there is none or it failed to load. */
  protected readonly posterUrl = computed(() => (this.posterFailed() ? null : this.movie().poster));

  protected onPosterFailed(): void {
    this.posterFailed.set(true);
    this.posterMissing.emit();
  }

  protected readonly typeLabel = computed(() => typeLabel(this.movie().type));
  protected readonly yearLabel = yearLabel;
  protected readonly scoreLabel = scoreLabel;

  private readonly destroyRef = inject(DestroyRef);
  private readonly titleText = viewChild.required<ElementRef<HTMLElement>>('titleText');
  /** How many px the title sticks out of its line (0 = it fits). */
  protected readonly titleOverflow = signal(0);
  /** Slide cycle in seconds: about 45px per second each way, at least 4s. */
  protected readonly titleTravel = computed(() =>
    Math.max(4, Math.round((this.titleOverflow() / 45) * 2 * 10) / 10 / 0.6),
  );

  constructor() {
    // Measure whether the title fits; again whenever the card or the title changes size.
    afterNextRender(() => {
      const text = this.titleText().nativeElement;
      const line = text.parentElement!;
      const observer = new ResizeObserver(() =>
        this.titleOverflow.set(Math.max(0, Math.ceil(text.scrollWidth - line.clientWidth))),
      );
      observer.observe(line);
      observer.observe(text);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  /** Everything a screen reader needs in one sentence, since the badges are hidden. */
  protected readonly label = computed(() => {
    const m = this.movie();
    const parts = [`${m.title}, ${this.typeLabel().toLowerCase()} uit ${yearLabel(m.year)}`];
    const r = this.rating();
    if (r) parts.push(`IMDb ${scoreLabel(r)}`);
    if (this.myStars()) parts.push(`jouw score ${this.myStars()} van 5`);
    return parts.join(', ');
  });
}
