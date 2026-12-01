import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MovieSummary } from '../api/movie.models';
import { RatingsStore, STAR_WORDS } from './ratings.store';

/**
 * Five stars to give your own score. Hovering previews a score; clicking saves it;
 * clicking the current score again removes it. Works with the keyboard (radio group).
 */
@Component({
  selector: 'app-star-rating',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="stars"
      role="radiogroup"
      [attr.aria-label]="'Jouw score voor ' + movie().title"
      (mouseleave)="hover.set(0)"
    >
      @for (n of [1, 2, 3, 4, 5]; track n) {
        <button
          type="button"
          role="radio"
          class="star"
          [class.on]="n <= shown()"
          [class.preview]="hover() > 0"
          [attr.aria-checked]="n === stars()"
          [attr.aria-label]="n + (n === 1 ? ' ster' : ' sterren') + ': ' + words[n]"
          [title]="words[n]"
          (mouseenter)="hover.set(n)"
          (focus)="hover.set(n)"
          (blur)="hover.set(0)"
          (click)="rate(n, $event)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6-4.5-4.2 6.1-.8z" />
          </svg>
        </button>
      }
    </div>
    @if (showLabel()) {
      <span class="label" aria-live="polite">
        @if (shown()) {
          {{ words[shown()] }}
        } @else {
          Nog geen score
        }
      </span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 0.6rem;
    }
    .stars {
      display: inline-flex;
      gap: 0.1rem;
    }
    .star {
      display: grid;
      place-items: center;
      width: var(--star-size, 30px);
      height: var(--star-size, 30px);
      padding: 0;
      border: 0;
      background: none;
      color: rgb(232 236 247 / 0.28);
      cursor: pointer;
      transition:
        color 0.15s,
        transform 0.15s;
    }
    .star:hover {
      transform: scale(1.15);
    }
    .star svg {
      width: 100%;
      height: 100%;
      fill: currentColor;
    }
    .star.on {
      color: var(--sun);
    }
    .star.on.preview {
      color: var(--orange);
    }
    .label {
      min-width: 5.5em;
      color: var(--text-muted);
      font-size: 0.88rem;
      font-weight: 600;
    }
  `,
})
export class StarRating {
  private readonly store = inject(RatingsStore);

  readonly movie = input.required<MovieSummary>();
  readonly showLabel = input(true);

  protected readonly words = STAR_WORDS;
  protected readonly hover = signal(0);
  protected readonly stars = computed(() => this.store.starsById().get(this.movie().imdbId) ?? 0);
  /** What the stars show: the hovered preview, or else the saved score. */
  protected readonly shown = computed(() => this.hover() || this.stars());

  protected rate(n: number, event: Event): void {
    // The stars can sit inside a clickable card.
    event.preventDefault();
    event.stopPropagation();
    if (n === this.stars()) this.store.clear(this.movie().imdbId);
    else this.store.rate(this.movie(), n);
  }
}
