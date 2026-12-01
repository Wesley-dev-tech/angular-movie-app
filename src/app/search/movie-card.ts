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
    <div class="frame">
      <a
        class="card"
        [routerLink]="['/title', m.imdbId]"
        [attr.aria-label]="m.title + ' (' + m.year + ')'"
      >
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
          <div class="shade" aria-hidden="true"></div>

          <span class="chip type">{{ typeLabel() }}</span>

          <div class="caption">
            <h3>{{ m.title }}</h3>
            <p class="meta">
              <span>{{ m.year }}</span>
              @if (rating(); as r) {
                <span class="imdb"><b>★</b> {{ r.toLocaleString('nl-BE') }}</span>
              }
              @if (myStars(); as mine) {
                <span class="mine" [attr.aria-label]="'Jouw score: ' + mine + ' van 5'">
                  Jij ★ {{ mine }}
                </span>
              }
            </p>
          </div>
        </div>
      </a>
      <div class="actions">
        <app-favorite-button [movie]="m" />
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
      animation: fade-up 0.5s cubic-bezier(0.2, 0.7, 0.2, 1) both;
      animation-delay: calc(min(var(--i, 0), 12) * 45ms);
    }
    .frame {
      position: relative;
      transition: transform 0.35s cubic-bezier(0.2, 0.7, 0.2, 1);
    }
    .frame:hover,
    .frame:focus-within {
      transform: translateY(-6px) scale(1.02);
    }
    .actions {
      position: absolute;
      top: 0.55rem;
      right: 0.55rem;
    }
    .card {
      display: block;
      border-radius: var(--radius);
      text-decoration: none;
      outline-offset: 4px;
    }
    .poster {
      position: relative;
      aspect-ratio: 2 / 3;
      overflow: hidden;
      border-radius: var(--radius);
      background: var(--bg-solid);
      border: 1px solid var(--border);
      box-shadow: var(--shadow);
      transition:
        box-shadow 0.35s,
        border-color 0.35s;
    }
    .frame:hover .poster,
    .card:focus-visible .poster {
      border-color: rgb(255 209 102 / 0.45);
      box-shadow: var(--glow);
    }
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      transition: transform 0.6s cubic-bezier(0.2, 0.7, 0.2, 1);
    }
    .frame:hover img {
      transform: scale(1.07);
    }
    .placeholder {
      display: grid;
      place-content: center;
      justify-items: center;
      gap: 0.5rem;
      height: 100%;
      padding: 1.25rem 1.25rem 5rem;
      text-align: center;
      background:
        radial-gradient(circle at 30% 20%, rgb(255 209 102 / 0.25), transparent 55%),
        radial-gradient(circle at 80% 90%, rgb(64 110 255 / 0.3), transparent 55%), var(--bg-solid);
    }
    .placeholder svg {
      width: 40px;
      fill: none;
      stroke: rgb(255 255 255 / 0.45);
      stroke-width: 1.4;
    }
    .placeholder span {
      color: var(--text-dim);
      font-size: 0.75rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    .shade {
      position: absolute;
      inset: 0;
      background: linear-gradient(
        to top,
        rgb(5 10 26 / 0.95) 0%,
        rgb(5 10 26 / 0.4) 32%,
        transparent 55%
      );
    }
    .chip {
      position: absolute;
      top: 0.6rem;
      padding: 0.15rem 0.55rem;
      border-radius: 999px;
      background: rgb(7 14 34 / 0.6);
      backdrop-filter: blur(8px);
      border: 1px solid rgb(255 255 255 / 0.12);
      font-size: 0.7rem;
      font-weight: 600;
      letter-spacing: 0.03em;
    }
    .type {
      left: 0.6rem;
      text-transform: uppercase;
    }
    .caption {
      position: absolute;
      inset: auto 0 0;
      padding: 0.9rem;
    }
    h3 {
      margin: 0;
      font-size: 0.98rem;
      font-weight: 600;
      line-height: 1.25;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.25rem 0.6rem;
      margin: 0.3rem 0 0;
      color: var(--text-muted);
      font-size: 0.82rem;
      line-height: 1.3;
    }
    .imdb b {
      color: var(--sun);
      font-weight: 400;
    }
    .mine {
      margin-left: auto;
      padding: 0.05rem 0.5rem;
      border-radius: 999px;
      background: var(--orange);
      color: var(--accent-ink);
      font-size: 0.72rem;
      font-weight: 800;
    }
  `,
})
export class MovieCard {
  protected readonly prefetch = inject(PrefetchStore);

  readonly movie = input.required<MovieSummary>();
  /** Optional IMDb rating (only known for full details, not for search hits). */
  readonly rating = input<number | null>(null);
  /** Position in a list, used to stagger the fade-in. */
  readonly index = input(0);

  private readonly ratings = inject(RatingsStore);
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
}
