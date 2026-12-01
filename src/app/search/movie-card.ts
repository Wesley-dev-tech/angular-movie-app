import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { typeLabel } from '../api/labels';
import { MovieSummary } from '../api/movie.models';
import { PrefetchStore } from '../api/prefetch.store';
import { FavoriteButton } from '../favorites/favorite-button';
import { RatingsStore } from '../ratings/ratings.store';

/**
 * A title card with a fixed structure, so cards line up in rows and grids:
 *
 *   ┌───────────────┐
 *   │ poster    ♥   │  only the heart and (if rated) your score sit on the poster
 *   │ [Jij ★ 4]     │
 *   ├───────────────┤
 *   │ Title…        │  one line (full title in the tooltip and aria-label)
 *   │ 2014 · Film ★8,7  year and type left, IMDb score right
 *   └───────────────┘
 */
@Component({
  selector: 'app-movie-card',
  imports: [RouterLink, FavoriteButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style.--i]': 'index()',
    '(mouseenter)': 'prefetch.target.set(movie().imdbId)',
    '(focusin)': 'prefetch.target.set(movie().imdbId)',
    '(mouseleave)': 'prefetch.target.set(undefined)',
  },
  template: `
    @let m = movie();
    <article class="frame">
      <a class="card" [routerLink]="['/title', m.imdbId]" [attr.aria-label]="label()">
        <div class="poster">
          @if (posterUrl(); as src) {
            <img
              [src]="src"
              alt=""
              loading="lazy"
              decoding="async"
              (error)="posterFailed.set(true)"
            />
          } @else {
            <div class="placeholder" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4" />
              </svg>
              <span>Geen poster</span>
            </div>
          }
          <span class="chip type" aria-hidden="true">{{ typeLabel() }}</span>
          @if (myStars(); as mine) {
            <span class="chip mine" aria-hidden="true">Jij ★ {{ mine }}</span>
          }
        </div>

        <div class="body">
          <h3 class="title" [title]="m.title">{{ m.title }}</h3>
          <p class="meta">
            <span class="year">{{ m.year }}</span>
            @if (rating(); as r) {
              <span class="imdb" aria-hidden="true">
                <span class="star">★</span>{{ r.toLocaleString('nl-BE') }}
              </span>
            }
          </p>
        </div>
      </a>
      <div class="actions">
        <app-favorite-button [movie]="m" />
      </div>
    </article>
  `,
  styles: `
    /*
     * One inset for everything in the card (chips, heart, title, meta), so all edges line
     * up; the type chip (28px) is centred on the heart (36px) by sitting 4px lower.
     */
    :host {
      --inset: 12px;
      display: block;
      animation: fade-up 0.5s cubic-bezier(0.2, 0.7, 0.2, 1) both;
      animation-delay: calc(min(var(--i, 0), 12) * 45ms);
    }

    /* The whole card lifts on hover; the heart moves with it. */
    .frame {
      position: relative;
      height: 100%;
      transition: transform 0.3s cubic-bezier(0.2, 0.7, 0.2, 1);
    }
    .frame:hover,
    .frame:focus-within {
      transform: translateY(-5px);
    }

    .card {
      display: flex;
      flex-direction: column;
      height: 100%;
      overflow: hidden;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      background: var(--bg-solid);
      box-shadow: var(--shadow);
      text-decoration: none;
      outline-offset: 4px;
      transition:
        border-color 0.3s,
        box-shadow 0.3s;
    }
    .frame:hover .card,
    .card:focus-visible {
      border-color: rgb(255 122 26 / 0.55);
      box-shadow: var(--glow);
    }

    /* ── poster ── */
    .poster {
      position: relative;
      /* Square crop of the 2:3 poster, so the whole card (poster + info) stays compact
         instead of elongated. The crop keeps the top part, where faces and titles are. */
      aspect-ratio: 1 / 1;
      overflow: hidden;
      background: #0e1838;
    }
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: center 12%;
      transition: transform 0.5s cubic-bezier(0.2, 0.7, 0.2, 1);
    }
    .frame:hover img {
      transform: scale(1.05);
    }
    .placeholder {
      display: grid;
      place-content: center;
      justify-items: center;
      gap: 0.5rem;
      height: 100%;
      background:
        radial-gradient(circle at 30% 20%, rgb(255 122 26 / 0.18), transparent 55%),
        radial-gradient(circle at 80% 90%, rgb(64 110 255 / 0.22), transparent 55%);
    }
    .placeholder svg {
      width: 40px;
      fill: none;
      stroke: rgb(232 236 247 / 0.4);
      stroke-width: 1.4;
    }
    .placeholder span {
      color: var(--text-dim);
      font-size: 0.72rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    /* Chips on the poster: type top-left (opposite the heart), your score bottom-left. */
    .chip {
      position: absolute;
      left: var(--inset);
      display: inline-flex;
      align-items: center;
      height: 28px;
      padding: 0 0.6rem;
      border-radius: 999px;
      font-size: 0.68rem;
      font-weight: 800;
      line-height: 1;
      letter-spacing: 0.04em;
    }
    .type {
      top: calc(var(--inset) + 4px);
      border: 1px solid rgb(255 255 255 / 0.14);
      background: rgb(7 14 34 / 0.62);
      backdrop-filter: blur(8px);
      color: var(--text);
      text-transform: uppercase;
    }
    .mine {
      bottom: var(--inset);
      background: var(--orange);
      color: var(--accent-ink);
      box-shadow: 0 4px 12px -4px rgb(0 0 0 / 0.6);
    }

    /*
     * Info area with a fixed rhythm: title (one line), then one meta row with the year on
     * the left and the IMDb score as a pill on the right. Same height on every card.
     */
    .body {
      display: grid;
      gap: 0.45rem;
      padding: 0.8rem var(--inset) 0.85rem;
    }
    .title {
      margin: 0;
      overflow: hidden;
      font-size: 1rem;
      font-weight: 700;
      line-height: 1.25;
      letter-spacing: -0.01em;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    .meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      min-height: 22px; /* same height with or without a score pill */
      margin: 0;
      color: var(--text-muted);
      font-size: 0.82rem;
      line-height: 1;
      font-variant-numeric: tabular-nums;
    }
    .year {
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    .imdb {
      display: inline-flex;
      flex: none;
      align-items: center;
      gap: 0.25rem;
      height: 22px;
      padding: 0 0.5rem;
      border-radius: 999px;
      background: rgb(255 209 102 / 0.12);
      color: var(--sun);
      font-weight: 700;
    }
    .star {
      font-size: 0.85em;
    }

    .actions {
      position: absolute;
      top: var(--inset);
      right: var(--inset);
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

  protected readonly typeLabel = computed(() => typeLabel(this.movie().type));

  /** Everything a screen reader needs in one sentence, since the badges are hidden. */
  protected readonly label = computed(() => {
    const m = this.movie();
    const parts = [`${m.title}, ${this.typeLabel().toLowerCase()} uit ${m.year}`];
    const r = this.rating();
    if (r) parts.push(`IMDb ${r.toLocaleString('nl-BE')}`);
    if (this.myStars()) parts.push(`jouw score ${this.myStars()} van 5`);
    return parts.join(', ');
  });
}
