import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MovieSummary } from '../api/movie.models';
import { RatingsStore, STAR_WORDS } from './ratings.store';

/**
 * Five stars to give your own score. Hovering previews a score; clicking saves it;
 * clicking the current score again removes it. Works with the keyboard (radio group).
 *
 * The preview is only for a mouse and the keyboard. A finger taps: there a preview would stay
 * behind after the tap and hide the result (a removed score would still look set).
 *
 * Size the stars with the CSS variable `--star-size` (default 30px). Each star button
 * adds padding around the star, so the touch target is bigger than the star itself.
 */
@Component({
  selector: 'app-star-rating',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.stretch]': 'stretch()' },
  template: `
    <div
      class="stars"
      role="radiogroup"
      [attr.aria-label]="'Jouw score voor ' + movie().title"
      (pointerleave)="hover.set(0)"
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
          (pointerenter)="previewPointer(n, $event)"
          (focus)="previewFocus(n, $event)"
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
      --_size: var(--star-size, 30px);
      --_pad: 3px;
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.25rem 0.6rem;
    }
    .stars {
      display: inline-flex;
      /* The padding is touch area only: line the visible stars up with the content edge. */
      margin-inline: calc(-1 * var(--_pad));
    }
    .star {
      display: grid;
      place-items: center;
      flex: none;
      width: calc(var(--_size) + 2 * var(--_pad));
      height: calc(var(--_size) + 2 * var(--_pad));
      padding: var(--_pad);
      border: 0;
      border-radius: 10px;
      background: none;
      color: rgb(254 250 224 / 0.28);
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      transition:
        color 0.15s,
        transform 0.15s,
        filter 0.15s;
    }
    .star:focus-visible {
      outline-offset: 0;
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
      white-space: nowrap;
      color: var(--text-muted);
      font-size: 0.88rem;
      font-weight: 600;
      line-height: 1.2;
    }
    @media (hover: hover) {
      .star:hover {
        transform: scale(1.15);
        filter: drop-shadow(var(--shadow-icon));
      }
    }
    /* Touch: the same highlight under a finger (brand/touch-highlight.ts). */
    .star[data-touch] {
      transform: scale(1.15);
      filter: drop-shadow(var(--shadow-icon));
    }
    /* Fingers need bigger targets than a mouse pointer. */
    @media (pointer: coarse) {
      :host {
        --_pad: 5px;
      }
    }

    /* Stretch: the five stars share the full width (e.g. under a card). */
    :host(.stretch) {
      display: flex;
      width: 100%;
    }
    :host(.stretch) .stars {
      display: grid;
      flex: 1;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      margin-inline: 0;
    }
    :host(.stretch) .star {
      width: 100%;
      /* 30px tall and a fifth of the bar wide (~35-48px): easy to tap, a slim 36px bar. */
      height: max(30px, calc(var(--_size) + 2 * var(--_pad)));
      padding: 0;
    }
    :host(.stretch) .star svg {
      width: min(100%, var(--_size));
      height: auto;
      aspect-ratio: 1;
    }
  `,
})
export class StarRating {
  private readonly store = inject(RatingsStore);

  readonly movie = input.required<MovieSummary>();
  readonly showLabel = input(true);
  /** Spread the stars over the full width, with tall touch targets. */
  readonly stretch = input(false);

  protected readonly words = STAR_WORDS;
  protected readonly hover = signal(0);
  protected readonly stars = computed(() => this.store.starsById().get(this.movie().imdbId) ?? 0);
  /** What the stars show: the hovered preview, or else the saved score. */
  protected readonly shown = computed(() => this.hover() || this.stars());

  protected rate(n: number, event: Event): void {
    // The stars can sit inside a clickable card.
    event.preventDefault();
    event.stopPropagation();
    if (n === this.stars()) {
      this.store.clear(this.movie().imdbId);
      // Show at once that the score is gone, also while the mouse is still on the star.
      this.hover.set(0);
    } else {
      this.store.rate(this.movie(), n);
    }
  }

  /** A mouse over a star previews that score; a finger or pen does not (it taps). */
  protected previewPointer(n: number, event: PointerEvent): void {
    if (event.pointerType === 'mouse') this.hover.set(n);
  }

  /** Keyboard focus previews the score; focus that comes from a tap or click does not. */
  protected previewFocus(n: number, event: FocusEvent): void {
    const star = event.target as HTMLElement;
    let byKeyboard = true;
    try {
      byKeyboard = star.matches(':focus-visible');
    } catch {
      // An old browser without :focus-visible: keep the preview.
    }
    if (byKeyboard) this.hover.set(n);
  }
}
