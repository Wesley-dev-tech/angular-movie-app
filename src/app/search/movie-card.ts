import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MovieSummary } from '../api/movie.models';

@Component({
  selector: 'app-movie-card',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let m = movie();
    <a
      class="card"
      [routerLink]="['/title', m.imdbId]"
      [attr.aria-label]="m.title + ' (' + m.year + ')'"
    >
      <div class="poster">
        @if (posterUrl(); as src) {
          <img
            [src]="src"
            [alt]="'Poster of ' + m.title"
            loading="lazy"
            decoding="async"
            (error)="posterFailed.set(true)"
          />
        } @else {
          <div class="placeholder" aria-hidden="true">
            <span>🎬</span>
            {{ m.title }}
          </div>
        }
        <span class="badge">{{ m.type }}</span>
      </div>
      <div class="meta">
        <h3>{{ m.title }}</h3>
        <p>{{ m.year }}</p>
      </div>
    </a>
  `,
  styles: `
    .card {
      display: flex;
      flex-direction: column;
      height: 100%;
      border-radius: var(--radius);
      overflow: hidden;
      background: var(--bg-raised);
      border: 1px solid var(--border);
      text-decoration: none;
      transition:
        transform 0.2s ease,
        border-color 0.2s,
        box-shadow 0.2s;
    }
    .card:hover,
    .card:focus-visible {
      transform: translateY(-4px);
      border-color: #3a3f52;
      box-shadow: var(--shadow);
    }
    .poster {
      position: relative;
      aspect-ratio: 2 / 3;
      background: #1a1d26;
    }
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .placeholder {
      display: grid;
      place-content: center;
      gap: 0.5rem;
      height: 100%;
      padding: 1rem;
      text-align: center;
      color: var(--text-dim);
      font-size: 0.85rem;
    }
    .placeholder span {
      font-size: 2rem;
    }
    .badge {
      position: absolute;
      top: 0.5rem;
      left: 0.5rem;
      padding: 0.1rem 0.5rem;
      border-radius: 999px;
      background: rgb(0 0 0 / 0.7);
      backdrop-filter: blur(6px);
      font-size: 0.7rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .meta {
      padding: 0.7rem 0.8rem 0.9rem;
    }
    h3 {
      margin: 0;
      font-size: 0.95rem;
      line-height: 1.3;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    p {
      margin: 0.2rem 0 0;
      color: var(--text-muted);
      font-size: 0.85rem;
    }
  `,
})
export class MovieCard {
  readonly movie = input.required<MovieSummary>();

  /** Resets to false whenever the card gets a different movie. */
  protected readonly posterFailed = linkedSignal({
    source: () => this.movie().poster,
    computation: () => false,
  });

  /** The poster URL, or null when there is none or it failed to load. */
  protected readonly posterUrl = computed(() => (this.posterFailed() ? null : this.movie().poster));
}
